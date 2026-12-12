import {spawn} from 'node:child_process';
import {mkdtemp, readFile, rename, rm, unlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {pipeline} from 'node:stream/promises';
import puppeteer from 'puppeteer-core';
import {build} from 'esbuild';
import {layout} from '../visual/type.js';

function task(executable, args) {
  const child = spawn(executable, args, {windowsHide: true});
  let tail = '';
  const log = line => { tail = (tail + '\n' + line).slice(-2800); };
  child.stderr.on('data', log);
  const done = new Promise(resolve => {
    child.on('error', error => { log(error.message); });
    child.on('close', code => resolve(code));
  });
  return {
    child, done, log,
    async verify(name) {
      const code = await done;
      if (code !== 0) throw new Error(name + ' failed (' + code + ') ' + tail.trim());
    },
  };
}

async function compositor(browser, project) {
  const page = await browser.newPage();
  const {outputFiles} = await build({
    entryPoints: [join(import.meta.dirname, '../visual/type.js')],
    globalName: 'TypeLayer', format: 'iife', bundle: true, write: false,
  });
  await page.addScriptTag({content: outputFiles[0].text});
  const {memory, ...visual} = project;
  await page.evaluate(config => {
    const {width, height} = config;
    const box = TypeLayer.layout(config);
    const {x, y} = box;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', {alpha: false});
    window.combine = async (payload, seconds) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + payload;
      await img.decode();
      TypeLayer.backdrop(ctx, config, box);
      ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
      TypeLayer.drawType(ctx, config, seconds);
      return canvas.toDataURL('image/png').split(',')[1];
    };
  }, visual);
  return page;
}

// Blender writes one frame at a time. Consume only completed frames, then free the PNG.
async function* frames(job, stage, project, page, onStage) {
  const expected = project.duration * project.fps;
  let completed = 0;
  for await (const line of createInterface({input: job.child.stdout})) {
    const marker = /^MF_FRAME (\d+)$/.exec(line);
    if (!marker) {
      job.log(line);
      continue;
    }
    const current = Number(marker[1]);
    if (current !== completed + 1) throw new Error('Blender emitted an unexpected frame number.');
    const path = join(stage, current + '.png');
    const image = await readFile(path, 'base64');
    const png = await page.evaluate(
      (data, time) => window.combine(data, time), image, completed / project.fps,
    );
    await unlink(path);
    yield Buffer.from(png, 'base64');
    completed++;
    onStage('Blender · ' + completed + ' / ' + expected);
  }
  await job.verify('Blender');
  if (completed !== expected) throw new Error('Blender did not return every requested frame.');
}

export async function render({project, dir, output, chrome, blender, ffmpeg, onStage = () => {}}) {
  if (!blender || !chrome || !ffmpeg) throw new Error('Blender, Chrome and FFmpeg are required. Run npm run doctor.');
  const stage = await mkdtemp(join(dir, 'blender-'));
  let browser, job, encoder;
  try {
    onStage('Blender · building sculpture');
    const settings = join(stage, 'scene.json');
    const {width, height, fps, duration, ink, accent, background, style, camera, motion, seed, intensity} = project;
    const side = Math.ceil(layout({width, height}).size);
    await writeFile(settings, JSON.stringify({
      side, fps, duration, ink, accent, background, style, camera, motion, seed, intensity,
    }));
    browser = await puppeteer.launch({executablePath: chrome, headless: true});
    const page = await compositor(browser, project);
    job = task(blender, [
      '--background', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1',
      '--python', join(import.meta.dirname, 'sculpture.py'), '--', settings, stage,
    ]);
    job.child.stdin.end();
    encoder = task(ffmpeg, [
      '-nostdin', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
      '-vcodec', 'png', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
      '-preset', 'veryfast', '-crf', '16', '-movflags', '+faststart', output,
    ]);
    encoder.child.stdout.resume();
    await Promise.all([
      pipeline(frames(job, stage, project, page, onStage), encoder.child.stdin),
      encoder.verify('FFmpeg'),
    ]);
    await rename(join(stage, 'scene.blend'), join(dir, 'scene.blend'));
  } finally {
    for (const child of [job, encoder].filter(Boolean)) {
      if (child.child.exitCode === null) child.child.kill('SIGKILL');
      await child.done;
    }
    await browser?.close();
    await rm(stage, {recursive: true, force: true});
  }
}
