import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {cameraAt} from '../engines/scene.js';
import {office,tower} from '../engines/visual/architecture.js';
import {planBrief,briefSchema} from '../src/director.js';
import {root,tools} from '../src/runtime.js';
import {read,schema,validate} from '../src/projects.js';

const brief=read(join(root,'examples/camera.json'));
const move={from:{zoom:100},to:{zoom:150,x:12,y:-6,orbit:30},easing:'smooth'};
const scene={start:40/24,end:81/24,cameraMove:move};
test('camera endpoints use actual visible frames, with deterministic easing after a reverse seek',()=>{
 assert.equal(cameraAt({start:0,end:1},0,24),null);
 const first={zoom:1,x:0,y:0,orbit:0};
 assert.deepEqual(cameraAt(scene,40,24),first);
 assert.deepEqual(cameraAt(scene,80,24),{zoom:1.5,x:.12,y:-.06,orbit:Math.PI/6});
 for(const [easing,u] of [['linear',.25],['smooth',.15625],['ease-in',.0625],['ease-out',.4375]]){
  const pose=cameraAt({...scene,cameraMove:{...move,easing}},50,24);
  assert.equal(pose.zoom,1+.5*u);
 }
 assert.deepEqual(cameraAt(scene,40,24),first);
});

test('3D orbit changes the viewing direction, fixed poses suppress automatic travel on both models',()=>{
 for(const make of [office,tower]){
  const {camera,seek}=make();
  function sample(progress,view){
   seek({progress,view,sun:.5,entry:progress,strength:.65,t:progress,seed:1});
   return [camera.position.toArray(),camera.quaternion.toArray(),camera.zoom];
  }
  const view=cameraAt(scene,40,24),initial=sample(0,view);
  const end=sample(1,cameraAt(scene,80,24));
  assert.notDeepEqual(initial[1],end[1]);
  assert.equal(end[2],1.5);
  assert.deepEqual(sample(1,view),initial);
  assert.notDeepEqual(sample(0),sample(1));
  assert.deepEqual(sample(0,view),initial);
 }
});

test('the example and schema document bounded camera movement with no executable expressions',()=>{
 assert.deepEqual(schema(),read(join(root,'examples/project.schema.json')));
 const parsed=briefSchema.parse(brief);
 const point=parsed.promo.points[0];
 for(const bad of [{from:{}},{to:{zoom:0}},{to:{zoom:176}},{to:{zoom:100,x:26}},
  {from:{zoom:90,y:-26}},{from:{zoom:100,orbit:31}},{easing:'()=>1'},{url:'file:///camera'}]){
  const edit={...point,cameraMove:{...move,...bad}};
  assert.equal(briefSchema.safeParse({...brief,promo:{points:[edit]}}).success,false);
 }
});

test('camera moves survive planning and project checks without changing other shots or score seed',
 {skip:!tools().engines.hyperframes},()=>{
 const original=structuredClone(brief);
 for(const point of original.promo.points)delete point.cameraMove;
 const legacy=planBrief({},original).project;
 const project=validate(planBrief({},brief).project);
 assert.equal(legacy.seed,project.seed);
 assert.notEqual(legacy.id,project.id);
 assert.deepEqual(project.promo.scenes.map(s=>s.cameraMove),brief.promo.points.map(p=>p.cameraMove));
 const [flat]=project.promo.scenes;
 flat.cameraMove=move;
 assert.throws(()=>validate(project),/Orbit/);
 flat.kind='close';
 assert.throws(()=>validate(project),/Camera moves/);
});

test('lighting is local to one 3D shot and keeps the existing motion seed',
 {skip:!tools().engines.hyperframes},()=>{
 const input=structuredClone(brief);
 const legacy=planBrief({},input).project;
 const effect={shadowMap:false,hdri:true,bloom:true};
 input.promo.points[1].environment=effect;
 const next=validate(planBrief({},input).project);
 assert.equal(next.seed,legacy.seed);
 assert.notEqual(next.id,legacy.id);
 assert.deepEqual(next.promo.scenes[0],legacy.promo.scenes[0]);
 assert.deepEqual(next.promo.scenes[1].environment,effect);
 for(const bad of [{url:'file:///sun.hdr'},{hdri:'true'},{grading:1}]){
  next.promo.scenes[1].environment=bad;
  assert.throws(()=>validate(next));
 }
 input.promo.points[0].environment=effect;
 assert.equal(planBrief({},input).status,'blocked');
});
