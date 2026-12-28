import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,realpathSync,rmSync,symlinkSync,truncateSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {root,run,tools} from '../src/runtime.js';
import {workspace,saveJson} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {acquire} from '../src/render.js';
import {maxFinishBytes} from '../src/finish-audio.js';

const id='20260101T120000000Z-finish-test';
const cues=[{startMs:250,endMs:1550,text:'Gün ışığı.'}];
const click={kind:'effect',sound:'click',gain:.5,startMs:100};

test('isolated CLI import, reviewed MCP finish and CLI finish use the same local library and lock',async t=>{
 const base=realpathSync(mkdtempSync(join(tmpdir(),'Film son işlem ')));
 t.after(()=>rmSync(base,{recursive:true,force:true,maxRetries:3}));
 for(const item of ['package.json','src','templates','examples','scripts','engines','portable','studio'])
  cpSync(join(root,item),join(base,item),{recursive:true,filter:path=>!path.endsWith('node_modules')});
 symlinkSync(join(root,'node_modules'),join(base,'node_modules'),process.platform==='win32'?'junction':'dir');
 const ws=workspace(base),folder=join(ws.exports,id),movie=join(folder,'movie.mp4');
 const {ffmpeg,ffprobe}=tools();
 const env={HYPERFRAMES_FFMPEG_PATH:ffmpeg,HYPERFRAMES_FFPROBE_PATH:ffprobe};
 const cli=async(...args)=>JSON.parse((await run(process.execPath,[join(base,'src','cli.js'),...args],{cwd:base,env})).stdout);
 mkdirSync(folder);
 await run(ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=2',
  '-c:v','libx264','-pix_fmt','yuv420p','-threads','1',movie]);
 const hash=await checksum(movie);
 saveJson(join(folder,'report.json'),{id,passed:true,qa:{hash}});
 const wav=join(base,'deneme kaydı.wav');
 writeFileSync(wav,'');
 truncateSync(wav,maxFinishBytes+1);
 await assert.rejects(cli('finish-audio',wav),/regular WAV file up to 12 MiB/);
 await assert.rejects(cli('finish-audio',base),/regular WAV file/);
 assert.ok(!existsSync(join(ws.state,'finish-audio')));
 await run(ffmpeg,['-nostdin','-v','error','-y','-f','lavfi','-i','sine=frequency=350:sample_rate=44100:duration=0.5',wav]);
 const imported=await cli('finish-audio',wav);
 const {audioHash}=imported;
 assert.deepEqual(Object.keys(imported),['audioHash']);
 assert.equal(await checksum(join(ws.state,'finish-audio',audioHash+'.wav')),audioHash);
 const voice={kind:'voice',sound:'upload',audioHash,startMs:250,gain:.8};
 const input={id,bedGain:.3,tracks:[voice,click],cues};
 const client=new Client({name:'finish-test',version:'1.0.0'});
 const call=(args=input)=>client.callTool({name:'finish_movie',arguments:args});
 const preview=async(data=input)=>{
  const response=await call(data);
  assert.ok(!response.isError,response.content[0].text);
  const {toolPlan,rendered}=JSON.parse(response.content[0].text);
  assert.equal(rendered,false);
  assert.equal(toolPlan.status,'approval_required');
  assert.ok(toolPlan.reviewId);
  return toolPlan;
 };
 const lock=join(ws.state,'render.lock');
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(base,'src','mcp.js')],cwd:base,env}));
  for(const invalid of [{id},{...input,path:movie},{id,tracks:[{...voice,audioHash:wav}]},
   {id,tracks:[{...voice,path:wav}]},{id,cues:[{...cues[0],text:'Net zero carbon.'}]}])
   assert.ok((await call(invalid)).isError);
  const plan=await preview();
  assert.ok(plan.recordings.requiresRightsCheck&&plan.recordings.requiresListeningApproval);
  assert.deepEqual(plan.tools.map(x=>x.id),['captions','ffmpeg','ffprobe']);
  assert.deepEqual((await preview({id,tracks:[click]})).tools.map(x=>x.id),['ffmpeg','ffprobe']);
  for(const changed of [{tracks:[{...voice,audioHash:'a'.repeat(64)},click]},
   {cues:[{...cues[0],text:'Akşam.'}]},{tracks:[voice,{...click,startMs:110}]}]){
   const approvedReview=(await preview()).reviewId;
   assert.ok((await call({...input,...changed,approvedReview})).isError);
   assert.ok((await call({...input,approvedReview})).isError);
  }
  const release=acquire(ws);
  try{
   const busy=await call({...input,approvedReview:plan.reviewId});
   assert.ok(busy.isError);
   assert.match(busy.content[0].text,/already running/);
   assert.ok(existsSync(lock));
  }finally{release()}
  assert.ok((await call({...input,approvedReview:plan.reviewId})).isError);
  const missing={id,tracks:[{...voice,audioHash:'0'.repeat(64)}]};
  assert.ok((await call({...missing,approvedReview:(await preview(missing)).reviewId})).isError);
  assert.ok(!existsSync(lock));
  assert.deepEqual(readdirSync(ws.exports),[id]);
  const approvedReview=(await preview()).reviewId;
  const response=await call({...input,approvedReview});
  assert.ok(!response.isError,response.content[0].text);
  const output=JSON.parse(response.content[0].text);
  assert.notEqual(output.id,id);
  assert.equal(await checksum(output.file),output.qa.hash);
  assert.deepEqual([output.qa.frames,output.qa.audio,output.qa.captions],[48,'aac',1]);
  assert.match(readFileSync(output.srt,'utf8'),/00:00:00,250 --> 00:00:01,550/);
  assert.match(readFileSync(output.vtt,'utf8'),/Gün ışığı/);
  assert.ok((await call({...input,approvedReview})).isError);
  assert.ok(!existsSync(lock));
 }finally{await client.close()}
 const file=join(base,'finish.json');
 saveJson(file,{id,cues});
 const review=await cli('finish-movie',file);
 assert.equal(review.rendered,false);
 const args=['finish-movie',file,'--approve-tools',review.toolPlan.reviewId];
 const output=await cli(...args);
 assert.equal(await checksum(output.file),output.qa.hash);
 assert.deepEqual([output.qa.frames,output.qa.audio,output.qa.captions],[48,null,1]);
 assert.ok(existsSync(output.srt)&&existsSync(output.vtt));
 await assert.rejects(cli(...args),/Review/);
 assert.equal(await checksum(movie),hash);
 assert.equal(readdirSync(ws.exports).length,3);
 assert.ok(!existsSync(lock));
});
