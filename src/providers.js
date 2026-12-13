// Fixed destinations. One paid POST per explicitly approved clip. No retries.
// See docs/providers.md for disclosure, limits and provider documentation.
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {crc32} from 'node:zlib';
import {z} from 'zod';
import {tools,run} from './runtime.js';

const google='https://generativelanguage.googleapis.com/v1beta';
const omni='gemini-omni-1.2-flash',wan='wan/v2.6/text-to-video';
export const models=[
 {id:omni,label:'Gemini Omni 1.2 Flash',provider:'Google',env:'MOTION_GEMINI_KEY',
  seconds:Array.from({length:13},(_,i)=>3+i),resolutions:['720p'],maxRefs:6,maxPrompt:5000,
  terms:'https://aistudio.google.com/docs/terms',pricing:'https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash'},
 {id:wan,label:'Wan 2.6',provider:'fal',env:'MOTION_FAL_KEY',
  seconds:[5,10,15],resolutions:['720p','1080p'],maxRefs:0,maxPrompt:1500,
  terms:'https://fal.ai/legal/terms-of-service',pricing:'https://fal.ai/models/wan/v2.6/text-to-video'}
];
const MiB=1024**2, referenceLimit=2*MiB, mediaLimit=32*MiB, jsonLimit=48*MiB;
const prefix='data:image/png;base64,';
const schema=z.strictObject({
 model:z.enum([omni,wan]),
 prompt:z.string().min(1).max(5000).refine(s=>s.trim().length>0),
 aspect:z.enum(['16:9','9:16']),
 duration:z.int().min(3).max(15),
 resolution:z.enum(['720p','1080p']),
 references:z.array(z.string().startsWith(prefix).max(prefix.length+4*Math.ceil(referenceLimit/3))).max(6),
 consent:z.literal('SEND_AND_PAY')
});
function settings(id,providerKey){
 const model=models.find(m=>m.id===id);
 if(!model)throw Error('Choose a supported video model.');
 const key=typeof providerKey==='string'?providerKey.trim():'';
 if(!key||key.length>4096||!/^[!-~]+$/.test(key))
  throw Error('Enter a valid key for '+model.provider+' or set '+model.env+'. No request was sent.');
 return {model,headers:id===omni?{'x-goog-api-key':key}:{Authorization:'Key '+key}};
}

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

async function readLimited(response,limit){
 if(Number(response.headers.get('content-length'))>limit){
  await response.body?.cancel();throw Error();
 }
 const chunks=[];let total=0;
 for await(const chunk of response.body){
  total+=chunk.byteLength;
  if(total>limit)throw Error();
  chunks.push(chunk);
 }
 return Buffer.concat(chunks,total);
}

// These metadata requests never send a prompt or start inference. They do not
// establish billing, quota or permission to run a specific generation.
export async function checkAccess(modelId,key,fetchImpl=globalThis.fetch){
 const {model,headers}=settings(modelId,key);
 const url=model.id===omni?google+'/models/'+omni:
  'https://api.fal.ai/v1/models/pricing?endpoint_id='+encodeURIComponent(wan);
 let response;
 try{
  response=await fetchImpl(url,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok){await response.body?.cancel();throw Error()}
  const info=JSON.parse((await readLimited(response,MiB)).toString('utf8'));
  const match=model.id===omni?info?.name==='models/'+omni:
   Array.isArray(info?.prices)&&info.prices.some(p=>p?.endpoint_id===wan);
  if(!match)throw Error();
 }catch{
  const status=response?.status;
  if(status===401||status===403)throw Error('Check the '+model.provider+' API key and its permissions. No video was requested.');
  throw Error('Could not verify '+model.label+' metadata. Check network, region and account access. No video was requested.');
 }
 return {ok:true,model:model.id,message:'Model metadata available. Generation access, billing and quota are unverified.'};
}

function payload(request,refs){
 const {model,prompt,aspect,duration,resolution}=request;
 if(model===omni)return {model,store:false,input:[...refs.map(r=>r.part),{type:'text',text:prompt}],
  response_format:{type:'video',duration:duration+'s',aspect_ratio:aspect,resolution}};
 return {prompt,aspect_ratio:aspect,duration:String(duration),resolution,
  enable_prompt_expansion:false,multi_shots:false,enable_safety_checker:true};
}

function inlineVideo(result){
 if(result?.status!=='completed'||(result.model&&result.model!==omni)||!Array.isArray(result.steps))throw Error();
 const videos=result.steps.filter(step=>step?.type==='model_output'&&Array.isArray(step.content))
  .flatMap(step=>step.content.filter(c=>c?.type==='video'&&c.mime_type==='video/mp4'));
 if(videos.length!==1)throw Error();
 return decode(videos[0].data,mediaLimit);
}

async function falVideo(result,signal,fetchImpl,limit){
 const file=result?.video;
 if(typeof file?.url!=='string'||file.url.length>4096||Number(file.file_size)>limit)throw Error();
 const url=new URL(file.url);
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||
    !/^v[0-9]+[a-z]?\.fal\.media$/.test(url.hostname)||!url.pathname.startsWith('/files/'))throw Error();
 // Never forward API headers to the CDN. Do not follow redirects or keep URLs.
 const response=await fetchImpl(url.href,{method:'GET',redirect:'error',credentials:'omit',signal});
 if(!response.ok){await response.body?.cancel();throw Error()}
 return readLimited(response,limit);
}

