// Local post-production accepts immutable workspace IDs, never filenames or URLs.
import {copyFileSync,mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {z} from 'zod';
import {exportId,mp4,probe,snapshot,source} from './assembly.js';
import {captionText,ms,orderedCues,readSubtitles} from './captions.js';
import {checksum} from './quality.js';
import {tools,run} from './runtime.js';
import {assertClaims} from './claim-guard.js';
import {openDialogue} from './dialogue.js';

export {captionText} from './captions.js';
export const captionsSchema=z.strictObject({id:exportId,cues:orderedCues.min(1)});
export const mixSchema=z.strictObject({id:exportId,dialogueId:z.string().regex(/^\d{8}T\d{9}Z-dialogue-[a-z][a-z0-9-]{0,39}-[0-9a-f]{8}$/),
 wavHash:z.string().regex(/^[a-f0-9]{64}$/),
 startMs:ms.default(0),bedGain:z.number().min(0).max(1).default(.18)});
export const meterSchema=z.strictObject({id:exportId});
const options={windowsHide:true,timeout:600000,maxBuffer:2**20};
const key=kind=>new Date().toISOString().replace(/[-:.]/g,'')+'-'+kind+'-'+randomUUID().slice(0,12);
const save=(path,data)=>writeFileSync(path,data,{mode:0o600,flag:'wx'});

export async function withMovie(ws,id,action){
 const {ffmpeg,ffprobe}=tools();
 if(!ffmpeg||!ffprobe)throw Error('FFmpeg and FFprobe are required.');
 const original=source(ws,{id});
 const dir=mkdtempSync(join(ws.exports,'.sound-'));
 try{
  const clip=await snapshot(dir,original,ffprobe);
  return await action({dir,clip,ffmpeg,ffprobe});
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:3})}
}

