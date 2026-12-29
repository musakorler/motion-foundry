// Compare constraints using the existing plan and inventory only. Never load
// credentials, resolve files, invoke a model or echo prompts into this report.
import {connectorPlan} from './connectors.js';
import {models} from './providers.js';
import {notebookSchema} from './cloud-notebook.js';
import {localClipSchema} from './local-video.js';
import {profiles,wanSize} from './wan-profiles.js';
import {needsPerformance,wanCuts} from '../studio/wan-route.js';

const size=(aspect,w,h)=>aspect==='9:16'?{width:h,height:w}:{width:w,height:h};
const dimensions=(aspect,resolution)=>{
 const short=parseInt(resolution,10);
 return size(aspect,Math.round(short*16/9),short);
};

// Interior cuts land on whole seconds relative to the shot. Only the last
// piece can need trimming. Always count trims on the delivery frame clock.
function slices(first,end,fps){
 const cuts=wanCuts((end-first)/fps).map(t=>first+Math.round(t*fps));
 return cuts.slice(1).map((endFrameExclusive,i)=>{
  const firstFrame=cuts[i],length=endFrameExclusive-firstFrame;
  const requestSeconds=Math.ceil(length/fps);
  return {firstFrame,endFrameExclusive,requestSeconds,trimFrames:requestSeconds*fps-length};
 });
}

function candidates(brief,delivery,video,policy){
 const {aspect,resolution,width,height}=delivery;
 const routes=[{id:'footage',kind:'footage',label:brief.language==='tr'?'İzinli çekim':'Cleared footage',
  width:null,height:null,fps:null,upscale:null,detail:'unknown'}];
 const add=(route,dims)=>routes.push({...route,...dims,upscale:dims.width<width||dims.height<height});
 for(const kind of ['local','notebook']){
  if(kind==='notebook'&&policy.localOnly)continue;
  const local=kind==='local',schema=local?localClipSchema:notebookSchema;
  for(const model of schema.shape.model.options){
   if(local&&!video.models.some(m=>m.id===model&&m.eligible))continue;
   const {native:[width,height],fps}=wanSize(model,aspect,!local);
   add({id:kind+'/'+model,kind,model,label:(local?'ComfyUI':'Notebook')+' · '+profiles[model].label,
    fps,detail:'native',seconds:[1,2,3,4,5],maxPrompt:schema.shape.prompt.maxLength,
    ...(local?{}:{targets:[...notebookSchema.shape.target.options]})},{width,height});
  }
 }
 if(!policy.localOnly&&!policy.freeOnly){
  for(const {id,label,provider,seconds,resolutions,maxPrompt,minRefs,maxRefs,maxRefBytes,maxTotalRefBytes,generateAudio} of models){
   const selected=resolutions.filter(r=>parseInt(r,10)<=parseInt(resolution,10)).at(-1);
   if(!selected)continue;
   add({id,kind:'paid',label,provider,seconds:[...seconds],resolutions:[...resolutions],resolution:selected,
    maxPrompt,minRefs,maxRefs,maxRefBytes,maxTotalRefBytes,generateAudio:generateAudio===true,
    detail:'requested',fps:null},dimensions(aspect,selected));
  }
 }
 return routes;
}

export function shotOptions(brief,plan,checks,video){
 const {localOnly,freeOnly}=connectorPlan(brief,[]);
 const policy={localOnly,freeOnly};
 const {fps,aspect,resolution}=plan,delivery={fps,aspect,resolution,...dimensions(aspect,resolution)};
 const routes=candidates(brief,delivery,video,policy);
 const shots=checks.map(({index,firstFrame,endFrameExclusive,requires,cast},i)=>{
  const {prompt}=plan.scenes[i],frames=endFrameExclusive-firstFrame,seconds=frames/fps;
  const speech=requires.includes('dialogue')||requires.includes('lipSync');
  const performance=!!cast.length||speech||requires.includes('actor')||requires.includes('contact');
  const plate=!performance&&!needsPerformance(prompt);
  const refs=[...prompt.matchAll(/@Image([0-9]+)/gi)];
  const parts=slices(firstFrame,endFrameExclusive,fps);
  let pieces=[];
  const options=[];
  for(const route of routes){
   const {id,kind}=route;
   const conditions=['verify-rights','review-cut'];
   if(performance)conditions.push('review-performance');
   if(speech)conditions.push('review-speech-and-sync');
   if(kind==='footage'){
    options.push({id,requestSeconds:null,trimFrames:null,conditions});
    continue;
   }
   if(prompt.length>route.maxPrompt)continue;
   let requestSeconds;
   if(kind==='paid'){
    if(speech&&!route.generateAudio)continue;
    if(refs.some(([tag,n])=>+n<1||+n>route.maxRefs||tag!=='@Image'+Number(n)))continue;
    requestSeconds=route.seconds.find(s=>s*fps>=frames);
    if(!requestSeconds)continue;
    conditions.push('verify-access','approve-transfer','approve-cost','verify-media');
    if(route.minRefs||refs.length)conditions.push('supply-png-references');
    if(route.generateAudio&&!speech)conditions.push('review-or-mute-audio');
   }else{
    if(!plate)continue;
    pieces=parts;
    requestSeconds=parts.reduce((sum,p)=>sum+p.requestSeconds,0);
    conditions.push('silent-plate','conform-rate');
    if(parts.length>1)conditions.push('split-manually','review-continuity');
    if(kind==='local')conditions.push('test-local-inference','approve-local-run');
    else conditions.push('manual-notebook','verify-gpu','approve-transfer',freeOnly?'verify-zero-cost':'verify-cost');
   }
   if(route.upscale)conditions.push('upscale');
   const trimFrames=requestSeconds*fps-frames;
   if(trimFrames)conditions.push('trim');
   options.push({id,requestSeconds,trimFrames,conditions});
  }
  return {index,firstFrame,endFrameExclusive,frames,seconds,pieces,options};
 });
 return {policy,delivery,routes,shots,humanReviewRequired:true,rendered:false};
}
