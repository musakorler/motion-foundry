import {spawn} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {join} from 'node:path';
import {build} from 'esbuild';
import puppeteer from 'puppeteer-core';
import {startRenderer} from './backend.js';

export async function bundle(story=false,cinema=false,realism=false){
 const result=await build({entryPoints:[join(import.meta.dirname,realism?'../realism-player.js':cinema?'../cinema.js':story?'../story.js':'../scene.js')],globalName:'Motion',bundle:true,format:'iife',minify:true,write:false,legalComments:'inline'});
 return result.outputFiles[0].text;
}
export async function render({project,output,ffmpeg,chrome,onStage,backgroundOnly=false,massing=null,story=null,cinema=null,realism=null,
 preferGPU=process.env.MOTION_GPU==='auto',onBackend=()=>{}}){
 const {width,height,duration,fps}=project;
 const source=await bundle(!!story,!!cinema,!!realism);
 // Canvas stories have no WebGL scene, so keep the existing path for them.
 const automatic=preferGPU===true&&!story;
 if(automatic)onStage('Three.js · checking WebGL 2');
 async function prepare(page){
  let pageFailure;
  page.on('pageerror',error=>{pageFailure=error.message});
  await page.setViewport({width,height});
  if(automatic)page.on('console',message=>{
   if(message.type()==='error'&&/THREE.WebGLProgram: Shader Error|WebGL context lost/i.test(message.text()))
    pageFailure='WebGL draw failed.';
  });
  await page.addScriptTag({content:source});
  const {memory,...visual}=project;
  await page.evaluate(async(p,backgroundOnly,massing,story,cinema,realism)=>{
   const canvas=document.createElement('canvas');
   if(story)canvas.getContext('2d',{willReadFrequently:true});
   canvas.width=p.width;canvas.height=p.height;
   const cut=story?await window.Motion.createStory(story.world):null;
   const scene=realism?window.Motion.createPlayer(canvas):cinema?await window.Motion.createCinema(canvas,cinema):story?{draw:time=>cut.frame(canvas,story.episode,time)}:massing?window.Motion.createMassing(canvas,massing):window.Motion.createScene(canvas,p,{backgroundOnly});
   if(cinema)window.framing=scene.framing;
   window.frame=async time=>{await scene.draw(time,realism);return canvas.toDataURL('image/jpeg',.98).split(',')[1]};
  },visual,backgroundOnly,massing,story?{episode:story.episode,world:story.world}:null,cinema,realism);
  return async i=>{
    const pixels=await page.evaluate(t=>window.frame(t),(i+(cinema?.startFrame??0))/fps);
    if(pageFailure)throw Error('Frame '+i+': '+pageFailure);
    if(!pixels)throw Error('Empty frame '+i);
    return Buffer.from(pixels,'base64');
  };
 }
 const {browser,page,readFrame,first,backend}=await startRenderer({
  launch:options=>puppeteer.launch(options),chrome,preferGPU:automatic,needsFloat:!!realism,prepare
 });
 try{
  onBackend(backend);
  if(automatic)onStage(backend.fallback?'Three.js · SwiftShader fallback · '+backend.fallback:'Three.js · Chrome auto · '+backend.device);
  // JPEG canvas frames are full range. FFmpeg 9 can preserve that range even
  // with yuv420p, so convert the samples before declaring limited-range H.264.
  const enc=spawn(ffmpeg,['-v','error','-nostdin','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0','-an',
   '-vf','scale=in_range=full:out_range=tv','-color_range','tv','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','fast',output],{stdio:['pipe','ignore','pipe'],windowsHide:true});
  let err='';
  enc.stderr.on('data',s=>err=(err+s).slice(-2000));
  const done=new Promise(resolve=>{enc.on('error',e=>{err=e.message;resolve(-1)});enc.on('close',resolve)});
  async function* frames(){
   for(let i=0;i<Math.round(duration*fps);i++){
    if(i%Math.max(1,Math.floor(fps/2))===0)onStage((story?'Canvas':'Three.js')+' · '+i+' / '+duration*fps);
    yield i===0&&first?first:await readFrame(i);
   }
  }
  try{await pipeline(frames(),enc.stdin)}catch(e){enc.kill();await done;throw Error(err||e.message)}
  if(await done!==0)throw Error('Encoder failed: '+err);
  if(cinema)return await page.evaluate(()=>window.framing.filter(item=>item.frames));
 }finally{await browser.close()}
}
