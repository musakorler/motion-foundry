import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspace} from '../src/projects.js';
import {dialogueSchema,renderDialogue,renderDialogueFile,openDialogue} from '../src/dialogue.js';

const line={actor:'deniz',startFrame:4,endFrame:32,text:'Pamuk, çiçek!',wav:'kuru ses.wav'};
const manifest={id:'demo',frames:48,fps:24,lines:[line]};
const speech={actor:'deniz',startFrame:0,endFrame:24,voice:'Yelda',text:'Merhaba!'};
function lab(t){
 const base=mkdtempSync(join(tmpdir(),'Dialogue test ')),ws=workspace(base);
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 const file=join(base,'ses.json'),wav=join(base,line.wav);
 function render(data=manifest){
  writeFileSync(file,JSON.stringify(data));return renderDialogueFile(ws,file);
 }
 return {ws,file,wav,base,render};
}

// One second of mono PCM at 24 kHz. Two voiced regions with a pause in between.
function tone(file,kind='line'){
 const b=Buffer.alloc(44+48000);
 b.write('RIFF');b.write('WAVEfmt ',8);b.write('data',36);
 for(const [position,value] of [[4,b.length-8],[16,16],[20,65537],[24,24000],[28,48000],[32,1048578],[40,48000]])
  b.writeUInt32LE(value,position);
 for(let i=0;i<24000;i++){
  if(kind==='room'||(kind==='line'&&(i<8000||i>=16000)))b.writeInt16LE(Math.round(12000*Math.sin(i*.2)),44+i*2);
 }
 writeFileSync(file,b);
}

test('MCP speech is data-only and rejects filenames, arbitrary voices as commands, markup and invalid timelines',async t=>{
 const {ws}=lab(t);
 const valid={...manifest,lines:[speech]};
 assert.equal(dialogueSchema.safeParse(valid).success,true);
 for(const edit of [{room:'room.wav'},{lines:[line]},...[
  {voice:'-v remote;exec'},{voice:'../say'},{command:'echo'},{text:'[[rate 500]]'}, {text:'<voice>hello</voice>'},
  {pitch:4},{wpm:500},{emotion:'random'},{wav:'line.wav'},{actor:'../../script'},{text:' '},{text:'…'}
 ].map(parts=>({lines:[{...speech,...parts}]}))]){
  assert.equal(dialogueSchema.safeParse({...valid,...edit}).success,false);
 }
 for(const edit of [{frames:3000},{frames:8},{lines:[speech,speech]},
  {lines:[speech,{...speech,startFrame:24,endFrame:48,voice:'Other'}]}]){
  await assert.rejects(renderDialogue(ws,{...valid,...edit}),/exceed|frame range|Overlapping|one voice/);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('CLI accepts only adjacent regular WAV files and cleans a failed render',async t=>{
 const {ws,wav,base,render}=lab(t);
 for(const name of ['../file.wav','C:\\file.wav','https://example.org/room.wav','nested/take.wav','COM1.wav','a.mp3']){
  await assert.rejects(render({...manifest,room:name}));
  await assert.rejects(render({...manifest,lines:[{...line,wav:name}]}));
 }
 if(process.platform!=='win32'){
  const elsewhere=join(base,'elsewhere.wav');tone(elsewhere);symlinkSync(elsewhere,wav);
  await assert.rejects(render(),/linked/);rmSync(wav);
 }
 writeFileSync(wav,'invalid');
 await assert.rejects(render(),/decode/);
 tone(wav,'silence');await assert.rejects(render(),/silent/);
 tone(wav);await assert.rejects(render({...manifest,lines:[{...line,endFrame:23}]}),/Allow 24 frames/);
 assert.deepEqual(readdirSync(ws.exports),[]);
 assert.deepEqual(readdirSync(ws.state),[]);
});

test('sample clock, pause, Turkish visemes and panning follow dry audio independently of room sound',async t=>{
 const {ws,base,wav,render}=lab(t);
 tone(wav);tone(join(base,'room.wav'),'room');
 const lines=[{...line,pan:-1},{...line,actor:'efe',startFrame:16,endFrame:40,text:'Göl, üzüm!',pan:1}];
 const data={...manifest,lines};
 const result=await render(data),mix=readFileSync(result.wav);
 const {cues,report}=await openDialogue(ws,result.id);
 assert.equal(mix.length,44+48000*2*4);
 assert.equal(report.takes[0].startSample,8000);assert.equal(report.takes[0].endSample,56000);
 assert.ok(report.peakDb<-.1);assert.equal(report.room,false);
 const sample=(frame,channel)=>mix.readInt16LE(44+(frame*2000+70)*4+channel*2);
 assert.equal(sample(1,0),0);assert.notEqual(sample(5,0),0);assert.equal(sample(5,1),0);
 assert.equal(sample(18,0),0);assert.notEqual(sample(18,1),0);
 assert.equal(cues.actors.length,2);
 const [first,second]=cues.actors;
 assert.equal(first.keys[0].weight,0);assert.equal(first.keys.at(-1).frame,47);
 assert.ok(first.keys.some(k=>k.viseme==='PP'));assert.ok(first.keys.some(k=>k.viseme==='CH'));
 assert.ok(second.keys.some(k=>k.viseme==='O'));assert.ok(second.keys.some(k=>k.viseme==='U'));
 assert.ok(first.keys.every(k=>!k.weight||(k.frame>=4&&k.frame<12)||(k.frame>=20&&k.frame<28)));
 const bed=await render({...data,room:'room.wav',roomGain:.2});
 const loaded=await openDialogue(ws,bed.id);
 assert.deepEqual(loaded.cues,cues);assert.equal(loaded.report.room,true);assert.notEqual(loaded.report.wavHash,report.wavHash);
 assert.equal(readdirSync(result.dir).sort().join(','),'cues.json,dialogue.wav,report.json');
 assert.ok(!readFileSync(result.report,'utf8').includes(line.text));
});

test('reject changed audio, changed cues, path traversal and forged timing on replay',async t=>{
 const {ws,wav,render}=lab(t);tone(wav);
 const out=await render();
 await assert.rejects(openDialogue(ws,'../../'+out.id),/ID/);
 for(const path of [out.wav,out.cues,out.report]){
  const pristine=readFileSync(path);
  if(path===out.report)writeFileSync(path,JSON.stringify({...JSON.parse(pristine),frames:49}));
  else if(path===out.cues)writeFileSync(path,pristine+' ');
  else{const copy=Buffer.from(pristine);copy[48000]^=1;writeFileSync(path,copy)}
  await assert.rejects(openDialogue(ws,out.id),/missing, modified/);
  writeFileSync(path,pristine);
 }
 assert.equal((await openDialogue(ws,out.id)).report.frames,48);
});
