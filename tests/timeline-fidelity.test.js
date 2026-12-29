import {reviewShots} from '../src/shot-review.js';
import {ChildProcess} from 'node:child_process';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {assemble,assemblySchema,checkSources,source,syntheticOrigin} from '../src/assembly.js';
import {captionsSchema,exportCaptions,mixNarration} from '../src/audio-post.js';
import {parseSrt,readSubtitles} from '../src/captions.js';
import {renderDialogueFile,openDialogue} from '../src/dialogue.js';
import {editExport} from '../src/edit-export.js';
import {finishMovie,finishSchema} from '../src/finish.js';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {run,tools} from '../src/runtime.js';
import {repairShots} from '../src/shot-repair.js';

const id='20260101T120000000Z-archive-clip';
const setup={aspect:'16:9',resolution:'720p',fps:24};
const {ffmpeg}=tools();
const ff=args=>run(ffmpeg,['-nostdin','-v','error',...args]);
async function fixture(t,duration){
 const dir=mkdtempSync(join(tmpdir(),'Timeline İzmir ')),ws=workspace(dir);
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
 const folder=join(ws.exports,id),movie=join(folder,'movie.mp4');
 mkdirSync(folder);
 await ff(['-f','lavfi','-i','testsrc2=size=96x54:rate=24:duration='+duration,
  '-pix_fmt','yuv420p','-c:v','libx264','-threads','1','-preset','ultrafast',movie]);
 const hash=await checksum(movie);
 writeFileSync(join(folder,'report.json'),JSON.stringify({id,passed:true,qa:{hash,duration:99}}));
 return ws;
}

test('the shared subtitle contract supports two plain lines, 600 cues and 20 minutes',()=>{
 const cues=Array.from({length:600},(_,i)=>({startMs:i*2000,endMs:(i+1)*2000,text:'ş'.repeat(120)+'\n'+'ü'.repeat(119)}));
 for(const schema of [captionsSchema,finishSchema]){
  assert.deepEqual(schema.parse({id,cues}).cues,cues);
  const check=first=>assert.throws(()=>schema.parse({id,cues:[first,...cues.slice(1)]}));
  check({...cues[0],text:cues[0].text+'x'});
  check({...cues[0],text:'A\nB\nC'});
  check({...cues[0],endMs:2001});
  assert.throws(()=>schema.parse({id,cues:Array.from({length:601},(_,i)=>({startMs:i,endMs:i+1,text:'A'}))}));
  assert.throws(()=>schema.parse({id,cues:[{startMs:1200000,endMs:1200001,text:'A'}]}));
 }
 assert.equal(assemblySchema.parse({...setup,clips:Array(40).fill({id,duration:15})}).clips.length,40);
 assert.equal(syntheticOrigin([{synthetic:false},{synthetic:null}]),null);
 assert.equal(syntheticOrigin([{synthetic:false},{synthetic:false}]),false);
 assert.equal(syntheticOrigin([{synthetic:true},{synthetic:null}]),true);
});

test('a 5 s take cannot freeze halfway through a 10 s shot without explicit per-cut approval',async t=>{
 const ws=await fixture(t,5);
 const clips=[{id,duration:10}];
 const check=()=>checkSources(ws,{ids:[id],clips,fps:24});
 assert.deepEqual(await check(),{ok:false,issues:[{id,reason:'short',duration:5,required:10}]});
 await assert.rejects(assemble(ws,{...setup,clips}),/holdLastFrame/);
 assert.deepEqual(readdirSync(ws.exports),[id]);
 clips[0].holdLastFrame=true;
 assert.equal((await check()).ok,true);
 clips.push({id,duration:10});
 assert.equal((await check()).ok,false);
 clips.pop();
 const approved=await assemble(ws,{...setup,clips});
 assert.equal(approved.qa.frames,240);
 const report=JSON.parse(readFileSync(join(ws.exports,approved.id,'report.json'),'utf8'));
 assert.equal(report.assembly.clips[0].heldFrames,120);
 assert.ok(approved.qa.warnings.some(w=>w.includes('hold')));
 assert.equal(source(ws,approved).synthetic,null);
});

