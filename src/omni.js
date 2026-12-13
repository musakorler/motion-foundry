// Optional, one-shot, explicitly paid generation. No background job, follow-up
// retrieval or implicit retry. The local editors do not depend on this module.
// https://aistudio.google.com/docs/omni
// https://aistudio.google.com/docs/interactions-overview
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {crc32} from 'node:zlib';
import {z} from 'zod';
import {tools,run} from './runtime.js';

const model='gemini-omni-1.2-flash';
const endpoint='https://generativelanguage.googleapis.com/v1beta/interactions';
const MiB=1024**2, referenceLimit=2*MiB, mediaLimit=32*MiB, jsonLimit=48*MiB;
const prefix='data:image/png;base64,';
const schema=z.strictObject({
 prompt:z.string().min(1).max(5000).refine(s=>s.trim().length>0),
 aspect:z.enum(['16:9','9:16']),
 duration:z.int().min(3).max(15),
 references:z.array(z.string().startsWith(prefix).max(prefix.length+4*Math.ceil(referenceLimit/3))).max(6),
 consent:z.literal('SEND_AND_PAY')
});
const hash=value=>createHash('sha256').update(value).digest('hex');

function decode(data,limit){
 if(typeof data!=='string'||!data||data.length%4||data.length>4*Math.ceil(limit/3))
  throw Error('Invalid media size.');
 const bytes=Buffer.from(data,'base64');
 if(bytes.length>limit||bytes.toString('base64')!==data)throw Error('Invalid media encoding.');
 return bytes;
}
function image(uri){
 const data=uri.slice(prefix.length),b=decode(data,referenceLimit);
 const invalid=()=>{throw Error('Use a valid still PNG up to 2 MiB and 16 megapixels.')};
 if(b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')invalid();
 let pixels=0;
 for(let i=8;i+12<=b.length;){
  const len=b.readUInt32BE(i),end=i+8+len,tag=b.toString('latin1',i+4,i+8);
  if(end+4>b.length||crc32(b.subarray(i+4,end))!==b.readUInt32BE(end))invalid();
  if(i===8){
   if(tag!=='IHDR'||len!==13)invalid();
   const w=b.readUInt32BE(i+8),h=b.readUInt32BE(i+12);
   if(!w||!h||Math.max(w,h)>8192||w*h>16e6)invalid();
  }else if(['IHDR','acTL','fcTL','fdAT'].includes(tag))invalid();
  if(tag==='IDAT')pixels+=len;
  if(tag==='IEND'){
   if(len||!pixels||end+4!==b.length)invalid();
   return {part:{type:'image',mime_type:'image/png',data},hash:hash(b)};
  }
  i=end+4;
 }
 invalid();
}
async function receive(response){
 if(Number(response.headers.get('content-length'))>jsonLimit){
  await response.body?.cancel();throw Error();
 }
 const chunks=[];let total=0;
 for await(const chunk of response.body){
  total+=chunk.byteLength;
  if(total>jsonLimit)throw Error();
  chunks.push(chunk);
 }
 const result=JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
 if(result?.status!=='completed'||(result.model&&result.model!==model)||!Array.isArray(result.steps))throw Error();
 const videos=result.steps.filter(step=>step?.type==='model_output'&&Array.isArray(step.content))
  .flatMap(step=>step.content.filter(c=>c?.type==='video'&&c.mime_type==='video/mp4'));
 if(videos.length!==1)throw Error();
 return decode(videos[0].data,mediaLimit);
}

async function inspect(file,ffprobe,request){
 // Force the MP4 demuxer and forbid external references. Count decoded video
 // frames to reject a stream header without a playable timeline.
 const {stdout,stderr}=await run(ffprobe,['-v','error','-protocol_whitelist','file','-f','mov',
  '-enable_drefs','0','-use_absolute_path','0','-count_frames','-show_entries',
  'stream=codec_type,codec_name,width,height,duration,nb_read_frames,avg_frame_rate:format=duration',
  '-of','json','-i',file],{timeout:45000,maxBuffer:1*MiB,windowsHide:true});
 if(stderr.trim())throw Error();
 const {streams,format}=JSON.parse(stdout);
 const video=streams.filter(s=>s.codec_type==='video');
 if(video.length!==1)throw Error();
 const v=video[0],duration=Number(v.duration||format.duration);
 const [w,h]=request.aspect==='16:9'?[1280,720]:[720,1280];
 const [n,d]=v.avg_frame_rate.split('/').map(Number),fps=n/d,frames=Number(v.nb_read_frames);
 if(v.width!==w||v.height!==h||!['h264','hevc','av1','vp9'].includes(v.codec_name)
    ||!(fps>=1&&fps<=120)||!Number.isSafeInteger(frames)||frames<2
    ||!Number.isFinite(duration)||Math.abs(duration-request.duration)>.25
    ||Math.abs(frames-fps*duration)>2)throw Error();
 return {width:w,height:h,duration,frames,fps,codec:v.codec_name,sound:streams.some(s=>s.codec_type==='audio')};
}

export async function generateOmni(ws,input,onStage=()=>{},fetchImpl=globalThis.fetch,providerKey=process.env.MOTION_GEMINI_KEY){
 const parsed=schema.safeParse(input);
 if(!parsed.success)throw Error('Review the prompt, PNG references, video settings and explicit paid request consent.');
 const request=parsed.data;
 const key=providerKey?.trim();
 if(!key)throw Error('MOTION_GEMINI_KEY is not configured. No paid request was sent.');
 const refs=request.references.map(image);
 const ffprobe=tools().ffprobe;
 if(!ffprobe)throw Error('FFprobe is required. No paid request was sent.');
 let dir;
 try{
  const stat=statfsSync(ws.exports);
  if(stat.bavail*stat.bsize<128*MiB)throw Error();
  dir=mkdtempSync(join(ws.state,'omni-'));
 }catch{throw Error('Check local storage and free space. No paid request was sent.')}
 try{
  const payload={model,store:false,input:[...refs.map(r=>r.part),{type:'text',text:request.prompt}],
   response_format:{type:'video',duration:request.duration+'s',aspect_ratio:request.aspect,resolution:'720p'}};
  let bytes;
  const signal=AbortSignal.timeout(300000);
  onStage('Gemini Omni · generation');
  let response;
  try{
   response=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(payload)});
  }catch{throw Error('No confirmed response. Check provider activity before making another paid request.')}
  if(!response.ok){
   try{await response.body?.cancel()}catch{}
   throw Error('Generation refused (HTTP '+Number(response.status)+'). Check provider access, policy and billing before retrying.');
  }
  try{bytes=await receive(response)}
  catch{throw Error('No complete inline video was verified. Check provider activity before retrying.')}
  onStage('MP4 · verification');
  const file=join(dir,'movie.mp4');
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-omni-'+randomUUID().slice(0,10);
  let qa;
  try{
   if(bytes.toString('ascii',4,8)!=='ftyp')throw Error();
   writeFileSync(file,bytes,{mode:0o600,flag:'wx'});
   qa={...await inspect(file,ffprobe,request),hash:hash(bytes),bytes:bytes.length};
   const report={id,model,passed:true,synthetic:true,promptHash:hash(request.prompt),referenceHashes:refs.map(r=>r.hash),qa};
   writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600,flag:'wx'});
   renameSync(dir,join(ws.exports,id));dir=null;
  }catch{throw Error('Local video verification or saving failed. Check provider activity before another paid request.')}
  return {id,url:'/exports/'+id+'/movie.mp4',qa};
 }finally{if(dir)try{rmSync(dir,{recursive:true,force:true})}catch{}}
}
