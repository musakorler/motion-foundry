import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assemble} from '../src/assembly.js';
import {ChildProcess} from 'node:child_process';
import {captionText} from '../src/captions.js';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {run,tools} from '../src/runtime.js';
import {serve} from '../src/server.js';

const long='20260101T120000000Z-film-long',limit='20260101T120000000Z-film-limit';
const edit=id=>({clips:[{id,duration:3}],aspect:'16:9',fps:24,resolution:'720p'});
async function lab(t){
 const dir=mkdtempSync(join(tmpdir(),'Source checks ')),ws=workspace(dir);
 const {server,url}=await serve(ws,0,{});
 t.after(()=>{server.close();server.closeAllConnections();rmSync(dir,{recursive:true,force:true})});
 const {token}=await (await fetch(url+'api/session')).json();
 const post=(data,headers={})=>fetch(url+'api/check-sources',{method:'POST',headers:{
  'Content-Type':'application/json','X-Motion-Token':token,...headers
 },body:JSON.stringify(data)});
 return {ws,post};
}
async function fixture(ws,id,duration){
 const dir=join(ws.exports,id),file=join(dir,'movie.mp4');
 mkdirSync(dir);
 await run(tools().ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','color=s=160x90:r=4',
  '-t',String(duration),'-c:v','libx264','-threads','1',file]);
 const hash=await checksum(file);
 // A stale display duration must neither authorize a long movie nor block a valid one.
 writeFileSync(join(dir,'report.json'),JSON.stringify({id,passed:true,qa:{hash,duration:id===long?3:1201}}));
 return {file,hash};
}

test('Studio checks the complete MP4 before generation, independently of display metadata or requested shot length',async t=>{
 const {ws,post}=await lab(t);
 const a=await fixture(ws,long,1201),b=await fixture(ws,limit,1200);
 const check=async ids=>{
  const response=await post({ids});
  assert.equal(response.status,200);
  return response.json();
 };
 assert.deepEqual(await check([limit,long,long]),{ok:false,issues:[{id:long,reason:'duration',duration:1201}]});
 assert.deepEqual(await check([limit]),{ok:true,issues:[]});
 assert.deepEqual(readdirSync(ws.exports).sort(),[limit,long]);
 assert.deepEqual(readdirSync(ws.state),[]);
 assert.equal(await checksum(a.file),a.hash);
 assert.equal(await checksum(b.file),b.hash);
 assert.equal((await assemble(ws,edit(limit))).qa.frames,72);
 writeFileSync(b.file,'changed after the initial check');
 assert.deepEqual(await check([limit]),{ok:false,issues:[{id:limit,reason:'changed'}]});
 await assert.rejects(assemble(ws,edit(limit)),/Clip 1.*changed/);
});

test('direct assembly identifies overlong sources and gives a specific remedy',async t=>{
 const {ws}=await lab(t);
 await fixture(ws,long,1201);
 await assert.rejects(assemble(ws,edit(long)),err=>{
  assert.ok(err.message.includes(long),err.message);
  assert.match(err.message,/1201.*1200.*trim.*Film/i);
  return true;
 });
 assert.deepEqual(readdirSync(ws.exports),[long]);
});

test('a matching checksum alone does not make a damaged or unsupported movie usable',async t=>{
 const {ws,post}=await lab(t);
 const folder=join(ws.exports,long),file=join(folder,'movie.mp4');
 mkdirSync(folder);
 writeFileSync(file,'not a movie');
 const hash=await checksum(file);
 for(const [passed,digest,reason] of [[true,hash,'format'],[false,hash,'unverified'],['true',hash,'unverified'],[true,[hash],'unverified']]){
  writeFileSync(join(folder,'report.json'),JSON.stringify({id:long,passed,qa:{hash:digest}}));
  const response=await post({ids:[long]});
  assert.deepEqual(await response.json(),{ok:false,issues:[{id:long,reason}]});
 }
});

test('source checks accept bounded export IDs only, reject provider keys, and never follow export links',async t=>{
 const {ws,post}=await lab(t);
 const data={ids:[long]};
 assert.equal((await post(data,{'X-Motion-Token':'wrong'})).status,403);
 assert.equal((await post(data,{'X-Motion-Key':'offline-marker'})).status,400);
 for(const input of [{ids:[]},{ids:Array(41).fill(long)},{ids:['../'+long]},{ids:['https://invalid.example']},
  {ids:[long],path:'movie.mp4'},{ids:[long],consent:'SEND_AND_PAY'}]){
  assert.equal((await post(input)).status,400);
 }
 symlinkSync(ws.state,join(ws.exports,long),'junction');
 const response=await post({ids:[long,limit]});
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{ok:false,issues:[{id:long,reason:'unverified'},{id:limit,reason:'unverified'}]});
 assert.deepEqual(readdirSync(ws.exports),[long]);
 assert.deepEqual(readdirSync(ws.state),[]);
});

async function captioned(ws,id,cues){
 const folder=join(ws.exports,id),file=join(folder,'movie.mp4'),srt=join(folder,'input.srt');
 mkdirSync(folder);
 writeFileSync(srt,captionText(cues,'srt'));
 await run(tools().ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','color=s=160x90:r=4:d=15',
  '-i',srt,'-map','0:v','-map','1:s','-c:v','libx264','-threads','1','-c:s','mov_text',file]);
 rmSync(srt);
 writeFileSync(join(folder,'report.json'),JSON.stringify({id,passed:true,qa:{hash:await checksum(file)}}));
}

test('source preflight decodes each subtitle stream once and counts the retained portion of every repeated cut',async t=>{
 const {ws,post}=await lab(t);
 await captioned(ws,limit,Array.from({length:16},(_,i)=>({startMs:i*500,endMs:i*500+400,text:'Metin '+i})));
 const spawn=ChildProcess.prototype.spawn;
 let decodes=0;
 t.mock.method(ChildProcess.prototype,'spawn',function(options){
  if(options.args.includes('0:s:0')&&options.args.includes('pipe:1'))decodes++;
  return spawn.call(this,options);
 });
 const full={id:limit,duration:15},clips=Array(38).fill(full);
 const check=async()=>await (await post({ids:[limit,limit],clips,fps:24})).json();
 // 38 full cuts = 608, with eight cues excluded by a late in-point = 600.
 assert.deepEqual(await check(),{ok:false,issues:[{id:limit,reason:'caption-limit'}]});
 assert.equal(decodes,1);
 clips[37]={id:limit,start:4,duration:11};
 assert.deepEqual(await check(),{ok:true,issues:[]});
 assert.equal(decodes,2);
 clips[37]={id:limit,start:3.5,duration:11};
 assert.deepEqual(await check(),{ok:false,issues:[{id:limit,reason:'caption-limit'}]});
 assert.equal(decodes,3);
 assert.deepEqual(readdirSync(ws.exports),[limit]);
});

test('invalid embedded text fails before a batch, including a selection with no edit list',async t=>{
 const {ws,post}=await lab(t);
 await captioned(ws,long,[{startMs:100,endMs:1000,text:'Private caption '.repeat(16).trim()}]);
 for(const request of [{ids:[long]},{ids:[long],clips:edit(long).clips,fps:24}]){
  assert.deepEqual(await (await post(request)).json(),{ok:false,issues:[{id:long,reason:'captions'}]});
 }
 await assert.rejects(assemble(ws,edit(long)),/Clip 1.*mov_text/);
 assert.deepEqual(readdirSync(ws.exports),[long]);
});
