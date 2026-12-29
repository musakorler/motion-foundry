import {join} from 'node:path';
import {mkdirSync,writeFileSync,copyFileSync} from 'node:fs';
import {build} from 'esbuild';
import {run,hf,hyperEnv} from '../../src/runtime.js';

// Ship Three as a separate, licensed vendor script like GSAP. This keeps
// the seek-driven drawing code independently inspectable by HyperFrames.
async function threeVendor(folder){
 const lib=join(import.meta.dirname,'../../node_modules/three');
 await build({entryPoints:[join(lib,'build/three.module.js')],bundle:true,minify:true,format:'iife',
  globalName:'THREE',legalComments:'inline',outfile:join(folder,'assets/three.min.js')});
 copyFileSync(join(lib,'LICENSE'),join(folder,'assets/three.LICENSE.txt'));
 return {name:'three-global',setup(b){
  b.onResolve({filter:/^three$/},()=>({path:'three',namespace:'vendor'}));
  b.onLoad({filter:/.*/,namespace:'vendor'},()=>({contents:'module.exports = window.THREE;'}));
 }};
}

export async function compose(folder,p,score,options){
 const {memory,...visual}=p;
 const {width,height,duration,fps}=p;
 mkdirSync(join(folder,'assets'),{recursive:true});
 mkdirSync(join(folder,'compositions'),{recursive:true});
 if(!p.promo){
  const {render:plate}=await import('../three/index.js');
  await plate({...options,project:p,backgroundOnly:true,output:join(folder,'assets/plate.mp4')});
 }else if(p.promo.footage){
  if(!options.footage)throw Error('Verified footage required');
  copyFileSync(options.footage,join(folder,'assets/plate.mp4'));
 }
 const video=!p.promo||p.promo.footage;
 const draw=p.promo?'drawPromo':'drawType';
 // Keep native 2D projects self-contained and independent of WebGL.
 const spatial=p.promo?.scenes.some(s=>s.kind==='wind3d'||s.kind==='daylight3d');
 const art=spatial?'promo-3d':p.promo?'promo':'type';
 copyFileSync(join(import.meta.dirname,'../../node_modules/gsap/dist/gsap.min.js'),join(folder,'assets/gsap.min.js'));
 const plugins=spatial?[await threeVendor(folder)]:[];
 await build({entryPoints:[join(import.meta.dirname,'../visual/'+art+'.js')],plugins,bundle:true,
  format:'iife',globalName:'TypeLayer',outfile:join(folder,'assets/scene.js')});
 writeFileSync(join(folder,'assets/config.js'),'window.styleProfile = '+JSON.stringify(visual,null,2)+';\n');
 if(score)copyFileSync(score,join(folder,'assets/score.wav'));
 const dim='data-width="'+width+'" data-height="'+height+'" data-duration="'+duration+'"';
 const sound=score?'<audio class="clip" id="music" data-start="0" data-duration="'+duration+'" data-track-index="2" src="assets/score.wav" data-volume="1"></audio>':'';
 writeFileSync(join(folder,'index.html'),[
 '<!doctype html><html><head><meta charset="utf-8"><title>Motion Foundry</title>',
 '<style>html,body,main{position:absolute;margin:0;inset:0;overflow:hidden;width:'+width+'px;height:'+height+'px;background:'+p.background+'}.plate,video{position:absolute;inset:0;width:100%;height:100%}.plate{z-index:2}</style>',
 spatial?'<script src="assets/three.min.js"></script>':'',
 '<script src="assets/gsap.min.js"></script><script src="assets/scene.js"></script><script src="assets/config.js"></script></head><body>',
 '<main id="root" data-composition-id="main" data-start="0" data-fps="'+fps+'" '+dim+'>',
 video?'<video class="clip" id="backdrop" src="assets/plate.mp4" muted playsinline data-start="0" data-duration="'+duration+'" data-track-index="0"></video>':'',
 '<div class="clip plate" id="plate" data-start="0" data-composition-id="scene" data-composition-src="compositions/scene.html" data-track-kind="graphics" data-track-index="1" '+dim+'></div>',
 sound,'</main><script>window.__timelines=window.__timelines||{};const master=gsap.timeline({paused:true});master.to({t:0},{t:'+duration+',duration:'+duration+',ease:"none"},0);window.__timelines.main=master;</script></body></html>'].join('\n'));
 writeFileSync(join(folder,'compositions/scene.html'),[
 '<template><style>#root{position:absolute;inset:0;overflow:hidden}</style>',
 '<div id="root" data-composition-id="scene" '+dim+'>',
 '<canvas id="art" width="'+width+'" height="'+height+'"></canvas></div>',
 '<script>const ctx=document.getElementById("art").getContext("2d"), clock={t:0};function draw(t){ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);window.TypeLayer.'+draw+'(ctx,window.styleProfile,t)}',
 'const timeline=gsap.timeline({paused:true});timeline.to(clock,{t:'+duration+',duration:'+duration+',ease:"none",onUpdate:()=>draw(clock.t)},0);window.__timelines=window.__timelines||{};window.__timelines.scene=timeline;window.addEventListener("hf-seek",event=>draw(event.detail.time));draw(0);</script>',
 '</template>'].join('\n'));
}
export async function render(options){
 const {project,dir,output,onStage,score}=options;
 const cwd=join(dir,'hyperframes');
 await compose(cwd,project,score,options);
 async function command(args){
  const {stdout}=await run(process.execPath,[hf,...args],{cwd,env:hyperEnv(),maxBuffer:16*1024*1024,timeout:3600000,windowsHide:true});
  return stdout;
 }
 onStage('HyperFrames · check');
 const check=JSON.parse(await command(['check','--json']));
 writeFileSync(join(dir,'hyperframes-check.json'),JSON.stringify(check,null,2));
 if(!check.ok||check.browserSkipped)throw Error('HyperFrames check failed: '+JSON.stringify(check).slice(-1600));
 onStage('HyperFrames · render');
 await command(['render','--fps',String(project.fps),'--quality','delivery','--workers','1','--browser-gpu','--output',output]);
}
