// The project can supply descriptions and verified references, never code,
// model locations, Python flags, a network address or a download instruction.
import {isAbsolute,join} from 'node:path';
import {readdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {totalmem} from 'node:os';
import {run,tools} from './runtime.js';
import {saveJson} from './projects.js';
import {assertClaims} from './claim-guard.js';
const script=join(import.meta.dirname,'vace-worker.py');
const host=()=>({model:process.env.MOTION_VACE_MODEL,python:process.env.MOTION_VACE_PYTHON});
const absolute=s=>s&&isAbsolute(s)&&!/^[/\\]{2}/.test(s);
function exists(p){
 try{const s=statSync(p);return s.isFile()&&s.size>0}catch{return false}
}
function environment(){
 const env={HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1',HF_HUB_DISABLE_TELEMETRY:'1',DO_NOT_TRACK:'1'};
 for(const name of ['HOME','PATH','USERPROFILE','SYSTEMROOT','TEMP','TMP','CUDA_VISIBLE_DEVICES','LD_LIBRARY_PATH'])
  if(process.env[name])env[name]=process.env[name];
 return env;
}
async function invoke(dir,action){
 const {model,python}=host();
 try{
  const {stdout}=await run(python,['-I','-B',script,model,action],{env:environment(),cwd:dir,windowsHide:true,
   maxBuffer:4*1024**2,timeout:action==='--probe'?60000:7200000});
  return stdout;
 }catch(e){
  if(e.stderr?.includes('MF_NO_CUDA'))throw Error('CUDA unavailable');
  if(e.stderr?.includes('MF_PROMPT_LENGTH'))throw Error('Shorten shot direction or cast descriptions to 512 tokens.');
  if(/out of memory/i.test(e.stderr??''))throw Error('GPU memory exhausted.');
  if(e.stderr?.includes('MF_BAD_FRAMES'))throw Error('Unexpected output frames.');
  throw Error('Offline Wan VACE failed. Check Python, CUDA and the local Diffusers snapshot.');
 }
}
export async function vaceStatus({probe=true}={}){
 const {model,python}=host(),blocking=[];
 const hardware={platform:process.platform,memoryMiB:Math.floor(totalmem()/2**20)};
 if(process.platform==='darwin')blocking.push('cuda-unavailable');
 if(!absolute(python)||!exists(python))blocking.push('MOTION_VACE_PYTHON');
 if(!absolute(model))blocking.push('MOTION_VACE_MODEL');
 else try{
  const index=JSON.parse(readFileSync(join(model,'model_index.json'),'utf8'));
  if(index._class_name!=='WanVACEPipeline')blocking.push('wrong-pipeline');
  for(const d of ['transformer','text_encoder','vae']){
   const names=readdirSync(join(model,d));
   if(!names.some(n=>n.endsWith('.safetensors')&&exists(join(model,d,n))))blocking.push('weights-'+d);
  }
  if(!exists(join(model,'scheduler','scheduler_config.json'))||!exists(join(model,'tokenizer','tokenizer_config.json')))
   blocking.push('incomplete-snapshot');
 }catch{blocking.push('incomplete-snapshot')}
 if(probe&&!blocking.length){
  try{
   const data=JSON.parse(await invoke(undefined,'--probe'));
   if(!(data.vramMiB>0&&data.accelerator))throw Error();
   Object.assign(hardware,data);
  }catch{blocking.push('python-or-cuda-unavailable')}
 }
 return {engine:'WanVACEPipeline',hardware,blocking,available:!blocking.length,offline:true,
  weightsVerified:false,inferenceVerified:false,nativeFps:16};
}
export async function synthesizeShot(dir,{refs,prompt,seed,duration,aspect,fps=16}){
 assertClaims({prompt});
 const [width,height]=aspect==='16:9'?[832,480]:[480,832];
 for(const [i,bytes] of refs.entries())writeFileSync(join(dir,'ref-'+i+'.png'),bytes,{flag:'wx',mode:0o600});
 // VACE needs 4n+1 source frames. Generate enough native frames to cover
 // the cut, then conform only non-native lengths to the delivery clock.
 const frames=Math.ceil(duration*4)*4;
 const target=Math.round(duration*fps);
 if(!(duration>=1&&duration<=5&&[16,24,25,30,60].includes(fps)&&Math.abs(target-duration*fps)<1e-6))
  throw Error('Use a 1–5 second shot aligned to an output frame.');
 saveJson(join(dir,'request.json'),{refs:refs.length,prompt,seed,width,height,frames});
 await invoke(dir,'--generate');
 const movie=join(dir,'generation.mp4');
 const conform=frames===16*duration?[]:['-vf','fps='+fps,'-frames:v',String(target)];
 await run(tools().ffmpeg,['-v','error','-nostdin','-xerror','-framerate','16','-i',join(dir,'frame-%d.png'),
  ...conform,'-an','-c:v','libx264','-crf','15','-pix_fmt','yuv420p',movie],{timeout:180000});
 return movie;
}
