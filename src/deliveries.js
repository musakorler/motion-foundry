// Normalize display metadata without changing how individual engines verify media.
// The Studio list never exposes absolute paths, unreviewed settings or prompts.
import {lstatSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';

export const exportName=/^\d{8}T\d{9}Z-[a-z][a-z0-9-]+$/;
function origin(r){
 if(['finish','realism','cinema','performance','local-video','repair'].includes(r.engine))return r.engine;
 return r.repair?'repair':r.assembly?'assembly':r.narration?'narration':r.model?'ai':
  r.story?'story':r.cad?'cad':r.project?'studio':'film';
}
export function* deliveries(ws,{chat=false,known=new Set(),limit=Infinity}={}){
 let count=0;
 for(const id of readdirSync(ws.exports).filter(k=>exportName.test(k)&&!known.has(k)).sort().reverse()){
  try{
   const folder=join(ws.exports,id),report=join(folder,'report.json');
   if(!lstatSync(folder).isDirectory())continue;
   const meta=lstatSync(report);
   if(!meta.isFile()||meta.size>1024*1024)continue;
   const r=JSON.parse(readFileSync(report,'utf8'));
   if(r.id!==id||r.passed!==true||!r.qa||!Number.isFinite(r.qa.duration)||(chat&&!r.qa.hash))continue;
   const format=['mp4','mov','webm'].find(ext=>lstatSync(join(folder,'movie.'+ext),{throwIfNoEntry:false})?.isFile());
   if(!format)continue;
   const {width,height,bytes,duration}=r.qa,source=origin(r);
   const title=[r.title,r.project?.title,r.settings?.title].find(x=>typeof x==='string'&&x.trim())||id;
   const entry={id,format,width,height,bytes,duration,source,title,url:'/exports/'+id+'/movie.'+format};
   if(!chat&&['finish','film','narration','assembly','repair'].includes(source)&&['srt','vtt'].every(ext=>lstatSync(join(folder,'captions.'+ext),{throwIfNoEntry:false})?.isFile()))
    entry.captions=true;
   if(!chat)yield entry;
   else yield {...entry,engine:source,file:join(folder,'movie.'+format),passed:true,
    ...(source==='cinema'?{world:r.world,revision:r.revision}:{}),
    ...(source==='performance'?{status:r.status,finalMovie:false,humanReviewRequired:true}:{})};
   if(++count>=limit)break;
  }catch{ /* Incomplete or unreadable outputs are not deliveries. */ }
 }
}
