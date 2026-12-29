// Local, opt-in drafts. Never publish, mix or treat a transcript as instructions.
import {mkdtempSync,lstatSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {speechConfig} from './speech-config.js';
import {tools,run} from './runtime.js';
import {exportId} from './assembly.js';
import {mp4} from './media-limits.js';
import {withMovie} from './audio-post.js';
import {parseSrt} from './captions.js';
import {parseFinishAudio,saveFinishAudio,maxFinishBytes} from './finish-audio.js';
import {assertClaims} from './claim-guard.js';

export const transcriptionSchema=z.strictObject({
 id:exportId,language:z.enum(['tr','en','auto']),consent:z.literal('TRANSCRIBE_LOCAL')
});
export const narrationSchema=z.strictObject({
 text:z.string().trim().min(1).max(1000).refine(s=>!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(s),'Use a single plain line.'),
 consent:z.literal('PREVIEW_LOCAL_VOICE')
});

function bounded(file,limit){
 const stat=lstatSync(file,{throwIfNoEntry:false});
 if(!stat?.isFile()||stat.nlink!==1||stat.size<1||stat.size>limit)throw Error('Check local speech output and length.');
 return readFileSync(file);
}

async function invoke(engine,dir,args){
 const {ready,bin,model,prefix}=speechConfig(engine);
 if(!ready)throw Error('Configure '+prefix+'_BIN and '+prefix+'_MODEL for local speech.');
 const env={};
 for(const key of ['HOME','USERPROFILE','SYSTEMROOT','SystemRoot','PATH','TMP','TEMP','TMPDIR','LANG','LD_LIBRARY_PATH','DYLD_LIBRARY_PATH','LOCALAPPDATA'])
  if(process.env[key])env[key]=process.env[key];
 env.PYTHONUTF8='1';
 try{
  await run(bin,['-m',model,...args],{cwd:dir,windowsHide:true,env,timeout:engine==='whisper'?1200000:180000,maxBuffer:4*1024**2});
 }catch{throw Error('Check the '+engine+' binary, model, memory and language. No external fallback.')}
}

const ff=['-hide_banner','-nostdin','-v','error','-xerror'];
export async function transcribeExport(ws,input){
 const {id,language}=transcriptionSchema.parse(input);
 return withMovie(ws,id,async({dir,clip,ffmpeg})=>{
  if(clip.audioCount!==1)throw Error('Choose a video with one spoken audio track.');
  // Match the time origin of the picture even when audio starts late.
  await run(ffmpeg,[...ff,...mp4,'-i',clip.file,'-map','0:a:0','-vn','-af','aresample=16000:async=1:first_pts=0',
   '-t',String(clip.duration),'-ac','1','-ar','16000','-c:a','pcm_s16le','source.wav'],{cwd:dir,timeout:180000});
  await invoke('whisper',dir,['-l',language,'-ml','72','-osrt','-of','draft','-f','source.wav']);
  const raw=bounded(join(dir,'draft.srt'),768*1024);
  let cues;
  try{cues=parseSrt(new TextDecoder('utf-8',{fatal:true}).decode(raw))}
  catch{throw Error('Invalid or overlapping speech timestamps. Try a shorter spoken section.')}
  // Whisper timestamps have a coarser clock than some source timebases.
  const end=Math.round(clip.duration*1000);
  if(!cues.length||cues.at(-1).startMs>=end||cues.at(-1).endMs>end+100)
   throw Error('Review the speech track. Missing or out-of-range transcript.');
  cues.at(-1).endMs=Math.min(end,cues.at(-1).endMs);
  return {id,sourceSha256:clip.hash,language,cues,engine:'whisper.cpp',humanReviewRequired:true,rendered:false};
 });
}

export async function draftNarration(ws,input,{browser=false}={}){
 const {text}=narrationSchema.parse(input);
 assertClaims({text});
 const dir=mkdtempSync(join(ws.state,'voice-preview-'));
 try{
  writeFileSync(join(dir,'script.txt'),text+'\n',{flag:'wx',mode:0o600});
  await invoke('piper',dir,['-f','voice.wav','--input-file','script.txt']);
  bounded(join(dir,'voice.wav'),maxFinishBytes);
  await run(tools().ffmpeg,[...ff,'-protocol_whitelist','file','-f','wav','-i','voice.wav',
   '-map','0:a:0','-vn','-t','122','-ac','1','-ar','48000','-c:a','pcm_s16le','preview.wav'],{cwd:dir,timeout:60000});
  const wav=bounded(join(dir,'preview.wav'),maxFinishBytes);
  const {duration,start}=parseFinishAudio(wav);
  if(!wav.subarray(start).some(n=>n))throw Error('Silent voice draft. Check the model.');
  const draft={duration,engine:'piper',synthetic:true,requiresListeningApproval:true,rendered:false};
  if(browser)return {...draft,wav:wav.toString('base64')};
  const {audioHash}=saveFinishAudio(ws,wav,{synthetic:true});
  return {...draft,audioHash,file:join(ws.state,'finish-audio',audioHash+'.wav')};
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:3})}
}
