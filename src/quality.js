import {edgeReview} from './edge-review.js';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {run} from './runtime.js';
import {contrast} from './projects.js';
// Older bundled binaries predate -fps_mode, newer ones removed -vsync.
export async function framePassthrough(ffmpeg){
 const {stdout}=await run(ffmpeg,['-version'],{timeout:15000});
 const major=Number(stdout.match(/ffmpeg version n?(\d+)\./)?.[1]);
 return major>=6?['-fps_mode','passthrough']:['-vsync','0'];
}
export async function checksum(file){
 const digest=createHash('sha256');
 for await(const chunk of createReadStream(file))digest.update(chunk);
 return digest.digest('hex');
}
// A grayscale thumbnail cannot distinguish a black cut from a dark colour,
// a tiny logo or a low-contrast frame. Decode the exact last frame at full
// size in a known range, preserving both chroma planes.
export async function isFinalBlack(movie,ffmpeg,frames,width,height){
 const bytes=width*height*3;
 if(!Number.isSafeInteger(frames)||frames<2||!(bytes>0&&bytes<=4096*4096*3))return false;
 const {stdout}=await run(ffmpeg,['-v','error','-nostdin','-xerror','-protocol_whitelist','file','-f','mov',
  '-enable_drefs','0','-use_absolute_path','0','-i',movie,'-map','0:v:0','-an',
  '-vf',"select='eq(n,"+(frames-1)+")',scale=in_range=auto:out_range=tv,format=yuv444p",'-frames:v','1','-f','rawvideo','pipe:1'],
  {encoding:'buffer',maxBuffer:Math.max(bytes,1024*1024),timeout:600000});
 if(stdout.length!==bytes)return false;
 // Black is Y=16, U=V=128. H.264 can leave sparse ±1 chroma rounding
 // even in a solid black cut. Never accept a whole frame with a tint.
 const pixels=width*height;
 let rounding=0;
 for(let i=0;i<pixels;i++){
  if(stdout[i]!==16)return false;
  const u=Math.abs(stdout[i+pixels]-128),v=Math.abs(stdout[i+2*pixels]-128);
  if(u>1||v>1||((u||v)&&++rounding>pixels*.01))return false;
 }
 return true;
}
export async function inspect(movie,p,{ffmpeg,ffprobe},{allowStill=false,expectFinalBlack=false,intro=false,outro=false}={}){
 const {stdout}=await run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',movie]);
 const {streams,format}=JSON.parse(stdout),v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio');
 const frames=Math.round(p.fps*p.duration);
 if(!v||v.width!==p.width||v.height!==p.height||v.codec_name!=='h264'||v.pix_fmt!=='yuv420p')throw Error('Invalid video dimensions or encoding');
 const [num,den]=v.avg_frame_rate.split('/').map(Number);
 if(num/den!==p.fps || Math.abs(+v.duration-p.duration)>.5/p.fps || Math.abs(+format.duration-p.duration)>.1)throw Error('Timeline mismatch');
 if(!!a!==p.audio || (a && (a.channels!==2||a.codec_name!=='aac'||+a.sample_rate!==48000||Math.abs(+a.duration-p.duration)>.08||Math.abs(+a.start_time-Number(v.start_time))>.08)))throw Error('Audio sync or layout mismatch');
 const args=['-v','error','-xerror','-nostdin','-i',movie,'-map','0:v:0','-vf','scale=64:36:flags=area,format=gray',...await framePassthrough(ffmpeg),'-f','rawvideo','pipe:1'];
 const {stdout:buffer}=await run(ffmpeg,args,{encoding:'buffer',maxBuffer:(frames+1)*64*36,timeout:600000});
 const stride=64*36;
 if(buffer.length!==stride*frames)throw Error('Unexpected frame count after decode');
 const edges=edgeReview(buffer,p.fps,{intro,outro,expectFinalBlack});
 let held=0,longest=0,changes=0;
 for(let i=0;i<buffer.length;i+=stride){
  if(i<edges.opening*stride||i>=buffer.length-edges.closing*stride)continue;
  const frame=buffer.subarray(i,i+stride);
  if(expectFinalBlack&&i===buffer.length-stride){
   if(!await isFinalBlack(movie,ffmpeg,frames,v.width,v.height))throw Error('Requested cut to black missing on the last frame.');
   continue; // The requested cut must not count as animation.
  }
  let lo=255,hi=0;
  for(const n of frame){if(n<lo)lo=n;if(n>hi)hi=n}
  if(hi-lo<6)throw Error('Blank frame at '+i/stride);
  if(i&&frame.equals(buffer.subarray(i-stride,i))){held++;longest=Math.max(longest,held)}
  else{held=0;changes++}
 }
 if(changes<3&&!allowStill)throw Error('No visible animation');
 let sound=null;
 if(a){
  const {stderr}=await run(ffmpeg,['-nostdin','-hide_banner','-xerror','-i',movie,'-vn','-af','volumedetect','-f','null','-']);
  const level=name=>Number(stderr.match(new RegExp(name+'_volume: ([-.0-9]+) dB'))?.[1]);
  sound={meanDb:level('mean'),peakDb:level('max')};
  if(!(sound.meanDb > -50 && sound.peakDb < -.1))throw Error('Audio is silent or too hot');
 }
 const warnings=longest/p.fps>1.5?['Review still segment of '+(longest/p.fps).toFixed(2)+'s']:[];
 if(edges.frames)warnings.push('Review black edges · '+edges.opening+' opening, '+edges.closing+' closing frames.');
 if(expectFinalBlack)warnings.push('Review the requested one-frame cut to black.');
 return {hash:await checksum(movie),frames,fps:num/den,width:v.width,height:v.height,duration:+v.duration,codec:v.codec_name,bytes:+format.size,
  ...(edges.frames?{blackEdges:edges,humanReviewRequired:true}:{}),
  ...(expectFinalBlack?{finalFrameBlack:true,humanReviewRequired:true}:{}),
  contrast:+contrast(p.background,p.ink).toFixed(2),sound,warnings,review:'Technical checks only. Inspect typography, factual accuracy and audio before sharing.'};
}
