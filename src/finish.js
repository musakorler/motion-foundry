// Offline final mix. Only private snapshots reach FFmpeg. Picture packets are copied.
import {createHash,randomUUID} from 'node:crypto';
import {closeSync,constants,fstatSync,lstatSync,mkdirSync,openSync,readSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {exportId,maxSourceSeconds,mp4,probe} from './assembly.js';
import {captionText,withMovie} from './audio-post.js';
import {assertClaims} from './claim-guard.js';
import {presetSamples} from './finish-presets.js';
import {parseFinishAudio,maxFinishBytes} from './finish-audio.js';
import {checksum} from './quality.js';
import {run} from './runtime.js';

const ms=z.int().min(0).max(maxSourceSeconds*1000);
const track=z.strictObject({
 kind:z.enum(['voice','effect']),sound:z.enum(['upload','whoosh','click','impact']),
 audioHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),startMs:ms,gain:z.number().min(0).max(2)
}).refine(t=>t.sound==='upload'?!!t.audioHash:t.kind==='effect'&&t.audioHash===undefined,
 'Supply a recording hash for uploads. Voices require uploads.');
const cue=z.strictObject({startMs:ms,endMs:ms,text:z.string().trim().min(1).max(240)
 .refine(text=>{
  const lines=text.split(/\r?\n/);
  return lines.length<=2&&lines.every(s=>s&&s===s.trim()&&!/[<>{}\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]|\\[Nnh]/u.test(s));
 },'Use one or two plain text lines.')});
export const finishSchema=z.strictObject({
 id:exportId,bedGain:z.number().min(0).max(1).default(1),
 tracks:z.array(track).max(12).default([]),cues:z.array(cue).max(240).default([])
}).refine(d=>d.tracks.length||d.cues.length||d.bedGain!==1,'Choose at least one edit.')
 .refine(d=>d.cues.every((c,i)=>c.endMs>c.startMs&&(!i||c.startMs>=d.cues[i-1].endMs)),
  'Order captions by time, without overlaps.');

const opts={windowsHide:true,timeout:600000,maxBuffer:1024**2};
const save=(file,bytes)=>writeFileSync(file,bytes,{flag:'wx',mode:0o600});
const base=['-hide_banner','-nostdin','-v','error','-xerror'];

function recording(ws,hash){
 const dir=join(ws.state,'finish-audio'),file=join(dir,hash+'.wav');
 if(!lstatSync(ws.state).isDirectory()||!lstatSync(dir).isDirectory())throw Error('Invalid audio directory.');
 const entry=lstatSync(file);
 if(!entry.isFile()||entry.nlink!==1||entry.size>maxFinishBytes)throw Error('Invalid recording.');
 const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
 try{
  const info=fstatSync(fd);
  if(!info.isFile()||info.dev!==entry.dev||info.ino!==entry.ino||info.size!==entry.size)throw Error('Recording changed.');
  const bytes=Buffer.alloc(info.size);
  for(let i=0;i<bytes.length;){
   const n=readSync(fd,bytes,i,bytes.length-i,i);
   if(!n)throw Error('Incomplete recording.');
   i+=n;
  }
  if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Recording changed.');
  const {rate,duration,start,samples}=parseFinishAudio(bytes);
  return {rate,duration,pcm:bytes.subarray(start,start+samples*2)};
 }finally{closeSync(fd)}
}

function effect(sound){
 const samples=presetSamples(sound),pcm=Buffer.alloc(samples.length*2);
 for(let i=0;i<samples.length;i++)pcm.writeInt16LE(samples[i],i*2);
 return {rate:48000,duration:samples.length/48000,pcm};
}

function mixInputs(ws,dir,clip,{tracks,bedGain},args){
 const inputs=[];
 if(clip.hasAudio&&(bedGain>0||!tracks.length))inputs.push({index:0,gain:bedGain,startMs:0});
 for(const [i,track] of tracks.entries()){
  const {startMs,gain,sound,audioHash}=track;
  const {rate,duration,pcm}=sound==='upload'?recording(ws,audioHash):effect(sound);
  if(startMs>=clip.duration*1000||startMs+duration*1000>clip.duration*1000+50.00001)
   throw Error('Audio track '+(i+1)+' does not fit the film.');
  const file=join(dir,'take'+i+'.pcm');
  save(file,pcm);
  args.push('-protocol_whitelist','file','-f','s16le','-ar',String(rate),'-ac','1','-i',file);
  inputs.push({index:i+1,gain,startMs});
 }
 // All inputs span the same sample range, including the limiter lookahead.
 // Undo amix's default 1/N scaling for compatibility with older FFmpeg builds.
 const samples=Math.round(clip.duration*48000),n=inputs.length;
 const chain=inputs.map(({index,gain,startMs},i)=>
  '['+index+':a:0]aresample=48000:async=1:first_pts=0,aformat=sample_fmts=fltp:channel_layouts=stereo,'+
  'adelay='+startMs+'|'+startMs+',apad=pad_len='+(samples+48)+',atrim=end_sample='+(samples+48)+
  ',volume='+(n*gain)+'[a'+i+']');
 chain.push(inputs.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+n+':duration=first,'+
  'alimiter=limit=0.85:attack=1:release=40:level=false,atrim=start_sample=48:end_sample='+(samples+48)+
  ',asetpts=PTS-STARTPTS[mix]');
 args.push('-filter_complex_threads','2','-filter_complex',chain.join(';'));
}

