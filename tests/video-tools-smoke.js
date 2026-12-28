import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../src/server.js';
import {workspace} from '../src/projects.js';
import {tools,run} from '../src/runtime.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Video tools '))),{server,url}=await serve(ws,0);
let browser;
try{
 const {ffmpeg,chrome}=tools(),clip=join(ws.base,'Secret project name.mp4');
 await run(ffmpeg,['-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=6','-c:v','libx264',clip]);
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--disable-background-networking','--mute-audio']});
 const film=await browser.newPage();
 await film.goto(url+'film');
 const cuts=[{start:3.25,end:5},{start:0,end:1.25}];
 await film.evaluate(cuts=>{
  localStorage.setItem('mf.lang','tr');
  sessionStorage.setItem('mf.filmPlan',JSON.stringify({aspect:'4:5',cuts}));
 },cuts);
 await film.reload();
 await (await film.waitForSelector('#file')).uploadFile(clip);
 await film.waitForSelector('#handoff:enabled');
 const [target]=await Promise.all([browser.waitForTarget(t=>t.url()===url+'video-tools',{timeout:12000}),film.click('#handoff')]);
 const page=await target.page(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{
  if(![url,'blob:'+url,'data:'].some(prefix=>r.url().startsWith(prefix)))errors.push(r.url());
  if(r.postData()?.includes('Secret project'))errors.push('Leaked source name');
 });
 const text=selector=>page.$eval(selector,node=>node.textContent);
 const shot=async name=>{
  if(process.env.MF_SCREENSHOTS)await page.screenshot({path:join(process.env.MF_SCREENSHOTS,'tools-'+name+'.png'),fullPage:true});
 };
 await page.setViewport({width:1300,height:950});
 await page.waitForSelector('#download:enabled');
 assert.equal(await text('#origin'),'Film’den alındı');
 assert.equal(await page.$eval('#aspect',el=>el.value),'4:5');
 assert.equal(await page.$$eval('#tools button',all=>all.length),10);
 assert.equal(await page.evaluate(()=>window.opener===null&&!sessionStorage.getItem('mf.handoff')),true);
 assert.match(await text('#content'),/data-media-start="3.25"/);
 assert.equal(await page.$('#content video'),null);
 await page.click('[data-id="video-use"]');
 await page.waitForSelector('#download:enabled');
 const edl=JSON.parse(await text('#content'));
 assert.deepEqual(edl.ranges,cuts.map(c=>({source:'A',...c})));
 await shot('tr');
 const session=await page.createCDPSession();
 await session.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:ws.base});
 await page.click('#download');
 for(let i=0;i<40&&!existsSync(join(ws.base,'edl.json'));i++)await new Promise(resolve=>setTimeout(resolve,50));
 assert.deepEqual(JSON.parse(readFileSync(join(ws.base,'edl.json'),'utf8')),edl);
 await page.click('#rows [data-action="down"]');
 await page.waitForSelector('#download:enabled');
 assert.equal(JSON.parse(await text('#content')).ranges[0].start,0);
 await page.click('#add');
 const field=async value=>page.$eval('#rows li:last-child [data-edge=end]',(node,value)=>{
  node.value=value;node.dispatchEvent(new Event('input'));
 },value);
 await field('0');
 assert.ok(await page.$('#download:disabled'));
 assert.equal(await text('#content'),'');
 await field('6,25');
 await page.waitForSelector('#download:enabled');
 assert.equal(JSON.parse(await text('#content')).ranges.at(-1).end,6.25);
 await page.click('#lang');
 await page.waitForFunction(()=>document.querySelector('#origin').textContent==='Edited');
 await page.waitForSelector('#download:enabled');
 assert.equal(await text('h1'),'Video tools');
 for(const width of [320,375,740,800,1024]){
  await page.setViewport({width,height:812});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
  if(width===375){
   await page.select('#tool','autoclip');
   await page.waitForSelector('#download:enabled');
   assert.equal(await text('#filename'),'plan.json');
   await shot('mobile');
  }
 }
 assert.deepEqual(errors,[]);
 console.log('Video tools · verified new-tab Film import, EDL download, edit and invalidation, TR/EN, mobile and desktop');
}finally{
 if(browser)await browser.close();
 server.close();server.closeAllConnections();
 rmSync(ws.base,{recursive:true,force:true});
}
