// Local, bilingual and deterministic. Only the fields reported in the plan
// are interpreted. This is an editor for locked sources, not an image model.
import {cutList} from './film.js';
import {promoOptions} from './promo-schema.js';
import {planPromo,routeBrief,recordingSummary} from './promo.js';
import {planShots,deliveryHints} from './storyboard.js';
import {clean,interpret,unquoted} from './intent.js';
import {z} from 'zod';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {root} from './runtime.js';
import {read} from './projects.js';
import {readStory,storyRef,validateEpisode,digest} from './stories.js';
import {pavilionEpisode,pavilionLabel,pavilionTitle} from '../portable/pavilion.js';
import {createWorld,demoWorld,getWorld,pavilionWorld} from './worlds.js';
import {sample} from './demos.js';
import {directLayers,hop} from './story-action.js';
export const guide=read(join(root,'examples/cinema.json'));
export const briefSchema=z.strictObject({
 mode:z.enum(['auto','promo','story','film','ai']).default('auto'),promo:promoOptions.optional(),prompt:z.string().trim().min(1).max(32000),
 language:z.enum(['tr','en']),world:z.union([digest,z.enum(['winter','pavilion','kepler','none'])]).default('none'),
 base:storyRef.optional(),aspect:z.enum(['auto','16:9','9:16','1:1','4:5','2.39:1']).default('auto'),
 resolution:z.enum(['720p','1080p','2160p']).optional(),fps:z.number().min(1).max(60).optional().describe('Film accepts 1–60 fps. Choose 24, 25, 30 or 60 for other modes.'),
 duration:z.int().min(3).max(600).optional(),format:z.enum(['mp4','webm','mov']).optional()
});
const key=(time,x,y,scale=1,opacity=1,rotation=0)=>({time,x,y,rotation,opacity,scale});
const layer=(kind,value,width,height,start,end,keys,color='#ffffff')=>({
 kind,value,width,height,start,end,keys,ease:'smooth',color
});
const formats={'16:9':[1280,720],'9:16':[720,1280],'1:1':[1080,1080],'4:5':[864,1080],'2.39:1':[1720,720]};
function winter(ws){
 const assets=['plain','forage','snow'].map((id,i)=>({
  id,name:['Swan Lake Flats','Bison · 01','Bison · 02'][i],role:'location',
  clip:'data:video/mp4;base64,'+readFileSync(join(root,'examples','winter',id+'.mp4')).toString('base64'),
  videoWidth:1280,videoHeight:720
 }));
 return createWorld(ws,{name:'Yellowstone',notes:'Swan Lake Flats · Yellowstone National Park · NPS/Neal Herbert, 2014. Separate shots, no claim of identical animals. See examples/winter/README.md.',assets});
}
function winterCut(w,tr,duration,aspect){
 const layers=[];
 for(const [i,id] of ['plain','forage','snow'].entries()){
  const a=duration*i/3,b=duration*(i+1)/3;
  layers.push(layer('asset',id,1,1,a,b,[key(a,.5,.5),key(b,.5,.5,1.025)]));
 }
 const tall=['9:16','4:5','1:1'].includes(aspect);
 const fade=(x,y,from,to)=>[key(from,x,y,1,0),key(from+.12*(to-from),x,y),key(to-.17*(to-from),x,y),key(to,x,y,1,0)];
 const end=duration*.317;
 const y=tall?.155:.23;
 layers.push(layer('text','Y E L L O W S T O N E    /    2 0 1 4',tall?.81:.38,.038,0,end,fade(.5,y,0,end),'#222933'));
 layers.push(layer('text',tr?'Kışın izinde':'Tracks in winter',tall?.84:.59,.139,0,end,fade(.5,y+.1,0,end),'#171e27'));
 const inPoint=duration*.78;
 layers.push(layer('rect','',1,.107,inPoint,duration,fade(.5,.9465,inPoint,duration).map(k=>({...k,opacity:k.opacity*.68})),'#0a1721'));
 layers.push(layer('text','Swan Lake Flats    /    NPS · Neal Herbert',tall?.9:.5,.045,inPoint,duration,fade(.5,.945,inPoint,duration)));
 return layers;
}
function fresh(w,duration,width,height){
 const layers=[];
 const location=w.assets.find(a=>a.role==='location');
 if(location)layers.push(layer('asset',location.id,1,1,0,duration,[key(0,.5,.5),key(duration,.5,.5,1.036)]));
 const cast=w.assets.filter(a=>a.role!=='location');
 for(const [i,a] of cast.entries()){
  const x=(i+1)/(cast.length+1),h=a.role==='prop'?.19:.48;
  layers.push(layer('asset',a.id,Math.min(.8,Math.max(.01,h*a.ratio*height/width)),h,0,duration,
    [key(0,x,.57,.93),key(duration,x,.53,1)]));
 }
 return layers;
}
function makeCut(ws,b,p,w,base){
 const tr=b.language==='tr';
 const kepler=w.assets.map(a=>a.builtin).join(',')==='sky,rover,bird';
 let old=base??(kepler?sample(w,1):null);
 const d=p.duration??old?.duration??(b.world==='winter'?15:8);
 const {fps,resolution,size}=deliveryHints(b,p.s,(a,b)=>tr?a:b);
 const aspect=p.aspect??(size?(+size[2]>+size[1]?'9:16':'16:9'):null);
 let [width,height]=aspect?formats[aspect]:[old?.width??1280,old?.height??720];
 if(resolution){
  const short=parseInt(resolution,10),long=short*16/9;
  if(width*9===height*16)[width,height]=[long,short];
  else if(height*9===width*16)[width,height]=[short,long];
  else throw Error(tr?'Çözünürlük ön ayarı için 16:9 veya 9:16 seçin ya da ön ayarı kaldırın.':
   'Set aspect to 16:9 or 9:16 for a resolution preset, or omit resolution.');
 }
 if(!base&&w.assets.length===1&&w.assets[0].builtin==='pavilion'){
  old=pavilionEpisode(w,{width,height,duration:d,title:pavilionTitle(tr),kicker:pavilionLabel(tr)});
 }
 const layers=old?structuredClone(old.layers):b.world==='winter'?winterCut(w,tr,d,aspect):fresh(w,d,width,height);
 const names=new Map(w.assets.map(a=>[a.id,a]));
 const {moves,blockers}=directLayers(w.assets,p.s,tr);
 const changed=[];
 const at=t=>!old?t:t===old.duration?d:t/old.duration*d;
 for(const l of layers){
  const source=l.kind==='asset'?names.get(l.value):null;
  const backdrop=source?.role==='location';
  const animate=source&&moves.get(l.value);
  if(animate&&l.keys.length===1){
   l.keys[0].time=l.start;
   l.keys.push({...l.keys[0],time:l.end});
  }
  if(animate&&l.ease==='hold')l.ease='smooth';
  const center=(l.keys[0].x+l.keys.at(-1).x)/2;
  l.start=at(l.start);l.end=at(l.end);
  if(old&&source?.role!=='location'&&source&&width/height!==old.width/old.height)
   l.width=Math.min(.85,Math.max(.001,l.height*source.ratio*height/width));
  for(const k of l.keys){
   k.time=at(k.time);
   const part=Math.min(1,Math.max(0,(k.time-l.start)/(l.end-l.start)));
   if(animate){
    const extent=p.pace==='slow'?.6:p.pace==='fast'?1.25:1;
    if(animate.hold){
     for(const field of ['x','y','rotation','scale'])k[field]=l.keys[0][field];
    }
    if(animate.direction){
     const amount=extent*(backdrop?.08:.32);
     const margin=backdrop?0:Math.min(.32,l.width*.4);
     const mid=backdrop?.5:Math.max(margin+amount*.5,Math.min(1-margin-amount*.5,center));
     k.x=mid+animate.direction*(part-.5)*amount;
     if(backdrop)k.scale=Math.max(k.scale,1+amount+.01);
    }
    if(animate.zoom)k.scale=Math.min(8,k.scale*(1+extent*(animate.zoom>0?part:1-part)*(backdrop?.16:.32)));
    if(animate.vertical<0&&!backdrop)k.y=Math.max(.06,k.y-.21*part);
    if(animate.vertical>0&&!backdrop)k.y=Math.min(.94,k.y+.21*part);
    if(!changed.includes(l.value))changed.push(l.value);
   }
  }
  if(animate?.jump&&!backdrop&&!hop(l))
   blockers.push(tr?'Sıçrama için üstte boşluk ve beş anahtar karelik yer bırakın.':'Leave headroom and five free keyframes for the jump.');
  if(p.pace==='fast'&&animate)l.ease='linear';
 }
 for(const motion of moves.values())if(!changed.includes(motion.id))
  blockers.push(motion.name+(tr?' bu bölümde yer almıyor. Önce katmanı ekleyin.':' has no layer in this episode. Add the layer first.'));
 if(base&&kepler&&p.title){
  const label=layers.find(l=>l.kind==='text'&&/^K E P L E R    \/    \d(?: \d){1,3}$/.test(l.value));
  if(label)label.value=label.value.replace(/\d(?: \d)+$/,n=>String(Number(n.replaceAll(' ',''))+1).padStart(2,'0').split('').join(' '));
 }
 if(p.title||!layers.length){
  const title=p.title||b.prompt.slice(0,70);
  const existing=layers.findLast(l=>l.kind==='text'&&!l.value.includes('Neal Herbert'));
  if(existing)existing.value=title;
  else layers.push(layer('text',title,.84,.125,0,d,[key(0,.5,.72,.9),key(d,.5,.68,1)]));
 }
 const e={id:'take-'+randomUUID().slice(0,12),title:(p.title||b.prompt).slice(0,70).trim(),world:w.hash,width,height,
  duration:d,fps:fps??old?.fps??(b.world==='winter'?30:24),audio:p.sound??old?.audio??true,background:old?.background??'#0b162a',layers};
 return {episode:validateEpisode(e,w),targets:changed,blockers,motions:[...moves.values()]};
}
function fieldNotes(b,p,w){
 const tr=b.language==='tr',t=(a,b)=>tr?a:b;
 const doc=/belgesel|docum/.test(p.s)||b.world==='winter',interview=/roportaj|interview/.test(p.s);
 const vertical=p.aspect==='9:16',ai=b.mode==='ai';
 const subjects=w?.assets.filter(a=>a.role==='character').map(a=>a.name).join(', ');
 const suggestions=[];
 if(subjects)suggestions.push(t('Kadrajlar arasında yüz, kostüm, renk ve ölçeği kontrol et. ','Check face, costume, colour and scale across shots. ')+subjects);
 if(interview)suggestions.push(t('Önce yanıtı kesintisiz kaydet. Bakış boşluğunu koru. Ayrıntı planını konuşmanın anlamını değiştirmeden yerleştir.','Record the answer in full. Leave lead room. Use a cutaway without changing the meaning of the answer.'));
 else if(doc)suggestions.push(t('Geniş planda mekânı tanıt. Orta planda eylemin tamamlanmasını bekle. Son planda hareketin bıraktığı ayrıntıya yaklaş.','Establish place in a wide shot. Let the action resolve in a medium shot. End on a detail left by the action.'));
 else suggestions.push(t('Önce mekânı ve bakış yönünü göster. Bir hareketi takip et. Son karede sonucunu okumaya zaman bırak.','Start with the setting and eyeline. Follow one movement. Allow time to read the outcome in the last frame.'));
 if(vertical)suggestions.push(t('Özneyi 9:16 çerçevede takip et. Altyazıyı telefon arayüzüyle birlikte dene.','Follow the subject inside the 9:16 crop. Check captions with the phone interface visible.'));
 if(doc||interview)suggestions.push(ai?t('Yapay görüntüyü canlandırma olarak belirt. Gerçek olayların kanıtı olarak sunma.','Identify synthetic footage as a reconstruction. Never present it as evidence.'):t('Tarih, yer, çekim izni ve kaynak bilgisini doğrula. Ses eklediysen gerçek ortam sesinden ayır.','Verify date, location, clearance and source. Distinguish added sound from location audio.'));
 if(w?.assets.some(a=>a.clip)&&b.mode==='story')suggestions.push(t('Klipler sessiz döner. Gerçek çekimde tekrarın yanıltıcı bir hareket oluşturmadığını izle.','Clips loop silently. Check that repetition does not misrepresent real action.'));
 return suggestions;
}
export function cinemaGuide({language,id}){
 const cards=guide.cards.filter(c=>!id||c.id===id).map(c=>({id:c.id,...c[language],sources:c.sources}));
 if(!cards.length)throw Error('Unknown card ID');
 return {reviewed:guide.reviewed,cards};
}
// Read a single destination or an explicitly joined list at the end.
// In "export my 16:9 clip in 9:16 and 1:1", the first ratio is a source.
function filmRatios(s){
 const names={yatay:'16:9',landscape:'16:9',horizontal:'16:9',dikey:'9:16',portrait:'9:16',vertical:'9:16',kare:'1:1',square:'1:1'};
 const matches=[...s.matchAll(/\b(?:16\s*:\s*9|9\s*:\s*16|1\s*:\s*1|4\s*:\s*5|2[.,]39\s*:\s*1|yatay|dikey|kare|landscape|horizontal|vertical|portrait|square)\b/g)]
  .filter(m=>!(m[0]==='kare'&&/(?:\d|toplam|son|ilk)\s*$/.test(s.slice(0,m.index)))&&
   !/^\s*(?:hizi|sayisi|\/|hareket|ucus|dalis|pan|move|motion|flight|of\b)/.test(s.slice(m.index+m[0].length)));
 if(!matches.length||/\b(?:veya|ya da|or|instead|degil|yerine)\b/.test(s))return [];
 let i=matches.length-1;
 while(i>0){
  const a=matches[i-1],b=matches[i];
  const gap=s.slice(a.index+a[0].length,b.index).trim();
  if(!/^(?:[,+&]|,?\s*(?:ve|and|hem|ile|plus)(?: de)?)$/.test(gap))break;
  i--;
 }
 if(!/\b(?:ciktilar|cikti|teslim|aktar|export|versions?|outputs?|deliver|both|hem|ayri ayri|convert|donustur)\b/.test(s)
   &&!(i>0&&/\bto\s*$/.test(s.slice(0,matches[i].index))))return [];
 return [...new Set(matches.slice(i).map(m=>names[m[0]]??m[0].replace(/\s/g,'').replace(',','.')))];
}
export function planBrief(ws,input){
 const b=briefSchema.parse(input);
 b.mode=routeBrief(b);
 // A saved revision already identifies its immutable world. Never invent a
 // sample cast when the user asks to continue an episode.
 const base=b.mode==='story'&&b.base?readStory(ws,b.base.id,b.base.revision):null;
 if(base&&b.world==='none')b.world=base.world;
 const p=interpret(b);
 const ratios=b.mode==='film'&&(!b.aspect||b.aspect==='auto')?filmRatios(p.s):[];
 if(ratios.length)p.aspect=ratios[0];
 if(b.mode==='promo')return planPromo(ws,b,p);
 if(b.promo)throw Error('Select promo mode for promo copy and assets.');
 const w=b.mode==='film'||b.world==='none'?null:b.world==='pavilion'?pavilionWorld(ws):b.world==='kepler'?demoWorld(ws):b.world==='winter'?winter(ws):getWorld(ws,b.world);
 const cards=guide.cards.filter(c=>p.cards.includes(c.id)).map(c=>({id:c.id,...c[b.language],sources:c.sources}));
 const result={mode:b.mode,reviewed:guide.reviewed,suggestions:fieldNotes(b,p,w),cards,format:p.format,world:w?.hash??null,title:p.title};
 if(b.mode==='film'){
  if(recordingSummary(b.prompt))result.suggestions.unshift(b.language==='tr'
   ?'Kaydı seçin. Giriş ve çıkış zamanlarını transkriptle karşılaştırıp anlamı kontrol edin. Kesitleri sizin seçmeniz gerekiyor.'
   :'Choose the recording. Select the excerpts yourself and check the cut points against the transcript to preserve meaning.');
  result.settings={look:p.look,format:p.format,start:p.start,speed:p.speed,aspect:p.aspect||'source',fit:p.fit,fade:p.fade,
   volume:p.muted?0:1,normalize:p.normalized,title:p.title};
  const edit=result.settings;
  if(/\d\s*(?:[-‐‑‒–—−]|to|ile)\s*\d+(?:[.,]\d+)?\s*(?:saniyelik|[-‐‑‒–—−]?\s*second)\b/.test(clean(unquoted(b.prompt))))
   throw Error(b.language==='tr'?'Tek bir hedef süre yazın veya kaynak kesitlerini “8–10 sn kes” şeklinde belirtin.':
    'Choose one target duration or specify source cuts, such as “trim 8–10 s”.');
  if(p.ranges.length){
   const parsed=cutList.safeParse(p.ranges.map(({start,end})=>({start,end})));
   if(!parsed.success)throw Error(b.language==='tr'?'1–12 kesit seçin. Her biri en az 0,25 saniye, toplam en çok 600 saniye olmalı.':
    'Choose 1–12 cuts of at least 0.25 seconds each, up to 600 seconds total.');
   const cuts=parsed.data;
   const duration=cuts.reduce((n,c)=>n+c.end-c.start,0)/p.speed;
   if(p.duration!=null&&Math.abs(p.duration-duration)>.001)
    throw Error(b.language==='tr'?'Kesitler ve seçilen hız istenen süreyle uyuşmuyor.':'Source cuts and speed do not match the requested duration.');
   edit.start=cuts[0].start;
   edit.duration=Number(duration.toFixed(5));
   edit.cuts=cuts;
  }else if(p.duration)edit.duration=p.duration;
  const t=(tr,en)=>b.language==='tr'?tr:en;
  // Do not inherit source technical specs as mandatory export targets.
  const delivery=p.s.replace(/\b(?:(?:\d{3,5}p|[248]k|\d{3,5}\s*[x×]\s*\d{3,5}|\d+(?:[.,]\d+)?\s*fps)\s+)+(?=videomu\w*|klibim\w*|(?:videos?|clips?|footage)\s+(?:as|in|to)\b)/g,' ');
  const {fps,resolution,size}=deliveryHints(b,delivery,t,result.suggestions);
  if(resolution)edit.size=resolution.slice(0,-1);
  if(fps!=null)edit.fps=fps;
  if(size){
   const [width,height]=size.slice(1).map(Number);
   if(width*5===height*4&&b.aspect==='auto'&&!ratios.length)edit.aspect='4:5';
   const [a,h]=edit.aspect.split(':').map(Number);
   if(Math.abs(width/height-a/h)>.01||Math.min(width,height)!==Number(edit.size))
    throw Error(t('Piksel ölçüleri seçili boyut ve kadrajla uyuşmuyor.','Pixel dimensions do not match the selected size and framing.'));
  }
  if(resolution||fps!=null)result.suggestions.unshift(t(
   'Kaynağı seçince kadrajı ve kare hızını kontrol et. Büyütme ayrıntı eklemez. Kare hızı değişirse kareler tekrarlanabilir veya atlanabilir.',
   'Check framing and frame rate after choosing the source. Upscaling adds no detail. Frame rate conversion can repeat or drop frames.'));
  if(new Set(p.totals).size>1&&b.duration==null)throw Error(t('Bir hedef süre seçin.','Choose one target length.'));
  if(ratios.length>1)edit.aspects=ratios;
  return result;
 }
 if(b.mode==='ai'){
  result.settings=planShots(b,p);
  result.suggestions=result.settings.scenes.map(s=>s.start+'–'+s.end+'s · '+s.camera+' '+s.vfx);
  result.cards=[];
  result.format='mp4';return result;
 }
 if(!w)throw Error('Select a world first.');
 if(p.format!=='mp4')throw Error(b.language==='tr'?'Yerel hikâye çıktısı için MP4 seçin.':'Local story export requires MP4.');
 if(base&&base.world!==w.hash)throw Error('The chosen episode belongs to a different world.');
 const {episode,targets,blockers,motions}=makeCut(ws,b,p,w,base);
 const single=motions.length===1?motions[0]:null;
 return {...result,episode,targets,blockers,motions,sourceNames:w.assets.filter(a=>episode.layers.some(l=>l.kind==='asset'&&l.value===a.id)).map(a=>a.name),
  controls:{direction:single?.direction??0,zoom:single?.zoom??0,pace:p.pace}};
}
