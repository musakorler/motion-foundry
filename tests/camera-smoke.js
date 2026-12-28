// Exercise the editor against a real local plan. Render the saved settings
// and compare frames in the illustration panel, independently of titles.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {tools,root,run} from '../src/runtime.js';
import {workspace,read} from '../src/projects.js';
import {renderBrief} from '../src/chat.js';
import {serve} from '../src/server.js';
import {framePassthrough} from '../src/quality.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Camera İzmir ')));
const {server,url}=await serve(ws,0);
const {chrome,ffmpeg}=tools();
const example=join(root,'examples/camera.json');
const frames=[0,36,71,72,108,143];
let browser;
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,
  args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(url+'?mode=promo',{waitUntil:'networkidle0'});
 const slider='.promo-monitor-timeline input';
 const frame=n=>page.$eval(slider,(bar,n)=>{
  bar.value=n;bar.dispatchEvent(new Event('input'));
  const image=document.querySelector('.promo-monitor canvas'),thumb=document.createElement('canvas');
  thumb.width=160;thumb.height=180;
  const ctx=thumb.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,640,0,640,720,0,0,160,180);
  const {data}=ctx.getImageData(0,0,160,180),out=[];
  for(let i=0;i<data.length;i+=4)out.push(Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2]));
  return out;
 },n);
 const reference=[];
 for(const language of ['tr','en']){
  if(await page.evaluate(()=>document.documentElement.lang)!==language)await page.click('#lang');
  await (await page.$('#promo-file')).uploadFile(example);
  await page.waitForSelector('#panel[open] #promo-render');
  const cards='.promo-scenes .mf-shot',first=cards+':first-child',second=cards+':last-child';
  assert.equal(await page.$(first+' [name=to-orbit]'),null);
  assert.equal(await page.$eval(second+' [name=to-orbit]',e=>e.value),'16');
  assert.equal(await page.$eval('.camera-poses button',e=>e.textContent),language==='tr'?'İlk kare':'First frame');
  if(language==='tr'){
   for(const n of frames)reference.push(await frame(n));
   assert.deepEqual(await frame(0),reference[0]);
  }
  await page.click('#promo-render');
  await page.waitForSelector('#approve-promo');
  const light=second+' details';
  assert.equal(await page.$eval(light,e=>e.open),false);
  assert.deepEqual(await page.$$eval(light+' input:checked',list=>list.map(el=>el.name)),['shadowMap']);
  await page.click(light+' summary');
  await page.click(light+' [name=grading]');
  assert.equal(await page.$('#approve-promo'),null);
  assert.notDeepEqual(await frame(108),reference[4]);
  assert.deepEqual(await frame(36),reference[1]);
  await page.click(light+' [name=grading]');
  assert.deepEqual(await frame(108),reference[4]);
  await page.click('#promo-render');
  await page.waitForSelector('#approve-promo');
  await page.$eval(first+' [name=to-zoom]',el=>{el.value=166;el.dispatchEvent(new Event('input'))});
  assert.equal(await page.$('#approve-promo'),null);
  assert.equal(await page.$eval(slider,el=>el.value),'71');
  assert.notDeepEqual(await frame(71),reference[2]);
  await page.select(second+' > select','daylight');
  assert.equal(await page.$eval(light,el=>el.getClientRects().length),0);
  assert.equal(await page.$(second+' [name=to-orbit]'),null);
  await page.click(first+' [type=checkbox]');
  assert.equal(await page.$(first+' [name=to-zoom]'),null);
  await page.setViewport({width:360,height:750});
  assert.ok(await page.$eval('#panel',el=>el.scrollWidth<=el.clientWidth+1));
  await page.setViewport({width:1350,height:900});
  await page.click('#close');
 }
 assert.deepEqual(errors,[]);
 await browser.close();browser=null;
 const result=await renderBrief(ws,read(example),console.log);
 const {qa}=read(result.report);
 assert.deepEqual([qa.width,qa.height,qa.frames,qa.fps],[1280,720,144,24]);
 const stride=160*180;
 const {stdout}=await run(ffmpeg,['-v','error','-nostdin','-xerror','-i',result.file,'-an',
  '-vf','crop=640:720:640:0,scale=160:180:flags=area,format=gray',...await framePassthrough(ffmpeg),'-f','rawvideo','pipe:1'],
  {encoding:'buffer',timeout:60000,maxBuffer:145*stride});
 assert.equal(stdout.length,144*stride);
 for(const [i,n] of frames.entries()){
  const error=reference[i].reduce((sum,v,j)=>sum+Math.abs(v-stdout[n*stride+j]),0)/stride;
  console.log('Camera frame',n,'mean luma difference',error.toFixed(2));
  assert.ok(error<8);
 }
}finally{
 await browser?.close();
 server.close();
 rmSync(ws.base,{recursive:true,force:true,maxRetries:3});
}
