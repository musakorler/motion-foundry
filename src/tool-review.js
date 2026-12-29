// A review ID binds a subsequent assistant/user confirmation to one exact
// operation. The assistant must still obtain a human reply. No approvals are
// read from media, project JSON, a planning prompt or a saved preference.
import {createHash,randomBytes} from 'node:crypto';
import {lstatSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {montageProposal} from './openmontage.js';
import {connectorPlan,connectorReview,grantFields} from './connectors.js';
import {reviewClaims} from './claim-review.js';
import {z} from 'zod';
import {checkedPlan} from './preflight.js';
import {briefSchema} from './director.js';
import {planData} from './cad.js';
import {validate} from './projects.js';
import {acquire} from './render.js';
import {readStory} from './stories.js';
import {loadSeries,plan} from './series.js';
import {actionTools,describe,recordingReview,selectTools} from './tool-plan.js';

const lifetime=30*60*1000;
const hash=data=>createHash('sha256').update(JSON.stringify(data,(_,v)=>
 v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)).digest('hex');
const fingerprint=(action,data,tools)=>hash([action,data,tools.map(t=>[t.id,t.name,t.note]).sort()]);
const expired=()=>Error('Araç planı değişti, kullanıldı veya süresi doldu. Review the tools again before confirming.');

// MCP and Studio reviews stay in their originating process. CLI calls span
// processes, so retain only short-lived digests, never a prompt, key or path.
export function reviews(ws,{persistent=false,inspect,now=Date.now}={}){
 const pending=new Map();
 const path=id=>join(ws.state,'tool-review-'+id+'.json');
 function issue(keys){
  const id=randomBytes(16).toString('hex'),expires=now()+lifetime;
  if(persistent){
   for(const file of readdirSync(ws.state).filter(f=>/^tool-review-[a-f0-9]{32}\.json$/.test(f))){
    const p=join(ws.state,file),stat=lstatSync(p,{throwIfNoEntry:false});
    if(stat?.isFile()&&stat.mtimeMs<now()-lifetime)try{unlinkSync(p)}catch{}
   }
   writeFileSync(path(id),JSON.stringify({keys,expires}),{mode:0o600,flag:'wx'});
  }else{
   for(const [key,value] of pending)if(value.expires<=now())pending.delete(key);
   if(pending.size>=128)pending.delete(pending.keys().next().value);
   pending.set(id,{keys,expires});
  }
  return id;
 }
 function consume(id,key){
  if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))throw expired();
  let record;
  if(persistent){
   try{
    const file=path(id),stat=lstatSync(file);
    if(!stat.isFile()||stat.size>512)throw expired();
    record=JSON.parse(readFileSync(file,'utf8'));
    unlinkSync(file); // Only the process that removes it can proceed.
   }catch{throw expired()}
  }else{
   record=pending.get(id);
   pending.delete(id);
  }
  if(!record||!(record.expires>now())||!record.keys.includes(key))throw expired();
 }
 function connector(input,grant={},mappings){
  return connectorReview(input,z.strictObject(grantFields).parse(grant),{issue,consume,hash},mappings);
 }
 function screen(proposal,copy,language){
  const claims=reviewClaims(copy,language);
  proposal.claims=claims;
  if(claims.blockers.length){
   proposal.blockers=[...new Set([...claims.blockers,...proposal.blockers])];
   proposal.status='needs_evidence';
   proposal.canProceed=false;
   proposal.question=claims.blockers[0];
   proposal.downloadQuestion=null;
  }
 }
 async function brief(input,approvedReview,catalog,mappings){
  const b=briefSchema.parse(input);
  const result=await checkedPlan(ws,b);
  const proposal=await selectTools(result,b,inspect);
  // Never merge session metadata into the editable project or local consent.
  proposal.connectors=connectorPlan(b,catalog,mappings);
  screen(proposal,[b,result.project,result.episode,result.settings],b.language);
  const optional=montageProposal(b,result,proposal);
  if(optional)proposal.openMontage=optional;
  const keys=[];
  if(proposal.canProceed&&['story','promo'].includes(result.mode)){
   keys.push(fingerprint('render_brief',b,proposal.tools));
   if(result.project)keys.push(fingerprint('render_project',{project:result.project},proposal.tools));
  }
  if(approvedReview){
   consume(approvedReview,keys[0]);
   if(!keys.length)throw expired();
  }else if(keys.length)proposal.reviewId=issue(keys);
  // Keep a proposed project inspectable for a missing dependency. An explicit
  // exclusion, however, must also stop Studio re-reviewing it as a new plan.
  if(result.mode==='promo'&&proposal.blockers.length&&result.status==='ready'){
   result.blockers=proposal.blockers;
   result.status='blocked';
   result.project=null;
  }
  if(proposal.claims.blockers.length){
   result.status='blocked';
   result.blockers=proposal.blockers;
  }
  return {...result,toolPlan:proposal,rendered:false};
 }
 async function check(action,input,approvedReview,language){
  if(action==='render_brief'){
   const plan=await brief(input,approvedReview);
   if(!['story','promo'].includes(plan.mode))throw Error('Review the proposed route in plan_brief before production.');
   return plan.toolPlan;
  }
  let data=input;
  if(action==='render_project')data={project:validate(input.project)};
  if(action==='render_episode'){
   data=plan(ws,loadSeries(ws));
   if(data.status!=='ready')return data;
  }
  if(action==='render_massing')planData(input);
  const copy=action==='render_story'?readStory(ws,input.id,input.revision):data;
  const lang=language??data.project?.promo?.language??'tr';
  const proposal=await describe(actionTools(action,data),lang,{inspect,model:data.model,encodeVideo:action!=='create_pavilion'});
  if(action==='finish_movie'&&data.tracks?.some(track=>track.sound==='upload'))proposal.recordings=recordingReview(lang);
  screen(proposal,copy,lang);
  const key=fingerprint(action,data,proposal.tools);
  if(approvedReview){
   consume(approvedReview,key);
   if(!proposal.canProceed)throw expired();
  }else if(proposal.canProceed)proposal.reviewId=issue([key]);
  return proposal;
 }
 async function run(action,input,approvedReview,fn,language){
  const result=await check(action,input,approvedReview,language);
  if(!result.tools)return result;
  if(!approvedReview||!result.canProceed)return {status:result.status,rendered:false,toolPlan:result};
  if(!['finish_movie','transcribe_export','draft_narration'].includes(action))return fn(input);
  // Studio owns its own lock. CLI and MCP reach the shared finishing engine
  // here only after consuming this exact operation's review.
  const release=acquire(ws);
  try{return await fn(input)}finally{release()}
 }
 return {brief,check,run,connector};
}
