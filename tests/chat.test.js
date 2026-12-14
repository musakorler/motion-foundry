import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {planBrief} from '../src/director.js';
import {directBrief,renderBrief,assembleClips} from '../src/chat.js';
import {saveStory,readStory} from '../src/stories.js';
import {acquire} from '../src/render.js';

const brief={world:'kepler',language:'tr',prompt:'Dikey, 6 saniye. Mira sağa ilerlesin. Başlık “Sinyal”.'};
const cut={clips:[{id:'20261201T220000000Z-example',duration:6}],aspect:'16:9',fps:24,resolution:'720p'};
function lab(t){
 const base=mkdtempSync(join(tmpdir(),'Motion Foundry chat tests '));
 t.after(()=>rmSync(base,{force:true,recursive:true}));
 return workspace(base);
}

test('planning and rendering validate the same story dimensions and frame rates',t=>{
 const ws=lab(t);
 const input={mode:'story',language:'tr',world:'kepler',resolution:'1080p',fps:60,prompt:'Mira sağa ilerlesin.',duration:3};
 const text={...input,resolution:undefined,fps:undefined,prompt:'1080p 60 fps. Başlık “720p 24 fps”.'};
 const parsed=planBrief(ws,text).episode;
 assert.deepEqual([parsed.width,parsed.height,parsed.fps],[1920,1080,60]);
 assert.throws(()=>planBrief(ws,{...text,prompt:'Mira 50 fps'}),/fps/);
 assert.throws(()=>planBrief(ws,{...input,format:'mov'}),/MP4/);
 for(const [aspect,width,height] of [['16:9',1920,1080],['9:16',1080,1920]]){
  for(const plan of [planBrief,directBrief]){
   const e=plan(ws,{...input,aspect}).episode;
   assert.deepEqual([e.width,e.height,e.fps,e.duration*e.fps],[width,height,60,180]);
  }
 }
 for(const aspect of ['1:1','4:5','2.39:1']){
  for(const plan of [planBrief,directBrief]){
   assert.throws(()=>plan(ws,{...input,aspect}),/16:9/);
   assert.equal(plan(ws,{...input,aspect,resolution:undefined}).episode.fps,60);
  }
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('local direction scales the episode, preserves the world and names a new revision',t=>{
 const ws=lab(t);
 const first=directBrief(ws,{...brief,resolution:'2160p',fps:25});
 assert.deepEqual([first.episode.width,first.episode.height,first.episode.duration,first.episode.fps],[2160,3840,6,25]);
 assert.equal(first.controls.direction,1);
 const {id,revision,world}=saveStory(ws,first.episode);
 const inherited=planBrief(ws,{language:'en',mode:'story',world,base:{id,revision},prompt:'Move Mira to the left.'}).episode;
 assert.deepEqual([inherited.width,inherited.height,inherited.fps],[2160,3840,25]);
 const next=directBrief(ws,{world,language:'en',base:{id,revision},aspect:'16:9',fps:30,resolution:'1080p',
  prompt:'Move Mira to the left. 5 seconds. Title “Landing”.'});
 assert.equal(next.world,world);
 assert.notEqual(next.episode.id,id);
 assert.equal(next.controls.direction,-1);
 assert.deepEqual([next.episode.width,next.episode.height,next.episode.duration,next.episode.fps],[1920,1080,5,30]);
 assert.deepEqual(readStory(ws,id,revision),first.episode);
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('render_brief accepts only a local story and never arbitrary paths or cloud settings',async t=>{
 const ws=lab(t);
 for(const change of [{world:'../example'},{world:'none'},{mode:'ai'},{mode:'film'},{format:'webm'},
  {duration:2},{duration:121},{duration:3.5},{prompt:'    '},{fps:23},{resolution:'8k'},
  {base:{id:'../outside',revision:'a'.repeat(64)}},{file:'other.mp4'},{consent:'SEND_AND_PAY'}]){
  await assert.rejects(renderBrief(ws,{...brief,...change}));
 }
 await assert.rejects(renderBrief(ws,{...brief,prompt:'10 seconds in ProRes MOV'}),/MP4/);
 await assert.rejects(renderBrief(ws,{...brief,aspect:'1:1',resolution:'1080p'}),/16:9/);
 assert.ok(!readdirSync(ws.projectDir).includes('stories'));
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('assembly holds the shared local render lock and releases it after failure',async t=>{
 const ws=lab(t);
 const unlock=acquire(ws);
 try{await assert.rejects(assembleClips(ws,cut),/already running/)}finally{unlock()}
 await assert.rejects(assembleClips(ws,{...cut,clips:[{id:'../../outside',duration:3}]}));
 await assert.rejects(assembleClips(ws,cut),/Clip 1|FFmpeg/);
 assert.deepEqual(readdirSync(ws.state),[]);
 assert.deepEqual(readdirSync(ws.exports),[]);
});
