import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {synthesizeShot,vaceStatus} from '../src/vace.js';
import {tools,run} from '../src/runtime.js';
import {probe} from '../src/assembly.js';

test('VACE with no host files is unavailable even if another renderer exists',async t=>{
 for(const name of ['MOTION_VACE_MODEL','MOTION_VACE_PYTHON']){
  const old=process.env[name];delete process.env[name];
  t.after(()=>{if(old!==undefined)process.env[name]=old});
 }
 const status=await vaceStatus();
 assert.equal(status.inferenceVerified,false);
 assert.equal(status.available,false);
 assert.ok(status.blocking.includes('MOTION_VACE_MODEL'));
});

test('offline VACE worker contract keeps multiple distinct reference inputs, seed and native timing',
 {skip:process.platform==='win32'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'VACE fixture '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const py=join(dir,'test-standin');
 // A local stand-in emits a test pattern, not an inference result.
 const {ffmpeg,ffprobe}=tools();
 writeFileSync(py,`#!/usr/bin/env node
const fs=require('node:fs'),assert=require('node:assert/strict');
const job=JSON.parse(fs.readFileSync('request.json','utf8'));
assert.equal(process.env.HF_HUB_OFFLINE,'1');
assert.ok(!process.env.MOTION_FAL_KEY);
assert.equal(job.refs,2);
assert.equal(job.seed,143);
assert.equal(job.frames%4,0);
assert.ok(!fs.readFileSync('ref-0.png').equals(fs.readFileSync('ref-1.png')));
assert.equal(process.argv.at(-1),'--generate');
require('node:child_process').execFileSync(${JSON.stringify(ffmpeg)},['-nostdin','-v','error','-f','lavfi','-i','testsrc2=s='+job.width+'x'+job.height+':r=16','-frames:v',String(job.frames),'-threads','1','-start_number','0','frame-%d.png']);
`,{mode:0o700});
 for(const [name,value] of Object.entries({MOTION_VACE_MODEL:dir,MOTION_VACE_PYTHON:py,MOTION_FAL_KEY:'test-only'})){
  const old=process.env[name];process.env[name]=value;
  t.after(()=>{if(old===undefined)delete process.env[name];else process.env[name]=old});
 }
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=s=320x192:r=2','-frames:v','2','-threads','1',join(dir,'input-%d.png')]);
 const refs=[1,2].map(i=>readFileSync(join(dir,'input-'+i+'.png')));
 const movie=await synthesizeShot(dir,{duration:1,aspect:'9:16',seed:143,prompt:'Two actors cross paths.',refs});
 assert.deepEqual(readFileSync(join(dir,'ref-1.png')),refs[1]);
 const {v,fps,duration}=await probe(ffprobe,movie,true);
 assert.deepEqual([v.width,v.height,Number(v.nb_read_frames),fps,duration],[480,832,16,16,1]);
 const sub=join(dir,'fractional');mkdirSync(sub);
 const take=await synthesizeShot(sub,{duration:31/24,fps:24,aspect:'16:9',seed:143,prompt:'Camera rises.',refs});
 const result=await probe(ffprobe,take,true);
 assert.equal(JSON.parse(readFileSync(join(sub,'request.json'))).frames,24);
 assert.deepEqual([Number(result.v.nb_read_frames),result.fps],[31,24]);
});
