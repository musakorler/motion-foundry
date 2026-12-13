import assert from 'node:assert/strict';
import test from 'node:test';
import {checkGlb} from '../src/glb.js';

// One triangle and a single fully embedded static 1×1 PNG. The image's
// bufferView includes up to three alignment bytes as some GLB exporters do.
function triangle(edit=()=>{}){
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
 const bin=Buffer.alloc(36+Math.ceil(png.length/4)*4);
 bin.writeFloatLE(1,12);bin.writeFloatLE(1,28);png.copy(bin,36);
 const m={
  asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:0},material:0}]}],
  materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0}}}],
  textures:[{source:0}],images:[{mimeType:'image/png',bufferView:1}],
  buffers:[{byteLength:bin.length}],
  bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:bin.length-36}],
  accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}]
 };
 edit(m,bin);
 const json=Buffer.from(JSON.stringify(m));
 const n=Math.ceil(json.length/4)*4,b=Buffer.alloc(28+n+bin.length,32);
 b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);
 b.writeUInt32LE(n,12);b.write('JSON',16);json.copy(b,20);
 b.writeUInt32LE(bin.length,20+n);b.writeUInt32LE(0x004e4942,24+n);bin.copy(b,n+28);
 return b;
}

test('embedded GLB geometry, textures and bounded instancing survive validation unchanged',()=>{
 const model=triangle(m=>{
  m.extensionsRequired=['EXT_mesh_gpu_instancing'];
  m.extensionsUsed=['EXT_mesh_gpu_instancing'];
  m.nodes[0].extensions={EXT_mesh_gpu_instancing:{attributes:{TRANSLATION:0}}};
 });
 assert.equal(checkGlb(model),model);
});

test('GLB validation rejects external or inline URIs, unsupported extensions and malformed payloads',()=>{
 for(const edit of [
  m=>{m.images[0].uri='https://example.invalid/x.png'},
  m=>{m.buffers[0].uri='data:application/octet-stream;base64,AA=='},
  m=>{m.textures[0].extensions={EXT_texture_webp:{source:0}}},
  m=>{m.images[0].mimeType='image/svg+xml'},
  (m,b)=>{b[54]^=1},
  m=>{m.bufferViews[0].byteLength=999},
  m=>{m.accessors[0].count=10000000},
  m=>{m.accessors[0].byteOffset=4},
  m=>{m.buffers.push({byteLength:1})},
  m=>{m.nodes[0].children=[0]},
  m=>{m.nodes.push({children:[1]})},
  m=>{m.nodes[0].children=[1,1];m.nodes.push({})},
  m=>{m.nodes[0].extensions={EXT_mesh_gpu_instancing:{attributes:{TRANSLATION:9}}}},
  m=>{m.nodes[0].mesh=-1},
  m=>{m.animations=[{channels:[{target:{node:3},sampler:0}],samplers:[{input:0,output:0}]}]},
  m=>{m.nodes[0].extras={constructor:{}}}
 ])assert.throws(()=>checkGlb(triangle(edit)),/GLB/);
 assert.throws(()=>checkGlb(triangle().subarray(0,-4)),/GLB/);
 assert.throws(()=>checkGlb(Buffer.alloc(16)),/GLB/);
});
