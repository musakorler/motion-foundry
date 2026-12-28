import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendFileSync,cpSync,mkdirSync,mkdtempSync,readdirSync,realpathSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {root,run,tools} from '../src/runtime.js';
import {workspace,saveJson,read} from '../src/projects.js';
import {editExport} from '../src/edit-export.js';
import {checksum} from '../src/quality.js';

const id='20260101T120000000Z-film-test';
const settings={start:0,end:1,speed:1,aspect:'1:1',fit:'cover',focusX:.75,size:'source',look:'natural',
 fade:false,volume:1,normalize:false,title:'',format:'mp4'};

async function fixture(t){
 const dir=realpathSync(mkdtempSync(join(tmpdir(),'Klip düzenleme ')));
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
 const ws=workspace(dir),folder=join(ws.exports,id),movie=join(folder,'movie.mp4'),report=join(folder,'report.json');
 mkdirSync(folder);
 await run(tools().ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=2',
  '-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=2','-c:v','libx264','-threads','1','-c:a','aac',movie]);
 const hash=await checksum(movie);
 saveJson(report,{id,passed:true,synthetic:true,world:'a'.repeat(64),qa:{hash,upscaled:true}});
 return {ws,movie,report,hash};
}

test('Editing an export preserves the source and its provenance, rejects tampering and releases the lock',async t=>{
 const {ws,movie,report,hash}=await fixture(t);
 const output=await editExport(ws,{id,settings});
 assert.notEqual(output.id,id);
 assert.equal(output.file,join(ws.exports,output.id,'movie.mp4'));
 assert.equal(output.report,join(ws.exports,output.id,'report.json'));
 const result=read(output.report);
 assert.equal(result.source,id);
 assert.equal(result.sourceHash,hash);
 assert.equal(result.synthetic,true);
 assert.equal(result.world,'a'.repeat(64));
 assert.equal(result.qa.upscaled,true);
 assert.equal(result.passed,true);
 assert.deepEqual(result.settings,settings);
 assert.deepEqual([output.qa.frames,output.qa.width,output.qa.height,output.qa.audio],[24,180,180,true]);
 assert.equal(await checksum(output.file),result.qa.hash);
 assert.equal(await checksum(movie),hash);
 const before=readdirSync(ws.exports),original=read(report);
 await assert.rejects(editExport(ws,{id:'../'+id,settings}));
 await assert.rejects(editExport(ws,{id,settings,path:movie}));
 saveJson(report,{...original,id:output.id});
 await assert.rejects(editExport(ws,{id,settings}));
 saveJson(report,original);
 appendFileSync(movie,'changed');
 await assert.rejects(editExport(ws,{id,settings}));
 assert.deepEqual(readdirSync(ws.exports),before);
 assert.deepEqual(readdirSync(ws.state),[]);
});

test('Isolated stdio edit_export binds approval to the exact cut order and delivery ratios',async t=>{
 const {ws,hash}=await fixture(t);
 // Keep the service and its export library separate from any active Studio.
 for(const item of ['package.json','src','templates','examples','scripts','engines','portable','studio'])
  cpSync(join(root,item),join(ws.base,item),{recursive:true,filter:path=>!path.endsWith('node_modules')});
 symlinkSync(join(root,'node_modules'),join(ws.base,'node_modules'),process.platform==='win32'?'junction':'dir');
 const {ffmpeg,ffprobe}=tools();
 const client=new Client({name:'edit-export-test',version:'1.0.0'});
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(ws.base,'src','mcp.js')],cwd:ws.base,
   env:{HYPERFRAMES_FFMPEG_PATH:ffmpeg,HYPERFRAMES_FFPROBE_PATH:ffprobe}}));
  const {start,end,...common}=settings;
  const edits={...common,cuts:[{start:1.25,end:1.75},{start:0,end:.25}],aspects:['1:1','16:9']};
  const call=(args={})=>client.callTool({name:'edit_export',arguments:{id,settings:edits,...args}});
  const review=async()=>{
   const response=await call();
   assert.ok(!response.isError,response.content[0].text);
   const proposal=JSON.parse(response.content[0].text);
   assert.equal(proposal.rendered,false);
   assert.equal(proposal.status,'approval_required');
   assert.deepEqual(proposal.toolPlan.tools.map(t=>t.id),['ffmpeg','ffprobe']);
   return proposal.toolPlan.reviewId;
  };
  for(const change of [{cuts:edits.cuts.slice().reverse()},{aspects:['1:1','9:16']}]){
   const approvedReview=await review();
   assert.ok((await call({approvedReview,settings:{...edits,...change}})).isError);
   assert.ok((await call({approvedReview})).isError);
  }
  assert.deepEqual(readdirSync(ws.exports),[id]);
  const approvedReview=await review();
  const response=await call({approvedReview});
  assert.ok(!response.isError,response.content[0].text);
  const {outputs}=JSON.parse(response.content[0].text);
  assert.deepEqual(outputs.map(o=>[o.aspect,o.qa.frames]),[['1:1',18],['16:9',18]]);
  for(const output of outputs){
   const report=read(output.report);
   assert.equal(report.sourceHash,hash);
   assert.equal(report.synthetic,true);
   assert.equal(report.settings.aspect,output.aspect);
   assert.deepEqual(report.timeline.map(c=>[c.start,c.firstFrame]),[[1.25,0],[0,12]]);
   assert.equal(await checksum(output.file),output.qa.hash);
  }
  assert.ok((await call({approvedReview})).isError);
  assert.equal(readdirSync(ws.exports).length,3);
  assert.deepEqual(readdirSync(ws.state),[]);
 }finally{await client.close()}
});
