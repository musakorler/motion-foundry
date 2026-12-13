import {z} from 'zod';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {fields,read,validate,slug} from './projects.js';
const entry=z.strictObject({title:fields.title,subtitle:fields.subtitle,endcard:fields.endcard.optional(),source:z.string().url().optional()});
export const series=z.strictObject({profile:slug,timezone:z.string(),episodes:z.array(entry).min(1),vary:z.array(z.enum(['style','camera','motion'])).max(3)});
export function calendarDay(zone,at=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(at);
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
}
export const signature=e=>createHash('sha256').update([e.title,e.subtitle].join(' ').normalize().toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')).digest('hex');
export function plan(ws,data,at=new Date()){
 const {profile,timezone,episodes,vary}=series.parse(data);
 const day=calendarDay(timezone,at);
 const all=ws.history().filter(h=>!h.cad&&!h.story&&h.profile===profile);
 const past=all.filter(h=>h.daily);
 const done=past.find(h=>h.daily.day===day);
 if(done)return {status:'already-delivered',day,url:done.url,file:done.file};
 const unused=episodes.find(e=>!past.some(h=>h.daily.signature===signature(e)));
 if(!unused)return {status:'queue-empty',day};
 const {source,...copy}=unused;
 const base=ws.get(profile),last=past[0]||base;
 if(base.promo)throw Error('Plan each new promo with its own scene copy before rendering.');
 const fixed={...base,...copy,seed:(base.seed+past.length*7919-1)%999999+1};
 const keys=[...new Set(vary)];
 const carried=Object.fromEntries(keys.map(k=>[k,last[k]]));
 const current={...fixed,...carried};
 const candidates=[];
 // Keep the brand, duration and copy fixed. Change one visual dimension at most.
 for(const key of keys){
  for(const value of fields[key].options){
   if(value===current[key])continue;
   const p={...current,[key]:value};
   const recent=all.slice(0,4);
   const repeats=recent.filter(h=>keys.every(k=>h[k]===p[k])).length;
   const feedback=all.filter(h=>h.review&&h[key]===value).slice(0,10);
   const quality=feedback.reduce((n,h)=>n+h.review.score-3,0)/(feedback.length+3);
   const preference=(past.length%keys.length===keys.indexOf(key)?1:0);
   const score=quality+preference-repeats*4-recent.filter(h=>h[key]===value).length*.35;
   candidates.push({change:key,value,score:+score.toFixed(3),project:p});
  }
 }
 candidates.sort((a,b)=>b.score-a.score);
 const selected=past.length&&candidates.length?candidates[0].project:current;
 return {status:'ready',day,project:validate(selected),daily:{day,signature:signature(unused),source,
   selection:past.length?candidates.map(({project,...x})=>x):[],changed:keys.filter(k=>selected[k]!==current[k])},
   guidance:{memory:base.memory,recentReviews:all.filter(h=>h.review).slice(0,3).map(h=>h.review)}};
}
export function loadSeries(ws){
 const file=join(ws.projectDir,'series','queue.json');
 if(!existsSync(file))throw Error('Copy examples/series.json to projects/series/queue.json, edit it as strict JSON, then run again.');
 return read(file);
}
