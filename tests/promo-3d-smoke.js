// Compare the local Studio renderer with decoded HyperFrames frames. Only the
// right-hand drawing is sampled, so changing headlines cannot mask a still.
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import puppeteer from 'puppeteer-core';
import {renderBrief} from '../src/chat.js';
import {workspace,read} from '../src/projects.js';
import {framePassthrough} from '../src/quality.js';
import {tools,run} from '../src/runtime.js';
import {serve} from '../src/server.js';

const {chrome,ffmpeg,engines}=tools();
assert.ok(engines.hyperframes,'Local HyperFrames, Chrome, FFmpeg and FFprobe required');
const base=mkdtempSync(join(tmpdir(),'Promo 3D '));

async function preview(ws,project){
 const {server,url}=await serve(ws,0);
 let browser;
 try{
  browser=await puppeteer.launch({executablePath:chrome,headless:true,
   args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const page=await browser.newPage();
  await page.goto(url);
  return await page.evaluate(async p=>{
   const {drawPromo}=await import('/promo-art.js');
   const canvas=(w,h)=>{
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d',{alpha:false});
   };
   const ctx=canvas(p.width,p.height),thumb=canvas(160,180);
   thumb.imageSmoothingQuality='high';
   function frame(n,kind){
    const scene=p.promo.scenes.find(s=>n<s.end*p.fps);
    const original=scene.kind;
    scene.kind=kind??original;
    drawPromo(ctx,p,n/p.fps);
    scene.kind=original;
    thumb.drawImage(ctx.canvas,640,0,640,720,0,0,160,180);
    const {data}=thumb.getImageData(0,0,160,180),gray=[];
    for(let i=0;i<data.length;i+=4)gray.push(Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2]));
    return gray;
   }
   // Saved fractional timestamps and a rounded GSAP tick must still land
   // on the exact intended first frame of the next view.
   const [first,second]=p.promo.scenes;
   const cut=first.end;
   first.end=second.start=1.66666667;
   const fractional=frame(40);
   first.end=second.start=cut;
   // Seek backwards and across the cut before requesting the same frame again.
   return {fractional,last:frame(72),wind:frame(24),before:frame(47),after:frame(48),light:frame(72),
    flatWind:frame(24,'wind'),flatLight:frame(72,'daylight'),typeWind:frame(24,'type'),typeLight:frame(72,'type')};
  },project);
 }finally{
  server.close();
  await browser?.close();
 }
}

function error(a,b){
 let total=0;
 for(let i=0;i<a.length;i++)total+=Math.abs(a[i]-b[i]);
 return total/a.length;
}

try{
 Object.assign(process.env,{TMPDIR:base,TEMP:base,TMP:base,HOME:base,USERPROFILE:base,
  XDG_CACHE_HOME:base,HYPERFRAMES_NO_UPDATE_CHECK:'1',HYPERFRAMES_NO_AUTO_INSTALL:'1',
  HYPERFRAMES_NO_TELEMETRY:'1',DO_NOT_TRACK:'1',npm_config_offline:'true'});
 const ws=workspace(join(base,'workspace'));
 const result=await renderBrief(ws,{mode:'promo',language:'tr',world:'none',aspect:'16:9',
  duration:4,resolution:'720p',fps:24,prompt:'Başlık "Rüzgâr". 0–2 sn rüzgâr. 2–4 sn gün ışığı.',
  promo:{audio:false,points:[{kind:'wind3d',headline:'Rüzgâr'},{kind:'daylight3d',headline:'Gün ışığı'}]}},
  stage=>console.log(stage));
 const {project,qa,passed}=read(result.report);
 assert.ok(passed&&result.ok&&result.humanReviewRequired);
 for(const name of ['hyperframes','three','gsap'])assert.ok(result.modules.includes(name),name);
 assert.deepEqual([qa.codec,qa.width,qa.height,qa.fps,qa.frames,qa.duration],['h264',1280,720,24,96,4]);
 assert.deepEqual(qa.reviewFrames,[{kind:'wind3d',frame:24},{kind:'daylight3d',frame:72}]);
 const assets=join(dirname(result.report),'hyperframes','assets');
 for(const file of ['three.min.js','three.LICENSE.txt','gsap.min.js','scene.js'])assert.ok(existsSync(join(assets,file)),file);
 const stride=160*180;
 const {stdout}=await run(ffmpeg,['-v','error','-nostdin','-xerror','-i',result.file,'-an',
  '-vf','crop=640:720:640:0,scale=160:180:flags=area,format=gray',...await framePassthrough(ffmpeg),'-f','rawvideo','pipe:1'],
  {encoding:'buffer',timeout:60000,maxBuffer:97*stride});
 assert.equal(stdout.length,96*stride);
 const frame=n=>stdout.subarray(n*stride,(n+1)*stride);
 const ref=await preview(ws,project);
 assert.ok(error(ref.after,ref.fractional)<.2,'Rounded cut displayed the previous scene');
 assert.ok(error(ref.last,ref.light)<.1,'Revisiting a frame changed the rendered drawing');
 for(const [n,expected] of [[24,ref.wind],[47,ref.before],[48,ref.after],[72,ref.light]]){
  const diff=error(frame(n),expected);
  console.log('Frame',n,'preview vs. MP4 mean luma error',diff.toFixed(2));
  assert.ok(diff<8,'Preview and encoded frame disagree at '+n);
 }
 for(const [n,expected,flat,type] of [[24,ref.wind,ref.flatWind,ref.typeWind],[72,ref.light,ref.flatLight,ref.typeLight]]){
  const art=frame(n),wrong=Math.min(error(art,flat),error(art,type));
  assert.ok(error(art,expected)<.6*wrong,'Looks like a 2D or generic drawing at '+n);
  const changes=[0,6,12].map(i=>error(frame(n+i),frame(n+i+6)));
  console.log('Frame',n,'motion over consecutive 250 ms intervals',changes.map(v=>v.toFixed(2)));
  assert.ok(changes.every(v=>v>.5),'Static 3D diagram after frame '+n);
 }
 assert.ok(error(frame(24),frame(72))>8,'The two architectural views should be distinct');
}finally{
 rmSync(base,{recursive:true,force:true,maxRetries:3});
}
