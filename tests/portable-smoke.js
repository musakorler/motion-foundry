// Exercise a single downloaded file in a clean offline directory without a server.
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,readFileSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as pause} from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import {tools,run,root} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {importStory,readStory} from '../src/stories.js';
const base=mkdtempSync(join(tmpdir(),'Foundry standalone ')),ws=workspace(base);
const file=join(base,'Motion-Foundry.html');
const {chrome,ffprobe}=tools();
copyFileSync(process.argv[2]?resolve(process.argv[2]):join(root,'START.html'),file);
let b,page;
try{
 b=await puppeteer.launch({executablePath:chrome,headless:true});
 page=await b.newPage();
 const errors=[];
 page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,240))});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 page.on('dialog',d=>d.accept());
 const cdp=await page.createCDPSession();
 await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:base});
 await page.setOfflineMode(true);
 page.setDefaultTimeout(9500);
 await page.setViewport({width:1390,height:965});
 await page.goto(pathToFileURL(file).href);
 await page.waitForFunction(()=>document.getElementById('technical').textContent.includes('1280'));
 if(process.env.SNAPSHOT)await page.screenshot({path:process.env.SNAPSHOT,fullPage:true});
 assert.equal(await page.$eval('#title',e=>e.value),'İlk sinyal');
 const setCopy=value=>page.$eval('#title',(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value);
 await setCopy('%60 enerji tasarrufu');
 await page.click('#create');
 await page.waitForSelector('#alert:not([hidden])');
 assert.match(await page.$eval('#alert',el=>el.textContent),/kaynak/);
 assert.ok(await page.$eval('#making',el=>el.hidden));
 await setCopy('İlk sinyal');
 await page.click('#boardOpen');await page.click('#boardSample');await page.click('#boardPreview');
 assert.equal(await page.$$eval('.mf-shot',a=>a.length),6);
 assert.match(await page.$eval('.mf-summary',e=>e.textContent),/30 s.*3840 × 2160.*24 fps.*720 kare/);
 await page.click('.mf-summary button');
 let plan;
 for(let i=0;i<60;i++){
  const name=readdirSync(base).find(x=>x.endsWith('.storyboard.json'));
  if(name){plan=JSON.parse(readFileSync(join(base,name)));break}
  await pause(100);
 }
 assert.equal(plan.scenes.length,6);assert.equal(plan.scenes[4].start,20);
 assert.equal(plan.source,await page.$eval('#longPrompt',e=>e.value));
 await page.click('#boardClose');
 for(const width of [320,375,760,1024,1360]){
  await page.setViewport({width,height:885});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
 }
 await page.click('#lang');
 assert.equal(await page.$eval('h1',e=>e.textContent),'Create your first scene');
 await page.click('#lang');await page.click('#s2');await page.click('#play');
 await page.waitForFunction(()=>Number(document.getElementById('scrub').value)>1.10);
 await page.click('#play');
 const controls=()=>page.evaluate(()=>{
  const el=id=>document.getElementById(id);
  return {fields:['duration','ratio','move','title','kicker'].map(id=>el(id).value),audio:el('audio').checked,
   technical:el('technical').textContent,end:el('end').textContent,time:el('time').textContent};
 });
 const apply=async text=>{
  await page.$eval('#idea',(e,text)=>{e.value=text},text);
  await page.click('#apply');
 };
 const reject=async(text,message)=>{
  const before=await controls();
  await apply(text);
  assert.deepEqual(await controls(),before,text);
  assert.match(await page.$eval('#feedback',e=>e.textContent),message,text);
 };
 const trDuration=/3–15.*tam saniye/i;
 await reject('3,5 saniye, dikey.',trDuration);
 await apply('15 saniye, “-4 saniye”');
 assert.equal(await page.$eval('#duration',e=>e.value),'15');
 assert.equal(await page.$eval('#title',e=>e.value),'-4 saniye');
 // Check both output guards independently of the quick-command parser.
 const files=readdirSync(base);
 const selected=await controls();
 await page.$eval('#duration',e=>{e.selectedIndex=-1;e.dispatchEvent(new Event('input'))});
 assert.equal((await controls()).technical,selected.technical);
 for(const id of ['save','create']){
  await page.$eval('#alert',e=>{e.hidden=true});
  await page.click('#'+id);
  assert.match(await page.$eval('#alert',e=>e.hidden?'':e.textContent),trDuration);
  assert.equal(await page.$eval('#result',e=>e.hidden),true);
 }
 await page.select('#duration','15');
 assert.deepEqual(readdirSync(base),files);
 await page.$eval('#idea',e=>{e.value=''});
 await page.type('#idea','Dikey, 3 saniye, yaklaş, “Yeni bir sinyal”');
 await page.click('#apply');
 assert.equal(await page.$eval('#move',e=>e.value),'in');
 assert.equal(await page.$eval('#title',e=>e.value),'Yeni bir sinyal');
 assert.equal(await page.$eval('#preview',e=>e.width),720);
 for(const seconds of ['3.5','0','1','2','1-2','-4','−4','16','121']){
  await reject(seconds+' saniye, yatay, uzaklaş, müziksiz, “Değişmesin”',trDuration);
 }
 await page.click('#lang');
 await reject('3.5 seconds, horizontal, zoom out, no music, “Invalid”',/whole seconds.*3–15/i);
 await page.click('#lang');
 await reject('3,5 saniye, yatay.',trDuration);
 async function saved(){
  const before=readdirSync(base);
  await page.click('#save');
  for(let i=0;i<70;i++){
   const name=readdirSync(base).find(x=>x.endsWith('.mfstory.json')&&!before.includes(x));
   if(name){
    const path=join(base,name),pack=JSON.parse(readFileSync(path));
    const {id,revision}=importStory(ws,pack);
    const stored=readStory(ws,id,revision);
    assert.equal(stored.world,pack.world.hash);
    return {path,pack};
   }
   await pause(100);
  }
  throw Error('Missing download');
 }
 const save1=await saved();
 assert.equal(save1.pack.episode.title,'Yeni bir sinyal');
 assert.equal(save1.pack.episode.duration,3);
 assert.equal(save1.pack.episode.audio,true);
 await page.click('#create');
 await page.waitForSelector('#ready:not([hidden]), #alert:not([hidden])',{visible:true,timeout:20000});
 assert.equal(await page.$eval('#alert',e=>e.hidden),true);
 await page.waitForFunction(()=>document.querySelector('#movie').readyState>=2);
 const url=await page.$eval('#download',e=>e.href);
 assert.ok(url.startsWith('blob:'));
 await page.click('#download');
 let movie;
 for(let i=0;i<70&&!movie;i++){
  await pause(100);movie=readdirSync(base).find(s=>/\.(mp4|webm)$/.test(s));
 }
 assert.ok(movie);
 const {stdout}=await run(ffprobe,['-v','error','-count_frames','-show_streams','-of','json',join(base,movie)]);
 const streams=JSON.parse(stdout).streams;
 const v=streams.find(s=>s.codec_type==='video');
 assert.ok(v.width===720&&v.height===1280&&Number(v.nb_read_frames)>30);
 assert.ok(streams.find(s=>s.codec_type==='audio'));
 console.log('Offline video',v.width,v.height,v.codec_name,v.nb_read_frames);
 const upload=async(target,path)=>(await page.$(target)).uploadFile(path);
 await upload('#imageInput',join(root,'studio/winter.jpg'));
 await page.waitForFunction(()=>document.querySelector('#photo').getAttribute('aria-pressed')==='true');
 const save2=await saved();
 assert.notEqual(save1.pack.world.hash,save2.pack.world.hash);
 await upload('#projectInput',save1.path);
 await page.waitForFunction(()=>document.querySelector('#title').value==='Yeni bir sinyal');
 assert.equal(await page.$eval('#duration',e=>e.value),'3');
 await upload('#projectInput',save2.path);
 await page.waitForFunction(()=>document.querySelector('#photo').getAttribute('aria-pressed')==='true');
 assert.equal((await saved()).pack.world.hash,save2.pack.world.hash);
 assert.deepEqual(errors,[]);
 console.log('Offline launch, local image, mobile fit, TR/EN, playback, project round trip and Studio import passed');
}catch(e){
 const alert=await page?.evaluate(()=>document.querySelector('#alert:not([hidden])')?.innerText).catch(()=>null);
 if(alert)console.error(alert);
 throw e;
}finally{await b?.close();rmSync(base,{recursive:true,force:true})}
