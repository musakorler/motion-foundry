import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {assemble} from '../src/assembly.js';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {run,tools} from '../src/runtime.js';

// Six visibly different, mixed-rate shots. Only odd shots have sound.
export async function fixtures(ws){
 const {ffmpeg}=tools(),clips=[];
 for(let n=1;n<=6;n++){
  const id='20260101T120000000Z-shot-'+n,folder=join(ws.exports,id),file=join(folder,'movie.mp4');
  mkdirSync(folder);
  const fps=n%2?25:30,duration=n===1?4.8:n===6?6:5;
  const audio=n%2?['-f','lavfi','-i','sine=frequency='+n*220+':sample_rate=44100','-c:a','aac']:[];
  await run(ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate='+fps,
   ...audio,'-t',String(duration),'-vf','hue=h='+n*55,'-c:v','libx264','-preset','ultrafast',file]);
  const qa={width:320,height:180,duration,fps,bytes:statSync(file).size,hash:await checksum(file)};
  writeFileSync(join(folder,'report.json'),JSON.stringify({id,passed:true,synthetic:true,qa}));
  clips.push({id,duration:5});
 }
 return clips;
}

async function smoke(){
 const dir=mkdtempSync(join(tmpdir(),'Foundry cuts ')),ws=workspace(dir);
 try{
  const clips=await fixtures(ws),settings={aspect:'16:9',fps:24,resolution:'720p'};
  await assert.rejects(assemble(ws,{clips,...settings}),/Clip 1.*holdLastFrame/);
  clips[0].holdLastFrame=true;
  const {id,qa}=await assemble(ws,{clips,...settings},console.log);
  assert.deepEqual([qa.duration,qa.frames,qa.fps,qa.width,qa.height],[30,720,24,1280,720]);
  const file=join(ws.exports,id,'movie.mp4');
  assert.equal(qa.hash,await checksum(file));
  const report=JSON.parse(readFileSync(join(ws.exports,id,'report.json')));
  assert.equal(report.passed,true);
  assert.equal(report.synthetic,true);
  assert.deepEqual(report.assembly.clips.map(({id,duration})=>({id,duration})),clips.map(({id,duration})=>({id,duration})));
  assert.equal(report.assembly.clips[0].holdLastFrame,true);
  assert.equal(qa.audioCodec,'aac');
  for(const message of ['Upscaled','hold','trimmed','silence'])assert.ok(qa.warnings.some(s=>s.includes(message)));
  const {stdout:pcm}=await run(tools().ffmpeg,['-nostdin','-v','error','-i',file,'-vn','-ac','1','-ar','8000','-f','s16le','pipe:1'],{encoding:'buffer'});
  for(let i=0;i<6;i++){
   const middle=pcm.subarray((i*5+2)*16000,(i*5+3)*16000);
   assert.equal(middle.length,16000);
   assert.equal(middle.some(v=>v!==0),i%2===0,'Audio at shot '+(i+1));
   const source=join(ws.exports,clips[i].id);
   assert.equal(await checksum(join(source,'movie.mp4')),JSON.parse(readFileSync(join(source,'report.json'))).qa.hash);
  }
  const {qa:uhd}=await assemble(ws,{...settings,clips:[{id:clips[1].id,duration:3}],resolution:'2160p'},console.log);
  assert.deepEqual([uhd.duration,uhd.frames,uhd.width,uhd.height,uhd.upscaled],[3,72,3840,2160,true]);
  const cuts=clips.slice(0,5).map(c=>({...c,duration:2}));
  const {qa:short}=await assemble(ws,{...settings,clips:cuts,resolution:'1080p'});
  assert.deepEqual([short.duration,short.frames,short.width,short.height],[10,240,1920,1080]);
  console.log('Five two-second inserts · 240 frames with stereo sound');
  // A valid, decodable replacement must still be rejected if its hash changed.
  const tampered=join(ws.exports,clips[0].id,'movie.mp4');
  writeFileSync(tampered,readFileSync(join(ws.exports,clips[1].id,'movie.mp4')));
  await assert.rejects(assemble(ws,{...settings,clips}),/Clip 1/);
  assert.equal(readdirSync(ws.exports).length,9);
  assert.deepEqual(readdirSync(ws.state),[]);
  console.log('Assembly verified · 30s / 720 frames, alternating sound and silence · UHD / 72 frames');
 }finally{rmSync(dir,{recursive:true,force:true})}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await smoke();
