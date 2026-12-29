// Fixed destinations. One paid POST per explicitly approved clip. No retries.
// See docs/providers.md for disclosure, limits and provider documentation.
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {crc32} from 'node:zlib';
import {z} from 'zod';
import {tools,run} from './runtime.js';
import {positiveDirection,hasSpeech} from './direction-cues.js';
import {assertClaims} from './claim-guard.js';

const google='https://generativelanguage.googleapis.com/v1beta';
const omni='gemini-omni-1.2-flash',wan='wan/v2.6/text-to-video';
const seedance='bytedance/seedance-2.0/reference-to-video';
const MiB=1024**2, mediaLimit=32*MiB, jsonLimit=48*MiB;
export const models=[
 {id:omni,label:'Gemini Omni 1.2 Flash',provider:'Google',env:'MOTION_GEMINI_KEY',
  seconds:Array.from({length:13},(_,i)=>3+i),resolutions:['720p'],minRefs:0,maxRefs:6,maxRefBytes:2*MiB,maxTotalRefBytes:12*MiB,maxPrompt:5000,
  terms:'https://aistudio.google.com/docs/terms',pricing:'https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash'},
 {id:wan,label:'Wan 2.6',provider:'fal',env:'MOTION_FAL_KEY',
  seconds:[5,10,15],resolutions:['720p','1080p'],minRefs:0,maxRefs:0,maxRefBytes:0,maxTotalRefBytes:0,maxPrompt:1500,
  terms:'https://fal.ai/legal/terms-of-service',pricing:'https://fal.ai/models/wan/v2.6/text-to-video'},
 {id:seedance,label:'Seedance 2.0 · Reference to Video',provider:'fal',env:'MOTION_FAL_KEY',
  seconds:Array.from({length:12},(_,i)=>4+i),resolutions:['720p','1080p'],
  minRefs:1,maxRefs:9,maxRefBytes:6*MiB,maxTotalRefBytes:16*MiB,maxPrompt:12000,generateAudio:true,
  terms:'https://fal.ai/legal/terms-of-service',pricing:'https://fal.ai/models/'+seedance}
];
const prefix='data:image/png;base64,';
const clipSchema=z.strictObject({
 model:z.enum([omni,wan,seedance]),
 prompt:z.string().min(1).max(12000).refine(s=>s.trim().length>0),
 aspect:z.enum(['16:9','9:16']),
 duration:z.int().min(3).max(15),
 resolution:z.enum(['720p','1080p']),
 references:z.array(z.string().startsWith(prefix).max(prefix.length+4*Math.ceil(6*MiB/3))).max(9)
});
const paidSchema=clipSchema.extend({consent:z.literal('SEND_AND_PAY')});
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
function image(uri,limit){
 const data=uri.slice(prefix.length),b=decode(data,limit);
 const invalid=()=>{throw Error('Use a valid still PNG up to '+limit/MiB+' MiB and 16 megapixels.')};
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
   return {part:{type:'image',mime_type:'image/png',data},bytes:b.length,hash:hash(b)};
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
  'https://api.fal.ai/v1/models/pricing?endpoint_id='+encodeURIComponent(model.id);
 let response;
 try{
  response=await fetchImpl(url,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok){await response.body?.cancel();throw Error()}
  const info=JSON.parse((await readLimited(response,MiB)).toString('utf8'));
  const match=model.id===omni?info?.name==='models/'+omni:
   Array.isArray(info?.prices)&&info.prices.some(p=>p?.endpoint_id===model.id);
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
 if(model===seedance)return {prompt,aspect_ratio:aspect,duration:String(duration),resolution,
  image_urls:request.references,generate_audio:true,codec:'H264'};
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
 const endpoint=isGoogle?google+'/interactions':'https://fal.run/'+request.model;
 if(!isGoogle){
  headers['X-Fal-Store-IO']='0';
  headers['X-Fal-Object-Lifecycle-Preference']=JSON.stringify({expiration_duration_seconds:3600});
 }
 const signal=AbortSignal.timeout(request.model===seedance?900000:300000);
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

async function inspect(file,ffprobe,request,ffmpeg){
 // Force the MP4 demuxer and forbid external references. Count decoded video
 // frames to reject a stream header without a playable timeline.
 const env={...process.env};
 delete env.MOTION_GEMINI_KEY;
 delete env.MOTION_FAL_KEY;
 const {stdout,stderr}=await run(ffprobe,['-v','error','-protocol_whitelist','file','-f','mov',
  '-enable_drefs','0','-use_absolute_path','0','-count_frames','-show_entries',
  'stream=codec_type,codec_name,width,height,duration,nb_read_frames,avg_frame_rate,start_time:format=duration',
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
 const audio=streams.filter(s=>s.codec_type==='audio');
 if(request.model===seedance){
  // A stream label alone cannot establish whether an audible track was returned.
  if(audio.length!==1||!(+audio[0].nb_read_frames>0&&Math.abs(+audio[0].duration-duration)<.25&&
     Math.abs(+audio[0].start_time-Number(v.start_time))<.1))throw Error();
  const measured=await run(ffmpeg,['-nostdin','-hide_banner','-xerror','-protocol_whitelist','file','-f','mov',
   '-enable_drefs','0','-use_absolute_path','0','-i',file,'-map','0:a:0','-vn','-af','volumedetect','-f','null','-'],
   {env,timeout:45000,maxBuffer:MiB,windowsHide:true});
  if(!(Number(measured.stderr.match(/mean_volume: ([-.0-9]+) dB/)?.[1])>-60))throw Error();
 }
 return {width:w,height:h,duration,frames,fps,codec:v.codec_name,sound:audio.length>0};
}

function checkPrompt(request){
 assertClaims({prompt:request.prompt});
 const model=models.find(m=>m.id===request.model);
 if(!model.resolutions.includes(request.resolution))throw Error('Choose a supported source resolution. No request was sent.');
 if(request.prompt.length>model.maxPrompt)throw Error('Shorten this shot to '+model.maxPrompt+' characters. No request was sent.');
 if(!model.seconds.includes(request.duration))throw Error('Choose a supported shot duration. No request was sent.');
 const count=request.references.length;
 if(count<model.minRefs||count>model.maxRefs)
  throw Error('Choose '+model.minRefs+'–'+model.maxRefs+' still PNG references for '+model.label+'. No request was sent.');
 for(const match of request.prompt.matchAll(/@Image([0-9]+)/gi)){
  const index=Number(match[1]);
  if(index<1||index>count||match[0]!=='@Image'+index)
   throw Error('Match @Image numbers to the selected references. No request was sent.');
 }
 const direction=positiveDirection(request.prompt);
 if(!model.generateAudio&&(hasSpeech(direction)||/\b(?:lip[ -]?sync|dudak senkron|says?\b|speaking\b)/.test(direction)))
  throw Error('For dialogue choose a source with audio or plan a separate visual shot. No request was sent.');
 return model;
}

// Check all durations, reference indexes and prompts before paying for shot 1.
// Every shot shares the same reference set. Decode the PNG files just once.
export function validateBatch(input){
 const schema=clipSchema.omit({prompt:true,duration:true}).extend({
  shots:z.array(clipSchema.pick({prompt:true,duration:true})).min(1).max(40)
 });
 const parsed=schema.safeParse(input);
 if(!parsed.success)throw Error('Check the shot list and reference images. No request was sent.');
 const {shots,...shared}=parsed.data;
 prepare({...shared,...shots[0]});
 for(const shot of shots.slice(1))checkPrompt({...shared,...shot});
 return {count:shots.length,invoked:false};
}

function prepare(request){
 const model=checkPrompt(request);
 let referenceBytes=0;
 const refs=request.references.map(uri=>{
  const ref=image(uri,model.maxRefBytes);
  referenceBytes+=ref.bytes;
  if(referenceBytes>model.maxTotalRefBytes)throw Error('Reduce total PNG size to '+model.maxTotalRefBytes/MiB+' MiB. No request was sent.');
  return ref;
 });
 return {model,refs,referenceBytes};
}

// Offline inspection never accepts paid consent, reads a key or touches the network.
export function validateClip(input){
 const parsed=clipSchema.safeParse(input);
 if(!parsed.success)throw Error('Review the local clip draft, PNG references and video settings.');
 const {model,refs,referenceBytes}=prepare(parsed.data);
 const {duration,resolution,aspect,prompt}=parsed.data;
 return {model:model.id,duration,resolution,aspect,promptHash:hash(prompt),
  referenceHashes:refs.map(r=>r.hash),referenceBytes,generateAudio:model.generateAudio??null};
}

export async function generateClip(ws,input,onStage=()=>{},key,fetchImpl=globalThis.fetch){
 const parsed=paidSchema.safeParse(input);
 if(!parsed.success)throw Error('Review the prompt, PNG references, video settings and explicit paid request consent.');
 const request=parsed.data;
 const {model,refs}=prepare(request);
 const {headers}=settings(request.model,key);
 const {ffprobe,ffmpeg}=tools();
 if(!ffprobe||(model.generateAudio&&!ffmpeg))throw Error('Install the required FFmpeg and FFprobe tools. No paid request was sent.');
 const tag=model.id===omni?'omni':model.id===seedance?'seedance':'wan';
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
   qa={...await inspect(file,ffprobe,request,ffmpeg),hash:hash(bytes),bytes:bytes.length};
   const report={id,model:model.id,passed:true,synthetic:true,promptHash:hash(request.prompt),referenceHashes:refs.map(r=>r.hash),qa,
    ...(model.generateAudio?{generateAudio:true,creativeApproval:'pending',lipSyncVerified:false,humanReviewRequired:true}:{})};
   writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600,flag:'wx'});
   renameSync(dir,join(ws.exports,id));dir=null;
  }catch{throw Error('Local video verification or saving failed. Check provider activity before another paid request.')}
  return {id,url:'/exports/'+id+'/movie.mp4',qa};
 }finally{if(dir)try{rmSync(dir,{recursive:true,force:true})}catch{}}
}