test('125 s archive chain retains real MP4 captions, retimes cuts, and preserves synthetic provenance',async t=>{
 const ws=await fixture(t,125),original=source(ws,{id});
 assert.equal(original.synthetic,null);
 const [intro,rest]=await reviewShots(original.file,[5,125],tools());
 assert.deepEqual([intro.end,rest.start,rest.end],[5,5,125]);
 const cues=[{startMs:110,endMs:910,text:'Gün ışığı\nİzmir & kıyı.'},{startMs:123500,endMs:124500,text:'Son.'}];
 const cap=await exportCaptions(ws,{id,cues});
 assert.deepEqual(parseSrt(readFileSync(cap.srt,'utf8')),cues);
 const track={kind:'effect',sound:'click',startMs:122000,gain:1,synthetic:true};
 const finished=await finishMovie(ws,{id,cues,tracks:[track]});
 assert.equal(finished.qa.frames,3000);
 assert.equal(finished.synthetic,true);
 const settings={start:0,end:1,aspect:'source',fit:'contain',size:'source',speed:1,
  look:'natural',volume:1,normalize:false,fade:false,title:'',format:'mp4'};
 const edit=await editExport(ws,{id:finished.id,settings});
 assert.equal(edit.qa.frames,24);
 assert.deepEqual(await readSubtitles(ffmpeg,edit.file),[cues[0]]);
 const file=join(ws.state,'take.json');
 await ff(['-f','lavfi','-i','sine=frequency=360:duration=0.5:sample_rate=48000',join(ws.state,'tone.wav')]);
 writeFileSync(file,JSON.stringify({id:'take',fps:24,frames:24,lines:[{actor:'deniz',text:'Merhaba.',startFrame:0,endFrame:24,wav:'tone.wav'}]}));
 const take=await renderDialogueFile(ws,file);
 const {report}=await openDialogue(ws,take.id);
 const mixed=await mixNarration(ws,{id:finished.id,dialogueId:take.id,wavHash:report.wavHash,startMs:123000});
 assert.equal(source(ws,mixed).synthetic,true);
 assert.deepEqual(await readSubtitles(ffmpeg,mixed.file),cues);
 assert.deepEqual(parseSrt(readFileSync(mixed.srt,'utf8')),cues);
 const spawn=ChildProcess.prototype.spawn;
 let repairCall;
 const monitor=t.mock.method(ChildProcess.prototype,'spawn',function(options){
  if(options.args.includes('concat'))repairCall=options;
  return spawn.call(this,options);
 });
 const patched=await repairShots(ws,{base:mixed.id,fps:24,replacements:[{id,startFrame:2928,endFrame:2952}]});
 monitor.mock.restore();
 assert.ok(repairCall.cwd);
 const {args}=repairCall;
 assert.deepEqual(args.flatMap((a,i)=>a==='-i'?[args[i+1]]:[]),['parts.txt','input.mp4']);
 assert.equal(args.at(-1),'result/movie.mp4');
 assert.equal(args[args.indexOf('-safe')+1],'1');
 assert.deepEqual(await readSubtitles(ffmpeg,patched.file),cues);
 assert.equal(source(ws,patched).synthetic,true);
 const clips=[{id:patched.id,start:124,duration:1},{id:patched.id,duration:1},{id:patched.id,start:123,duration:1}];
 const cut=await assemble(ws,{...setup,clips});
 const output=source(ws,cut);
 assert.deepEqual(await readSubtitles(ffmpeg,output.file),[
  {startMs:0,endMs:500,text:'Son.'},
  {startMs:1110,endMs:1910,text:cues[0].text},
  {startMs:2500,endMs:3000,text:'Son.'}
 ]);
 assert.equal(output.synthetic,true);
 assert.equal(await checksum(original.file),original.hash);
});
