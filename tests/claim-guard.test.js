import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assertClaims} from '../src/claim-guard.js';
import {read,workspace} from '../src/projects.js';
import {renderBrief} from '../src/chat.js';
import {produce} from '../src/render.js';
import {renderCinema,sampleFilm} from '../src/cinematic.js';
import {renderDialogue,renderDialogueFile} from '../src/dialogue.js';
import {renderVoiceCast,renderVoiceCastFile} from '../src/voice-cast.js';
import {editFilm} from '../src/film.js';
import {validateClip,generateClip,models} from '../src/providers.js';
import {generateLocal} from '../src/local-video.js';
import {synthesizeShot} from '../src/vace.js';
import {perform} from '../src/performance.js';

const tr='Binamız %45 enerji tasarrufu sağlar',en='Our building cuts energy use by 40%';
const blocked={code:'NEEDS_EVIDENCE'};
const project=read(new URL('../templates/orbit.json',import.meta.url));
// A check delayed until after opening a workspace, taking a lock or probing
// models must fail these tests. No services, credentials or media are needed.
const unopened=new Proxy({},{get:()=>assert.fail('Workspace accessed before claim review')});
function scratch(t){
 const dir=mkdtempSync(join(tmpdir(),'mf claim review '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 return dir;
}

test('Direct briefs, edited promo copy, charts and story text stop before the render lock',async()=>{
 for(const mode of ['story','promo']){
  await assert.rejects(renderBrief(unopened,{mode,world:mode==='story'?'kepler':'none',language:'tr',prompt:tr}),blocked);
 }
 for(const field of ['brand','title','subtitle','endcard']){
  await assert.rejects(produce(unopened,{...project,[field]:'LEED Gold'}),blocked);
 }
 for(const copy of [
  {kind:'type',headline:en},{kind:'type',headline:'Lighting',detail:en},
  {kind:'bars',headline:'Energy savings',values:[{label:'A',value:35},{label:'B',value:18}]}
 ]){
  const promo={language:'en',scenes:[{start:0,end:project.duration,...copy}]};
  await assert.rejects(produce(unopened,{...project,engine:'hyperframes',promo}),blocked);
 }
 const story={episode:{layers:[{kind:'text',value:tr}]}};
 await assert.rejects(produce(unopened,project,undefined,false,null,story),blocked);
});

test('Daily selection is checked inside its lock and leaves no partial export',async t=>{
 const ws=workspace(scratch(t)),dir=join(ws.projectDir,'series');
 mkdirSync(dir,{recursive:true});
 writeFileSync(join(dir,'queue.json'),JSON.stringify({
  profile:'orbit',timezone:'UTC',vary:[],episodes:[{title:en,subtitle:''}]
 }));
 await assert.rejects(produce(ws,null,undefined,true),blocked);
 assert.deepEqual(readdirSync(ws.state),[]);
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('Cinema goals and film titles are reviewed before source access, preserving control punctuation',async()=>{
 const film=sampleFilm();
 await assert.rejects(renderCinema(unopened,{...film,title:en}),blocked);
 film.shots.at(-1).goal=tr;
 await assert.rejects(renderCinema(unopened,film),blocked);
 const settings={start:0,end:1,speed:1,aspect:'source',fit:'cover',size:'source',look:'natural',
  fade:false,volume:1,normalize:false,title:tr,format:'mp4'};
 await assert.rejects(editFilm(unopened,'unused.mp4',settings),blocked);
 assert.doesNotThrow(()=>assertClaims({title:"Türkçe film · Opaklık %90 [1] '",memory:tr,references:[{text:en}]}));
});

test('Dialogue and cast check speech before system voices, model configuration and recorded files',async t=>{
 const spoken={id:'cast',fps:24,frames:72,lines:[
  {actor:'ada',startFrame:0,endFrame:72,text:'Dünyanın en iyi binası.',voice:'Demo'}
 ]};
 for(const fn of [renderDialogue,renderVoiceCast])await assert.rejects(fn(unopened,spoken),blocked);
 const file=join(scratch(t),'lines.json');
 const {voice,...line}=spoken.lines[0];
 for(const fn of [renderDialogueFile,renderVoiceCastFile]){
  const recording={...line,wav:'absent.wav',...(fn===renderVoiceCastFile?{speaker:'ada'}:{})};
  writeFileSync(file,JSON.stringify({...spoken,lines:[recording]}));
  await assert.rejects(fn(unopened,file),blocked);
 }
});

test('Every provider checks the outgoing prompt before decoding references or sending a request',async t=>{
 const send=t.mock.fn(()=>assert.fail('Unexpected provider request'));
 const progress=t.mock.fn(()=>assert.fail('Production started'));
 for(const {id,minRefs} of models){
  const request={model:id,prompt:en,aspect:'16:9',duration:5,resolution:'720p',
   references:minRefs?['data:image/png;base64,AAAA']:[]};
  assert.throws(()=>validateClip(request),blocked);
  await assert.rejects(generateClip(unopened,{...request,consent:'SEND_AND_PAY'},progress,'offline',send),blocked);
 }
 await assert.rejects(generateLocal(unopened,{
  model:'wan-1.3b',prompt:tr,aspect:'16:9',duration:4,seed:2,consent:'RUN_LOCAL_COMFY'
 },progress),blocked);
 const dir=scratch(t);
 await assert.rejects(synthesizeShot(dir,{refs:[Buffer.alloc(1)],prompt:tr,duration:2,aspect:'16:9',seed:1}),blocked);
 assert.deepEqual(readdirSync(dir),[]);
 assert.equal(send.mock.callCount(),0);
 assert.equal(progress.mock.callCount(),0);
});

test('Performance prechecks all prompts and spoken lines before loading private reference files',async t=>{
 const file=join(scratch(t),'film.json');
 const brief={mode:'ai',world:'none',language:'en',prompt:'4 seconds. A courier arrives.'};
 const actor={id:'ada',reference:1,look:'Blue coat'};
 const shot={index:1,actors:['ada'],reference:1,direction:'Approach.',seed:15,expect:'person'};
 const data={id:'courier',brief,actors:[actor],world:'A quiet road',references:[{file:'absent.png',sha256:'0'.repeat(64)}],
  shots:[shot],lines:[],sound:'silent'};
 for(const change of [{brief:{...brief,prompt:en}},{world:en},{actors:[{...actor,look:en}]},
  {shots:[{...shot,direction:en}]},{lines:[{actor:'ada',startFrame:0,endFrame:12,text:en,visible:true}],sound:'cast'}]){
  writeFileSync(file,JSON.stringify({...data,...change}));
  await assert.rejects(perform(unopened,file,{mode:'local',render:true}),blocked);
  await assert.rejects(perform(unopened,file,{mode:'cloud'}),blocked);
 }
});
