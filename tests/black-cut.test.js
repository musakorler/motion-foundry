import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {tools,run} from '../src/runtime.js';
import {saveJson,workspace} from '../src/projects.js';
import {checksum,inspect} from '../src/quality.js';
import {assemble} from '../src/assembly.js';
import {reviewShots} from '../src/shot-review.js';
import {loadPerformance,perform} from '../src/performance.js';

const t=tools(),request={expectFinalBlack:true};
const spec={width:320,height:180,fps:24,duration:1,audio:false,background:'#000000',ink:'#ffffff'};
const dir=ctx=>{
 const root=mkdtempSync(join(tmpdir(),'Black cut '));
 ctx.after(()=>rmSync(root,{recursive:true,force:true}));
 return root;
};
async function video(root,{color='black',tail=1,frames=24,still=false,size='320x180'}={}){
 const file=join(root,'test.mp4');
 const filter="drawbox=x=0:y=0:w=iw:h=ih:color="+color+":t=fill:enable='gte(n,"+(frames-tail)+")'";
 await run(t.ffmpeg,['-nostdin','-y','-v','error','-f','lavfi','-i',(still?'smptebars':'testsrc2')+'=s='+size+':r=24',
  '-vf',filter,'-frames:v',String(frames),'-c:v','libx264','-threads','1','-pix_fmt','yuv420p',file]);
 return file;
}
async function fixture(ctx){
 const root=dir(ctx),ws=workspace(root),file=join(root,'film.json'),image=join(root,'ref.png');
 await run(t.ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','testsrc2=s=320x180:r=24','-frames:v','1','-threads','1',image]);
 const shot={index:1,actors:['ada'],reference:1,direction:'Follow Ada.',seed:17,expect:'person'};
 const data={id:'test',world:'A platform.',references:[{file:'ref.png',sha256:await checksum(image)}],
  actors:[{id:'ada',reference:1,look:'Coat.'}],shots:[shot],lines:[],sound:'silent',
  brief:{mode:'ai',world:'none',language:'tr',fps:24,aspect:'16:9',resolution:'720p',prompt:'3 saniye. 0–3s Ada. Son karede siyaha kesiliyor.'}};
 return {root,file,ws,data};
}

test('only a final-frame direction outside dialogue, on the last shot, requests a black cut',async ctx=>{
 const {ws,file,data}=await fixture(ctx);
 data.shots.push({...data.shots[0],index:2});
 const parse=(last,first='Ada.')=>{
  saveJson(file,{...data,brief:{...data.brief,prompt:'4 saniye.\n0–2s '+first+'\n2–4s '+last}});
  return loadPerformance(ws,file).shots.map(s=>!!s.expectFinalBlack);
 };
 for(const text of ['Görüntü\nson karede siyaha kesiliyor.','Cut to black on the final frame.','On the last frame, cut to black.']){
  assert.deepEqual(parse(text),[false,true]);
 }
 for(const text of ['Fade to black.','Do not cut to black on the last frame.','Son karede siyaha kesme.',
  'Ada “Son karede siyaha kesiliyor.” diyor.','Ada says "Cut to black on the final frame."']){
  assert.deepEqual(parse(text,'Son karede siyaha kesiliyor.'),[false,false]);
 }
});

test('only one verified black frame at the end is exempt and the cut is flagged for review',async ctx=>{
 const movie=await video(dir(ctx));
 await assert.rejects(inspect(movie,spec,t),/Blank frame at 23/);
 assert.equal((await reviewShots(movie,[1],t))[0].flatFrames,1);
 const out=await inspect(movie,spec,t,request);
 assert.equal(out.finalFrameBlack,true);
 assert.equal(out.humanReviewRequired,true);
 const [shot]=await reviewShots(movie,[1],t,undefined,request);
 assert.equal(shot.flatFrames,0);
 assert.equal(shot.frames,24);
 assert.ok(shot.warnings.some(s=>s.includes('one-frame cut')));
});

test('earlier black frames, coloured frames and missing cuts do not pass',async ctx=>{
 const root=dir(ctx);
 const double=await video(root,{tail:2});
 await assert.rejects(inspect(double,spec,t,request),/Blank frame at 22/);
 const shots=await reviewShots(double,[.5,1],t,undefined,request);
 assert.equal(shots[0].finalFrameBlack,undefined);
 assert.equal(shots[1].flatFrames,1);
 for(const options of [{color:'white'},{color:'0x000002'},{color:'0x010101'},{tail:0}]){
  const movie=await video(root,options);
  await assert.rejects(inspect(movie,spec,t,request),/Requested cut to black missing/);
  const [check]=await reviewShots(movie,[1],t,undefined,request);
  assert.equal(check.finalFrameBlack,false);
  if(options.color)assert.equal(check.flatFrames,1);
 }
});

test('the editorial cut does not count as motion in a still take',async ctx=>{
 const movie=await video(dir(ctx),{still:true});
 const [shot]=await reviewShots(movie,[1],t,undefined,request);
 assert.equal(shot.finalFrameBlack,true);
 assert.ok(shot.meanChange<.15);
});

test('assembly rechecks the take before neutralizing chroma on a requested cut',async ctx=>{
 const root=dir(ctx),ws=workspace(root),id='20260101T120000000Z-performance-take-example';
 const folder=join(ws.exports,id),file=join(folder,'movie.mp4');
 mkdirSync(folder);
 renameSync(await video(root,{color:'0x000002'}),file);
 saveJson(join(folder,'report.json'),{id,passed:true,qa:{hash:await checksum(file),finalFrameBlack:true}});
 const edit={clips:[{id,duration:1}],aspect:'16:9',fps:24,resolution:'720p'};
 await assert.rejects(assemble(ws,edit,undefined,request),/Requested cut to black missing/);
});

test('a local performance carries the requested black cut through take, edit and audit',async ctx=>{
 const {root,ws,file,data}=await fixture(ctx);
 const movie=await video(root,{frames:72});
 data.shots[0].clip={file:'test.mp4',sha256:await checksum(movie)};
 saveJson(file,data);
 const out=await perform(ws,file,{mode:'local',render:true,fetchImpl:()=>assert.fail('Local only')});
 assert.equal(out.sent,false);
 assert.equal(out.finalMovie,false);
 assert.equal(out.humanReviewRequired,true);
 assert.equal(out.qa.finalFrameBlack,true);
 assert.equal(out.qa.frames,72);
 assert.equal(out.checks[0].finalFrameBlack,true);
 assert.equal(out.checks[0].flatFrames,0);
 // Check every decoded sample after 4x upscaling and BT.709 conversion.
 const {stdout}=await run(t.ffmpeg,['-v','error','-i',out.file,'-vf',"select='eq(n,71)'",
  '-frames:v','1','-pix_fmt','yuv420p','-f','rawvideo','pipe:1'],{encoding:'buffer',maxBuffer:2**21});
 const pixels=1280*720;
 assert.equal(stdout.length,pixels*3/2);
 assert.ok(stdout.subarray(0,pixels).every(y=>y===16));
 assert.ok(stdout.subarray(pixels).every(c=>c===128));
 const absent=await video(root,{frames:72,size:'1280x720',tail:0});
 const review=await perform(ws,file,{mode:'local',audit:absent});
 assert.equal(review.status,'blocked');
 assert.equal(review.checks[0].finalFrameBlack,false);
 assert.ok(review.checks[0].reasons.some(r=>r.includes('Requested cut to black missing')));
});
