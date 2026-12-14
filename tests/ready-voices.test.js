import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {workspace} from '../src/projects.js';
import {listReadyVoices,openReadyVoice,readyVoiceSchema,renderReadyVoice} from '../src/ready-voices.js';

function lab(t){
 const base=mkdtempSync(join(tmpdir(),'Hazır ses örneği '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 return workspace(base);
}
const digest=data=>createHash('sha256').update(data).digest('hex');

test('each local preset generates its shipped, distinct PCM sample from text',async t=>{
 const ws=lab(t);
 const {voices,available}=listReadyVoices();
 assert.equal(available,true);
 assert.deepEqual(voices.map(v=>v.voice),['tr-female','tr-male','en-female','en-male']);
 assert.deepEqual(readdirSync(ws.exports),[]);
 const seen=new Set();
 for(const v of voices){
  assert.equal(v.voice,v.language+'-'+v.gender);
  const sample=readFileSync(resolve(import.meta.dirname,'..',v.sample));
  const take=await renderReadyVoice(ws,{voice:v.voice,text:v.transcript});
  assert.match(take.id,/^voice-[a-f0-9]{32}$/);
  assert.equal(take.wav,join(ws.exports,take.id,'voice.wav'));
  assert.equal(take.voice,v.voice);
  assert.equal(take.rate,22050);
  assert.ok(take.seconds>1&&take.seconds<5);
  assert.equal(take.sha256,digest(sample));
  assert.deepEqual(await openReadyVoice(ws,take.id),take);
  assert.equal(readFileSync(take.wav).length,44+Math.round(take.seconds*take.rate*2));
  seen.add(take.sha256);
 }
 assert.equal(seen.size,4);
});

test('new narration yields new audio, no transcript sidecar, and detects changed or linked files',async t=>{
 const ws=lab(t);
 const input={voice:'tr-female',text:'İçeride bir ses duyuldu. Kimse var mı?'};
 const take=await renderReadyVoice(ws,input);
 const dir=join(ws.exports,take.id);
 assert.deepEqual(readdirSync(dir).sort(),['report.json','voice.wav']);
 assert.ok(!readFileSync(join(dir,'report.json'),'utf8').includes(input.text));
 assert.notEqual(take.sha256,digest(readFileSync(resolve(import.meta.dirname,'../examples/voices/tr-female.wav'))));
 const wav=readFileSync(take.wav);
 wav[2000]^=1;
 writeFileSync(take.wav,wav);
 await assert.rejects(openReadyVoice(ws,take.id),/changed/);
 if(process.platform!=='win32'){
  rmSync(take.wav);
  symlinkSync(resolve(import.meta.dirname,'../examples/voices/tr-female.wav'),take.wav);
  await assert.rejects(openReadyVoice(ws,take.id),/invalid/);
 }
 await assert.rejects(openReadyVoice(ws,'../'+take.id));
});

test('invalid or unsubstantiated speech cannot create an output',async t=>{
 const ws=lab(t);
 const base={voice:'en-male',text:'A breeze lifts the curtain.'};
 for(const patch of [{voice:'tr'},{voice:'../../example'},{text:'  '},{text:'[[phoneme]]'},
   {text:'<speak>SSML</speak>'},{text:'Hello\nWorld'},{text:'a'.repeat(501)},{path:'file.wav'},{engine:'custom'}]){
  assert.equal(readyVoiceSchema.safeParse({...base,...patch}).success,false);
 }
 for(const [voice,text] of [['tr-male','Bu ambalaj çevre dostu.'],['en-female','Our process saves 30% energy.']])
  await assert.rejects(renderReadyVoice(ws,{voice,text}),{code:'NEEDS_EVIDENCE'});
 assert.deepEqual(readdirSync(ws.exports),[]);
});

// Use only the public sample as input, never a caller's script or environment.
test('standalone speech process works in the minimal installation environment',()=>{
 const home=resolve(import.meta.dirname,'..');
 const sample=listReadyVoices().voices[0];
 const run=spawnSync(process.execPath,[join(home,'scripts','espeak-voice.mjs'),sample.voice],{
  cwd:home,env:process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{},
  input:sample.transcript,timeout:30000,windowsHide:true
 });
 assert.ifError(run.error);
 assert.equal(run.status,0,run.stderr.toString('utf8').slice(-1300));
 assert.equal(run.stderr.toString('utf8').slice(-500),'');
 assert.equal(digest(run.stdout),digest(readFileSync(join(home,sample.sample))));
});
