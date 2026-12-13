// Deliberately smaller than the glTF standard. Validate every resource before
// handing the original bytes to the isolated viewer, including unused resources.
import {png,jpeg} from './worlds.js';

const MiB=1024**2;
const allowed=new Set(['KHR_lights_punctual','KHR_materials_unlit','KHR_materials_emissive_strength',
 'KHR_mesh_quantization','KHR_texture_transform','EXT_materials_bump','EXT_mesh_gpu_instancing']);
function check(ok,reason='invalid structure'){
 if(!ok)throw Error('Unsupported GLB: '+reason+'.');
}
const int=n=>Number.isSafeInteger(n)&&n>=0;
function array(v,max,min=0){
 if(v===undefined&&!min)return [];
 check(Array.isArray(v)&&v.length>=min&&v.length<=max,'invalid or oversized collection');
 return v;
}
function get(list,i){
 check(int(i)&&i<list.length&&list[i]!==null,'invalid reference');
 return list[i];
}
function validateJSON(m){
 let budget=400000;
 function walk(v,d){
  check(--budget>=0&&d<=48,'JSON complexity limit');
  if(typeof v==='number')check(Number.isFinite(v));
  if(!v||typeof v!=='object')return;
  for(const [key,value] of Object.entries(v)){
   check(!['uri','url','prototype','constructor','__proto__'].includes(key),'use embedded resources only');
   if(key==='extensions')check(value&&Object.keys(value).every(x=>allowed.has(x)),'unsupported extension');
   walk(value,d+1);
  }
 }
 walk(m,0);
 check(m?.asset?.version==='2.0','expected glTF 2.0');
 for(const name of [...array(m.extensionsUsed,32),...array(m.extensionsRequired,32)])
  check(allowed.has(name),'unsupported compression or extension');
}

function resources(m,bin){
 const buffer=array(m.buffers,1,1)[0];
 check(int(buffer.byteLength)&&buffer.byteLength<=bin.length&&bin.length-buffer.byteLength<4,'invalid binary length');
 const views=array(m.bufferViews,16000,1);
 let referenced=0;
 for(const v of views){
  const {byteOffset:start=0,byteLength:n,byteStride:stride}=v;
  check(v.buffer===0&&int(start)&&int(n)&&n>0&&start+n<=buffer.byteLength,'buffer view outside binary');
  check(stride===undefined||(int(stride)&&stride>=4&&stride<=252&&stride%4===0),'invalid stride');
  // Multiple overlapping views can otherwise force many copies of a small BIN.
  check((referenced+=n)<=96*MiB,'buffer view budget exceeded');
 }
 const images=array(m.images,64),textures=array(m.textures,128),samplers=array(m.samplers,128);
 let pixels=0;
 const imagePixels=images.map(image=>{
  const v=get(views,image.bufferView),start=v.byteOffset??0;
  check(v.byteStride===undefined&&v.byteLength<=8*MiB,'invalid embedded texture');
  // Some exporters include up to three alignment zeros in the image view.
  let end=start+v.byteLength;
  while(end>start+v.byteLength-3&&bin[end-1]===0)end--;
  const data=bin.subarray(start,end);
  check(['image/png','image/jpeg'].includes(image.mimeType),'embed static PNG or JPEG textures');
  const [w,h]=image.mimeType==='image/png'?png(data):jpeg(data);
  check(w<=4096&&h<=4096&&(pixels+=w*h)<=16e6,'image budget exceeded');
  return w*h;
 });
 let texels=0;
 for(const t of textures){
  check((texels+=get(imagePixels,t.source))<=24e6,'texture budget exceeded');
  if(t.sampler!==undefined)get(samplers,t.sampler);
 }
 const accessors=array(m.accessors,16000,1);
 let bytes=0;
 for(const a of accessors){
  const v=get(views,a.bufferView),offset=a.byteOffset??0;
  const size=({5120:1,5121:1,5122:2,5123:2,5125:4,5126:4})[a.componentType];
  const components=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16})[a.type];
  const packed=size*components,stride=v.byteStride??packed;
  check(!a.sparse&&int(a.count)&&a.count>0&&a.count<=3000000&&int(a.componentType)&&int(packed)&&
   int(offset)&&((v.byteOffset??0)+offset)%size===0&&stride>=packed&&
   offset+(a.count-1)*stride+packed<=v.byteLength,'invalid or out-of-bounds accessor');
  check((bytes+=stride*a.count)<=96*MiB,'accessor budget exceeded');
 }
 return accessors;
}

