import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {mkdtempSync,renameSync,rmSync,lstatSync} from 'node:fs';
import {z} from 'zod';
import {layers} from '../engines/realism-layers.js';
import {render} from '../engines/three/index.js';
import {root,run,tools} from './runtime.js';
import {saveJson} from './projects.js';
import {checksum,inspect} from './quality.js';
import {acquire} from './render.js';

const dimension=z.int().min(320).max(3840).multipleOf(2);
const frameRate=z.union([24,25,30,60].map(n=>z.literal(n)));
const area=p=>p.width*p.height<=8294400;
export const realismSchema=z.strictObject({
 width:dimension.default(1280),height:dimension.default(720),duration:z.int().min(2).max(30).default(8),
 accelerate:z.boolean().optional(),fps:frameRate.default(24),mode:z.enum(['custom','build']).default('custom'),
 effects:z.strictObject(Object.fromEntries(layers.map(([key])=>[key,z.boolean().optional()]))).default({})
}).refine(area,'Maximum image area is 3840 × 2160.');
export const pavilionSchema=z.strictObject({
 width:dimension.default(1920),height:dimension.default(1080),fps:frameRate.default(24),
 duration:z.int().min(1).max(120).default(8),samples:z.int().min(1).max(512).default(32),
 seed:z.int().min(1).max(999999).default(42)
}).refine(area,'Maximum image area is 3840 × 2160.');

async function publish(ws,engine,settings,name,produce){
 const release=acquire(ws);
 let temp;
 try{
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-'+engine+'-'+randomUUID().slice(0,8);
  temp=mkdtempSync(join(ws.exports,'.'+engine+'-'));
  const file=join(temp,name);
  saveJson(join(temp,'settings.json'),settings);
  const qa=await produce(file,temp);
  const result={id,engine,qa,url:'/exports/'+id+'/'+name};
  saveJson(join(temp,'report.json'),{...result,passed:true,settings,synthetic:true});
  renameSync(temp,join(ws.exports,id));
  temp=null;
  return {...result,file:join(ws.exports,id,name),report:join(ws.exports,id,'report.json')};
 }finally{
  release();
  if(temp)rmSync(temp,{recursive:true,force:true});
 }
}

export async function renderRealism(ws,input,onStage=()=>{}){
 const settings=realismSchema.parse(input),rt=tools();
 if(!rt.engines.three)throw Error('Check Three.js, Chrome and local FFmpeg with npm run doctor.');
 return publish(ws,'realism',settings,'movie.mp4',async file=>{
  const project={...settings,audio:false,background:'#000000',ink:'#ffffff'};
  let backend;
  await render({project,output:file,ffmpeg:rt.ffmpeg,chrome:rt.chrome,onStage,realism:settings,
   preferGPU:settings.accelerate,onBackend:info=>{backend=info}});
  onStage('QA · MP4');
  const qa=await inspect(file,project,rt);
  qa.backend=backend;
  delete qa.contrast; // No template text over this image.
  return qa;
 });
}

export async function createPavilion(ws,input,onStage=()=>{}){
 const settings=pavilionSchema.parse(input),{blender}=tools();
 if(!blender)throw Error('Blender 4.5 LTS required. Check BLENDER_PATH.');
 return publish(ws,'pavilion',settings,'scene.blend',async(file,temp)=>{
  onStage('Blender · Cycles');
  await run(blender,['--background','--factory-startup','--disable-autoexec','--python-exit-code','1',
   '--python',join(root,'engines/blender/pavilion.py'),'--',join(temp,'settings.json'),temp],{timeout:240000,windowsHide:true});
  const stat=lstatSync(file);
  if(!stat.isFile()||stat.size<1024)throw Error('Missing Blender scene.');
  return {bytes:stat.size,hash:await checksum(file),frames:settings.fps*settings.duration,rendered:false};
 });
}
