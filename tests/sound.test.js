import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {tools,run} from '../src/runtime.js';
import {mixNarration,measureLoudness,exportCaptions} from '../src/audio-post.js';
import {renderReadyVoice} from '../src/ready-voices.js';
import {reviews} from '../src/tool-review.js';
import {serve} from '../src/server.js';

function lab(t){
 const base=mkdtempSync(join(tmpdir(),'Edit İzmir '));
 t.after(()=>rmSync(base,{recursive:true,force:true,maxRetries:3}));
 return workspace(base);
}
async function clip(ws,audio){
 const id='20261212T000000000Z-test-'+(audio?'bed':'silent');
 const folder=join(ws.exports,id),movie=join(folder,'movie.mp4');
 mkdirSync(folder);
 await run(tools().ffmpeg,['-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=24',
  ...(audio?['-f','lavfi','-i','sine=frequency=120:sample_rate=48000','-c:a','aac']:[]),
  '-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-t','4',movie]);
 writeFileSync(join(folder,'report.json'),JSON.stringify({id,passed:true,qa:{hash:await checksum(movie)}}));
 return id;
}
test('Pavilion works through chat and a requested local guide voice has a separate review',async t=>{
 const ws=lab(t),review=reviews(ws,{inspect:ids=>ids.map(id=>({id,available:true,name:id}))});
 for(const [language,words,voice] of [['tr','İngilizce erkek sesiyle seslendirme','en-male'],['en','Turkish female voiceover','tr-female']]){
  const plan=await review.brief({language,mode:'story',world:'pavilion',prompt:words});
  assert.equal(plan.episode.layers[0].value,'pavilion');
  assert.deepEqual(plan.toolPlan.narration.presets,[voice]);
  assert.ok(plan.toolPlan.narration.requiresSeparateReview);
 }
 const silent=await review.brief({language:'tr',prompt:'Seslendirme olmasın. Yazı animasyonu yap.'});
 assert.ok(!silent.toolPlan.narration);
 const guarded=await review.check('render_ready_voice',{voice:'en-male',text:'This project achieved LEED Gold.'});
 assert.equal(guarded.status,'needs_evidence');
 assert.equal(guarded.reviewId,undefined);
});
test('Offline voices mix with silent and scored MP4 without losing pictures or truncating speech',async t=>{
 const ws=lab(t);
 const voice=await renderReadyVoice(ws,{text:'Hello, morning.',voice:'en-female'});
 for(const audio of [false,true]){
  const id=await clip(ws,audio);
  const input={id,voiceId:voice.id,startMs:300};
  const output=await mixNarration(ws,input);
  assert.equal(output.qa.frames,96);
  const levels=await measureLoudness(ws,{id:output.id});
  assert.ok(levels.integratedLUFS<0&&levels.truePeakDbTP<0);
  assert.equal(levels.sha256,output.qa.hash);
  await assert.rejects(mixNarration(ws,{...input,startMs:3800}),/fit/);
  const cues=[{startMs:300,endMs:1900,text:'Sabah & ışık.'}];
  const cap=await exportCaptions(ws,{id,cues});
  assert.match(readFileSync(cap.srt,'utf8'),/00:00:00,300 --> 00:00:01,900/);
  assert.match(readFileSync(cap.vtt,'utf8'),/^WEBVTT\n\n00:00:00.300 --> 00:00:01.900\nSabah &amp; ışık/);
  for(const extra of [{startMs:800},{endMs:5000},{text:'<i>title</i>'},{text:'Net zero carbon.'}]){
   await assert.rejects(exportCaptions(ws,{id,cues:[...cues,{...cues[0],startMs:2000,endMs:3000,...extra}]}));
  }
 }
 assert.ok(readdirSync(ws.exports).every(item=>!item.startsWith('.')));
});
test('Studio publishes four sample files and local voice creation requires confirmation with an unchanged text',async t=>{
 const ws=lab(t),{url,server}=await serve(ws,0);
 t.after(()=>server.close());
 const res=await fetch(url+'voices.html');
 assert.equal(res.headers.get('Referrer-Policy'),'no-referrer');
 assert.match(res.headers.get('Permissions-Policy'),/microphone=\(\)/);
 const {token}=await (await fetch(url+'api/session')).json();
 const send=(data,secret=token)=>fetch(url+'api/voice',{method:'POST',
  headers:{'Content-Type':'application/json','X-Motion-Token':secret},body:JSON.stringify(data)});
 const input={voice:'tr-female',text:'Merhaba.'},request={input,language:'tr'};
 for(const {voice} of (await (await fetch(url+'api/voices')).json()).voices){
  assert.equal((await fetch(url+'voice-samples/'+voice+'.wav',{method:'HEAD'})).headers.get('content-type'),'audio/wav');
 }
 assert.equal((await send(request,'bad')).status,403);
 const preview=await (await send(request)).json();
 assert.deepEqual(readdirSync(ws.exports),[]);
 assert.equal((await send({...request,reviewId:preview.reviewId,input:{...input,text:'Başka.'}})).status,400);
 const {reviewId}=await (await send(request)).json();
 const body=await (await send({...request,reviewId})).json();
 assert.ok(!body.wav&&body.url.startsWith('/voice-exports/'));
 assert.equal((await fetch(url+body.url.slice(1))).status,200);
 assert.equal((await send({...request,reviewId})).status,400);
});
