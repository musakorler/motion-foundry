// Exercise a local upload, edit lists and batch downloads in the real editor.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {run,tools} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {serve} from '../src/server.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Film kurgu listesi ')));
const {server,url}=await serve(ws,0);
let browser;
try{
 const file=join(ws.base,'Örnek klip.mp4');
 const {chrome,ffmpeg}=tools();
 await run(ffmpeg,['-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=3',
  '-f','lavfi','-i','sine=frequency=475:sample_rate=48000:duration=3','-c:v','libx264','-c:a','aac',file]);
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--disable-background-networking','--mute-audio']});
 const page=await browser.newPage(),errors=[],requests=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{
  if(request.method()==='POST')requests.push(JSON.parse(decodeURIComponent(request.headers()['x-motion-edit'])));
  if(![url,'data:','blob:'+url].some(prefix=>request.url().startsWith(prefix)))errors.push('Unexpected request');
 });
 const shot=async name=>{
  if(process.env.MF_SCREENSHOTS)await page.screenshot({path:join(process.env.MF_SCREENSHOTS,'film-'+name+'.png'),fullPage:true});
 };
 const field=(selector,value,event='input')=>page.$eval(selector,(node,value,event)=>{
  node.value=value;node.dispatchEvent(new Event(event,{bubbles:true}));
 },value,event);
 const text=selector=>page.$eval(selector,el=>el.textContent);
 const load=async plan=>{
  await page.evaluate(plan=>sessionStorage.setItem('mf.filmPlan',JSON.stringify(plan)),plan);
  await page.reload();
  await (await page.waitForSelector('#file')).uploadFile(file);
  await page.waitForFunction(()=>document.getElementById('video').videoWidth===320&&!document.getElementById('timeline').disabled);
 };
 const exportFilm=async()=>{
  const [response]=await Promise.all([page.waitForResponse(r=>r.url()===url+'api/edit-film'),page.click('#export')]);
  await page.waitForSelector('#export:enabled');
  assert.ok(response.ok(),await text('#notice'));
 };
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await page.setViewport({width:1440,height:1000});
 await page.goto(url+'film');
 assert.ok(await page.$('#cutPanel[hidden]'));
 assert.ok(await page.$('#ratios[hidden]'));
 await shot('empty');
 await page.evaluate(()=>localStorage.setItem('mf.lang','tr'));
 // An ordinary single cut requires no new settings or expanded controls.
 await load({});
 assert.ok(await page.$('#cutPanel:not([open]):not([hidden])'));
 assert.ok(await page.$('#ratios:not([open]):not([hidden])'));
 assert.ok(await page.$('#focus[hidden]'));
 await field('#start',.25,'change');await field('#end',1.5,'change');
 await shot('single');
 await exportFilm();
 await page.waitForSelector('#result:not([hidden])');
 assert.deepEqual(requests.shift(),{start:.25,end:1.5,speed:1,aspect:'source',fit:'contain',size:'source',
  look:'natural',fade:false,volume:1,normalize:false,title:'',format:'mp4'});
 await page.focus('#ratios summary');await page.keyboard.press('Space');
 assert.ok(await page.$('#ratios[open]'));
 await page.click('#ratioOptions input[value="4:5"]');
 await page.click('#ratios summary');
 assert.match(await text('#ratioSummary'),/4:5/);
 await load({cuts:[{start:0,end:1},{start:3,end:4}]});
 assert.ok(await page.$('#planWarning:not([hidden])'));
 assert.ok(await page.$('#export:disabled'));
 await page.click('#discardPlan');
 assert.ok(await page.$('#export:enabled'));
 const first={start:0,end:.5},last={start:2,end:3};
 await load({cuts:[first],aspect:'16:9',aspects:['16:9','1:1'],fit:'cover',focusX:.75});
 assert.ok(await page.$('#cutPanel:not([open])'));
 assert.ok(await page.$('#ratios[open]'));
 assert.equal(await text('#outDuration'),'00:00.500');
 await page.focus('#cutPanel summary');await page.keyboard.press('Enter');
 await page.click('#addCut');
 assert.equal(await text('#listTitle'),'Kurgu listesi');
 assert.ok(await page.$('#ratioOptions input[value="16:9"]:checked:disabled'));
 assert.ok(await page.$('#ratioOptions input[value="1:1"]:checked:enabled'));
 await field('#start',last.start,'change');await field('#end',last.end,'change');
 assert.equal(await text('#outDuration'),'00:00.500');
 await page.focus('#addCut');await page.keyboard.press('Enter');
 assert.equal(await text('#outDuration'),'00:01.500');
 await page.select('#speed','1.5');
 assert.equal(await text('#outDuration'),'00:01.000');
 await page.select('#speed','1');
 await page.click('#cutList li:last-child [data-action=up]');
 assert.match(await text('#cutList li:first-child'),/00:02.000/);
 await page.click('#cutList li:last-child [data-action=load]');
 assert.equal(await page.$eval('#start',el=>el.valueAsNumber),0);
 await page.click('#playSequence');
 await page.waitForSelector('#cutList li:first-child[aria-current=true]');
 await page.waitForSelector('#cutList li:last-child[aria-current=true]');
 await page.waitForFunction(()=>document.getElementById('video').paused&&!document.querySelector('#cutList [aria-current=true]'));
 assert.equal(await page.$eval('#video',el=>el.currentTime),first.end);
 await page.select('#aspect','1:1');
 assert.ok(await page.$('#ratioOptions input[value="16:9"]:checked:enabled'));
 assert.ok(await page.$('#ratioOptions input[value="1:1"]:checked:disabled'));
 await page.click('#ratioOptions input[value="9:16"]');
 await field('#focusY',.6);
 assert.deepEqual(await page.$eval('#focusY',el=>[el.labels.length,el.getAttribute('aria-valuetext')]),[1,'60%']);
 const position=()=>page.$eval('#video',el=>el.style.objectPosition);
 assert.equal(await position(),'75% 60%');
 await page.click('#compare');assert.equal(await position(),'50% 50%');
 await page.click('#compare');assert.equal(await position(),'75% 60%');
 await shot('tr');
 await page.click('#lang');
 assert.equal(await text('#listTitle'),'Edit list');
 assert.equal(await text('#export'),'Export 3 files ↗');
 for(const width of [320,375,720,944,1024]){
  await page.setViewport({width,height:812});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
  if(width===375)await shot('mobile');
 }
 await page.setViewport({width:1440,height:1000});
 await page.click('#cutPanel summary');
 assert.match(await text('#exportCuts'),/2 cuts/);
 assert.ok(await page.$('#exportCuts:not([hidden])'));
 await exportFilm();
 assert.equal(requests.length,1);
 assert.deepEqual(requests[0].cuts,[last,first]);
 assert.equal(requests[0].start,undefined);
 assert.equal(requests[0].focusX,.75);assert.equal(requests[0].focusY,.6);
 assert.deepEqual(requests[0].aspects,['1:1','16:9','9:16']);
 await page.waitForSelector('#batchResults:not([hidden]) a[download]');
 const links=await page.$$eval('#batchResults a[download]',els=>els.map(a=>[a.href,a.download]));
 assert.equal(links.length,3);
 assert.equal(new Set(links.map(([,name])=>name)).size,3);
 assert.deepEqual(await page.$$eval('#batchResults a[target][href^="/exports/"]',els=>els.map(a=>a.href)),links.map(([link])=>link));
 assert.deepEqual(await page.$$eval('#batchResults a[href^="/finish?"]',els=>els.map(a=>new URL(a.href).searchParams.get('id'))),
  links.map(([link])=>new URL(link).pathname.split('/')[2]));
 for(const [link] of links)assert.equal((await fetch(link,{method:'HEAD'})).status,200);
 await shot('en-results');
 await page.click('#center');assert.equal(await position(),'50% 50%');
 assert.ok(await page.$('#batchResults[hidden]'));
 await page.click('#cutPanel summary');
 await page.click('#cutList [data-action=down]');
 assert.match(await text('#cutList li:first-child'),/00:00.000/);
 await page.click('#cutList [data-action=remove]');
 await page.click('#cutList [data-action=remove]');
 assert.ok(await page.$('#playSequence[hidden]'));
 await page.select('#fit','contain');
 await page.click('#ratioOptions input[value="16:9"]');
 await page.click('#ratioOptions input[value="9:16"]');
 await exportFilm();
 await page.waitForSelector('#result:not([hidden])');
 assert.equal(await page.$eval('#finish:not([hidden])',a=>new URL(a.href).searchParams.get('id')),
  await page.$eval('#result',a=>new URL(a.href).pathname.split('/')[2]));
 assert.equal(requests.length,2);
 assert.equal(requests[1].cuts,undefined);
 assert.equal(requests[1].aspects,undefined);
 assert.equal(requests[1].focusX,undefined);
 assert.deepEqual([requests[1].start,requests[1].end],[0,.5]);
 await page.evaluate(()=>{for(let i=0;i<13;i++)document.getElementById('addCut').click()});
 assert.equal((await page.$$('#cutList li')).length,12);
 assert.ok(await page.$('#addCut:disabled'));
 await load({cuts:[first,last]});
 assert.ok(await page.$('#cutPanel[open]'));
 assert.equal(await text('#outDuration'),'00:01.500');
 await load({cuts:[first],size:'720',fps:60,aspect:'9:16',fit:'cover'});
 assert.equal(await page.$eval('#fps',el=>el.value),'60');
 assert.match(await text('#outDetail'),/720 × 1280/);
 assert.match(await text('#previewHint'),/enlarged/);
 await exportFilm();
 assert.equal(requests.at(-1).fps,60);
 assert.equal(requests.at(-1).size,'720');
 assert.match(await text('#status'),/60 fps/);
 assert.match(await text('#status'),/Upscaled/);
 await page.select('#fps','source');
 assert.ok(await page.$('#result[hidden]'));
 assert.deepEqual(errors,[]);
 console.log('Film UI passed · TR / EN, keyboard, narrow screens, edit list, sequence preview, crop focus, batch and single downloads.');
}finally{
 await browser?.close();server.close();server.closeAllConnections();rmSync(ws.base,{recursive:true,force:true});
}
