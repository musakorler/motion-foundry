import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {run,tools} from '../src/runtime.js';
import {checksum} from '../src/quality.js';
import {repairShots} from '../src/shot-repair.js';

const dir=mkdtempSync(join(tmpdir(),'Foundry frame repair ')),ws=workspace(dir);
const {ffmpeg}=tools(),common=['-v','error','-nostdin'];
const file=id=>join(ws.exports,id,'movie.mp4');
// Luma identifies the source and its frame number, including both sides of a cut.
async function movie(name,level,hz=0,fps=24,size='160x90'){
 const id='20260101T120000000Z-'+name;
 mkdirSync(join(ws.exports,id));
 const audio=hz?['-f','lavfi','-i','sine=frequency='+hz+':sample_rate=48000','-c:a','aac','-ac','2']:[];
 await run(ffmpeg,[...common,'-f','lavfi','-i','color=black:size='+size+':rate='+fps,
  ...audio,'-t','3','-vf','geq=lum='+level+'+N:cb=128:cr=128','-pix_fmt','yuv420p','-c:v','libx264','-crf','0',file(id)]);
 const qa={hash:await checksum(file(id))};
 const world=name==='base'?'a'.repeat(64):'b'.repeat(64);
 writeFileSync(join(ws.exports,id,'report.json'),JSON.stringify({id,passed:true,qa,synthetic:true,world}));
 return id;
}
async function signal(path){
 const {stdout}=await run(ffmpeg,[...common,'-i',path,'-map','0:a:0','-f','s16le','pipe:1'],{encoding:'buffer'});
 return stdout;
}
async function luma(path){
 const stride=160*90*1.5;
 const {stdout}=await run(ffmpeg,[...common,'-i',path,'-map','0:v:0','-pix_fmt','yuv420p',
  '-f','rawvideo','pipe:1'],{encoding:'buffer',maxBuffer:3*1024**2});
 assert.equal(stdout.length,72*stride);
 return Array.from({length:72},(_,i)=>stdout[i*stride]);
}
try{
 const base=await movie('base',25,440),id=await movie('patch',120,880);
 const hashes=await Promise.all([base,id].map(x=>checksum(file(x))));
 const replacements=[{id,startFrame:0,endFrame:1},{id,startFrame:11,endFrame:17,sourceFrame:26},
  {id,startFrame:17,endFrame:40,sourceFrame:4},{id,startFrame:71,endFrame:72,sourceFrame:71}];
 const job={base,fps:24,replacements};
 const out=await repairShots(ws,job,console.log);
 assert.equal(out.qa.hash,await checksum(out.file));
 const {qa,repair}=JSON.parse(readFileSync(out.report));
 assert.deepEqual([qa.fps,qa.frames,qa.duration,qa.width,qa.height,qa.audioCodec],[24,72,3,160,90,'aac']);
 assert.equal(repair.baseHash,hashes[0]);
 assert.equal(repair.world,null);
 assert.ok(qa.warnings.some(s=>s.includes('Different world IDs')));
 assert.deepEqual(repair.replacements.map(r=>r.hash),replacements.map(()=>hashes[1]));
 assert.deepEqual(await signal(out.file),await signal(file(base)));
 const actual=await luma(out.file);
 for(const [i,v] of actual.entries()){
  const c=replacements.find(c=>c.startFrame<=i&&i<c.endFrame);
  const expected=c?120+(c.sourceFrame??0)+i-c.startFrame:25+i;
  assert.ok(Math.abs(v-expected)<=1,'frame '+i+' expected '+expected+', got '+v);
 }
 const silent=await movie('silent',30);
 const single=await repairShots(ws,{base:silent,fps:24,replacements:[{id,startFrame:19,endFrame:50}]});
 assert.equal(single.qa.sound,false);
 assert.equal(single.qa.audioHash,null);
 assert.equal(JSON.parse(readFileSync(single.report)).repair.world,'b'.repeat(64));
 const wrongRate=await movie('other-rate',44,0,25),wrongSize=await movie('other-size',44,0,24,'120x80');
 for(const change of [{id:wrongRate},{id:wrongSize},{sourceFrame:72},{endFrame:73}]){
  await assert.rejects(repairShots(ws,{...job,replacements:[{...replacements[0],...change}]}),/Replacement 1|last frame/);
 }
 assert.deepEqual(await Promise.all([base,id].map(x=>checksum(file(x)))),hashes);
 writeFileSync(file(id),readFileSync(file(base)));
 await assert.rejects(repairShots(ws,job),/Replacement 1/);
 assert.equal(readdirSync(ws.exports).length,7);
 assert.deepEqual(readdirSync(ws.state),[]);
 console.log('Shot repair verified · every frame, original audio, no-audio base, source integrity and rollback');
}finally{rmSync(dir,{recursive:true,force:true})}
