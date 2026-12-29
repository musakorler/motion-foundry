// Public weight metadata is shipped with the app. Downloads are opt-in CLI only.
import {createWriteStream,linkSync,lstatSync,mkdirSync,rmSync,statfsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {checksum} from './quality.js';
import registry from './wan-weights.json' with {type:'json'};
import {profiles} from './wan-profiles.js';
export {profiles};

export function weightSource(model){
 if(!Object.hasOwn(profiles,model))throw Error('Unknown Wan model.');
 return registry.sources[profiles[model].series];
}
export function filesFor(model,encoder='fp8'){
 if(!Object.hasOwn(profiles,model)||!['fp8','fp16'].includes(encoder))throw Error('Select a supported Wan model and fp8 or fp16.');
 const {weight,vae,lowNoise}=profiles[model];
 return [weight,encoder==='fp8'?'umt5_xxl_fp8_e4m3fn_scaled':'umt5_xxl_fp16',vae,...(lowNoise?[lowNoise]:[])]
  .map(key=>registry.files[key]);
}

async function download(info,file,{repo,commit}){
 const {name,directory,size,sha256}=info;
 let url=new URL('https://huggingface.co/'+repo+'/resolve/'+commit+'/split_files/'+directory+'/'+name);
 for(let n=0;n<5;n++){
  if(url.protocol!=='https:'||url.username||url.password||url.port||!/(^|\.)(huggingface\.co|hf\.co)$/.test(url.hostname))break;
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(4*3600_000)});
  if([301,302,303,307,308].includes(response.status)&&response.headers.has('location')){
   await response.body?.cancel();
   url=new URL(response.headers.get('location'),url);
   continue;
  }
  if(response.status!==200||!response.body)break;
  const part=file+'.'+randomUUID()+'.part';
  try{
   let count=0;
   await pipeline(response.body,async function*(bytes){
    for await(const chunk of bytes){
     count+=chunk.length;
     if(count>size)throw Error('Unexpected weight size.');
     yield chunk;
    }
   },createWriteStream(part,{flags:'wx',mode:0o600}));
   if(count!==size||await checksum(part)!==sha256)throw Error('Wrong size or SHA-256 for '+name);
   linkSync(part,file); // Atomic publish without overwriting existing files.
   return;
  }finally{rmSync(part,{force:true})}
 }
 throw Error('Could not retrieve pinned file '+name+'. Check the model source and try again.');
}
export async function modelFiles(model,base,encoder='fp8',install=false){
 const list=filesFor(model,encoder),source=weightSource(model);
 if(!base||!lstatSync(base,{throwIfNoEntry:false})?.isDirectory())throw Error('Select an existing ComfyUI models directory.');
 const status=[],root=resolve(base);
 let bytes=0;
 for(const info of list){
  const dir=join(root,info.directory);
  const folder=lstatSync(dir,{throwIfNoEntry:false});
  if(folder&&!folder.isDirectory())throw Error('Select a regular model folder without links.');
  const file=join(dir,info.name);
  const stat=lstatSync(file,{throwIfNoEntry:false});
  if(!stat)bytes+=info.size;
  const ok=stat?.isFile()&&stat.size===info.size&&await checksum(file)===info.sha256;
  status.push({...info,status:!stat?'missing':ok?'verified':'conflict'});
 }
 if(install){
  if(status.some(f=>f.status==='conflict'))throw Error('Unverified files exist. Kept all existing files. Check model-files first.');
  const disk=statfsSync(root);
  if(disk.bavail*disk.bsize<bytes+2*1024**3)throw Error('Free space required including reserve, in bytes: '+(bytes+2*1024**3));
  for(const info of status.filter(f=>f.status==='missing')){
   const dir=join(root,info.directory);
   mkdirSync(dir,{recursive:true});
   if(!lstatSync(dir).isDirectory())throw Error('Unsafe model directory.');
   await download(info,join(dir,info.name),source);
   info.status='verified';
  }
 }
 return {model,encoder,commit:source.commit,missingBytes:install?0:bytes,files:status,verified:status.every(f=>f.status==='verified')};
}
