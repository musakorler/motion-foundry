import {pavilionEpisode} from './pavilion.js';
import {sample} from '../src/demos.js';

export const initial=__KEPLER__,pavilion=__PAVILION__;
export const sizes={'16:9':[1280,720],'9:16':[720,1280],'1:1':[900,900],'4:5':[864,1080]};
export const validDuration=d=>Number.isInteger(d)&&d>=3&&d<=15;
const key=(time,x=.5,y=.5,scale=1,opacity=1)=>({time,x,y,scale,opacity,rotation:0});
const asset=(id,keys,duration)=>({kind:'asset',value:id,width:1,height:1,start:0,end:duration,keys,ease:'smooth',color:'#ffffff'});
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,'0')).join('');

async function imageSource(data){
 const picture=new Image();
 picture.src=data;
 await picture.decode();
 const {naturalWidth:w,naturalHeight:h}=picture;
 if(!w||!h||w*h>48000000)throw Error('48 MP');
 return picture;
}
async function pictureWorld(data,ratio){
 const asset={id:'photo',name:'01',role:'location',data,frames:1,rate:1,ratio};
 const world={name:'Studio',notes:'',assets:[asset]};
 const bytes=new TextEncoder().encode(JSON.stringify({version:1,art:null,...world}));
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 return {hash,...world};
}
export async function loadPhoto(file){
 if(!/^image\/(png|webp|jpeg)$/.test(file.type)||file.size>16*1024**2)throw Error('PNG, JPEG, WebP · 16 MiB');
 const src=URL.createObjectURL(file);
 try{
  const im=await imageSource(src);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const s=Math.min(1,1920/Math.max(im.naturalWidth,im.naturalHeight));
  canvas.width=Math.max(1,Math.round(im.naturalWidth*s));canvas.height=Math.max(1,Math.round(im.naturalHeight*s));
  ctx.fillStyle='#101b2b';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const data=canvas.toDataURL('image/jpeg',.92);
  if(data.length>6600000||!data.startsWith('data:image/jpeg;base64,'))throw Error('JPEG · 5 MiB');
  return pictureWorld(data,canvas.width/canvas.height);
 }finally{URL.revokeObjectURL(src)}
}
export function episode(world,{preset,move,ratio,duration:d,audio,kicker,title},id){
 const [width,height]=sizes[ratio],tall=height>=width;
 if(preset==='4')return pavilionEpisode(world,{title,kicker,move,width,height,duration:d,audio,id:id||'start-4-'+move+'-'+rand()});
 const photo=preset==='3',layers=[];
 if(photo)layers.push(asset('photo',[key(0),key(d,.5,.5,1.075)],d));
 else{
  const sampleLayers=sample(world,+preset).layers;
  for(const l of sampleLayers.filter(l=>l.kind==='asset')){
   l.end=d;
   const hero=l.value==='rover';
   if(tall&&l.value!=='sky'){
    l.height=hero?(preset==='2'?.40:.34):.195;
    l.width=l.height*height/width;
   }
   for(const k of l.keys){
    k.time=k.time/6*d;
    if(tall){
     if(hero){k.x=.42+(k.x-.3)*.7;k.y=.66+(k.y-.58)*.6}
     if(l.value==='bird'){k.x=.72+(k.x-.6)*.55;k.y=.37+(k.y-.40)*.55}
    }
   }
   layers.push(l);
  }
 }
 const view=layers[0];
 if(move!=='natural'){
  const left=move==='left',near=move==='in';
  view.keys=move==='in'||move==='out'?[key(0,.5,.5,near?1:1.24),key(d,.5,.5,near?1.24:1)]:
    [key(0,left?.59:.41,.5,1.21),key(d,left?.41:.59,.5,1.21)];
 }
 const x=photo||tall?.5:.235,top=photo?.75:tall?.112:.10;
 const add=(kind,value,w,h,y,color,alpha=1)=>{
  const keys=[key(0,x,y+.025,1,0),key(d*.105,x,y,1,alpha),key(d*.58,x,y,1,alpha),key(d*.74,x,y-.015,1,0)];
  layers.push({kind,value,width:w,height:h,color,start:0,end:d,keys,ease:'smooth'});
 };
 if(photo&&(title||kicker))add('rect','',1,.241,top+.035,'#061221',.76);
 if(kicker)add('text',kicker,photo||tall?.78:.34,tall?.027:.036,top,'#ffcb85');
 if(title)add('text',title,photo||tall?.85:.40,tall?.071:.108,top+(kicker?(tall?.064:.082):.03),'#fff7e8');
 return {id:id||'start-'+preset+'-'+move+'-'+rand(),title:title||kicker||'Motion Foundry',
  world:world.hash,width,height,duration:d,fps:24,audio,background:'#0b162a',layers};
}
// Rebuild a Starter project from a strict subset of the Studio format.
// Untrusted file data never supplies URLs, rendering code, HTML, or arbitrary layers.
export async function resume(file){
 if(file.size>8*1024**2)throw Error('8 MiB');
 const {world,episode:e}=JSON.parse(await file.text());
 const [,preset,move]=/^start-([1234])-(natural|left|right|in|out)-[0-9a-f]{12}$/.exec(e.id)||[];
 const ratio=Object.keys(sizes).find(r=>sizes[r][0]===e.width&&sizes[r][1]===e.height);
 if(!ratio||!preset||!validDuration(e.duration)||typeof e.audio!=='boolean'||
  !Array.isArray(e.layers)||e.layers.length>6)throw Error('Studio');
 let locked=preset==='4'?pavilion:initial;
 if(preset==='3'){
  const data=world.assets[0].data;
  if(typeof data!=='string'||data.length>6600000||!/^data:image\/jpeg;base64,[\w+/]+=*$/.test(data))throw Error('JPEG');
  const img=await imageSource(data);
  locked=await pictureWorld(data,img.naturalWidth/img.naturalHeight);
 }
 if(locked.hash!==e.world||JSON.stringify(locked)!==JSON.stringify(world))throw Error('World');
 const text=color=>e.layers.find(l=>l.kind==='text'&&l.color===color)?.value||'';
 const controls={preset,move,ratio,duration:e.duration,audio:e.audio,kicker:text(preset==='4'?'#924328':'#ffcb85'),title:text(preset==='4'?'#202321':'#fff7e8')};
 if(controls.title.length>52||controls.kicker.length>34||JSON.stringify(episode(locked,controls,e.id))!==JSON.stringify(e))throw Error('Studio');
 return {world:locked,controls};
}
