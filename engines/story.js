import {drawPavilion} from './visual/pavilion.js';
import {drawOriginal} from './visual/observatory.js';
import {videoLayer} from './footage.js';
import {pose} from '../src/motion.js';

function type(ctx,text,w,h){
 const lines=text.split('\n');
 ctx.fillStyle=ctx.strokeStyle;
 ctx.font='700 100px system-ui, sans-serif';
 const span=Math.max(1,...lines.map(line=>ctx.measureText(line).width));
 const size=Math.min(w/span,h/(lines.length*120));
 ctx.scale(size,size);
 ctx.textAlign='center';ctx.textBaseline='middle';
 lines.forEach((line,i)=>ctx.fillText(line,0,(i-(lines.length-1)/2)*120));
}

function asset(ctx,entry,t,w,h){
 const {asset,image,frames}=entry;
 // Locations cover their frame. Preserve the aspect of other assets even if
 // the editor or an assistant supplies a non-proportional bounding box.
 const height=asset.role==='location'?Math.max(w/asset.ratio,h):Math.min(w/asset.ratio,h);
 const width=height*asset.ratio;
 ctx.beginPath();ctx.rect(-w/2,-h/2,w,h);ctx.clip();
 ctx.translate(-width/2,-height/2);
 if(asset.builtin){
  ctx.scale(width,height);
  ctx.beginPath();
  if(asset.builtin==='pavilion')drawPavilion(ctx,t);
  else drawOriginal(ctx,asset.builtin,t);
 }else if(entry.video){
  ctx.drawImage(entry.video.frame,0,0,width,height);
 }else{
  const current=Math.floor((t+1e-9)*asset.rate)%asset.frames;
  ctx.drawImage(frames?.[current]??image,0,0,width,height);
 }
}

export async function createStory(world,onError=console.error){
 const assets=new Map();
 let hasVideo=false,disposed=false,rendering=false,queued=null;
 const dispose=()=>{
  disposed=true;queued=null;
  for(const entry of assets.values()){
   entry.video?.dispose();entry.frames?.forEach(img=>img.close());
  }
 };
 try{
 for(const asset of world.assets){
  let image,frames,video;
  if(asset.clip){video=await videoLayer(asset);hasVideo=true}
  else if(!asset.builtin){
   image=new Image();
   image.src=asset.data;
   await image.decode();
   const ratio=(image.naturalWidth/asset.frames)/image.naturalHeight;
   if(Math.abs(asset.ratio-ratio)>1e-6)throw Error('Check image dimensions and EXIF orientation.');
   // Crop first to prevent bilinear filtering from mixing adjacent poses.
   if(asset.frames>1){
    const w=image.naturalWidth/asset.frames;
    frames=await Promise.all(Array.from({length:asset.frames},(_,i)=>createImageBitmap(image,i*w,0,w,image.naturalHeight)));
   }
  }
  assets.set(asset.id,{asset,image,frames,video});
 }
 }catch(e){dispose();throw e}
 async function frame(canvas,episode,time){
  const {width,height,background,layers}=episode;
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(1,0,0,1,0,0);
  ctx.imageSmoothingQuality='high';
  ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
  for(const layer of layers){
   if(time<layer.start||time>=layer.end&&!(layer.end===episode.duration&&time===episode.duration))continue;
   const p=pose(layer,time);
   if(p.opacity<=0)continue;
   const w=width*layer.width,h=height*layer.height;
   const entry=layer.kind==='asset'?assets.get(layer.value):null;
   if(entry?.video)await entry.video.seek(time-layer.start);
   ctx.save();
   try{
    ctx.translate(width*p.x,height*p.y);ctx.rotate(p.rotation*Math.PI/180);ctx.scale(p.scale,p.scale);
    ctx.globalAlpha=p.opacity;
    ctx.fillStyle=ctx.strokeStyle=layer.color;
    if(layer.kind==='rect')ctx.fillRect(-w/2,-h/2,w,h);
    if(layer.kind==='ellipse'){
     ctx.beginPath();ctx.ellipse(0,0,w/2,h/2,0,0,2*Math.PI);ctx.fill();
    }
    if(layer.kind==='text')type(ctx,layer.value,w,h);
    if(layer.kind==='asset'){
     if(!assets.has(layer.value))throw Error('Unknown cast or location ID');
     asset(ctx,assets.get(layer.value),time-layer.start,w,h);
    }
   }finally{ctx.restore()}
  }
 }
 // Live preview drops intermediate seeks if decoding lags. Export always
 // awaits frame() on the output canvas and never skips a timeline position.
 const scratch=document.createElement('canvas');
 function draw(canvas,episode,time){
  if(!hasVideo){frame(canvas,episode,time).catch(onError);return}
  queued={canvas,episode,time};
  if(!rendering)drain();
 }
 async function drain(){
  rendering=true;
  try{
   while(queued&&!disposed){
    const {canvas,episode,time}=queued;queued=null;
    await frame(scratch,episode,time);
    if(disposed)break;
    if(canvas.width!==scratch.width)canvas.width=scratch.width;
    if(canvas.height!==scratch.height)canvas.height=scratch.height;
    canvas.getContext('2d').drawImage(scratch,0,0);
   }
  }catch(e){if(!disposed)onError(e)}
  finally{rendering=false}
 }
 return {draw,pose,frame,dispose};
}
