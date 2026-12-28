import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {workspace} from '../src/projects.js';
import {tools} from '../src/runtime.js';
import {serve} from '../src/server.js';
const ws=workspace(mkdtempSync(join(tmpdir(),'Üretim seçenekleri ')));
const {server,url}=await serve(ws,0);
let browser;
try{
 browser=await puppeteer.launch({headless:true,executablePath:tools().chrome,args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage(),errors=[],calls=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('request',r=>{
  if(!r.url().startsWith(url)&&!r.url().startsWith('data:'))errors.push(r.url());
  if(r.method()==='POST')calls.push([r.url(),r.postData()]);
 });
 await page.goto(url,{waitUntil:'networkidle0'});
 assert.deepEqual(calls,[]);
 assert.equal((await fetch(url+'api/production-options',{method:'POST'})).status,403);
 for(const [language,width] of [['tr',1320],['en',320]]){
  await page.setViewport({width,height:920});
  if(await page.$eval('html',el=>el.lang)!==language)await page.click('#lang');
  await page.focus('#capacity');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#choose-ai');
  assert.equal((await page.$$('.capacity-list>div')).length,4);
  assert.ok(await page.$eval('.capacity-list',el=>el.innerText.includes('ComfyUI')||el.innerText.includes('wan-')));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await page.$eval('#panel',el=>el.scrollWidth<=el.clientWidth+1));
  if(process.env.MOTION_SHOTS)await page.screenshot({path:join(process.env.MOTION_SHOTS,'capacity-'+language+'.png')});
  if(language==='tr')await page.keyboard.press('Escape');
  else await page.click('#choose-ai');
  assert.equal(await page.$eval('#modes button[aria-pressed=true]',el=>el.id),language==='tr'?'auto':'ai');
 }
 assert.deepEqual(calls,Array(2).fill([url+'api/production-options','{}']));
 assert.deepEqual(errors,[]);
 console.log('Device and cloud · optional checks, no media or keys, TR / EN, keyboard and 320 px passed.');
}finally{
 await browser?.close();server.close();server.closeAllConnections();rmSync(ws.base,{recursive:true,force:true,maxRetries:3});
}
