// Local, data-only 3D productions. No user code, scripts or network references.
import {createHash,randomUUID} from 'node:crypto';
import {copyFileSync,existsSync,lstatSync,mkdtempSync,renameSync,rmSync,statfsSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {slug,saveJson,read} from './projects.js';
import {tools,run,root} from './runtime.js';
import {acquire} from './render.js';
import {assertClaims} from './claim-guard.js';
import {inspect,checksum} from './quality.js';
import {exportId} from './assembly.js';
import {actorSchema,validateActor,checkBindings} from './actors.js';
export {inspectRig} from './actors.js';
import {soundtrack} from './soundtrack.js';
import {reviewVision} from './vision.js';
import {reviewShots} from './shot-review.js';

const vec=z.tuple([0,1,2].map(()=>z.number().min(-50000).max(50000)));
const color=z.string().regex(/^#[a-fA-F0-9]{6}$/),unit=z.number().min(0).max(1);
const time=z.number().min(0).max(120);
const pose=z.strictObject({at:time,position:vec,rotation:vec.optional(),glow:z.number().min(0).max(25).optional()});
const asset=z.strictObject({archive:z.string().regex(/^[a-f0-9]{64}$/),path:z.string().min(5).max(300).regex(/\.glb$/i)});
const body=z.strictObject({
 velocity:vec,ground:z.number().min(-50000).max(50000),gravity:z.number().min(.01).max(100).default(9.81),restitution:unit
});
const relief=z.strictObject({
 repeats:z.tuple([z.int().min(1).max(32),z.int().min(1).max(32)]),
 normal:z.number().min(0).max(2),depth:z.number().min(0).max(.25)
});
const instances=z.array(z.strictObject({position:vec,rotation:vec.optional(),scale:z.number().min(.01).max(100).optional()})).min(1).max(512);
const part=z.strictObject({
 body:body.optional(),relief:relief.optional(),instances:instances.optional(),
 id:slug,parent:slug.optional(),joint:z.enum(['hinge','slide']).optional(),shape:z.enum(['group','box','ball','ring','tube','cone','gem','glb']),
 model:asset.optional(),actor:actorSchema.optional(),size:vec.optional(),color:color.optional(),roughness:unit.optional(),metal:unit.optional(),
 keys:z.array(pose).min(1).max(240)
});
const shot=z.strictObject({
 end:time,subject:slug,watch:z.array(slug).max(8).optional(),goal:z.string().max(240),lens:z.number().min(10).max(200),fStop:z.number().min(1).max(32).optional(),
 focusSubject:slug.optional(),
 camera:z.array(z.strictObject({at:time,focusDistance:z.number().min(.02).max(50000).optional(),position:vec,target:vec.optional(),roll:z.number().min(-360).max(360).optional()})).min(1).max(60)
});
const burst=z.strictObject({at:time,position:vec,velocity:vec,gravity:vec,spread:z.number().min(.01).max(500),
 color,drag:z.number().min(0).max(15),life:z.number().min(.05).max(30),count:z.int().min(1).max(1500)});
const sound=z.strictObject({at:time,length:z.number().min(.02).max(15),type:z.enum(['bell','wind','impact','pulse','engine','strings']),
 hz:z.number().min(20).max(4000),toHz:z.number().min(20).max(4000).optional(),gain:unit,pan:z.number().min(-1).max(1).optional()});
export const cinemaSchema=z.strictObject({
 id:slug,title:z.string().trim().min(1).max(120),fps:z.union([24,25,30,60].map(n=>z.literal(n))),
 aspect:z.enum(['16:9','9:16']),resolution:z.enum(['360p','720p','1080p','2160p']),
 dialogue:exportId.optional(),worldLock:z.string().regex(/^[a-f0-9]{64}$/).optional(),
 environment:z.strictObject({
  exposure:z.number().min(-3).max(3).optional(),saturation:z.number().min(0).max(2).optional(),
  bloom:z.number().min(0).max(3).optional(),shadowSize:z.union([512,1024,2048,4096].map(n=>z.literal(n))).optional(),
  sky:color,horizon:color,sun:color,sunPosition:vec,fog:z.number().min(0).max(.5),seed:z.int().min(1).max(999999)}),
 parts:z.array(part).min(1).max(240),shots:z.array(shot).min(1).max(40),
 particles:z.array(burst).max(32),sounds:z.array(sound).max(180)
});
export const hashOf=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const sampleFilm=()=>read(join(root,'examples','cinematic.json'));

function ordered(keys,begin,end){
 if(keys[0].at!==begin||keys.some((k,i)=>k.at>end||i>0&&k.at<=keys[i-1].at))
  throw Error('Keys must start at '+begin+'s, increase and stay within '+end+'s.');
}

export function validateCinema(input){
 const p=cinemaSchema.parse(input),duration=p.shots.at(-1).end;
 if(duration<1||Math.abs(duration*p.fps-Math.round(duration*p.fps))>1e-6)throw Error('End the film on a frame boundary after at least 1 s.');
 const ids=new Set();
 for(const obj of p.parts){
  if(ids.has(obj.id)||obj.parent&&!ids.has(obj.parent))throw Error('Use unique IDs and declare parents first: '+obj.id);
  if((obj.shape==='glb')!==!!obj.model||obj.size?.some(n=>n<=0))throw Error('Check model and positive dimensions: '+obj.id);
  if(obj.joint&&!obj.parent)throw Error('A joint needs a parent: '+obj.id);
  if(obj.parent&&obj.joint!=='slide'&&obj.keys.some(k=>k.position.some((v,i)=>v!==obj.keys[0].position[i])))
   throw Error('Hinge pivot drift: '+obj.id+'. For translating joints use slide.');
  if((obj.instances||obj.relief)&&['glb','group'].includes(obj.shape))throw Error('Surface controls require a primitive.');
  if(obj.relief?.depth&&(!['ball','tube','ring'].includes(obj.shape)||obj.shape==='ring'&&obj.relief.depth>.06))
   throw Error('Depth requires a ball, tube or ring (ring depth up to 0.06).');
  if(obj.instances&&p.shots.some(s=>s.subject===obj.id||s.focusSubject===obj.id||s.watch?.includes(obj.id)))
   throw Error('Use an individual part or a group pivot as a camera target, not an instance field.');
  if(obj.instances&&p.parts.some(c=>c.parent===obj.id))throw Error('An instance field cannot be a parent.');
  if(obj.body){
   const size=obj.size??[1,1,1];
   if(obj.shape!=='ball'||obj.parent||obj.instances||obj.relief?.depth||size.some(n=>n!==size[0])||
      obj.keys[0].position[1]<obj.body.ground+size[0]/2||
      obj.keys.some(k=>k.position.some((x,i)=>x!==obj.keys[0].position[i])))
    throw Error('Use one round, unparented ball above its floor. Physics controls position.');
  }
  validateActor(obj,Math.round(duration*p.fps));
  ids.add(obj.id);ordered(obj.keys,0,duration);
 }
 if(p.parts.reduce((n,o)=>n+(o.instances?.length??0),0)>2048)throw Error('Limit the scene to 2048 instances.');
 if(!p.parts.some(o=>o.shape!=='group'))throw Error('Add visible geometry.');
 let start=0;
 for(const s of p.shots){
  if(!ids.has(s.subject)||s.watch?.some(id=>!ids.has(id))||s.end<=start||Math.abs(s.end*p.fps-Math.round(s.end*p.fps))>1e-6)
   throw Error('Check shot subject, order and frame boundaries.');
  const focus=s.camera.filter(k=>k.focusDistance!==undefined).length;
  if(s.focusSubject&&!ids.has(s.focusSubject)||focus&&(s.focusSubject||focus!==s.camera.length))
   throw Error('Choose a known focus subject or a focus distance on every camera key.');
  ordered(s.camera,start,s.end);
  start=s.end;
 }
 for(const e of [...p.particles,...p.sounds])if(e.at>=duration)throw Error('An event starts after the final frame.');
 if(p.particles.reduce((n,e)=>n+e.count,0)>6000)throw Error('Limit the film to 6000 particles.');
 const world=hashOf({environment:p.environment,parts:p.parts.map(({keys,actor,body,...model})=>{
  if(body)model.body={ground:body.ground,gravity:body.gravity,restitution:body.restitution};
  // Lock the archive, scale, node bindings and facial map, not the performance.
  if(actor)model.actor={rig:actor.rig};
  return model.parent?{...model,pivot:keys[0].position}:model;
 })});
 if(p.worldLock&&p.worldLock!==world)throw Error('World mismatch. Keep the approved geometry, materials, hierarchy and lighting or explicitly start a new world.');
 const h=parseInt(p.resolution,10),w=h*16/9;
 if(JSON.stringify(p).length>1500000)throw Error('Keep the scene under 1.5 million characters.');
 if(Buffer.byteLength(JSON.stringify(p,null,2))>=4*1024**2-128)throw Error('Simplify the timeline to keep the editable source below 4 MiB.');
 if(!p.environment.sunPosition.some(n=>n))throw Error('Give the sun a nonzero direction.');
 return {film:p,world,duration,width:p.aspect==='16:9'?w:h,height:p.aspect==='16:9'?h:w,frames:Math.round(duration*p.fps)};
}

export function applyDialogue(scene,cues){
 const {film,frames}=validateCinema(scene);
 if(cues?.fps!==film.fps||cues.frames!==frames||!Array.isArray(cues.actors)||!cues.actors.length)
  throw Error('Dialogue and film need matching FPS, frame count and named actors.');
 for(const {id,keys} of cues.actors){
  const part=film.parts.find(part=>part.id===id);
  if(!part?.actor)throw Error('Dialogue requires a matching GLB actor: '+id);
  if(part.actor.visemes)throw Error('Use either dialogue or a manual viseme track for '+id);
  if(!Array.isArray(keys)||keys.at(-1)?.frame!==frames-1)throw Error('Dialogue keys must span the film: '+id);
  part.actor.visemes=keys;
 }
 return validateCinema(film).film;
}

async function modelsFor(ws,p){
 const models={}; let bytes=0;
 if(p.parts.filter(part=>part.model).length>12)throw Error('Use at most 12 embedded models.');
 for(const {model,id,actor} of p.parts)if(model){
  const {checkGlb}=await import('./glb.js');
  const {readArchiveModel}=await import('./production-archive.js');
  const buf=checkGlb(await readArchiveModel(ws,model.archive,model.path));
  if((bytes+=buf.length)>48*1024**2)throw Error('Limit total GLB data to 48 MB.');
  if(actor)checkBindings({id,actor},buf);
  models[id]=buf.toString('base64');
 }
 return models;
}

async function prepare(ws,p){
 const dialogue=p.dialogue?await (await import('./dialogue.js')).openDialogue(ws,p.dialogue):null;
 const film=dialogue?applyDialogue(p,dialogue.cues):p;
 const models=await modelsFor(ws,film);
 const actors=film.parts.filter(part=>part.actor).map(({id,actor:a})=>({
  id,clip:a.clip?.name??null,visemeKeys:a.visemes?.length??0,expressions:a.expressions?.length??0,
  gestures:a.gestures?.length??0,blinks:a.blinks?.length??0,gazeKeys:a.gaze?.length??0
 }));
 return {film,models,dialogue,actors};
}

export async function preflightCinema(ws,input){
 const {film,...settings}=validateCinema(input);
 const {actors}=await prepare(ws,film);
 return {...settings,actors,dialogue:film.dialogue??null};
}

export async function renderCinema(ws,input,progress=()=>{},onlyShot){
 const {film:p,world,width,height}=validateCinema(input);
 assertClaims({title:p.title,shots:p.shots.map(({goal})=>({goal}))});
 if(onlyShot!==undefined&&(!Number.isInteger(onlyShot)||onlyShot<1||onlyShot>p.shots.length))throw Error('Use a valid shot number starting at 1.');
 const start=onlyShot?(p.shots[onlyShot-2]?.end??0):0;
 const end=onlyShot?p.shots[onlyShot-1].end:p.shots.at(-1).end;
 const frames=Math.round((end-start)*p.fps),duration=frames/p.fps;
 if(frames<3)throw Error('A standalone shot needs at least three frames.');
 const env=tools();
 if(!env.engines.three)throw Error('Run setup and doctor first. Chrome, FFmpeg and FFprobe are required.');
 const disk=statfsSync(ws.exports);
 if(disk.bavail*disk.bsize<250e6+width*height*frames*.12)throw Error('Not enough disk space. Try a 360p review copy.');
 const unlock=acquire(ws);
 let dir;
 try{
  const {film,models,dialogue,actors}=await prepare(ws,p);
  dir=mkdtempSync(join(ws.state,'cinema-'));
  const date=new Date().toISOString(),id=date.replace(/[-:.]/g,'')+'-'+p.id+'-'+randomUUID().slice(0,6);
  const dest=join(ws.exports,id),movie=join(dir,'movie.mp4'),raw=join(dir,'raw.mp4'),wav=join(dir,'score.wav');
  const {render}=await import('../engines/three/index.js');
  const voice=join(dir,'voice.wav');
  if(dialogue&&!onlyShot){
   copyFileSync(dialogue.wav,voice);
   if(await checksum(voice)!==dialogue.report.wavHash)throw Error('Dialogue changed during render setup.');
  }
  const project={width,height,duration,fps:p.fps,audio:!onlyShot&&(p.sounds.length>0||!!dialogue),background:'#000000',ink:'#ffffff'};
  const framing=await render({...env,project,output:raw,onStage:progress,cinema:{film,models,startFrame:Math.round(start*p.fps)}});
  const args=['-v','error','-nostdin','-i',raw];
  if(project.audio){
   const normalize='loudnorm=I=-16:TP=-2:LRA=9';
   if(dialogue)args.push('-i',voice);
   if(p.sounds.length){
    soundtrack(p,wav);
    args.push('-i',wav);
   }
   args.push('-map','0:v:0');
   if(dialogue&&p.sounds.length){
    args.push('-filter_complex','[2:a]volume=0.35[score];[1:a][score]amix=inputs=2:duration=first,'+normalize+'[mix]','-map','[mix]');
   }else args.push('-map','1:a:0','-af',normalize);
   args.push('-ac','2','-ar','48000','-c:a','aac','-b:a','256k');
  }
  await run(env.ffmpeg,[...args,'-c:v','copy','-movflags','+faststart',movie],{timeout:600000});
  rmSync(raw);rmSync(wav,{force:true});rmSync(voice,{force:true});
  progress('Verifying cut and sound');
  const qa=await inspect(movie,project,env);delete qa.contrast;
  qa.shots=await reviewShots(movie,onlyShot?[duration]:p.shots.map(s=>s.end),env,dir);
  for(const [i,shot] of qa.shots.entries()){
   const check=framing[i];
   if(check?.frames!==shot.frames)throw Error('Shot and camera clocks disagree.');
   shot.index=check.index;
   shot.anchors=check.anchors;
   for(const anchor of shot.anchors)if(anchor.outside)
    shot.warnings.push(anchor.id+' origin outside frame for '+anchor.outside+' frames, first at source frame '+anchor.firstOutsideFrame+'. Inspect the actual image.');
  }
  qa.review='Technical checks and projected 3D origins only. Check visibility, contact, acting, cuts and sound manually.';
  if(actors.length){
   qa.actors=actors;
   progress('Reviewing actor frames locally');
   const review=await reviewVision(movie,{ends:onlyShot?[duration]:p.shots.map(s=>s.end),expect:['faces','poses']})
    .catch(()=>({status:'unavailable',reason:'Could not sample this export.',humanReviewRequired:true}));
   saveJson(join(dir,'vision.json'),review);
   qa.vision={status:review.status,reason:review.reason,coverage:review.coverage,
    flaggedFrames:review.flaggedFrames,humanReviewRequired:true};
   if(review.status==='unavailable')qa.warnings.push('Automated actor review unavailable. Inspect the frames manually.');
   else if(review.flaggedFrames.length)qa.warnings.push('Review actor detections in vision.json. Stylized characters may not be recognized.');
  }
  if(dialogue){
   qa.dialogue={id:p.dialogue,wavHash:dialogue.report.wavHash,cuesHash:dialogue.report.cuesHash,mixed:!onlyShot};
   qa.warnings.push('Visemes drive authored rig channels. Review speech timing, mouth shapes and performance by eye and ear.');
  }
  qa.warnings.push(...qa.shots.flatMap(s=>s.warnings.map(w=>'Shot '+s.index+' · '+w)));
  const recipe={...p,worldLock:world},revision=hashOf(recipe);
  saveJson(join(dir,'scene.json'),recipe);
  const report={id,date,engine:'cinema',synthetic:true,title:p.title,world,revision,onlyShot,passed:true,qa};
  saveJson(join(dir,'report.json'),report);
  renameSync(dir,dest);
  return {...report,file:join(dest,'movie.mp4'),source:join(dest,'scene.json'),report:join(dest,'report.json')};
 }finally{try{if(dir&&existsSync(dir))rmSync(dir,{recursive:true,force:true})}finally{unlock()}}
}

export function openCinema(ws,id){
 if(!/^\d{8}T\d{9}Z-[a-z][a-z0-9-]+$/.test(id))throw Error('Use a cinema export ID.');
 const dir=join(ws.exports,id);
 if(!lstatSync(dir).isDirectory())throw Error('Invalid export folder.');
 for(const file of ['report.json','scene.json']){
  const s=lstatSync(join(dir,file));
  if(!s.isFile()||s.size>4*1024**2)throw Error('Invalid scene data.');
 }
 const r=read(join(dir,'report.json')),source=read(join(dir,'scene.json'));
 if(r.engine!=='cinema'||r.id!==id||r.revision!==hashOf(source)||!source.worldLock||validateCinema(source).world!==r.world)
  throw Error('Scene revision does not match its report.');
 return source;
}
