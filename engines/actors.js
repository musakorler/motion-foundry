import {AnimationMixer,Euler,MathUtils,Quaternion} from 'three';
import {mouthName} from './visemes.js';

// Absolute frame lookup makes a repair shot and its full-film counterpart
// sample precisely the same performance, even when seeking backwards.
function sample(keys,frame){
 let lo=0,hi=keys.length;
 while(hi-lo>1){
  const mid=(lo+hi)>>1;
  if(keys[mid].frame<=frame)lo=mid;
  else hi=mid;
 }
 const a=keys[lo],b=keys[hi]??a;
 return [a,b,a===b?0:(frame-a.frame)/(b.frame-a.frame)];
}

export function actorDriver(model,actor,fps){
 const targets=new Map(),nodes=new Map();
 model.scene.traverse(object=>{
  const index=model.parser.associations.get(object)?.nodes;
  const name=model.parser.json.nodes[index]?.name;
  if(name)nodes.set(name,object);
  for(const [key,i] of Object.entries(object.morphTargetDictionary??{})){
   if(!targets.has(key))targets.set(key,[]);
   targets.get(key).push({array:object.morphTargetInfluences,index:i});
  }
 });
 const bind=name=>{
  const entries=targets.get(name);
  if(!entries)throw Error('GLB did not load facial target '+name);
  return value=>{for(const {array,index} of entries)array[index]=value};
 };
 const movements=[],rotations=[];
 const expressions=actor.expressions??[];
 for(const {target,keys} of expressions){
  const set=bind(target);
  movements.push(frame=>{
   const [a,b,u]=sample(keys,frame);
   set(MathUtils.lerp(a.weight,b.weight,u));
  });
 }
 if(actor.visemes){
  const mouth=new Map();
  for(const k of actor.visemes)if(k.viseme!=='sil'){
   const name=mouthName(actor,k.viseme);
   if(!mouth.has(name))mouth.set(name,bind(name));
  }
  movements.push(frame=>{
   const [a,b,u]=sample(actor.visemes,frame);
   const left=mouthName(actor,a.viseme),right=mouthName(actor,b.viseme);
   for(const [key,set] of mouth)set((key===left?a.weight*(1-u):0)+(key===right?b.weight*u:0));
  });
 }
 if(actor.blinks){
  const blink=actor.rig.blink.map(bind);
  movements.push(frame=>{
   const b=actor.blinks.find(b=>frame>=b.frame&&frame<=b.end);
   const v=!b?0:frame<b.peak?(frame-b.frame)/(b.peak-b.frame):(b.end-frame)/(b.end-b.peak);
   for(const set of blink)set(v);
  });
 }
 const q=new Quaternion(),e=new Euler();
 function rotate(node,keys){
  const object=nodes.get(node);
  if(!object)throw Error('GLB did not load actor node '+node);
  const base=object.quaternion.clone();
  const track=keys.map(k=>{
   const [x,y,z]=k.rotation??[k.pitch,k.yaw,0];
   return {frame:k.frame,value:new Quaternion().setFromEuler(e.set(x*MathUtils.DEG2RAD,y*MathUtils.DEG2RAD,z*MathUtils.DEG2RAD,'YXZ'))};
  });
  rotations.push({object,base,track});
 }
 for(const {node,keys} of actor.gestures??[])rotate(node,keys);
 if(actor.gaze)for(const eye of actor.rig.eyes)rotate(eye,actor.gaze);
 let action,mixer,duration;
 if(actor.clip){
  const clip=model.animations.find(c=>c.name===actor.clip.name);
  if(!clip||!Number.isFinite(clip.duration)||clip.duration<=0)throw Error('Select a nonempty actor clip.');
  duration=clip.duration;
  mixer=new AnimationMixer(model.scene);
  action=mixer.clipAction(clip).play();
  action.paused=true;
 }
 return frame=>{
  // Restore the previous unmodified mixer sample. Three.js can skip writing
  // constant keys. Restoring the bind pose here would lose a held clip pose.
  for(const {object,base} of rotations)object.quaternion.copy(base);
  if(action){
   const time=Math.max(0,frame-(actor.clip.startFrame??0))*(actor.clip.speed??1)/fps;
   action.time=actor.clip.loop?time%duration:Math.min(time,duration);
   mixer.update(0);
  }
  for(const {object,base,track} of rotations){
   const [a,b,u]=sample(track,frame);
   base.copy(object.quaternion);
   object.quaternion.multiply(q.slerpQuaternions(a.value,b.value,u));
  }
  for(const move of movements)move(frame);
 };
}
