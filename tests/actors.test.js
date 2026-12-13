import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Quaternion} from 'three';
import {actorDriver} from '../engines/actors.js';
import {workspace} from '../src/projects.js';
import {applyDialogue,validateCinema,inspectRig,preflightCinema} from '../src/cinematic.js';
import {checkGlb} from '../src/glb.js';
import {actorFilm,archiveRig,rigBytes} from './actor-fixture.js';

const lab=t=>{
 const home=mkdtempSync(join(tmpdir(),'Motion rig validation '));
 t.after(()=>rmSync(home,{recursive:true,force:true}));
 return {home,ws:workspace(home)};
};
const keys=[{frame:0,viseme:'sil',weight:0},{frame:12,viseme:'aa',weight:.8},
 {frame:24,viseme:'O',weight:.7},{frame:47,viseme:'sil',weight:0}];
const cues={fps:24,frames:48,actors:[{id:'deniz',keys}]};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' != '+b);
const qx=angle=>new Quaternion().setFromAxisAngle(new Vector3(1,0,0),angle);
const qz=angle=>new Quaternion().setFromAxisAngle(new Vector3(0,0,1),angle);

test('real GLTFLoader animates skinned geometry, morphs, gaze, gestures and a named clip at seekable frames',async()=>{
 const b=checkGlb(rigBytes()),model=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
 const actor=applyDialogue(actorFilm(),cues).parts[0].actor;
 actor.gestures.push({node:'Head Pivot',keys:[{frame:0,rotation:[20,0,0]}]});
 const driver=actorDriver(model,actor,24),mesh=model.scene.getObjectByName('Face');
 assert.ok(mesh.isSkinnedMesh);
 const [head,eye,hand]=mesh.skeleton.bones;
 const vertex=i=>mesh.getVertexPosition(i,new Vector3());
 const influence=name=>mesh.morphTargetInfluences[mesh.morphTargetDictionary[name]];
 for(const frame of [0,12,10,18,47,12,0,10]){
  driver(frame);model.scene.updateMatrixWorld(true);
  const pose=qz(-Math.PI/2*frame/96).multiply(qx(Math.PI/9));
  close(head.quaternion.clone().normalize().angleTo(pose),0);
  close(eye.rotation.y,Math.min(frame/12,1)*Math.PI/6);
  close(hand.rotation.x,Math.min(frame/24,1)*Math.PI/4);
  close(vertex(1).distanceTo(new Vector3(.7+.4*Math.min(1,frame/24),-.5,0).applyQuaternion(pose)),0);
  if(frame===10)close(vertex(2).length(),0);
  if(frame===12){
   close(influence('viseme_aa'),.8);
   const dy=-(mesh.morphTargetDictionary.viseme_aa/24)*.8;
   close(vertex(0).distanceTo(new Vector3(-.7,-.5+dy,0).applyQuaternion(pose)),0);
  }
  if(frame===18){close(influence('viseme_aa'),.4);close(influence('viseme_O'),.35)}
  if(frame===47)close(influence('viseme_O'),0);
 }
});

test('clip timing holds the end pose or loops, with no accumulated joint drift',async()=>{
 for(const loop of [false,true]){
  const b=rigBytes(),model=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
  const driver=actorDriver(model,{clip:{name:'Lean',startFrame:4,loop}},24);
  const head=model.scene.getObjectByName('Face').skeleton.bones[0];
  for(const f of [3,16,28,40,40,16]){
   driver(f);
   const t=Math.max(f-4,0)/24;
   close(head.quaternion.clone().normalize().angleTo(qz((loop?t%1:Math.min(t,1))*Math.PI/2)),0);
  }
 }
});

test('world pins facial map and archive across performances and validates frame and channel conflicts',()=>{
 const scene=actorFilm();
 scene.worldLock=validateCinema(scene).world;
 const changed=applyDialogue(scene,cues);
 assert.equal(scene.parts[0].actor.visemes,undefined);
 assert.deepEqual(changed.parts[0].actor.visemes,keys);
 assert.throws(()=>applyDialogue(changed,cues),/either dialogue/);
 assert.throws(()=>applyDialogue(scene,{...cues,fps:30}),/matching FPS/);
 assert.throws(()=>applyDialogue(scene,{...cues,actors:[{id:'ghost',keys}]}),/matching GLB/);
 changed.parts[0].actor.clip={name:'Lean'};
 assert.equal(validateCinema(changed).world,scene.worldLock);
 changed.parts[0].actor.rig.visemes={aa:'Other'};
 assert.throws(()=>validateCinema(changed),/World mismatch/);
 scene.parts[0].model.archive='1'.repeat(64);
 assert.throws(()=>validateCinema(scene),/World mismatch/);
 for(const edit of [
  a=>a.gaze[1].frame=48,a=>a.expressions[0].keys[0].frame=1,
  a=>a.gestures[0].node='Eye.L',a=>a.blinks[0].peak=15,
  a=>a.rig.eyes=undefined,a=>a.rig.visemes={aa:'Smile'},
  a=>a.visemes=[{frame:0,viseme:'sil',weight:.8}],
  a=>a.visemes=[{frame:0,viseme:'Smile',weight:.5}]
 ]){
  const p=actorFilm();edit(p.parts[0].actor);
  assert.throws(()=>validateCinema(p));
 }
});

test('archive preflight validates actual rig names, morph bindings, clips and bytes',async t=>{
 const {home,ws}=lab(t),scene=await archiveRig(ws,home);
 const {archive,path}=scene.parts[0].model;
 const rig=await inspectRig(ws,archive,path);
 assert.ok(rig.joints.includes('Eye.L'));
 assert.ok(rig.morphTargets.includes('viseme_CH'));
 assert.deepEqual(rig.clips,['Lean','Return']);
 await assert.rejects(inspectRig(ws,archive,'../rig.glb'));
 const {actors,frames}=await preflightCinema(ws,applyDialogue(scene,cues));
 assert.equal(frames,48);assert.equal(actors[0].visemeKeys,4);
 for(const edit of [a=>a.clip.name='Missing',a=>a.rig.blink=['Missing'],a=>a.gestures[0].node='Missing']){
  const p=structuredClone(scene);edit(p.parts[0].actor);
  await assert.rejects(preflightCinema(ws,p),/Missing/);
 }
 writeFileSync(join(ws.projectDir,'productions',archive,'asset-0'),rigBytes(m=>{m.nodes[0].name='R00t'}));
 await assert.rejects(preflightCinema(ws,scene),/integrity/);
});

test('a duplicate joint name cannot be selected and GLB references remain embedded',async t=>{
 const {home,ws}=lab(t),scene=await archiveRig(ws,home,rigBytes(m=>{m.nodes[0].name='Eye.L'}));
 await assert.rejects(preflightCinema(ws,scene),/ambiguous node/);
 assert.throws(()=>checkGlb(rigBytes(m=>m.buffers[0].uri='file:///tmp/mesh.bin')),/GLB/);
});
