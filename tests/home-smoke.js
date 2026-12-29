import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import {tools,root} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {serve} from '../src/server.js';

const base=mkdtempSync(join(tmpdir(),'motion welcome smoke '));
delete process.env.MOTION_GEMINI_KEY;
const {server,url}=await serve(workspace(base),0);
let b,p;
try{
 b=await puppeteer.launch({executablePath:tools().chrome,headless:true,
  args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader'],
  downloadBehavior:{policy:'allow',downloadPath:base}});
 p=await b.newPage();
 p.setDefaultTimeout(30000);
 const errors=[];
 let artRequests=0;
 p.on('request',r=>{
  if(r.url()===url+'promo-art.js')artRequests++;
  if(/\/(?:api\/)?(?:realism|video-tools|pavilion-blend)/.test(new URL(r.url()).pathname))
   errors.push('Unexpected optional tool on the home path');
 });
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())});
 p.on('request',r=>{if(r.url().endsWith('/api/generate'))errors.push('Unexpected generation request')});
 const home=async()=>{
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.getElementById('heading').textContent&&
   !document.getElementById('poster').disabled);
  if(await p.$eval('#lang',e=>e.textContent)==='TR')await p.click('#lang');
  await p.waitForSelector('#poster:enabled');
  assert.equal(await p.$eval('#sampleTitle',e=>e.textContent),'Işık ve Form');
 };
 const desktop={width:1360,height:895};
 await p.setViewport(desktop);
 await home();
 assert.equal(await p.$('a[href="/voices.html"]'),null);
 assert.equal(await p.$eval('#poster',e=>e.getAttribute('aria-pressed')),'false');
 const frame=()=>p.$eval('#preview',canvas=>{
  const small=document.createElement('canvas');
  small.width=96;small.height=54;
  small.getContext('2d').drawImage(canvas,0,0,96,54);
  return small.toDataURL();
 });
 const poster=await frame();
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await pause(160);
 assert.equal(await frame(),poster);
 await p.focus('#poster');
 await p.keyboard.press('Enter');
 await p.waitForSelector('#poster[aria-pressed=true]');
 await pause(300);
 await p.keyboard.press('Space');
 await p.waitForSelector('#poster[aria-pressed=false]');
 assert.notEqual(await frame(),poster);
 await p.click('#prev');
 await p.waitForSelector('#poster:enabled');
 assert.match(await p.$eval('#sampleTitle',e=>e.textContent),/sinyal/i);
 await p.click('#next');
 await p.waitForSelector('#poster:enabled');
 await p.click('#lang');
 await p.waitForSelector('#poster:enabled');
 assert.equal(await p.$eval('#sampleTitle',e=>e.textContent),'Light and Form');
 await Promise.all([p.waitForNavigation(),p.click('#open-sample')]);
 await p.waitForFunction(()=>document.querySelector('#settings')?.textContent.includes('Light and Form'));
 assert.equal(await p.evaluate(async()=>(await (await fetch('/api/library')).json()).stories.length),0);
 await p.click('#episodes');
 await p.waitForSelector('#content .item');
 assert.match(await p.$eval('#content',el=>el.textContent),/Kepler/);
 await home();
 console.log('Keyboard sample preview, reduced motion, localized unsaved project and legacy examples passed');
 if(process.env.SNAPSHOT)await p.screenshot({path:process.env.SNAPSHOT});
 assert.equal(await p.$eval('#auto',el=>el.getAttribute('aria-pressed')),'true');
 assert.deepEqual(await p.$$eval('#modes button',els=>els.map(el=>el.id)),['auto','promo','story','film','ai']);
 assert.deepEqual(await p.$$eval('.tool-grid a',els=>els.map(el=>el.pathname)),
  ['/film','/stories','/studio','/cad','/finish','/realism','/cloud','/video-tools']);
 await p.click('#story');
 assert.equal(await p.$eval('#world',el=>el.value),'pavilion');
 await p.click('#idea');
 await p.click('#plan');
 await p.waitForSelector('#panel button.hot');
 assert.match(await p.$eval('#body',e=>e.textContent),/Işık ve Form/);
 await p.click('#close');
 await p.select('#world','kepler');
 await p.click('#idea');
 await p.setViewport({width:375,height:812});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.setViewport(desktop);
 await p.click('#knowledge');
 assert.equal(await p.$$eval('#panel details',a=>a.length),16);
 await p.click('#close');
 await p.click('#plan');
 await p.waitForSelector('#panel button.hot');
 assert.match(await p.$eval('#body',e=>e.textContent),/Mira/);
 assert.match(await p.$eval('.tool-summary',e=>e.textContent),/FFmpeg/);
 assert.match(await p.$eval('#panel button.hot',e=>e.textContent),/onayla/);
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
 const promoRequests=[],reviews=[],approved=[];
 let mockMissing=false;
 await p.setRequestInterception(true);
 p.on('request',r=>{
  if(!r.url().startsWith(url)&&!r.url().startsWith('data:')){errors.push('Unexpected external request');return r.abort()}
  if(r.method()==='POST'){
   if(r.url()===url+'api/brief')promoRequests.push(JSON.parse(r.postData()));
   else if(r.url()===url+'api/tool-review'){
    reviews.push(JSON.parse(r.postData()));
    if(mockMissing)return r.respond({status:200,contentType:'application/json',body:JSON.stringify({
     tools:[{id:'three',name:'Three.js',available:false,issue:'Missing',reason:'Geometry',download:{source:'https://example.invalid/three'}}],
     canProceed:false
    })});
   }else if(r.url()===url+'api/render-approved'){
    approved.push(JSON.parse(r.postData()));
    return r.respond({status:200,contentType:'application/json',body:JSON.stringify({
     id:'mock',ok:true,url:'/exports/mock/movie.mp4',qa:{width:1920,height:1080,duration:16,bytes:1024}
    })});
   }else if(r.url()!==url+'api/promo-review'){errors.push('Unexpected production request');return r.abort()}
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
 assert.equal(artRequests,0,'Only a ready promo plan should fetch the drawing bundle');
 assert.equal(await p.$eval('#promo-depth',e=>e.value),'auto');
 const seek='.promo-monitor-timeline input';
 // Only compare the artwork half of the frame. Text edits must not
 // masquerade as a different drawing or a working backwards seek.
 const artAt=frame=>p.$eval(seek,(slider,frame)=>{
  slider.value=frame;slider.dispatchEvent(new Event('input'));
  const canvas=document.querySelector('.promo-monitor canvas'),sample=document.createElement('canvas');
  if(canvas.hidden)throw Error(document.querySelector('.promo-monitor-note').textContent);
  sample.width=128;sample.height=144;
  sample.getContext('2d').drawImage(canvas,canvas.width/2,0,canvas.width/2,canvas.height,0,0,128,144);
  return sample.toDataURL();
 },frame);
 // A fresh WebGL context may rasterize a few antialiased edge pixels one level apart.
 const sameArt=(a,b)=>a===b||p.evaluate(async(a,b)=>{
  const pixels=async src=>{
   const image=new Image();image.src=src;await image.decode();
   const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
   const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
   return ctx.getImageData(0,0,c.width,c.height).data;
  };
  const [x,y]=await Promise.all([pixels(a),pixels(b)]);
  let changed=0;
  for(let i=0;i<x.length;i++){
   const d=Math.abs(x[i]-y[i]);
   if(d>4)return false;
   if(d)changed++;
  }
  return changed<=x.length*.001;
 },a,b);
 for(const lang of ['tr','en']){
  if(await p.evaluate(()=>document.documentElement.lang)!==lang)await p.click('#lang');
  assert.equal(await p.$eval('#promo',e=>e.textContent),lang==='tr'?'Tanıtım':'Promo');
  const depth=lang==='tr'?'flat':'three';
  await p.select('#promo-depth',depth);
  await p.select('#resolution','720p');
  await p.click('#idea');
  const plan=await preview();
  assert.equal(promoRequests.at(-1).promo.depth,depth);
  assert.equal(plan.status,'ready');
  assert.equal(plan.project.engine,'hyperframes');
  assert.equal(plan.project.promo.language,lang);
  assert.equal(plan.rendered,false);
  await p.waitForSelector('#panel[open] #promo-render');
  assert.equal(await p.$$eval('.promo-scenes [name=headline]',els=>els.length),plan.project.promo.scenes.length);
  assert.equal(await p.$eval('.promo-scenes [name=detail]',e=>e.disabled),false);
  const kinds=()=>p.$$eval('.promo-scenes select',els=>els.map(el=>el.value));
  const expected=plan.project.promo.scenes.map(s=>s.kind);
  assert.equal(expected[0],depth==='three'?'wind3d':'wind');
  assert.deepEqual(await kinds(),expected);
  assert.equal(await p.$eval('.promo-scenes [value=daylight3d]',e=>e.text),lang==='tr'?'Gün ışığı (3B)':'Daylight (3D)');
  assert.equal(await p.$eval('.promo-monitor canvas',e=>e.width),plan.project.width);
  await p.$eval(seek,el=>{el.value=0;el.dispatchEvent(new Event('input'))});
  await p.click('.promo-monitor-play');
  await p.waitForFunction(s=>document.querySelector(s).valueAsNumber>2,{},seek);
  await p.click('.promo-monitor-play');
  const pictures=new Set(),first=lang==='tr'?'daylight3d':'daylight';
  for(const kind of ['type','wind','wind3d','daylight','daylight3d']){
   await p.select('.promo-scenes select',kind);
   const picture=await artAt(30);
   const label=await p.$eval('.promo-scenes select',el=>el.selectedOptions[0].text);
   assert.ok((await p.$eval('.promo-monitor-scene',el=>el.textContent)).endsWith(label));
   assert.ok(!pictures.has(picture),kind+' fell back to another drawing');
   pictures.add(picture);
   assert.ok(await artAt(45)!==picture,kind+' did not move');
   await artAt(plan.project.duration*plan.project.fps-1);
   assert.ok(await artAt(30)===picture,kind+' changed after seeking back');
  }
  await p.select('.promo-scenes select',first);
  expected[0]=first;
  await p.$eval('.promo-scenes [name=headline]',el=>{el.value='New copy';el.dispatchEvent(new Event('input'))});
  assert.equal(await p.$eval('.promo-monitor canvas',el=>el.getAttribute('aria-label')),'New copy');
  const edited=await artAt(30);
  await p.click('#promo-download');
  const file=join(base,plan.project.id+'.json');
  for(let n=0;n<60&&!existsSync(file);n++)await pause(100);
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')).promo.scenes.map(s=>s.kind),expected);
  await p.click('#close');
  await (await p.$('#promo-file')).uploadFile(file);
  await p.waitForSelector('#panel[open] #promo-render');
  assert.deepEqual(await kinds(),expected);
  assert.ok(await sameArt(await artAt(30),edited),'Reopened project changed the artwork');
  assert.match(await p.$eval('.promo-editor .mf-time',e=>e.textContent),/GSAP.*Three\.js/);
  await p.setViewport({width:360,height:750});
  assert.ok(await p.$eval('#panel',e=>e.scrollWidth<=e.clientWidth+1));
  await p.setViewport(desktop);
  await p.click('#close');
  await p.select('#promo-depth','auto');
  await p.$eval('#prompt',(el,text)=>{el.value=text},lang==='tr'?'Harita ile “Parsel” tanıtımı':'A promo with a map titled “Parcel”');
  const blocked=await preview();
  assert.equal(blocked.status,'blocked');
  assert.equal(blocked.project,null);
  assert.ok(blocked.modules.includes('footage'));
  await p.waitForSelector('#panel[open] .mf-warning');
  assert.equal(await p.$('#promo-render'),null);
  await p.click('#close');
 }
 await p.click('#lang');
 await p.$eval('#prompt',el=>{el.value='Gün ışığı ve rüzgâr sahnelerini hem 2B hem 3B üretip karşılaştıralım.'});
 const paired=await preview();
 assert.equal(paired.status,'ready');
 await p.waitForSelector('#panel[open] #promo-render');
 assert.deepEqual(await p.$$eval('.promo-scenes select',els=>els.map(el=>el.value)),['daylight','daylight3d','wind','wind3d']);
 assert.equal(await p.$eval('.promo-editor p',el=>el.textContent),paired.project.promo.scenes.filter((_,i)=>i%2===0).map(s=>s.headline).join(' → '));
 await p.click('#close');
 assert.equal(promoRequests.length,5);
 assert.equal(artRequests,1,'Reuse the loaded renderer across the session');
 assert.ok(promoRequests.every(r=>r.mode==='promo'&&r.world==='none'));
 await p.click('#auto');
 await p.$eval('#prompt',el=>{el.value='“%60 enerji tasarrufu” yazılı 8 saniyelik tanıtım filmi hazırla.'});
 const claims=await preview();
 assert.equal(claims.toolPlan.status,'needs_evidence');
 await p.waitForSelector('#panel[open] .mf-warning');
 assert.match(await p.$eval('#panel',el=>el.textContent),/kaynak/);
 assert.equal(await p.$('#promo-render'),null);
 assert.equal(await p.$('#approve-promo'),null);
 assert.equal(approved.length,0);
 await p.click('#close');
 console.log('Unsupported claims stop before preview or export');
 await p.click('#idea');
 const routed=await preview();
 assert.equal(promoRequests.at(-1).mode,'auto');
 assert.equal(promoRequests.at(-1).world,'none');
 assert.equal(routed.mode,'promo');
 await p.waitForSelector('#panel[open] #promo-render');
 assert.match(await p.$eval('.tool-summary',el=>el.textContent),/Three\.js/);
 assert.equal(await p.$('#approve-promo'),null);
 await p.click('#promo-render');
 await p.waitForSelector('#approve-promo');
 assert.equal(approved.length,0);
 await p.select('.promo-scenes select','type');
 assert.equal(await p.$('#approve-promo'),null,'An edit should discard the previous approval request');
 mockMissing=true;
 await p.click('#promo-render');
 await p.waitForSelector('.tool-summary .unavailable');
 assert.match(await p.$eval('.tool-summary',el=>el.textContent),/example\.invalid.*ayrıca izin/);
 assert.equal(await p.$('#approve-promo'),null);
 assert.equal(approved.length,0);
 mockMissing=false;
 const [check]=await Promise.all([p.waitForResponse(r=>r.url()===url+'api/tool-review'),p.click('#promo-render')]);
 const review=await check.json();
 assert.ok(review.canProceed&&review.reviewId);
 await p.waitForSelector('#approve-promo');
 await p.click('#approve-promo');
 await p.waitForSelector('.promo-viewer .down');
 assert.equal(await p.$('#approve-promo'),null);
 assert.equal(reviews.length,3);
 assert.deepEqual(approved,[{...reviews.at(-1),reviewId:review.reviewId}]);
 assert.equal(approved[0].project.promo.scenes[0].kind,'type');
 console.log('Auto → tool review, invalidation, missing download and single explicit export request passed');
 assert.deepEqual(errors,[]);
 console.log('TR/EN promo, 2D and 3D diagrams, backward seek, download, reopen and blocked map passed');
}catch(e){
 console.error(await p?.evaluate(()=>[document.body.innerText.slice(-350),document.getElementById('error')?.textContent]).catch(()=>null));
 throw e;
}finally{
 await b?.close();server.close();server.closeAllConnections();rmSync(base,{recursive:true,force:true});
}
