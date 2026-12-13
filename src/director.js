// Local, bilingual and deterministic. Only the fields reported in the plan
// are interpreted. This is an editor for locked sources, not an image model.
import {z} from 'zod';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {root} from './runtime.js';
import {read} from './projects.js';
import {readStory,storyRef,validateEpisode,digest} from './stories.js';
import {createWorld,demoWorld,getWorld} from './worlds.js';
import {sample} from './demos.js';
export const guide=read(join(root,'examples/cinema.json'));
export const briefSchema=z.strictObject({
 mode:z.enum(['story','film','ai']),prompt:z.string().trim().min(1).max(1600),
 language:z.enum(['tr','en']),world:z.union([digest,z.enum(['winter','kepler','none'])]),
 base:storyRef.optional(),aspect:z.enum(['auto','16:9','9:16','1:1','4:5','2.39:1']).default('auto'),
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
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
function interpret(b){
 const raw=b.prompt.toLowerCase();
 const s=clean(raw.replace(/["“][^"”]+["”]/g,''));
 const from=/(?:\bfrom\b|\bbaslangic(?:ta)?\b)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:seconds?|secs?|saniye|sn\b|s\b)?|(\d+(?:[.,]\d+)?)\.?\s*(?:saniyeden|sn['’]?den|saniyede\b)/;
 const offset=s.match(from);
 const num=s.replace(from,' ').match(/(?:^|[^0-9.,])(\d{1,4})\s*(?:saniye(?!den)|sn\b|s\b|sec)/);
 const duration=b.duration??(num?Number(num[1]):undefined);
 const cap={story:120,film:600,ai:15}[b.mode];
 if(duration!=null&&(duration<3||duration>cap))throw Error(b.language==='tr'?'Bu akış 3–'+cap+' saniyeyi destekler.':'This workflow supports 3–'+cap+' s.');
 const aspect=b.aspect!=='auto'?b.aspect:/9:16|portrait|dikey|reel|shorts/.test(s)?'9:16':/1:1|\bkare\b|square/.test(s)?'1:1':/4:5/.test(s)?'4:5':/2[.,]39/.test(s)?'2.39:1':/16:9|yatay|landscape/.test(s)?'16:9':null;
 const title=b.prompt.match(/["“]([^"”\r\n]{1,80})["”]/)?.[1]?.trim()||'';
 const format=b.format??(/webm|vp9/.test(s)?'webm':/prores|\bmov\b/.test(s)?'mov':'mp4');
 const look=/monochrome|noir|siyah beyaz/.test(s)?'noir':/warm|sicak|golden hour/.test(s)?'warm':
  /cool|soguk/.test(s)?'cool':/belgesel|cinema|sinem|docum/.test(s)?'documentary':'natural';
 const direction=/sola|to the left|move left|westward/.test(s)?-1:/saga|to the right|move right|eastward/.test(s)?1:0;
 const zoom=/uzaklas|zoom out|pull back|geri cek/.test(s)?-1:/yakin|yaklas|close.up|push in|zoom in/.test(s)?1:0;
 const pace=/hizli|fast|kinetik|energetic/.test(s)?'fast':/slow|yavas|sakin|calm|belgesel|docum/.test(s)?'slow':'normal';
 const muted=/sessiz|muziksiz|silent|no music|mute/.test(s);
 const sound=muted?false:/muzik|music|score/.test(s)?true:undefined;
 const speed=/0[.,]5x|yarim hiz|half speed|slow motion|agir cekim/.test(s)?.5:/2x|double speed|iki kat hiz/.test(s)?2:/1[.,]5x/.test(s)?1.5:1;
 const start=Number((offset?.[1]??offset?.[2]??'0').replace(',','.'));
 const fade=/fade|karar|acilis gecis|yumusak gecis/.test(s);
 const normalized=/normalize|ses(i)? dengele|loudness/.test(s);
 const cards=[look==='documentary'?'documentary':b.mode==='film'?'edit':b.mode==='story'?'continuity':'cinematography',
  aspect==='9:16'?'social':'cinematography',/roportaj|interview/.test(s)?'interview':b.mode==='story'?'motion':'color',
  /belgesel|docum/.test(s)||b.mode==='ai'?'ethics':'sound',/seri|bolum|episode/.test(s)?'series':'titles'];
 if(/alt.?yazi|caption|subtitle/.test(s))cards.push('accessibility');
 if(/isik|light|sunset|gun batimi/.test(s))cards.push('lighting');
 if(/renk|colou?r|grade/.test(s))cards.push('color');
 if(sound||normalized||/ses|audio/.test(s))cards.push('sound');
 if(/perde arkasi|behind the scenes/.test(s))cards.push('process');
 if(/yogun kurgu|fast cuts/.test(s))cards.push('density');
 if(b.mode!=='film'&&b.world!=='none')cards.push('continuity');
 return {aspect,duration,title,format,look,direction,zoom,pace,muted,sound,speed,start,fade,normalized,
  fit:/contain|sigdir|letterbox|kirma yok|no crop/.test(s)?'contain':'cover',cards:[...new Set(cards)],s};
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
 const old=base??(kepler?sample(w,1):null);
 const d=p.duration??old?.duration??(b.world==='winter'?15:8);
 const [width,height]=p.aspect?formats[p.aspect]:[old?.width??1280,old?.height??720];
 const layers=old?structuredClone(old.layers):b.world==='winter'?winterCut(w,tr,d,p.aspect):fresh(w,d,width,height);
 const names=new Map(w.assets.map(a=>[a.id,a]));
 const selected=w.assets.filter(a=>a.role!=='location'&&p.s.includes(clean(a.name))).map(a=>a.id);
 const changed=[];
 const at=t=>!old?t:t===old.duration?d:t/old.duration*d;
 for(const l of layers){
  const source=l.kind==='asset'?names.get(l.value):null;
  const backdrop=source?.role==='location';
  const move=source&&(selected.includes(l.value)||(!selected.length&&(backdrop||!w.assets.some(a=>a.role==='location'))));
  const animate=move&&(p.direction||p.zoom||/yukari|rise|upward|asagi|lower|downward/.test(p.s));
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
    if(p.direction){
     const amount=extent*(backdrop?.08:.32);
     const margin=backdrop?0:Math.min(.32,l.width*.4);
     const mid=backdrop?.5:Math.max(margin+amount*.5,Math.min(1-margin-amount*.5,center));
     k.x=mid+p.direction*(part-.5)*amount;
     if(backdrop)k.scale=Math.max(k.scale,1+amount+.01);
    }
    if(p.zoom)k.scale=Math.min(8,k.scale*(1+extent*(p.zoom>0?part:1-part)*(backdrop?.16:.32)));
    if(/yukari|rise|upward/.test(p.s)&&!backdrop)k.y=Math.max(.06,k.y-.21*part);
    if(/asagi|lower|downward/.test(p.s)&&!backdrop)k.y=Math.min(.94,k.y+.21*part);
    if(!changed.includes(l.value))changed.push(l.value);
   }
  }
  if(p.pace==='fast')l.ease='linear';
 }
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
  duration:d,fps:old?.fps??(b.world==='winter'?30:24),audio:p.sound??old?.audio??true,background:old?.background??'#0b162a',layers};
 return {episode:validateEpisode(e,w),targets:changed};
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
export function planBrief(ws,input){
 const b=briefSchema.parse(input),p=interpret(b);
 const w=b.mode==='film'||b.world==='none'?null:b.world==='kepler'?demoWorld(ws):b.world==='winter'?winter(ws):getWorld(ws,b.world);
 const cards=guide.cards.filter(c=>p.cards.includes(c.id)).map(c=>({id:c.id,...c[b.language],sources:c.sources}));
 const result={mode:b.mode,reviewed:guide.reviewed,suggestions:fieldNotes(b,p,w),cards,format:p.format,world:w?.hash??null,title:p.title};
 if(b.mode==='film'){
  result.settings={look:p.look,format:p.format,start:p.start,speed:p.speed,aspect:p.aspect||'source',fit:p.fit,fade:p.fade,
   volume:p.muted?0:1,normalize:p.normalized,title:p.title};
  if(p.duration)result.settings.duration=p.duration;
  return result;
 }
 if(b.mode==='ai'){
  const aspect=p.aspect??'16:9';
  if(!['16:9','9:16'].includes(aspect))throw Error('16:9 / 9:16');
  const treatment=p.look==='documentary'?'Documentary cinematography. Natural light, grounded camera movement, realistic materials, continuous motion, restrained color. Do not fabricate captions, evidence or endorsements.':'Preserve coherent lighting, spatial continuity, physical motion and legible composition.';
  result.settings={aspect,duration:p.duration??8,prompt:b.prompt+'\n'+treatment+(w?'\nPreserve the subjects, silhouettes, clothing, colors, props, environment and architecture of the attached reference frames across all shots.':'')};
  result.format='mp4';return result;
 }
 if(!w)throw Error('Select a world first.');
 const base=b.base?readStory(ws,b.base.id,b.base.revision):null;
 if(base&&base.world!==w.hash)throw Error('The chosen episode belongs to a different world.');
 const {episode,targets}=makeCut(ws,b,p,w,base);
 return {...result,episode,targets,sourceNames:w.assets.filter(a=>episode.layers.some(l=>l.kind==='asset'&&l.value===a.id)).map(a=>a.name),
  controls:{direction:p.direction,zoom:p.zoom,pace:p.pace}};
}
