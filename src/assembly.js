import {randomUUID} from 'node:crypto';
import {copyFile} from 'node:fs/promises';
import {appendFileSync,constants,lstatSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {z} from 'zod';
import {filmLayout} from './film.js';
import {checksum,isFinalBlack} from './quality.js';
import {run,tools} from './runtime.js';

const MiB=1024**2;
export const maxSourceSeconds=121;
export const exportId=z.string().max(160).regex(/^\d{8}T\d{9}Z-[a-z][a-z0-9-]+$/);
const sourceSelection=z.strictObject({ids:z.array(exportId).min(1).max(40)});
export const assemblySchema=z.strictObject({
 clips:z.array(z.strictObject({
  id:exportId,
  start:z.number().min(0).lt(maxSourceSeconds).optional(),
  duration:z.number().min(1).max(15)
 })).min(1).max(40),
 aspect:z.enum(['16:9','9:16']),
 fps:z.union([24,25,30,60].map(v=>z.literal(v))),
 resolution:z.enum(['720p','1080p','2160p'])
}).refine(({clips,fps})=>clips.every(({duration})=>Math.abs(duration*fps-Math.round(duration*fps))<1e-6),
 {message:'Choose clip lengths that end on a frame at the selected output rate.',path:['clips']});
export const mp4=['-protocol_whitelist','file','-f','mov','-enable_drefs','0','-use_absolute_path','0'];
const encoding=['-nostdin','-v','error','-xerror','-filter_threads','2'];
const options={windowsHide:true,timeout:600000,maxBuffer:MiB};

// Only expose known failure categories to Studio. FFprobe and filesystem
// diagnostics can contain absolute paths and untrusted media metadata.
class SourceError extends Error{
 constructor(reason,message,duration){
  super(message);
  this.reason=reason;
  this.duration=duration;
 }
}

export async function probe(ffprobe,file,count=false){
 const {stdout,stderr}=await run(ffprobe,['-v','error',...mp4,...(count?['-count_frames']:[]),
  '-show_entries','stream=codec_type,codec_name,pix_fmt,duration,width,height,color_transfer,color_primaries,avg_frame_rate,nb_read_frames,sample_rate,channels,start_time:format=duration,size',
  '-of','json','-i',file],options);
 if(stderr.trim())throw Error();
 const {streams,format}=JSON.parse(stdout);
 const videos=streams.filter(s=>s.codec_type==='video'),audio=streams.find(s=>s.codec_type==='audio');
 if(videos.length!==1)throw Error();
 const v=videos[0],[n,d]=v.avg_frame_rate.split('/').map(Number);
 const duration=Number(v.duration||format.duration),fps=n/d;
 if(Number.isFinite(duration)&&duration>maxSourceSeconds)throw new SourceError('duration',
  'The full source is '+duration+' s. The limit is '+maxSourceSeconds+' s. Trim the needed section in Film and export a new MP4.',duration);
 if(['arib-std-b67','smpte2084'].includes(v.color_transfer)||['bt2020','smpte432','smpte431'].includes(v.color_primaries))throw Error();
 if(!['h264','hevc','av1','vp9'].includes(v.codec_name)||!(v.width>0&&v.height>0&&Math.max(v.width,v.height)<=4096)
  ||!(fps>=1&&fps<=120&&duration>0&&Number.isFinite(duration)))throw Error();
 return {v,audio,duration,fps,format,audioCount:streams.filter(s=>s.codec_type==='audio').length};
}

export function source(ws,{id}){
 if(!exportId.safeParse(id).success||!lstatSync(ws.exports).isDirectory())throw Error();
 const folder=join(ws.exports,id),file=join(folder,'movie.mp4'),report=join(folder,'report.json');
 if(!lstatSync(folder).isDirectory())throw Error();
 const info=lstatSync(file),meta=lstatSync(report);
 if(!info.isFile()||!meta.isFile()||meta.size>MiB)throw Error();
 if(info.size>512*MiB)throw new SourceError('size','The source exceeds 512 MiB. Trim it in Film or choose a smaller MP4.');
 const r=JSON.parse(readFileSync(report,'utf8'));
 if(r.id!==id||r.passed!==true||typeof r.qa?.hash!=='string'||!/^[0-9a-f]{64}$/.test(r.qa.hash))throw Error();
 const world=r.world??r.story?.world??r.repair?.world;
 return {file,hash:r.qa.hash,bytes:info.size,synthetic:r.synthetic===true,upscaled:r.qa.upscaled===true,
  world:typeof world==='string'&&/^[0-9a-f]{64}$/.test(world)?world:null};
}

async function inspectSource(src,ffprobe){
 const info=lstatSync(src.file);
 if(!info.isFile()||info.size!==src.bytes||await checksum(src.file)!==src.hash)
  throw new SourceError('changed','The MP4 has changed since export. Choose a verified copy.');
 const {v,audio,duration,fps,audioCount}=await probe(ffprobe,src.file);
 return {...src,width:v.width,height:v.height,hasAudio:!!audio,duration,fps,audio,audioCount};
}

// Read-only check before starting a batch. Inspect each distinct selected
// export once, serially. Assembly still verifies its own private snapshots.
export async function checkSources(ws,input){
 const parsed=sourceSelection.safeParse(input);
 if(!parsed.success)throw Error('Choose 1–40 local MP4 export IDs.');
 const {ffmpeg,ffprobe}=tools();
 if(!ffmpeg||!ffprobe)throw Error('Install FFmpeg and FFprobe before assembling clips.');
 const issues=[];
 for(const id of new Set(parsed.data.ids)){
  let src;
  try{
   src=source(ws,{id});
   await inspectSource(src,ffprobe);
  }catch(error){
   if(error instanceof SourceError)issues.push({id,reason:error.reason,...(error.duration?{duration:error.duration}:{})});
   else issues.push({id,reason:src?'format':'unverified'});
  }
 }
 return {ok:issues.length===0,issues};
}

// Copy only one shot at a time. The decoder sees the same bytes we hashed,
// even when the user replaces a source file during a long render.
export async function snapshot(dir,src,ffprobe){
 const file=join(dir,'input.mp4');
 await copyFile(src.file,file,constants.COPYFILE_FICLONE|constants.COPYFILE_EXCL);
 return inspectSource({...src,file},ffprobe);
}

// Bound memory to a single decoder and encoder, even for a 40-shot edit.
// PCM is joined before AAC encoding so encoder priming never accumulates at cuts.
async function normalize(ffmpeg,dir,index,src,{aspect,resolution,fps,rate},duration,preserveBlack,start=0){
 // All supported rates divide 48 kHz. Derive sound and pictures from one integer clock.
 const frames=Math.round(duration*fps),samples=frames*(48000/fps);
 const name='shot'+index+'.mp4',pcm=join(dir,'shot'+index+'.pcm');
 const {filters}=filmLayout(src.width,src.height,{aspect,size:parseInt(resolution,10),look:'natural',fit:'contain'});
 // A verified black take may have sparse ±1 chroma rounding. Lanczos and
 // BT.709 conversion can turn it into non-black luma. Neutralize only that
 // frame's chroma before scaling and encode it independently of the scene.
 const last='eq(n,'+(frames-1)+')';
 // Seek with a short lead-in so a cut inside the final source frame can
 // still hold it. Count audio samples and video timestamps from that seek.
 const seek=Math.max(0,Math.floor(start)-1),offset=start-seek;
 const pad='tpad=stop_mode=clone:stop_duration='+duration;
 const picture=start?[pad,'setpts=PTS-'+offset.toFixed(6)+'/TB','fps='+fps+':start_time=0']
  :['setpts=PTS-STARTPTS','fps='+fps,pad];
 const vf=[...picture,
  'trim=end_frame='+frames,...(preserveBlack?["hue=s=0:enable='"+last+"'"]:[]),...filters,'format=yuv420p'];
 const af=['aresample=48000:async=1:first_pts=0',
  ...(start?['atrim=start_sample='+Math.round(offset*48000),'asetpts=PTS-STARTPTS']:[]),
  'apad=pad_len='+samples,'atrim=end_sample='+samples];
 const audio=src.hasAudio?['-map','0:a:0','-af',af.join(','),'-ar','48000','-ac','2','-f','s16le',pcm]:[];
 await run(ffmpeg,[...encoding,'-threads','2',...(seek?['-ss',String(seek)]:[]),'-t',String(duration+offset),...mp4,'-i',src.file,
  '-map','0:v:0','-vf',vf.join(','),'-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1','-colorspace','bt709','-color_range','tv',
  '-c:v','libx264','-crf','18','-preset','veryfast','-threads','3','-bf','0','-maxrate',rate+'M','-bufsize',rate+'M',
  ...(preserveBlack?['-force_key_frames','expr:'+last]:[]),
  '-video_track_timescale','90000','-fs',String((duration+1)*rate*MiB/8+MiB),join(dir,name),...audio],options);
 const data=src.hasAudio?readFileSync(pcm):Buffer.alloc(samples*4);
 if(data.length!==samples*4)throw Error();
 appendFileSync(join(dir,'mix.pcm'),data);
 if(src.hasAudio)rmSync(pcm);
 return 'file '+name+'\nduration '+duration+'\n';
}

async function verify(ffprobe,file,target,duration,clips){
 const {v,audio,fps,duration:seconds,format}=await probe(ffprobe,file,true);
 const frames=Number(v.nb_read_frames),bytes=Number(format.size);
 if(v.codec_name!=='h264'||v.pix_fmt!=='yuv420p'||v.width!==target.width||v.height!==target.height||
  fps!==target.fps||frames!==Math.round(duration*fps)||Math.abs(seconds-duration)>1e-6||Number(v.start_time)!==0||
  audio?.codec_name!=='aac'||Number(audio.sample_rate)!==48000||audio.channels!==2||
  !(Math.abs(Number(audio.start_time))<.03&&Math.abs(Number(audio.duration)-duration)<.03&&
    Math.abs(Number(format.duration)-duration)<.03&&bytes===lstatSync(file).size))throw Error();
 const upscaled=clips.some(c=>c.upscaled),warnings=[];
 if(upscaled)warnings.push('Upscaled footage. Output dimensions do not imply native source detail.');
 if(clips.some(c=>c.sourceDuration-(c.start??0)<c.duration-1/fps))warnings.push('Short shots hold their final frame until the next cut. Missing audio becomes silence.');
 if(clips.some(c=>c.sourceDuration-(c.start??0)>c.duration+1/fps))warnings.push('Longer shots are trimmed to their assigned time.');
 if(clips.some(c=>!c.hasAudio))warnings.push('Shots without audio use silence.');
 return {width:v.width,height:v.height,fps,duration:seconds,frames,bytes,codec:v.codec_name,
  sound:clips.some(c=>c.hasAudio),audioCodec:audio.codec_name,upscaled,warnings,hash:await checksum(file)};
}

export async function assemble(ws,input,onStage=()=>{},{expectFinalBlack=false}={}){
 const parsed=assemblySchema.safeParse(input);
 if(!parsed.success)throw Error('Choose 1–40 verified MP4 exports, 1–15 frame-aligned seconds each, with supported aspect, resolution and frame rate. Each optional start must be at least 0 and under '+maxSourceSeconds+' seconds.');
 const {clips,aspect,fps,resolution}=parsed.data;
 const duration=clips.reduce((sum,c)=>sum+Math.round(c.duration*fps),0)/fps;
 if(duration>120)throw Error('The edit must be 120 seconds or shorter.');
 const {ffmpeg,ffprobe}=tools();
 if(!ffmpeg||!ffprobe)throw Error('Install FFmpeg and FFprobe before assembling clips.');
 const short=parseInt(resolution,10),long=short*16/9;
 const [width,height]=aspect==='16:9'?[long,short]:[short,long];
 const rate={'720p':12,'1080p':24,'2160p':64}[resolution];
 const target={width,height,fps,rate,aspect,resolution};
 let dir,reason='Check local storage and free space for the edit.';
 try{
  if(!lstatSync(ws.exports).isDirectory())throw Error();
  onStage('MP4 · checking sources');
  const unverified=i=>error=>error instanceof SourceError&&error.reason!=='changed'
   ?'Clip '+(i+1)+' ('+clips[i].id+'). '+error.message
   :'Clip '+(i+1)+' is missing, changed or unverified ('+clips[i].id+'). Choose a verified local SDR MP4 export.';
  const sources=clips.map((clip,i)=>{reason=unverified(i);return source(ws,clip)});
  // Reserve space for one source snapshot, intermediates, PCM and the final MP4.
  reason='Check local storage and free space for the edit.';
  const stat=statfsSync(ws.exports);
  const budget=((duration+clips.length)*rate/8+clips.length+duration*.25+8)*MiB;
  if(stat.bavail*stat.bsize<budget*2+Math.max(...sources.map(s=>s.bytes))+128*MiB)throw Error();
  dir=mkdtempSync(join(ws.exports,'.assembly-'));
  const edits=[];
  let list='';
  for(const [i,clip] of clips.entries()){
   reason=unverified(i);
   onStage('MP4 · clip '+(i+1)+' / '+clips.length);
   const src=await snapshot(dir,sources[i],ffprobe);
   if((clip.start??0)>=src.duration){
    reason='Clip '+(i+1)+' must start before the end of its source ('+src.duration+' s).';
    throw Error();
   }
   const frames=Math.round(clip.duration*fps);
   const firstFrame=edits.at(-1)?.endFrameExclusive??0;
   edits.push({...clip,firstFrame,endFrameExclusive:firstFrame+frames,hash:src.hash,sourceDuration:src.duration,hasAudio:src.hasAudio,
    upscaled:src.upscaled||(src.width<width&&src.height<height)});
   reason='Could not prepare clip '+(i+1)+'. Check its video and audio tracks and available disk space.';
   const preserveBlack=expectFinalBlack&&i===clips.length-1;
   if(preserveBlack&&(clip.start||src.fps!==fps||Math.abs(src.duration*fps-frames)>.5||
    !await isFinalBlack(src.file,ffmpeg,frames,src.width,src.height))){
    reason='Requested cut to black missing on the last frame.';
    throw Error();
   }
   list+=await normalize(ffmpeg,dir,i,src,target,frames/fps,preserveBlack,clip.start);
   rmSync(src.file);
  }
  reason='Could not write the edit list. Check local disk space and permissions.';
  onStage('MP4 · joining clips');
  const output=join(dir,'result'),file=join(output,'movie.mp4');
  mkdirSync(output);
  writeFileSync(join(dir,'cuts.txt'),list);
  // Older Windows concat demuxers resolve shot names against the list URL.
  // Keep drive letters and backslashes out of that URL and all media arguments.
  reason='Could not join the clips. Check free space and FFmpeg support for concat and AAC encoding.';
  await run(resolve(ffmpeg),[...encoding,'-protocol_whitelist','file','-f','concat','-safe','1','-i','cuts.txt',
   '-f','s16le','-ar','48000','-ac','2','-i','mix.pcm','-map','0:v:0','-map','1:a:0',
   '-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','-fs',String(budget),'result/movie.mp4'],{...options,cwd:dir});
  onStage('MP4 · verifying frames and sound');
  reason='The edit did not pass frame or audio verification. Original clips are unchanged.';
  const qa=await verify(ffprobe,file,target,duration,edits);
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-assembly-'+randomUUID().slice(0,10);
  const report={id,passed:true,synthetic:sources.some(c=>c.synthetic),assembly:{clips:edits,aspect,fps,resolution},qa};
  reason='Could not save the verified edit. Check local disk space and permissions.';
  writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600,flag:'wx'});
  renameSync(output,join(ws.exports,id));
  return {id,url:'/exports/'+id+'/movie.mp4',qa};
 }catch(error){throw Error(typeof reason==='function'?reason(error):reason)}
 finally{if(dir)rmSync(dir,{recursive:true,force:true,maxRetries:3})}
}
