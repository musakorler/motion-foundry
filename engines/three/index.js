import {spawn} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {join} from 'node:path';
import {build} from 'esbuild';
import puppeteer from 'puppeteer-core';

export async function bundle(story=false,cinema=false){
 const result=await build({entryPoints:[join(import.meta.dirname,cinema?'../cinema.js':story?'../story.js':'../scene.js')],globalName:'Motion',bundle:true,format:'iife',minify:true,write:false,legalComments:'inline'});
 return result.outputFiles[0].text;
}
export async function render({project,output,ffmpeg,chrome,onStage,backgroundOnly=false,massing=null,story=null,cinema=null}){
 const {width,height,duration,fps}=project;
 const gpu=cinema&&process.env.MOTION_GPU==='auto';
 const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run',...(gpu?[]:['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]});
 try{
  const page=await browser.newPage();
  let pageFailure;
  page.on('pageerror',error=>{pageFailure=error.message});
  await page.setViewport({width,height});
  await page.setOfflineMode(true);
  await page.addScriptTag({content:await bundle(!!story,!!cinema)});
  const {memory,...visual}=project;
  await page.evaluate(async(p,backgroundOnly,massing,story,cinema)=>{
   const canvas=document.createElement('canvas');
   if(story)canvas.getContext('2d',{willReadFrequently:true});
   canvas.width=p.width;canvas.height=p.height;
   const cut=story?await window.Motion.createStory(story.world):null;
   const scene=cinema?await window.Motion.createCinema(canvas,cinema):story?{draw:time=>cut.frame(canvas,story.episode,time)}:massing?window.Motion.createMassing(canvas,massing):window.Motion.createScene(canvas,p,{backgroundOnly});
   if(cinema)window.framing=scene.framing;
   window.frame=async time=>{await scene.draw(time);return canvas.toDataURL('image/jpeg',.98).split(',')[1]};
  },visual,backgroundOnly,massing,story?{episode:story.episode,world:story.world}:null,cinema);
  const enc=spawn(ffmpeg,['-v','error','-nostdin','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','fast',output],{stdio:['pipe','ignore','pipe'],windowsHide:true});
  let err='';
  enc.stderr.on('data',s=>err=(err+s).slice(-2000));
  const done=new Promise(resolve=>{enc.on('error',e=>{err=e.message;resolve(-1)});enc.on('close',resolve)});
  async function* frames(){
   for(let i=0;i<Math.round(duration*fps);i++){
    if(i%Math.max(1,Math.floor(fps/2))===0)onStage((story?'Canvas':'Three.js')+' · '+i+' / '+duration*fps);
    const pixels=await page.evaluate(t=>window.frame(t),(i+(cinema?.startFrame??0))/fps);
    if(pageFailure)throw Error('Frame '+i+': '+pageFailure);
    if(!pixels)throw Error('Empty frame '+i);
    yield Buffer.from(pixels,'base64');
   }
  }
  try{await pipeline(frames(),enc.stdin)}catch(e){enc.kill();await done;throw Error(err||e.message)}
  if(await done!==0)throw Error('Encoder failed: '+err);
  if(cinema)return await page.evaluate(()=>window.framing.filter(item=>item.frames));
 }finally{await browser.close()}
}