// Older FFmpeg mov_text decoders wrap each plain cue in their default font.
// Remove only that exact wrapper. Keep timestamps and content checks strict.
export function plainSubtitles(stdout){
 return stdout.replace(/\r\n/g,'\n').trim()
  .replace(/^<font face="Serif" size="18">([^<>\n]+(?:\n[^<>\n]+)?)<\/font>$/gm,'$1');
}

async function readSubtitles(ffmpeg,file){
 const {stdout}=await run(ffmpeg,[...base,...mp4,'-i',file,'-map','0:s:0','-f','srt','pipe:1'],opts);
 return plainSubtitles(stdout);
}

// Rebuild sidecars from the verified MP4 rather than trusting mutable adjacent files.
async function inheritedCues(ffmpeg,ffprobe,file){
 const {stdout}=await run(ffprobe,['-v','error',...mp4,'-select_streams','s:0',
  '-show_entries','stream=codec_name','-of','json','-i',file],opts);
 if(JSON.parse(stdout).streams[0]?.codec_name!=='mov_text')return [];
 const text=await readSubtitles(ffmpeg,file);
 const millis=time=>Date.parse('1970-01-01T'+time.replace(',','.')+'Z');
 return text.split('\n\n').map(block=>{
  const [,times,...lines]=block.split('\n');
  const [start,end]=times.split(' --> ');
  return {startMs:millis(start),endMs:millis(end),text:lines.join('\n')};
 });
}

async function verify(ffmpeg,ffprobe,clip,movie,mix,cues){
 const before=await probe(ffprobe,clip.file,true);
 const {audio,audioCount,v,duration,fps,format}=await probe(ffprobe,movie,true);
 if(!(Number(v.nb_read_frames)>0)||v.nb_read_frames!==before.v.nb_read_frames||v.codec_name!==before.v.codec_name||
   v.width!==clip.width||v.height!==clip.height||Math.abs(duration-clip.duration)>.01||Math.abs(fps-clip.fps)>.01)
  throw Error('Picture verification failed.');
 if(audioCount!==(mix?1:clip.audioCount)||(audio&&!(Number(audio.nb_read_frames)>0))||
   (mix&&(audio.codec_name!=='aac'||+audio.sample_rate!==48000||audio.channels!==2||
    !(Math.abs(audio.duration-duration)<.08)||!(Math.abs(audio.start_time-v.start_time)<.08)))||
   (!mix&&audio&&audio.codec_name!==clip.audio.codec_name))throw Error('Sound verification failed.');
 if(cues.length&&await readSubtitles(ffmpeg,movie)!==captionText(cues,'srt').trim())
  throw Error('Caption verification failed.');
 return {frames:+v.nb_read_frames,width:v.width,height:v.height,fps,duration,codec:v.codec_name,
  bytes:+format.size,hash:await checksum(movie),upscaled:clip.upscaled,audio:audio?.codec_name??null,captions:cues.length};
}

export async function finishMovie(ws,input,onStage=()=>{}){
 const data=finishSchema.parse(input);
 const {tracks,bedGain}=data;
 for(const cue of data.cues)cue.text=cue.text.replace(/\r\n/g,'\n');
 assertClaims({cues:data.cues});
 onStage('MP4 · checking source');
 return withMovie(ws,data.id,async({dir,clip,ffmpeg,ffprobe})=>{
  if(clip.audioCount>1)throw Error('Choose an MP4 with at most one audio track.');
  const cues=data.cues.length?data.cues:finishSchema.parse({...data,cues:await inheritedCues(ffmpeg,ffprobe,clip.file)}).cues;
  if(cues.some(c=>c.endMs>Math.round(clip.duration*1000)))throw Error('Captions must fit the film.');
  const mix=tracks.length>0||bedGain!==1;
  if(mix&&!tracks.length&&!clip.hasAudio)throw Error('There is no soundtrack to adjust.');
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-finish-'+randomUUID().slice(0,12);
  const result=join(dir,'result'),movie=join(result,'movie.mp4'),root=join(ws.exports,id);
  mkdirSync(result,{mode:0o700});
  const args=[...base,...mp4,'-i',clip.file];
  if(mix){
   onStage('MP4 · preparing audio');
   mixInputs(ws,dir,clip,data,args);
  }
  if(cues.length){
   for(const ext of ['srt','vtt'])save(join(result,'captions.'+ext),captionText(cues,ext));
   if(data.cues.length)args.push('-protocol_whitelist','file','-f','srt','-i',join(result,'captions.srt'));
  }
  onStage('MP4 · copying picture and writing tracks');
  await run(ffmpeg,[...args,'-map','0:v:0','-c:v','copy',
   ...(mix?['-map','[mix]','-c:a','aac','-b:a','192k','-ar','48000','-ac','2']:['-map','0:a?','-c:a','copy']),
   ...(data.cues.length?['-map',(tracks.length+1)+':s:0','-c:s','mov_text','-disposition:s:0','default']:
    ['-map','0:s?','-c:s','copy']),
   '-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1','-movflags','+faststart',movie],opts);
  onStage('MP4 · verifying frames, sound and captions');
  const qa=await verify(ffmpeg,ffprobe,clip,movie,mix,cues);
  const report={id,engine:'finish',passed:true,world:clip.world,synthetic:clip.synthetic,finish:{...data,cues,sourceHash:clip.hash},qa};
  save(join(result,'report.json'),JSON.stringify(report,null,2)+'\n');
  renameSync(result,root);
  return {id,url:'/exports/'+id+'/movie.mp4',file:join(root,'movie.mp4'),qa,synthetic:clip.synthetic,
   ...(cues.length?{srt:join(root,'captions.srt'),vtt:join(root,'captions.vtt')}:{})};
 });
}
