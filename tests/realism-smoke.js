// Exercise the self-hosted editor, the local media route and actual exports.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {tools} from '../src/runtime.js';
import {workspace,read} from '../src/projects.js';
import {serve} from '../src/server.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Işık ve malzeme ')));
const {server,url}=await serve(ws,0);
let browser;
try{
 const rt=tools();
 browser=await puppeteer.launch({executablePath:rt.chrome,headless:true,
  args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage(),errors=[];
 page.setDefaultTimeout(150000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('data:'))errors.push(r.url())});
 await page.setViewport({width:1360,height:940});
 await page.goto(url+'realism');
 await page.waitForSelector('#render:enabled');
 if(await page.$eval('#lang',b=>b.textContent)==='TR')await page.click('#lang');
 assert.equal((await page.$$('#layers input:checked')).length,11);
 if(process.env.MOTION_SHOTS)await page.screenshot({path:join(process.env.MOTION_SHOTS,'realism-desktop.png'),fullPage:true});
 await page.click('#toggle');
 assert.equal((await page.$$('#layers input:checked')).length,0);
 await page.click('#toggle');await page.click('#build');
 assert.equal(await page.$eval('#current',e=>e.textContent),'0 / 11');
 await page.$eval('#time',bar=>{bar.value=8;bar.dispatchEvent(new Event('input'))});
 assert.match(await page.$eval('#current',e=>e.textContent),/^11 \/ 11/);
 await page.click('#lang');
 assert.equal(await page.$eval('html',e=>e.lang),'en');
 await page.select('#aspect','9:16');await page.select('#size','360');await page.select('#duration','3');
 await page.setViewport({width:320,height:780});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
 if(process.env.MOTION_SHOTS)await page.screenshot({path:join(process.env.MOTION_SHOTS,'realism-mobile.png'),fullPage:true});
 await page.click('#build');
 await page.click('#bloom');
 await page.click('#accelerate');
 await page.click('#render');
 await page.waitForFunction(()=>document.querySelector('#results a')||document.querySelector('#status.error'));
 assert.equal(await page.$eval('#status',e=>e.textContent),'72 frames verified.');
 const link=await page.$eval('#results a',a=>a.href);
 assert.equal((await fetch(link,{method:'HEAD'})).status,200);
 const report=read(join(ws.exports,new URL(link).pathname.split('/')[2],'report.json'));
 assert.equal(report.settings.effects.bloom,false);
 assert.equal(report.qa.backend.requested,'auto');
 assert.deepEqual([report.qa.frames,report.qa.width,report.qa.height],[72,360,640]);
 assert.equal((await (await fetch(url+'api/deliveries')).json())[0].source,'realism');
 if(rt.blender){
  await page.click('#blend');
  await page.waitForSelector('#results a[href$=".blend"]');
  const blend=await page.$eval('#results a',a=>a.href);
  const check=await fetch(blend,{method:'HEAD'});
  assert.equal(check.status,200);
  assert.match(check.headers.get('content-disposition'),/attachment/);
  assert.ok(+check.headers.get('content-length')>1024);
 }else assert.ok(await page.$('#blend:disabled'));
 assert.deepEqual(errors,[]);
 console.log('Studio 3D passed · TR / EN, mobile, build, toggles, MP4, '+(rt.blender?'Blender':'Blender absent')+'.');
}finally{
 await browser?.close();server.close();server.closeAllConnections();rmSync(ws.base,{recursive:true,force:true});
}
