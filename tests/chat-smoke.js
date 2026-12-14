// Exercise production through the public MCP and CLI entrypoints from outside
// the installed checkout. No interactive Studio window or provider is used.
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {root,tools,run} from '../src/runtime.js';
import {read} from '../src/projects.js';
import {checksum} from '../src/quality.js';

const base=realpathSync(mkdtempSync(join(tmpdir(),'Motion Foundry chat ')));
const checkout=join(base,'Local installation');
const c=new Client({name:'chat-smoke',version:'1.0.0'});
try{
 for(const item of ['package.json','src','templates','examples','scripts','engines','portable','studio']){
  cpSync(join(root,item),join(checkout,item),{recursive:true,filter:source=>!source.endsWith('node_modules')});
 }
 symlinkSync(join(root,'node_modules'),join(checkout,'node_modules'),process.platform==='win32'?'junction':'dir');
 const runtime=tools();
 assert.ok(runtime.engines.three,'Check Chrome, FFmpeg and FFprobe with npm run doctor');
 const env={CHROME_PATH:runtime.chrome,HYPERFRAMES_FFMPEG_PATH:runtime.ffmpeg,HYPERFRAMES_FFPROBE_PATH:runtime.ffprobe};
 await c.connect(new StdioClientTransport({command:process.execPath,args:[join(checkout,'src','mcp.js')],cwd:base,env}));
 async function verify(result){
  assert.equal(result.ok,true);
  const expected=resolve(checkout,'exports',result.id);
  assert.equal(result.file,join(expected,'movie.mp4'));
  assert.equal(result.report,join(expected,'report.json'));
  assert.equal(await checksum(result.file),result.qa.hash);
  const r=read(result.report);
  assert.ok(r.passed);
  assert.deepEqual(r.qa,result.qa);
  return result;
 }
 async function call(name,args){
  const first=await c.callTool({name,arguments:args});
  const proposal=JSON.parse(first.content[0].text);
  assert.equal(proposal.rendered,false);
  assert.equal(proposal.status,'approval_required');
  const response=await c.callTool({name,arguments:{...args,approvedReview:proposal.toolPlan.reviewId}},undefined,{timeout:600000});
  assert.ok(!response.isError,response.content[0].text);
  return verify(JSON.parse(response.content[0].text));
 }
 async function cli(name,input){
  const file=join(base,name+' input.json');
  writeFileSync(file,JSON.stringify(input));
  const command=[join(checkout,'src','cli.js'),name,file];
  const proposal=JSON.parse((await run(process.execPath,command,{cwd:base,env:{...process.env,...env}})).stdout);
  assert.equal(proposal.rendered,false);
  assert.equal(proposal.status,'approval_required');
  const {stdout}=await run(process.execPath,[...command,'--approve-tools',proposal.toolPlan.reviewId],
   {cwd:base,env:{...process.env,...env},timeout:600000});
  return verify(JSON.parse(stdout));
 }
 const uhd=process.env.MOTION_CHAT_UHD==='1';
 const a=await call('render_brief',{language:'tr',world:'kepler',resolution:uhd?'2160p':'720p',
  aspect:'16:9',fps:24,prompt:'Mira sağa ilerlesin. 3 saniye. Başlık “Yeni bir sinyal”.'});
 assert.equal(a.story.title,'Yeni bir sinyal');
 assert.equal(a.qa.frames,72);
 assert.deepEqual([a.qa.width,a.qa.height],uhd?[3840,2160]:[1280,720]);
 assert.equal(a.controls.direction,1);
 console.log('MCP · Kepler',a.qa.width,a.qa.height,a.qa.frames,'frames');
 const b=await cli('render-brief',{language:'en',world:'winter',prompt:'3-second winter documentary. Title “A quiet day”.'});
 assert.equal(b.qa.frames,90);
 assert.equal(b.story.title,'A quiet day');
 console.log('CLI · Yellowstone',b.qa.width,b.qa.height,b.qa.frames,'frames');
 const input={clips:[a,b].map(({id})=>({id,duration:3})),aspect:'16:9',resolution:'720p',fps:24};
 const edit=await call('assemble_clips',input);
 assert.equal(edit.qa.frames,144);
 assert.deepEqual(read(edit.report).assembly.clips.map(s=>s.hash),[a.qa.hash,b.qa.hash]);
 const next=await cli('assemble',{...input,clips:[...input.clips].reverse()});
 assert.deepEqual(read(next.report).assembly.clips.map(s=>s.hash),[b.qa.hash,a.qa.hash]);
 assert.notEqual(next.id,edit.id);
 const history=await c.callTool({name:'recent_exports',arguments:{}});
 const files=JSON.parse(history.content[0].text).map(r=>r.file);
 assert.deepEqual(files,[next.file,edit.file,b.file,a.file]);
 console.log('MCP and CLI · verified ordered cuts, absolute paths, QA and source hashes');
 const pavilion=await call('render_brief',{mode:'story',language:'tr',world:'pavilion',aspect:'16:9',
  resolution:'720p',fps:24,duration:3,prompt:'Başlık “Işık ve Form”.'});
 assert.equal(pavilion.story.title,'Işık ve Form');
 assert.equal(pavilion.qa.frames,72);
 const voices=await c.callTool({name:'list_ready_voices',arguments:{}});
 assert.ok(!voices.isError);
 const library=JSON.parse(voices.content[0].text);
 assert.ok(library.available);
 assert.equal(library.voices.length,4);
 console.log('MCP · Pavilion and offline voice library available from isolated installation');
 const story={mode:'story',language:'tr',world:'kepler',aspect:'16:9',resolution:'1080p',fps:60,
  prompt:'Mira sağa ilerlesin.',duration:3};
 const preview=await c.callTool({name:'plan_brief',arguments:story});
 assert.ok(!preview.isError,preview.content[0].text);
 const {episode}=JSON.parse(preview.content[0].text);
 const planned=[episode.width,episode.height,episode.fps,episode.duration*episode.fps];
 assert.deepEqual(planned,[1920,1080,60,180]);
 const movie=await cli('render-brief',story);
 const {stdout}=await run(runtime.ffprobe,['-v','error','-count_frames','-select_streams','v:0',
  '-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_read_frames','-of','json',movie.file]);
 const [stream]=JSON.parse(stdout).streams;
 assert.equal(stream.codec_name,'h264');
 const [frames,seconds]=stream.avg_frame_rate.split('/').map(Number);
 assert.deepEqual([stream.width,stream.height,frames/seconds,Number(stream.nb_read_frames)],planned);
 console.log('MCP plan and FFprobe agree on 1920 × 1080, 60 fps and 180 decoded frames');
}finally{
 try{await c.close()}finally{rmSync(base,{recursive:true,force:true,maxRetries:3})}
}
