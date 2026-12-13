import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {root,tools} from '../src/runtime.js';
import {
 importProduction,inspectProduction,listProductions,productionHistory,readArchiveModel,restoreProduction,verifyProduction
} from '../src/production-archive.js';

function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'Foundry production archive '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const source=join(dir,'source files'),title='A short film',ws=workspace(join(dir,'studio'));
 mkdirSync(join(source,'Cast'),{recursive:true});
 const path='Cast/pilot.glb';
 const json=Buffer.from('{"asset":{"version":"2.0"}} ');
 const model=Buffer.alloc(20+json.length);
 model.write('glTF');model.writeUInt32LE(2,4);model.writeUInt32LE(model.length,8);
 model.writeUInt32LE(json.length,12);model.write('JSON',16);json.copy(model,20);
 writeFileSync(join(source,path),model);
 return {dir,ws,source,title,path,model,archive:join(ws.projectDir,'productions')};
}

test('production IDs pin source bytes, model selection and separate editable restores',async t=>{
 const {dir,ws,source,title,path,model}=setup(t);
 writeFileSync(join(source,'scene.js'),'throw new Error("Do not execute")');
 writeFileSync(join(source,'.env'),'not archived');
 mkdirSync(join(source,'node_modules'));
 writeFileSync(join(source,'node_modules','package.json'),'{}');
 const first=await importProduction(ws,{source,title});
 assert.match(first.id,/^[a-f0-9]{64}$/);
 assert.deepEqual(first.models,[path]);
 assert.deepEqual(first.files.map(f=>f.path),[path,'scene.js']);
 assert.deepEqual(readArchiveModel(ws,first.id,path),model);
 assert.equal((await importProduction(ws,{source,title})).id,first.id);
 assert.equal(listProductions(ws).length,1);
 assert.deepEqual(productionHistory(ws),[]);
 writeFileSync(join(source,'scene.js'),'// v2');
 const second=await importProduction(ws,{source,title});
 assert.notEqual(second.id,first.id);
 assert.equal(listProductions(ws).length,2);
 assert.equal(first.files[0].hash,second.files[0].hash);
 rmSync(source,{recursive:true});
 const dest=join(dir,'my sequel');
 await restoreProduction(ws,first.id,dest);
 assert.deepEqual(readFileSync(join(dest,path)),model);
 assert.match(readFileSync(join(dest,'scene.js'),'utf8'),/Do not execute/);
 writeFileSync(join(dest,path),'locally edited');
 await assert.rejects(restoreProduction(ws,second.id,dest),/unused/);
 assert.equal(readFileSync(join(dest,path),'utf8'),'locally edited');
 assert.equal((await verifyProduction(ws,first.id)).verified,true);
});

test('production archive fails closed for invalid paths, modified assets and damaged metadata',async t=>{
 const {dir,ws,source,title,path,archive,model}=setup(t);
 writeFileSync(join(source,'fake.glb'),'not a model');
 const {id}=await importProduction(ws,{source,title});
 assert.throws(()=>readArchiveModel(ws,id,'fake.glb'),/Invalid binary/);
 assert.throws(()=>readArchiveModel(ws,id,'../Cast/pilot.glb'),/GLB path/);
 assert.throws(()=>inspectProduction(ws,'../'+id),/Invalid production/);
 await assert.rejects(restoreProduction(ws,id,join(archive,'bad')),/outside/);
 const snapshot=join(archive,id);
 writeFileSync(join(snapshot,'asset-0'),Buffer.alloc(model.length));
 assert.throws(()=>readArchiveModel(ws,id,path),/integrity/);
 await assert.rejects(verifyProduction(ws,id),/integrity/);
 await assert.rejects(restoreProduction(ws,id,join(dir,'damaged')),/integrity/);
 await assert.rejects(importProduction(ws,{source,title}),/integrity/);
 writeFileSync(join(snapshot,'manifest.json'),'{}');
 assert.throws(()=>inspectProduction(ws,id),/manifest integrity/);
});

test('import excludes unsafe targets and leaves no failed snapshot',async t=>{
 const {dir,ws,source,title,archive}=setup(t);
 await assert.rejects(importProduction(ws,{source:dir,title}),/outside/);
 writeFileSync(join(source,'secret.pem'),'fake');
 await assert.rejects(importProduction(ws,{source,title}),/private keys/);
 rmSync(join(source,'secret.pem'));
 const bad=join(dir,'fake.mp4');
 writeFileSync(bad,'not a movie');
 await assert.rejects(importProduction(ws,{source,title,movie:bad}),/FFprobe/);
 assert.deepEqual(readdirSync(archive),[]);
});

test('production archive rejects links at import and model access',{skip:process.platform==='win32'},async t=>{
 const {dir,ws,source,title,path,archive}=setup(t);
 const link=join(source,'linked');
 symlinkSync(dir,link);
 await assert.rejects(importProduction(ws,{source,title}),/symlinks/);
 rmSync(link);
 const {id}=await importProduction(ws,{source,title});
 const file=join(archive,id,'asset-0');
 rmSync(file);symlinkSync(join(source,path),file);
 assert.throws(()=>readArchiveModel(ws,id,path),/Links/);
});

test('verified local MP4 appears in archive history without a profile',{skip:!tools().ffprobe},async t=>{
 const {ws,source,title}=setup(t);
 const movie=join(root,'examples','winter','plain.mp4');
 const prod=await importProduction(ws,{source,title,movie});
 const [entry]=productionHistory(ws);
 assert.equal(entry.archiveId,prod.id);
 assert.equal(entry.title,title);
 assert.equal(entry.file,prod.movie.file);
 assert.notEqual(entry.file,movie);
 assert.ok(prod.movie.frames>1&&entry.duration>0);
 assert.equal((await verifyProduction(ws,prod.id)).verified,true);
 rmSync(prod.movie.file);
 await assert.rejects(verifyProduction(ws,prod.id));
 assert.deepEqual(productionHistory(ws),[]);
});
