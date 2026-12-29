// Run from an installed development checkout with node tests/record-smoke.js.
// Embed the same JS in an offline file and decode the resulting bytes locally.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import puppeteer from 'puppeteer-core';
import {root,tools,run} from '../src/runtime.js';

const dir=mkdtempSync(join(tmpdir(),'foundry offline record '));
const {ffmpeg,ffprobe,chrome}=tools();
let browser;
try{
 const file=join(dir,'START.html');
 const bundle=await build({entryPoints:[join(root,'portable/record.js')],globalName:'Capture',bundle:true,write:false,format:'iife'});
 writeFileSync(file,'<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';script-src \'unsafe-inline\'"><button>Record</button><script>'+bundle.outputFiles[0].text+'</script>');
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--disable-background-networking']});
 const p=await browser.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
 await p.setOfflineMode(true);
 await p.goto(pathToFileURL(file).href);
 await p.evaluate(()=>{
  const tracks=[];
  const native=HTMLCanvasElement.prototype.captureStream;
  HTMLCanvasElement.prototype.captureStream=function(...args){
   const stream=native.apply(this,args);
   tracks.push(...stream.getTracks());return stream;
  };
  window.tracksClosed=()=>tracks.every(track=>track.readyState==='ended');
  window.options={
   width:640,height:360,duration:3,fps:24,
   async draw(canvas,t){
    const g=canvas.getContext('2d');
    g.fillStyle='#07343b';g.fillRect(0,0,640,360);
    g.fillStyle='#ff7633';g.fillRect(t*180,80,100,180);
   }
  };
  const {record,recordingFormat}=Capture;
  document.querySelector('button').onclick=()=>{
   const audio=window.music,expected=recordingFormat(audio);
   const progress=[];
   window.result=record({...window.options,audio,onProgress:x=>progress.push(x)}).then(async({blob,format,samples})=>{
    if(!audio)window.silentCapture=blob;
    const bytes=new Uint8Array(await blob.arrayBuffer());
    let s='';
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {samples,base64:btoa(s),format,type:blob.type,expected,progress,closed:tracksClosed()};
   });
  };
 });
 const check=async(audio,fallback=false)=>{
  await p.evaluate(({audio,fallback})=>{
   if(fallback){
    const supported=MediaRecorder.isTypeSupported.bind(MediaRecorder);
    MediaRecorder.isTypeSupported=type=>type.startsWith('video/webm')&&supported(type);
   }
   window.music=audio;
  },{audio,fallback});
  await p.click('button');
  const {samples,format,expected,base64,type,progress,closed}=await p.evaluate(()=>window.result);
  assert.equal(closed,true);
  assert.equal(type,'video/'+format);
  assert.ok(['mp4','webm'].includes(expected));
  if(fallback)assert.equal(format,'webm');
  assert.equal(progress.at(-1),1);
  assert.ok(progress.length>=25&&progress.every((x,i)=>!i||x>=progress[i-1]));
  const path=join(dir,'capture.'+format);
  writeFileSync(path,Buffer.from(base64,'base64'));
  const {stdout}=await run(ffprobe,['-v','error','-count_frames','-show_entries','stream=codec_name,codec_type,width,height,nb_read_frames,duration','-show_format','-of','json',path]);
  const data=JSON.parse(stdout),v=data.streams.find(s=>s.codec_type==='video'),a=data.streams.find(s=>s.codec_type==='audio');
  assert.ok(data.format.format_name.split(',').includes(format));
  assert.equal(!!a,audio);
  assert.equal(v.width,640);assert.equal(v.height,360);
  assert.ok(+v.nb_read_frames>=24);
  if(format==='mp4')assert.equal(samples,+v.nb_read_frames);
  assert.ok(format==='mp4'?v.codec_name==='h264':['vp8','vp9'].includes(v.codec_name));
  if(audio)assert.ok(['aac','opus'].includes(a.codec_name));
  const args=['-v','info','-i',path,'-map','0:v:0','-map','0:a?'];
  if(audio)args.push('-af','volumedetect');
  args.push('-f','null','-');
  const {stderr}=await run(ffmpeg,args,{timeout:15000});
  const duration=Number(stderr.match(/time=00:00:(\d+\.\d+)\s+bitrate=.*$/gm)?.at(-1)?.slice(11,16));
  assert.ok(duration>2.45&&duration<3.55,'Unexpected video duration '+duration+' '+stderr.slice(-350));
  if(audio)assert.ok(Number(stderr.match(/mean_volume: ([-\d.]+) dB/)?.[1])>-48);
  console.log(format,v.codec_name,a?.codec_name||'silent',v.nb_read_frames,'frames',duration,'seconds');
  return format;
 };
 const silent=await check(false);
 if(silent==='mp4'){
  // Replay the exact MP4 just verified by FFprobe. The recorder advertises AAC
  // and receives live audio, but the delivered file has only a video track.
  const missing=await p.evaluate(async()=>{
   const Native=window.MediaRecorder;
   let input=[],live=[],delivered=false,code='';
   window.MediaRecorder=class{
    static isTypeSupported(type){return type.startsWith('video/mp4')}
    constructor(stream,{mimeType}){this.stream=stream;this.mimeType=mimeType;this.state='inactive'}
    start(){
     this.state='recording';input=this.stream.getTracks();
     live=input.filter(t=>t.readyState==='live').map(t=>t.kind).sort();
    }
    stop(){
     this.state='inactive';
     this.ondataavailable?.(new BlobEvent('dataavailable',{data:window.silentCapture}));
     delivered=true;this.onstop?.();
    }
   };
   try{await Capture.record({...window.options,audio:true})}
   catch(e){code=e.code}
   finally{window.MediaRecorder=Native}
   return {code,live,delivered,closed:input.every(t=>t.readyState==='ended')};
  });
  assert.deepEqual(missing,{code:'MISSING_AUDIO',live:['audio','video'],delivered:true,closed:true});
  console.log('Silent MP4 rejected when music requested, both tracks closed');
 }else console.log('WebM-only capture, MP4 audio guard not exercised');
 await check(true);await check(true,true);
 const interruption=await p.evaluate(async()=>{
  const controller=new AbortController();
  const {record}=Capture;
  let abortName='';
  try{await record({...options,signal:controller.signal,onProgress:x=>{if(x>.1)controller.abort()}})}
  catch(e){abortName=e.name}
  let invalid=false;
  try{await record({...options,duration:16})}catch{invalid=true}
  return {abortName,invalid,closed:tracksClosed()};
 });
 assert.deepEqual(interruption,{abortName:'AbortError',invalid:true,closed:true});
 assert.deepEqual(errors,[]);
 console.log('Offline recording, fallback and cancellation passed');
}finally{
 await browser?.close();
 rmSync(dir,{recursive:true,force:true});
}
