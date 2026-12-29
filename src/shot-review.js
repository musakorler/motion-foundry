import {edgeReview} from './edge-review.js';
import {framePassthrough,isFinalBlack} from './quality.js';
import {join,resolve} from 'node:path';
import {lstatSync} from 'node:fs';
import {run} from './runtime.js';
import {maxSourceSeconds,mp4 as input} from './media-limits.js';
const size=64*36;
export function assessFrames(data,ends,fps){
 return measure(data,ends,fps);
}
function measure(data,ends,fps,finalFrameBlack,edges={opening:0,closing:0}){
 const shots=[];
 let start=0;
 for(const end of ends){
  const a=Math.round(start*fps),b=Math.round(end*fps),n=b-a;
  if(!(n>=1&&b<=data.length/size))throw Error('Check cut times and frame count.');
  let darkest=255,brightest=0,motion=0,hold=0,maxHold=0,blank=0,high=0;
  const closing=shots.length===ends.length-1&&finalFrameBlack!==undefined;
  // A verified editorial cut must not rescue an otherwise motionless shot.
  const first=Math.max(a,edges.opening),last=Math.min(b-(closing&&finalFrameBlack?1:0),data.length/size-edges.closing);
  const measured=Math.max(0,last-first);
  if(!measured)blank=n;
  for(let i=first;i<last;i++){
   let sum=0,lo=255,hi=0,change=0;
   for(let k=i*size;k<(i+1)*size;k++){
    const x=data[k];sum+=x;lo=Math.min(lo,x);hi=Math.max(hi,x);
    if(i>first)change+=Math.abs(x-data[k-size]);
   }
   if(hi-lo<6)blank++;
   if(i>first){
    const delta=change/size;motion+=delta;
    hold=delta<.35?hold+1:0;maxHold=Math.max(hold,maxHold);
    if(delta>65)high++;
   }
   darkest=Math.min(darkest,sum/size);brightest=Math.max(brightest,sum/size);
  }
  const warnings=[];
  if(measured<n-(closing&&finalFrameBlack?1:0))warnings.push('Review black opening or closing frames.');
  if(closing)warnings.push(finalFrameBlack?'Review the requested one-frame cut to black.':'Requested cut to black missing on the last frame.');
  if(blank)warnings.push('Check '+blank+' flat or black frames, including intentional fades.');
  if(maxHold>=Math.round(fps*.5))warnings.push('Check held image or very low motion.');
  if(high)warnings.push('Check '+high+' abrupt brightness or composition changes.');
  if(brightest<18||darkest>236)warnings.push('Check exposure.');
  shots.push({index:shots.length+1,start,end,first:a,last:b-1,frames:n,flatFrames:blank,
   ...(closing?{finalFrameBlack}:{}),
   lowMotionSeconds:+(maxHold/fps).toFixed(3),meanChange:+(motion/Math.max(1,measured-1)).toFixed(2),
   lumaRange:[Math.round(darkest),Math.round(brightest)],warnings});
  start=end;
 }
 return shots;
}
export async function reviewShots(movie,ends,{ffprobe,ffmpeg},dir,{expectFinalBlack=false,intro=false,outro=false}={}){
 const file=resolve(movie);
 if(!lstatSync(file).isFile())throw Error('Choose one local MP4.');
 const probe=await run(ffprobe,['-v','error',...input,'-show_streams','-of','json','-i',file],{timeout:60000});
 const v=JSON.parse(probe.stdout).streams.find(s=>s.codec_type==='video');
 const [n,d]=v?.avg_frame_rate?.split('/').map(Number)??[];
 const fps=n/d;
 if(!v||v.width>4096||v.height>4096||!(fps>0&&fps<=60&&+v.duration>0&&+v.duration<=maxSourceSeconds+.001)||
  !Array.isArray(ends)||!ends.length||ends.length>40||
  ends.some((t,i)=>!Number.isFinite(t)||t<=(ends[i-1]??0)||Math.abs(t*fps-Math.round(t*fps))>.001)||
  Math.abs(+v.duration-ends.at(-1))>.5/fps)throw Error('Provide chronological frame-aligned cut ends through the full MP4 (up to 20 minutes, 60 fps).');
 const sync=await framePassthrough(ffmpeg);
 const args=['-v','error','-nostdin','-xerror',...input,'-i',file,'-map','0:v:0','-an'];
 const frames=Math.round(ends.at(-1)*fps);
 const {stdout}=await run(ffmpeg,[...args,'-vf','scale=64:36:flags=area,format=gray',...sync,'-f','rawvideo','pipe:1'],
  {encoding:'buffer',maxBuffer:(frames+2)*size,timeout:600000});
 if(stdout.length!==frames*size)throw Error('Decoded frame count differs from specified cuts.');
 const finalFrameBlack=expectFinalBlack?await isFinalBlack(file,ffmpeg,frames,v.width,v.height):undefined;
 const shots=measure(stdout,ends,fps,finalFrameBlack,edgeReview(stdout,fps,{intro,outro,expectFinalBlack}));
 if(dir){
  const select=shots.map(s=>'eq(n,'+Math.floor((s.first+s.last)/2)+')').join('+');
  await run(ffmpeg,[...args,'-vf',"select='"+select+"',scale=640:-2",...sync,'-q:v','2',join(dir,'shot-%02d.jpg')],{timeout:600000});
  for(const s of shots){
   s.frame='shot-'+String(s.index).padStart(2,'0')+'.jpg';
   if(!lstatSync(join(dir,s.frame)).size)throw Error('Missing review still.');
  }
 }
 return shots;
}
