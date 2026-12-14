// Shared by the offline file and the installed Studio. All brief text stays text.
function node(tag,text='',cls=''){
 const e=document.createElement(tag);e.textContent=text;e.className=cls;return e;
}
export function board(host,p,t,world=null){
 const root=node('div','','mf-board'),bar=node('div','','mf-summary');
 const dims={'720p':[1280,720],'1080p':[1920,1080],'2160p':[3840,2160]}[p.resolution];
 if(p.aspect==='9:16')dims.reverse();
 const technical=[p.duration+' s',p.scenes.length+t(' plan',' shots'),p.aspect,dims.join(' × '),p.fps+' fps',p.duration*p.fps+t(' kare',' frames'),'MP4'].join(' · ');
 const save=node('button',t('Planı indir ↓','Save plan ↓'),'pill');
 bar.append(node('strong',technical),save);root.append(bar);
 root.append(node('p',t('Yerel taslak. Zaman çizelgesi ve efektler çekim önerisidir. Fizik simülasyonu veya kimlik garantisi yoktur.','Local draft. Timing and effects are direction notes. No physics simulation or identity guarantee.')));
 if(p.resolution==='2160p')root.append(node('p',t('4K teslim hedefi. Studio, bulut kliplerini bu boyuta büyütür.','4K is a delivery target. Studio upscales cloud clips to this frame size.'),'mf-warning'));
 for(const warning of p.warnings)root.append(node('p',warning,'mf-warning'));
 if(p.context){
  const common=node('details');common.append(node('summary',t('Ortak sahne talimatları','Shared direction')),node('p',p.context));root.append(common);
 }
 if(p.productionNotes){
  const notes=node('details');
  notes.append(node('summary',t('Yapım ve teslim notları','Production and delivery notes')),
   node('p',t('Görsel ve ses kısıtları klip istemlerine eklenebilir. Üretimden önce her istemi ve paylaşılacak bilgileri kontrol et.',
              'Visual and audio constraints may be added to shot prompts. Check each prompt and what it shares before generating.')),
   node('p',p.productionNotes,'mf-description'));
  root.append(notes);
 }
 const rail=node('div','','mf-rail'),list=node('div','','mf-shots');
 rail.setAttribute('aria-label',t('Saniye cinsinden zaman çizelgesi','Timeline in seconds'));
 root.append(rail,list);host.append(root);
 const rows=p.scenes.map(shot=>{
  const card=node('article','','mf-shot'),num=String(shot.index).padStart(2,'0');
  const time=s=>String(+s.toFixed(4));
  const range=time(shot.start)+'–'+time(shot.end);
  const jump=node('button',num+' · '+range+'s');
  jump.style.flexGrow=String(shot.duration);jump.title=shot.title;
  jump.onclick=()=>{card.scrollIntoView({block:'start'});card.focus({preventScroll:true})};
  rail.append(jump);
  card.tabIndex=-1;
  card.append(node('div',num+'    /    '+range+' s    ·    '+Math.round(shot.duration*p.fps)+t(' kare',' frames'),'mf-time'),node('h3',shot.title));
  if(shot.description!==shot.title)card.append(node('p',shot.description,'mf-description'));
  const notes=node('dl');
  if(shot.rules)notes.append(node('dt',t('Kısıtlar','Constraints')),node('dd',shot.rules,'mf-description'));
  for(const [label,key] of [[t('Kamera','Camera'),'camera'],[t('Işık','Light'),'light'],['VFX','vfx'],[t('Ses','Sound'),'sound'],[t('Devamlılık','Continuity'),'continuity']]){
   notes.append(node('dt',label),node('dd',shot[key]));
  }
  card.append(notes);
  const cues=node('ol','','mf-cues');
  for(const cue of shot.cues||[]){
   const li=node('li');li.append(node('strong',cue.at+'s '),document.createTextNode(cue.note));cues.append(li);
  }
  if(cues.children.length)card.append(cues);
  const edit=node('details'),text=node('textarea','','script'),count=node('small');
  const heading=t('Klip istemini düzenle','Edit shot prompt')+' · '+num;
  edit.open=!!shot.imported;
  text.rows=7;text.value=shot.prompt;text.setAttribute('aria-label',heading);
  const recount=()=>{count.textContent=text.value.length+t(' karakter',' characters')};
  text.addEventListener('input',recount);recount();
  edit.append(node('summary',heading),text,count);card.append(edit);list.append(card);
  return {shot,card,text,edit};
 });
 const snapshot=()=>({...p,world,scenes:rows.map(({shot,text})=>({...shot,prompt:text.value}))});
 save.onclick=()=>{
  const a=node('a'),url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));
  a.href=url;a.download='Motion-Foundry-'+p.duration+'s.storyboard.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 return {rows,technical,root};
}
export function sampleBrief(t){
 return t('30 saniyelik belgesel · 16:9 · 4K · 24 fps. Aynı kıyı ve aynı yeşil kayık.\n0–5s. Gün doğumunda havadan limana yaklaş.\n5–10s. Su damlalarına yakın plan.\n10–15s. Balıkçı iskelede yürür.\n15–20s. Yeşil kayık suya iner.\n20–25s. Kamera kayığın etrafında 120° döner.\n25–30s. Geniş planda kayık sis içinde kaybolur.',
 '30-second documentary · 16:9 · 4K · 24 fps. Same coast and green boat throughout.\n0–5s. Aerial approach to the harbor at sunrise.\n5–10s. Close-up of water droplets.\n10–15s. A fisher walks along the pier.\n15–20s. The green boat slides into the water.\n20–25s. Camera orbits the boat 120°.\n25–30s. Wide shot as it disappears into the fog.');
}
