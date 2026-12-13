// Local, data-only 3D productions. No user code, scripts or network references.
import {createHash,randomUUID} from 'node:crypto';
import {existsSync,lstatSync,mkdtempSync,renameSync,rmSync,statfsSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {slug,saveJson,read} from './projects.js';
import {tools,run,root} from './runtime.js';
import {acquire} from './render.js';
import {inspect} from './quality.js';
import {soundtrack} from './soundtrack.js';
import {reviewShots} from './shot-review.js';

const vec=z.tuple([0,1,2].map(()=>z.number().min(-50000).max(50000)));
const color=z.string().regex(/^#[a-fA-F0-9]{6}$/),unit=z.number().min(0).max(1);
const time=z.number().min(0).max(120);
const pose=z.strictObject({at:time,position:vec,rotation:vec.optional(),glow:z.number().min(0).max(25).optional()});
const asset=z.strictObject({archive:z.string().regex(/^[a-f0-9]{64}$/),path:z.string().min(5).max(300).regex(/\.glb$/i)});
const part=z.strictObject({
 id:slug,parent:slug.optional(),joint:z.enum(['hinge','slide']).optional(),shape:z.enum(['group','box','ball','ring','tube','cone','gem','glb']),
 model:asset.optional(),size:vec.optional(),color:color.optional(),roughness:unit.optional(),metal:unit.optional(),
 keys:z.array(pose).min(1).max(240)
});
const shot=z.strictObject({
 end:time,subject:slug,watch:z.array(slug).max(8).optional(),goal:z.string().max(240),lens:z.number().min(10).max(200),fStop:z.number().min(1).max(32).optional(),
 camera:z.array(z.strictObject({at:time,position:vec,target:vec.optional(),roll:z.number().min(-360).max(360).optional()})).min(1).max(60)
});
const burst=z.strictObject({at:time,position:vec,velocity:vec,gravity:vec,spread:z.number().min(.01).max(500),
 color,drag:z.number().min(0).max(15),life:z.number().min(.05).max(30),count:z.int().min(1).max(1500)});
const sound=z.strictObject({at:time,length:z.number().min(.02).max(15),type:z.enum(['bell','wind','impact','pulse','engine','strings']),
 hz:z.number().min(20).max(4000),toHz:z.number().min(20).max(4000).optional(),gain:unit,pan:z.number().min(-1).max(1).optional()});
export const cinemaSchema=z.strictObject({
 id:slug,title:z.string().trim().min(1).max(120),fps:z.union([24,25,30,60].map(n=>z.literal(n))),
 aspect:z.enum(['16:9','9:16']),resolution:z.enum(['360p','720p','1080p','2160p']),
 worldLock:z.string().regex(/^[a-f0-9]{64}$/).optional(),
 environment:z.strictObject({sky:color,horizon:color,sun:color,sunPosition:vec,fog:z.number().min(0).max(.5),seed:z.int().min(1).max(999999)}),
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
  ids.add(obj.id);ordered(obj.keys,0,duration);
 }
 if(!p.parts.some(o=>o.shape!=='group'))throw Error('Add visible geometry.');
 let start=0;
 for(const s of p.shots){
  if(!ids.has(s.subject)||s.watch?.some(id=>!ids.has(id))||s.end<=start||Math.abs(s.end*p.fps-Math.round(s.end*p.fps))>1e-6)
   throw Error('Check shot subject, order and frame boundaries.');
  ordered(s.camera,start,s.end);
  start=s.end;
 }
 for(const e of [...p.particles,...p.sounds])if(e.at>=duration)throw Error('An event starts after the final frame.');
 if(p.particles.reduce((n,e)=>n+e.count,0)>6000)throw Error('Limit the film to 6000 particles.');
 const world=hashOf({environment:p.environment,parts:p.parts.map(({keys,...model})=>model.parent?{...model,pivot:keys[0].position}:model)});
 if(p.worldLock&&p.worldLock!==world)throw Error('World mismatch. Keep the approved geometry, materials, hierarchy and lighting or explicitly start a new world.');
 const h=parseInt(p.resolution,10),w=h*16/9;
 if(JSON.stringify(p).length>1500000)throw Error('Keep the scene under 1.5 million characters.');
 if(!p.environment.sunPosition.some(n=>n))throw Error('Give the sun a nonzero direction.');
 return {film:p,world,duration,width:p.aspect==='16:9'?w:h,height:p.aspect==='16:9'?h:w,frames:Math.round(duration*p.fps)};
}

async function modelsFor(ws,p){
 const models={}; let bytes=0;
 if(p.parts.filter(part=>part.model).length>12)throw Error('Use at most 12 embedded models.');
 for(const {model,id} of p.parts)if(model){
  const {checkGlb}=await import('./glb.js');
  const {readArchiveModel}=await import('./production-archive.js');
  const buf=checkGlb(await readArchiveModel(ws,model.archive,model.path));
  if((bytes+=buf.length)>48*1024**2)throw Error('Limit total GLB data to 48 MB.');
  models[id]=buf.toString('base64');
 }
 return models;
}

export async function renderCinema(ws,input,progress=()=>{},onlyShot){
 const {film:p,world,width,height}=validateCinema(input);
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
  const models=await modelsFor(ws,p);
  dir=mkdtempSync(join(ws.state,'cinema-'));
  const date=new Date().toISOString(),id=date.replace(/[-:.]/g,'')+'-'+p.id+'-'+randomUUID().slice(0,6);
  const dest=join(ws.exports,id),movie=join(dir,'movie.mp4'),raw=join(dir,'raw.mp4'),wav=join(dir,'score.wav');
  const {render}=await import('../engines/three/index.js');
  const project={width,height,duration,fps:p.fps,audio:!onlyShot&&p.sounds.length>0,background:'#000000',ink:'#ffffff'};
  const framing=await render({...env,project,output:raw,onStage:progress,cinema:{film:p,models,startFrame:Math.round(start*p.fps)}});
  const args=['-v','error','-nostdin','-i',raw];
  if(project.audio){
   soundtrack(p,wav);
   args.push('-i',wav,'-map','0:v:0','-map','1:a:0','-af','loudnorm=I=-16:TP=-2:LRA=9','-ac','2','-ar','48000','-c:a','aac','-b:a','256k');
  }
  await run(env.ffmpeg,[...args,'-c:v','copy','-movflags','+faststart',movie],{timeout:600000});
  rmSync(raw);rmSync(wav,{force:true});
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
  qa.warnings.push(...qa.shots.flatMap(s=>s.warnings.map(w=>'Shot '+s.index+' · '+w)));
  const recipe={...p,worldLock:world},revision=hashOf(recipe);
  saveJson(join(dir,'scene.json'),recipe);
  const report={id,date,engine:'cinema',title:p.title,world,revision,onlyShot,passed:true,qa};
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
