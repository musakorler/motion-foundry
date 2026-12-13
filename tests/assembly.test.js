import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspace} from '../src/projects.js';
import {assemble} from '../src/assembly.js';
import {checksum} from '../src/quality.js';

const id='20260101T120000000Z-omni-example',clip={id,duration:5};
const input={clips:[clip],aspect:'16:9',fps:24,resolution:'720p'};
function lab(t){
 const base=mkdtempSync(join(tmpdir(),'Assembly tests '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 return workspace(base);
}

test('assembly accepts only bounded timelines and verified export IDs',async t=>{
 const ws=lab(t);
 for(const edit of [{clips:[]},{clips:Array(41).fill(clip)},{clips:Array(25).fill(clip)},
  {fps:0},{fps:23.98},{fps:'24'},{resolution:'8K'},{aspect:'1:1'},{url:'file:///tmp/movie.mp4'},
  ...[0,-1,3.2,16,'5'].map(duration=>({clips:[{id,duration}]})),
  ...['../'+id,id+'/../../private',id+'\n','https://example.invalid/test.mp4','x'].map(id=>({clips:[{id,duration:3}]})),
  {clips:[{...clip,path:'./movie.mp4'}]}]){
  await assert.rejects(assemble(ws,{...input,...edit}),/Choose 1–40|120 seconds/);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('assembly rejects missing, failed, changed or unreadable movies and leaves no partial outputs',async t=>{
 const ws=lab(t),folder=join(ws.exports,id),file=join(folder,'movie.mp4');
 const reject=()=>assert.rejects(assemble(ws,input),/Clip 1 is missing, changed or unverified/);
 await reject();
 mkdirSync(folder);
 writeFileSync(file,'invalid movie');
 const report={id,passed:true,qa:{hash:await checksum(file)}};
 for(const edit of [{id:'other'},{passed:false},{passed:'true'},{qa:{}},{qa:{hash:'0'.repeat(64)}},{}]){
  writeFileSync(join(folder,'report.json'),JSON.stringify({...report,...edit}));
  await reject();
 }
 assert.equal(await checksum(file),report.qa.hash);
 assert.deepEqual(readdirSync(ws.exports),[id]);
 assert.deepEqual(readdirSync(ws.state),[]);
});

test('assembly refuses an export directory that is a link outside the library',async t=>{
 const ws=lab(t),folder=join(ws.exports,id);
 symlinkSync(ws.state,folder,'junction');
 await assert.rejects(assemble(ws,input),/Clip 1/);
 assert.deepEqual(readdirSync(ws.exports),[id]);
 assert.deepEqual(readdirSync(ws.state),[]);
});
