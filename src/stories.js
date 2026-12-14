import {z} from 'zod';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {root} from './runtime.js';
import {slug,fields,read,contrast} from './projects.js';
import {getWorld,listWorlds,createWorld,verifyWorld,demoWorld,pavilionWorld} from './worlds.js';
import {produce} from './render.js';
import {pavilionEpisode,pavilionLabel,pavilionTitle} from '../portable/pavilion.js';
import {sample} from './demos.js';

export const digest=z.string().regex(/^[0-9a-f]{64}$/);
const seconds=z.number().min(0).max(120);
const position=z.number().min(-3).max(4);
const fraction=z.number().min(.001).max(4);
const key=z.strictObject({time:seconds,x:position,y:position,rotation:z.number().min(-3600).max(3600),
 scale:z.number().min(.01).max(8),opacity:z.number().min(0).max(1)});
const layer=z.strictObject({
 kind:z.enum(['asset','rect','ellipse','text']),value:z.string().max(180),color:fields.accent,
 width:fraction,height:fraction,start:seconds,end:seconds,ease:z.enum(['smooth','linear','hold']),keys:z.array(key).min(1).max(100)
});
export const episodeSchema=z.strictObject({
 id:slug,title:fields.title,world:digest,width:fields.width,height:fields.height,duration:fields.duration,
 fps:fields.fps,audio:fields.audio,background:fields.background,layers:z.array(layer).min(1).max(60)
});
const sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
export function validateEpisode(input,world){
 const e=episodeSchema.parse(input);
 if(e.world!==world.hash)throw Error('Episode revision and world do not match.');
 if(e.width*e.height>8294400)throw Error('Maximum area is 3840 × 2160.');
 for(const [index,l] of e.layers.entries()){
  const fail=msg=>{throw Error('Layer '+(index+1)+' · '+msg)};
  if(l.start>=l.end||l.end>e.duration)fail('Check start/end seconds.');
  if(l.keys.some((k,i)=>k.time>e.duration||(i&&k.time<=l.keys[i-1].time)))fail('Keyframes must be strictly increasing within the timeline.');
  if(l.kind==='asset'&&!world.assets.some(a=>a.id===l.value))fail('Missing locked asset '+l.value);
  if(l.kind==='text'&&!l.value.trim())fail('Enter text or delete the layer.');
 }
 return e;
}
function folder(ws,id){return join(ws.projectDir,'stories',slug.parse(id))}
function readBounded(file){
 const stat=statSync(file);
 if(!stat.isFile()||stat.size>2*1024*1024)throw Error('Invalid local episode file.');
 return read(file);
}
function pinned(ws,id){
 const lock=join(folder(ws,id),'world.lock');
 if(!existsSync(lock))return null;
 return digest.parse(readFileSync(lock,'utf8').trim());
}
export function readStory(ws,id,revision){
 const e=readBounded(join(folder(ws,id),digest.parse(revision)+'.json'));
 if(e.id!==id||e.world!==pinned(ws,id)||sha(e)!==revision)throw Error('The saved episode or world lock changed. Restore the verified backup.');
 return validateEpisode(e,getWorld(ws,e.world));
}
export function saveStory(ws,input){
 const e=validateEpisode(input,getWorld(ws,digest.parse(input?.world)));
 const dir=folder(ws,e.id);
 mkdirSync(dir,{recursive:true});
 if(!existsSync(join(dir,'world.lock'))&&readdirSync(dir).some(f=>f.endsWith('.json')))throw Error('Missing world lock. Restore the episode from a backup.');
 try{writeFileSync(join(dir,'world.lock'),e.world,{flag:'wx',mode:0o600})}
 catch(err){if(err.code!=='EEXIST')throw err}
 if(pinned(ws,e.id)!==e.world)throw Error('Episode ID is locked to a different world. Create a separate episode ID.');
 const revision=sha(e);
 const file=join(dir,revision+'.json');
 try{writeFileSync(file,JSON.stringify(e),{flag:'wx',mode:0o600})}
 catch(err){if(err.code!=='EEXIST')throw err}
 readStory(ws,e.id,revision);
 return {id:e.id,title:e.title,world:e.world,revision};
}
export function listStories(ws){
 const dir=join(ws.projectDir,'stories');
 const stories=[],damaged=[],worlds=listWorlds(ws);
 const available=new Set(worlds.map(w=>w.hash));
 if(existsSync(dir))for(const id of readdirSync(dir).filter(k=>slug.safeParse(k).success)){
  const d=folder(ws,id);
  if(!statSync(d).isDirectory())continue;
  for(const file of readdirSync(d).filter(f=>/^[a-f0-9]{64}\.json$/.test(f))){
   const revision=file.slice(0,64);
   try{
    const e=readBounded(join(d,file));
    if(e.id!==id||!available.has(e.world)||e.world!==pinned(ws,id)||sha(e)!==revision)throw Error('Modified file');
    stories.push({id,revision,title:e.title,world:e.world,mtime:statSync(join(d,file)).mtimeMs});
   }catch{damaged.push({id,revision})}
  }
 }
 return {worlds,stories:stories.sort((a,b)=>b.mtime-a.mtime),damaged};
}
export function library(ws){
 let world;
 try{world=demoWorld(ws)}catch{return {...listStories(ws),demo:null,samples:[]}}
 const featured={};
 try{
  const gallery=pavilionWorld(ws);
  featured.pavilion=pavilionEpisode(gallery);
  featured.pavilionEn=pavilionEpisode(gallery,{title:pavilionTitle(false),kicker:pavilionLabel(false)});
 }catch{
  // A damaged sample must not prevent opening the user's other stories.
 }
 return {...listStories(ws),demo:world.hash,samples:[sample(world,1),sample(world,2)],...featured};
}
export function importStory(ws,bundle){
 const {world,episode}=z.strictObject({world:z.unknown(),episode:z.unknown()}).parse(bundle);
 verifyWorld(world);
 const e=validateEpisode(episode,world);
 const result=createWorld(ws,{name:world.name,notes:world.notes,assets:world.assets});
 if(result.hash!==world.hash)throw Error('World hash changed on import');
 return saveStory(ws,e);
}
export const storyRef=z.strictObject({id:slug,revision:digest});
export function compareStories(ws,input){
 const {base,next}=z.strictObject({base:storyRef,next:storyRef}).parse(input);
 function sources({id,revision}){
  const e=readStory(ws,id,revision),w=getWorld(ws,e.world);
  const ids=new Set(e.layers.filter(l=>l.kind==='asset').map(l=>l.value));
  const used=w.assets.filter(a=>ids.has(a.id)).map(({id,name,role})=>({id,name,role}));
  return {id,revision,title:e.title,world:e.world,used};
 }
 const before=sources(base),after=sources(next);
 const sameWorld=before.world===after.world;
 const includes=(list,a)=>sameWorld&&list.some(b=>b.id===a.id);
 return {sameWorld,before,after,
  shared:before.used.filter(a=>includes(after.used,a)),
  removed:before.used.filter(a=>!includes(after.used,a)),
  added:after.used.filter(a=>!includes(before.used,a))};
}
export async function renderStory(ws,ref,onStage){
 const {id,revision}=storyRef.parse(ref);
 const episode=readStory(ws,id,revision);
 const world=getWorld(ws,episode.world);
 const {assets}=world;
 const used=new Set(episode.layers.filter(l=>l.kind==='asset').map(l=>l.value));
 const {title,width,height,fps,duration,audio,background}=episode;
 const project={...read(join(root,'templates','orbit.json')),id,title,width,height,fps,duration,audio,background,
  ink:'#ffffff',accent:'#ff794e',engine:'three',brand:'',subtitle:'',endcard:'',seed:parseInt(episode.world.slice(0,6),16)%999999+1,memory:''};
 // Pick a contrasting placeholder for shared delivery metadata. Typography is per layer.
 if(contrast(background,project.ink)<4.5)project.ink='#000000';
 const story={episode,world:{assets:assets.filter(a=>used.has(a.id))},
  stamp:{id,revision,world:world.hash,assets:[...used]},
  verify(){readStory(ws,id,revision)}};
 return produce(ws,project,onStage,false,null,story);
}
