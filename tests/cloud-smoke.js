// Download local notebook JSON in a real browser. Never run its cells.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {workspace} from '../src/projects.js';
import {tools} from '../src/runtime.js';
import {serve} from '../src/server.js';

const base=mkdtempSync(join(tmpdir(),'Studio notebook ')),ws=workspace(base);
const originalFetch=globalThis.fetch,previous=process.env.MOTION_COMFY_PORT;
const comfy=createServer((req,res)=>res.writeHead(503).end());
const errors=[],posts=[];
let server,browser;
globalThis.fetch=async()=>{errors.push('Unexpected server fetch');throw Error('Offline test')};
try{
 comfy.listen(0,'127.0.0.1');await once(comfy,'listening');
 process.env.MOTION_COMFY_PORT=String(comfy.address().port);
 const app=await serve(ws,0,{});
 server=app.server;
 browser=await puppeteer.launch({executablePath:tools().chrome,headless:true,args:['--disable-background-networking','--mute-audio']});
 const guard=async page=>{
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request',r=>{
   const {origin,pathname,protocol}=new URL(r.url());
   if(['blob:','data:'].includes(protocol))return r.continue();
   if(origin!==new URL(app.url).origin||r.headers()['x-motion-key']){errors.push(pathname);return r.abort()}
   if(r.method()==='POST'){
    if(!['/api/brief','/api/cloud-notebook'].includes(pathname)){errors.push(pathname);return r.abort()}
    posts.push({pathname,body:JSON.parse(r.postData())});
   }
   return r.continue();
  });
 };
 const p=await browser.newPage();await guard(p);
 await p.evaluateOnNewDocument(()=>localStorage.setItem('mf.lang','tr'));
 await p.goto(app.url);await p.waitForFunction(()=>document.querySelector('#heading').textContent);
 await p.click('#ai');await p.select('#world','none');
 const plan=async prompt=>{
  await p.$eval('#prompt',(e,v)=>e.value=v,prompt);await p.click('#plan');
  await p.waitForSelector('#panel[open] #produce',{visible:true});
 };
 await plan('Sadece yerelde çalış. 3 saniye. 0–3s. Mavi deniz.');
 assert.equal(await p.$eval('.notebook',e=>!!e.getClientRects().length),false);
 const count=(await browser.pages()).length;
 await p.$eval('.notebook',e=>e.click());
 assert.equal((await browser.pages()).length,count);
 await p.click('#close');await p.waitForFunction(()=>!document.querySelector('#provider-key'));
 await plan('Sadece ücretsiz araçlar kullan. 6 saniye. 0–3s. Liman. 3–6s. Deniz.');
 const text='A blue boat drifts across the bay.';
 await p.$eval('.mf-shot textarea',(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},text);
 await p.evaluate(()=>sessionStorage.setItem('mf.private','must stay here'));
 const [target]=await Promise.all([browser.waitForTarget(t=>t.url()===app.url+'cloud',{timeout:12000}),p.click('.notebook')]);
 const page=await target.page();await guard(page);
 await page.waitForSelector('#download:enabled');
 assert.equal(await page.$eval('#prompt',e=>e.value),text);
 assert.equal(await page.evaluate(()=>window.opener===null&&!sessionStorage.length),true);
 assert.equal(await p.evaluate(()=>sessionStorage.getItem('mf.private')),'must stay here');
 assert.equal(await page.$eval('#free',e=>e.hidden),false);
 assert.equal(await page.$eval('#seconds',e=>e.value),'3');
 assert.deepEqual(posts.map(p=>p.pathname),['/api/brief','/api/brief']);
 const cdp=await page.createCDPSession();
 await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:base});
 const shot=async name=>{
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(process.env.MF_SCREENSHOTS)await page.screenshot({path:join(process.env.MF_SCREENSHOTS,'cloud-'+name+'.png'),fullPage:true});
 };
 await page.setViewport({width:1260,height:850});await shot('tr');
 const download=async(target,model='wan-1.3b')=>{
  await page.select('#target',target);await page.select('#model',model);
  const file=join(base,'motion-foundry-'+target+'-'+model+'.ipynb');
  await page.click('#download');
  for(let i=0;i<100&&!existsSync(file);i++)await new Promise(resolve=>setTimeout(resolve,50));
  assert.ok(existsSync(file),await page.$eval('#error',e=>e.textContent));
  const nb=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(nb.nbformat,4);
  assert.ok(nb.cells.every(c=>c.cell_type!=='code'||c.execution_count===null&&!c.outputs.length));
  assert.ok(JSON.stringify(nb).includes(Buffer.from(text).toString('base64')));
  assert.equal(posts.at(-1).body.target,target);
 };
 await download('colab');
 assert.deepEqual(posts.at(-1).body,{target:'colab',model:'wan-1.3b',prompt:text,aspect:'16:9',seconds:3,seed:42,language:'tr'});
 await page.click('#lang');await page.reload();
 assert.equal(await page.$eval('#prompt',e=>e.value),'');
 assert.ok(await page.$('#download:disabled'));
 const field=(selector,value)=>page.$eval(selector,(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},value);
 await field('#prompt','a'.repeat(1501));assert.ok(await page.$('#download:disabled'));
 await field('#prompt',text);await field('#seed',-1);assert.ok(await page.$('#download:disabled'));
 await field('#seed',2147483647);await page.select('#seconds','5');await page.select('#aspect','9:16');
 await page.setViewport({width:360,height:800});await shot('en-mobile');
 for(const target of ['kaggle','runpod','jupyter'])await download(target,'wan-14b');
 assert.deepEqual(posts.at(-1).body,{target:'jupyter',model:'wan-14b',prompt:text,aspect:'9:16',seconds:5,seed:2147483647,language:'en'});
 for(const model of ['wan-2.2-5b','wan-2.2-a14b']){
  await download('jupyter',model);
  assert.equal(posts.at(-1).body.model,model);
 }
 // A handoff may never produce an undersized notebook silently.
 const handoff=async seconds=>{
  await page.evaluate(seconds=>sessionStorage.setItem('mf.notebook',JSON.stringify({prompt:'Boat',seconds,aspect:'16:9'})),seconds);
  await page.reload();
 };
 await handoff(10);
 assert.equal(await page.$eval('#seconds',el=>el.value),'');
 assert.match(await page.$eval('#error',el=>el.textContent),/0–5 s, 5–10 s/);
 await page.select('#seconds','5');
 assert.ok(await page.$('#download:disabled'));
 await handoff(9.96);
 assert.match(await page.$eval('#error',el=>el.textContent),/0–5 s, 5–9.96 s/);
 assert.ok(await page.$('#download:disabled'));
 await handoff(4.25);
 await page.waitForSelector('#download:enabled');
 assert.equal(await page.$eval('#seconds',el=>el.value),'5');
 await page.select('#seconds','4');
 assert.ok(await page.$('#download:disabled'));
 assert.equal(posts.length,8);assert.deepEqual(errors,[]);
 console.log('Studio notebooks · one-shot transfer, 6 offline downloads, TR/EN, no provider calls');
}finally{
 await browser?.close();server?.close();comfy.close();
 if(previous===undefined)delete process.env.MOTION_COMFY_PORT;else process.env.MOTION_COMFY_PORT=previous;
 globalThis.fetch=originalFetch;rmSync(base,{recursive:true,force:true});
}
