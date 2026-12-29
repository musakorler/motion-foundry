// Compare Film's two CPU thread profiles with identical local inputs. This
// command never reads a user's footage or changes their preferred settings.
import {mkdtempSync,rmSync,statfsSync} from 'node:fs';
import {join} from 'node:path';
import {acquire} from './render.js';
import {tools,run} from './runtime.js';
import {mp4} from './media-limits.js';
import {filmThreads,filmH264,filmLayout} from './film.js';

const workload={width:1920,height:1080,fps:24,frames:48,codec:'h264'};
const base=['-nostdin','-hide_banner','-v','error','-xerror'];
const limit=['-frames:v',String(workload.frames),'-an','-fs',String(32*1024**2)];
const round=n=>Math.round(n*100)/100;

function summary(adaptive,threads,times){
 const median=[...times].sort((a,b)=>a-b)[1];
 const fps=workload.frames*1000/median;
 return {adaptive,threads,verifiedRuns:times.length,samplesMs:times.map(round),medianMs:round(median),
  framesPerSecond:round(fps),timesRealtime:round(fps/workload.fps)};
}

export function recommendThreads(standard,adaptive){
 const speedup=standard.medianMs/adaptive.medianMs;
 const wins=adaptive.samplesMs.filter((ms,i)=>ms<standard.samplesMs[i]).length;
 const faster=speedup>=1.05&&wins>=2;
 return {adaptive:faster,adaptiveSpeedup:round(speedup),
  reason:faster?'Adaptive was at least 5% faster on the median and won at least two paired runs.':
   'Keep the default. Adaptive did not show a clear speed advantage on this sample.'};
}

async function verify(ffprobe,file,options){
 const {stdout,stderr}=await run(ffprobe,['-v','error','-threads','1',...mp4,'-count_frames',
  '-show_entries','stream=codec_name,width,height,avg_frame_rate,pix_fmt,nb_read_frames,duration','-of','json','-i',file],options());
 const {streams}=JSON.parse(stdout);
 const [v]=streams;
 const [n,d]=(v?.avg_frame_rate||'').split('/').map(Number);
 if(stderr.trim()||streams.length!==1||v.codec_name!==workload.codec||v.pix_fmt!=='yuv420p'||
  v.width!==workload.width||v.height!==workload.height||+v.nb_read_frames!==workload.frames||
  n/d!==workload.fps||Math.abs(+v.duration-workload.frames/workload.fps)>.001||!Number.isFinite(+v.duration))
  throw Error('Benchmark video failed decoding or timing checks.');
}

export async function benchmark(ws){
 const {ffmpeg,ffprobe}=tools();
 if(!ffmpeg||!ffprobe)throw Error('Local FFmpeg and FFprobe are required for the benchmark.');
 const release=acquire(ws);
 let dir;
 try{
  const space=statfsSync(ws.state);
  if(space.bavail*space.bsize<128*1024**2)throw Error('Free 128 MiB for the local benchmark.');
  dir=mkdtempSync(join(ws.state,'benchmark-'));
  const source=join(dir,'test.mp4'),dest=join(dir,'sample.mp4');
  const deadline=performance.now()+120000;
  const options=()=>{
   const ms=Math.floor(deadline-performance.now());
   if(ms<=0)throw Error('Benchmark time limit reached.');
   return {timeout:Math.min(ms,30000),maxBuffer:256*1024,windowsHide:true};
  };
  const {width,height,fps}=workload;
  await run(ffmpeg,[...base,'-filter_threads','1','-f','lavfi','-i','testsrc2=size='+width+'x'+height+':rate='+fps,
   ...limit,'-c:v','libx264','-preset','ultrafast','-threads','2','-pix_fmt','yuv420p',source],options());
  await verify(ffprobe,source,options);
  const layout=filmLayout(width,height,{aspect:'source',size:'source',fit:'contain',look:'documentary'});
  const threads=[false,true].map(adaptive=>filmThreads(adaptive,layout,1));
  const times=[[],[]];
  // Alternate order to reduce bias from process warm-up and thermal load.
  for(const index of [0,1,1,0,0,1]){
   const {encoder,decoder,filters}=threads[index];
   const args=[...base,'-threads',String(decoder),...mp4,'-i',source,
    '-filter_complex_threads',String(filters),'-filter_complex','[0:v]'+layout.filters.join(',')+',format=yuv420p[v]',
    '-map','[v]',...filmH264,'-threads',String(encoder),...limit,'-movflags','+faststart',dest];
   const start=performance.now();
   await run(ffmpeg,args,options());
   times[index].push(performance.now()-start);
   await verify(ffprobe,dest,options);
   rmSync(dest);
  }
  const [standard,adaptive]=threads.map((profile,i)=>summary(i===1,profile,times[i]));
  return {workload:{...workload,source:'testsrc2',encoder:'libx264'},standard,adaptive,
   recommendation:recommendThreads(standard,adaptive),externalRequests:false,settingsChanged:false};
 }finally{
  try{if(dir)rmSync(dir,{recursive:true,force:true})}finally{release()}
 }
}
