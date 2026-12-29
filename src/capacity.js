// No machine name, system paths, API keys or live account calls. AI model
// discovery uses the same numeric loopback-only checks as local_models.
import {speechOptions} from './speech-config.js';
import {availableParallelism,totalmem} from 'node:os';
import {tools} from './runtime.js';
import {localModels} from './local-video.js';
import {models} from './providers.js';

// One decoder per cut, one output at a time. Leave room for the browser,
// source frames and audio. The requested image size and codec stay intact.
export function threadBudget({width,height,cuts=1},cores=availableParallelism(),memory=totalmem()/1024**3){
 const area=width*height;
 const budget=Math.max(1,Math.min(32,cores-(cores>=4?1:0)));
 const perThread=area>3840*2160?2:area>1920*1080?1:.5;
 const memoryLimit=Math.max(1,Math.floor((memory-2)/perThread));
 const encoder=Math.min(budget,memoryLimit,Math.max(4,Math.ceil(height/96)));
 const filters=Math.max(1,Math.min(8,Math.ceil(encoder/2)));
 const decoder=Math.max(1,Math.min(4,Math.floor(encoder/(2*cuts))));
 return {encoder,filters,decoder};
}

export async function productionOptions(ws){
 const rt=tools(),inventory=await localModels(ws);
 const {hardware,device,online,selected}=inventory;
 const choices=inventory.models.map(({id,minimumGiB,eligible,blocks})=>({id,minimumGiB,eligible,blocks}));
 return {
  hardware:{...hardware,threads:availableParallelism()},
  local:{...rt.engines,ffmpeg:hardware.codecs,blenderProject:!!rt.blender,
   adaptive1080p:threadBudget({width:1920,height:1080}),preferGPU:process.env.MOTION_GPU==='auto'},
  speech:speechOptions(),
  localAI:{online,device,selected,choices,inferenceTested:false},
  cloud:models.map(({provider,id,label,seconds,resolutions,minRefs,maxRefs})=>
   ({provider,id,label,seconds,resolutions,minRefs,maxRefs,requiresPaymentApproval:true,accessVerified:false})),
  host:{inventory:'provided_by_host',plan:'plan_brief',review:'review_connector',freeRequiresVerifiedCost:true},
  rendered:false,externalRequests:false
 };
}
