// An original, procedural tabletop robot. The only inputs are local geometry
// and a Turkish system voice. No source artwork or downloaded rig is needed.
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {importProduction} from '../src/production-archive.js';
import {renderDialogue,voices} from '../src/dialogue.js';
import {preflightCinema,renderCinema} from '../src/cinematic.js';
import {mouthShapes} from '../engines/visemes.js';
import {SphereGeometry,TorusGeometry,TubeGeometry,CatmullRomCurve3,Vector3,Color} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Write a self-contained GLB. Vertex deltas are relative to the rest pose.
function robot(){
 const nodes=[],meshes=[],materials=[],accessors=[],bufferViews=[],chunks=[];
 let size=0;
 function buffer(data,type){
  const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
  const view=bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length})-1;
  chunks.push(b);size+=b.length;
  const a={bufferView:view,type,componentType:type==='SCALAR'?5125:5126,count:type==='SCALAR'?data.length:data.length/3};
  if(type==='VEC3'){
   const box=[Infinity,Infinity,Infinity],max=box.map(x=>-x);
   for(let i=0;i<data.length;i++){
    box[i%3]=Math.min(box[i%3],data[i]);max[i%3]=Math.max(max[i%3],data[i]);
   }
   a.min=box;a.max=max;
  }
  return accessors.push(a)-1;
 }
 function group(parent,name,translation=[0,0,0]){
  const index=nodes.push({translation,...(name?{name}:{})})-1;
  if(parent!==null)(nodes[parent].children??=[]).push(index);
  return index;
 }
 function material(color,metallicFactor=0,roughnessFactor=.39){
  return materials.push({pbrMetallicRoughness:{baseColorFactor:[...new Color(color).toArray(),1],metallicFactor,roughnessFactor}})-1;
 }
 function add(parent,geo,mat,targets={}){
  const pos=geo.attributes.position.array;
  const primitive={attributes:{POSITION:buffer(pos,'VEC3'),NORMAL:buffer(geo.attributes.normal.array,'VEC3')},material:mat};
  if(geo.index)primitive.indices=buffer(Uint32Array.from(geo.index.array),'SCALAR');
  const names=Object.keys(targets),mesh={primitives:[primitive]};
  if(names.length){
   mesh.extras={targetNames:names};
   primitive.targets=names.map(name=>{
    const delta=new Float32Array(pos.length);
    for(let i=0;i<pos.length;i+=3)delta.set(targets[name](pos[i],pos[i+1],pos[i+2]),i);
    return {POSITION:buffer(delta,'VEC3')};
   });
  }
  nodes[group(parent)].mesh=meshes.push(mesh)-1;
 }
 const orb=(p,mat,x,y,z,w,h,d,morph)=>add(p,new SphereGeometry(1,32,20).scale(w,h,d).translate(x,y,z),mat,morph);
 const box=(p,mat,x,y,z,w,h,d,r)=>add(p,new RoundedBoxGeometry(w,h,d,4,r).translate(x,y,z),mat);
 const stroke=(p,mat,pts,r)=>add(p,new TubeGeometry(new CatmullRomCurve3(pts.map(v=>new Vector3(...v))),24,r,10),mat);
 const ivory=material('#ffedcd'),white=material('#ffffff',0,.23),ink=material('#11162e',.04,.53),
  teal=material('#03948d',.05),mint=material('#4bf1d2'),copper=material('#ed752e',.14),
  pink=material('#fa8164'),gold=material('#fdb733',.18),steel=material('#385061',.65),iris=material('#006165');
 const body=group(null,'Body'),neck=group(body,'Neck',[0,-.93,0]),head=group(neck,'Head',[0,.93,0]);
 box(body,teal,0,-1.89,0,2.03,1.31,1.15,.41);
 box(body,ivory,0,-1.92,.17,1.84,1.16,1.02,.38);
 box(body,ink,0,-1.73,.676,.68,.31,.1,.05);
 for(let i=-2;i<=2;i++)box(body,i<1?mint:gold,i*.112,-1.73,.74,.057,.17-.023*Math.abs(i),.034,.014);
 orb(body,steel,0,-1.29,0,.61,.18,.43);
 box(neck,steel,0,-.1,0,.69,.73,.56,.16);
 for(const y of [-.22,-.11,0])add(neck,new TorusGeometry(.35,.041,10,36).rotateX(Math.PI/2).translate(0,y,0),gold);
 box(head,teal,0,0,-.055,2.25,1.71,1.35,.54);
 box(head,ivory,0,0,.087,2.2,1.69,1.23,.515);
 const lid={Blink:(x,y)=>[0,-y*.91,0]};
 const blink={Blink:(x,y,z)=>[0,-y*.985,-z*.9]};
 for(const side of [-1,1]){
  const arm=group(body,side<0?'ShoulderL':'ShoulderR',[side*1.12,-1.71,0]);
  orb(arm,steel,0,0,0,.36,.4,.38);
  box(arm,copper,side*.12,-.12,0,.55,.9,.83,.27);
  for(const [offset,mat,w,h] of [[1.06,ink,.205,.47],[1.16,copper,.2,.429],[1.26,gold,.15,.32],[1.33,teal,.115,.205]])
   orb(head,mat,side*offset,-.016,0,w,h,h);
  const eye=group(head,side<0?'EyeL':'EyeR',[side*.403,.086,.639]);
  orb(eye,ink,0,0,.034,.264,.302,.117,lid);
  orb(eye,white,0,0,.055,.245,.279,.115,blink);
  orb(eye,iris,0,0,.158,.174,.211,.066,blink);
  orb(eye,ink,0,.015,.192,.137,.167,.056,blink);
  orb(eye,white,-.047,.09,.241,.047,.052,.012,blink);
  orb(eye,mint,.064,-.068,.242,.018,.021,.009,blink);
  const brow=group(head,side<0?'BrowL':'BrowR',[side*.41,.433,.677]);
  stroke(brow,ink,[[-.181,0,0],[0,.055,0],[.181,0,0]],.037);
  for(const x of [-.181,.181])orb(brow,ink,x,0,0,.037,.037,.037);
  orb(head,pink,side*.576,-.221,.686,.118,.046,.024);
  for(let k=0;k<3;k++)orb(head,ivory,side*(.519+k*.049),-.219,.712,.01,.011,.005);
 }
 orb(head,copper,0,-.135,.693,.089,.062,.075);
 // Mouth aperture, inner lip and chin share all fourteen speech poses.
 const shapes={PP:[.84,.06],FF:[.99,.18],TH:[.9,.25],DD:[.83,.27],kk:[.92,.52],CH:[.62,.43],
  SS:[1.02,.2],nn:[.97,.32],RR:[.84,.48],aa:[1.06,1],E:[1.18,.64],I:[1.12,.37],O:[.65,.91],U:[.48,.57]};
 for(const layer of ['lip','inside','tongue','jaw']){
  const [y,z,w,h,d,mat]={
   lip:[-.391,.712,.284,.068,.033,copper],inside:[-.39,.741,.253,.048,.023,ink],
   tongue:[-.419,.763,.124,.014,.008,pink],jaw:[-.638,.608,.346,.084,.06,ivory]
  }[layer];
  const morph={Smile:x=>layer==='jaw'?[0,0,0]:[x*.13,.102*(x/.284)**2,0]};
  for(const code of mouthShapes){
   const [scale,open]=shapes[code];
   morph['viseme_'+code]=(x,v)=>[x*(scale-1),layer==='jaw'?-.093*open:
    layer==='tongue'?(v-y)/h*(.036*open-.009)+.0228-.092*open:
    (v-y)/h*(.109*open-.034)-.044*open,0];
  }
  orb(head,mat,0,y,z,w,h,d,morph);
 }
 const aerial=group(head,'Aerial',[.53,.76,.015]);
 stroke(aerial,steel,[[0,0,0],[.08,.184,0],[.19,.328,0]],.029);
 orb(aerial,teal,0,0,0,.126,.116,.127);
 orb(aerial,gold,.19,.328,0,.129,.129,.129);
 const manifest={asset:{version:'2.0'},scene:0,scenes:[{nodes:[body]}],nodes,meshes,materials,accessors,bufferViews,buffers:[{byteLength:size}]};
 const json=Buffer.from(JSON.stringify(manifest)),n=Math.ceil(json.length/4)*4;
 const b=Buffer.alloc(28+n+size,32);
 b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);
 b.writeUInt32LE(n,12);b.write('JSON',16);json.copy(b,20);
 b.writeUInt32LE(size,n+20);b.write('BIN\0',n+24);Buffer.concat(chunks).copy(b,n+28);
 return b;
}