function geometry(m,accessors){
 const materials=array(m.materials,1024),meshes=array(m.meshes,2048,1);
 let primitives=0,morphVertices=0;
 return meshes.map(mesh=>{
  let work=0;
  for(const p of array(mesh.primitives,128,1)){
   const pos=get(accessors,p.attributes?.POSITION);
   check(pos.type==='VEC3'&&Object.keys(p.attributes).length<=24&&++primitives<=4096,'invalid geometry');
   if(p.material!==undefined)get(materials,p.material);
   // Allow face rigs with 52 expression channels plus visemes. Bound
   // expanded morph textures even if a file repeats the same accessor.
   const targets=array(p.targets,96);
   check((morphVertices+=pos.count*targets.length)<=3000000,'morph target budget exceeded');
   for(const attrs of [p.attributes,...targets]){
    check(Object.keys(attrs).length<=24);
    for(const id of Object.values(attrs))check(get(accessors,id).count===pos.count,'mismatched vertex counts');
   }
   let vertices=pos.count;
   if(p.indices!==undefined){
    const indices=get(accessors,p.indices);
    check(indices.type==='SCALAR'&&[5121,5123,5125].includes(indices.componentType),'invalid indices');
    vertices=Math.max(vertices,indices.count);
   }
   work+=vertices;
  }
  return work;
 });
}

function graph(m,accessors,meshCost){
 const nodes=array(m.nodes,5000,1),scenes=array(m.scenes,32,1),skins=array(m.skins,128);
 get(scenes,m.scene??0);
 const parent=new Set();
 let instances=0,draw=0;
 for(const n of nodes){
  for(const child of array(n.children,nodes.length)){
   get(nodes,child);
   check(!parent.has(child),'shared node or duplicate child');
   parent.add(child);
  }
  if(n.skin!==undefined)get(skins,n.skin);
  const batch=n.extensions?.EXT_mesh_gpu_instancing;
  let count=1;
  if(batch){
   const attrs=Object.values(batch.attributes??{});
   check(n.mesh!==undefined&&attrs.length&&attrs.length<=12,'invalid instancing attributes');
   count=get(accessors,attrs[0]).count;
   check(attrs.every(i=>get(accessors,i).count===count),'inconsistent instance count');
  }
  if(n.mesh!==undefined){
   const cost=get(meshCost,n.mesh);
   check((instances+=count)<=32768&&(draw+=cost*count)<=12e6,'draw budget exceeded');
  }
 }
 const seen=new Set();
 function visit(i,depth){
  check(depth<=128&&!seen.has(i),'cyclic or deep node graph');
  seen.add(i);
  for(const j of nodes[i].children??[])visit(j,depth+1);
 }
 nodes.forEach((_,i)=>{if(!parent.has(i))visit(i,0)});
 check(seen.size===nodes.length,'cyclic node graph');
 const roots=new Set();
 for(const scene of scenes)for(const i of array(scene.nodes,nodes.length,1)){
  get(nodes,i);
  check(!parent.has(i)&&!roots.has(i),'node reused as a scene root');
  roots.add(i);
 }
 for(const skin of skins){
  for(const id of array(skin.joints,256,1))get(nodes,id);
  if(skin.inverseBindMatrices!==undefined)get(accessors,skin.inverseBindMatrices);
 }
 let keys=0;
 for(const clip of array(m.animations,64)){
  const samplers=array(clip.samplers,2000,1);
  for(const channel of array(clip.channels,2000,1)){
   get(nodes,channel.target?.node);
   const sampler=get(samplers,channel.sampler);
   const time=get(accessors,sampler.input),values=get(accessors,sampler.output);
   check(time.type==='SCALAR'&&(keys+=time.count+values.count)<=2e6,'animation budget exceeded');
  }
 }
}

export function checkGlb(b){
 check(Buffer.isBuffer(b)&&b.length>=32&&b.length<=32*MiB&&b.readUInt32LE(0)===0x46546c67&&
  b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length&&b.readUInt32LE(16)===0x4e4f534a,
  'expected a binary glTF 2.0 model up to 32 MiB');
 const n=b.readUInt32LE(12);
 check(n<=4*MiB&&n%4===0&&n+28<b.length&&b.length%4===0&&b.readUInt32LE(n+24)===0x004e4942&&
  b.readUInt32LE(n+20)===b.length-n-28,'expected one JSON and one embedded BIN chunk');
 try{
  const model=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(20,20+n)));
  validateJSON(model);
  const accessors=resources(model,b.subarray(28+n));
  graph(model,accessors,geometry(model,accessors));
 }catch(e){
  if(e.message?.startsWith('Unsupported GLB:'))throw e;
  throw Error('Invalid GLB structure or embedded image.');
 }
 return b;
}
