// Integration for an MCP host that already owns live, user-enabled clients.
// No network endpoints, launch commands or credentials are accepted here.
import {createHash} from 'node:crypto';
import {catalogEntry,connectorPlan} from './connectors.js';
import {reviewClaims} from './claim-review.js';

const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const own=/^motion[-_]foundry$/i;
export async function discover(clients){
 const hostTools=[],unavailable=[],contracts=new Map();
 for(const [server,client] of clients){
  if(own.test(server))continue;
  const entries=[],cursors=new Set(),names=new Set();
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
     contracts.set(server+'\0'+tool.name,sha([tool.inputSchema,tool.annotations]));
    }
    cursor=page.nextCursor;
   }while(cursor);
   hostTools.push(...entries);
  }catch{unavailable.push(server)}
 }
 return {hostTools,unavailable,contracts};
}

// Host-side review and one-shot execution. Keep live clients, arguments and
// identity checks in this process. Do not expose this function as an MCP tool.
export function hostBridge(clients,review){
 const pending=new Map();
 async function plan(brief){
  if(connectorPlan(brief).localOnly)return {plan:await review.brief(brief),unavailable:[]};
  const {hostTools,unavailable}=await discover(clients);
  return {plan:await review.brief(brief,undefined,hostTools),unavailable};
 }
 async function action(input,grant={}){
  const {prompt,language,server,tool,recipient,payloadSummary,cost}=input;
  if(connectorPlan({prompt,language}).localOnly)return {status:'blocked',invoked:false};
  const args=JSON.parse(JSON.stringify(input.arguments));
  if(!args||typeof args!=='object'||Array.isArray(args))throw Error('Expected JSON tool arguments.');
  const client=clients.get(server);
  const previous=pending.get(grant.approvedReview);
  pending.delete(grant.approvedReview);
  if(!client||own.test(server)||grant.approvedReview&&previous?.client!==client)throw Error('Review the current client again.');
  const {hostTools,contracts}=await discover(clients);
  const contract=contracts.get(server+'\0'+tool);
  if(previous&&previous.contract!==contract)throw Error('The tool definition changed. Review it again.');
  const request={server,tool,recipient,payloadSummary,cost,argumentsSha256:sha(args)};
  const claims=reviewClaims(args,language);
  if(claims.blockers.length)return {status:'blocked',claims,invoked:false};
  const decision=review.connector({prompt,language,hostTools,request},grant);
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
