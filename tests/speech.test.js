import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,readdirSync} from 'node:fs';
import {workspace,saveJson} from '../src/projects.js';
import {tools,run} from '../src/runtime.js';
import {checksum} from '../src/quality.js';
import {reviews} from '../src/tool-review.js';
import {transcribeExport,draftNarration,narrationSchema,transcriptionSchema} from '../src/speech.js';
import {speechOptions} from '../src/speech-config.js';
import {finishMovie} from '../src/finish.js';
import {serve} from '../src/server.js';

const id='20260101T120000000Z-film-speech';
const speech={text:'Kısa bir deneme.',consent:'PREVIEW_LOCAL_VOICE'};
const asr={id,consent:'TRANSCRIBE_LOCAL',language:'tr'};

test('the host supplies speech tools, untrusted input cannot select an executable or a URL',async t=>{
 for(const k of ['MOTION_PIPER_BIN','MOTION_WHISPER_BIN']){
  const v=process.env[k];
  process.env[k]='./tool';
  t.after(()=>{if(v===undefined)delete process.env[k];else process.env[k]=v});
 }
 assert.equal(speechOptions().piper,false);
 assert.equal(speechOptions().whisper,false);
 for(const data of [{...speech,model:'remote'},{...speech,text:'x\ny'},{...speech,consent:true}])assert.equal(narrationSchema.safeParse(data).success,false);
 assert.equal(transcriptionSchema.safeParse({...asr,id:'https://example.org/video'}).success,false);
 const check=await reviews({}).check('draft_narration',speech);
 assert.equal(check.canProceed,false);assert.equal(check.reviewId,undefined);
});

// Contract fixtures exercise private files, argument construction and actual
// FFmpeg conversion. No inference, remote tools or voice downloads in CI.
test('reviewed speech drafts use isolated inputs, retain timing, and never mix automatically',{skip:process.platform==='win32'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'Konuşma örneği ')),ws=workspace(dir),folder=join(ws.exports,id),movie=join(folder,'movie.mp4');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 mkdirSync(folder);
 const {ffmpeg}=tools();
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=s=320x180:r=24:d=2','-f','lavfi','-i','sine=d=2',
  '-c:v','libx264','-threads','1','-c:a','aac',movie]);
 saveJson(join(folder,'report.json'),{id,passed:true,synthetic:false,qa:{duration:2,hash:await checksum(movie)}});
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','sine=d=1:r=22050',join(dir,'tone.wav')]);
 const model=join(dir,'example.onnx');
 writeFileSync(model,'fixture');writeFileSync(model+'.json','{}');
 const bin=join(dir,'fixed command');
 writeFileSync(bin,`#!/bin/sh
set -eu
test "$1" = "-m"
test -f "$2"
case "$3" in
 -f) test "$5" = "--input-file"
     grep -q "deneme" "$6"
     cp "$(dirname "$2")/tone.wav" "$4";;
 -l) test "$4" = "tr"
     test -s source.wav
     printf '1\\n00:00:00,100 --> 00:00:01,350\\n Güneş doğdu.\\n' > draft.srt;;
 *) exit 2;;
esac
`,{mode:0o700});
 for(const name of ['MOTION_WHISPER','MOTION_PIPER'])for(const [key,value] of Object.entries({[name+'_BIN']:bin,[name+'_MODEL']:model})){
  const previous=process.env[key];process.env[key]=value;
  t.after(()=>{if(previous===undefined)delete process.env[key];else process.env[key]=previous});
 }
 const review=reviews(ws);
 const plan=await review.run('draft_narration',speech,undefined,()=>assert.fail('Preview only'));
 assert.ok(plan.toolPlan.reviewId);
 const voice=await review.run('draft_narration',speech,plan.toolPlan.reviewId,()=>draftNarration(ws,speech));
 assert.equal(voice.requiresListeningApproval,true);assert.equal(voice.duration,1);
 assert.equal(await checksum(voice.file),voice.audioHash);
 const draft=await transcribeExport(ws,asr);
 assert.deepEqual(draft.cues,[{startMs:100,endMs:1350,text:'Güneş doğdu.'}]);
 assert.deepEqual(readdirSync(ws.exports),[id]);
 const app=await serve(ws,0);
 t.after(()=>{app.server.close();app.server.closeAllConnections()});
 const {token,speech:available}=await (await fetch(app.url+'api/session')).json();
 assert.ok(available.whisper&&available.piper);
 const post=(path,body,headers={})=>fetch(app.url+'api/finish'+(path?'-'+path:''),{method:'POST',body:JSON.stringify(body),
  headers:{'Content-Type':'application/json','X-Motion-Token':token,...headers}});
 assert.equal((await post('transcribe',asr,{'X-Motion-Key':'invalid'})).status,400);
 const clip=await (await post('narration',speech)).json();
 assert.ok(clip.wav&&!clip.file&&!clip.audioHash&&clip.synthetic);
 const upload=await fetch(app.url+'api/finish-audio',{method:'POST',body:Buffer.from(clip.wav,'base64'),
  headers:{'Content-Type':'application/octet-stream','X-Motion-Token':token}});
 const {audioHash}=await upload.json();
 assert.equal(audioHash,voice.audioHash);
 const result=await (await post('',{id,tracks:[{startMs:0,gain:.5,kind:'voice',sound:'upload',audioHash}]})).json();
 assert.equal(result.synthetic,true);
 assert.deepEqual((await (await post('transcribe',asr)).json()).cues,draft.cues);
 const out=await finishMovie(ws,{id,cues:draft.cues,tracks:[{startMs:0,gain:.3,synthetic:false,audioHash:voice.audioHash,kind:'voice',sound:'upload'}]});
 assert.equal(out.synthetic,true);
 assert.equal(JSON.parse(readFileSync(join(ws.exports,out.id,'report.json'))).finish.tracks[0].synthetic,true);
 assert.match(readFileSync(out.srt,'utf8'),/Güneş doğdu/);
 assert.ok(!readdirSync(ws.state).some(n=>n.startsWith('voice-preview-')));
});
