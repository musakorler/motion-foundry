import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepare} from '../scripts/launch.mjs';
import {startStudio} from '../scripts/studio-port.js';
import {workspace} from '../src/projects.js';
import {serve} from '../src/server.js';

// Every npm invocation here is a local stub. Never install into the user's checkout.
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'Motion launch test ')),calls=[];
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 function write(file,text=''){
  mkdirSync(join(root,file,'..'),{recursive:true});
  writeFileSync(join(root,file),text);
 }
 function manifest(prefix='',version='1.0.0'){
  write(prefix+'package.json',JSON.stringify({version,dependencies:{testdep:'2.0.0'}}));
  write(prefix+'package-lock.json',JSON.stringify({packages:{'node_modules/testdep':{version:'2.0.0'}}}));
 }
 manifest();manifest('engines/remotion/');
 for(const file of ['scripts/setup.js','scripts/shotcraft.js','scripts/blender.js'])write(file);
 for(const file of ['projects/custom.json','exports/movie.mp4','.motion/active.json'])write(file,'keep');
 function run(path,args){
  assert.equal(path,root);
  calls.push(args.join(' '));
  if(args[0]==='ci')write('node_modules/testdep/package.json','{"version":"2.0.0"}');
  if(args.includes('--full'))write('engines/remotion/node_modules/testdep/package.json','{"version":"2.0.0"}');
 }
 return {root,write,manifest,run,calls};
}

test('Launcher installs once, rechecks versions, repairs dependencies and preserves work',t=>{
 const {root,run,calls,write,manifest}=fixture(t);
 assert.equal(prepare(root,{},run),true);
 assert.equal(prepare(root,{},run),false);
 assert.deepEqual(calls,['ci --no-audit --no-fund --include=optional','run setup','test']);
 manifest('','1.1.0');
 assert.equal(prepare(root,{},run),true);
 write('package-lock.json',readFileSync(join(root,'package-lock.json'),'utf8')+'\n');
 assert.equal(prepare(root,{},run),true);
 write('node_modules/testdep/package.json','{"version":"1.1.0"}');
 assert.equal(prepare(root,{},run),true);
 assert.equal(calls.filter(c=>c.startsWith('ci ')).length,4);
 for(const file of ['projects/custom.json','exports/movie.mp4','.motion/active.json'])
  assert.equal(readFileSync(join(root,file),'utf8'),'keep');
});

test('Full tools are optional, cached separately and never configure clients',t=>{
 const {root,run,calls,manifest}=fixture(t);
 prepare(root,{},run);
 calls.length=0;
 assert.ok(prepare(root,{full:true},run));
 assert.equal(prepare(root,{full:true},run),false);
 assert.equal(prepare(root,{},run),false);
 assert.deepEqual(calls,['run setup -- --full --no-connect','test']);
 manifest('engines/remotion/','1.1.0');
 assert.ok(prepare(root,{full:true},run));
});

test('Launcher blocks overlapping setup and active renders, and retries failed repairs',t=>{
 const {root,run,write}=fixture(t);
 const state=join(root,'.motion');
 write('.motion/render.lock/pid','123');
 assert.throws(()=>prepare(root,{},run),/export is running/);
 rmSync(join(state,'render.lock'),{recursive:true});
 prepare(root,{},run);
 rmSync(join(root,'node_modules'),{recursive:true});
 assert.throws(()=>prepare(root,{},(path,args)=>{
  if(args[0]==='test'){
   assert.throws(()=>prepare(root,{},run),/Setup lock/);
   throw Error('simulated test failure');
  }
  run(path,args);
 }),/simulated test failure/);
 assert.equal(existsSync(join(state,'launch.lock')),false);
 assert.equal(existsSync(join(state,'launch.json')),false);
 assert.ok(prepare(root,{},run));
});

test('A busy default port selects an independent loopback studio. Explicit ports must match.',async t=>{
 const {root}=fixture(t);
 const ws=workspace(root),listener=port=>serve(ws,port);
 const first=await startStudio(listener);
 t.after(()=>first.server.close());
 const second=await startStudio(listener);
 t.after(()=>second.server.close());
 assert.notEqual(first.url,second.url);
 for(const {url} of [first,second]){
  assert.equal(new URL(url).hostname,'127.0.0.1');
  assert.equal((await fetch(url+'api/status')).status,200);
 }
 await assert.rejects(startStudio(listener,new URL(first.url).port),/in use/);
 await assert.rejects(startStudio(listener,'65536'),/MOTION_PORT/);
 await assert.rejects(startStudio(listener,'localhost:4318'),/MOTION_PORT/);
 await assert.rejects(startStudio(async()=>{throw Error('different issue')}),/different issue/);
 assert.equal(await startStudio(async p=>p,'0'),0);
 assert.equal(await startStudio(async p=>p),4318);
});

test('Launcher repairs a missing or stale platform codec pair without requiring other platforms',t=>{
 const {root,write,run,calls}=fixture(t);
 const name='@mkpkg/ffmpeg-'+process.platform+'-'+process.arch;
 const folder='node_modules/'+name;
 const exe=process.platform==='win32'?'.exe':'';
 const old={};
 for(const key of ['HYPERFRAMES_FFMPEG_PATH','HYPERFRAMES_FFPROBE_PATH']){
  old[key]=process.env[key];delete process.env[key];
 }
 t.after(()=>{for(const [key,v] of Object.entries(old))if(v===undefined)delete process.env[key];else process.env[key]=v});
 write('package.json',JSON.stringify({dependencies:{},optionalDependencies:{[name]:'9.1.0',other:'1.0.0'}}));
 write('package-lock.json',JSON.stringify({packages:{[folder]:{version:'9.1.0'}}}));
 const install=(path,args)=>{
  run(path,args);
  if(args[0]==='ci'){
   write(folder+'/package.json','{"version":"9.1.0"}');
   for(const tool of ['ffmpeg','ffprobe'])write(folder+'/bin/'+tool+exe);
  }
 };
 prepare(root,{},install);
 assert.equal(prepare(root,{},install),false);
 rmSync(join(root,folder,'bin','ffprobe'+exe));
 assert.equal(prepare(root,{},install),true);
 write(folder+'/package.json','{"version":"9.0.0"}');
 assert.equal(prepare(root,{},install),true);
 assert.equal(calls.filter(c=>c.startsWith('ci ')).length,3);
});
