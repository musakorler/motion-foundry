// Run after setup with node tests/footage-smoke.js. No external media.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {build} from 'esbuild';
import puppeteer from 'puppeteer-core';
import {root,run,tools} from '../src/runtime.js';

const dir=mkdtempSync(join(tmpdir(),'motion video smoke '));
const {ffmpeg,chrome}=tools();
let browser;
try{
 // Frame-by-frame colours make a stale decode or a one-frame slip visible.
 const rgb=[[255,0,0],[0,255,0],[0,0,255],[255,255,0]];
 const width=64,height=48;
 const input=join(dir,'test.rgb');
 writeFileSync(input,Buffer.concat(rgb.map(c=>Buffer.alloc(width*height*3,Buffer.from(c)))));
 browser=await puppeteer.launch({executablePath:chrome,headless:true,
  args:['--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run']});
 const page=await browser.newPage();
 await page.setOfflineMode(true);
 const js=await build({entryPoints:[join(root,'engines/footage.js')],globalName:'TestVideo',
  bundle:true,format:'iife',write:false});
 await page.addScriptTag({content:js.outputFiles[0].text});
 for(const [type,codec] of [['webm','libvpx'],['mp4','libx264']]){
  const output=join(dir,'test.'+type);
  await run(ffmpeg,['-v','error','-nostdin','-f','rawvideo','-pixel_format','rgb24','-video_size',
   width+'x'+height,'-framerate','24','-i',input,'-an','-c:v',codec,'-pix_fmt','yuv420p',output]);
  const asset={clip:'data:video/'+type+';base64,'+readFileSync(output).toString('base64'),
   videoWidth:width,videoHeight:height,ratio:width/height};
  const result=await page.evaluate(async asset=>{
   const {videoLayer}=window.TestVideo;
   const a=await videoLayer(asset),b=await videoLayer(asset);
   const canvas=document.createElement('canvas');
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   function pixel(video){
    ctx.drawImage(video.frame,0,0);
    return Array.from(ctx.getImageData(32,24,1,1).data).slice(0,3);
   }
   const samples=[pixel(a)];
   for(const i of [1,2,3,0,2,2]){
    await a.seek(i/24);
    samples.push(pixel(a));
   }
   await a.seek(4/24);
   samples.push(pixel(a));
   await a.seek(a.frame.duration*3);
   samples.push(pixel(a));
   await a.seek(a.frame.duration);
   samples.push(pixel(a));
   await a.seek(a.frame.duration+2/24);
   samples.push(pixel(a),pixel(b));
   const prior=a.seek(1/24).catch(e=>e.name);
   await Promise.all([a.seek(3/24),a.seek(3/24)]);
   samples.push(pixel(a));
   const superseded=await prior;
   const pending=a.seek(0).catch(e=>e.name);
   a.dispose();a.dispose();b.dispose();
   const cancelled=await pending;
   const disposed=await a.seek(0).catch(e=>e.name);
   const failure=async patch=>{
    try{const l=await videoLayer({...asset,...patch});l.dispose();return false}catch{return true}
   };
   return {samples,superseded,cancelled,disposed,badSize:await failure({videoWidth:30}),
    remote:await failure({clip:'https://example.invalid/video.mp4'}),
    corrupt:await failure({clip:'data:video/mp4;base64,AAAA'})};
  },asset);
  const expected=[0,1,2,3,0,2,2,0,0,0,2,0,3];
  assert.equal(result.samples.length,expected.length);
  for(const [i,index] of expected.entries()){
   const got=result.samples[i],want=rgb[index];
   assert.ok(want.every((n,j)=>Math.abs(n-got[j])<12),
    type+' at sample '+i+' expected '+want+' got '+got);
  }
  assert.equal(result.superseded,'AbortError');
  assert.equal(result.cancelled,'AbortError');
  assert.equal(result.disposed,'AbortError');
  assert.ok(result.badSize&&result.remote&&result.corrupt);
  console.log(type+' passed: decoded start, seeking, looping, independent layers, cancellation and errors.');
 }
}finally{
 try{await browser?.close()}finally{rmSync(dir,{recursive:true,force:true})}
}
