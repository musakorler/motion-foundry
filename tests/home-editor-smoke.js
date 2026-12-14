import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import {tools} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {serve} from '../src/server.js';

const base=mkdtempSync(join(tmpdir(),'motion editor smoke '));
delete process.env.MOTION_GEMINI_KEY;
const ws=workspace(base);
const {server,url}=await serve(ws,0);
let browser;
try{
 browser=await puppeteer.launch({executablePath:tools().chrome,headless:true,
  args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.method()==='POST'||(!r.url().startsWith(url)&&!r.url().startsWith('data:')))errors.push('Unexpected request')});
 const shot=async name=>{
  if(process.env.MF_SCREENSHOTS)await page.screenshot({path:join(process.env.MF_SCREENSHOTS,name+'.png')});
 };
 const visit=async path=>{
  await page.goto(url+path,{waitUntil:'domcontentloaded'});
  await page.waitForSelector(path?'#notice[hidden]':'#poster:enabled');
 };
 await page.setViewport({width:1440,height:894});
 await visit('');
 for(const language of ['tr','en']){
  if(await page.evaluate(()=>document.documentElement.lang)!==language)await page.click('#lang');
  await page.waitForSelector('#poster:enabled');
  await shot('ui160-home-'+language);
 }
 await visit('studio');
 assert.equal(await page.$eval('#profiles',el=>el.value),'relief');
 assert.equal(await page.$eval('[name=title]',el=>el.value),'Shape of sound');
 assert.ok(await page.$('#swatches [aria-pressed=true]'));
 assert.equal(await page.$eval('#film',c=>c.getAttribute('aria-pressed')),'false');
 for(const language of ['en','tr']){
  if(await page.evaluate(()=>document.documentElement.lang)!==language)await page.click('#lang');
  await page.waitForFunction(()=>document.getElementById('strip').width>360);
  await pause(900);
  await shot('ui160-studio-'+language);
 }
 assert.equal(await page.$eval('[name=title]',el=>el.value),'Sesin biçimi');
 await page.click('#dimensions');
 assert.equal(await page.evaluate(()=>document.activeElement.name),'width');
 assert.equal(await page.$('a[href="/voices.html"]'),null);
 await page.click('[data-tab="design"]');
 await page.focus('#film');
 await page.keyboard.press('Enter');
 await page.waitForSelector('#play[aria-pressed=true]');
 await page.keyboard.press('Space');
 await page.waitForSelector('#play[aria-pressed=false]');
 await page.click('#swatches button:nth-child(2)');
 assert.equal(await page.$eval('[name=background]',e=>e.value),'#16181c');
 await page.click('#lang');
 assert.equal(await page.$eval('[name=title]',el=>el.value),'Sesin biçimi','Changing UI language modified the edited project');
 for(const width of [320,375,720,1024]){
  await page.setViewport({width,height:800});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 // Preserve saved project defaults. A fresh workspace must never add a
 // relief profile to the user's saved library as a side effect of a visit.
 assert.equal(ws.profiles().some(p=>p.id==='relief'),false);
 ws.save({...ws.get('stack'),id:'saved-relief',title:'Private draft'});
 page.once('dialog',dialog=>dialog.accept());
 await visit('studio');
 assert.equal(await page.$eval('#profiles',el=>el.value),'saved-relief');
 assert.equal(await page.$eval('[name=title]',el=>el.value),'Private draft');
 assert.deepEqual(errors,[]);
 console.log('TR / EN preview, palettes, keyboard, saved profile, small screen and network checks passed');
}finally{
 await browser?.close();server.close();server.closeAllConnections();rmSync(base,{recursive:true,force:true});
}
