// The chat host owns sibling MCP sessions. Accept only its current tool names.
// No configuration scans, server spawning, saved catalogs or credential access.
import {z} from 'zod';
import {chooseConnectors,compileMappings,connectorCapabilities} from './connector-routes.js';
import {clean,unquoted} from './intent.js';
import {reviewClaims} from './claim-review.js';

const name=z.string().regex(/^[\p{L}\p{N}_][\p{L}\p{N}_.-]{0,191}$/u);
export const catalogEntry=z.strictObject({server:name,tool:name});
// Process-local registration only. Never merge this schema into hostTools,
// connectorSchema, briefs, project files or any assistant-facing interface.
export const hostMappings=z.array(catalogEntry.extend({capability:z.enum(connectorCapabilities)})).max(4096)
 .transform(compileMappings);
export const hostTools=z.array(z.union([catalogEntry,name.regex(/^mcp__.+?__.+$/)])).max(4096)
 .describe('Current host metadata only. List relevant callable {server,tool} pairs or fully qualified mcp__server__tool names. Never infer these from the brief, settings or media.');
const cleanText=z.string().trim().min(1).max(420).refine(s=>!/[\p{Cc}\p{Cf}]|(?:password|secret|api[_ -]?key|bearer|access[_ -]?token)\s*[=: ]/iu.test(s));
const freeOnly=/\b(?:ucretsiz\w*|bedava|(?:ucretli|parali|odemeli|ucret|odeme|para|kredi)(?: \w+){0,4} (?:olmasin|istemiyor\w*|kullanma\w*|kullanilma\w*|yapma\w*|harcama\w*|harcanma\w*|yok|yasak|verme\w*|kesilme\w*)|butce\w* (?:yok|sifir|0)|sifir butce|no (?:paid|charges?|cost|spending|budget|credits?)|without (?:paying|charges?|spending)|free (?:only|tools?|services?)|only (?:use )?free|(?:do not|don['’]t|never) (?:spend|charge|pay|use (?:any )?(?:paid|credits?))|zero budget)\b/;
const charge=z.strictObject({maximum:z.number().finite().positive(),unit:z.string().regex(/^(?:[A-Z]{3}|credits)$/)});
export const connectorSchema=z.strictObject({
 prompt:z.string().trim().min(1).max(32000),language:z.enum(['tr','en']),hostTools,
 request:catalogEntry.extend({
  recipient:cleanText,payloadSummary:cleanText,
  argumentsSha256:z.string().regex(/^[a-f0-9]{64}$/).describe('SHA-256 of exact UTF-8 JSON arguments, calculated locally by host. Never send credentials or media here.'),
  cost:z.union([z.enum(['unknown','free']),charge])
 })
});
export const grantFields={
 approvedReview:z.string().regex(/^[a-f0-9]{32}$/).optional(),
 allowTransfer:z.literal(true).optional(),allowCharge:z.literal(true).optional()
};

function inventoryOf(items){
 const seen=new Map();
 for(const item of hostTools.parse(items)){
  const [,server,tool]=typeof item==='string'?item.match(/^mcp__(.+?)__(.+)$/u):[null,item.server,item.tool];
  const pair=catalogEntry.parse({server,tool});
  if(/^motion[-_]foundry$/i.test(server)||/^mcp__motion[-_]foundry__/i.test(tool))continue;
  seen.set(server+'\0'+tool,pair);
 }
 return [...seen.values()].sort((a,b)=>a.server.localeCompare(b.server,'en')||a.tool.localeCompare(b.tool,'en'));
}
export function connectorPlan(brief,items,mappings){
 const inventory=inventoryOf(items??[]);
 const {selected,unmatched,localOnly}=chooseConnectors(brief,inventory,mappings);
 // A capability is a candidate, never evidence of account access or price.
 const choices=localOnly?[]:selected.filter(x=>inventory.some(i=>i.server===x.server&&i.tool===x.tool));
 return {source:items===undefined?'unavailable':'host',inspected:inventory.length,
  status:localOnly?'local_only':choices.length?'review_required':items===undefined?'unavailable':unmatched.length?'unmatched':'local',
  selected:choices,unmatched,localOnly,freeOnly:freeOnly.test(clean(unquoted(brief.prompt)).replace(/\s+/g,' ')),
  invoked:false,accessVerified:false};
}

// Bind one human decision to one selected host call. An assistant can request a
// handoff, but this module has no access to another server's transport.
export function connectorReview(input,grant,{issue,consume,hash},mappings){
 const parsed=connectorSchema.parse(input);
 const {hostTools:items,request,...brief}=parsed;
 const tr=brief.language==='tr',t=(a,b)=>tr?a:b;
 const plan=connectorPlan(brief,items,mappings);
 const match=plan.selected.find(c=>c.server===request.server&&c.tool===request.tool);
 const claims=reviewClaims([brief.prompt,request.payloadSummary],brief.language);
 const paid=typeof request.cost==='object';
 const blockers=[...claims.blockers];
 if(!match)blockers.push(t('Bu işlem güncel araç planında yok.','Action missing from the current host plan.'));
 if(request.cost==='unknown')blockers.push(t('İşlemin ücretini ve sınırını doğrulayın.','Verify cost and spending limit first.'));
 if(paid&&plan.freeOnly)
  blockers.push(t('Bu istek ücretli işleme izin vermiyor.','This brief excludes charges.'));
 const binding=['connector-v1',brief,request,inventoryOf(items),match?.capability];
 if(mappings?.size)binding.push([...mappings.values()]);
 const key=hash(binding);
 const outcome={invoked:false,rendered:false,request,capability:match?.capability,blockers,claims,
  required:['tool','transfer',...(paid?['charge']:[])]};
 if(grant.approvedReview){
  consume(grant.approvedReview,key);
  if(blockers.length||grant.allowTransfer!==true||(paid&&grant.allowCharge!==true)||(!paid&&grant.allowCharge))
   throw Error('Eksik veya değişmiş izin. Review the exact action, transfer and charge again.');
  return {...outcome,status:'handoff_ready'};
 }
 if(grant.allowCharge||grant.allowTransfer)throw Error('Review the action before granting permissions.');
 if(blockers.length)return {...outcome,status:'blocked'};
 return {...outcome,status:'connector_approval_required',reviewId:issue([key]),
  question:t('Bu tek işlem için aracı ve belirtilen veri aktarımını ayrı ayrı onaylıyor musunuz?',
   'Do you approve this one tool action and the specified transfer separately?'),
  ...(paid?{chargeQuestion:t('Belirtilen azami ücreti ayrıca onaylıyor musunuz?','Separately approve the maximum charge?')}:{})};
}
