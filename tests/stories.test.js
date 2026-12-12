import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {pose} from '../src/motion.js';
import {createWorld,demoWorld} from '../src/worlds.js';
import {sample} from '../src/demos.js';
import {compareStories,library,listStories,readStory,saveStory,renderStory,importStory,validateEpisode} from '../src/stories.js';
import {serve} from '../src/server.js';

function local(t){
 const base=mkdtempSync(join(tmpdir(),'story lab '));
 t.after(()=>rmSync(base,{force:true,recursive:true}));
 return workspace(base);
}
test('Duplicate an episode without changing world. Old edits and backup remain reproducible.',t=>{
 const ws=local(t),world=demoWorld(ws),episode=sample(world,1);
 const a=saveStory(ws,episode),b=saveStory(ws,sample(world,2));
 assert.equal(a.world,b.world);
 assert.notEqual(a.revision,b.revision);
 assert.equal(a.revision,saveStory(ws,episode).revision);
 const next=structuredClone(episode);next.layers[1].keys[0].x=.32;
 const c=saveStory(ws,next);assert.notEqual(a.revision,c.revision);
 assert.deepEqual(readStory(ws,a.id,a.revision),episode);
 assert.deepEqual(readStory(ws,c.id,c.revision),next);
 assert.equal(listStories(ws).stories.length,3);
 const fork=createWorld(ws,{name:world.name,notes:'Other rules',assets:world.assets});
 assert.throws(()=>saveStory(ws,{...episode,world:fork.hash}),/locked/);
 const clean=local(t),bundle=JSON.parse(JSON.stringify({world,episode}));
 assert.deepEqual(importStory(clean,bundle),a);
 assert.deepEqual(readStory(clean,a.id,a.revision),episode);
 bundle.world.notes='modified';
 assert.throws(()=>importStory(clean,bundle),/integrity/);
});
test('Continuity reports missing cast and separates even identically named world versions',t=>{
 const ws=local(t),world=demoWorld(ws);
 const save=e=>{const {id,revision}=saveStory(ws,e);return {id,revision}};
 const base=save(sample(world,1)),other=sample(world,2);
 const all=compareStories(ws,{base,next:save(other)});
 assert.ok(all.sameWorld);assert.equal(all.shared.length,3);assert.deepEqual(all.removed,[]);
 other.layers=other.layers.filter(l=>l.value!=='bird');
 const partial=compareStories(ws,{base,next:save(other)});
 assert.deepEqual(partial.removed.map(a=>a.id),['bird']);
 const fork=createWorld(ws,{name:world.name,notes:'Variant',assets:world.assets});
 const different=compareStories(ws,{base,next:save({...other,id:'other',world:fork.hash})});
 assert.equal(different.sameWorld,false);assert.equal(different.shared.length,0);
});
test('Damaged sources cannot silently enter a delivery or disable unrelated series',async t=>{
 const ws=local(t),world=demoWorld(ws),u=createWorld(ws,{name:'Other',notes:'',assets:[]});
 const {id,revision}=saveStory(ws,sample(world,2));
 const file=join(ws.projectDir,'worlds',world.hash+'.json');
 const saved=readFileSync(file);
 writeFileSync(file,JSON.stringify({...world,notes:'Unexpected changes'}));
 assert.throws(()=>readStory(ws,id,revision),/integrity/);
 await assert.rejects(renderStory(ws,{id,revision}),/integrity/);
 assert.deepEqual(listStories(ws).damaged,[{id,revision}]);
 assert.equal(library(ws).demo,null);
 assert.equal(library(ws).worlds[0].hash,u.hash);
 writeFileSync(file,saved);
 const epFile=join(ws.projectDir,'stories',id,revision+'.json');
 writeFileSync(epFile,JSON.stringify({...sample(world,2),title:'Not approved'}));
 await assert.rejects(renderStory(ws,{id,revision}),/changed/);
 assert.deepEqual(ws.history(),[]);
 assert.throws(()=>readStory(ws,'../private',revision));
 assert.throws(()=>readStory(ws,id,'../../private'));
});
test('Layer clocks, ranges, foreign references and unknown attributes are checked',t=>{
 const ws=local(t),world=demoWorld(ws),e=sample(world,1),l=e.layers[1];
 for(const edit of [{value:'missing'},{keys:l.keys.slice().reverse()},{start:3,end:3},{end:7},
  {keys:[{...l.keys[0],time:7}]},{src:'https://example.com'},{width:0},{kind:'html'},{keys:[]}]){
  assert.throws(()=>validateEpisode({...e,layers:[{...l,...edit}]},world));
 }
 const {x,y}=l.keys[0];
 assert.equal(pose(l,-1).x,x);assert.equal(pose(l,l.keys[1].time).y,l.keys[1].y);
 assert.equal(pose({...l,ease:'hold'},.9).y,y);
 assert.equal(pose({...l,ease:'linear'},1.1).x,(x+l.keys[1].x)/2);
 assert.deepEqual(pose(l,.8),pose(l,.8));
});
test('Studio persists an immutable revision and does not serve source files directly',async t=>{
 const ws=local(t),{server,url}=await serve(ws,0);
 t.after(()=>server.close());
 const lib=await (await fetch(url+'api/library')).json();
 const e=lib.samples[0];
 const req={method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(e)};
 assert.equal((await fetch(url+'api/story',req)).status,403);
 req.headers['x-motion-token']=lib.token;
 const saved=await (await fetch(url+'api/story',req)).json();
 assert.ok(saved.revision);
 assert.deepEqual(await (await fetch(url+'api/story/'+saved.id+'/'+saved.revision)).json(),e);
 assert.equal((await fetch(url+'projects/worlds/'+e.world+'.json')).status,404);
 req.headers.origin='https://example.com';
 assert.equal((await fetch(url+'api/import-story',req)).status,403);
});
