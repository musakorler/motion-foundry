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
export async function inspect(movie,p,{ffmpeg,ffprobe},{allowStill=false}={}){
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
 let held=0,longest=0,changes=0;
 for(let i=0;i<buffer.length;i+=stride){
  const frame=buffer.subarray(i,i+stride);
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
 return {hash:await checksum(movie),frames,fps:num/den,width:v.width,height:v.height,duration:+v.duration,codec:v.codec_name,bytes:+format.size,
  contrast:+contrast(p.background,p.ink).toFixed(2),sound,warnings,review:'Technical checks only. Inspect typography, factual accuracy and audio before sharing.'};
}
