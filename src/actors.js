// Actor tracks live on the film clock. Bindings refer to the original glTF
// names, before GLTFLoader sanitizes punctuation or disambiguates duplicates.
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {readArchiveModel} from './production-archive.js';
import {checkGlb} from './glb.js';
import {mouthShapes,mouthName} from '../engines/visemes.js';

const name=z.string().min(1).max(128).regex(/^[^\x00-\x1f\x7f]+$/)
 .refine(v=>!['constructor','prototype','__proto__'].includes(v)&&v.trim().length>0);
const frame=z.int().min(0).max(7199),weight=z.number().min(0).max(1),angle=z.number().min(-180).max(180);
const keys=fields=>z.array(z.strictObject({frame,...fields})).min(1).max(7200);
const binding=z.strictObject({
 visemes:z.strictObject(Object.fromEntries(mouthShapes.map(v=>[v,name.optional()]))).optional(),
 eyes:z.array(name).min(1).max(2).optional(),blink:z.array(name).min(1).max(4).optional()
});
export const actorSchema=z.strictObject({
 rig:binding.optional(),
 clip:z.strictObject({name,loop:z.boolean().optional(),speed:z.number().min(.05).max(4).optional(),startFrame:frame.optional()}).optional(),
 expressions:z.array(z.strictObject({target:name,keys:keys({weight})})).min(1).max(64).optional(),
 gestures:z.array(z.strictObject({node:name,keys:keys({rotation:z.tuple([angle,angle,angle])})})).min(1).max(128).optional(),
 gaze:keys({yaw:angle,pitch:angle}).optional(),
 blinks:z.array(z.strictObject({frame,peak:frame,end:frame})).min(1).max(240).optional(),
 visemes:keys({viseme:z.enum(['sil',...mouthShapes]),weight}).optional()
});

function ensure(condition,message){
 if(!condition)throw Error(message);
}

export function validateActor({shape,id,actor:a},frames){
 if(!a)return;
 ensure(shape==='glb','Only GLB models can be actors: '+id);
 ensure(!a.gaze||a.rig?.eyes,'Bind rig.eyes before animating gaze: '+id);
 ensure(!a.blinks||a.rig?.blink,'Bind rig.blink before animating blinks: '+id);
 ensure((a.clip?.startFrame??0)<frames,'Clip starts beyond the last frame: '+id);
 const targets=[...(a.rig?.blink??[]),...(a.expressions??[]).map(t=>t.target)];
 const nodes=[...(a.rig?.eyes??[]),...(a.gestures??[]).map(t=>t.node)];
 const mouth=new Set(Object.values(a.rig?.visemes??{}));
 for(const key of a.visemes??[]){
  if(key.viseme==='sil')ensure(key.weight===0,'Silence must have zero weight: '+id);
  else mouth.add(mouthName(a,key.viseme));
 }
 ensure(!targets.some(t=>mouth.has(t))&&new Set(targets).size===targets.length&&new Set(nodes).size===nodes.length,
  'Use a single control track per target or node: '+id);
 const tracks=[...(a.expressions??[]),...(a.gestures??[])].map(t=>t.keys);
 for(const track of [...tracks,a.gaze,a.visemes].filter(Boolean)){
  ensure(track[0].frame===0&&track.every((k,i)=>k.frame<frames&&(!i||k.frame>track[i-1].frame)),
   'Actor keys must start at frame 0, increase and stay inside the film: '+id);
 }
 ensure((a.blinks??[]).every((b,i)=>b.frame<b.peak&&b.peak<b.end&&b.end<frames&&(!i||b.frame>=a.blinks[i-1].end)),
  'Blink events must be ordered, non-overlapping and inside the film: '+id);
}

// Only inspect active scene data. Multiple primitives can deliberately share
// a face channel (lips and teeth), but a joint or clip must be unambiguous.
function inventory(b){
 const m=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
 const nodes=[],joints=new Set(),morphTargets=new Set(),meshes=new Set();
 const jointIds=new Set((m.skins??[]).flatMap(s=>s.joints));
 function visit(i){
  const n=m.nodes[i];
  if(n.name){
   const label=name.parse(n.name);
   nodes.push(label);
   if(jointIds.has(i))joints.add(label);
  }
  if(n.mesh!==undefined&&!meshes.has(n.mesh)){
   meshes.add(n.mesh);
   const mesh=m.meshes[n.mesh],names=mesh.extras?.targetNames;
   if(names!==undefined){
    ensure(Array.isArray(names)&&new Set(names).size===names.length&&mesh.primitives.every(p=>(p.targets?.length??0)===names.length),
     'Each morph target needs one unique name in mesh.extras.targetNames.');
    for(const t of names)morphTargets.add(name.parse(t));
   }
  }
  for(const child of n.children??[])visit(child);
 }
 for(const root of m.scenes[m.scene??0].nodes)visit(root);
 const clips=(m.animations??[]).map((c,i)=>name.parse(c.name||'animation_'+i));
 function split(list){
  const seen=new Set(),ambiguous=new Set();
  for(const label of list){
   if(seen.has(label))ambiguous.add(label);
   seen.add(label);
  }
  return [[...seen].filter(n=>!ambiguous.has(n)),[...ambiguous]];
 }
 const [uniqueNodes,ambiguousNodes]=split(nodes),[uniqueClips,ambiguousClips]=split(clips);
 return {nodes:uniqueNodes,joints:[...joints],morphTargets:[...morphTargets],clips:uniqueClips,ambiguousNodes,ambiguousClips};
}

export async function inspectRig(ws,archive,path){
 const b=checkGlb(readArchiveModel(ws,archive,path));
 return {archive,path,sha256:createHash('sha256').update(b).digest('hex'),...inventory(b)};
}

export function checkBindings({id,actor:a},b){
 const rig=inventory(b),targets=new Set(rig.morphTargets),nodes=new Set(rig.nodes);
 if(a.clip)ensure(rig.clips.includes(a.clip.name),'Missing or ambiguous animation clip for '+id+': '+a.clip.name);
 const mouth=new Set(Object.values(a.rig?.visemes??{}));
 for(const k of a.visemes??[])if(k.viseme!=='sil')mouth.add(mouthName(a,k.viseme));
 for(const t of [...mouth,...(a.rig?.blink??[]),...(a.expressions??[]).map(t=>t.target)])
  ensure(targets.has(t),'Missing named morph target for '+id+': '+t);
 for(const n of [...(a.rig?.eyes??[]),...(a.gestures??[]).map(t=>t.node)])
  ensure(nodes.has(n),'Missing or ambiguous node for '+id+': '+n);
}
