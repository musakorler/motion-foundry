// Real-time browser capture. Canvas and generated music are the only inputs.
// This module never requests a microphone, opens a URL or starts a download.
import {hasAudioTrack,videoSamples} from './mp4-tracks.js';
function supported(audio){
 if(!globalThis.MediaRecorder?.isTypeSupported||!globalThis.HTMLCanvasElement?.prototype.captureStream||
    (audio&&!globalThis.AudioContext))return [];
 const aac=audio?',mp4a.40.2':'',opus=audio?',opus':'';
 return ['video/mp4;codecs=avc1.420028'+aac,'video/mp4;codecs=avc1'+aac,
  'video/webm;codecs=vp8'+opus,'video/webm;codecs=vp9'+opus]
  .filter(type=>MediaRecorder.isTypeSupported(type));
}
const formatOf=mime=>mime.startsWith('video/mp4')?'mp4':'webm';
export function recordingFormat(audio=false){
 const first=supported(audio)[0];
 return first?formatOf(first):null;
}

function music(ctx,destination,duration){
 const start=ctx.currentTime+.02;
 const bus=ctx.createGain();
 bus.connect(destination);
 bus.gain.setValueAtTime(.8,start);
 bus.gain.setValueAtTime(.8,start+duration-.5);
 bus.gain.linearRampToValueAtTime(0,start+duration-.04);
 const note=(offset,pitch,level,decay)=>{
  const oscillator=ctx.createOscillator(),amp=ctx.createGain(),when=start+offset;
  oscillator.frequency.value=146.8324*2**(pitch/12);
  amp.gain.setValueAtTime(0,when);
  amp.gain.linearRampToValueAtTime(level,when+.043);
  amp.gain.exponentialRampToValueAtTime(.0001,when+decay);
  oscillator.connect(amp);amp.connect(bus);
  oscillator.start(when);oscillator.stop(when+decay);
 };
 for(let k=0;k*.5<duration;k++){
  const pitch=[12,19,26,24,21,16,19,14][k%8];
  note(k*.5,pitch,.18,2.1);
  note(k*.5,pitch+12,.025,1.3);
  if(k%2===0)note(k*.5,[0,-5,-3,-7][k/2%4],.14,3.2);
 }
}

const message=(tr,en)=>document.documentElement.lang.startsWith('tr')?tr:en;
export async function record({draw,width,height,fps,duration,audio=false,onProgress=()=>{},signal}){
 const types=supported(audio);
 if(!types.length)throw Error(message('Video kaydı için güncel Chrome veya Safari kullanın.','Use a recent Chrome or Safari for video export.'));
 if(![width,height,fps].every(Number.isInteger)||width<2||height<2||width%2||height%2||
    Math.max(width,height)>2048||width*height>2073600||fps<1||fps>60||
    !Number.isFinite(duration)||duration<3||duration>15||typeof draw!=='function')
  throw Error(message('3–15 saniyelik, en çok Full HD bir sahne seçin.','Choose a 3–15 second scene up to Full HD.'));
 const cancel=()=>new DOMException(message('Kayıt iptal edildi.','Recording cancelled.'),'AbortError');
 if(signal?.aborted)throw cancel();

 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 let stream,ctx,sink,rec,timeout,tick,closed=false,finishing=false;
 const chunks=[];
 let size=0;
 // One completion channel covers a stalled draw(), cancellation during codec
 // startup, final dataavailable and errors from the recording device.
 let resolve,reject;
 const finished=new Promise((ok,fail)=>{resolve=ok;reject=fail});
 const abort=()=>reject(cancel());
 const visibility=()=>{
  if(document.hidden)reject(Error(message('Kayıt sırasında sekmeyi açık ve görünür tutun.','Keep this tab visible throughout the recording.')));
 };
 const failed=()=>reject(Error(message('Tarayıcı kaydı tamamlayamadı. Müziği kapatıp tekrar deneyin.','The browser could not finish recording. Try again without music.')));
 async function begin(){
  if(audio){
   ctx=new AudioContext();
   await ctx.resume();
   if(closed)return;
   sink=ctx.createMediaStreamDestination();
  }
  await draw(canvas,0);
  if(closed)return;
  // Request capture once per drawn frame where possible. Two independent
  // 24 Hz timers can miss a canvas update even on an otherwise idle device.
  const manual=typeof globalThis.CanvasCaptureMediaStreamTrack?.prototype.requestFrame==='function';
  stream=canvas.captureStream(manual?0:fps);
  const [video]=stream.getVideoTracks();
  if(sink)stream.addTrack(sink.stream.getAudioTracks()[0]);
  for(const track of stream.getTracks())track.onended=failed;
  for(const mimeType of types){
   try{
    rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5_500_000,...(audio?{audioBitsPerSecond:128000}:{})});
    rec.start();break;
   }catch{rec=null}
  }
  if(!rec)return failed();
  rec.onerror=failed;
  rec.ondataavailable=e=>{
   if(!e.data?.size)return;
   size+=e.data.size;
   if(size>48*1024*1024)return failed();
   chunks.push(e.data);
  };
  rec.onstop=()=>{
   if(!finishing||!size)return failed();
   const mime=rec.mimeType||chunks[0].type;
   const format=formatOf(mime);
   resolve({blob:new Blob(chunks,{type:'video/'+format}),format});
  };
  if(audio)music(ctx,sink,duration);
  const start=performance.now(),end=duration*1000;
  const count=Math.ceil(duration*fps);
  let i=0;
  while(!closed){
   const elapsed=performance.now()-start;
   if(elapsed>=end)break;
   i=Math.max(i,Math.floor(elapsed*fps/1000));
   if(i<count){
    await draw(canvas,i/fps);
    if(closed)return;
    if(canvas.width!==width||canvas.height!==height)return failed();
    if(manual)video.requestFrame();
    onProgress(i/count);
    i++;
   }
   const wait=Math.min(end,i*1000/fps)-(performance.now()-start);
   await new Promise(ok=>{tick=setTimeout(ok,Math.max(0,wait))});
  }
  if(!closed){finishing=true;rec.stop()}
 }
 try{
  signal?.addEventListener('abort',abort,{once:true});
  document.addEventListener('visibilitychange',visibility);
  timeout=setTimeout(failed,(duration+10)*1000);
  if(document.hidden)visibility();
  else begin().catch(reject);
  const result=await finished;
  if(result.format==='mp4'){
   const bytes=await result.blob.arrayBuffer();
   result.samples=videoSamples(bytes);
   const present=audio?hasAudioTrack(bytes):null;
   if(signal?.aborted)throw cancel();
   if(present===false){
    const error=Error(message(
     'Tarayıcı müziği MP4’e kaydetmedi. Sekmeyi önde tutarak yeniden deneyin veya projeyi Studio’ya aktarın.',
     'The browser left music out of the MP4. Retry with this tab visible or export the saved project in Studio.'));
    error.code='MISSING_AUDIO';
    throw error;
   }
  }
  onProgress(1);
  return result;
 }finally{
  closed=true;
  clearTimeout(timeout);clearTimeout(tick);
  signal?.removeEventListener('abort',abort);
  document.removeEventListener('visibilitychange',visibility);
  if(rec){
   rec.onerror=rec.onstop=rec.ondataavailable=null;
   if(rec.state!=='inactive')try{rec.stop()}catch{}
  }
  for(const track of stream?.getTracks()??[]){track.onended=null;track.stop()}
  for(const track of sink?.stream.getTracks()??[])track.stop();
  if(ctx)ctx.close().catch(()=>{});
 }
}
