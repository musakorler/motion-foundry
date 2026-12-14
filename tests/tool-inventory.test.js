import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {inspectTools} from '../src/tool-inventory.js';
import {root} from '../src/runtime.js';
import {filesFor} from '../src/weights.js';
import {comfyNodes} from './local-video-smoke.js';

function setting(t,key,value){
 const old=process.env[key];
 t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old});
 if(value===undefined)delete process.env[key];else process.env[key]=value;
}
function scratch(t){
 const dir=fs.mkdtempSync(join(tmpdir(),'Araç inceleme '));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}

test('read-only inventory checks the actual GSAP vendor file and Three.js independently from host tools',async t=>{
 const ids=['hyperframes','gsap','three','puppeteer','esbuild'];
 const before=await inspectTools(ids);
 assert.deepEqual(before.map(row=>row.id),ids);
 assert.ok(before.every(row=>row.available&&!row.download),JSON.stringify(before));
 const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Unexpected download')});
 const real=fs.statSync;
 const absent=join(root,'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');
 const mock=t.mock.method(fs,'statSync',(name,...args)=>name===absent?undefined:real(name,...args));
 syncBuiltinESMExports();
 t.after(()=>{mock.mock.restore();syncBuiltinESMExports()});
 const [gsap,hf]=await inspectTools(['gsap','hyperframes'],'en');
 assert.equal(gsap.available,false);
 assert.match(gsap.download.component,/^hyperframes@/);
 assert.equal(gsap.download.source,'https://registry.npmjs.org/hyperframes');
 assert.equal(hf.available,true);
 assert.equal(fetch.mock.callCount(),0);
 await assert.rejects(inspectTools(['__proto__'],'en'),/Unknown tool/);
 await assert.rejects(inspectTools(['https://example.com']),/Bilinmeyen araç/);
});

test('bad overrides report configuration problems without recommending redundant installs or exposing paths',async t=>{
 const dir=scratch(t);
 setting(t,'HYPERFRAMES_FFMPEG_PATH',join(dir,'personal'));
 setting(t,'HYPERFRAMES_FFPROBE_PATH',process.execPath);
 setting(t,'MOTION_COMFY_PORT','local.invalid');
 const result=await inspectTools(['ffmpeg','ffprobe','comfyui','wan'],'en');
 assert.deepEqual(result.map(row=>row.available),[false,true,false,false]);
 assert.match(result[0].issue,/HYPERFRAMES_FFMPEG_PATH/);
 assert.match(result[2].issue,/MOTION_COMFY_PORT/);
 assert.ok(result.every(row=>!row.download));
 assert.ok(!JSON.stringify(result).includes('personal'));
});

test('ComfyUI probes share one pair of loopback GETs and suggest only missing, compatible pinned weights',async t=>{
 const events=[];
 const nodes=comfyNodes();
 nodes.VAELoader.input.required.vae_name=[[]];
 let mode='missing';
 const server=createServer((req,res)=>{
  events.push([req.method,req.url]);
  if(mode==='offline'){res.writeHead(503);res.end();return}
  const device={type:'cuda',vram_total:48*1024**3};
  res.end(JSON.stringify(req.url==='/system_stats'?{devices:[device]}:nodes));
 });
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>server.close());
 setting(t,'MOTION_COMFY_PORT',String(server.address().port));
 const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Unexpected download')});
 const [ui,wan]=await inspectTools(['comfyui','wan']);
 assert.ok(ui.available&&!wan.available);
 assert.deepEqual(events,[['GET','/system_stats'],['GET','/object_info']]);
 const vae=filesFor('wan-1.3b','fp8')[2];
 assert.deepEqual(wan.download.files,[vae.name]);
 assert.equal(wan.download.bytes,vae.size);
 assert.match(wan.download.source,/^https:\/\/huggingface\.co\/Comfy-Org\/.+\/[\da-f]{40}$/);
 nodes.VAELoader.input.required.vae_name=[[vae.name]];
 assert.equal((await inspectTools(['wan']))[0].available,true);
 const [small,large]=['wan-1.3b','wan-14b'].map(model=>filesFor(model,'fp8')[0]);
 nodes.UNETLoader.input.required.unet_name=[[small.name]];
 assert.equal((await inspectTools(['wan'],'en','wan-1.3b'))[0].available,true);
 const [specific]=await inspectTools(['wan'],'en','wan-14b');
 assert.equal(specific.available,false);
 assert.deepEqual(specific.download.files,[large.name]);
 assert.equal(specific.download.bytes,large.size);
 await assert.rejects(inspectTools(['wan'],'en','custom'),/Unknown Wan model/);
 mode='offline';
 const offline=await inspectTools(['wan','comfyui']);
 assert.ok(offline.every(row=>!row.available&&!row.download&&row.issue));
 assert.equal(fetch.mock.callCount(),0);
});

