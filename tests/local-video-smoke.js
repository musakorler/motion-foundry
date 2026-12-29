// Offline protocol and codec test. A loopback fixture emulates ComfyUI
// responses with FFmpeg test patterns. No inference or model files required.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {tools,run} from '../src/runtime.js';
import {read,workspace} from '../src/projects.js';
import {filesFor} from '../src/weights.js';
import {generateLocal,localModels} from '../src/local-video.js';
import {checksum} from '../src/quality.js';

export const spec={model:'wan-1.3b',duration:1,aspect:'16:9',prompt:'A paper boat on a pond.',seed:71,consent:'RUN_LOCAL_COMFY'};

export function comfyNodes(){
 const [small,fp8,vae]=filesFor('wan-1.3b','fp8'),[large,fp16]=filesFor('wan-14b','fp16');
 const node=(required,output)=>({input:{required},output});
 return {
  UNETLoader:node({unet_name:[[small.name,large.name]],weight_dtype:[['default','fp8_e4m3fn']]},['MODEL']),
  CLIPLoader:node({clip_name:['COMBO',{options:[fp16.name,fp8.name]}],type:[['stable_diffusion','wan']],device:[['default','cpu']]},['CLIP']),
  VAELoader:node({vae_name:[[vae.name]]},['VAE']),
  ModelSamplingSD3:node({model:['MODEL'],shift:['FLOAT',{default:3}]},['MODEL']),
  CLIPTextEncode:node({text:['STRING',{multiline:true}],clip:['CLIP']},['CONDITIONING']),
  EmptyHunyuanLatentVideo:node({width:['INT',{step:16}],height:['INT',{step:16}],length:['INT',{step:4}],batch_size:['INT']},['LATENT']),
  KSampler:node({model:['MODEL'],seed:['INT'],steps:['INT'],cfg:['FLOAT'],sampler_name:[['euler','uni_pc']],scheduler:[['simple','normal']],
   positive:['CONDITIONING'],negative:['CONDITIONING'],latent_image:['LATENT'],denoise:['FLOAT']},['LATENT']),
  VAEDecode:node({samples:['LATENT'],vae:['VAE']},['IMAGE']),
  SaveImage:{...node({images:['IMAGE'],filename_prefix:['STRING',{default:'ComfyUI'}]},[]),output_node:true}
 };
}