async function meter(ffmpeg,file){
 const {stderr}=await run(ffmpeg,['-hide_banner','-nostdin','-nostats',...mp4,'-i',file,'-map','0:a:0','-vn',
  '-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],options);
 const data=JSON.parse(stderr.match(/\{\s*"input_i"[^}]*\}/)?.[0]??'{}');
 const values=[data.input_i,data.input_tp,data.input_lra].map(Number);
 if(!values.every(Number.isFinite))throw Error('No finite loudness reading. Check for silence or very short audio.');
 const [integratedLUFS,truePeakDbTP,rangeLU]=values;
 return {integratedLUFS,truePeakDbTP,rangeLU};
}
export async function measureLoudness(ws,input){
 const {id}=meterSchema.parse(input);
 return withMovie(ws,id,async({clip,ffmpeg})=>{
  if(clip.audioCount!==1)throw Error('Choose an export with one audio track.');
  return {id,sha256:clip.hash,...await meter(ffmpeg,clip.file)};
 });
}

export async function exportCaptions(ws,input){
 const data=captionsSchema.parse(input);
 assertClaims(data);
 const {cues}=data;
 return withMovie(ws,data.id,async({dir,clip})=>{
  if(cues.at(-1).endMs>Math.round(clip.duration*1000))throw Error('Captions must fit the film.');
  const result=join(dir,'text');
  mkdirSync(result,{mode:0o700});
  const id='captions-'+randomUUID(),root=join(ws.exports,id);
  for(const ext of ['srt','vtt'])save(join(result,'captions.'+ext),captionText(cues,ext));
  renameSync(result,root);
  return {id,sourceSha256:clip.hash,count:cues.length,srt:join(root,'captions.srt'),vtt:join(root,'captions.vtt'),
   review:'User-timed sidecars. Review reading speed, speaker names and sound cues.'};
 });
}

// Insert silence as a finite stream, so narration near the end of a long
// film does not allocate a full-length stereo delay buffer for each take.
export function timedAudio(index,startMs,samples){
 const stereo='aformat=sample_fmts=fltp:channel_layouts=stereo';
 const take='['+index+':a:0]aresample=48000:async=1:first_pts=0,'+stereo;
 const lead='anullsrc=r=48000:cl=stereo,'+stereo+',atrim=end_sample='+startMs*48+'[lead'+index+'];';
 const delayed=startMs?lead+take+'[take'+index+'];[lead'+index+'][take'+index+']concat=n=2:v=0:a=1':take;
 return delayed+',apad=pad_len='+samples+',atrim=end_sample='+samples;
}

export async function mixNarration(ws,input){
 const data=mixSchema.parse(input);
 const {wav:recording,report:take}=await openDialogue(ws,data.dialogueId);
 if(data.wavHash!==take.wavHash)throw Error('Recording changed. Listen again before approval.');
 return withMovie(ws,data.id,async({dir,clip,ffmpeg,ffprobe})=>{
  if(clip.audioCount>1)throw Error('Choose a film with at most one audio track.');
  if(take.frames/take.fps+data.startMs/1000>clip.duration)throw Error('Narration does not fit. Shorten the line or move it earlier.');
  const wav=join(dir,'narration.wav');
  copyFileSync(recording,wav);
  if(await checksum(wav)!==take.wavHash)throw Error('Changed narration.');
  const id=key('narration'),result=join(dir,'result'),movie=join(result,'movie.mp4');
  mkdirSync(result,{mode:0o700});
  const samples=Math.round(clip.duration*48000);
  // Feed the limiter an additional millisecond to compensate its lookahead.
  const bed=clip.hasAudio&&data.bedGain>0;
  // Peak-safe weights even with older amix builds that lack normalize=0.
  const filter=timedAudio(1,data.startMs,samples+48)+(bed?
   ',volume=1.5[n];'+timedAudio(0,0,samples+48)+',volume='+2*data.bedGain+'[b];[b][n]amix=inputs=2:duration=first,' : ',volume=0.75,')+
   'alimiter=limit=0.85:attack=1:release=40:level=false,atrim=start_sample=48:end_sample='+(samples+48)+',asetpts=PTS-STARTPTS[mix]';
  const cues=clip.subtitles[0]==='mov_text'?await readSubtitles(ffmpeg,clip.file):[];
  if(cues.length)for(const ext of ['srt','vtt'])save(join(result,'captions.'+ext),captionText(cues,ext));
  await run(ffmpeg,['-hide_banner','-nostdin','-v','error','-xerror',...mp4,'-i',clip.file,
   '-protocol_whitelist','file','-f','wav','-i',wav,'-filter_complex',filter,'-map','0:v:0','-map','[mix]','-map','0:s?','-c:s','copy',
   '-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1','-c:v','copy','-c:a','aac','-b:a','192k',
   '-ar','48000','-ac','2','-movflags','+faststart',movie],options);
  const before=await probe(ffprobe,clip.file,true);
  const {audio,v,duration,fps,format,subtitles}=await probe(ffprobe,movie,true);
  if(subtitles.join()!==clip.subtitles.join()||
    (cues.length&&captionText(await readSubtitles(ffmpeg,movie),'srt')!==captionText(cues,'srt')))
   throw Error('Narration output caption mismatch.');
  if(!audio||audio.codec_name!=='aac'||+audio.sample_rate!==48000||audio.channels!==2||
   !(Math.abs(+audio.duration-duration)<.08)||!(Math.abs(+audio.start_time-Number(v.start_time))<.08)||
   Math.abs(duration-clip.duration)>.01||!(+v.nb_read_frames>0)||v.nb_read_frames!==before.v.nb_read_frames||
   v.width!==clip.width||v.height!==clip.height||Math.abs(fps-clip.fps)>.01)throw Error('Narration output timing mismatch.');
  const qa={hash:await checksum(movie),frames:+v.nb_read_frames,width:v.width,height:v.height,fps,duration,
   bytes:+format.size,codec:v.codec_name,captions:cues.length,sound:await meter(ffmpeg,movie),upscaled:clip.upscaled};
  const report={id,passed:true,synthetic:clip.synthetic,world:clip.world,narration:{...data,videoHash:clip.hash,voiceHash:take.wavHash},qa};
  save(join(result,'report.json'),JSON.stringify(report,null,2)+'\n');
  renameSync(result,join(ws.exports,id));
  return {id,file:join(ws.exports,id,'movie.mp4'),url:'/exports/'+id+'/movie.mp4',qa,
   synthetic:clip.synthetic,
   ...(cues.length?{srt:join(ws.exports,id,'captions.srt'),vtt:join(ws.exports,id,'captions.vtt')}:{}),
   review:'Recorded narration. Verify permission, sync and balance before delivery.'};
 });
}
