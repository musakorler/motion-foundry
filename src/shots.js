import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {root} from './runtime.js';
import {shotcraft} from '../scripts/shotcraft.js';

export function shots(query=''){
 const q=query.toLowerCase().trim();
 const presets=JSON.parse(readFileSync(join(root,'examples/shot-library.json'),'utf8')).filter(p=>JSON.stringify(p).toLowerCase().includes(q));
 const guides=[];
 if(existsSync(shotcraft)){
  for(const dir of readdirSync(shotcraft,{withFileTypes:true})){
   if(!dir.isDirectory())continue;
   for(const f of readdirSync(join(shotcraft,dir.name),{withFileTypes:true})){
    if(!f.isFile()||!f.name.endsWith('.md'))continue;
    const id=dir.name+'/'+f.name.slice(0,-3);
    if(id.toLowerCase().includes(q))guides.push(id);
   }
  }
 }
 return {presets,guides:guides.sort()};
}
export function shot(id){
 if(!id||!shots().guides.includes(id))throw Error('Unknown shot. List available guides or install with npm run setup -- --shotcraft.');
 return {id,source:'Video Shotcraft',reference:readFileSync(join(shotcraft,id+'.md'),'utf8')};
}
