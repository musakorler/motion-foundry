import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {run,tools} from '../src/runtime.js';
import {serve} from '../src/server.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Finish studio '))),{server,url}=await serve(ws,0,{});
const id='20260101T120000000Z-shot-test',folder=join(ws.exports,id),movie=join(folder,'movie.mp4');
let browser;
try{
 const {ffmpeg,chrome}=tools(),audio=join(ws.base,'Private sample.wav'),srt=join(ws.base,'example.srt');
 mkdirSync(folder);
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=4','-c:v','libx264',movie]);
 const hash=await checksum(movie);
 writeFileSync(join(folder,'report.json'),JSON.stringify({id,passed:true,title:'Test',qa:{duration:4,width:320,height:180,hash}}));
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','anoisesrc=amplitude=0.05:sample_rate=44100:duration=0.5','-ac','2',audio]);
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--disable-background-networking','--mute-audio']});
 const p=await browser.newPage(),errors=[],posts=[];
 p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{
  if(![url,'blob:'+url,'data:'].some(prefix=>r.url().startsWith(prefix)))errors.push(r.url());
  if(r.method()==='POST'){
   posts.push(new URL(r.url()).pathname);
   if(r.postData()?.includes('Private sample')||r.headers()['x-motion-key'])errors.push('Extra data sent');
  }
 });
 const shot=async name=>{
  if(process.env.MF_SCREENSHOTS)await p.screenshot({path:join(process.env.MF_SCREENSHOTS,'finish-'+name+'.png'),fullPage:true});
 };
 const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const text=selector=>p.$eval(selector,e=>e.textContent);
 const field=(selector,v)=>p.$eval(selector,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},v);
 const upload=async selector=>(await p.$(selector)).uploadFile(selector==='#audioInput'?audio:srt);
 await p.evaluateOnNewDocument(()=>localStorage.setItem('mf.lang','tr'));
 await p.setViewport({width:1280,height:870});
 await p.goto(url+'finish?id='+id);
 await p.waitForSelector('#editor:enabled');
 assert.equal(await p.$eval('#source',e=>e.value),id);
 assert.equal(await text('h1'),'Ses ve altyazı');
 assert.ok(await p.$('#export:disabled'));
 await p.click('#effect');await p.select('#tracks select','impact');
 await field('#tracks input',3.9);
 assert.ok(await p.$('#export:disabled'));
 await field('#tracks input',1.5);
 await upload('#audioInput');await p.waitForSelector('#approval:not([hidden])');
 await p.click('#rights');
 await upload('#audioInput');await p.waitForSelector('#tracks .item:nth-child(3)');
 assert.equal(await p.$eval('#rights',e=>e.checked),false);
 await field('#tracks .item:nth-child(3) input',2.2);
 await p.click('#addCue');await field('#cues .wide','Kıyı');
 assert.equal(await text('#caption'),'Kıyı');
 assert.ok(await p.$('#export:disabled'));
 writeFileSync(srt,'1\n00:00:00,000 --> 00:00:02,000\n<b>invalid</b>\n');
 await upload('#srtInput');await p.waitForSelector('#cueError:not(:empty)');
 assert.equal(await text('#caption'),'Kıyı');
 writeFileSync(srt,'1\r\n00:00:00,100 --> 00:00:01,800\r\nKıyı\r\nDeniz\r\n\r\n2\r\n00:00:02,000 --> 00:00:03,800\r\nGün batımı\r\n');
 p.once('dialog',d=>d.accept());
 await upload('#srtInput');await p.waitForSelector('#cues .item:nth-child(2)');
 await field('#seek',2.2);
 await p.waitForFunction(()=>document.querySelector('#caption').textContent==='Gün batımı');
 await p.evaluate(()=>document.querySelector('#video').play());
 await p.waitForFunction(()=>document.querySelector('#video').currentTime>2.45);
 await p.evaluate(()=>document.querySelector('#video').pause());
 await fits();await shot('tr');
 await p.click('#lang');assert.equal(await text('h1'),'Sound & captions');
 assert.deepEqual(posts,[]);
 await p.click('#rights');await p.waitForSelector('#export:enabled');
 const request=p.waitForRequest(r=>r.url().endsWith('/api/finish'));
 const response=p.waitForResponse(r=>r.url().endsWith('/api/finish'));
 await p.click('#export');
 const payload=JSON.parse((await request).postData()),result=await (await response).json();
 assert.equal(result.qa?.frames,96,result.error);
 assert.equal(payload.cues[0].text,'Kıyı\nDeniz');
 assert.deepEqual(payload.tracks.map(r=>[r.kind,r.sound,r.startMs]),[['effect','impact',1500],['voice','upload',0],['voice','upload',2200]]);
 assert.match(payload.tracks[1].audioHash,/^[0-9a-f]{64}$/);
 assert.deepEqual(posts,['/api/finish-audio','/api/finish-audio','/api/finish']);
 await p.waitForSelector('#result:not([hidden])');
 await p.waitForFunction(()=>document.querySelector('#output track').readyState===2);
 assert.equal(await p.$eval('#output track',e=>e.track.cues.length),2);
 for(const key of ['mp4','srt','vtt']){
  const path=key==='mp4'?result.url:result[key];
  assert.equal(await p.$eval('#'+key,e=>e.getAttribute('href')),path);
  if(key!=='mp4')assert.match(await (await fetch(new URL(path,url))).text(),/Gün batımı/);
 }
 assert.equal(await checksum(movie),hash);
 assert.equal(readFileSync(join(ws.exports,result.id,'report.json'),'utf8').includes('Private sample'),false);
 await p.setViewport({width:360,height:800});await fits();await shot('en-mobile');
 await field('#cues .item:nth-child(2) input',1);
 assert.ok(await p.$('#export:disabled'));assert.ok(await p.$('#result[hidden]'));
 // Cancelling an overwrite must leave the draft intact and do no work.
 await p.goto(url+'finish?id='+result.id);
 await p.waitForSelector('#editor:enabled');
 await p.click('#addCue');await field('#cues .wide','New caption');
 p.once('dialog',d=>d.dismiss());
 await p.click('#export');
 assert.deepEqual(posts,['/api/finish-audio','/api/finish-audio','/api/finish']);
 assert.equal(await text('#status'),'');
 assert.equal(await p.$eval('#cues .wide',e=>e.value),'New caption');
 assert.ok(await p.$('#export:enabled'));
 assert.deepEqual(errors,[]);
 console.log('Sound & captions · two local recordings, impact, SRT edit and verification · 96 frames · TR/EN desktop and mobile');
}finally{
 await browser?.close();server.close();rmSync(ws.base,{recursive:true,force:true});
}
