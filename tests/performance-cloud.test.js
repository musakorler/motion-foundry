// No provider traffic or real actors. Test the complete CLI production pipeline
// against a mock paid endpoint and a locally encoded moving test pattern.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace} from '../src/projects.js';
import {perform} from '../src/performance.js';
import {tools,run} from '../src/runtime.js';

const key='fake:offline-test',model='bytedance/seedance-2.0/reference-to-video';
const sha=b=>createHash('sha256').update(b).digest('hex');
const url='https://v3b.fal.media/files/b/local/test.mp4';
async function lab(t){
 const dir=mkdtempSync(join(tmpdir(),'Performance cloud fixture ')),file=join(dir,'film.json');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 // Do not inspect real Python installations, voice directories or accounts.
 for(const name of ['MOTION_VACE_PYTHON','MOTION_VACE_MODEL','MOTION_PIPER_BIN','MOTION_PIPER_DIR',
   'MOTION_LATENTSYNC_HOME','MOTION_LATENTSYNC_PYTHON','MOTION_GEMINI_KEY','MOTION_FAL_KEY']){
  const old=process.env[name];delete process.env[name];
  t.after(()=>{if(old!==undefined)process.env[name]=old});
 }
 t.mock.method(globalThis,'fetch',async()=>{throw Error('Unexpected network access')});
 const ws=workspace(dir),files=['ref 1.png','ref 2.png'];
 await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=s=384x256:r=2:d=1',
  '-frames:v','2','-threads','1',join(dir,'ref %d.png')]);
 const references=files.map(file=>({file,sha256:sha(readFileSync(join(dir,file)))}));
 const prompt='A 4-second film.\n0–2s A courier steps into view.\n2–4s The courier speaks.';
 const data={id:'courier',world:'A quiet hillside road',brief:{mode:'ai',world:'none',language:'en',prompt,
  aspect:'16:9',duration:4,fps:24,resolution:'720p'},references,
  actors:[{id:'ada',look:'Blue coat',reference:1}],
  shots:[{index:1,actors:['ada'],reference:1,direction:'Approach from the left.',seed:15,expect:'person'},
   {index:2,actors:['ada'],reference:2,direction:'Turn and speak.',seed:33,expect:'face'}],
  lines:[{actor:'ada',text:'Merhaba!',startFrame:58,endFrame:83,visible:true}],sound:'cast',attempts:2};
 const write=change=>writeFileSync(file,JSON.stringify({...data,...change}));
 write();
 const calls=[];
 let media;
 async function fetchImpl(endpoint,options){
  calls.push({endpoint,options});
  if(!media)throw Error('Simulated ambiguous timeout');
  return options.method==='POST'?Response.json({video:{url,file_size:media.length}}):new Response(media);
 }
 async function movingClip(){
  const clip=join(dir,'mock.mp4');
  await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','testsrc2=s=1280x720:r=24:d=4',
   '-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=4','-c:v','libx264','-preset','ultrafast',
   '-threads','2','-pix_fmt','yuv420p','-c:a','aac','-ac','2',clip]);
  media=readFileSync(clip);
 }
 const request=options=>perform(ws,file,{mode:'auto',key,fetchImpl,...options});
 return {ws,request,calls,data,write,movingClip};
}

