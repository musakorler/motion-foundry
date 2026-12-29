import {checksum} from '../src/quality.js';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import puppeteer from 'puppeteer-core';
import {tools,run} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {serve} from '../src/server.js';
import {planShots} from '../src/storyboard.js';
import {fixtures} from './assembly-smoke.js';
import {comfyNodes,spec} from './local-video-smoke.js';

// Exercise paste limits and timing precedence with a long, original brief.
const beats=[
 'Aerial approach to a glasshouse above the bay.',
 'Close-up of a bead of water sliding down the pane.',
 'A gardener walks between two rows of green ferns.',
 'Follow a blue watering can as it tips over the soil.',
 'The camera orbits the seedling by 120°.',
 'Wide shot of the garden as the mist lifts.'
];
const detail=' Keep the light soft and the horizon level. Hold the reflections on the same side of the glass.';
const head='30-second film · 16:9 · 4K · 24 fps. One coastal greenhouse at dawn.';
const text=[head,...beats.map((s,i)=>i*5+'–'+(i+1)*5+'s. '+s+detail.repeat(11))].join('\n');
const tail=' Final frame shows the bay.';
const brief=text.padEnd(7031-tail.length,' ')+tail;
assert.equal(brief.length,7031);

const base=mkdtempSync(join(tmpdir(),'motion production smoke '));
const ws=workspace(base),originalFetch=globalThis.fetch;
const errors=[],checks=[],generations=[],assemblies=[],confirms=[];
const fake='test-only-ui-placeholder';
const seedance='bytedance/seedance-2.0/reference-to-video';
const previous=process.env.MOTION_COMFY_PORT;
let online=false,jobs=0,images=[];
const job='deadbeef'.repeat(4),nativeLengths=[];
const comfy=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 const json=data=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
 if(!online){res.writeHead(503);res.end();return}
 if(url.pathname==='/system_stats')return json({devices:[{type:'cuda',vram_total:48*1024**3}]});
 if(url.pathname==='/object_info')return json(comfyNodes());
 if(url.pathname==='/prompt'){
  let body='';for await(const chunk of req)body+=chunk;
  const {prompt}=JSON.parse(body);jobs++;
  nativeLengths.push(prompt[7].inputs.length);
  images=Array.from({length:prompt[7].inputs.length},(_,i)=>({filename:prompt[10].inputs.filename_prefix+'_'+i+'.png',type:'output',subfolder:''}));
  return json({prompt_id:job});
 }
 if(url.pathname==='/history/'+job)return json({[job]:{status:{status_str:'success',completed:true},outputs:{10:{images}}}});
 if(url.pathname==='/view'){
  const index=images.findIndex(f=>f.filename===url.searchParams.get('filename'));
  if(index>=0)return res.end(readFileSync(join(base,(index+1)+'.png')));
 }
 errors.push('Unexpected ComfyUI request');res.writeHead(400);res.end();
});
let b,p,server;
// Two independent guards. Even a broken browser mock cannot contact a provider.
globalThis.fetch=async()=>{errors.push('Unexpected server fetch');throw Error('Offline test')};
try{
 comfy.listen(0,'127.0.0.1');await once(comfy,'listening');
 process.env.MOTION_COMFY_PORT=String(comfy.address().port);
 const clips=await fixtures(ws);
 // A whole-story response must resolve to an actual ten-second source.
 const whole='20260101T120000000Z-shot-whole',wholeDir=join(ws.exports,whole),wholeMovie=join(wholeDir,'movie.mp4');
 mkdirSync(wholeDir);
 await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=s=320x180:r=24:d=10',
  '-c:v','libx264','-threads','1',wholeMovie]);
 writeFileSync(join(wholeDir,'report.json'),JSON.stringify({id:whole,passed:true,qa:{duration:10,hash:await checksum(wholeMovie)}}));
 const app=await serve(ws,0,{});
 server=app.server;
 const origin=new URL(app.url).origin;
 const session=await (await originalFetch(app.url+'api/session')).json();
 const post=(route,data,headers={})=>originalFetch(app.url+'api/'+route,{method:'POST',headers:{'X-Motion-Token':session.token,'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
 assert.equal((await post('local-models',{}, {'X-Motion-Key':fake})).status,400);
 assert.equal((await post('local-clip',{...spec,consent:'SEND_AND_PAY'})).status,403);
 assert.equal((await post('local-clip',{...spec,references:['forbidden']})).status,400);
 assert.equal((await post('local-clip',{...spec,prompt:'An actor speaks.'})).status,400);
 assert.equal(jobs,0);
 b=await puppeteer.launch({executablePath:tools().chrome,headless:true,args:['--disable-background-networking']});
 p=await b.newPage();
 await p.setViewport({width:1360,height:895});
 p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',async d=>{confirms.push(d.type());await d.accept()});
 await p.setRequestInterception(true);
 p.on('request',r=>{
  const {origin:target,protocol,pathname}=new URL(r.url());
  if(['blob:','data:'].includes(protocol))return r.continue();
  if(target!==origin){errors.push('Unexpected external request');return r.abort()}
  const reply=(data,status=200)=>r.respond({status,contentType:'application/json',body:JSON.stringify(data)});
  if(pathname==='/api/generate'||pathname==='/api/check-access'){
   if(r.headers()['x-motion-key']!==fake)errors.push('Missing test key');
   const payload=JSON.parse(r.postData());
   if(pathname==='/api/check-access'){
    checks.push(payload);
    return reply({ok:true,model:payload.model});
   }
   generations.push(payload);
   if(payload.model===seedance)return reply({id:whole,url:'/exports/'+whole+'/movie.mp4',qa:{width:1280,height:720,duration:10,bytes:1234}});
   return generations.length===1?reply({id:clips[0].id}):reply({error:'Mock interruption'},400);
  }
  if(r.headers()['x-motion-key']||r.url().includes(fake)||r.postData()?.includes(fake))errors.push('Unexpected key disclosure');
  if(pathname==='/api/assemble')assemblies.push(JSON.parse(r.postData()));
  return r.continue();
 });
 await p.goto(app.url,{waitUntil:'networkidle0'});
 await p.waitForFunction(()=>document.getElementById('heading').textContent);
 await p.click('#ai');
 await p.select('#world','none');
 await p.focus('#prompt');
 await p.keyboard.sendCharacter(brief);
 assert.equal(await p.$eval('#prompt',e=>e.value),brief);
 await p.click('#plan');
 await p.waitForSelector('#panel[open] #produce',{visible:true});
 assert.equal(await p.$$eval('.mf-shot',a=>a.length),6);
 assert.equal(await p.$$eval('#shot-options details',a=>a.length),6);
 assert.equal(await p.$eval('#shot-options',e=>e.open),false);
 assert.match(await p.$eval('#shot-options',e=>e.textContent),/footage|çekim/i);
 assert.match(await p.$eval('.mf-summary',e=>e.textContent),/30 s.*16:9.*3840 × 2160.*24 fps.*720/);
 const scripts=await p.$$eval('.mf-shot textarea',a=>a.map(e=>e.value));
 beats.forEach((s,i)=>assert.ok(scripts[i].includes(s)));
 assert.deepEqual([checks.length,generations.length,assemblies.length],[0,0,0]);
 assert.equal(await p.$eval('#provider-key',e=>e.type),'password');
 assert.ok(await p.$$eval('#model option',a=>a.length>=2));
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 assert.equal(await p.$eval('#generation-mode',e=>e.value),'auto');
 await p.select('#generation-mode','local');
 assert.ok(await p.$eval('#provider-key',e=>!e.getClientRects().length));
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 await p.select('#generation-mode','cloud');
 console.log('7,031-character brief → six-shot 30s UHD / 24 fps preview, no provider calls');

 // Simulate a successful first shot and rejected second shot, without API access.
 await p.type('#provider-key',fake);
 await p.click('#test-access');
 await p.waitForFunction(()=>!document.querySelector('#test-access').disabled);
 assert.deepEqual(checks,[{model:await p.$eval('#model',e=>e.value),consent:'CHECK_ACCESS'}]);
 assert.equal(generations.length,0);
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 await p.click('#approval');
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 assert.match(await p.$eval('#tool-approval',e=>e.parentElement.textContent),/FFmpeg.*FFprobe/);
 await p.click('#tool-approval');
 await p.click('#produce');
 await p.waitForFunction(()=>document.querySelector('#body').textContent.includes('Mock interruption'));
 assert.equal(await p.$eval('.mf-shot select',e=>e.value),clips[0].id);
 assert.deepEqual(generations.map(g=>g.prompt),scripts.slice(0,2).map(s=>s.trim()));
 assert.ok(generations.every(g=>g.consent==='SEND_AND_PAY'&&g.duration===5&&g.resolution==='720p'));
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 assert.ok(!await p.$eval('#approval',e=>e.checked));
 assert.equal(assemblies.length,0);
 assert.ok(await p.evaluate(s=>![localStorage,sessionStorage].some(x=>JSON.stringify(x).includes(s)),fake));
 console.log('Mock interruption retains first clip, clears consent and stops the batch');

 // Start a fresh plan, explicitly override the output, and assemble offline.
 await p.click('#close');
 // Native dialog.close() hides the panel before the queued close event
 // clears the form. Wait for teardown before importing another board.
 await p.waitForFunction(()=>!document.querySelector('#provider-key'));
 await p.select('#resolution','720p');
 await p.click('#plan');
 await p.waitForSelector('#panel[open] #produce',{visible:true});
 assert.equal(await p.$eval('#provider-key',e=>e.value),'');
 assert.match(await p.$eval('.mf-summary',e=>e.textContent),/1280 × 720/);
 const selectors=await p.$$('.mf-shot select');
 await p.select('#generation-mode','exports');
 assert.equal(selectors.length,6);
 for(const [i,sel] of selectors.entries())await sel.select(clips[i].id);
 await p.click('.mf-shot .hold-last');
 clips[0].holdLastFrame=true;
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 await p.click('#tool-approval');
 assert.ok(!await p.$eval('#produce',e=>e.disabled));
 const result=p.waitForResponse(r=>r.url()===origin+'/api/assemble',{timeout:180000});
 await p.click('#produce');
 const response=await result,output=await response.json();
 assert.ok(response.ok(),output.error);
 assert.deepEqual(assemblies,[{clips,aspect:'16:9',resolution:'720p',fps:24}]);
 const q=output.qa;
 assert.deepEqual([q.width,q.height,q.duration,q.fps,q.frames],[1280,720,30,24,720]);
 const report=JSON.parse(readFileSync(join(ws.exports,output.id,'report.json')));
 assert.ok(report.passed);
 assert.equal(report.qa.hash,q.hash);
 await p.waitForFunction(url=>Array.from(document.links).some(a=>a.getAttribute('href')===url),{},output.url);
 assert.deepEqual([checks.length,generations.length,confirms.length],[1,2,1]);
 assert.deepEqual(errors,[]);
 console.log('Six local selections → verified MP4 / 720 frames, no automatic retries or further approvals');
 await p.click('#close');
 await p.waitForFunction(()=>!document.querySelector('#provider-key'));
 const saved=planShots({prompt:brief,language:'en'});
 saved.scenes[0].prompt='Edited first shot. <img src=x>';
 saved.scenes[0].clip=clips[0].id;
 Object.assign(saved,{approval:true,key:fake,model:'invalid'});
 const file=join(base,'test.storyboard.json');
 writeFileSync(file,JSON.stringify(saved));
 await (await p.$('#planFile')).uploadFile(file);
 await p.waitForSelector('#panel[open] #produce',{visible:true});
 assert.equal(await p.$eval('.mf-shot textarea',e=>e.value),saved.scenes[0].prompt);
 assert.equal(await p.$eval('.mf-shot select',e=>e.value),'');
 assert.equal(await p.$eval('#provider-key',e=>e.value),'');
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 await p.type('#provider-key',fake);
 await p.select('#model','wan/v2.6/text-to-video');
 assert.equal(await p.$eval('#provider-key',e=>e.value),'');
 await p.select('#source-resolution','1080p');
 assert.equal(await p.$eval('#source-resolution',e=>e.value),'1080p');
 assert.deepEqual([checks.length,generations.length,assemblies.length],[1,2,1]);
 await p.setViewport({width:375,height:812});
 assert.ok(await p.$eval('#panel',e=>e.scrollWidth<=e.clientWidth+1));
 assert.deepEqual(errors,[]);
 console.log('Edited prompts imported safely, provider switch clears key, mobile fit passed');
 await p.click('#close');
 await p.setViewport({width:1360,height:895});
 const afterImport=confirms.length; // Import asks before replacing the current brief.
 const openPlan=async prompt=>{
  await p.$eval('#prompt',(e,v)=>{e.value=v},prompt);
  await p.$eval('#duration',e=>{e.value=''});
  await p.select('#resolution','720p');
  await p.click('#plan');await p.waitForSelector('#panel[open] #produce',{visible:true});
 };
 await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=size=832x480:rate=16','-frames:v','49','-threads','1',join(base,'%d.png')]);
 await openPlan('A silent 3-second film of a bubble drifting across a pond.');
 online=true;
 await p.click('#recheck-models');
 await p.waitForSelector('#local-approval',{visible:true});
 assert.ok(await p.$eval('#provider-key',e=>!e.getClientRects().length));
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 await p.click('#local-approval');
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 assert.match(await p.$eval('#tool-approval',e=>e.parentElement.textContent),/ComfyUI.*FFmpeg/);
 await p.click('#tool-approval');
 assert.ok(!await p.$eval('#produce',e=>e.disabled));
 const localResult=p.waitForResponse(r=>r.url()===origin+'/api/assemble',{timeout:90000});
 await p.click('#produce');
 const final=await (await localResult).json();
 assert.equal(final.qa?.frames,72,final.error);
 await p.waitForFunction(()=>!document.querySelector('#close').disabled);
 assert.deepEqual([jobs,generations.length,confirms.length],[1,2,afterImport]);
 await p.click('#close');
 console.log('AUTO · loopback Wan fixture, 49 PNGs → local silent shot → 72 frame edit, no cloud');
 const story='10-second film.\n0–2s A woman waits.\n2–4s An actor appears.\n4–6s A woman speaks.\n6–8s A man listens.\n8–10s They hug.';
 await openPlan(story);
 await p.select('#generation-mode','local');
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 await (await p.$('#reference-files')).uploadFile(...[1,2,3,4,5].map(i=>join(base,i+'.png')));
 await p.waitForFunction(()=>document.querySelectorAll('.thumbs img').length===5);
 await p.select('#generation-mode','auto');
 assert.equal(await p.$eval('#model',e=>e.value),seedance);
 assert.equal(await p.$eval('#whole-story',e=>e.checked),true);
 assert.equal(await p.$eval('#whole-prompt',e=>e.value),story);
 await p.type('#provider-key',fake);
 await p.click('#approval');
 await p.click('#tool-approval');
 await p.select('#source-resolution','1080p');
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 assert.ok(!await p.$eval('#tool-approval',e=>e.checked));
 await p.click('#approval');
 await p.click('#tool-approval');
 const single=p.waitForResponse(r=>r.url()===origin+'/api/assemble',{timeout:90000});
 await p.click('#produce');
 const joined=await (await single).json();
 assert.equal(joined.qa?.frames,240,joined.error);
 assert.deepEqual([jobs,generations.length,confirms.length],[1,3,afterImport+1]);
 const payload=generations.at(-1);
 assert.deepEqual([payload.model,payload.duration,payload.prompt,payload.resolution,payload.references.length,payload.consent],[seedance,10,story,'1080p',5,'SEND_AND_PAY']);
 assert.deepEqual(assemblies.at(-1).clips,[{id:whole,duration:10}]);
 assert.deepEqual(errors,[]);
 console.log('Seedance mock · five selected PNGs + five shots → one approved 10s request and local assembly');

 // The model only accepts whole seconds. Keep those separate from the edit.
 await p.click('#close');
 await p.waitForFunction(()=>!document.querySelector('#provider-key'));
 await openPlan('Silent 5-second film, 24 fps. 0–1.25s Bubbles. 1.25–2.75s Waves. 2.75–4s Mist. 4–5s Raindrops.');
 await p.select('#generation-mode','local');
 await p.waitForSelector('#local-approval',{visible:true});
 await p.click('#local-approval');
 assert.ok(await p.$eval('#produce',e=>e.disabled));
 assert.match(await p.$eval('#tool-approval',e=>e.parentElement.textContent),/ComfyUI.*FFmpeg/);
 await p.click('#tool-approval');
 assert.ok(!await p.$eval('#produce',e=>e.disabled));
 const assembled=p.waitForResponse(r=>r.url()===origin+'/api/assemble',{timeout:90000});
 await p.click('#produce');
 const fractional=await (await assembled).json();
 assert.equal(fractional.qa?.frames,120,fractional.error);
 assert.deepEqual(assemblies.at(-1).clips.map(x=>x.duration),[1.25,1.5,1.25,1]);
 assert.deepEqual(nativeLengths,[49,33,33,33,17]);
 assert.deepEqual([jobs,generations.length,checks.length],[5,3,1]);
 assert.deepEqual(errors,[]);
 console.log('Local 2/2/2/1 s model fixtures → 30/36/30/24 frame edit, no provider calls');
}finally{
 await b?.close();
 server?.close();server?.closeAllConnections();
 globalThis.fetch=originalFetch;
 comfy.closeAllConnections();comfy.close();
 if(previous===undefined)delete process.env.MOTION_COMFY_PORT;else process.env.MOTION_COMFY_PORT=previous;
 rmSync(base,{recursive:true,force:true});
}
