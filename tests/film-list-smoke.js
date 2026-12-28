// Decode distinct picture and sound on both sides of hard cuts. The order
// intentionally differs from the original and repeats the final excerpt.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {editFilm} from '../src/film.js';
import {tools,run} from '../src/runtime.js';
import {checksum} from '../src/quality.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Kurgu sınaması ')));
try{
 const {ffmpeg}=tools(),input=join(ws.state,'kaynak.mp4');
 await run(ffmpeg,['-v','error','-f','lavfi','-i',
  'color=black:size=384x144:rate=30000/1001:duration=4,drawbox=0:0:192:144:green:fill,drawbox=192:0:192:144:red:fill:enable=lt(t\\,2),drawbox=192:0:192:144:blue:fill:enable=gte(t\\,2)',
  '-f','lavfi','-i','aevalsrc=sin(2*PI*t*if(lt(t\\,2)\\,360\\,720))*0.1:s=48000:d=4',
  '-c:v','libx264','-c:a','aac',input]);
 const hash=await checksum(input);
 const cuts=[{start:2.1,end:3.3},{start:.1,end:1.3},{start:2.1,end:3.3}];
 const settings={adaptive:true,cuts,speed:1.5,aspect:'1:1',aspects:['1:1','9:16','4:5'],fit:'cover',focusX:1,size:'source',look:'natural',
  fade:true,volume:1,normalize:true,title:'Üç kesit',format:'mp4'};
 const {outputs}=await editFilm(ws,input,settings);
 assert.deepEqual(outputs.map(o=>[o.aspect,o.qa.width,o.qa.height,o.qa.frames]),[['1:1',144,144,72],['9:16',144,256,72],['4:5',144,180,72]]);
 for(const o of outputs){
  const movie=join(ws.base,o.url);
  const report=JSON.parse(readFileSync(join(ws.exports,o.id,'report.json')));
  assert.ok(o.qa.threads.encoder>=1);
  assert.equal(o.qa.hash,await checksum(movie));
  assert.equal(report.settings.aspect,o.aspect);
  assert.deepEqual(report.timeline.map(c=>c.firstFrame),[0,24,48]);
  assert.ok(Number.isFinite(o.qa.levels.integratedLUFS));
  const decode=async args=>(await run(ffmpeg,['-v','error','-i',movie,...args,'-f','rawvideo','pipe:1'],{encoding:'buffer'})).stdout;
  const pixels=await decode(['-an','-vf','crop=32:32:(iw-32)/2:12,scale=1:1','-pix_fmt','rgb24']);
  for(const frame of [10,23,24,46,47,48,58]){
   const rgb=Array.from(pixels.subarray(frame*3,frame*3+3));
   assert.equal(rgb.indexOf(Math.max(...rgb)),frame>=24&&frame<48?0:2,'Frame '+frame+' RGB '+rgb);
  }
  const {stdout:pcm}=await run(ffmpeg,['-v','error','-i',movie,'-vn','-ar','8000','-ac','1','-f','s16le','pipe:1'],{encoding:'buffer'});
  for(const [at,hz] of [[.25,720],[1.05,360],[1.85,720]]){
   let crossings=0;
   for(let i=at*8000;i<at*8000+2000;i++)if(pcm.readInt16LE(2*i)<=0&&pcm.readInt16LE(2*i+2)>0)crossings++;
   assert.ok(Math.abs(crossings*4-hz)<12,'Hz at '+at+' s: '+crossings*4);
  }
 }
 const single={...settings,aspects:undefined,volume:0,title:'',speed:.5,focusX:0,format:'webm'};
 const slow=await editFilm(ws,input,single);
 assert.equal(slow.qa.frames,216);
 assert.equal(slow.qa.audio,false);
 const before=readdirSync(ws.exports);
 await assert.rejects(editFilm(ws,input,{...settings,cuts:[...cuts,{start:4,end:6}]}),/outside/);
 await assert.rejects(editFilm(ws,input,{...settings,title:'',normalize:false},label=>{
  if(label.startsWith('2 /'))throw Error('simulated interruption');
 }),/simulated interruption/);
 assert.deepEqual(readdirSync(ws.exports),before);
 assert.deepEqual(readdirSync(ws.state),['kaynak.mp4']);
 const slowInput=join(ws.state,'slow.mp4');
 await run(ffmpeg,['-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate=1:duration=2','-c:v','libx264',slowInput]);
 await assert.rejects(editFilm(ws,slowInput,{...settings,speed:2,cuts:[{start:0,end:.25}]}),/at least one frame/);
 assert.equal(await checksum(input),hash);
 console.log('Film sequence passed · decoded RGB, 360/720 Hz, 29.97 fps, speed, title, normalization, crop, silence, batch rollback.');
}finally{rmSync(ws.base,{recursive:true,force:true})}
