import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {filesFor,modelFiles} from '../src/weights.js';
import {generateLocal,graph,inventory,localClipSchema,localModels} from '../src/local-video.js';
import {workspace} from '../src/projects.js';
import {comfyNodes,spec} from './local-video-smoke.js';

function temp(t){
 const base=mkdtempSync(join(tmpdir(),'Motion model inventory '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 return base;
}

test('local graph has fixed nodes, native timing and exact weight names with no user graph or URL input',()=>{
 for(const aspect of ['9:16','16:9']){
  const scene=graph({...spec,aspect,duration:5,negative:'fog'},'fp16','test');
  const [model,clip,vae]=filesFor(spec.model,'fp16');
  assert.equal(Object.keys(scene).length,10);
  assert.equal(scene['1'].inputs.unet_name,model.name);
  assert.deepEqual(scene['2'].inputs,{clip_name:clip.name,type:'wan',device:'default'});
  assert.equal(scene['3'].inputs.vae_name,vae.name);
  assert.equal(scene['5'].inputs.text,spec.prompt);
  assert.equal(scene['6'].inputs.text,'fog');
  assert.deepEqual(scene['7'].inputs,{width:aspect==='9:16'?480:832,height:aspect==='9:16'?832:480,length:81,batch_size:1});
  assert.equal(scene['8'].inputs.seed,spec.seed);
  assert.deepEqual(scene['9'].inputs,{samples:['8',0],vae:['3',0]});
  assert.deepEqual(scene['10'],{class_type:'SaveImage',inputs:{images:['9',0],filename_prefix:'test'}});
 }
 for(const change of [
  {prompt:'  '},{prompt:'a'.repeat(1201)},{negative:'a'.repeat(501)},{model:'unknown'},{aspect:'4:3'},
  {duration:0},{duration:1.5},{duration:6},{seed:-1},{seed:2**31},{consent:undefined},{consent:true},
  {graph:{}},{host:'localhost'},{image:'uri'},{prompt_id:'custom'}
 ])assert.equal(localClipSchema.safeParse({...spec,...change}).success,false);
});

test('inventory separates missing nodes, weights and hardware from a file-name match',()=>{
 const cuda={type:'cuda',vramMiB:8*1024},mac={type:'mps',vramMiB:16*1024};
 const hw={totalMiB:8*1024,freeDiskMiB:4096,codecs:true},nodes=comfyNodes();
 const [small,large]=inventory(nodes,cuda,hw);
 assert.equal(small.encoder,'fp8');assert.equal(small.eligible,true);
 assert.equal(large.eligible,false);assert.ok(large.blocks.includes('memory'));
 const [unified]=inventory(nodes,mac,hw);
 assert.equal(unified.encoder,'fp16');assert.ok(unified.blocks.includes('memory'));
 assert.ok(inventory(nodes,mac,{...hw,totalMiB:32*1024})[0].eligible);
 const cpu=inventory({}, {type:'cpu',vramMiB:0},{totalMiB:1024,freeDiskMiB:0,codecs:false})[0];
 for(const reason of ['memory','weights','nodes','codecs','accelerator','disk'])assert.ok(cpu.blocks.includes(reason));
 assert.equal(cpu.missing.length,3);assert.equal(cpu.missingNodes.length,9);
 delete nodes.SaveImage;
 assert.deepEqual(inventory(nodes,cuda,hw)[0].missingNodes,['SaveImage']);
 const other=comfyNodes();
 other.CLIPLoader.input.required.type=[['stable_diffusion']];
 assert.ok(inventory(other,cuda,hw)[0].blocks.includes('nodes'));
});

test('only numeric unprivileged loopback ports are accepted, and consent is checked before probing',async t=>{
 const ws=workspace(temp(t)),old=process.env.MOTION_COMFY_PORT;
 t.after(()=>{if(old===undefined)delete process.env.MOTION_COMFY_PORT;else process.env.MOTION_COMFY_PORT=old});
 for(const value of ['80','1023','65536','8188/','localhost:8188',' 8188','-8188']){
  process.env.MOTION_COMFY_PORT=value;
  await assert.rejects(localModels(ws),/MOTION_COMFY_PORT/);
 }
 await assert.rejects(generateLocal(ws,{...spec,consent:undefined}),/consent/);
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('weight checks are read-only and installation refuses conflicts, unknown names and linked directories',async t=>{
 const base=temp(t),model='wan-1.3b';
 const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Downloads forbidden in this test')});
 assert.throws(()=>filesFor('__proto__'));assert.throws(()=>filesFor(model,'int4'));
 const inventory=await modelFiles(model,base);
 assert.equal(inventory.verified,false);assert.equal(inventory.files.length,3);
 assert.match(inventory.commit,/^[0-9a-f]{40}$/);
 for(const info of inventory.files){
  assert.equal(info.status,'missing');assert.match(info.sha256,/^[0-9a-f]{64}$/);
  assert.match(info.name,/^[a-z0-9_.-]+\.safetensors$/i);
 }
 assert.equal(inventory.missingBytes,inventory.files.reduce((n,f)=>n+f.size,0));
 assert.deepEqual(readdirSync(base),[]);
 const [first,second]=inventory.files,dir=join(base,first.directory);
 mkdirSync(dir);
 const file=join(dir,first.name);
 writeFileSync(file,'keep this file');
 assert.equal((await modelFiles(model,base)).files[0].status,'conflict');
 await assert.rejects(modelFiles(model,base,'fp8',true),/Unverified files/);
 assert.equal(readFileSync(file,'utf8'),'keep this file');
 symlinkSync(dir,join(base,second.directory),process.platform==='win32'?'junction':'dir');
 await assert.rejects(modelFiles(model,base),/without links/);
 assert.equal(fetch.mock.callCount(),0);
});

test('verified weights require the right SHA-256 even when file size is unchanged',async t=>{
 // The fixture only changes the in-memory metadata of this isolated test.
 // The registry on disk remains untouched. A network request fails the test.
 const base=temp(t),model='wan-1.3b',list=filesFor(model);
 const restore=structuredClone(list);
 t.after(()=>list.forEach((info,i)=>Object.assign(info,restore[i])));
 const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Network disabled')});
 for(const f of list){
  const dir=join(base,f.directory);
  mkdirSync(dir,{recursive:true});writeFileSync(join(dir,f.name),'abc');
  f.size=3;f.sha256='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
 }
 const result=await modelFiles(model,base);
 assert.equal(result.verified,true);assert.equal(result.missingBytes,0);
 const first=list[0];
 writeFileSync(join(base,first.directory,first.name),'xyz');
 const modified=await modelFiles(model,base);
 assert.equal(modified.verified,false);
 assert.deepEqual(modified.files.map(f=>f.status),['conflict','verified','verified']);
 assert.equal(fetch.mock.callCount(),0);
});

test('Wan 2.2 uses the 5B VAE at 24 fps and passes the A14B latent between two experts',async t=>{
 const base=temp(t),small='wan-2.2-5b',dual='wan-2.2-a14b';
 const five=graph({...spec,model:small,duration:5,aspect:'9:16'},'fp16','five');
 assert.equal(five['7'].class_type,'Wan22ImageToVideoLatent');
 assert.deepEqual(five['7'].inputs,{width:704,height:1280,length:121,batch_size:1,vae:['3',0]});
 assert.equal(five['1'].inputs.unet_name,'wan2.2_ti2v_5B_fp16.safetensors');
 assert.equal(five['3'].inputs.vae_name,'wan2.2_vae.safetensors');
 const two=graph({...spec,model:dual,duration:5},'fp8','two');
 assert.deepEqual(two['7'].inputs,{width:1280,height:720,length:81,batch_size:1});
 assert.equal(two['3'].inputs.vae_name,'wan_2.1_vae.safetensors');
 assert.match(two['1'].inputs.unet_name,/high_noise_14B/);
 assert.match(two['11'].inputs.unet_name,/low_noise_14B/);
 assert.equal(two['8'].class_type,'KSamplerAdvanced');
 assert.equal(two['8'].inputs.noise_seed,spec.seed);
 assert.equal(two['8'].inputs.return_with_leftover_noise,'enable');
 assert.equal(two['8'].inputs.end_at_step,two['13'].inputs.start_at_step);
 assert.equal(two['13'].inputs.add_noise,'disable');
 assert.deepEqual(two['13'].inputs.latent_image,['8',0]);
 assert.deepEqual(two['9'].inputs.samples,['13',0]);
 const files=await modelFiles(dual,base);
 assert.equal(files.files.length,4);
 assert.equal(files.missingBytes,files.files.reduce((sum,f)=>sum+f.size,0));
 assert.notEqual(files.commit,(await modelFiles(spec.model,base)).commit);
 assert.deepEqual(readdirSync(base),[]);
});

test('Wan 2.2 inventory requires the chosen latent, both A14B weights and the correct sampler',()=>{
 const nodes=comfyNodes(),five=filesFor('wan-2.2-5b'),pair=filesFor('wan-2.2-a14b');
 const check=id=>inventory(nodes,{type:'cuda',vramMiB:80*1024},{totalMiB:32*1024,freeDiskMiB:4096,codecs:true}).find(m=>m.id===id);
 const small='wan-2.2-5b',dual='wan-2.2-a14b';
 nodes.UNETLoader.input.required.unet_name[0].push(five[0].name,pair[0].name);
 nodes.VAELoader.input.required.vae_name[0].push(five[2].name);
 assert.deepEqual(check(small).missingNodes,['Wan22ImageToVideoLatent']);
 assert.deepEqual(check(dual).missingNodes,['KSamplerAdvanced']);
 nodes.Wan22ImageToVideoLatent={};
 nodes.KSamplerAdvanced=nodes.KSampler;
 assert.ok(check(small).eligible);
 assert.deepEqual(check(dual).missing,[pair[3].name]);
 nodes.UNETLoader.input.required.unet_name[0].push(pair[3].name);
 assert.ok(check(dual).eligible);
 delete nodes.KSampler;
 assert.ok(check(dual).eligible);
 assert.ok(!check(small).eligible);
});
