// Synthetic skinned triangle. No actor likeness, private assets or downloads.
// Its three corners let us assert displacement for mouth, blink and expression.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {mouthShapes} from '../engines/visemes.js';
import {sampleFilm} from '../src/cinematic.js';
import {importProduction} from '../src/production-archive.js';

export function rigBytes(edit=()=>{}){
 const chunks=[],bufferViews=[],accessors=[];
 let bytes=0;
 function pack(values,type,count,extra={},joints=false){
  const b=Buffer.from(new (joints?Uint16Array:Float32Array)(values).buffer);
  chunks.push(b);
  bufferViews.push({buffer:0,byteOffset:bytes,byteLength:b.length});
  bytes+=b.length;
  accessors.push({bufferView:bufferViews.length-1,componentType:joints?5123:5126,count,type,...extra});
  return accessors.length-1;
 }
 const attributes={
  POSITION:pack([-.7,-.5,0,.7,-.5,0,0,.6,0],'VEC3',3,{min:[-.7,-.5,0],max:[.7,.6,0]}),
  JOINTS_0:pack(new Array(12).fill(0),'VEC4',3,{},true),
  WEIGHTS_0:pack([1,0,0,0,1,0,0,0,1,0,0,0],'VEC4',3)
 };
 const targetNames=['Smile','Close',...mouthShapes.map(v=>'viseme_'+v)];
 const targets=targetNames.map((name,i)=>{
  const dx=i===0?.4:0,dy=i===1?-.6:0,open=i>1?-i/24:0;
  return {POSITION:pack([0,open,0,dx,0,0,0,dy,0],'VEC3',3,{min:[0,Math.min(open,dy),0],max:[dx,0,0]})};
 });
 const times=pack([0,1],'SCALAR',2,{min:[0],max:[1]});
 function clip(name,angle){
  const output=pack([0,0,0,1,0,0,Math.sin(angle/2),Math.cos(angle/2)],'VEC4',2);
  return {name,samplers:[{input:times,output}],channels:[{sampler:0,target:{node:1,path:'rotation'}}]};
 }
 const animations=[clip('Lean',Math.PI/2),clip('Return',-Math.PI/2)];
 const m={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],
  nodes:[{name:'Root',children:[1,2]},{name:'Head Pivot',children:[3,4]},{name:'Face',mesh:0,skin:0},
   {name:'Eye.L'},{name:'Hand.R'}],
  skins:[{joints:[1,3,4]}],meshes:[{primitives:[{attributes,targets}],extras:{targetNames}}],
  animations,accessors,bufferViews,buffers:[{byteLength:bytes}]};
 edit(m);
 const json=Buffer.from(JSON.stringify(m)),n=Math.ceil(json.length/4)*4;
 const b=Buffer.alloc(28+n+bytes,32);
 b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);
 b.writeUInt32LE(n,12);b.write('JSON',16);json.copy(b,20);
 b.writeUInt32LE(bytes,n+20);b.write('BIN\0',n+24);Buffer.concat(chunks).copy(b,n+28);
 return b;
}

export function actorFilm(archive='0'.repeat(64)){
 const actor={
  rig:{eyes:['Eye.L'],blink:['Close']},
  clip:{name:'Return',speed:.25},
  gestures:[{node:'Hand.R',keys:[{frame:0,rotation:[0,0,0]},{frame:24,rotation:[45,0,0]}]}],
  expressions:[{target:'Smile',keys:[{frame:0,weight:0},{frame:24,weight:1}]}],
  blinks:[{frame:8,peak:10,end:13}],gaze:[{frame:0,pitch:0,yaw:0},{frame:12,pitch:0,yaw:30}]
 };
 const part={id:'deniz',shape:'glb',model:{archive,path:'rig.glb'},actor,keys:[{at:0,position:[0,0,0]}]};
 return {...sampleFilm(),id:'triangle',title:'Actor test',parts:[part],particles:[],
  shots:[{end:2,subject:'deniz',goal:'Review deformation',lens:28,camera:[{at:0,position:[0,0,4]}]}],
  sounds:[{at:.2,length:.4,type:'bell',hz:600,gain:.2}]};
}

export async function archiveRig(ws,home,b=rigBytes()){
 const source=join(home,'Synthetic rig');
 mkdirSync(source);
 writeFileSync(join(source,'rig.glb'),b);
 const {id}=await importProduction(ws,{source,title:'Synthetic test rig'});
 return actorFilm(id);
}
