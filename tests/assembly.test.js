import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ChildProcess} from 'node:child_process';
import {mkdtempSync,mkdirSync,readdirSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {basename,dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspace} from '../src/projects.js';
import {assemble} from '../src/assembly.js';
import {checksum} from '../src/quality.js';
import {run,tools} from '../src/runtime.js';

const id='20260101T120000000Z-omni-example',clip={id,duration:5};
const input={clips:[clip],aspect:'16:9',fps:24,resolution:'720p'};
function lab(t,subdir=''){
 const base=mkdtempSync(join(tmpdir(),'Assembly tests '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 return workspace(join(base,subdir));
}

test('assembly accepts only bounded timelines and verified export IDs',async t=>{
 const ws=lab(t);
 for(const edit of [{clips:[]},{clips:Array(41).fill(clip)}, {clips:[{...clip,holdLastFrame:1}]},
  {fps:0},{fps:23.98},{fps:'24'},{resolution:'8K'},{aspect:'1:1'},{url:'file:///tmp/movie.mp4'},
  ...[0,-1,3.2,16,'5'].map(duration=>({clips:[{id,duration}]})),
  ...[-.001,1200,Infinity,NaN,'1',null].map(start=>({clips:[{...clip,start}]})),
  ...['../'+id,id+'/../../private',id+'\n','https://example.invalid/test.mp4','x'].map(id=>({clips:[{id,duration:3}]})),
  {clips:[{...clip,path:'./movie.mp4'}]}]){
  await assert.rejects(assemble(ws,{...input,...edit}),/Choose 1–40/);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('assembly cuts the same source out of order with matching picture and sound, including a partial final frame',async t=>{
 const ws=lab(t),folder=join(ws.exports,id),file=join(folder,'movie.mp4'),{ffmpeg}=tools();
 mkdirSync(folder);
 // Three two-second blocks with independent visual and audible identifiers.
 const colors=['red','lime','blue'].map((c,i)=>'color='+c+':s=160x90:r=25:d=2[v'+i+']').join(';');
 const tones=[400,800,1200].map((hz,i)=>'sine=frequency='+hz+':sample_rate=44100:duration=2[a'+i+']').join(';');
 await run(ffmpeg,['-nostdin','-v','error','-filter_complex',
  colors+';[v0][v1][v2]concat=n=3:v=1:a=0[v];'+tones+';[a0][a1][a2]concat=n=3:v=0:a=1[a]',
  '-map','[v]','-map','[a]','-c:v','libx264','-threads','1','-c:a','aac',file]);
 const hash=await checksum(file);
 writeFileSync(join(folder,'report.json'),JSON.stringify({id,passed:true,qa:{hash,duration:120}}));
 await assert.rejects(assemble(ws,{...input,clips:[{id,start:6,duration:1}]}),/Clip 1.*before.*6 s/);
 assert.deepEqual(readdirSync(ws.exports),[id]);
 const clips=[{id,start:4.375,duration:1.25},{id,start:1.5,duration:1},{id,start:5.99,duration:1}];
 await assert.rejects(assemble(ws,{...input,clips}),/Clip 3.*holdLastFrame/);
 clips[2].holdLastFrame=true;
 const edit=await assemble(ws,{...input,clips});
 const root=join(ws.exports,edit.id),movie=join(root,'movie.mp4');
 const cuts=JSON.parse(readFileSync(join(root,'report.json'))).assembly.clips;
 assert.deepEqual(cuts.map(c=>[c.start,c.firstFrame,c.endFrameExclusive]),[[4.375,0,30],[1.5,30,54],[5.99,54,78]]);
 assert.equal(edit.qa.frames,78);
 assert.ok(edit.qa.warnings.some(s=>s.includes('hold')));
 const decode=async args=>(await run(ffmpeg,['-nostdin','-v','error','-i',movie,...args,'pipe:1'],{encoding:'buffer'})).stdout;
 const pixels=await decode(['-an','-vf','scale=2:2','-pix_fmt','rgb24','-f','rawvideo']);
 assert.equal(pixels.length,78*12);
 for(let frame=0;frame<78;frame++){
  const channel=frame<30||frame>=54?2:frame<42?0:1;
  assert.ok(pixels[12*frame+channel]>200,'Unexpected colour at frame '+frame);
 }
 const pcm=await decode(['-vn','-ac','1','-ar','8000','-f','s16le']);
 for(const [frame,hz] of [[0,1200],[30,400],[42,800],[54,0]]){
  // Count positive zero crossings over 250 ms away from AAC cut transients.
  const first=Math.round((frame/24+.125)*8000);
  let count=0;
  for(let i=first;i<first+2000;i++)if(pcm.readInt16LE(i*2)<=0&&pcm.readInt16LE(i*2+2)>0)count++;
  assert.ok(Math.abs(count*4-hz)<=8,'Expected '+hz+' Hz at frame '+frame+', got '+count*4);
 }
 assert.equal(await checksum(file),hash);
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

test('concat keeps Windows paths, spaces and Unicode out of the list and FFmpeg media arguments',async t=>{
 // A backslash separates directories on Windows and is a literal on POSIX.
 const ws=lab(t,'Klipler\\İzmir Çekimi');
 const folder=join(ws.exports,id),file=join(folder,'movie.mp4');
 mkdirSync(folder);
 await run(tools().ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','color=s=320x180:r=24',
  '-t','1','-c:v','libx264','-threads','1',file]);
 writeFileSync(join(folder,'report.json'),JSON.stringify({id,passed:true,qa:{hash:await checksum(file)}}));
 const parent=process.cwd(),spawn=ChildProcess.prototype.spawn;
 let concat;
 t.mock.method(ChildProcess.prototype,'spawn',function(options){
  if(options.args.includes('concat')){
   const {args,cwd}=options;
   concat={args,cwd,list:cwd&&readFileSync(join(cwd,'cuts.txt'),'utf8')};
  }
  return spawn.call(this,options);
 });
 const {qa}=await assemble(ws,{...input,clips:[{id,duration:1},{id,duration:1}]});
 assert.equal(process.cwd(),parent);
 assert.deepEqual([qa.duration,qa.frames,qa.audioCodec],[2,48,'aac']);
 const {cwd,args,list}=concat;
 assert.ok(cwd,'Run FFmpeg in the assembly directory');
 assert.equal(dirname(cwd),ws.exports);
 assert.match(basename(cwd),/^\.assembly-/);
 assert.equal(list,'file shot0.mp4\nduration 1\nfile shot1.mp4\nduration 1\n');
 assert.deepEqual(args.flatMap((arg,i)=>arg==='-i'?[args[i+1]]:[]),['cuts.txt','mix.pcm']);
 assert.equal(args.at(-1),'result/movie.mp4');
 assert.equal(args[args.indexOf('-safe')+1],'1');
 assert.equal(args[args.indexOf('-protocol_whitelist')+1],'file');
 assert.ok(!readdirSync(ws.exports).some(name=>name.startsWith('.assembly-')));
});
