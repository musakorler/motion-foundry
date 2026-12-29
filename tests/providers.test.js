// All network traffic is stubbed, including media retrieval. No account needed.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {crc32} from 'node:zlib';
import {tmpdir} from 'node:os';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {tools,run} from '../src/runtime.js';
import {generateOmni} from '../src/omni.js';
import {models,checkAccess,generateClip,validateClip,validateBatch} from '../src/providers.js';

const [omni,wan,seedance]=models;
const fake='test:unusable-key';
const request={model:wan.id,prompt:'A clockwork glider rises slowly.',duration:5,
 aspect:'9:16',resolution:'720p',references:[],consent:'SEND_AND_PAY'};
const cdn='https://v3b.fal.media/files/b/abcdef/mock.mp4';
function lab(t){
 const base=mkdtempSync(join(tmpdir(),'motion providers mock '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 return workspace(base);
}
const safe=e=>[fake,request.prompt,cdn].every(s=>!e.message.includes(s));

test('metadata serializes, and each explicit access check sends only a GET to that provider',async()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(models)),models);
 assert.deepEqual(omni.seconds,Array.from({length:13},(_,i)=>i+3));
 assert.deepEqual(wan.seconds,[5,10,15]);
 assert.deepEqual(omni.resolutions,['720p']);
 assert.deepEqual(wan.resolutions,['720p','1080p']);
 assert.equal(seedance.id,'bytedance/seedance-2.0/reference-to-video');
 assert.deepEqual(seedance.seconds,Array.from({length:12},(_,i)=>i+4));
 assert.deepEqual(seedance.resolutions,['720p','1080p']);
 assert.deepEqual([seedance.minRefs,seedance.maxRefs,seedance.maxRefBytes,seedance.maxTotalRefBytes],
  [1,9,6*1024**2,16*1024**2]);
 for(const model of models){
  const isGoogle=model===omni,calls=[];
  const result=await checkAccess(model.id,fake,async(url,options)=>{
   calls.push({url,options});
   return Response.json(isGoogle?{name:'models/'+omni.id}:{prices:[{endpoint_id:model.id}]});
  });
  assert.equal(result.model,model.id);
  assert.equal(result.ok,true);
  assert.equal(calls.length,1);
  const [{url,options}]=calls;
  assert.equal(url,isGoogle?'https://generativelanguage.googleapis.com/v1beta/models/'+omni.id:
   'https://api.fal.ai/v1/models/pricing?endpoint_id='+encodeURIComponent(model.id));
  assert.deepEqual(options.headers,isGoogle?{'x-goog-api-key':fake}:{Authorization:'Key '+fake});
  assert.equal(options.method,'GET');
  assert.equal(options.redirect,'error');
  assert.equal(options.body,undefined);
  assert.ok(!JSON.stringify(result).includes(fake));
 }
});

test('access checks do not accept mismatched model responses or expose errors',async()=>{
 for(const model of models){
  for(const response of [()=>{throw Error(fake)},()=>new Response(fake,{status:401}),
   ()=>Response.json({name:'models/wrong',prices:[{endpoint_id:fake}]}),
   ()=>new Response('{}',{headers:{'content-length':'3000000'}})]){
   let calls=0;
   await assert.rejects(checkAccess(model.id,fake,async()=>{calls++;return response()}),safe);
   assert.equal(calls,1);
  }
 }
});

