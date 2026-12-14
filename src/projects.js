import {promoTrack,promoIssue} from './promo-schema.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, renameSync } from 'node:fs';
import {join} from 'node:path';
import {root} from './runtime.js';

export const slug=z.string().regex(/^[a-z][a-z0-9-]{0,39}$/).refine(x=>!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(x),'Reserved file name');
const text=n=>z.string().trim().max(n).regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/);
const dimension=z.int().min(320).max(3840).multipleOf(2),color=z.string().regex(/^#[a-fA-F0-9]{6}$/);
export const fields={
 id:slug,brand:text(32),title:text(70).min(1),subtitle:text(110),endcard:text(48),
 width:dimension,height:dimension,fps:z.union([24,25,30,60].map(n=>z.literal(n))),duration:z.int().min(3).max(120),
 background:color,ink:color,accent:color,style:z.enum(['orbit','stack','wave']),
 camera:z.enum(['isometric','front','overhead','dolly']),motion:z.enum(['smooth','kinetic','minimal']),
 intensity:z.number().min(0).max(1),seed:z.int().min(1).max(999999),audio:z.boolean(),memory:text(800),
 engine:z.enum(['three','hyperframes','remotion','blender']),promo:promoTrack.optional()
};
export const projectSchema=z.strictObject(fields).refine(p=>p.width*p.height<=8294400,'Maximum area is 3840 × 2160')
 .superRefine((p,ctx)=>{const message=promoIssue(p);if(message)ctx.addIssue({code:'custom',path:['promo'],message})});
export const schema=()=>z.toJSONSchema(projectSchema);
export function parse(data){
 const result=projectSchema.safeParse(data);
 if(!result.success)throw Error(result.error.issues.map(i=>i.path.join('.')+' '+i.message).join(', '));
 return result.data;
}
export function contrast(a,b){
 function luminance(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
 }
 const x=luminance(a),y=luminance(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export function validate(project){
 const p=parse(project);
 if(contrast(p.background,p.ink)<4.5)throw Error('Choose more contrast between ink and background (at least 4.5:1).');
 return p;
}
export const read=path=>JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
export function saveJson(file,data){
 const pending=file+'.'+randomUUID()+'.tmp';
 writeFileSync(pending,JSON.stringify(data,null,2)+'\n',{mode:0o600});
 renameSync(pending,file);
}
export function workspace(base=root){
 const projectDir=join(base,'projects'),exports=join(base,'exports'),state=join(base,'.motion');
 for (const d of [projectDir,exports,state])mkdirSync(d,{recursive:true});
 const active=join(state,'active.json');
 function profiles(){
  const found=new Map();
  for(const dir of [join(root,'templates'),projectDir]){
   for(const file of readdirSync(dir).filter(f=>/^[a-z][a-z0-9-]*\.json$/.test(f)).sort()){
    try{
     const p=parse(read(join(dir,file)));
     if(file!==p.id+'.json')throw Error('Mismatched project id');
     found.set(p.id,p);
    }catch(e){
     if(dir!==projectDir)throw e;
     console.error('Skipping invalid local profile '+file+': '+e.message);
    }
   }
  }
  return [...found.values()];
 }
 function get(id){
  let key='orbit';
  if(id!=null)key=slug.parse(id);
  else if(existsSync(active)){
   try{key=slug.parse(read(active).id)}catch{console.error('Invalid active profile, using orbit')}
  }
  const list=profiles(),result=list.find(p=>p.id===key);
  if(!result&&id==null)return list.find(p=>p.id==='orbit');
  if(!result)throw Error('Unknown profile '+key);
  return result;
 }
 function save(config){
  const p=parse(config);
  saveJson(join(projectDir,p.id+'.json'),p);
  saveJson(active,{id:p.id});
  return p;
 }
 function history(){
  return readdirSync(exports).filter(id=>/^\d{8}T\d{9}Z-[a-z][a-z0-9-]+$/.test(id))
    .sort().reverse().flatMap(id=>{
     const folder=join(exports,id);
     if(!['report.json','movie.mp4','cover.jpg'].every(f=>existsSync(join(folder,f))))return [];
     let r,review;
     try{
      r=read(join(folder,'report.json'));
      if(r.id!==id||!r.passed||!projectSchema.safeParse(r.project).success)return [];
      review=existsSync(join(folder,'review.json'))?read(join(folder,'review.json')):null;
     }catch{return []}
     const p=r.project;
     return [{id,title:p.title,source:r.story?'story':r.cad?'cad':'studio',format:'mp4',profile:p.id,date:r.date,engine:p.engine,story:r.story,cad:!!r.cad,style:r.story?'story':r.cad?'massing':p.promo?'promo':p.style,camera:p.camera,motion:p.motion,seed:p.seed,
       url:'/exports/'+id+'/movie.mp4',cover:'/exports/'+id+'/cover.jpg',duration:p.duration,passed:r.passed,
       daily:r.daily,file:join(folder,'movie.mp4'),review}];
    });
 }
 function feedback(id,score,note){
  if(!history().some(h=>h.id===id))throw Error('Unknown export');
  const review=z.strictObject({score:z.int().min(1).max(5),note:text(500)}).parse({score,note});
  saveJson(join(exports,id,'review.json'),review);
  return review;
 }
 return {base,projectDir,exports,state,profiles,save,get,history,feedback};
}
