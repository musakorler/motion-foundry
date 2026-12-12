import {join} from 'node:path';
import {mkdtemp, rm} from 'node:fs/promises';

export async function render({project, dir, output, chrome, onStage = () => {}}) {
  if (!chrome) throw new Error('Remotion needs a local Chrome executable. Run npm run doctor.');
  // Import on demand so the basic Studio runs without Remotion installed.
  const [{bundle}, {selectComposition, renderMedia}] = await Promise.all([
    import('@remotion/bundler'), import('@remotion/renderer'),
  ]).catch(error => {
    throw new Error('Remotion is unavailable. Check its license, then run npm ci --prefix engines/remotion. ' + error.message);
  });
  const work = await mkdtemp(join(dir, 'remotion-'));
  try {
    onStage('Remotion · bundling local composition');
    const serveUrl = await bundle({
      entryPoint: join(import.meta.dirname, 'composition.jsx'),
      rootDir: import.meta.dirname,
      outDir: join(work, 'bundle'),
      enableCaching: false,
    });
    // Keep editorial notes out of the page. Only pass visual parameters.
    const {memory, ...visual} = project;
    const settings = {
      serveUrl,
      inputProps: {project: visual},
      browserExecutable: chrome,
      chromiumOptions: {gl: 'swangle', headless: true},
      logLevel: 'error',
    };
    const composition = await selectComposition({...settings, id: 'MotionFoundry'});
    let last = -1;
    await renderMedia({
      ...settings,
      composition,
      outputLocation: output,
      codec: 'h264',
      pixelFormat: 'yuv420p',
      crf: 16,
      imageFormat: 'png',
      muted: true,
      concurrency: 1,
      onProgress({progress}) {
        const percent = Math.floor(progress * 100);
        if (last !== percent) onStage('Remotion · ' + percent + '%');
        last = percent;
      },
    });
  } finally {
    await rm(work, {recursive: true, force: true});
  }
}
