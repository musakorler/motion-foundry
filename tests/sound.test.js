import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {tools,run} from '../src/runtime.js';
import {mixNarration,measureLoudness,exportCaptions} from '../src/audio-post.js';
import {renderDialogueFile,openDialogue} from '../src/dialogue.js';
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
test('Pavilion requests listening and rights approval without a default voice',async t=>{
 const ws=lab(t),review=reviews(ws,{inspect:ids=>ids.map(id=>({id,available:true,name:id}))});
 for(const [language,words] of [['tr','İngilizce erkek sesiyle seslendirme'],['en','Turkish female voiceover']]){
  const plan=await review.brief({language,mode:'story',world:'pavilion',prompt:words});
  assert.equal(plan.episode.layers[0].value,'pavilion');
  const {narration}=plan.toolPlan;
  assert.equal(narration.source,'recording');
  assert.ok(narration.requiresListeningApproval&&narration.requiresRightsCheck);
  assert.equal(narration.presets,undefined);
 }
 const silent=await review.brief({language:'tr',prompt:'Seslendirme olmasın. Yazı animasyonu yap.'});
 assert.ok(!silent.toolPlan.narration);
});
test('Exact recording mixes with silent and scored MP4 without losing pictures or truncating speech',async t=>{
 const ws=lab(t);
 const file=join(ws.state,'take.json');
 await run(tools().ffmpeg,['-v','error','-f','lavfi','-i','sine=frequency=360:duration=0.5:sample_rate=48000',join(ws.state,'tone.wav')]);
 writeFileSync(file,JSON.stringify({id:'take',fps:24,frames:24,lines:[{actor:'deniz',text:'Merhaba.',startFrame:0,endFrame:24,wav:'tone.wav'}]}));
 const take=await renderDialogueFile(ws,file);
 const {report}=await openDialogue(ws,take.id);
 for(const audio of [false,true]){
  const id=await clip(ws,audio);
  const input={id,dialogueId:take.id,wavHash:report.wavHash,startMs:300};
  await assert.rejects(mixNarration(ws,{id,voiceId:take.id}));
  await assert.rejects(mixNarration(ws,{...input,wavHash:'0'.repeat(64)}),/changed/);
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
 report.takes[0].engine='synthetic';
 writeFileSync(take.report,JSON.stringify(report));
 await assert.rejects(openDialogue(ws,take.id),/invalid/);
 assert.ok(readdirSync(ws.exports).every(item=>!item.startsWith('.')));
});
test('Studio exposes neither voice generation nor samples',async t=>{
 const ws=lab(t),{url,server}=await serve(ws,0);
 t.after(()=>server.close());
 const res=await fetch(url);
 assert.equal(res.headers.get('Referrer-Policy'),'no-referrer');
 assert.match(res.headers.get('Permissions-Policy'),/microphone=\(self\)/);
 const {token}=await (await fetch(url+'api/session')).json();
 const send=(data,secret=token)=>fetch(url+'api/voice',{method:'POST',
  headers:{'Content-Type':'application/json','X-Motion-Token':secret},body:JSON.stringify(data)});
 const input={voice:'tr-female',text:'Merhaba.'},request={input,language:'tr'};
 for(const path of ['voices.html','voices.js','api/voices','voice-samples/tr-female.wav'])
  assert.equal((await fetch(url+path)).status,404,path);
 assert.equal((await send(request)).ok,false);
 assert.deepEqual(readdirSync(ws.exports),[]);
});
