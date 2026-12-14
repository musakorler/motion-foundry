import {existsSync,lstatSync,rmdirSync,renameSync,mkdtempSync,rmSync,mkdirSync,statfsSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {run,tools} from './runtime.js';
import {validate,saveJson} from './projects.js';
import {assertClaims} from './claim-guard.js';
import {preparePromoTrack} from '../engines/hyperframes/promo.js';
import {inspect} from './quality.js';
import {score} from './music.js';
import {plan,loadSeries} from './series.js';

// Never break a live, malformed or unreadable lock. Recheck the exact stale
// owner on confirmation, and keep the original lock as a recovery record.
export function interruptedExport(ws){
 const dir=join(ws.state,'render.lock'),file=join(dir,'pid');
 try{
  if(!lstatSync(dir).isDirectory())return null;
  const stat=lstatSync(file);
  if(!stat.isFile()||stat.size>16)return null;
  const pid=readFileSync(file,'utf8').trim();
  if(!/^[1-9]\d{0,9}$/.test(pid)||+pid>2147483647)return null;
  try{process.kill(+pid,0)}catch(e){
   if(e.code==='ESRCH')return createHash('sha256').update([pid,stat.dev,stat.ino,stat.ctimeMs].join(':')).digest('hex');
  }
 }catch{ /* No verifiable stale owner. */ }
 return null;
}
export function recoverExport(ws,ticket){
 const guard=join(ws.state,'recovery.lock');
 mkdirSync(guard);
 try{
  if(!ticket||ticket!==interruptedExport(ws))throw Error('Export state changed. Check recent exports again.');
  renameSync(join(ws.state,'render.lock'),join(ws.state,'interrupted-'+randomUUID()));
 }finally{rmdirSync(guard)}
}
export function acquire(ws){
 const dir=join(ws.state,'render.lock');
 try{mkdirSync(dir)}catch(e){
  if(e.code!=='EEXIST')throw e;
  if(interruptedExport(ws))throw Error('Interrupted job. Check recent exports in Studio to recover the lock.');
  throw Error('An export is already running');
 }
 writeFileSync(join(dir,'pid'),String(process.pid));
 return ()=>rmSync(dir,{recursive:true,force:true});
}
function checkedProject(project,story){
 const p=validate(project);
 assertClaims({project:p,layers:story?.episode.layers},p.promo?.language);
 return p;
}
export async function produce(ws,project,onStage=()=>{},dailyMode=false,massing=null,story=null){
 // Daily selection must remain inside the lock to avoid duplicate deliveries.
 let p=dailyMode?null:checkedProject(project,story);
 const release=acquire(ws);
 let dir;
 try{
  let daily;
  if(dailyMode){
   const next=plan(ws,loadSeries(ws));
   if(next.status!=='ready')return next;
   daily=next.daily;
   p=checkedProject(next.project,story);
  }
  const runtime=tools();
  if(!runtime.engines[p.engine])throw Error('Engine not installed. Run npm run setup -- --full and npm run doctor');
  const stat=statfsSync(ws.exports);
  if(stat.bavail*stat.bsize<250e6)throw Error('Disk space is below 250 MB');
  const date=new Date().toISOString(),id=date.replace(/[-:.]/g,'')+'-'+p.id+'-'+randomUUID().slice(0,6);
  const dest=join(ws.exports,id);
  dir=mkdtempSync(join(ws.state,'render-'));
  const output=join(dir,'raw.mp4'),sound=join(dir,'score.wav'),movie=join(dir,'movie.mp4');
  const {ffmpeg}=runtime;
  onStage('Preparing · '+p.engine);
  if(p.promo&&(massing||story))throw Error('A promo timeline cannot replace a locked story or CAD scene.');
  const footage=p.promo?await preparePromoTrack(ws,dir,p,ffmpeg,sound):undefined;
  if(p.audio&&!p.promo?.sourceAudio)score(p,sound);
  const adapter=await import('../engines/'+p.engine+'/index.js');
  await adapter.render({...runtime,dir,project:p,output,onStage,massing,story,footage,score:p.audio?sound:null});
  onStage('MP4 · '+(p.audio?'stereo':'silent'));
  const args=['-v','error','-nostdin','-i',output];
  if(p.audio)args.push('-i',sound,'-map','0:v:0','-map','1:a:0','-af','loudnorm=I=-17:TP=-2:LRA=9','-c:a','aac','-ac','2','-ar','48000','-b:a','192k');
  else args.push('-map','0:v:0','-an');
  await run(ffmpeg,[...args,'-map_metadata','-1','-c:v','copy','-movflags','+faststart',movie]);
  if(footage){rmSync(footage);rmSync(join(dir,'input.mp4'))}
  rmSync(output);rmSync(sound,{force:true});
  onStage('Quality · decode');
  const qa=await inspect(movie,p,runtime,{allowStill:!!story});
  await run(ffmpeg,['-v','error','-nostdin','-ss',String(p.duration*.41),'-i',movie,'-frames:v','1','-q:v','2',join(dir,'cover.jpg')]);
  if(!existsSync(join(dir,'cover.jpg')))throw Error('Cover not produced');
  if(story){
   story.verify();
   delete qa.contrast;
   qa.review='Technical checks only. Inspect text contrast, art, action, continuity and audio before sharing.';
  }
  if(p.promo){
   qa.humanReviewRequired=true;
   qa.reviewFrames=p.promo.scenes.map(({kind,start,end})=>({kind,frame:Math.floor((start+end)*p.fps/2)}));
   if(footage)delete qa.contrast;
  }
  const report={version:1,id,date,project:p,daily,story:story?.stamp,cad:massing?{floors:massing.floors,floorHeight:massing.floorHeight}:undefined,passed:true,qa};
  saveJson(join(dir,'report.json'),report);
  if(story)saveJson(join(dir,'story.mfepisode.json'),story.episode);
  else if(massing)saveJson(join(dir,'model.mfplan.json'),massing);
  else saveJson(join(dir,'project.json'),p);
  rmSync(join(dir,'hyperframes','.hyperframes'),{force:true,recursive:true});
  renameSync(dir,dest);
  return {ok:true,id,url:'/exports/'+id+'/movie.mp4',cover:'/exports/'+id+'/cover.jpg',file:join(dest,'movie.mp4'),qa};
 } finally {
  try{if(dir&&existsSync(dir))rmSync(dir,{recursive:true,force:true})}finally{release()}
 }
}