test('no network for invalid settings, missing approval, credentials or unsupported model options',async t=>{
 const ws=lab(t);
 let calls=0;
 const noFetch=async()=>{calls++;throw Error('No network')};
 for(const change of [{model:'unavailable'},{consent:undefined},{consent:'OK'},{duration:6},
  {references:['data:image/png;base64,AAAA']},{resolution:'4k'},{model:omni.id,resolution:'1080p'},{aspect:'1:1'},{prompt:'x'.repeat(1501)},
  {headers:{Authorization:fake}},{endpoint:cdn},{key:fake}]){
  await assert.rejects(generateClip(ws,{...request,...change},undefined,fake,noFetch));
 }
 for(const key of [undefined,'','secret\r\nunsafe']){
  await assert.rejects(checkAccess(omni.id,key,noFetch));
  await assert.rejects(generateClip(ws,request,undefined,key,noFetch));
 }
 await assert.rejects(checkAccess(cdn,fake,noFetch));
 await assert.rejects(generateOmni(ws,request,undefined,noFetch,fake));
 assert.equal(calls,0);
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('Wan rejects unknown media locations and oversized results without leaking data or retrying',async t=>{
 const ws=lab(t);
 for(const url of ['http://v3b.fal.media/files/a.mp4','https://v3b.fal.media.example.org/files/a.mp4',
  'https://someone@v3b.fal.media/files/b.mp4','https://v3b.fal.media:8443/files/c.mp4',
  'https://v3b.fal.media/other','https://v3b.fal.media/files/../other','https://example.org/',
  'file:///tmp/a.mp4',fake]){
  let calls=0;
  await assert.rejects(generateClip(ws,request,undefined,fake,async()=>{
   calls++;return Response.json({video:{url}});
  }),safe);
  assert.equal(calls,1);
 }
 for(const response of [()=>{throw Error(fake)},()=>new Response(fake,{status:302,headers:{location:cdn}}),
  ()=>new Response(fake,{status:403}),()=>new Response(fake,{headers:{'content-length':'64000000'}})]){
  const methods=[];
  await assert.rejects(generateClip(ws,request,undefined,fake,async(url,options)=>{
   methods.push(options.method);
   return options.method==='POST'?Response.json({video:{url:cdn}}):response();
  }),safe);
  assert.deepEqual(methods,['POST','GET']);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
 assert.deepEqual(readdirSync(ws.state),[]);
});

test('Wan requests one portrait shot then retrieves a verified MP4 without sending credentials to the CDN',async t=>{
 const ws=lab(t),local=join(ws.state,'mock.mp4');
 await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','color=c=blue:s=720x1280:r=24:d=5',
  '-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',local]);
 const data=readFileSync(local),calls=[];
 const result=await generateClip(ws,request,undefined,fake,async(url,options)=>{
  calls.push({url,options});
  return options.method==='POST'?Response.json({video:{url:cdn,file_size:data.length}}):new Response(data);
 });
 assert.equal(calls.length,2);
 const [post,download]=calls;
 assert.equal(post.url,'https://fal.run/wan/v2.6/text-to-video');
 assert.equal(post.options.method,'POST');
 assert.equal(post.options.redirect,'error');
 assert.equal(post.options.headers.Authorization,'Key '+fake);
 assert.equal(post.options.headers['X-Fal-Store-IO'],'0');
 assert.equal(JSON.parse(post.options.headers['X-Fal-Object-Lifecycle-Preference']).expiration_duration_seconds,3600);
 assert.deepEqual(JSON.parse(post.options.body),{prompt:request.prompt,duration:'5',resolution:'720p',
  aspect_ratio:'9:16',enable_prompt_expansion:false,multi_shots:false,enable_safety_checker:true});
 assert.equal(download.url,cdn);
 assert.equal(download.options.method,'GET');
 assert.equal(download.options.credentials,'omit');
 assert.equal(download.options.headers,undefined);
 assert.equal(download.options.redirect,'error');
 assert.equal(result.qa.width,720);
 assert.equal(result.qa.height,1280);
 assert.equal(result.qa.frames,120);
 assert.equal(result.qa.fps,24);
 const dir=join(ws.exports,result.id);
 const report=readFileSync(join(dir,'report.json'),'utf8');
 assert.deepEqual(readFileSync(join(dir,'movie.mp4')),data);
 for(const secret of [cdn,fake,request.prompt])assert.ok(!report.includes(secret));
 assert.equal(JSON.parse(report).model,wan.id);
 assert.equal(JSON.parse(report).synthetic,true);
 assert.equal(JSON.parse(report).passed,true);
 await assert.rejects(generateClip(ws,{...request,resolution:'1080p'},undefined,fake,async(url,options)=>
  options.method==='POST'?Response.json({video:{url:cdn}}):new Response(data)),/verification/);
 assert.deepEqual(readdirSync(ws.exports),[result.id]);
});

test('Wan 1080p is explicit, checks both orientations and rejects incorrect dimensions',async t=>{
 const ws=lab(t);
 for(const aspect of ['16:9','9:16']){
  const [width,height]=aspect==='16:9'?[1920,1080]:[1080,1920];
  const local=join(ws.state,'mock-'+width+'.mp4');
  await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','color=c=blue:s='+width+'x'+height+':r=24:d=5',
   '-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',local]);
  const data=readFileSync(local),posts=[];
  const mock=async(url,options)=>{
   if(options.method==='GET')return new Response(data);
   posts.push(JSON.parse(options.body));
   return Response.json({video:{url:cdn,file_size:data.length}});
  };
  const hd={...request,aspect,resolution:'1080p'};
  const result=await generateClip(ws,hd,undefined,fake,mock);
  assert.equal(posts[0].resolution,'1080p');
  assert.equal(posts[0].aspect_ratio,aspect);
  assert.equal(result.qa.width,width);
  assert.equal(result.qa.height,height);
  const exports=readdirSync(ws.exports);
  await assert.rejects(generateClip(ws,{...hd,resolution:'720p'},undefined,fake,mock),/verification/);
  await assert.rejects(generateClip(ws,{...hd,aspect:aspect==='16:9'?'9:16':'16:9'},undefined,fake,mock),/verification/);
  assert.deepEqual(readdirSync(ws.exports),exports);
 }
});

