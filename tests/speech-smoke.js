// Browser + real media pipeline. POSIX fixtures implement only the two CLI
// contracts. No speech inference, downloads, credentials or external requests.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {workspace,saveJson} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {run,tools} from '../src/runtime.js';
import {serve} from '../src/server.js';

if(process.platform==='win32'){
 console.log('Speech browser smoke skipped · POSIX fixtures required.');
 process.exit(0);
}
const ws=workspace(mkdtempSync(join(tmpdir(),'Speech studio · İzmir ')));
const id='20260101T120000000Z-film-speech',folder=join(ws.exports,id),movie=join(folder,'movie.mp4');
const {ffmpeg,chrome}=tools();
let app,browser;
try{
 mkdirSync(folder);
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=s=320x180:r=24:d=4',
  '-f','lavfi','-i','sine=f=220:d=4','-c:v','libx264','-threads','1','-c:a','aac',movie]);
 const hash=await checksum(movie);
 saveJson(join(folder,'report.json'),{id,passed:true,title:'Studio QA',synthetic:false,qa:{duration:4,width:320,height:180,hash}});
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','sine=f=880:d=1:r=22050',join(ws.base,'tone.wav')]);
 const model=join(ws.base,'fixture.onnx'),bin=join(ws.base,'local fixture');
 writeFileSync(model,'fixture');writeFileSync(model+'.json','{}');
 writeFileSync(bin,`#!/bin/sh
set -eu
test "$1" = "-m"
test -s "$2"
case "$3" in
 -l) test "$4" = "tr" && test -s source.wav || exit 2
     printf '1\\n00:00:00,100 --> 00:00:01,350\\nGüneş doğdu.\\n\\n2\\n00:00:02,500 --> 00:00:03,900\\nSon kare.\\n' > draft.srt;;
 -f) test "$5" = "--input-file"
     grep -q 'deneme' "$6"
     cp "$(dirname "$2")/tone.wav" "$4";;
 *) exit 2;;
esac
`,{mode:0o700});
 for(const key of ['MOTION_WHISPER','MOTION_PIPER']){
  process.env[key+'_BIN']=bin;process.env[key+'_MODEL']=model;
 }
 app=await serve(ws,0,{});
 const {url}=app;
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--disable-background-networking','--mute-audio']});
 const p=await browser.newPage(),errors=[],posts=[];
 p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 await p.setRequestInterception(true);
 p.on('request',r=>{
  if(![url,'blob:'+url,'data:'].some(prefix=>r.url().startsWith(prefix))){
   errors.push('Unexpected network request');return r.abort();
  }
  if(r.method()==='POST'){
   posts.push(new URL(r.url()).pathname);
   if(r.headers()['x-motion-key']||r.postData()?.includes(ws.base))errors.push('Private data sent');
  }
  return r.continue();
 });
 const field=(sel,value)=>p.$eval(sel,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value);
 const visible=sel=>p.waitForSelector(sel,{visible:true});
 const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.evaluateOnNewDocument(()=>localStorage.setItem('mf.lang','tr'));
 await p.setViewport({width:1280,height:870});
 await p.goto(url+'finish?id='+id);
 await p.waitForSelector('#editor:enabled');
 await p.click('#speechTools summary');
 await p.click('#voiceTools summary');
 assert.ok(await p.$('#asrMissing[hidden]'));
 assert.ok(await p.$('#voiceMissing[hidden]'));
 assert.ok(await p.$('#speak:disabled'));
 assert.equal(await p.$eval('#spoken',e=>e.value),'tr');
 await p.click('#transcribe');
 await visible('#cues .item:nth-child(2)');
 assert.equal(await p.$eval('#cues textarea',e=>e.value),'Güneş doğdu.');
 await field('#cues textarea','İlk ışık.');
 p.once('dialog',d=>d.dismiss());
 await p.click('#transcribe');
 assert.equal(await p.$eval('#cues textarea',e=>e.value),'İlk ışık.');
 assert.deepEqual(posts,['/api/finish-transcribe']);
 await field('#seek',1);
 assert.equal(await p.$eval('#caption',e=>e.textContent),'İlk ışık.');
 const preview=async line=>{
  await field('#scriptLine',line);
  await p.click('#speak');
  await visible('#take');
  assert.ok(await p.$('#addTake[hidden]'));
  assert.equal(await p.$('#tracks .item'),null);
  await p.$eval('#take',e=>e.play());
  await visible('#addTake');
 };
 await preview('İlk deneme.');
 await field('#scriptLine','Değişti.');
 assert.ok(await p.$('#addTake[hidden]'));
 assert.ok(await p.$('#take[hidden]'));
 await preview('Son deneme.');
 await p.click('#addTake');
 await visible('#approval');
 assert.ok(await p.$('#export:disabled'));
 assert.equal(await p.$eval('#rights',e=>e.checked),false);
 assert.deepEqual(readdirSync(ws.exports),[id]);
 await p.click('#lang');
 await p.setViewport({width:360,height:800});await fits();
 await p.click('#rights');await p.waitForSelector('#export:enabled');
 const request=p.waitForRequest(r=>r.url()===url+'api/finish');
 const response=p.waitForResponse(r=>r.url()===url+'api/finish');
 await p.click('#export');
 const payload=JSON.parse((await request).postData()),result=await (await response).json();
 assert.deepEqual(payload.cues[0],{startMs:100,endMs:1350,text:'İlk ışık.'});
 assert.equal(payload.tracks.length,1);
 const [voice]=payload.tracks;
 assert.deepEqual([voice.kind,voice.synthetic,voice.startMs],['voice',true,1000]);
 assert.equal(result.qa?.frames,96,result.error);
 assert.deepEqual([result.qa.audio,result.qa.captions],['aac',2]);
 assert.deepEqual(posts,['/api/finish-transcribe','/api/finish-narration','/api/finish-narration','/api/finish-audio','/api/finish']);
 await visible('#result');
 await p.waitForFunction(()=>document.querySelector('#output track').readyState===2);
 assert.equal(await p.$eval('#output track',e=>e.track.cues[0].text),'İlk ışık.');
 await fits();
 const out=join(ws.exports,result.id),report=readFileSync(join(out,'report.json'),'utf8');
 assert.equal(JSON.parse(report).synthetic,true);
 assert.ok(!report.includes('deneme')&&!report.includes(ws.base));
 for(const ext of ['srt','vtt'])assert.match(readFileSync(join(out,'captions.'+ext),'utf8'),/İlk ışık\.[\s\S]*Son kare\./);
 // The distinct preview tone must be in the mix at the selected time only.
 const pcm=join(ws.base,'mix.raw');
 await run(ffmpeg,['-v','error','-nostdin','-i',join(out,'movie.mp4'),'-vn','-ar','8000','-ac','1','-f','s16le',pcm]);
 const bytes=readFileSync(pcm);
 function strength(at,hz){
  let x=0,y=0;
  for(let i=0;i<4000;i++){
   const s=bytes.readInt16LE((at*8000+i)*2),phase=2*Math.PI*i*hz/8000;
   x+=s*Math.cos(phase);y+=s*Math.sin(phase);
  }
  return Math.hypot(x,y)/4000;
 }
 assert.ok(strength(.25,220)>100&&strength(1.25,220)>100);
 assert.ok(strength(.25,880)<50&&strength(1.25,880)>100&&strength(2.25,880)<50);
 assert.equal(await checksum(movie),hash);
 assert.ok(!readdirSync(ws.state).some(name=>name.startsWith('voice-preview-')));
 // A host without local models still permits manual sound and timed text.
 delete process.env.MOTION_WHISPER_BIN;
 delete process.env.MOTION_PIPER_BIN;
 await p.goto(url+'finish?id='+id);
 await p.waitForSelector('#editor:enabled');
 await p.click('#speechTools summary');
 await p.click('#voiceTools summary');
 await visible('#voiceMissing');await visible('#asrMissing');
 for(const field of ['transcribe','scriptLine','speak'])assert.ok(await p.$('#'+field+':disabled'));
 for(const field of ['pick','addCue','import'])assert.ok(await p.$('#'+field+':enabled'));
 assert.equal(posts.length,5);
 await fits();
 assert.deepEqual(errors,[]);
 console.log('Speech fixture · local TR captions, edited draft, playback gate, rights, 1s insert, verified 96 frames and AAC · mobile + desktop');
}finally{
 await browser?.close();
 app?.server.close();app?.server.closeAllConnections();
 rmSync(ws.base,{recursive:true,force:true,maxRetries:3});
}
