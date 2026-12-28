// Test real brief routing, local Film import and assembly. Both provider access
// and inference are blocked before any request could reach an external tool.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {workspace} from '../src/projects.js';
import {tools,run} from '../src/runtime.js';
import {serve} from '../src/server.js';

const base=mkdtempSync(join(tmpdir(),'Free production ')),ws=workspace(base);
const originalFetch=globalThis.fetch,previous=process.env.MOTION_COMFY_PORT;
const comfy=createServer((req,res)=>res.writeHead(503).end());
const errors=[],posts=[],jobs=[],confirmations=[];
const models=[{id:'wan-1.3b',eligible:true,minimumGiB:12},{id:'wan-14b',eligible:true,minimumGiB:40},{id:'offline',eligible:false}];
let browser,server,accept=false,outage=false;
globalThis.fetch=async()=>{errors.push('Unexpected server fetch');throw Error('Offline test')};
try{
 comfy.listen(0,'127.0.0.1');await once(comfy,'listening');
 process.env.MOTION_COMFY_PORT=String(comfy.address().port);
 const file=join(base,'private-footage.mp4');
 await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=4','-c:v','libx264','-threads','1',file]);
 const app=await serve(ws,0,{MOTION_GEMINI_KEY:'test-only-placeholder'});
 server=app.server;
 browser=await puppeteer.launch({executablePath:tools().chrome,headless:true,args:['--disable-background-networking','--mute-audio']});
 const p=await browser.newPage();
 p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',async d=>{confirmations.push(d.message());if(accept)await d.accept();else await d.dismiss()});
 await p.setRequestInterception(true);
 p.on('request',r=>{
  const {origin,protocol,pathname}=new URL(r.url());
  if(['blob:','data:'].includes(protocol))return r.continue();
  if(origin!==new URL(app.url).origin||r.headers()['x-motion-key']){errors.push(pathname);return r.abort()}
  if(r.method()!=='POST')return r.continue();
  posts.push(pathname);
  const reply=(data,status=200)=>r.respond({status,contentType:'application/json',body:JSON.stringify(data)});
  if(pathname==='/api/local-models')return outage?reply({error:'Device offline'},503):
   reply({models,selected:'wan-1.3b',hardware:{totalMiB:65536},device:{type:'cuda'}});
  if(pathname==='/api/local-clip'){
   jobs.push(JSON.parse(r.postData()));return reply({error:'Offline simulation'},400);
  }
  if(['/api/brief','/api/edit-film','/api/check-sources','/api/assemble'].includes(pathname))return r.continue();
  errors.push(pathname);return r.abort();
 });
 const cdp=await p.createCDPSession();
 await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:base});
 await p.setViewport({width:375,height:812});
 await p.evaluateOnNewDocument(()=>localStorage.setItem('mf.lang','tr'));
 await p.goto(app.url);
 await p.waitForFunction(()=>document.querySelector('#heading').textContent);
 await p.click('#ai');await p.select('#world','none');
 await p.select('#resolution','720p');await p.select('#fps','24');
 const plan=async prompt=>{
  await p.$eval('#prompt',(e,text)=>{e.value=text},prompt);
  await p.click('#plan');await p.waitForSelector('#panel[open] #produce',{visible:true});
  assert.ok(await p.$eval('#panel',e=>e.scrollWidth<=e.clientWidth+1),'Overflow in production dialog');
 };
 const close=async()=>{await p.click('#close');await p.waitForFunction(()=>!document.querySelector('#provider-key'))};
 const idle=()=>p.waitForFunction(()=>!document.querySelector('#close').disabled);
 const value=selector=>p.$eval(selector,e=>e.value);
 const visible=selector=>p.$eval(selector,e=>!!e.getClientRects().length);
 const options=selector=>p.$eval(selector,e=>Array.from(e.options,o=>o.value));
 const blocked=async()=>{
  for(const selector of ['#provider-key','#approval','#test-access'])assert.equal(await visible(selector),false,selector);
  assert.ok(await p.$eval('#test-access',e=>e.disabled));
  assert.equal(await value('#provider-key'),'');
 };
 const brief='3 saniye. 0–3s. Denizde mavi kayık.';
 await plan('Sadece ücretsiz araçlar kullan. '+brief);
 assert.deepEqual(await options('#generation-mode'),['free','local','exports']);
 assert.equal(await value('#generation-mode'),'free');await blocked();
 assert.ok(await visible('.save-prompt'));assert.ok(await visible('.add-mp4'));
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 const text='A blue boat on the sea.';
 await p.$eval('.mf-shot textarea',(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},text);
 await p.click('.save-prompt');
 const txt=join(base,'shot-01.txt');
 for(let i=0;i<60&&!existsSync(txt);i++)await new Promise(resolve=>setTimeout(resolve,50));
 assert.equal(readFileSync(txt,'utf8'),text);
 assert.deepEqual(posts,['/api/brief']);
 assert.equal(await visible('#local-model'),false);
 await p.click('#recheck-models');await p.waitForSelector('#local-model',{visible:true});
 assert.deepEqual(await options('#local-model'),['wan-1.3b','wan-14b']);
 assert.equal(await value('#local-model'),'wan-1.3b');
 await p.click('#tool-approval');await p.click('#local-approval');
 assert.equal(await p.$eval('#produce',e=>e.disabled),false);
 await p.select('#local-model','wan-14b');
 for(const id of ['tool-approval','local-approval'])assert.equal(await p.$eval('#'+id,e=>e.checked),false);
 await p.click('#recheck-models');await idle();
 assert.equal(await value('#local-model'),'wan-14b');
 await p.click('#tool-approval');await p.click('#local-approval');await p.click('#produce');
 await p.waitForFunction(()=>document.querySelector('#body').textContent.includes('Offline simulation'));
 assert.equal(jobs.length,1);assert.equal(jobs[0].model,'wan-14b');assert.equal(jobs[0].prompt,text);
 await blocked();
 const upload=await p.$('.shot-actions input[type=file]');
 await upload.uploadFile(file);await idle();
 assert.equal(confirmations.length,1);assert.match(confirmations[0],/FFmpeg.*FFprobe.*3 saniye/);
 assert.equal(posts.includes('/api/edit-film'),false);
 accept=true;
 await upload.uploadFile(file);await idle();
 assert.equal(confirmations.length,2);
 assert.ok(await value('.mf-shot select'),await p.$eval('.mf-warning',e=>e.textContent));
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 await p.click('#tool-approval');
 const assembly=p.waitForResponse(r=>r.url().endsWith('/api/assemble'));
 await p.click('#produce');const output=await (await assembly).json();await idle();
 assert.equal(output.qa?.frames,72,output.error);assert.ok(output.qa.hash);
 assert.deepEqual(posts,['/api/brief','/api/local-models','/api/local-models','/api/local-clip','/api/edit-film','/api/check-sources','/api/assemble']);
 await close();
 await plan('Yalnızca yerel çalış. Sadece ücretsiz araçlar kullan. '+brief);
 assert.deepEqual(await options('#generation-mode'),['local','exports']);await blocked();
 assert.equal(await visible('.save-prompt'),false);assert.equal(await visible('#free-help'),false);
 assert.ok(await visible('.add-mp4'));await close();
 await p.click('#lang');
 await plan('Only use free tools. 3 seconds. 0–3s. A boat on the sea.');
 await blocked();assert.equal(await value('#generation-mode'),'free');
 assert.match(await p.$eval('.save-prompt',e=>e.textContent),/Download prompt/);await close();
 await plan('3 seconds. 0–3s. A boat on the sea.');
 assert.equal(await value('#generation-mode'),'auto');assert.equal(await visible('.add-mp4'),false);
 await p.type('#provider-key','test-only-placeholder');await p.click('#approval');
 await p.select('#generation-mode','free');await blocked();
 assert.equal(await p.$eval('#approval',e=>e.checked),false);
 await p.select('#generation-mode','auto');
 await p.click('#recheck-models');await p.waitForSelector('#local-model',{visible:true});
 await p.select('#local-model','wan-14b');await blocked();
 outage=true;await p.click('#recheck-models');await idle();
 await blocked();assert.equal(await value('#generation-mode'),'local');
 assert.equal(await visible('#local-model'),false);
 assert.deepEqual(errors,[]);
 console.log('Free and local-only production · no provider calls · verified local MP4 assembly · OK');
}finally{
 await browser?.close();server?.close();comfy.close();
 if(previous===undefined)delete process.env.MOTION_COMFY_PORT;else process.env.MOTION_COMFY_PORT=previous;
 globalThis.fetch=originalFetch;rmSync(base,{recursive:true,force:true});
}
