import {z} from 'zod';
import {statSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {footprint,polygon} from './footprint.js';
import {root} from './runtime.js';
import {read} from './projects.js';
import {produce} from './render.js';

export const cadFields={
 points:z.array(z.tuple([z.number(),z.number()])).min(3).max(512),
 units:z.enum(['m','mm','cm','ft']),
 floors:z.int().min(1).max(80),
 floorHeight:z.number().min(1).max(10)
};
export function planData(data){
 const {points,units,floors,floorHeight}=z.strictObject(cadFields).parse(data);
 const ring=polygon(points,units);
 return {points:ring.points,units:'m',floors,floorHeight};
}
export function readPlan(file,args){
 if(!file || !/\.(dxf|mfplan\.json)$/i.test(file))throw Error('Select an ASCII DXF or a .mfplan.json plan.');
 const stat=statSync(file);
 if(!stat.isFile()||stat.size>8*1024**2)throw Error('Select a file up to 8 MiB.');
 if(/\.json$/i.test(file)){
  if(args.length)throw Error('Use the storeys and height saved in the plan.');
  return planData(read(file));
 }
 const [floors,floorHeight,layer,units]=args;
 const ring=footprint(readFileSync(file,'utf8'),{layer,units});
 for(const warning of ring.warnings)console.error(warning);
 return planData({points:ring.points,units:'m',floors:Number(floors),floorHeight:Number(floorHeight)});
}
export function renderCad(ws,input,onStage){
 const massing=planData(input);
 const project={...read(join(root,'templates','orbit.json')),id:'cad-study',title:'CAD · '+massing.floors+' × '+massing.floorHeight+' m',
  brand:'',subtitle:'',endcard:'',style:'stack',memory:'',background:'#eeede7',ink:'#183437',accent:'#d25838',
  engine:'three',width:1280,height:720,fps:24,duration:6,audio:false};
 return produce(ws,project,onStage,false,massing);
}