// A valid still with a private ancillary chunk, used to test exact decoded caps.
function png(bytes,n=1){
 const source=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR4AWKy7O78j4yZGNAAAAAA///0fyc4AAAABklEQVQDAOYwCTXmbO9wAAAAAElFTkSuQmCC','base64');
 const chunk=Buffer.alloc(bytes-source.length,n);
 chunk.writeUInt32BE(chunk.length-12);chunk.write('foOt',4);
 chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),chunk.length-4);
 return 'data:image/png;base64,'+Buffer.concat([source.subarray(0,33),chunk,source.subarray(33)]).toString('base64');
}
const MiB=1024**2;
const draft={model:seedance.id,prompt:'@Image1 opens a window. Outside, a train passes.',
 duration:10,resolution:'1080p',aspect:'16:9',references:[png(150)]};

test('offline Seedance preflight keeps PNG and prompt limits per adapter and never grants payment consent',async t=>{
 const ws=lab(t),large=png(6*MiB);
 const plan=validateClip({...draft,references:[large,large,png(4*MiB)]});
 assert.equal(plan.referenceBytes,16*MiB);
 assert.equal(plan.generateAudio,true);
 assert.equal(validateClip({...draft,references:Array(9).fill(draft.references[0])}).referenceHashes.length,9);
 assert.throws(()=>validateClip({...draft,consent:'SEND_AND_PAY'}));
 assert.throws(()=>validateClip({...draft,model:omni.id,resolution:'720p',references:[png(2*MiB+1)]}));
 let calls=0;
 const stop=async()=>{calls++;throw Error('Network should stay off')};
 for(const change of [{consent:undefined},{references:[]},{duration:3},{duration:16},{resolution:'4k'},
  {prompt:'x'.repeat(12001)},{prompt:'@Image0'},{prompt:'@Image2'},{prompt:'@image1'},
  {references:Array(10).fill(draft.references[0])},{references:[png(6*MiB+1)]},
  {references:[large,large,png(4*MiB+1)]},{references:['https://example.invalid/private.png']},
  {references:[draft.references[0].slice(0,-4)]},{image_urls:[cdn]},{generate_audio:false},{model:wan.id}]){
  await assert.rejects(generateClip(ws,{...draft,consent:'SEND_AND_PAY',...change},undefined,fake,stop));
 }
 assert.equal(calls,0);assert.deepEqual(readdirSync(ws.exports),[]);
});

