import {productionHistory} from './production-archive.js';
// Shared by local stdio and the CLI. Only CLI arguments can name a JSON file.
// The assistant supplies validated project data and export IDs, never paths.
import {lstatSync,readdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {z} from 'zod';
import {assemble,assemblySchema} from './assembly.js';
import {routeBrief} from './promo.js';
import {briefSchema,planBrief} from './director.js';
import {acquire,produce} from './render.js';
import {digest,renderStory,saveStory} from './stories.js';

export const renderBriefSchema=briefSchema.extend({
 mode:z.enum(['story','promo','auto']).optional(),
 world:z.union([digest,z.enum(['kepler','winter','none'])]).default('none').describe('none for promo, kepler or winter or an approved world hash for stories'),
 duration:z.int().min(3).max(120).optional(),
 format:z.literal('mp4').optional(),
 resolution:briefSchema.shape.resolution.describe('Optional short side for promos. For stories use 16:9 or 9:16 when setting resolution.')
});

// Retain the same artwork and layer coordinates when scaling a story. Validate
// the complete episode again in saveStory before recording its revision.
export function directBrief(ws,input){
 const brief=renderBriefSchema.parse(input);
 if(brief.mode==='promo'||brief.world==='none')throw Error('Select a story world for a story.');
 const plan=planBrief(ws,{...brief,mode:'story'});
 if(plan.format!=='mp4')throw Error('Local story export requires MP4.');
 const e=plan.episode;
 if(brief.fps)e.fps=brief.fps;
 if(brief.resolution){
  const short=parseInt(brief.resolution,10),long=short*16/9;
  if(e.width*9===e.height*16){e.width=long;e.height=short}
  else if(e.height*9===e.width*16){e.height=long;e.width=short}
  else throw Error('Set aspect to 16:9 or 9:16 for a resolution preset, or omit resolution.');
 }
 return plan;
}

function delivery(ws,result){
 const dir=resolve(ws.exports,result.id);
 return {...result,ok:true,file:resolve(dir,'movie.mp4'),report:resolve(dir,'report.json')};
}

export async function renderBrief(ws,input,onStage){
 const brief=renderBriefSchema.parse(input);
 if(brief.mode==='promo'||brief.world==='none'){
  if(routeBrief({...brief,mode:brief.mode??'auto'})!=='promo')throw Error('Select a story world or an explicit promo brief.');
  const plan=planBrief(ws,{...brief,mode:'promo'});
  if(plan.status!=='ready')throw Error(plan.blockers.join(' '));
  return {...delivery(ws,await produce(ws,plan.project,onStage)),modules:plan.modules,humanReviewRequired:true};
 }
 const {episode,controls,targets,sourceNames}=directBrief(ws,brief);
 const story=saveStory(ws,episode);
 const {id,revision}=story;
 let result;
 try{result=await renderStory(ws,{id,revision},onStage)}
 catch(e){
  throw Error('Saved story '+id+' revision '+revision+'. Check recent exports before retrying this revision. '+e.message);
 }
 return {...delivery(ws,result),story,controls,targets,sourceNames};
}

export async function assembleClips(ws,input,onStage){
 const settings=assemblySchema.parse(input);
 const release=acquire(ws);
 try{return delivery(ws,await assemble(ws,settings,onStage))}
 finally{release()}
}

// Keep editorial feedback and scoring limited to profile renders, but let a
// chat locate all completed MP4s. Assembly rechecks each file's hash on use.
export function chatHistory(ws){
 const rows=ws.history(),known=new Set(rows.map(r=>r.id));
 for(const id of readdirSync(ws.exports)){
  if(known.has(id)||!/^\d{8}T\d{9}Z-[a-z][a-z0-9-]+$/.test(id))continue;
  try{
   const folder=resolve(ws.exports,id),file=resolve(folder,'movie.mp4'),report=resolve(folder,'report.json');
   if(!lstatSync(folder).isDirectory()||!lstatSync(file).isFile())continue;
   const info=lstatSync(report);
   if(!info.isFile()||info.size>1024*1024)continue;
   const r=JSON.parse(readFileSync(report,'utf8'));
   if(r.id!==id||r.passed!==true||!r.qa?.hash||!Number.isFinite(r.qa.duration))continue;
   rows.push({id,file,duration:r.qa.duration,passed:true,...(r.engine==='cinema'?{title:r.title,world:r.world,revision:r.revision}:{}),...(r.engine==='performance'?{status:r.status,finalMovie:false,humanReviewRequired:true}:{}),engine:r.engine==='performance'?'performance':r.engine==='cinema'?'cinema':r.repair?'repair':r.assembly?'assembly':r.engine==='local-video'?'local-video':r.model?'ai':'film'});
  }catch{ /* Ignore incomplete or unreadable outputs. */ }
 }
 const stamp=r=>r.id.replace(/^(\d{8})T(\d{9})Z-.+/,'$1T$2Z');
 return [...rows,...productionHistory(ws)].sort((a,b)=>{
  const key=r=>r.archiveId?r.date.replace(/[-:.]/g,''):stamp(r);
  return key(b).localeCompare(key(a));
 });
}
