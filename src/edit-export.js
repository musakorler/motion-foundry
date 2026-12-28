import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {exportId,source,snapshot} from './assembly.js';
import {filmSettings,editFilm} from './film.js';
import {tools} from './runtime.js';
import {acquire} from './render.js';

export const editSchema=z.strictObject({id:exportId,settings:filmSettings});

// Only verified clips from the local library are addressable from a chat.
export async function editExport(ws,input,onStage){
 const {id,settings}=editSchema.parse(input);
 const release=acquire(ws);
 let tmp;
 try{
  tmp=mkdtempSync(join(ws.state,'film-edit-'));
  let clip;
  try{clip=await snapshot(tmp,source(ws,{id}),tools().ffprobe)}
  catch(e){
   if(['duration','size','changed'].includes(e.reason))throw e;
   throw Error('Choose a verified local SDR MP4 export. The source is missing, unreadable or unverified.');
  }
  const result=await editFilm(ws,clip.file,settings,onStage,{id,hash:clip.hash,synthetic:clip.synthetic,world:clip.world,upscaled:clip.upscaled});
  const paths=o=>({...o,file:join(ws.exports,o.id,'movie.'+settings.format),report:join(ws.exports,o.id,'report.json')});
  return result.outputs?{outputs:result.outputs.map(paths)}:paths(result);
 }finally{
  release();
  if(tmp)rmSync(tmp,{force:true,recursive:true});
 }
}
