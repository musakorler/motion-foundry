import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {root} from '../src/runtime.js';
import {read} from '../src/projects.js';
import {validateCinema} from '../src/cinematic.js';
import {spherePosition} from '../engines/kinematics.js';
import {SphereGeometry,CylinderGeometry} from 'three';
import {reliefMaps,displaceSurface} from '../engines/cinema-surface.js';
const example=()=>read(join(root,'examples','afterfall.json'));

test('sphere lands, rebounds, settles and survives out-of-order frame sampling',()=>{
 const pos=(t,restitution=.5)=>spherePosition([0,5.5,0],.5,{ground:0,gravity:10,velocity:[1,0,0],restitution},t);
 assert.deepEqual(pos(1),[1,.5,0]);
 assert.deepEqual(pos(1.5),[1.5,1.75,0]);
 assert.deepEqual(pos(2,1),[2,5.5,0]);
 assert.deepEqual(pos(5),[5,.5,0]);
 assert.deepEqual(pos(.5),[.5,4.25,0]);
 assert.deepEqual(pos(1.5,0),[1.5,.5,0]);
 for(const r of [0,.1,.9,.99999999,1])for(let i=0;i<300;i++){
  const y=pos(i*.071,r)[1];assert.ok(y>=.5&&y<=5.500001);
 }
});

test('the reusable camera, surface and dynamics options honor scene and world boundaries',()=>{
 const scene=example(),out=validateCinema(scene);
 assert.equal(out.frames,96);
 const model=scene.parts[0];
 scene.worldLock=out.world;
 model.body.velocity=[2,1,0];
 assert.equal(validateCinema(scene).world,out.world);
 model.body.ground=-1;
 assert.throws(()=>validateCinema(scene),/World mismatch/);
 for(const change of [
  p=>p.shots[0].subject='plinths',p=>p.shots[0].watch=['vault'],p=>p.shots[0].focusSubject='plinths',
  p=>p.parts.find(o=>o.id==='slate').relief.depth=.02,
  p=>p.parts[0].size[0]=3,p=>p.parts[0].body.ground=3,p=>p.shots[1].focusSubject='missing',
  p=>p.shots[1].camera[0].focusDistance=3,p=>p.parts[0].instances=[{position:[0,0,0]}],
  p=>p.parts[0].relief={normal:1,depth:.1,repeats:[1,1]}
 ]){
  const draft=example();change(draft);assert.throws(()=>validateCinema(draft));
 }
 const maps=reliefMaps({normal:.7,depth:.02,repeats:[3,4]});
 for(const tex of [maps.normalMap,maps.displacementMap]){
  assert.equal(tex.image.data.length,128**2*4);
  assert.ok(new Set(tex.image.data).size>50);tex.dispose();
 }
});

test('relief moves the interior and leaves joined caps and poles intact',()=>{
 const {displacementMap}=reliefMaps({normal:0,depth:.1,repeats:[1,1]});
 for(const [shape,geo] of [['ball',new SphereGeometry(.5,48,32)],['tube',new CylinderGeometry(.5,.5,1,48,32)]]){
  const v=geo.attributes.position,before=v.clone();
  displaceSurface(geo,shape,displacementMap,.1);
  assert.notDeepEqual(v.array,before.array);
  for(let i=0;i<v.count;i++)if(Math.abs(before.getY(i))===.5){
   assert.deepEqual(v.array.slice(3*i,3*i+3),before.array.slice(3*i,3*i+3));
  }
  geo.dispose();
 }
 displacementMap.dispose();
});
