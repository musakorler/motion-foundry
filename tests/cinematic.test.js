import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspace} from '../src/projects.js';
import {sampleFilm,validateCinema,openCinema,renderCinema,hashOf} from '../src/cinematic.js';
import {soundtrack} from '../src/soundtrack.js';
import {ballistic,sample} from '../engines/kinematics.js';
import {assessFrames} from '../src/shot-review.js';

function lab(t){
 const dir=mkdtempSync(join(tmpdir(),'cinema suite '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 return workspace(dir);
}
test('world lock preserves shape, joint offsets, lighting and materials but permits new camera paths and root motion',()=>{
 const p=sampleFilm(),{world,width,height,frames}=validateCinema(p);
 assert.deepEqual([width,height,frames],[640,360,144]);
 p.worldLock=world;
 p.parts[0].keys[0].position[0]=7;p.shots[0].lens=85;p.title='Another day';p.aspect='9:16';
 assert.equal(validateCinema(p).world,world);
 const child=p.parts[1];
 child.keys[0].position[0]=.5;
 assert.throws(()=>validateCinema(p),/World mismatch/);
 child.keys[0].position[0]=0;
 child.color='#445522';
 assert.throws(()=>validateCinema(p),/World mismatch/);
});
test('data-only timeline rejects unsafe paths, drift, orphan nodes, invalid targets and off-frame cuts',async t=>{
 const ws=lab(t);
 for(const change of [
  p=>{p.parts[0].parent=p.parts[0].id},p=>{p.parts[1].keys.push({at:1,position:[0,1,0]})},
  p=>{p.shots[0].subject='absent'},p=>{p.shots[1].end=3.276},
  p=>{p.shots[1].camera[0].at=0},p=>{p.parts[3].script='untrusted'},
  p=>{p.environment.sunPosition=[0,0,0]},p=>{p.parts[1].size[1]=-1},
  p=>{p.parts[2].model={archive:'../movie',path:'../film.glb'}},
  p=>{p.particles[0].life=-2},p=>{p.sounds[0].at=6}
 ]){
  const p=sampleFilm();change(p);
  assert.throws(()=>validateCinema(p));
 }
 await assert.rejects(renderCinema(ws,sampleFilm(),()=>{},4),/shot number/);
 assert.throws(()=>openCinema(ws,'../film'));
});
test('hash-pinned editable source cannot be silently swapped',t=>{
 const ws=lab(t),p=sampleFilm(),id='20261210T120000001Z-example-abc',dir=join(ws.exports,id);
 p.worldLock=validateCinema(p).world;
 mkdirSync(dir);
 writeFileSync(join(dir,'scene.json'),JSON.stringify(p));
 writeFileSync(join(dir,'report.json'),JSON.stringify({engine:'cinema',id,world:p.worldLock,revision:hashOf(p)}));
 assert.deepEqual(openCinema(ws,id),p);
 p.title='Unrecorded edit';
 writeFileSync(join(dir,'scene.json'),JSON.stringify(p));
 assert.throws(()=>openCinema(ws,id),/revision/);
});
test('joint interpolation stays monotone and analytic gravity is frame-rate independent',()=>{
 assert.ok(Math.abs(ballistic(0,0,-9.81,0,2)+19.62)<1e-8);
 assert.ok(ballistic(0,0,-9.81,1,2)>-19);
 const keys=[{at:0,x:[0]},{at:.1,x:[.9]},{at:5,x:[1]}];
 let last=0;
 for(let i=0;i<=500;i++){
  const [v]=sample(keys,i/100,'x',[0]);
  assert.ok(v>=last&&v<=1);last=v;
 }
 assert.equal(last,1);
});
test('per-shot diagnostics separate held images and deliberate fades at a cut',()=>{
 const n=64*36,raw=Buffer.alloc(n*48,0);
 for(let i=0;i<24;i++)raw[i*n]=120;
 const [a,b]=assessFrames(raw,[1,2],24);
 assert.equal(a.flatFrames,0);assert.equal(a.lowMotionSeconds,.958);
 assert.equal(b.flatFrames,24);assert.equal(b.first,24);assert.equal(b.last,47);
 assert.equal(b.meanChange,0);
});
test('synthesis is deterministic, independent of output fps, sample-aligned and stereo',t=>{
 const ws=lab(t),p=sampleFilm(),file=join(ws.state,'mix.wav');
 p.sounds=[{at:.5,length:.5,hz:440,type:'bell',gain:.6,pan:-1}];
 soundtrack(p,file);
 const a=readFileSync(file);
 assert.equal(a.length,44+48000*4*6);
 assert.ok(!a.subarray(44,44+24000*4).some(Boolean));
 assert.ok(a.subarray(44).some(Boolean));
 for(let i=46;i<a.length;i+=4)assert.equal(a.readInt16LE(i),0);
 p.fps=60;soundtrack(p,file);assert.deepEqual(a,readFileSync(file));
});

import {compareBrief} from '../src/conform.js';
test('compare the intended cuts and lenses with authored camera data before rendering',t=>{
 const ws=lab(t),scene=sampleFilm();
 scene.shots=[{...scene.shots[0],end:3,camera:[scene.shots[0].camera[0]]},{...scene.shots[2],camera:[{at:3,position:[0,0,3]}]}];
 scene.resolution='1080p';
 const b={mode:'ai',world:'none',language:'en',prompt:'6 seconds, 24 fps, 16:9 1080p.\nShot 1 | 0–3s 40 mm lens. Look up.\nShot 2 | 3–6s 32 mm lens. Pull away.'};
 const correct=compareBrief(ws,scene,b);
 assert.equal(correct.settingsMatch,true);assert.equal(correct.review[1].first,72);
 scene.shots[1].lens=65;
 assert.deepEqual(compareBrief(ws,scene,b).issues,[{shot:2,field:'lens',expected:32,actual:65}]);
});
