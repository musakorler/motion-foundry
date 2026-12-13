// Paid provider calls are never used. Every invocation injects a local stub.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {tools,run} from '../src/runtime.js';
import {generateOmni} from '../src/omni.js';

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR4AWKy7O78j4yZGNAAAAAA///0fyc4AAAABklEQVQDAOYwCTXmbO9wAAAAAElFTkSuQmCC';
const prompt='Amber mechanical bird flies across the observatory.';
const request={prompt,aspect:'16:9',duration:3,references:[png],consent:'SEND_AND_PAY'};
const fake='test-only-non-credential';
function lab(t){
 const prev=process.env.MOTION_GEMINI_KEY;
 process.env.MOTION_GEMINI_KEY=fake;
 const base=mkdtempSync(join(tmpdir(),'motion omni mock '));
 t.after(()=>{
  if(prev===undefined)delete process.env.MOTION_GEMINI_KEY;
  else process.env.MOTION_GEMINI_KEY=prev;
  rmSync(base,{recursive:true,force:true});
 });
 return workspace(base);
}
function video(data){
 return Response.json({status:'completed',model:'gemini-omni-1.2-flash',steps:[
  {type:'user_input',content:[{type:'video',mime_type:'video/mp4',data:'REJECT-INPUT'}]},
  {type:'model_output',content:[{type:'video',mime_type:'video/mp4',data}]}]});
}
test('Omni refuses invalid inputs and missing keys without a network request',async t=>{
 const ws=lab(t);let calls=0;
 const noFetch=async()=>{calls++;throw Error('No network')};
 for(const edit of [{consent:'YES'},{consent:undefined},{duration:2},{duration:16},{duration:3.5},
   {aspect:'1:1'},{prompt:' '},{prompt:'a'.repeat(5001)},{references:Array(7).fill(png)},
   {references:['https://example.invalid/x.png']},{references:[png+'AAAA']},{references:[png.slice(0,-4)]},
   {references:['data:image/png;base64,'+'A'.repeat(2_800_000)]},{key:fake},{url:fake}]){
  await assert.rejects(generateOmni(ws,{...request,...edit},undefined,noFetch));
 }
 delete process.env.MOTION_GEMINI_KEY;
 await assert.rejects(generateOmni(ws,request,undefined,noFetch),/MOTION_GEMINI_KEY/);
 assert.equal(calls,0);
 assert.deepEqual(readdirSync(ws.exports),[]);
});
test('Omni uses a single request and suppresses private details and malformed results',async t=>{
 const ws=lab(t);
 for(const result of [
  ()=>{throw Error(fake+prompt)},
  ()=>new Response(fake+prompt,{status:403}),
  ()=>new Response(fake+prompt,{status:302,headers:{location:'https://example.invalid'}}),
  ()=>new Response('{}',{headers:{'content-length':String(50*1024*1024)}}),
  ()=>Response.json({status:'in_progress',id:fake}),
  ()=>Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'video',mime_type:'video/mp4',uri:fake}]}]}),
  ()=>video('ZGF0YQ=='),
  ()=>video(Buffer.from('0000ftypbroken').toString('base64'))
 ]){
  let calls=0;
  await assert.rejects(generateOmni(ws,request,undefined,async()=>{calls++;return result()}),e=>{
   for(const s of [fake,prompt,png,ws.state,ws.exports])assert.ok(!e.message.includes(s));
   return true;
  });
  assert.equal(calls,1);
  assert.deepEqual(readdirSync(ws.exports),[]);
  assert.deepEqual(readdirSync(ws.state),[]);
 }
});
test('Omni mocked result decodes at 720p and persists no raw prompt, images, key or provider payload',async t=>{
 const ws=lab(t),{ffmpeg}=tools();
 const local=join(ws.state,'mock.mp4');
 await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','color=c=blue:s=1280x720:r=24:d=3',
  '-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',local]);
 const data=readFileSync(local).toString('base64');
 let sent=0;
 const result=await generateOmni(ws,request,undefined,async(url,options)=>{
  sent++;
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(options.headers['x-goog-api-key'],fake);
  assert.equal(options.redirect,'error');
  assert.equal(options.signal.aborted,false);
  assert.equal(options.method,'POST');
  assert.deepEqual(JSON.parse(options.body),{
   model:'gemini-omni-1.2-flash',store:false,
   input:[{type:'image',mime_type:'image/png',data:png.split(',')[1]},{type:'text',text:prompt}],
   response_format:{type:'video',duration:'3s',aspect_ratio:'16:9',resolution:'720p'}
  });
  return video(data);
 });
 assert.equal(sent,1);
 assert.equal(result.url,'/exports/'+result.id+'/movie.mp4');
 assert.equal(result.qa.width,1280);
 assert.equal(result.qa.frames,72);
 const file=join(ws.exports,result.id);
 assert.equal(readFileSync(join(file,'movie.mp4')).toString('base64'),data);
 const report=readFileSync(join(file,'report.json'),'utf8');
 for(const s of [fake,prompt,png.split(',')[1],ws.state,ws.exports])assert.ok(!report.includes(s));
 assert.equal(JSON.parse(report).referenceHashes.length,1);
 assert.equal(JSON.parse(report).synthetic,true);
 assert.equal(JSON.parse(report).passed,true);
 await assert.rejects(generateOmni(ws,{...request,aspect:'9:16'},undefined,async()=>video(data)),/verification/);
 assert.deepEqual(readdirSync(ws.exports),[result.id]);
});
