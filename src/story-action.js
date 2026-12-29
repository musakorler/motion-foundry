// A locked drawing can translate, change scale or hold its position.
// Keep performance requests separate from the transforms we can actually apply.
import {clean,motionIntent} from './intent.js';
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const performances=[
 [/\b(?:saril\w*|kucakla\w*|hugs?|hugging|embrace\w*)\b/,'sarılma','embracing'],
 [/\b(?:satranc\w*|chess)\b/,'satranç','chess'],
 [/\b(?:otur\w*|sits?|sitting)\b/,'oturma','sitting'],
 [/\b(?:kos(?:ar|up|sun|uyor|mak|arak|maya)?|runs?|running)\b/,'koşma','running'],
 [/\b(?:el salla\w*|wav(?:e|es|ing) (?:a |their |his |her )?hand\w*)\b/,'el sallama','waving'],
 [/\b(?:dans et\w*|danc(?:e|es|ing))\b/,'dans','dancing'],
 [/\b(?:gulums\w*|smil(?:e|es|ing))\b/,'gülümseme','smiling'],
 [/\b(?:konus(?:sun|ur|arak|uyor)|speaks?|talks?|lip[ -]?sync|dudak senkron\w*)\b/,'konuşma','speaking']
];
function active(a){return a.direction||a.vertical||a.zoom||a.jump||a.hold}

export function directLayers(assets,text,tr){
 const blockers=new Set(),moves=new Map();
 const cast=assets.filter(a=>a.role!=='location');
 const named=cast.map(({id,name,role})=>({id,name,role,term:clean(name).trim()})).filter(a=>a.term).sort((a,b)=>b.term.length-a.term.length);
 const identifiers=new RegExp('(?<![\\p{L}\\p{N}])(?:'+named.map(a=>escape(a.term)).join('|')+')(?![\\p{L}\\p{N}])','gu');
 const mentions=named.length?[...text.matchAll(identifiers)]:[];
 const requests=new Map();
 function assign(a,body){requests.set(a,(requests.get(a)||'')+' '+body)}
 if(!mentions.length){
  const locations=assets.filter(a=>a.role==='location');
  for(const a of locations.length?locations:cast)assign(a,text);
 }else{
  // Group subjects in “Mira and Piko move right”. Keep distinct clauses
  // separate in “Mira moves right and Piko moves left”.
  let group=[];
  for(const [i,m] of mentions.entries()){
   const matches=named.filter(a=>a.term===m[0]);
   if(matches.length>1)blockers.add(tr?'İki kaynak aynı adı taşıyor. Katmanları düzenleyicide ayırın.':'Two sources share a name. Set each layer in the editor.');
   group.push(...matches);
   const body=text.slice(m.index+m[0].length,mentions[i+1]?.index);
   if(mentions[i+1]&&/^\s*(?:,|ve|ile|and|&)\s*$/.test(body))continue;
   const before=text.slice(0,mentions[0].index);
   for(const a of group)assign(a,(group.length===i+1?before:'')+' '+body);
   group=[];
  }
 }
 const performanceText=text.replace(/\b(?:no|without|never|avoid|do not|don['’]t)\s+(?:hug\w*|danc\w*|run\w*|chess|smil\w*|speak\w*)\b|\b\w+(?:masin|mesin)\b/g,' ');
 const missing=performances.filter(([pattern])=>pattern.test(performanceText)).map(p=>p[tr?1:2]);
 if(missing.length)blockers.add(tr?
  'Bu sahne için '+missing.join(' ve ')+' hareketlerini gösteren bir çizim dizisi veya video ekleyin.':
  'Add a sprite sequence or video showing '+missing.join(' and ')+'.');
 for(const [a,body] of requests){
  const move=motionIntent(body,tr,blockers);
  if(a.role==='location'&&(move.vertical||move.jump))blockers.add(tr?
   'Dikey hareket için karakter veya nesne seçin.':'Select a character or object for vertical motion.');
  if(active(move))moves.set(a.id,{id:a.id,name:a.name,...move});
 }
 if(!moves.size&&mentions.length&&!blockers.size&&/\b(?:\w+(?:sin|sun|yor)|moves?|plays?|performs?)\b/.test(text.replace(/\b(?:ol|kal|gorun)sin\b/g,' ')))
  blockers.add(tr?'Eylem bir katman hareketine eşlenemedi. Bir yön belirtin veya eylemi gösteren bir klip ekleyin.':
   'The action could not be mapped to a layer move. Specify a direction or supply a clip of the action.');
 return {moves,blockers:[...blockers]};
}

// Add a brief, time-bounded arc. Keep offsets, opacity and the endpoint poses.
export function hop(layer){
 const {start,end,keys}=layer;
 const duration=Math.min(.75,(end-start)*.85),mid=(start+end)/2;
 const amplitude=Math.min(.19,Math.max(0,Math.min(...keys.map(k=>k.y-k.scale*layer.height/2))-.02));
 if(!amplitude||keys.length>95)return false;
 const times=[...new Set([...keys.map(k=>k.time),...[-.5,-.25,0,.25,.5].map(n=>mid+n*duration)])].sort((a,b)=>a-b);
 layer.keys=times.map(time=>{
  const a=keys.findLast(k=>k.time<=time)??keys[0],b=keys.find(k=>k.time>=time)??keys.at(-1);
  const pos=a===b?0:(time-a.time)/(b.time-a.time);
  const k={time};
  for(const key of ['x','y','scale','opacity','rotation'])k[key]=a[key]+(b[key]-a[key])*pos;
  k.y-=amplitude*Math.max(0,1-4*((time-mid)/duration)**2);
  return k;
 });
 return true;
}
