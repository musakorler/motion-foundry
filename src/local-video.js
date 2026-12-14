// Fixed ComfyUI graph. Only numeric IPv4 loopback, no proxy, redirects, URLs,
// external nodes, authentication, shell input, uploaded images or user graphs.
import {request} from 'node:http';
import {randomUUID} from 'node:crypto';
import {freemem,totalmem,arch,platform} from 'node:os';
import {join} from 'node:path';
import {mkdtempSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {z} from 'zod';
import {acquire} from './render.js';
import {assertClaims} from './claim-guard.js';
import {run,tools} from './runtime.js';
import {inspect} from './quality.js';
import {png} from './worlds.js';
import {saveJson} from './projects.js';
import {profiles,filesFor} from './weights.js';

const MiB=1024**2,GiB=1024*MiB;
const modelIds=Object.keys(profiles);
export const localClipSchema=z.strictObject({
 model:z.enum(modelIds),prompt:z.string().trim().min(1).max(1200),
 negative:z.string().max(500).optional(),aspect:z.enum(['16:9','9:16']),
 duration:z.int().min(1).max(5),seed:z.int().min(0).max(2147483647),
 consent:z.literal('RUN_LOCAL_COMFY')
});
function serverPort(){
 const port=process.env.MOTION_COMFY_PORT??'8188';
 if(!/^\d{4,5}$/.test(port)||Number(port)<1024||Number(port)>65535)throw Error('Set MOTION_COMFY_PORT to a local port number (1024–65535).');
 return Number(port);
}
function local(path,{payload,limit=MiB,timeout=5000,image=false}={}){
 return new Promise((resolve,reject)=>{
  const data=payload?Buffer.from(JSON.stringify(payload)):null;
  const req=request({host:'127.0.0.1',port:serverPort(),agent:false,path,
   method:data?'POST':'GET',signal:AbortSignal.timeout(timeout),
   headers:data?{'content-type':'application/json','content-length':data.length}:{}},res=>{
   if(res.statusCode!==200){
    res.destroy();
    reject(Error('Local ComfyUI returned HTTP '+res.statusCode+'. Check the console, installed nodes and model names.'));
    return;
   }
   const chunks=[];let size=0;
   res.on('error',reject).on('data',b=>{
    size+=b.length;
    if(size>limit){res.destroy(Error('Local response exceeds limit.'));return}
    chunks.push(b);
   }).on('end',()=>{
    const bytes=Buffer.concat(chunks);
    try{resolve(image?bytes:JSON.parse(bytes))}catch{reject(Error('Invalid local ComfyUI response.'))}
   });
  });
  req.on('error',()=>reject(Error('Could not reach local ComfyUI. Check the port and service.')));
  req.end(data);
 });
}
const node=(class_type,inputs)=>({class_type,inputs});
export function graph(input,encoder,prefix){
 const p=localClipSchema.parse(input);
 const [model,clip,vae]=filesFor(p.model,encoder);
 const [width,height]=p.aspect==='16:9'?[832,480]:[480,832];
 return {
  '1':node('UNETLoader',{unet_name:model.name,weight_dtype:'default'}),
  '2':node('CLIPLoader',{clip_name:clip.name,type:'wan',device:'default'}),
  '3':node('VAELoader',{vae_name:vae.name}),
  '4':node('ModelSamplingSD3',{model:['1',0],shift:8}),
  '5':node('CLIPTextEncode',{clip:['2',0],text:p.prompt}),
  '6':node('CLIPTextEncode',{clip:['2',0],text:p.negative??''}),
  '7':node('EmptyHunyuanLatentVideo',{width,height,length:16*p.duration+1,batch_size:1}),
  '8':node('KSampler',{seed:p.seed,steps:30,cfg:6,sampler_name:'uni_pc',scheduler:'simple',
   denoise:1,model:['4',0],positive:['5',0],negative:['6',0],latent_image:['7',0]}),
  '9':node('VAEDecode',{samples:['8',0],vae:['3',0]}),
  '10':node('SaveImage',{images:['9',0],filename_prefix:prefix})
 };
}
function choices(nodes,type,input){
 const list=nodes[type]?.input?.required?.[input];
 const options=list?.[1]?.options;
 return Array.isArray(list?.[0])?list[0]:Array.isArray(options)?options:[];
}
export function inventory(nodes,device,hardware){
 const types=['UNETLoader','CLIPLoader','VAELoader','ModelSamplingSD3','CLIPTextEncode',
  'EmptyHunyuanLatentVideo','KSampler','VAEDecode','SaveImage'];
 const slots=['unet_name','clip_name','vae_name'].map((name,i)=>choices(nodes,types[i],name));
 const encoders=device.type==='cuda'?['fp8','fp16']:['fp16'];
 const encoder=encoders.find(e=>slots[1].includes(filesFor(modelIds[0],e)[1].name))??encoders[0];
 return modelIds.map(id=>{
  const files=filesFor(id,encoder);
  const missing=files.filter((f,i)=>!slots[i].includes(f.name)).map(f=>f.name);
  const missingNodes=types.filter(type=>!Object.hasOwn(nodes,type));
  const minimumGiB=profiles[id].minimumGiB+(encoder==='fp16'?4:0);
  const blocks=[];
  if(missing.length)blocks.push('weights');
  if(missingNodes.length||!choices(nodes,'CLIPLoader','type').includes('wan')||
    !choices(nodes,'KSampler','sampler_name').includes('uni_pc')||!choices(nodes,'KSampler','scheduler').includes('simple'))blocks.push('nodes');
  if(!hardware.codecs)blocks.push('codecs');
  if(!['cuda','mps','xpu'].includes(device.type))blocks.push('accelerator');
  if(hardware.totalMiB+(device.type==='cuda'?device.vramMiB:0)<minimumGiB*1024)blocks.push('memory');
  if(hardware.freeDiskMiB<1024)blocks.push('disk');
  return {id,encoder,minimumGiB,missing,missingNodes,blocks,weightsBytes:files.reduce((sum,f)=>sum+f.size,0),eligible:!blocks.length};
 });
}
export async function localModels(ws){
 const disk=statfsSync(ws.exports),t=tools();
 const hardware={platform:platform(),arch:arch(),totalMiB:Math.round(totalmem()/MiB),freeMiB:Math.round(freemem()/MiB),
  freeDiskMiB:Math.floor(disk.bavail*disk.bsize/MiB),codecs:!!(t.ffmpeg&&t.ffprobe)};
 const port=serverPort();
 let device={type:'unknown',vramMiB:0},nodes={},online=false;
 try{
  const stats=await local('/system_stats',{timeout:1500});
  const gpu=stats.devices[0];
  const type=String(gpu.type).toLowerCase();
  if(!['cpu','cuda','mps','xpu'].includes(type))throw Error();
  device={type,vramMiB:Number.isFinite(gpu.vram_total)?Math.round(gpu.vram_total/MiB):0};
  nodes=await local('/object_info',{limit:32*MiB,timeout:10000});
  if(!nodes||Array.isArray(nodes)||typeof nodes!=='object')throw Error();
  online=true;
 }catch{nodes={}}
 const models=inventory(nodes,device,hardware).map(m=>online?m:{
  ...m,missing:null,missingNodes:null,eligible:false,blocks:['offline',...m.blocks.filter(k=>['codecs','disk','memory'].includes(k))]
 });
 return {hardware,port,online,device,models,selected:models.find(m=>m.eligible)?.id??null,
  inferenceTested:false,weightsVerified:false,notice:online?'File names and resource estimates only. Run model-files to check hashes.':'Start a trusted local ComfyUI. Weight availability is unknown while offline.'};
}
async function fetchFrames(job,prefix,dir,{length,width,height}){
 const timeout=Date.now()+3600000;
 while(Date.now()<timeout){
  const result=await local('/history/'+job,{limit:4*MiB,timeout:15000});
  if(!Object.hasOwn(result,job)){await wait(2000);continue}
  const record=result[job];
  if(record?.status?.status_str!=='success'||!record.status.completed)throw Error('ComfyUI job failed. Inspect the local console for memory or model errors.');
  const files=record.outputs?.['10']?.images;
  if(!Array.isArray(files)||files.length!==length)throw Error('Unexpected local frame count.');
  const seen=new Set();
  for(const [i,file] of files.entries()){
   const name=file?.filename;
   if(file?.type!=='output'||file.subfolder!==''||typeof name!=='string'||!name.startsWith(prefix+'_')||
      !/^[a-z0-9_-]{1,120}\.png$/.test(name)||seen.has(name))throw Error('Unexpected local frame name.');
   seen.add(name);
   const b=await local('/view?'+new URLSearchParams({filename:name,type:'output'}),{image:true,limit:4*MiB,timeout:20000});
   const [w,h]=png(b);
   if(w!==width||h!==height)throw Error('Wrong local frame size.');
   // The final boundary frame of a 4n+1 latent is outside the edit.
   if(i<length-1)writeFileSync(join(dir,i+'.png'),b,{flag:'wx'});
  }
  return;
 }
 throw Error('Local wait expired. Check ComfyUI history before retrying. The job may still be running.');
}
export async function generateLocal(ws,input,progress=()=>{}){
 const p=localClipSchema.parse(input);
 assertClaims({prompt:p.prompt});
 const info=await localModels(ws),m=info.models.find(row=>row.id===p.model);
 if(!info.online||!m.eligible)throw Error('Local video unavailable. Run models first. '+(info.online?m.blocks.join(', '):info.notice));
 const release=acquire(ws);
 let tmp,queued;
 try{
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-local-'+randomUUID().slice(0,8);
  const dir=join(ws.exports,id),env=tools();
  tmp=mkdtempSync(join(ws.exports,'.local-'));
  const frames=mkdtempSync(join(tmp,'frames-'));
  const prompt=graph(p,m.encoder,id.toLowerCase());
  const {prompt_id:job}=await local('/prompt',{payload:{prompt,client_id:randomUUID()},timeout:30000});
  if(typeof job!=='string'||!/^[a-f0-9-]{32,36}$/.test(job))throw Error('Unexpected ComfyUI job ID. Inspect local queue before retrying.');
  queued=job;
  progress('ComfyUI · '+job);
  const {width,height,length}=prompt['7'].inputs;
  await fetchFrames(job,id.toLowerCase(),frames,{width,height,length});
  const movie=join(tmp,'movie.mp4');
  // Preserve all native detail. Pad the short edge to achieve the exact ratio.
  const [w,h]=width>height?[864,486]:[486,864];
  await run(env.ffmpeg,['-v','error','-nostdin','-framerate','16','-i',join(frames,'%d.png'),'-an',
   '-vf','pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2:color=black','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',movie],{timeout:120000});
  const qa=await inspect(movie,{width:w,height:h,fps:16,duration:p.duration,audio:false,background:'#000000',ink:'#ffffff'},env);
  rmSync(frames,{recursive:true});
  const report={id,model:p.model,engine:'local-video',encoder:m.encoder,seed:p.seed,job,passed:true,synthetic:true,qa,
   native:{width,height,fps:16},humanReviewRequired:true};
  saveJson(join(tmp,'source.json'),p);
  saveJson(join(tmp,'report.json'),report);
  renameSync(tmp,dir);tmp=null;
  return {...report,file:join(dir,'movie.mp4'),report:join(dir,'report.json')};
 }catch(error){
  if(queued)throw Error('Check ComfyUI job '+queued+' before retrying. '+error.message.slice(0,400));
  throw error;
 }finally{
  try{if(tmp)rmSync(tmp,{recursive:true,force:true})}finally{release()}
 }
}