function scene(archive,dialogue,resolution){
 const turn=(node,...poses)=>({node,keys:poses.map(([frame,x,y,z])=>({frame,rotation:[x,y,z]}))});
 const actor={
  rig:{eyes:['EyeL','EyeR'],blink:['Blink']},
  gaze:[[0,18,-5],[8,18,-5],[12,0,0],[54,1,0],[60,-9,2],[67,0,0],[95,0,0]].map(([frame,yaw,pitch])=>({frame,yaw,pitch})),
  blinks:[{frame:9,peak:11,end:14},{frame:60,peak:62,end:65}],
  expressions:[{target:'Smile',keys:[[0,.42],[15,.98],[27,.55],[48,.35],[70,.59],[84,1],[95,.98]].map(([frame,weight])=>({frame,weight}))}],
  gestures:[
   turn('Head',[0,-3,11,-6],[12,0,4,-5],[17,6,1,1],[24,-3,-3,2],[40,1,-2,4],[55,-4,2,-2],[68,4,-2,0],[78,-4,0,4],[95,-1,0,6]),
   turn('Neck',[0,0,0,-4],[24,0,0,1],[64,0,0,-2],[95,0,0,1]),
   turn('BrowL',[0,0,0,-8],[15,0,0,9],[44,0,0,-5],[75,0,0,11],[95,0,0,4]),
   turn('BrowR',[0,0,0,11],[15,0,0,-13],[44,0,0,8],[75,0,0,-11],[95,0,0,-4]),
   turn('ShoulderL',[0,0,0,-3],[16,0,0,-18],[35,0,0,-8],[95,0,0,-3]),
   turn('ShoulderR',[0,0,0,3],[57,0,0,18],[69,0,0,7],[95,0,0,4]),
   turn('Aerial',[0,0,0,-15],[16,0,0,11],[24,0,0,-8],[33,0,0,5],[50,0,0,0],[83,0,0,-12],[95,0,0,6])
  ]
 };
 const part=(id,shape,color,size,position)=>({id,shape,color,size,roughness:.71,metal:0,keys:[{at:0,position}]});
 return {id:'orbit-hello',title:'Merhaba!',fps:24,aspect:'16:9',resolution,dialogue,
  environment:{sky:'#00384e',horizon:'#05606d',sun:'#ffe6c6',sunPosition:[-3,5,6],fog:.004,seed:755},
  parts:[{id:'orbit',shape:'glb',model:{archive,path:'orbit.glb'},actor,keys:[{at:0,position:[0,0,0]}]},
   part('backdrop','box','#016773',[40,30,.2],[0,0,-6]),
   part('halo','ball','#009887',[7.6,7.6,.33],[-.3,-.9,-5.2]),
   part('ring','ring','#f8b74c',[8.45,8.45,.45],[-.3,-.9,-5.4]),
   ...[[-2.91,.59,.108],[-2.63,.93,.061],[2.59,-.8,.095],[2.87,-1.24,.16],[2.76,1.44,.075]].map(([x,y,r],i)=>
    part('bead-'+i,'ball',i%2?'#fee698':'#8df9dd',[2*r,2*r,2*r],[x,y,-2]))],
  shots:[{end:4,subject:'orbit',goal:'A glance, a greeting and a smile.',lens:45,fStop:2.8,
   camera:[{at:0,position:[.52,.12,8.82],target:[0,-.343,0]},{at:4,position:[-.1,0,8.17],target:[0,-.343,0]}]}],
  particles:[],sounds:[]};
}

export async function demo(ws=workspace(),resolution='720p'){
 const [voice]=await voices();
 if(!voice)throw Error('Install a Turkish system voice or eSpeak NG first. Check with node src/cli.js voices.');
 const dir=mkdtempSync(join(ws.state,'actor-demo-'));
 let archive;
 try{
  writeFileSync(join(dir,'orbit.glb'),robot());
  archive=await importProduction(ws,{source:dir,title:'Orbit · procedural demo'});
 }finally{rmSync(dir,{recursive:true,force:true})}
 const take=await renderDialogue(ws,{id:'orbit',fps:24,frames:96,lines:[{
  actor:'orbit',startFrame:15,endFrame:89,text:'Merhaba! Birlikte bir film yapalım mı?',voice:voice.voice,emotion:'warm',wpm:184,pitch:1
 }]});
 const film=scene(archive.id,take.id,resolution);
 await preflightCinema(ws,film);
 return renderCinema(ws,film,console.error);
}

if(import.meta.main)console.log(JSON.stringify(await demo(),null,2));
