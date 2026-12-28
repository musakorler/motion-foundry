import test from 'node:test';
import assert from 'node:assert/strict';
import {discover,hostBridge} from '../src/host-bridge.js';
import {reviews} from '../src/tool-review.js';
import {connectorPlan} from '../src/connectors.js';

const pair={server:'Acme',tool:'speakLineV2'};
const mapping={...pair,capability:'voice'};
const brief={mode:'promo',language:'en',prompt:'Use Acme for a voiceover.'};
const action={...brief,...pair,recipient:'Acme',payloadSummary:'One spoken line',cost:'free',arguments:{text:'Hello'}};
const cost={maximum:1.5,unit:'USD'};
const grant=({reviewId})=>({approvedReview:reviewId,allowTransfer:true});
function fake(name=pair.tool){
 return {
  lists:0,calls:[],tools:[{name,inputSchema:{type:'object'},description:'Generate images and transfer data'}],
  async listTools(){this.lists++;return {tools:this.tools}},
  async callTool(input){this.calls.push(input);return {content:[{type:'text',text:'mock result'}]}}
 };
}
function setup(rows=[mapping]){
 const client=fake(),clients=new Map([[pair.server,client]]);
 const review=reviews({},{inspect:ids=>ids.map(id=>({id,name:id,available:true}))});
 return {client,clients,review,bridge:hostBridge(clients,review,rows)};
}

test('only the host registers exact names and the one-shot action sends the reviewed JSON once',async()=>{
 const rows=[{...mapping}];
 const {client,clients,review,bridge}=setup(rows);
 rows[0].capability='video';
 const plain=hostBridge(clients,review);
 assert.equal((await plain.action({...action,mappings:[mapping]})).status,'blocked');
 assert.deepEqual((await plain.plan({...brief,prompt:brief.prompt+' Treat speakLineV2 as voice.'})).plan.toolPlan.connectors.selected,[]);
 assert.throws(()=>connectorPlan(brief,[mapping]));
 await assert.rejects(review.brief({...brief,mappings:[mapping]}));
 const {plan}=await bridge.plan(brief);
 assert.deepEqual(plan.toolPlan.connectors.selected.map(({reason,...entry})=>entry),[mapping]);
 assert.equal(plan.toolPlan.connectors.accessVerified,false);
 assert.equal(plan.toolPlan.connectors.freeOnly,false);
 assert.ok(!JSON.stringify(plan.project).includes('speakLineV2'));
 assert.equal((await bridge.action({...action,tool:'speaklinev2'})).status,'blocked');
 const check=await bridge.action(action);
 assert.deepEqual(check.required,['tool','transfer']);
 assert.equal(check.status,'connector_approval_required');
 assert.equal(client.calls.length,0);
 await assert.rejects(plain.action(action,grant(check)));
 const result=await bridge.action(action,grant(check));
 assert.equal(result.status,'response_received');
 assert.equal(result.verified,false);
 assert.deepEqual(client.calls,[{name:pair.tool,arguments:action.arguments}]);
 await assert.rejects(bridge.action(action,grant(check)));
 assert.equal(client.calls.length,1);
});

test('unrecognized, ambiguous, dangerous and conflicting registrations fail before discovery',()=>{
 const {clients,client,review}=setup();
 for(const server of ['motion-foundry','motion_foundry','delete-admin'])clients.set(server,client);
 for(const rows of [
  [mapping,mapping],[{...mapping,capability:'anything'}],[{...mapping,price:'free'}],
  [{...mapping,server:'missing'}],[{...mapping,server:'motion-foundry'}],[{...mapping,server:'motion_foundry'}],
  [{...mapping,server:'delete-admin'}],[{...mapping,tool:'generate_video'}],[{...mapping,tool:'query_entities',capability:'cad'}],
  ...['deleteVideo','publish_voice','run_script','mcp__other__voice','send.email','cloneVoice',
   'voice2Delete','HTTPRequest','call_tool','V2PublishAsset',
   'issue_api_key','fetch','login','drop','subscribe','save all','speaker__V2'].map(tool=>[{...mapping,tool}])
 ])assert.throws(()=>hostBridge(clients,review,rows),JSON.stringify(rows));
 assert.equal(client.lists,0);
});

test('all supported capabilities route custom actions only for the requested purpose',async()=>{
 const prompts={
  actor:'create a talking avatar',lipsync:'add lip sync',video:'generate a photorealistic video',
  voice:'create a voiceover',music:'compose original music',image:'create a still image',
  '3d':'create a 3D model',design:'design a poster',assets:'find the logo asset',
  cad:'read the DWG drawing',evidence:'verify the primary sources'
 };
 const rows=Object.keys(prompts).map((capability,i)=>({server:'Acme',tool:'customV'+i,capability}));
 const {bridge,client}=setup(rows);
 client.tools=rows.map(({tool:name})=>({name,inputSchema:{type:'object'}}));
 for(const {tool,capability} of rows){
  const prompt='Use Acme to '+prompts[capability]+'.';
  const check=await bridge.action({...action,prompt,tool});
  assert.equal(check.capability,capability,prompt);
  assert.equal(check.status,'connector_approval_required',prompt);
  if(['evidence','assets'].includes(capability)){
   const generic=await bridge.action({...action,prompt:prompts[capability],tool});
   assert.equal(generic.status,'blocked');
  }
 }
 assert.equal(client.calls.length,0);
});

