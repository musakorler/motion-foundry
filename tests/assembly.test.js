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
