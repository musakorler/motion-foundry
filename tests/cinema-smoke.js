import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {workspace} from '../src/projects.js';
import {renderCinema,openCinema,sampleFilm} from '../src/cinematic.js';
import {repairShots} from '../src/shot-repair.js';
import {chatHistory} from '../src/chat.js';
import {checksum} from '../src/quality.js';

const home=mkdtempSync(join(tmpdir(),'Cinema repair '));
try{
 const ws=workspace(home),p=sampleFilm();
 const base=await renderCinema(ws,p,console.log);
 assert.equal(base.qa.frames,144);
 assert.equal(base.qa.shots.length,3);
 const scene=openCinema(ws,base.id);
 scene.shots[1].lens=55;scene.shots[1].watch=['pillar-2'];
 const insert=await renderCinema(ws,scene,console.log,2);
 assert.equal(insert.qa.frames,36);assert.equal(insert.qa.sound,null);
 assert.equal(insert.qa.shots[0].index,2);assert.ok(insert.qa.shots[0].anchors[1].outside>0);
 assert.equal(insert.world,base.world);assert.notEqual(insert.revision,base.revision);
 const result=await repairShots(ws,{base:base.id,fps:24,replacements:[{id:insert.id,startFrame:48,endFrame:84}]});
 assert.equal(result.qa.frames,144);assert.equal(result.qa.audioHash.length,64);
 assert.equal(base.qa.hash,await checksum(base.file));
 assert.ok(existsSync(result.file));assert.deepEqual(chatHistory(ws).map(r=>r.engine),['repair','cinema','cinema']);
 console.log('PASS · 144 frames, one 36-frame camera change, pinned world and original audio');
}finally{rmSync(home,{recursive:true,force:true})}
