import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {repairShots} from '../src/shot-repair.js';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';

const base='20260101T000000000Z-edit-base',id='20260101T000000001Z-edit-pickup';
const cut={id,startFrame:0,endFrame:24};
const edit={base,fps:24,replacements:[cut]};
function folder(t){
 const tmp=mkdtempSync(join(tmpdir(),'Shot repair tests '));
 t.after(()=>rmSync(tmp,{force:true,recursive:true}));
 return workspace(tmp);
}

test('repairs require trusted IDs, explicit FPS and ordered end-exclusive ranges',async t=>{
 const ws=folder(t);
 for(const invalid of [{base:'../'+base},{base:'file:///etc/passwd'},{fps:undefined},{fps:23.976},{fps:'24'},
  {path:'movie.mp4'},{replacements:[]},{replacements:Array(41).fill(cut)},
  ...[{path:'file://x'},{id:'https://example.org/clip'},{id:id+'/movie.mp4'},{sourceFrame:-1},{sourceFrame:.2},
    {startFrame:-1},{startFrame:3.5},{endFrame:28801},{startFrame:24},{endFrame:0}].map(change=>({replacements:[{...cut,...change}]})),
  {replacements:[cut,{...cut,startFrame:22,endFrame:36}]},
  {replacements:[{...cut,startFrame:25,endFrame:40},cut]}])
  await assert.rejects(repairShots(ws,{...edit,...invalid}),/1–40|chronological/);
 assert.deepEqual(readdirSync(ws.exports),[]);
 assert.deepEqual(readdirSync(ws.state),[]);
});

test('repairs require the report and an intact movie, reject linked exports and release the render lock',async t=>{
 const ws=folder(t);
 const fail=()=>assert.rejects(repairShots(ws,edit),/unverified|base export/);
 await fail();
 symlinkSync(ws.state,join(ws.exports,id),'junction');
 mkdirSync(join(ws.exports,base));
 const movie=join(ws.exports,base,'movie.mp4'),report=join(ws.exports,base,'report.json');
 writeFileSync(movie,'not an mp4');
 const hash=await checksum(movie);
 for(const changes of [{id:'other'},{passed:'true'},{passed:false},{qa:{}},{}]){
  writeFileSync(report,JSON.stringify({id:base,passed:true,qa:{hash},...changes}));
  await fail();
 }
 await assert.rejects(repairShots(ws,{...edit,replacements:[{...cut,id:base}]}),/base export/);
 assert.equal(await checksum(movie),hash);
 assert.deepEqual(readdirSync(ws.state),[]);
 assert.deepEqual(readdirSync(ws.exports).sort(),[base,id].sort());
});