async function smoke(){
 const home=mkdtempSync(join(tmpdir(),'Motion local video ')),ws=workspace(home),env=tools();
 const oldPort=process.env.MOTION_COMFY_PORT,job=randomUUID();
 let mode='ok',submitted,images,views=0,posts=0,unexpected=[];
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  const json=data=>{res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(data))};
  if(req.method==='GET'&&url.pathname==='/system_stats'){
   if(mode==='redirect'){res.writeHead(302,{Location:'/no-redirect'});res.end();return}
   return json({devices:[{name:'Fixture GPU',type:'cuda',vram_total:80*1024**3,vram_free:44*1024**3}]});
  }
  if(req.method==='GET'&&url.pathname==='/object_info'){
   const nodes=comfyNodes();
   if(mode==='unavailable')delete nodes.KSampler;
   if(mode==='wan22'){
    nodes.Wan22ImageToVideoLatent={};
    nodes.KSamplerAdvanced=nodes.KSampler;
    for(const model of ['wan-2.2-5b','wan-2.2-a14b']){
     const [hi,,vae,lo]=filesFor(model);
     nodes.UNETLoader.input.required.unet_name[0].push(hi.name,...(lo?[lo.name]:[]));
     nodes.VAELoader.input.required.vae_name[0].push(vae.name);
    }
   }
   return json(nodes);
  }
  if(req.method==='POST'&&url.pathname==='/prompt'){
   let text='';
   for await(const chunk of req)text+=chunk;
   submitted=JSON.parse(text);posts++;
   const prefix=submitted.prompt['10'].inputs.filename_prefix;
   images=Array.from({length:submitted.prompt['7'].inputs.length},(_,i)=>({filename:prefix+'_'+String(i+1).padStart(5,'0')+'_.png',type:'output',subfolder:''}));
   if(mode==='count')images.pop();
   if(mode==='subfolder')images[0].subfolder='untrusted';
   if(mode==='traversal')images[0].filename=prefix+'_/../other.png';
   if(mode==='duplicate')images[1].filename=images[0].filename;
   return json({prompt_id:mode==='job'?'../arbitrary':job,number:1,node_errors:{}});
  }
  if(req.method==='GET'&&url.pathname==='/history/'+job){
   return json({[job]:{status:{status_str:mode==='failure'?'error':'success',completed:true},outputs:{'10':{images}}}});
  }
  if(req.method==='GET'&&url.pathname==='/view'&&url.searchParams.get('type')==='output'){
   const index=images.findIndex(i=>i.filename===url.searchParams.get('filename'));
   if(index>=0){
    const b=readFileSync(join(home,(index+1)+'.png'));views++;
    if(mode==='corrupt')b[24]^=1;
    res.writeHead(200,{'content-type':'image/png'});res.end(b);return;
   }
  }
  unexpected.push(req.url);
  res.writeHead(404);res.end();
 });
 try{
  await run(env.ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=size=832x480:rate=16',
   '-frames:v','17','-threads','1',join(home,'%d.png')],{timeout:30000});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  process.env.MOTION_COMFY_PORT=String(server.address().port);
  const info=await localModels(ws);
  assert.equal(info.online,true);assert.equal(info.inferenceTested,false);assert.equal(info.weightsVerified,false);
  assert.equal(info.device.vramMiB,80*1024);assert.equal(info.selected,spec.model);
  assert.equal(posts,0);
  for(const [scenario,reason] of [
   ['redirect',/unavailable/],['unavailable',/nodes/],['job',/job ID/],['failure',/job failed/],
   ['count',/frame count/],['subfolder',/frame name/],['traversal',/frame name/],['duplicate',/frame name/],
   ['corrupt',/image/],['size',/frame size/]
  ]){
   mode=scenario;
   const before=posts;
   await assert.rejects(generateLocal(ws,scenario==='size'?{...spec,aspect:'9:16'}:spec),reason);
   if(['redirect','unavailable'].includes(mode))assert.equal(posts,before);
   assert.deepEqual(readdirSync(ws.exports),[]);
   assert.equal(existsSync(join(ws.state,'render.lock')),false);
  }
  mode='ok';views=0;
  const result=await generateLocal(ws,spec);
  const {qa}=result;
  assert.equal(views,17);
  assert.equal(submitted.prompt['7'].inputs.length,17);
  assert.equal(submitted.prompt['5'].inputs.text,spec.prompt);
  assert.equal(submitted.prompt['10'].inputs.filename_prefix,result.id.toLowerCase());
  assert.deepEqual([qa.width,qa.height,qa.fps,qa.frames,qa.duration,qa.codec,qa.sound],[864,486,16,16,1,'h264',null]);
  assert.equal(qa.hash,await checksum(result.file));
  assert.equal(result.humanReviewRequired,true);assert.equal(result.synthetic,true);
  assert.deepEqual(read(result.report).qa,qa);
  const dir=join(ws.exports,result.id);
  assert.deepEqual(readdirSync(dir).sort(),['movie.mp4','report.json','source.json']);
  assert.deepEqual(read(join(dir,'source.json')),spec);
  mode='wan22';
  for(const [model,height,fps] of [['wan-2.2-5b',704,24],['wan-2.2-a14b',720,16]]){
   await run(env.ffmpeg,['-v','error','-y','-f','lavfi','-i','testsrc2=size=1280x'+height+':rate='+fps,
    '-frames:v',String(fps+1),'-threads','1',join(home,'%d.png')],{timeout:30000});
   views=0;
   const clip=await generateLocal(ws,{...spec,model});
   assert.equal(views,fps+1);
   assert.deepEqual(clip.native,{width:1280,height,fps});
   assert.deepEqual([clip.qa.width,clip.qa.height,clip.qa.fps,clip.qa.frames,clip.qa.duration],[1280,720,fps,fps,1]);
  }
  assert.deepEqual(unexpected,[]);
  console.log('PASS · simulated loopback ComfyUI · Wan 2.1 and 2.2 · 16/24 fps · 10 failures cleaned up · no model inference');
 }finally{
  if(oldPort===undefined)delete process.env.MOTION_COMFY_PORT;else process.env.MOTION_COMFY_PORT=oldPort;
  server.closeAllConnections();server.close();
  rmSync(home,{recursive:true,force:true});
 }
}
if(import.meta.main)await smoke();