test('auto preview never submits and a token cannot approve a different prompt, request mode or credential-free job',async t=>{
 const {ws,request,calls,data,write}=await lab(t);
 const local=await request({mode:'local'});
 assert.equal(local.route,'blocked');assert.ok(!local.payment);
 const noKey=await request({key:undefined});
 assert.equal(noKey.status,'key-and-approval-required');assert.ok(!noKey.payment);
 const preview=await request();
 assert.equal(preview.status,'approval-required');assert.equal(preview.route,'cloud');
 assert.equal(preview.rendered,false);assert.equal(preview.sent,false);
 assert.equal(preview.cloud.requests,1);assert.equal(preview.cloud.model,model);
 assert.equal(preview.cloud.duration,4);assert.equal(preview.cloud.generateAudio,true);
 assert.deepEqual(preview.shots.map(s=>[s.from,s.endExclusive]),[[0,48],[48,96]]);
 assert.deepEqual(preview.cloud.referenceHashes,data.references.map(r=>r.sha256));
 assert.ok(preview.cloud.prompt.endsWith(data.brief.prompt));
 assert.match(preview.cloud.prompt,/@Image1/);assert.match(preview.cloud.prompt,/@Image2/);
 assert.match(preview.cloud.prompt,/Merhaba!/);
 const approval=preview.payment.token;
 assert.ok(!JSON.stringify(preview).includes(key));
 assert.equal((await request({render:true})).sent,false);
 await assert.rejects(request({approval:'SEND_AND_PAY'}),/approval/);
 await assert.rejects(request({approval,key:undefined}),/credentials/);
 await assert.rejects(request({approval,mode:'cloud'}),/changed/);
 await assert.rejects(request({approval,key:'another:billing-account'}),/changed/);
 await assert.rejects(request({approval,render:true}),/one production action/);
 write({approval});await assert.rejects(request());
 write({brief:{...data.brief,prompt:data.brief.prompt+' A breeze rises.'}});
 await assert.rejects(request({approval}),/changed/);
 write({references:[...data.references].reverse()});
 await assert.rejects(request({approval}),/changed/);
 assert.deepEqual(calls,[]);assert.deepEqual(readdirSync(ws.exports),[]);
});

test('an ambiguous post consumes approval before any retry, even with two allowed local attempts',async t=>{
 const {request,calls,ws}=await lab(t);
 const approval=(await request()).payment.token;
 await assert.rejects(request({approval}),/Check provider activity/);
 await assert.rejects(request({approval}),/previously used/);
 assert.deepEqual(calls.map(c=>c.options.method),['POST']);
 assert.deepEqual(readdirSync(ws.exports),[]);
 assert.ok(!readdirSync(ws.state).includes('render.lock'));
});

test('one approval covers two cuts in one paid mock and yields a moving, audible master that still needs review',async t=>{
 const {request,movingClip,calls,data,ws}=await lab(t);
 const preview=await request();
 assert.equal(calls.length,0);
 await movingClip();
 const approval=preview.payment.token;
 const result=await request({approval});
 assert.equal(result.route,'cloud');assert.equal(result.rendered,true);assert.equal(result.sent,true);
 assert.equal(result.finalMovie,false);assert.equal(result.humanReviewRequired,true);
 assert.equal(result.identityVerified,false);assert.equal(result.lipSyncVerified,false);
 assert.equal(result.world,preview.world);assert.equal(result.sourceHash,sha(data.brief.prompt));
 assert.equal(result.qa.frames,96);assert.equal(result.qa.fps,24);
 assert.equal(result.qa.duration,4);assert.ok(result.qa.sound);
 assert.equal(result.checks.length,2);
 assert.ok(result.checks.every(s=>s.frames===48&&s.meanChange>.15&&!s.flatFrames));
 assert.equal(sha(readFileSync(result.file)),result.qa.hash);
 assert.equal(result.clips.length,1);
 assert.equal(readdirSync(ws.exports).length,2);
 const report=readFileSync(result.report,'utf8');
 for(const secret of [approval,key,url,'data:image/png;base64,'])assert.ok(!report.includes(secret));
 await assert.rejects(request({approval}),/previously used/);
 assert.deepEqual(calls.map(c=>c.options.method),['POST','GET']);
 const [post,download]=calls;
 assert.equal(post.endpoint,'https://fal.run/'+model);
 const payload=JSON.parse(post.options.body);
 assert.equal(payload.prompt,preview.cloud.prompt);
 assert.equal(payload.duration,'4');assert.equal(payload.generate_audio,true);
 assert.deepEqual(payload.image_urls.map(uri=>sha(Buffer.from(uri.split(',')[1],'base64'))),preview.cloud.referenceHashes);
 assert.equal(download.endpoint,url);assert.equal(download.options.headers,undefined);
});
