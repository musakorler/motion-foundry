import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {tools,root} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {serve} from '../src/server.js';

const base=mkdtempSync(join(tmpdir(),'motion welcome smoke '));
delete process.env.MOTION_GEMINI_KEY;
const {server,url}=await serve(workspace(base),0);
let b,p;
try{
 b=await puppeteer.launch({executablePath:tools().chrome,headless:true});
 p=await b.newPage();
 p.setDefaultTimeout(11000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())});
 p.on('request',r=>{if(r.url().endsWith('/api/generate'))errors.push('Unexpected generation request')});
 const home=async()=>{
  await p.goto(url,{waitUntil:'networkidle0'});
  await p.waitForFunction(()=>document.getElementById('heading').textContent);
  if(await p.$eval('#lang',e=>e.textContent)==='TR')await p.click('#lang');
 };
 const desktop={width:1360,height:895};
 await p.setViewport(desktop);
 await home();
 assert.ok(await p.$eval('#frame',img=>img.naturalWidth>250));
 await p.click('#idea');
 if(process.env.SNAPSHOT)await p.screenshot({path:process.env.SNAPSHOT});
 await p.setViewport({width:375,height:812});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.setViewport(desktop);
 await p.click('#knowledge');
 assert.equal(await p.$$eval('#panel details',a=>a.length),16);
 await p.click('#close');
 await p.click('#plan');
 await p.waitForSelector('#panel button.hot');
 assert.match(await p.$eval('#body',e=>e.textContent),/Mira/);
 await Promise.all([p.waitForNavigation(),p.click('#panel button.hot')]);
 assert.ok(p.url().includes('/stories?id='));
 await p.waitForSelector('canvas');
 console.log('TR home → locked story passed');
 await home();
 await p.click('#film');
 await p.click('#idea');
 await p.click('#plan');
 await p.waitForSelector('#panel button.hot');
 await Promise.all([p.waitForNavigation(),p.click('#panel button.hot')]);
 const file=await p.waitForSelector('#file');
 await file.uploadFile(join(root,'examples/winter/plain.mp4'));
 await p.waitForFunction(()=>document.getElementById('title').value==='Günün ilk ışığı');
 assert.equal(await p.$eval('#aspect',e=>e.value),'9:16');
 console.log('TR home → edit title and portrait framing passed');
 await home();
 await p.click('#ai');
 await p.select('#world','kepler');
 await p.click('#idea');
 await p.click('#plan');
 await p.waitForSelector('.thumbs img');
 assert.equal(await p.$$eval('.thumbs img',x=>x.length),3);
 assert.equal(await p.$eval('#produce',e=>e.disabled),true);
 assert.equal(await p.$$eval('.mf-shot',x=>x.length),6);
 await p.click('#close');
 await p.click('#lang');
 await p.click('#next');
 await p.waitForFunction(()=>document.getElementById('frame').complete&&document.getElementById('frame').naturalWidth>250);
 await p.click('#exports');
 await p.waitForSelector('#panel[open]');
 await p.click('#close');
 assert.deepEqual(errors,[]);
 console.log('Reference preview, EN, mobile, exports and local-only safeguards passed');
 // Use the real loopback planner. A deep link must never start generation.
 const promoRequests=[];
 await p.setRequestInterception(true);
 p.on('request',r=>{
  if(!r.url().startsWith(url)&&!r.url().startsWith('data:')){errors.push('Unexpected external request');return r.abort()}
  if(r.method()==='POST'){
   if(r.url()!==url+'api/brief'){errors.push('Unexpected production request');return r.abort()}
   promoRequests.push(JSON.parse(r.postData()));
  }
  return r.continue();
 });
 const preview=async()=>{
  const [response]=await Promise.all([p.waitForResponse(r=>r.url()===url+'api/brief'),p.click('#plan')]);
  assert.equal(response.status(),200);
  return response.json();
 };
 await p.goto(url+'?mode=promo',{waitUntil:'networkidle0'});
 await p.waitForSelector('#promo[aria-pressed="true"]');
 assert.equal(promoRequests.length,0);
 for(const lang of ['tr','en']){
  if(await p.evaluate(()=>document.documentElement.lang)!==lang)await p.click('#lang');
  assert.equal(await p.$eval('#promo',e=>e.textContent),lang==='tr'?'Tanıtım':'Promo');
  await p.click('#idea');
  const plan=await preview();
  assert.equal(plan.status,'ready');
  assert.equal(plan.project.engine,'hyperframes');
  assert.equal(plan.project.promo.language,lang);
  assert.equal(plan.rendered,false);
  await p.waitForSelector('#panel[open] #promo-render');
  assert.equal(await p.$$eval('.promo-scenes [name=headline]',els=>els.length),plan.project.promo.scenes.length);
  assert.equal(await p.$eval('.promo-scenes [name=detail]',e=>e.disabled),false);
  const seek='.promo-monitor-timeline input';
  assert.equal(await p.$eval('.promo-monitor canvas',e=>e.width),plan.project.width);
  await p.$eval(seek,el=>{el.value=0;el.dispatchEvent(new Event('input'))});
  await p.click('.promo-monitor-play');
  await p.waitForFunction(s=>document.querySelector(s).valueAsNumber>2,{},seek);
  await p.click('.promo-monitor-play');
  await p.select('.promo-scenes select','daylight');
  await p.$eval('.promo-scenes [name=headline]',el=>{el.value='New copy';el.dispatchEvent(new Event('input'))});
  assert.equal(await p.$eval('.promo-monitor canvas',el=>el.getAttribute('aria-label')),'New copy');
  await p.setViewport({width:360,height:750});
  assert.ok(await p.$eval('#panel',e=>e.scrollWidth<=e.clientWidth+1));
  await p.setViewport(desktop);
  await p.click('#close');
  await p.$eval('#prompt',(el,text)=>{el.value=text},lang==='tr'?'Harita ile “Parsel” tanıtımı':'A promo with a map titled “Parcel”');
  const blocked=await preview();
  assert.equal(blocked.status,'blocked');
  assert.equal(blocked.project,null);
  assert.ok(blocked.modules.includes('footage'));
  await p.waitForSelector('#panel[open] .mf-warning');
  assert.equal(await p.$('#promo-render'),null);
  await p.click('#close');
 }
 assert.equal(promoRequests.length,4);
 assert.ok(promoRequests.every(r=>r.mode==='promo'&&r.world==='none'));
 assert.deepEqual(errors,[]);
 console.log('Promo deep link, TR/EN local plans and blocked map without footage passed');
}catch(e){
 console.error(await p?.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>null));
 throw e;
}finally{
 await b?.close();server.close();server.closeAllConnections();rmSync(base,{recursive:true,force:true});
}
