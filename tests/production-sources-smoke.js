// Exercise Studio's actual selection and send handlers. Only the source check
// and export listing use real local media. No provider or ComfyUI is involved.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import puppeteer from 'puppeteer-core';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {run,tools} from '../src/runtime.js';
import {serve} from '../src/server.js';
import {planShots} from '../src/storyboard.js';

const base=mkdtempSync(join(tmpdir(),'Studio source checks ')),ws=workspace(base);
const originalFetch=globalThis.fetch,events=[],errors=[];
const bad='20260101T120000000Z-film-long',good='20260101T120000000Z-film-short';
const malformed='20260101T120000000Z-film-captions';
const prompt='9 seconds. 0–3s Fog. 3–6s An actor walks. 6–9s Rain.';
const settings=planShots({prompt,language:'en'});
const shots=settings.scenes.map((s,i)=>{
 s.prompt=['Fog.','An actor walks.','Rain.'][i];
 return {index:s.index,requires:i===1?['actor']:[],blocking:[]};
});
const video={selected:'wan',models:[{id:'wan',eligible:true}],hardware:{totalMiB:65536},device:{type:'cuda'}};
let server,browser,outage=false;
globalThis.fetch=async()=>{errors.push('Unexpected server fetch');throw Error('Offline test')};
try{
 const srt=join(base,'malformed.srt');
 writeFileSync(srt,'1\n00:00:00,000 --> 00:00:02,000\n'+'a'.repeat(241)+'\n');
 for(const [id,duration] of [[bad,1205],[good,2],[malformed,3]]){
  const dir=join(ws.exports,id),file=join(dir,'movie.mp4');
  mkdirSync(dir);
  await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','color=s=160x90:r=4',
   ...(id===malformed?['-i',srt,'-map','0:v','-map','1:s','-c:s','mov_text']:[]),
   '-t',String(duration),'-c:v','libx264','-threads','1',file]);
  // Reverse the display durations. Only probing the actual media can tell
  // which sources contain the expected duration and valid captions.
  writeFileSync(join(dir,'report.json'),JSON.stringify({id,passed:true,qa:{duration:id===good?1205:3,hash:await checksum(file)}}));
 }
 const app=await serve(ws,0,{});
 server=app.server;
 browser=await puppeteer.launch({executablePath:tools().chrome,headless:true,args:['--disable-background-networking']});
 const p=await browser.newPage();
 p.setDefaultTimeout(10000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',async d=>{events.push('confirm');await d.accept()});
 await p.setRequestInterception(true);
 p.on('request',r=>{
  const {origin,pathname}=new URL(r.url());
  if(origin!==new URL(app.url).origin){errors.push('External request');return r.abort()}
  if(r.method()!=='POST')return r.continue();
  const reply=(data,status=200)=>r.respond({status,contentType:'application/json',body:JSON.stringify(data)});
  if(pathname==='/api/brief')return reply({settings,preflight:{shots,video}});
  events.push(pathname);
  if(pathname==='/api/check-sources'){
   if(r.headers()['x-motion-key']||Object.keys(JSON.parse(r.postData())).sort().join()!=='clips,fps,ids')errors.push('Unexpected source check data');
   if(outage)return reply({error:'Preflight offline'},503);
   return r.continue();
  }
  if(pathname==='/api/validate-batch'){
   if(r.headers()['x-motion-key'])errors.push('Unexpected provider key in local batch check');
   return r.continue();
  }
  // Record even an attempted generation, and never let it reach a backend.
  return reply({error:'Offline generation guard'},400);
 });
 await p.evaluateOnNewDocument(()=>localStorage.setItem('mf.lang','tr'));
 await p.goto(app.url);
 await p.waitForFunction(()=>document.querySelector('#heading').textContent);
 await p.click('#ai');
 await p.select('#world','none');
 await p.$eval('#prompt',(e,text)=>{e.value=text},prompt);
 await p.click('#plan');
 await p.waitForSelector('#panel[open] #produce');
 const selectors=await p.$$('.mf-shot select');
 assert.equal(selectors.length,3);
 await selectors[2].select(bad);
 await p.type('#provider-key','offline-test-key');
 const submit=async(local=true)=>{
  if(local)await p.click('#local-approval');
  await p.click('#approval');
  await p.click('#tool-approval');
  assert.equal(await p.$eval('#produce',e=>e.disabled),false);
  await p.click('#produce');
  await p.waitForFunction(()=>!document.querySelector('#close').disabled);
 };
 await submit();
 assert.deepEqual(events,['/api/check-sources']);
 const message=await p.$eval('#source-errors',e=>e.textContent);
 assert.ok(message.includes(bad));
 assert.match(message,/1205.*1200.*Film.*kırp/i);
 for(const id of ['approval','local-approval','tool-approval'])assert.equal(await p.$eval('#'+id,e=>e.checked),false);
 assert.deepEqual(readdirSync(ws.exports).sort(),[malformed,bad,good]);
 assert.deepEqual(readdirSync(ws.state),[]);
 // Cloud-only batches must also stop, even when the provider key is filled in.
 await p.select('#generation-mode','cloud');
 await p.type('#provider-key','offline-test-key');
 await submit(false);
 assert.deepEqual(events.splice(0),['/api/check-sources','/api/check-sources']);
 // A valid movie with unsupported embedded captions must stop before a paid confirmation.
 await selectors[2].select(malformed);
 await submit(false);
 assert.deepEqual(events.splice(0),['/api/check-sources']);
 assert.match(await p.$eval('#source-errors',e=>e.textContent),/Altyazıyı okuyamadık/);
 await selectors[2].select(good);
 assert.match(await p.$eval('.mf-shot:last-child .mf-warning:not([hidden])',e=>e.textContent),/1200.*Film.*kırp/i);
 outage=true;
 await submit(false);
 assert.deepEqual(events.splice(0),['/api/check-sources']);
 assert.match(await p.$eval('#source-errors',e=>e.textContent),/Preflight offline/);
 outage=false;
 await submit(false);
 assert.deepEqual(events.splice(0),['/api/check-sources']);
 assert.match(await p.$eval('#source-errors',e=>e.textContent),/son kareyi/);
 await p.click('.mf-shot:last-child .hold-last');
 // A corrected selection is checked again before confirmation and the first
 // (intercepted) local job. The previous failure must not authorize anything.
 await p.select('#generation-mode','auto');
 await p.type('#provider-key','offline-test-key');
 await submit();
 assert.deepEqual(events,['/api/check-sources','/api/validate-batch','confirm','/api/local-clip']);
 assert.equal(await p.$('.mf-shot:last-child .mf-warning:not([hidden])'),null);
 assert.deepEqual(errors,[]);
 console.log('Studio rejected 1205 s before any generation, then rechecked the corrected selection before approval.');
}finally{
 await browser?.close();
 server?.close();server?.closeAllConnections();
 globalThis.fetch=originalFetch;
 rmSync(base,{recursive:true,force:true});
}
