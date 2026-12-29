// Integration for an MCP host that already owns live, user-enabled clients.
// No network endpoints, launch commands or credentials are accepted here.
import {createHash} from 'node:crypto';
import {catalogEntry,connectorPlan,hostMappings} from './connectors.js';
import {reviewClaims} from './claim-review.js';

const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const own=/^motion[-_]foundry$/i;
export async function discover(clients){
 const hostTools=[],unavailable=[],contracts=new Map();
 for(const [server,client] of clients){
  if(own.test(server))continue;
  const entries=[],definitions=new Map(),cursors=new Set(),names=new Set();
  try{
   let cursor;
   do{
    if(cursors.has(cursor)||cursors.size>=64)throw Error('Incomplete catalog');
    cursors.add(cursor);
    const page=await client.listTools(cursor?{cursor}:{}, {timeout:5000});
    for(const tool of page.tools){
     if(names.has(tool.name)||hostTools.length+entries.length>=4096)throw Error('Ambiguous catalog');
     names.add(tool.name);
     if(tool.annotations?.destructiveHint===true)continue;
     const pair=catalogEntry.parse({server,tool:tool.name});
     entries.push(pair);
     definitions.set(server+'\0'+tool.name,sha([tool.inputSchema,tool.annotations]));
    }
    cursor=page.nextCursor;
   }while(cursor);
   hostTools.push(...entries);
   for(const [key,value] of definitions)contracts.set(key,value);
  }catch{unavailable.push(server)}
 }
 return {hostTools,unavailable,contracts};
}

// Host-side review and one-shot execution. Keep live clients, arguments and
// identity checks in this process. Do not expose this function as an MCP tool.
export function hostBridge(clients,review,registrations=[]){
 const pending=new Map(),mappings=hostMappings.parse(registrations),bound=new Map();
 for(const {server} of mappings.values()){
  const client=clients.get(server);
  if(typeof client?.listTools!=='function'||typeof client?.callTool!=='function')
   throw Error('A mapping requires a connected host client.');
  bound.set(server,client);
 }
 async function catalog(){
  const active=new Map(clients),changed=[];
  for(const [server,client] of bound){
   if(active.get(server)!==client){active.delete(server);changed.push(server)}
  }
  const result=await discover(active);
  result.unavailable.push(...changed);
  return result;
 }
 async function plan(brief){
  if(connectorPlan(brief).localOnly)return {plan:await review.brief(brief),unavailable:[]};
  const {hostTools,unavailable}=await catalog();
  return {plan:await review.brief(brief,undefined,hostTools,mappings),unavailable};
 }
 async function action(input,permissions={}){
  const {prompt,language,server,tool,recipient,payloadSummary,cost}=input;
  const grant={...permissions};
  const previous=pending.get(grant.approvedReview);
  pending.delete(grant.approvedReview);
  if(connectorPlan(input).localOnly)return {status:'blocked',invoked:false};
  const args=JSON.parse(JSON.stringify(input.arguments));
  if(!args||typeof args!=='object'||Array.isArray(args))throw Error('Expected JSON tool arguments.');
  const client=clients.get(server);
  if(!client||own.test(server)||bound.has(server)&&bound.get(server)!==client||grant.approvedReview&&previous?.client!==client)
   throw Error('Review the current client again.');
  const {hostTools,contracts}=await catalog();
  const contract=contracts.get(server+'\0'+tool);
  if(previous&&previous.contract!==contract)throw Error('The tool definition changed. Review it again.');
  const request={server,tool,recipient,payloadSummary,cost,argumentsSha256:sha(args)};
  const claims=reviewClaims(args,language);
  if(claims.blockers.length)return {status:'blocked',claims,invoked:false};
  const decision=review.connector({prompt,language,hostTools,request,spendingLimit:input.spendingLimit},grant,mappings);
  if(decision.reviewId){
   if(pending.size>=128)pending.delete(pending.keys().next().value);
   pending.set(decision.reviewId,{client,contract});
  }
  if(decision.status!=='handoff_ready')return decision;
  if(client!==clients.get(server))throw Error('Client changed during review.');
  const result=await client.callTool({name:tool,arguments:args});
  return {invoked:true,status:result.isError?'tool_error':'response_received',result,verified:false};
 }
 return {plan,action};
}
