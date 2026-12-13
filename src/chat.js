// Shared by local stdio and the CLI. Only CLI arguments can name a JSON file.
// The assistant supplies validated project data and export IDs, never paths.
import {resolve} from 'node:path';
import {z} from 'zod';
import {assemble,assemblySchema} from './assembly.js';
import {briefSchema,planBrief} from './director.js';
import {acquire} from './render.js';
import {digest,renderStory,saveStory} from './stories.js';

export const renderBriefSchema=briefSchema.extend({
 mode:z.literal('story').optional(),
 world:z.union([digest,z.enum(['kepler','winter'])]).describe('kepler for Mira and Piko, winter for Yellowstone, or an approved local world hash'),
 duration:z.int().min(3).max(120).optional(),
 format:z.literal('mp4').optional(),
 resolution:briefSchema.shape.resolution.describe('Optional output size for 16:9 or 9:16 only')
});

// Retain the same artwork and layer coordinates when scaling a story. Validate
// the complete episode again in saveStory before recording its revision.
export function directBrief(ws,input){
 const brief=renderBriefSchema.parse(input);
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
 const {episode,controls,targets,sourceNames}=directBrief(ws,input);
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
