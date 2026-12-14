import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {getWorld,pavilionWorld,verifyWorld} from '../src/worlds.js';
import {library,importStory,readStory,validateEpisode} from '../src/stories.js';
import {pavilionEpisode,pavilionLabel,pavilionTitle} from '../portable/pavilion.js';

function sandbox(t){
 const base=mkdtempSync(join(tmpdir(),'Pavilion test '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 return workspace(base);
}

test('Studio and standalone pavilion share the same source, old Kepler IDs stay valid',t=>{
 const ws=sandbox(t),lib=library(ws),world=pavilionWorld(ws);
 assert.equal(lib.demo,'85a4a74cd01e94907af5ba7ecabb8c65901f0534de49a851d7fef7748a8143e5');
 assert.deepEqual(lib.samples.map(s=>s.world),[lib.demo,lib.demo]);
 assert.deepEqual(lib.pavilion,pavilionEpisode(world));
 for(const tr of [true,false]){
  const episode=tr?lib.pavilion:lib.pavilionEn;
  assert.equal(episode.world,world.hash);
  assert.equal(episode.title,pavilionTitle(tr));
  assert.ok(pavilionLabel(tr).length<=34);
  const clean=sandbox(t),{id,revision}=importStory(clean,{world,episode});
  assert.deepEqual(readStory(clean,id,revision),episode);
  assert.deepEqual(getWorld(clean,world.hash),world);
 }
 const changed=structuredClone(world);
 changed.assets[0].builtin='sky';
 assert.throws(()=>verifyWorld(changed),/integrity/);
 writeFileSync(join(ws.projectDir,'worlds',world.hash+'.json'),JSON.stringify(changed));
 const damaged=library(ws);
 assert.equal(damaged.pavilion,undefined);
 assert.deepEqual(damaged.samples,lib.samples);
});

test('All standalone scene aspect, motion and duration choices produce legal layers',t=>{
 const world=pavilionWorld(sandbox(t));
 for(const [width,height] of [[1280,720],[720,1280],[864,1080],[900,900]]){
  for(const move of ['natural','in','out','left','right']){
   for(const duration of [3,6,15]){
    const e=pavilionEpisode(world,{width,height,move,duration});
    validateEpisode(e,world);
    const view=e.layers[0];
    for(const key of view.keys){
     assert.ok(key.x-view.width*key.scale/2<=0&&key.x+view.width*key.scale/2>=1);
     assert.ok(key.y-view.height*key.scale/2<=0&&key.y+view.height*key.scale/2>=1);
    }
   }
  }
 }
});