async function post(request,refs,headers,fetchImpl){
 const isGoogle=request.model===omni;
 const endpoint=isGoogle?google+'/interactions':'https://fal.run/'+wan;
 if(!isGoogle){
  headers['X-Fal-Store-IO']='0';
  headers['X-Fal-Object-Lifecycle-Preference']=JSON.stringify({expiration_duration_seconds:3600});
 }
 const signal=AbortSignal.timeout(300000);
 let response;
 try{
  response=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal,
   headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(payload(request,refs))});
 }catch{throw Error('No confirmed response. Check provider activity before making another paid request.')}
 if(!response.ok){
  try{await response.body?.cancel()}catch{}
  const hint=({401:'Check your key.',403:'Check permissions and region.',402:'Check billing.',
   429:'Check your quota.',400:'Review the prompt and settings.',422:'Review the prompt and settings.'})[response.status];
  throw Error('Generation failed (HTTP '+Number(response.status)+'). '+(hint||'Check provider access and settings.')+' Check provider activity before retrying.');
 }
 try{
  const result=JSON.parse((await readLimited(response,isGoogle?jsonLimit:MiB)).toString('utf8'));
  return isGoogle?inlineVideo(result):await falVideo(result,signal,fetchImpl,request.resolution==='1080p'?64*MiB:mediaLimit);
 }catch{throw Error('No complete video was received. Check provider activity before retrying.')}
}

async function inspect(file,ffprobe,request){
 // Force the MP4 demuxer and forbid external references. Count decoded video
 // frames to reject a stream header without a playable timeline.
 const env={...process.env};
 delete env.MOTION_GEMINI_KEY;
 delete env.MOTION_FAL_KEY;
 const {stdout,stderr}=await run(ffprobe,['-v','error','-protocol_whitelist','file','-f','mov',
  '-enable_drefs','0','-use_absolute_path','0','-count_frames','-show_entries',
  'stream=codec_type,codec_name,width,height,duration,nb_read_frames,avg_frame_rate:format=duration',
  '-of','json','-i',file],{env,timeout:45000,maxBuffer:1*MiB,windowsHide:true});
 if(stderr.trim())throw Error();
 const {streams,format}=JSON.parse(stdout);
 const video=streams.filter(s=>s.codec_type==='video');
 if(video.length!==1)throw Error();
 const v=video[0],duration=Number(v.duration||format.duration);
 const [wide,short]=request.resolution==='1080p'?[1920,1080]:[1280,720];
 const [w,h]=request.aspect==='16:9'?[wide,short]:[short,wide];
 const [n,d]=v.avg_frame_rate.split('/').map(Number),fps=n/d,frames=Number(v.nb_read_frames);
 if(v.width!==w||v.height!==h||!['h264','hevc','av1','vp9'].includes(v.codec_name)
    ||!(fps>=1&&fps<=120)||!Number.isSafeInteger(frames)||frames<2
    ||!Number.isFinite(duration)||Math.abs(duration-request.duration)>.25
    ||Math.abs(frames-fps*duration)>2)throw Error();
 return {width:w,height:h,duration,frames,fps,codec:v.codec_name,sound:streams.some(s=>s.codec_type==='audio')};
}

export async function generateClip(ws,input,onStage=()=>{},key,fetchImpl=globalThis.fetch){
 const parsed=schema.safeParse(input);
 if(!parsed.success)throw Error('Review the prompt, PNG references, video settings and explicit paid request consent.');
 const request=parsed.data;
 const {model,headers}=settings(request.model,key);
 if(!model.resolutions.includes(request.resolution))throw Error('Choose a supported source resolution. No request was sent.');
 if(request.prompt.length>model.maxPrompt)throw Error('Shorten this shot to '+model.maxPrompt+' characters. No request was sent.');
 if(!model.seconds.includes(request.duration))throw Error('Choose a supported shot duration. No request was sent.');
 if(request.references.length>model.maxRefs)throw Error('Remove image references or choose Gemini Omni. No request was sent.');
 const refs=request.references.map(image);
 const ffprobe=tools().ffprobe;
 if(!ffprobe)throw Error('FFprobe is required. No paid request was sent.');
 const tag=model.id===omni?'omni':'wan';
 let dir;
 try{
  const stat=statfsSync(ws.exports);
  if(stat.bavail*stat.bsize<128*MiB)throw Error();
  dir=mkdtempSync(join(ws.state,tag+'-'));
 }catch{throw Error('Check local storage and free space. No paid request was sent.')}
 try{
  onStage(model.label+' · generation');
  const bytes=await post(request,refs,headers,fetchImpl);
  onStage('MP4 · verification');
  const file=join(dir,'movie.mp4');
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-'+tag+'-'+randomUUID().slice(0,10);
  let qa;
  try{
   if(bytes.toString('ascii',4,8)!=='ftyp')throw Error();
   writeFileSync(file,bytes,{mode:0o600,flag:'wx'});
   qa={...await inspect(file,ffprobe,request),hash:hash(bytes),bytes:bytes.length};
   const report={id,model:model.id,passed:true,synthetic:true,promptHash:hash(request.prompt),referenceHashes:refs.map(r=>r.hash),qa};
   writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600,flag:'wx'});
   renameSync(dir,join(ws.exports,id));dir=null;
  }catch{throw Error('Local video verification or saving failed. Check provider activity before another paid request.')}
  return {id,url:'/exports/'+id+'/movie.mp4',qa};
 }finally{if(dir)try{rmSync(dir,{recursive:true,force:true})}catch{}}
}
