import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {root} from '../src/runtime.js';
import {join} from 'node:path';

test('stdio handshake, listing, reading and validation',async()=>{
 const c=new Client({name:'motion-test',version:'1.0.0'});
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:[join(root,'src/mcp.js')]}));
  const {tools}=await c.listTools();
  assert.equal(tools.length,49);
  assert.ok(tools.find(t=>t.name==='plan_brief').inputSchema.properties.hostTools);
  assert.ok(tools.find(t=>t.name==='review_connector').inputSchema.properties.allowTransfer);
  for(const name of ['transcribe_export','draft_narration','create_pavilion','render_realism','edit_export','finish_movie','export_captions','mix_narration','render_brief','assemble_clips','render_cinema','repair_shots','generate_local_clip']){
   const t=tools.find(tool=>tool.name===name);
   assert.equal(t.annotations.readOnlyHint,false);
   assert.equal(t.annotations.openWorldHint,false);
   assert.equal(t.inputSchema.additionalProperties,false);
  }
  const call=(name,args)=>c.callTool({name,arguments:args});
  const finish=tools.find(t=>t.name==='finish_movie').inputSchema.properties;
  assert.ok(finish.approvedReview);
  assert.equal(finish.tracks.maxItems,12);
  assert.equal(finish.cues.maxItems,600);
  assert.ok(!tools.some(t=>t.name==='finish_audio'));
  assert.ok((await call('finish_movie',{id:'../unsafe'})).isError);
  for(const name of ['render_ready_voice','list_ready_voices','voice_cast_status','render_voice_cast','render_dialogue','dialogue_voices'])
   assert.ok(!tools.some(item=>item.name===name));
  assert.ok((await call('measure_loudness',{id:'../video'})).isError);
  const hostTools=[{server:'narration',tool:'create_voiceover'}];
  const options=JSON.parse((await call('production_options',{})).content[0].text);
  assert.equal(options.externalRequests,false);
  assert.ok(options.hardware.threads>0);
  assert.equal(options.cloud.every(m=>m.requiresPaymentApproval&&!m.accessVerified),true);
  const idea={language:'en',prompt:'Create a voiceover for a 6-second title video.',hostTools};
  const livePlan=JSON.parse((await call('plan_brief',idea)).content[0].text);
  assert.equal(livePlan.toolPlan.connectors.selected[0].tool,'create_voiceover');
  assert.equal(livePlan.toolPlan.connectors.invoked,false);
  assert.ok(!JSON.stringify(livePlan.project??{}).includes('hostTools'));
  const request={...hostTools[0],recipient:'Narration studio',payloadSummary:'One approved line',
   argumentsSha256:'a'.repeat(64),cost:'free'};
  const proposed=JSON.parse((await call('review_connector',{...idea,request})).content[0].text);
  assert.equal(proposed.status,'connector_approval_required');
  const approved={...idea,request,approvedReview:proposed.reviewId,allowTransfer:true};
  const handoff=JSON.parse((await call('review_connector',approved)).content[0].text);
  assert.equal(handoff.status,'handoff_ready');
  assert.equal(handoff.invoked,false);
  assert.ok((await call('review_connector',approved)).isError);
  const scene=JSON.parse((await call('cinema_example',{})).content[0].text);
  const facts=JSON.parse((await call('validate_cinema',{scene})).content[0].text);
  assert.equal(facts.frames,144);
  assert.ok((await call('render_cinema',{scene:{...scene,url:'invalid'}})).isError);
  assert.ok((await call('read_cinema',{id:'../escape'})).isError);
  assert.ok((await call('verify_production',{id:'../escape'})).isError);
  const checked=JSON.parse((await call('cinema_check',{scene})).content[0].text);
  assert.equal(checked.frames,144);
  const checkedPlan=JSON.parse((await call('preflight_brief',{brief:{mode:'ai',world:'none',language:'tr',prompt:'Fotogerçekçi oyuncu. 4 saniye. 0–2s Gözleri açılır. 2–4s Gülümser.'},scene})).content[0].text);
  assert.equal(checkedPlan.status,'blocked');
  assert.equal(checkedPlan.shots.length,2);
  for(const [name,params] of [['inspect_rig',{archive:'../outside',path:'x.glb'}],['generate_local_clip',{prompt:'x',url:'https://example.invalid'}],['review_vision',{id:'../unsafe'}]]){
   assert.ok((await call(name,params)).isError);
  }
  const guide=JSON.parse((await call('cinema_guide',{language:'tr',id:'documentary'})).content[0].text);
  assert.equal(guide.cards[0].id,'documentary');
  const brief={mode:'film',language:'tr',world:'none',prompt:'Dikey 8 saniye'};
  assert.ok((await call('render_brief',brief)).isError);
  assert.ok((await call('render_brief',{...brief,mode:'story',world:'kepler',file:'other.mp4'})).isError);
  assert.ok((await call('assemble_clips',{clips:[{id:'../file',duration:5}],aspect:'16:9',fps:24,resolution:'720p'})).isError);
  assert.equal(JSON.parse((await call('plan_brief',brief)).content[0].text).settings.aspect,'9:16');
  const promo=JSON.parse((await call('plan_brief',{language:'tr',prompt:'Rüzgâr tanıtımı, 6 saniye'})).content[0].text);
  assert.equal(promo.mode,'promo');
  assert.ok(promo.modules.includes('wind')&&promo.humanReviewRequired&&!promo.rendered);
  if(promo.project)assert.ok(!(await call('validate_project',{project:promo.project})).isError);
  const pair=JSON.parse((await call('plan_brief',{mode:'promo',world:'none',language:'tr',prompt:'Cephede rüzgâr ve gün ışığı',promo:{depth:'three'}})).content[0].text);
  assert.ok(pair.modules.includes('three')&&pair.modules.includes('gsap'));
  if(pair.project){
   assert.deepEqual(pair.project.promo.scenes.map(s=>s.kind),['wind3d','daylight3d']);
   assert.ok(!(await call('validate_project',{project:pair.project})).isError);
  }
  assert.ok((await call('render_brief',{language:'en',prompt:'Map promo with voiceover'})).isError);
  const board=JSON.parse((await call('plan_brief',{...brief,mode:'ai'})).content[0].text);
  assert.equal(board.settings.scenes[0].duration,8);
  const split={language:'tr',world:'none',mode:'auto',prompt:'Süre: tam 5,000 saniye. 24 fps 1920 × 1080. 0–1,25 sn Makro. 1,25–2,75 sn Kadın “Bak!” diyor. 2,75–4 sn Kamera döner. 4–5 sn Yağmur.'};
  const film=JSON.parse((await call('plan_brief',split)).content[0].text);
  assert.equal(film.mode,'ai');
  assert.deepEqual(film.settings.scenes.map(s=>s.endFrameExclusive),[30,66,96,120]);
  const clipsSchema=tools.find(t=>t.name==='assemble_clips').inputSchema.properties.clips;
  assert.equal(clipsSchema.items.properties.duration.type,'number');
  assert.ok((await call('render_massing',{points:[[0,0],[1,1],[0,1],[1,0]],units:'m',floors:3,floorHeight:3.1})).isError);
  assert.ok((await call('read_world',{hash:'bad'})).isError);
  assert.ok((await call('render_story',{id:'missing',revision:'0'.repeat(64)})).isError);
  const library=JSON.parse((await call('list_shots',{})).content[0].text);
  assert.ok(library.presets.length>=3);
  assert.ok((await call('read_shot',{id:'../../package'})).isError);
  if(library.guides.length)assert.ok(!(await call('read_shot',{id:library.guides[0]})).isError);
  const {content}=await call('get_profile',{id:'orbit'});
  const project=JSON.parse(content[0].text);
  assert.equal(project.id,'orbit');
  const valid=await call('validate_project',{project});
  assert.ok(!valid.isError);
  assert.ok((await call('validate_project',{project:{...project,engine:'exec'}})).isError);
 }finally{await c.close()}
});