test('Seedance accepts one ordered five-reference story with native audio and suppresses private payloads',async t=>{
 const ws=lab(t),local=join(ws.state,'spoken.mp4');
 await run(tools().ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','color=c=red:s=1920x1080:r=24:d=10',
  '-f','lavfi','-i','sine=frequency=420:sample_rate=48000:duration=10','-c:v','libx264','-preset','ultrafast',
  '-pix_fmt','yuv420p','-threads','2','-c:a','aac',local]);
 const media=readFileSync(local),methods=[];
 const references=Array.from({length:5},(_,i)=>png(2*MiB+200000,i+1));
 const prompt='@Image1 @Image2 @Image3 @Image4 @Image5. She says “Hoş geldin.” '+'abc '.repeat(1805);
 const input={...draft,prompt,references},plan=validateClip(input);
 const result=await generateClip(ws,{...input,consent:'SEND_AND_PAY'},undefined,fake,async(url,options)=>{
  methods.push(options.method);
  if(options.method==='POST'){
   assert.equal(url,'https://fal.run/'+seedance.id);
   assert.equal(options.headers.Authorization,'Key '+fake);
   assert.equal(options.headers['X-Fal-Store-IO'],'0');
   assert.equal(options.redirect,'error');
   const sent=JSON.parse(options.body);
   assert.deepEqual(sent,{prompt,image_urls:references,generate_audio:true,aspect_ratio:'16:9',duration:'10',
    resolution:'1080p',codec:'H264'});
   return Response.json({video:{url:cdn,file_size:media.length},seed:42});
  }
  assert.equal(url,cdn);assert.equal(options.headers,undefined);
  assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');
  return new Response(media);
 });
 assert.deepEqual(methods,['POST','GET']);
 assert.equal(result.qa.frames,240);assert.equal(result.qa.sound,true);
 const text=readFileSync(join(ws.exports,result.id,'report.json'),'utf8'),report=JSON.parse(text);
 assert.equal(report.model,seedance.id);assert.equal(report.generateAudio,true);
 assert.equal(report.creativeApproval,'pending');assert.equal(report.lipSyncVerified,false);
 assert.equal(report.promptHash,plan.promptHash);assert.deepEqual(report.referenceHashes,plan.referenceHashes);
 assert.equal(new Set(plan.referenceHashes).size,5);
 for(const secret of [fake,cdn,prompt,references[0].slice(0,64)])assert.ok(!text.includes(secret));
});

test('Seedance rejects missing or silent audio and never automatically submits a second generation',async t=>{
 const ws=lab(t),local=join(ws.state,'silent.mp4');
 for(const silent of [false,true]){
  await run(tools().ffmpeg,['-v','error','-y','-nostdin','-f','lavfi','-i','color=c=blue:s=1280x720:r=24:d=4',
   ...(silent?['-f','lavfi','-i','anullsrc=r=48000','-t','4','-c:a','aac']:[]),
   '-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-threads','2',local]);
  const methods=[];
  await assert.rejects(generateClip(ws,{...draft,duration:4,resolution:'720p',consent:'SEND_AND_PAY'},undefined,fake,
   async(url,options)=>{
    methods.push(options.method);
    return options.method==='POST'?Response.json({video:{url:cdn}}):new Response(readFileSync(local));
   }),/verification/);
  assert.deepEqual(methods,['POST','GET']);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('validate every paid shot locally before approving a batch',()=>{
 const {prompt,duration,consent,...shared}=request;
 const batch={...shared,shots:[{prompt,duration},{prompt:'A dawn skyline.',duration}]};
 assert.deepEqual(validateBatch(batch),{count:2,invoked:false});
 assert.throws(()=>validateBatch({...batch,consent}));
 for(const prompt of ['Follow @Image1','Show a speaking actor.','Dudak senkronu ile diyalog.']){
  assert.throws(()=>validateBatch({...batch,shots:[batch.shots[0],{prompt,duration}]}),/No request was sent/);
 }
});
