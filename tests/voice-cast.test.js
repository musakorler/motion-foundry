import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {copyFileSync,mkdtempSync,readdirSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {openDialogue,waveHeader} from '../src/dialogue.js';
import {cutVoiceStem,openVoiceStem,renderVoiceCastFile,voiceCastSchema,voiceCastStatus} from '../src/voice-cast.js';

const line={actor:'deniz',speaker:'performer-a',text:'Merhaba!',wav:'one.wav',startFrame:1,endFrame:7};
const reply={...line,actor:'efe',speaker:'performer-b',text:'Selam!',wav:'two.wav',startFrame:4,endFrame:10};
const manifest={id:'duet',frames:24,fps:24,lines:[line,reply]};
function lab(t){
 const root=mkdtempSync(join(tmpdir(),'Voice cast ')),ws=workspace(root);
 const keys=['MOTION_PIPER_DIR','MOTION_PIPER_BIN'];
 const saved=keys.map(key=>process.env[key]);
 for(const key of keys)delete process.env[key];
 t.after(()=>{
  keys.forEach((key,i)=>{if(saved[i]===undefined)delete process.env[key];else process.env[key]=saved[i]});
  rmSync(root,{recursive:true,force:true});
 });
 const file=join(root,'dialogue.json');
 function render(lines=manifest.lines,opts={}){
  writeFileSync(file,JSON.stringify({...manifest,...opts,lines}));
  return renderVoiceCastFile(ws,file);
 }
 for(const [name,freq] of [['one.wav',.05],['two.wav',.11],['room.wav',.013]]){
  const raw=Buffer.alloc(24000);
  for(let i=0;i<raw.length;i+=2)raw.writeInt16LE(Math.round(Math.sin(freq*i)*12000),i);
  writeFileSync(join(root,name),Buffer.concat([waveHeader(raw.length,1),raw]));
 }
 return {root,ws,render};
}
test('distinct recorded speakers have isolated, verifiable stems on the film clock',async t=>{
 const {ws,render,root}=lab(t);
 const offscreen={...line,startFrame:12,endFrame:18,visible:false,text:'  Çiçek… '};
 const out=await render([line,reply,offscreen],{room:'room.wav'});
 const {report,cues}=await openDialogue(ws,out.id);
 assert.equal(report.samples,48000);
 assert.deepEqual(report.cast,out.cast);
 assert.equal(report.takes[0].startSample,2000);
 assert.equal(report.takes[0].endSample,14000);
 assert.equal(report.takes[0].timing,'estimated');
 assert.equal(report.takes[2].visible,false);
 for(const [i,l] of [line,reply,offscreen].entries())
  assert.equal(report.takes[i].textSha256,createHash('sha256').update(l.text,'utf8').digest('hex'));
 assert.ok(cues.actors[0].keys.filter(k=>k.frame>=12).every(k=>k.weight===0));
 assert.ok(readFileSync(out.wav).subarray(44+12*2000*4,44+18*2000*4).some(Boolean));
 for(const [i,l] of [line,reply].entries()){
  const stem=await openVoiceStem(ws,out.id,l.actor);
  assert.equal(stem.visibleLines,1);assert.equal(stem.source,'recorded');assert.equal(stem.samples,48000);
  const data=readFileSync(stem.wav).subarray(44);
  assert.equal(data.length,96000);
  assert.ok(data.subarray(0,l.startFrame*4000).every(v=>v===0));
  assert.ok(data.subarray(l.startFrame*4000,l.endFrame*4000).equals(readFileSync(join(root,l.wav)).subarray(44)));
  assert.ok(data.subarray(l.endFrame*4000).every(v=>v===0));
  assert.equal(out.cast[i].speaker,l.speaker);
 }
 const stem=await openVoiceStem(ws,out.id,line.actor),damaged=readFileSync(stem.wav);
 const shot=await cutVoiceStem(ws,out.id,line.actor,0,12);
 assert.equal(shot.samples,24000);
 assert.deepEqual(readFileSync(shot.wav).subarray(44),damaged.subarray(44,44+48000));
 await assert.rejects(cutVoiceStem(ws,out.id,line.actor,12,24),/no visible/);
 await assert.rejects(cutVoiceStem(ws,out.id,line.actor,0,25),/frame range/);
 damaged[4000]^=1;writeFileSync(stem.wav,damaged);
 await assert.rejects(openVoiceStem(ws,out.id,line.actor),/changed/);
 await assert.rejects(openVoiceStem(ws,out.id,'..'));
 const other=await render([line,{...reply,visible:false}]);
 await assert.rejects(openVoiceStem(ws,other.id,reply.actor),/No visible/);
 assert.notEqual(out.dir,other.dir);
 assert.ok(!readFileSync(out.report,'utf8').includes(line.text));
});

test('supplied Turkish phones override spelling, respect gaps and validate sample ranges',async t=>{
 const {ws,render}=lab(t);
 const first={phone:'ü',startSample:0,endSample:2000},second={phone:'B',startSample:4000,endSample:12000};
 for(const phonemes of [[first,first],[{...first,endSample:12001}],[{...first,endSample:0}],
  [{...first,phone:'sil'}],[{...first,phone:'xxx'}]])
  await assert.rejects(render([{...line,phonemes}]));
 assert.deepEqual(readdirSync(ws.exports),[]);
 const out=await render([{...line,phonemes:[first,second]}]);
 const {report,cues}=await openDialogue(ws,out.id);
 assert.equal(report.takes[0].timing,'supplied');
 const key=frame=>cues.actors[0].keys.find(k=>k.frame===frame);
 assert.equal(key(1).viseme,'U');assert.equal(key(2).viseme,'sil');
 assert.equal(key(3).viseme,'PP');assert.equal(key(6).viseme,'PP');assert.equal(key(7).weight,0);
});

test('no substitution, silent retiming, shared actors, identical takes, or out-of-folder inputs',async t=>{
 const {ws,render,root}=lab(t);
 await assert.rejects(render([line,{...reply,speaker:line.speaker}]),/Distinct/);
 await assert.rejects(render([line,{...reply,actor:line.actor}]),/same speaker/);
 await assert.rejects(render([{...line,endFrame:6}]),/Allow 6 frames/);
 await assert.rejects(render([{...line,wav:'../a.wav'}]));
 if(process.platform!=='win32'){
  symlinkSync(join(root,line.wav),join(root,'linked.wav'));
  await assert.rejects(render([{...line,wav:'linked.wav'}]),/linked/);
 }
 copyFileSync(join(root,line.wav),join(root,reply.wav));
 await assert.rejects(render(),/Identical dry audio/);
 assert.deepEqual(readdirSync(ws.exports),[]);
 assert.deepEqual(readdirSync(ws.state),[]);
});

const local={actor:'deniz',voice:'tr_TR-a',text:'Merhaba!',startFrame:1,endFrame:7};
const duet={...manifest,lines:[local,{...local,actor:'efe',voice:'tr_TR-b',text:'Selam!'}]};
test('cast accepts recordings and rejects model aliases even if a voice engine is installed',async()=>{
 assert.equal(voiceCastSchema.safeParse(duet).success,false);
 assert.equal(voiceCastSchema.safeParse(manifest).success,true);
 assert.deepEqual((await voiceCastStatus()).voices,[]);
});