test('Piper distinguishes unconfigured, empty and provisioned voice directories without running the executable',async t=>{
 const dir=scratch(t),exe=join(dir,'unused'),mark=join(dir,'executed');
 setting(t,'MOTION_PIPER_BIN',undefined);
 setting(t,'MOTION_PIPER_DIR',dir);
 assert.equal((await inspectTools(['piper']))[0].download,undefined);
 fs.writeFileSync(exe,'#!/bin/sh\ntouch "'+mark+'"\n',{mode:0o700});
 setting(t,'MOTION_PIPER_BIN',exe);
 const [empty]=await inspectTools(['piper']);
 assert.equal(empty.available,false);
 assert.match(empty.download.component,/tr_TR/);
 fs.writeFileSync(join(dir,'local.onnx'),'fixture');
 fs.writeFileSync(join(dir,'local.onnx.json'),JSON.stringify({language:{code:'tr_TR'},num_speakers:1}));
 const [found]=await inspectTools(['piper']);
 assert.equal(found.available,true);
 assert.equal(fs.existsSync(mark),false);
});

test('no Python or untrusted PATH executables run during inventory',async t=>{
 const dir=scratch(t),mark=join(dir,'executed');
 const file=join(dir,process.platform==='win32'?'espeak-ng.exe':'espeak-ng');
 fs.writeFileSync(file,'#!/bin/sh\necho ran > "'+mark+'"\n',{mode:0o700});
 setting(t,'PATH',dir);
 setting(t,'MOTION_VACE_PYTHON',file);
 setting(t,'MOTION_VACE_MODEL',dir);
 setting(t,'MOTION_LATENTSYNC_HOME',undefined);
 for(const d of ['transformer','text_encoder','vae','scheduler','tokenizer']){
  fs.mkdirSync(join(dir,d));
  const f=['scheduler','tokenizer'].includes(d)?d+'_config.json':'weights.safetensors';
  fs.writeFileSync(join(dir,d,f),'fixture');
 }
 fs.writeFileSync(join(dir,'model_index.json'),'{"_class_name":"WanVACEPipeline"}');
 const [vace,lip]=await inspectTools(['vace','lipsync','voice'],'en');
 if(process.platform==='darwin'){
  assert.ok(!vace.available&&!lip.available);
  assert.match(vace.issue,/CUDA/);
 }else assert.match(vace.note,/not been tested/);
 assert.ok(!vace.download&&!lip.download);
 assert.equal(fs.existsSync(mark),false);
});

test('Remotion proposal points to the separate package and terms if a locked adapter dependency is absent',async t=>{
 const real=fs.statSync;
 const absent=join(root,'engines/remotion/node_modules/@remotion/bundler/package.json');
 const mock=t.mock.method(fs,'statSync',(name,...args)=>name===absent?undefined:real(name,...args));
 syncBuiltinESMExports();
 t.after(()=>{mock.mock.restore();syncBuiltinESMExports()});
 const [item]=await inspectTools(['remotion'],'en');
 assert.equal(item.available,false);
 if(item.issue.includes('does not support'))return;
 assert.match(item.download.component,/^Remotion /);
 assert.equal(item.download.terms,'https://www.remotion.dev/license');
});
