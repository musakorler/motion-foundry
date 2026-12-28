import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {videoTools} from '../src/video-tools.js';
import {root,run} from '../src/runtime.js';
const cuts=[{start:6.25,end:8},{start:1,end:2.25}];
const prepare=(tool,options={})=>videoTools({language:'en',tool,cuts,aspect:'9:16',...options}).handoff;

test('catalog and previews only share allowlisted values',()=>{
 const {tools}=videoTools();
 assert.equal(new Set(tools.map(c=>c.id)).size,10);
 for(const record of tools){
  const tool=record.id;
  assert.equal(record.url,'https://github.com/'+record.repo);
  if(record.mode==='handoff')assert.equal(record.available,null);
  const data=videoTools({tool,cuts});
  assert.deepEqual([data.duration,data.invoked,data.sent,data.example,data.runtimeVerified],[3,false,false,false,false]);
  assert.ok(data.handoff.content.length>40);
  assert.ok(!JSON.stringify(data).includes(root));
  assert.match(data.handoff.filename,/^[a-z-]+\.(?:md|html|json|txt)$/);
 }
 assert.equal(videoTools({tool:'video-use'}).example,true);
 assert.equal(videoTools().handoff,undefined);
});
test('handoffs reject local paths, instructions, provider keys, malformed and oversized timings',()=>{
 for(const change of [{source:root},{tool:'exec'},{prompt:'text'},{language:'html'},{key:'abc'},{fps:29},{aspect:'source'},
  ...[[],Array(41).fill(cuts[0]),[{start:1,end:.5}],[{start:-1,end:2}],[{start:1,end:1.01}],
   [{start:0,end:601}],[{start:86399,end:86401}],[{start:NaN,end:5}],[{start:'1',end:2}],
   [{start:1,end:2,title:'<script>'}]].map(cuts=>({cuts}))]){
  assert.throws(()=>prepare('video-use',change));
 }
 assert.throws(()=>prepare('autoclip',{cuts:Array(21).fill(cuts[0])}),/20 clips/);
 assert.throws(()=>prepare('autoclip',{cuts:[{start:0,end:.1}]}),/0.5/);
});
test('EDL, AutoClip, OpenMontage, timeline and inspection commands preserve source and output clocks',()=>{
 const edl=JSON.parse(prepare('video-use').content);
 assert.deepEqual(edl,{version:1,sources:{A:'source.mp4'},ranges:cuts.map(c=>({...c,source:'A'})),total_duration_s:3});
 const plan=JSON.parse(prepare('autoclip').content);
 assert.deepEqual(plan.clips.map(({start,end})=>({start,end})),cuts);
 assert.equal(plan.subtitles,false);
 const montage=JSON.parse(prepare('openmontage').content);
 assert.deepEqual(montage.timing.frameRanges,[[0,42],[42,72]]);
 assert.deepEqual(montage.timing.sourceSeconds,[[6.25,8],[1,2.25]]);
 for(const tool of ['hyperframes','openmotion']){
  const html=prepare(tool).content;
  assert.match(html,/data-width="1080" data-height="1920" data-duration="3"/);
  assert.equal(html.match(/data-start="1.75" data-duration="1.25" data-media-start="1"/g).length,2);
  assert.doesNotMatch(html,/script|https?:|file:|\.\.\//);
 }
 assert.match(prepare('ffmpeg-skill').content,/source\.mp4@6.25-8 source\.mp4@1-2.25/);
 assert.match(prepare('rea-video').content,/--start 6.25 --end 8/);
 for(const tool of ['video-shotcraft','lemo-opuscar','brag']){
  assert.match(prepare(tool).content,/6.25–8 s → 0–1.75 s/);
 }
});
test('CLI and MCP expose the same read-only video tools',async()=>{
 const cli=await run(process.execPath,[join(root,'src/cli.js'),'video-tools']);
 assert.deepEqual(JSON.parse(cli.stdout),videoTools());
 const c=new Client({name:'handoff-test',version:'1.0.0'});
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:[join(root,'src/mcp.js')]}));
  const item=(await c.listTools()).tools.find(t=>t.name==='video_tools');
  assert.equal(item.annotations.readOnlyHint,true);
  assert.equal(item.annotations.openWorldHint,false);
  const args={tool:'video-use',cuts};
  const answer=await c.callTool({name:item.name,arguments:args});
  assert.deepEqual(JSON.parse(answer.content[0].text).handoff,videoTools(args).handoff);
  assert.ok((await c.callTool({name:item.name,arguments:{...args,path:root}})).isError);
 }finally{await c.close()}
});
