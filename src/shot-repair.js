// Replace visual intervals only. A source is a verified export, never a path.
// CFR frame numbers are zero-based, and every endFrame is exclusive.
import {randomUUID} from 'node:crypto';
import {lstatSync,mkdirSync,mkdtempSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {z} from 'zod';
import {assemblySchema,exportId,maxSourceSeconds,mp4,probe,snapshot,source,syntheticOrigin} from './assembly.js';
import {captionText,readSubtitles} from './captions.js';
import {checksum} from './quality.js';
import {acquire} from './render.js';
import {run,tools} from './runtime.js';

const frame=z.int().min(0).max(maxSourceSeconds*60);
export const repairSchema=z.strictObject({
 base:exportId,fps:assemblySchema.shape.fps,
 replacements:z.array(z.strictObject({
  id:exportId,startFrame:frame,endFrame:frame.describe('Exclusive frame index'),sourceFrame:frame.optional()
 })).min(1).max(40)
});
const MiB=1024**2;
const options={windowsHide:true,timeout:600000,maxBuffer:10*MiB};
const encode=['-v','error','-xerror','-nostdin','-threads','2'];

// Matching the average frame rate alone cannot detect variable time steps.
async function frameCount(ffprobe,src,fps){
 const {stdout,stderr}=await run(ffprobe,['-v','error',...mp4,'-select_streams','v:0',
  '-show_entries','frame=best_effort_timestamp_time','-of','json','-i',src.file],options);
 const {frames}=JSON.parse(stdout);
 if(stderr.trim()||src.fps!==fps||src.duration>maxSourceSeconds||!frames.length||
    frames.length!==Math.round(src.duration*fps)||
    frames.some((v,i)=>!(Math.abs(Number(v.best_effort_timestamp_time)*fps-i)<.01)))throw Error();
 return frames.length;
}

async function audioHash(ffmpeg,file){
 const {stdout}=await run(ffmpeg,[...encode,...mp4,'-i',file,'-map','0:a:0','-c:a','copy',
  '-f','hash','-hash','sha256','-'],options);
 if(!/^SHA256=[0-9a-f]{64}$/.test(stdout.trim()))throw Error();
 return stdout.trim().slice(7);
}

// One clip at a time limits decoder memory. Seek to a whole second, then
// trim by decoded frame index so a cut need not coincide with a keyframe.
async function segment(ffmpeg,dir,parts,src,from,count,fps){
 if(!count)return;
 const name='part'+parts.length+'.mp4';
 const seek=Math.floor(from/fps),offset=from-seek*fps;
 const filters=['trim=start_frame='+offset+':end_frame='+(offset+count),'setpts=PTS-STARTPTS','setsar=1','format=yuv420p'];
 await run(ffmpeg,[...encode,'-ss',String(seek),'-noautorotate',...mp4,'-i',src.file,
  '-map','0:v:0','-an','-vf',filters.join(','),'-r',String(fps),'-map_metadata','-1','-map_chapters','-1',
  '-c:v','libx264','-crf','16','-preset','veryfast','-bf','0','-threads','3','-maxrate','32M','-bufsize','32M',
  '-video_track_timescale',String(fps*1000),'-fs',String(Math.ceil((count/fps+1)*4*MiB)),join(dir,name)],options);
 parts.push('file '+name+'\nduration '+(count/fps).toFixed(9)+'\n');
}

export async function repairShots(ws,input,onStage=()=>{}){
 const parsed=repairSchema.safeParse(input);
 if(!parsed.success)throw Error('Choose a verified base export, fps and 1–40 replacement ranges using export IDs and integer frame numbers.');
 const {base,fps,replacements}=parsed.data;
 let cursor=0;
 for(const cut of replacements){
  if(cut.startFrame<cursor||cut.endFrame<=cut.startFrame||cut.endFrame>maxSourceSeconds*fps)
   throw Error('Use non-overlapping frame ranges in chronological order. The end frame is exclusive.');
  cursor=cut.endFrame;
 }
 const {ffprobe,ffmpeg}=tools();
 if(!ffprobe||!ffmpeg)throw Error('Install FFmpeg and FFprobe before repairing shots.');
 const release=acquire(ws);
 let dir,reason='Check available space and permissions for the export folder.';
 try{
  if(!lstatSync(ws.exports).isDirectory())throw Error();
  reason='The base or replacement export is missing, changed or unverified.';
  const original=source(ws,{id:base}),sources=replacements.map(r=>source(ws,r));
  reason='Free more disk space before editing. The original exports are unchanged.';
  const space=statfsSync(ws.exports);
  if(space.bavail*space.bsize<original.bytes+Math.max(...sources.map(s=>s.bytes))+128*MiB)throw Error();
  dir=mkdtempSync(join(ws.exports,'.repair-'));
  onStage('Repair · checking base');
  reason='Check the base export hash, constant fps, dimensions and AAC audio.';
  const src=await snapshot(dir,original,ffprobe);
  const {width,height,duration,audio}=src;
  if(width%2||height%2||src.audioCount>1||(audio&&
   !(audio.codec_name==='aac'&&Math.abs(+audio.start_time)<.08&&Math.abs(+audio.duration-duration)<.08)))throw Error();
  const frames=await frameCount(ffprobe,src,fps);
  const cues=src.subtitles[0]==='mov_text'?await readSubtitles(ffmpeg,src.file):[];
  const soundtrack=audio?await audioHash(ffmpeg,src.file):null;
  reason='The edit extends past the last frame of the base movie.';
  if(cursor>frames)throw Error();
  reason='Free more disk space for intermediate video and the new export.';
  if(space.bavail*space.bsize<original.bytes+Math.max(...sources.map(s=>s.bytes))+
    (2*(duration+2*replacements.length+1)*4+128)*MiB)throw Error();
  const stage=join(dir,'incoming'),dest=join(dir,'result'),parts=[],edits=[];
  mkdirSync(stage);mkdirSync(dest);
  cursor=0;
  for(const [i,cut] of replacements.entries()){
   const {id,startFrame,endFrame,sourceFrame=0}=cut,count=endFrame-startFrame;
   onStage('Repair · checking shot '+(i+1)+' / '+replacements.length);
   reason='Replacement '+(i+1)+' must be verified, match base dimensions and constant fps, and cover the requested frames.';
   const incoming=await snapshot(stage,sources[i],ffprobe);
   if(incoming.width!==width||incoming.height!==height||sourceFrame+count>await frameCount(ffprobe,incoming,fps))throw Error();
   reason='Could not encode interval '+(i+1)+'. The original exports are unchanged.';
   await segment(ffmpeg,dir,parts,src,cursor,startFrame-cursor,fps);
   await segment(ffmpeg,dir,parts,incoming,sourceFrame,count,fps);
   edits.push({id,startFrame,endFrame,sourceFrame,hash:incoming.hash,world:incoming.world});
   rmSync(incoming.file);
   cursor=endFrame;
  }
  reason='Could not assemble the repaired movie. Check FFmpeg and free space.';
  await segment(ffmpeg,dir,parts,src,cursor,frames-cursor,fps);
  writeFileSync(join(dir,'parts.txt'),parts.join(''));
  const file=join(dest,'movie.mp4');
  // Resolve relative part names inside the private folder, as in assembly.
  // A Windows drive letter in the list URL breaks older FFmpeg concat readers.
  await run(resolve(ffmpeg),[...encode,'-protocol_whitelist','file','-f','concat','-safe','1','-i','parts.txt',
   ...mp4,'-i',basename(src.file),'-map','0:v:0','-map','1:a:0?','-map','1:s?','-c','copy','-movflags','+faststart',
   '-map_metadata','-1','-map_chapters','-1','-fs',String(512*MiB),'result/movie.mp4'],{...options,cwd:dir});
  onStage('Repair · verifying timeline and original sound');
  reason='Repaired movie failed frame or audio validation. No new export saved.';
  const out=await probe(ffprobe,file);
  if(out.v.width!==width||out.v.height!==height||out.v.codec_name!=='h264'||out.v.pix_fmt!=='yuv420p'||
   await frameCount(ffprobe,{...out,file},fps)!==frames||Math.abs(out.duration-duration)>.001||
   out.audioCount!==src.audioCount||(audio&&(!(Math.abs(+out.audio.start_time-Number(audio.start_time))<.002&&
    Math.abs(+out.audio.duration-Number(audio.duration))<.002)||await audioHash(ffmpeg,file)!==soundtrack)))throw Error();
  reason='Repaired movie failed caption verification. No new export saved.';
  if(out.subtitles.join()!==src.subtitles.join()||
    (cues.length&&captionText(await readSubtitles(ffmpeg,file),'srt')!==captionText(cues,'srt')))throw Error();
  if(cues.length)for(const ext of ['srt','vtt'])
   writeFileSync(join(dest,'captions.'+ext),captionText(cues,ext),{flag:'wx',mode:0o600});
  const qa={captions:cues.length,hash:await checksum(file),frames,width,height,duration:out.duration,fps,bytes:lstatSync(file).size,
   codec:'h264',sound:!!audio,audioCodec:audio?.codec_name??null,audioHash:soundtrack,
   upscaled:src.upscaled||sources.some(s=>s.upscaled),
   warnings:['Video was re-encoded. Review each cut for continuity and sound sync.']};
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-repair-'+randomUUID().slice(0,10);
  const worlds=new Set([src.world,...edits.map(e=>e.world)]);
  if(worlds.has(null))qa.warnings.push('Some exports lack a world ID. Check character and location continuity.');
  if([...worlds].filter(Boolean).length>1)qa.warnings.push('Different world IDs. Verify this change of cast or setting is intentional.');
  const repair={base,baseHash:src.hash,baseWorld:src.world,world:worlds.size===1?src.world:null,fps,replacements:edits};
  const report={id,engine:'repair',passed:true,repair,synthetic:syntheticOrigin([src,...sources]),qa};
  reason='Could not save the new verified export.';
  writeFileSync(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
  const target=join(ws.exports,id);
  renameSync(dest,target);
  return {ok:true,id,synthetic:report.synthetic,url:'/exports/'+id+'/movie.mp4',file:join(target,'movie.mp4'),report:join(target,'report.json'),qa};
 }catch{throw Error(reason)}
 finally{try{if(dir)rmSync(dir,{recursive:true,force:true,maxRetries:3})}finally{release()}}
}
