import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspace} from '../src/projects.js';
import {benchmark,recommendThreads} from '../src/benchmark.js';
import {acquire} from '../src/render.js';
import {tools} from '../src/runtime.js';

function lab(t){
 const root=mkdtempSync(join(tmpdir(),'Film ölçüm '));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 return workspace(root);
}

test('A small or inconsistent benchmark advantage does not switch the recommendation',()=>{
 const sample=(...samplesMs)=>({samplesMs,medianMs:[...samplesMs].sort((a,b)=>a-b)[1]});
 const base=sample(100,120,140);
 assert.equal(recommendThreads(base,sample(99,118,117)).adaptive,false);
 assert.equal(recommendThreads(base,sample(101,121,90)).adaptive,false);
 assert.equal(recommendThreads(base,sample(90,100,105)).adaptive,true);
});

const {ffmpeg,ffprobe}=tools();
test('Benchmark respects the workspace render lock',{skip:!ffmpeg||!ffprobe},async t=>{
 const ws=lab(t),release=acquire(ws);
 try{
  await assert.rejects(benchmark(ws),/already running/);
  assert.deepEqual(readdirSync(ws.state),['render.lock']);
 }finally{release()}
});

test('Both CPU profiles yield decoded, native HD clips and leave no exports or scratch files',
 {skip:!ffmpeg||!ffprobe},async t=>{
 const ws=lab(t);
 const sentinel=join(ws.state,'active.json');
 writeFileSync(sentinel,'preserve');
 const data=await benchmark(ws);
 assert.equal(data.settingsChanged,false);
 assert.equal(data.externalRequests,false);
 assert.deepEqual(data.workload,{width:1920,height:1080,fps:24,frames:48,codec:'h264',source:'testsrc2',encoder:'libx264'});
 for(const sample of [data.standard,data.adaptive]){
  assert.equal(sample.verifiedRuns,3);
  assert.equal(sample.samplesMs.length,3);
  assert.ok(sample.samplesMs.every(n=>n>0));
  assert.equal(sample.medianMs,[...sample.samplesMs].sort((a,b)=>a-b)[1]);
  assert.ok(sample.framesPerSecond>0&&sample.timesRealtime>0);
 }
 assert.deepEqual(data.recommendation,recommendThreads(data.standard,data.adaptive));
 assert.deepEqual(readdirSync(ws.state),['active.json']);
 assert.equal(readFileSync(sentinel,'utf8'),'preserve');
 assert.deepEqual(readdirSync(ws.exports),[]);
});