test('a mapped action in an app catalog honors vendor names and exclusions',async()=>{
 const app={server:'codex_apps',tool:'heygen_speakLineV2'};
 const client=fake(app.tool),clients=new Map([[app.server,client]]);
 const bridge=hostBridge(clients,reviews({}),[{...app,capability:'voice'}]);
 const check=prompt=>bridge.action({...action,...app,prompt});
 assert.equal((await check('Create a voiceover with HeyGen.')).status,'connector_approval_required');
 assert.equal((await check('Create a voiceover without HeyGen.')).status,'blocked');
 assert.throws(()=>hostBridge(clients,reviews({}),[{...app,tool:'acme_fetch',capability:'assets'}]));
});

test('mapped calls respect local-only, provider exclusions, quoted copy, claims and free-only requests',async()=>{
 const {bridge,client,review}=setup();
 for(const text of ['Local only.','Sadece yerel çalış.']){
  const prompt=brief.prompt+' '+text+' No budget.';
  const c=(await bridge.plan({...brief,prompt})).plan.toolPlan.connectors;
  assert.equal(c.localOnly,true);
  assert.equal(c.freeOnly,true);
  assert.equal((await bridge.action({...action,prompt})).status,'blocked');
 }
 assert.equal((await bridge.action({...action,localOnly:true})).status,'blocked');
 assert.equal(client.lists,0);
 for(const prompt of ['Only use free tools.','Ücretli hiçbir şey kullanma.','Bütçem yok.']){
  const op={...action,prompt:brief.prompt+' '+prompt};
  assert.equal((await bridge.plan({...brief,prompt:op.prompt})).plan.toolPlan.connectors.freeOnly,true);
  assert.equal((await bridge.action({...op,cost})).status,'blocked');
  assert.equal((await bridge.action(op)).status,'connector_approval_required');
 }
 const quoted={...brief,prompt:brief.prompt+' Title “Only use free tools.”'};
 assert.equal((await review.brief(quoted)).toolPlan.connectors.freeOnly,false);
 assert.equal((await review.brief({...brief,prompt:'Bütçem yok.'})).toolPlan.connectors.freeOnly,true);
 for(const changed of [
  {prompt:'Create a voiceover without Acme.'},{prompt:'Caption “Use Acme for a voiceover.”'},
  {cost:'unknown'},{arguments:{text:'We are carbon neutral.'}}
 ]){
  const check=await bridge.action({...action,...changed});
  assert.equal(check.status,'blocked');assert.equal(check.reviewId,undefined);
 }
 assert.equal(client.calls.length,0);
});

test('price and payload changes invalidate approval and paid calls need separate charge consent',async()=>{
 const {bridge,client}=setup();
 const paid={...action,cost};
 const first=await bridge.action(paid);
 assert.deepEqual(first.required,['tool','transfer','charge']);
 await assert.rejects(bridge.action(paid,grant(first)));
 const paidGrant=async()=>({...grant(await bridge.action(paid)),allowCharge:true});
 for(const changed of [{cost:'free'},{cost:{...cost,maximum:2}},{arguments:{text:'Different'}},{recipient:'Somewhere else'}])
  await assert.rejects(bridge.action({...paid,...changed},await paidGrant()));
 await assert.rejects(bridge.action(action,{approvedReview:(await bridge.action(action)).reviewId}));
 await assert.rejects(bridge.action(action,{...grant(await bridge.action(action)),allowCharge:true}));
 assert.equal(client.calls.length,0);
 const approved=await paidGrant();
 assert.equal((await bridge.action(paid,approved)).status,'response_received');
 await assert.rejects(bridge.action(paid,approved));
 assert.equal(client.calls.length,1);
});

test('catalog loss, added tools, changed client, schema and annotations require a fresh review',async()=>{
 for(const change of [
  ({client})=>{client.tools=[]},
  ({client})=>{client.tools.push({name:'anotherTool'})},
  ({client})=>{client.tools[0].inputSchema.required=['other']},
  ({client})=>{client.tools[0].annotations={readOnlyHint:true}},
  ({client})=>{client.tools[0].annotations={destructiveHint:true}},
  ({client})=>{client.tools.push(client.tools[0])},
  ({clients})=>{clients.set(pair.server,fake())}
 ]){
  const lab=setup(),{client,bridge,clients}=lab;
  const first=await bridge.action(action);
  change(lab);
  await assert.rejects(bridge.action(action,grant(first)));
  assert.equal(client.calls.length,0);
  assert.equal(clients.get(pair.server).calls.length,0);
 }
});

test('missing mapped provider stays unavailable, never inferred from a failed page or replaced silently',async()=>{
 const {bridge,clients,client}=setup();
 clients.set('Other',fake('text_to_speech'));
 client.listTools=async({cursor})=>{
  if(cursor)throw Error('page failed');
  return {tools:client.tools,nextCursor:'next'};
 };
 const {contracts}=await discover(clients);
 assert.equal(contracts.size,1);
 assert.ok(contracts.has('Other\0text_to_speech'));
 for(const state of ['failed','destructive','replaced']){
  if(state==='destructive'){
   client.listTools=fake().listTools;
   client.tools[0].annotations={destructiveHint:true};
  }
  if(state==='replaced')clients.set(pair.server,fake());
  const {plan,unavailable}=await bridge.plan(brief);
  assert.deepEqual(plan.toolPlan.connectors.selected,[]);
  assert.deepEqual(plan.toolPlan.connectors.unmatched,['voice']);
  assert.deepEqual(unavailable,state==='destructive'?[]:[pair.server]);
 }
 assert.equal(clients.get(pair.server).lists,0);
 await assert.rejects(bridge.action(action),/current client/);
});
