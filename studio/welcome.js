import {sampleBrief} from './board.js';
import {production} from './production.js';
const $=id=>document.getElementById(id);
const make=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
const modal=$('panel'),body=$('body');
let tr=navigator.language.startsWith('tr'),mode='auto',page=0,working=false,recognizer;
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const docs='https://github.com/musakorler/motion-foundry/blob/main/docs/';
let session,lib,guide;
let defaultWorld=true,previousSettings;
function fail(err){
 const node=modal.open?$('error'):$('warning');
 node.hidden=false;node.textContent=err.message||String(err);
}
function task(fn){
 return async event=>{
  if(working)return;
  $('warning').hidden=true;$('error').textContent='';
  working=true;
  const btn=event?.currentTarget;
  if(btn)btn.disabled=true;
  try{await fn(event)}catch(e){fail(e)}
  finally{working=false;if(btn)btn.disabled=false}
 };
}
function button(text,fn,cls='pill'){
 const el=make('button',text,cls);el.onclick=task(fn);return el;
}
function link(label,href){
 const el=make('a',label,'link');el.href=href;
 if(href.startsWith('https:')){el.target='_blank';el.rel='noreferrer'}
 return el;
}
function open(title){
 pauseSample();
 modal.classList.remove('mf-wide');
 $('title').textContent=title;$('error').textContent='';body.replaceChildren();if(!modal.open)modal.showModal();modal.scrollTop=0;
}
async function api(path,data,key){
 if(key&&!/^[!-~]{1,512}$/.test(key))throw Error(t('Anahtarı kontrol et.','Check your API key.'));
 const response=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Motion-Token':session.token,...(key?{'X-Motion-Key':key}:{})},body:JSON.stringify(data)});
 const value=await response.json();
 if(!response.ok)throw Error(value.error||'Request failed');
 return value;
}
function example(w){
 if(mode==='auto')return t('Gün ışığının bir ofisi nasıl aydınlattığını, sonra rüzgârın aynı binanın çevresinde nasıl aktığını göster. 16 saniye.',
  'Show sunlight filling an office, then wind flowing around the same building. 16 seconds.');
 if(mode==='promo')return t('Rüzgârın cepheye etkisini anlatan 20 saniyelik tanıtım. Başlık “Rüzgâr yön değiştirirse?”',
  'A 20-second promo showing how wind affects a facade. Title “What if the wind changes direction?”');
 if(mode==='film')return t('Videomu 8 saniyeye kes, dikey kadraj, belgesel tonu. Sesi dengele. Başlık “Günün ilk ışığı”.','Trim my video to 8 seconds, portrait, documentary look. Normalize audio. Title “First light”.');
 if(mode==='ai')return sampleBrief(t);
 if(w==='pavilion')return t('Yapıya doğru yavaşça yaklaş. 6 saniye, yatay, müzikli. Başlık “Işık ve Form”.','Push in slowly toward the building. 6 seconds, landscape, with music. Title “Light and Form”.');
 if(w==='winter')return t('Yellowstone’da 15 saniyelik sinematik belgesel. Geniş plandan ayrıntıya geç, başlık “Kışın izinde”.','A 15 second cinematic Yellowstone documentary. Move from wide shot to detail, title “Tracks in winter”.');
 return t('Mira sağa doğru yavaşça hareket etsin. 8 saniye, yatay, müzikli. Başlık “Yeni bir sinyal”.','Move Mira slowly to the right. 8 seconds, landscape with music. Title “Another signal”.');
}
// Reuse the editable episode for preview and editing. Opening a sample never
// overwrites an existing revision or starts a render.
let sampleId, preview, previewEpisode, ticker, generation=0, position=0, playing=false;
function pauseSample(){
 cancelAnimationFrame(ticker);
 playing=false;
 $('poster').setAttribute('aria-pressed','false');
}
function drawSample(frame){
 const {fps,duration}=previewEpisode;
 position=frame;
 preview.draw($('preview'),previewEpisode,frame/fps);
 $('poster-time').textContent=($('preview').dataset.started==='true'?(frame/fps).toFixed(1)+' / ':'')+duration+t(' sn',' s');
}
function toggleSample(){
 if(!preview)return;
 if(playing){pauseSample();return}
 const {fps,duration}=previewEpisode;
 if(position===duration*fps-1||$('preview').dataset.started!=='true')drawSample(0);
 $('preview').dataset.started='true';
 const start=performance.now()-position*1000/fps;
 playing=true;
 $('poster').setAttribute('aria-pressed','true');
 function advance(time){
  if(!playing)return;
  const next=Math.min(duration*fps-1,Math.max(0,Math.floor((time-start)*fps/1000)));
  if(next!==position)drawSample(next);
  if(next===duration*fps-1)pauseSample();
  else ticker=requestAnimationFrame(advance);
 }
 ticker=requestAnimationFrame(advance);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseSample()});
async function showSample(){
 const id=++generation;
 pauseSample();preview?.dispose();preview=null;
 const pavilion=tr?lib.pavilion:lib.pavilionEn;
 const choices=[
  ...(pavilion?[{name:'pavilion',episode:pavilion,description:t('Mimari animasyon','Architectural animation')}]:[]),
  {name:'winter',description:'Yellowstone  /  NPS · Neal Herbert'},
  ...(lib.samples[0]?[{name:'kepler',episode:lib.samples[0],description:t('Karakter animasyonu','Character animation')}]:[])
 ];
 page=(page+choices.length)%choices.length;
 const {name,episode,description}=choices[page];
 sampleId=name;
 $('pages').textContent='0'+(page+1)+' / 0'+choices.length;
 $('sampleTitle').textContent=episode?.title||t('Kışın izinde','Tracks in winter');
 $('desc').textContent=description+'  ·  '+(episode?.duration||15)+t(' sn',' s');
 $('open-sample').textContent=t('Projeyi aç ↗','Open project ↗');
 $('frame').hidden=!!episode;
 $('preview').hidden=!episode;
 $('preview').dataset.started='false';
 $('poster').disabled=true;
 $('poster-time').textContent='';
 if(!episode){
  $('frame').src='/winter.jpg';
  $('poster').setAttribute('aria-label',t('Belgesel örneğini aç','Open documentary sample'));
  $('poster').removeAttribute('aria-pressed');
  $('poster-time').textContent=t('Aç ↗','Open ↗');
  $('poster').disabled=false;
  return;
 }
 $('poster').setAttribute('aria-label',t('Sessiz önizlemeyi oynat veya duraklat','Play or pause silent preview')+' · '+episode.title);
 const renderer=await Motion.createStory(await api('world/'+episode.world),error=>{pauseSample();fail(error)});
 if(generation!==id){renderer.dispose();return}
 preview=renderer;previewEpisode=episode;
 drawSample(Math.floor(episode.duration*episode.fps*.3));
 $('poster').disabled=false;
}
function count(){$('count').textContent=$('prompt').value.length+' / 32000'}
function sync(){
 const promo=mode==='promo',auto=mode==='auto';
 if(promo)pauseSample();
 count();$('importBox').hidden=mode!=='ai';$('ai-options').hidden=auto;
 $('samples').hidden=promo;$('promo-copy').hidden=!promo;$('direct').hidden=promo||auto;
 $('plan').textContent=promo?t('Tanıtım planını göster →','Preview promo →'):t('Planı göster →','Preview plan →');
 $('question').textContent=promo?t('Neyi tanıtmak istiyorsun?','What are you promoting?'):t('Fikrini yaz veya söyle','Write or dictate your idea');
 for(const id of ['resolution','fps'])$(id).options[0].text=t('Otomatik','Auto');
 for(const id of ['auto','promo','story','film','ai'])$(id).setAttribute('aria-pressed',String(id===mode));
 $('local').textContent=mode==='ai'?t('YEREL VE BULUT ÜRETİMİ','LOCAL AND CLOUD GENERATION'):t('YEREL STÜDYO','LOCAL STUDIO');
 $('cast').hidden=auto||promo||mode==='film';$('fields').classList.toggle('simple',$('cast').hidden);
 $('format-field').hidden=auto||promo;$('promo-depth-field').hidden=!promo;
 $('format').disabled=auto||promo||mode==='ai';if($('format').disabled)$('format').value=auto?'auto':'mp4';
 $('duration').max=mode==='film'?600:120;
 $('duration').placeholder=t('Otomatik','Auto');
 const options=mode==='ai'?['16:9','9:16']:promo||auto?['16:9','9:16','1:1','4:5']:['16:9','9:16','1:1','4:5','2.39:1'];
 const ratio=$('aspect').value;
 $('aspect').replaceChildren(new Option(t('Otomatik','Auto'),'auto'),...options.map(r=>new Option(r,r)));
 if(options.includes(ratio))$('aspect').value=ratio;
 if(auto){
  $('details').textContent=t('Önerilen araçları ve eksikleri planda göreceksin. Üretim ve indirme için ayrı ayrı onay verebilirsin.',
   'Review the suggested tools and missing components in the plan. Production and downloads each need your approval.');
  $('prompt').placeholder=example();
  return;
 }
 if(promo){
  $('details').textContent=t('3–120 sn · HyperFrames ile yerel MP4. Gün ışığı ve rüzgâr sahnelerini planda tek tek 2B veya 3B yapabilirsin.',
   '3–120 s · Local MP4 with HyperFrames. In the preview, choose 2D or 3D for each daylight and wind scene.');
  $('prompt').placeholder=example();
  return;
 }
 const world=$('world').value;
 $('world').replaceChildren();
 if(mode==='ai')$('world').add(new Option(t('Referanssız','No references'),'none'));
 if(lib.pavilion)$('world').add(new Option(t('Pavyon','Pavilion'),'pavilion'));
 $('world').add(new Option('Kepler','kepler'));
 $('world').add(new Option('Yellowstone','winter'));
 for(const w of lib.worlds)if(w.hash!==lib.demo&&w.hash!==lib.pavilion?.world)$('world').add(new Option(w.name+' · '+w.hash.slice(0,6),w.hash));
 if(mode==='story')for(const r of lib.stories)$('world').add(new Option('↳ '+r.title+' · '+r.revision.slice(0,5),'ref-'+r.revision));
 if([...$('world').options].some(o=>o.value===world))$('world').value=world;
 $('details').textContent=mode==='film'?t('Sonraki adımda video dosyanızı seçin. Kesme, hız, renk, başlık ve kaynak sesi ayarlanabilir.','Select your file next. Adjust the cut, speed, color, title and original audio.'):
  mode==='ai'?t('3–120 sn · Uygun cihazlarda sessiz klipler yerelde üretilir. Ücretli bulut için ayrıca onay gerekir. 4K teslim yerelde büyütülür.','3–120 s · Silent local shots on supported devices. Paid cloud work requires separate approval. Local upscale for 4K delivery.'):
  t('Yerel kurgu. Hazır kaynaklara yön, yakınlaşma, süre ve tırnak içindeki başlığı uygular. Yeni nesne çizmez.','Local editing applies direction, zoom, timing and a quoted title to existing sources. It cannot draw new subjects.');
 $('direct').href=mode==='film'?'/film':'/stories?new=world';
 $('direct').textContent=mode==='film'?t('Doğrudan video seç ↗','Choose a video ↗'):t('Kendi evrenimi oluştur ↗','Create my world ↗');
 $('prompt').placeholder=example($('world').value);
}
function labels(){
 $('format').options[0].text=t('Otomatik','Auto');
 for(const [i,label] of [t('Otomatik','Auto'),t('2B','2D'),t('3B','3D')].entries())$('promo-depth').options[i].text=label;
 for(const [i,label] of [t('Otomatik','Auto'),t('Müzikli','Music'),t('Sessiz','Silent'),t('Kaynak videonun sesi','Source audio')].entries())$('promo-audio').options[i].text=label;
 $('promo-points').placeholder=t('Sahne başlığı | Kısa açıklama','Scene headline | Short detail');
 $('promo-values').placeholder=t('Etiket | Sayı','Label | Number');
 document.documentElement.lang=tr?'tr':'en';
 const words={
  auto:t('Otomatik','Auto'),promo:t('Tanıtım','Promo'),'promo-heading':t('Metin ve ses','Text and sound'),
  'promo-depth-label':t('Mimari sahne','Architecture'),
  'promo-load':t('Kayıtlı projeyi aç','Open saved project'),
  'promo-add':t('MP4 seç ve yerel arşive ekle','Select MP4 and add to local archive'),
  'promo-tip':t('İsteğe bağlı. Bu alanları doldurursan videoda buradaki metinler kullanılır.',
   'Optional. These fields override the wording in your brief.'),'promo-audio-label':t('Ses','Audio'),
  'promo-brand-label':t('Marka','Brand'),'promo-title-label':t('Başlık','Title'),
  'promo-subtitle-label':t('Alt başlık','Subtitle'),'promo-endcard-label':t('Kapanış metni','Closing line'),
  'promo-extra-label':t('Sahneler, grafik ve kaynak video','Scenes, chart and source video'),
  'promo-points-label':t('Her sahne için bir satır yaz. 2B ve 3B sahneleri otomatik eşleştirmek için boş bırak.','Enter one line per scene. Leave blank for automatic 2D and 3D pairs.'),
  'promo-values-label':t('Sütun grafiği için 2–5 satır gir. Binlik ayırıcı kullanma.','For a bar chart enter 2–5 lines. Omit thousands separators.'),
  'promo-footage-label':t('İzinli yerel videonun arşiv kimliği','Approved local video archive ID'),
  importPlan:t('Kaydedilmiş planı aç','Open saved plan'),cadence:t('Teslim kare hızı','Delivery fps'),delivery:t('Teslim çözünürlüğü','Delivery resolution'),
  skip:t('Fikir alanına geç','Skip to brief'),
  capacity:t('Cihaz ve bulut','Device and cloud'),
  'tools-heading':t('Düzenleme araçları','Editing tools'),
  heading:t('Yeni proje','New project'),knowledge:t('Sinema rehberi','Field guide'),exports:t('Çıktılar','Exports'),help:t('İlk adımlar','First steps'),lang:t('EN','TR'),
  story:t('Sahne kur','Direct a scene'),film:t('Video düzenle','Edit a video'),ai:t('Yapay zekâ','Generate with AI'),
  speak:t('Konuş','Dictate'),idea:t('Örnek istemi kullan','Use example'),source:t('Evren veya bölüm','World or episode'),ratio:t('Kadraj','Aspect'),length:t('Süre (sn)','Seconds'),type:t('Çıktı','Format'),
  try:t('Örnek projeler','Sample projects'),learn:t('Çekimden önce','Before the shoot'),all:t('Tüm rehber ↗','All topics ↗'),
  finishTitle:t('Ses ve altyazı','Sound and captions'),finishTip:t('Efekt, seslendirme ve zamanlı metin','Effects, narration and timed text'),
  labTitle:t('3B ışık ve malzeme','3D light and materials'),labTip:t('Örnek sahnede efektleri karşılaştır','Compare effects on a sample scene'),
  cloudTitle:t('Bulut GPU','Cloud GPU'),cloudTip:t('Colab, Kaggle ve Jupyter için defter hazırla','Create a Colab, Kaggle or Jupyter notebook'),
  toolsTitle:t('Video araçları','Video tools'),toolsTip:t('10 proje için kurgu dosyaları ve notlar','Edit files and briefs for 10 projects'),
  f1:t('Video düzenle','Edit footage'),f2:t('Kes, renklendir, sesi ayarla','Trim, grade and mix'),
  s1:t('Sahneler','Stories'),s2:t('Karakterler ve animasyon','Cast and animation'),
  m1:t('Motion grafik','Motion graphics'),m2:t('Tipografi ve 3B tasarım','Typography and 3D'),
  c1:t('CAD modeli','CAD model'),c2:t('Bina planından 3B kütle','From plan to massing'),privacy:t('Kullanım ve gizlilik ↗','Terms and privacy ↗')
 };
 for(const [k,v] of Object.entries(words))$(k).textContent=v;
 $('privacy').href=docs+(tr?'legal/privacy.tr.md':'legal/overview.md');
 $('picks').replaceChildren();
 for(const id of ['documentary','continuity','sound','series']){
  const c=guide.cards.find(c=>c.id===id)[tr?'tr':'en'];
  const el=button('',()=>library(id),'');el.append(make('strong',c.title),make('small',c.rule));$('picks').append(el);
 }
 $('modes').setAttribute('aria-label',t('Üretim biçimi','Production mode'));
 $('prev').setAttribute('aria-label',t('Önceki örnek','Previous sample'));
 $('next').setAttribute('aria-label',t('Sonraki örnek','Next sample'));
 $('close').setAttribute('aria-label',t('Kapat','Close'));
 $('lang').setAttribute('aria-label',t('Switch to English','Türkçeye geç'));
 $('lang').lang=tr?'en':'tr';
 showSample().catch(fail);sync();
}
function card(c,expanded=false){
 const el=make('details');el.open=expanded;
 const steps=make('ol');for(const step of c.steps)steps.append(make('li',step));
 el.append(make('summary',c.title),make('p',c.rule),steps,make('strong',c.check));
 for(const url of c.sources){
  const source=guide.sources.find(s=>s.url===url);
  el.append(link((source?.label||new URL(url).hostname)+' ↗',url));
 }
 return el;
}
function library(id){
 open(t('Sinema rehberi','Field guide'));
 body.append(make('p',guide.reviewed+' · '+guide.cards.length+t(' konu. Eğilimleri tarihleriyle değerlendirin.',' topics. Check dates before applying trend signals.')));
 if(Date.now()-Date.parse(guide.reviewed)>31*86400000)body.append(make('p',t('Eğilimleri tekrar kontrol et. Yayın şartları ve platform kuralları değişmiş olabilir.','Recheck trends and platform requirements against current sources.')));
 const cards=[...guide.cards].sort((a,b)=>Number(b.id===id)-Number(a.id===id));
 for(const c of cards)body.append(card({...c[tr?'tr':'en'],sources:c.sources},id===c.id));
 body.append(link(t('Araştırma ve yöntem ↗','Research notes ↗'),docs+(tr?'cinema.tr.md':'cinema.md')));
}
function help(){
 open(t('İlk videon','Your first film'));
 const list=make('ol');
 for(const s of [
 t('Otomatik sekmesinde fikrini yaz. Önerilen araçları ve eksikleri incele. Tanıtım planında sahneleri düzenleyip kullanmak istediğin araçları onayla.',
  'Describe your idea in Auto. Review the proposed tools and missing components. In a promo plan, edit the scenes and approve the tools before exporting.'),
 t('Örnek projeleri oklarla gez. Mimari veya karakter animasyonunu izle. Projeyi aç ile düzenlemeye başla.','Use the arrows to browse samples. Preview the architecture or character animation. Select Open project to edit.'),
 t('Yeni bir bölüm için Sahne kur alanına bir yön, süre ve tırnak içinde başlık yaz. Önceki bölümünü seç. Planı göster ile kullanılan kaynakları doğrula.','In Direct a scene, select a saved episode. Type a direction, duration and quoted title. Preview the plan to verify its sources.'),
 t('Zaman çizelgesinde düzenle, oynat ve Üret ile kaydet. Çıktılar bölümünden videonu indir.','Edit and play the timeline. Export, then download in Exports.'),
 t('Kendi videonu kesmek için Video düzenle ile bir dosya seç. Yapay zekâ bölümünde yerel Wan modelini, ücretli bulutu veya arşivdeki MP4 dosyalarını seçebilirsin.','To trim your own footage use Edit a video. Generate with AI offers local Wan, paid cloud models or MP4s from Exports.')])list.append(make('li',s));
 body.append(list,link(t('Hızlı başlangıç ↗','Getting started ↗'),docs+(tr?'first.tr.md':'first.md')),link(t('Video düzenleme ↗','Edit film ↗'),docs+(tr?'film.tr.md':'film.md')),link(t('Devamlılık ↗','Continuity ↗'),docs+(tr?'stories.tr.md':'stories.md')));
}
function download(r){
 const row=make('div','','row');row.append(make('strong',r.title||r.id));
 const info=r.qa||r,format=r.url.split('.').pop();
 const kind={finish:t('Ses ve altyazı','Sound and captions'),cinema:t('Sinema','Cinema'),assembly:t('Montaj','Assembly'),repair:t('Düzeltme','Repair'),
  performance:t('Oyuncu','Performance'),film:t('Kurgu','Edit'),story:t('Hikâye','Story'),narration:t('Anlatım','Narration'),
  studio:'Studio',ai:'AI',realism:'Solstice',cad:'CAD','local-video':t('Yerel video','Local video')}[r.source];
 row.append(make('small',(kind?kind+' · ':'')+format.toUpperCase()+' · '+info.width+' × '+info.height+' · '+Number(info.duration).toFixed(2)+' s · '+(info.bytes/1048576).toFixed(1)+' MiB'));
 const tools=make('div','','down'),save=link(t('İndir ↓','Download ↓'),r.url);
 save.download=r.id+'.'+format;tools.append(save);
 if(format!=='mov'){const view=link(t('İzle','Watch'),r.url);view.target='_blank';view.rel='noopener';tools.append(view)}
 if(format==='mp4'&&info.duration<=session.maxSourceSeconds&&info.bytes<=512*1024*1024)
  tools.append(link(t('Ses ve altyazı','Sound and captions'),'/finish?id='+encodeURIComponent(r.id)));
 if(r.captions)for(const ext of ['srt','vtt']){
  const sub=link(ext.toUpperCase()+' ↓','/exports/'+r.id+'/captions.'+ext);
  sub.download=r.id+'.'+ext;tools.append(sub);
 }
 const sel=make('select');sel.setAttribute('aria-label','Format');
 for(const ext of ['mp4','webm','mov'])if(ext!==format)sel.add(new Option(ext==='mov'?'MOV · ProRes':ext.toUpperCase(),ext));
 tools.append(sel,button(t('Dönüştür','Convert'),async e=>{
  const el=e.currentTarget;el.textContent='…';
  try{row.after(download(await api('convert',{id:r.id,format:sel.value})))}finally{el.textContent=t('Dönüştür','Convert')}
 }));
 row.append(tools);
 return row;
}
async function capacityPanel(){
 open(t('Cihaz ve bulut','Device and cloud'));
 const status=make('p',t('Cihaz denetleniyor…','Checking this device…'));
 status.setAttribute('role','status');
 body.append(status);
 const {hardware:h,local,localAI:ai,cloud}=await api('production-options',{});
 if(!status.isConnected||!modal.open)return;
 const gib=n=>new Intl.NumberFormat(tr?'tr':'en',{maximumFractionDigits:1}).format(n/1024)+' GiB';
 status.textContent=[h.threads+t(' işlemci iş parçacığı',' CPU threads'),gib(h.totalMiB)+' RAM',
  gib(h.freeDiskMiB)+t(' boş disk',' free disk')].join('  ·  ');
 const list=make('section','','capacity-list');
 const section=(title,tag,copy)=>{
  const box=make('div'),head=make('div','','line');
  head.append(make('strong',title),make('small',tag));
  box.append(head,make('p',copy));list.append(box);return box;
 };
 const found=[['ffmpeg','FFmpeg'],['hyperframes','HyperFrames'],['three','Three.js'],
  ['blenderProject','Blender'],['remotion','Remotion']].filter(([key])=>local[key]).map(([,name])=>name);
 const device=section(t('Bu bilgisayarda','On this device'),t('Yerel','Local'),found.length?
  found.join('  ·  '):t('Yerel motor bulunamadı. Kurulumu kontrol edin.','No engines detected. Check setup.'));
 if(local.ffmpeg)device.append(make('small',t('Film’de cihaza göre kodlamayı seçerseniz 1080p için önerilen iş parçacığı sayısı ',
  'With adaptive encoding in Film, the suggested thread count for 1080p is ')+local.adaptive1080p.encoder+'.'));
 const limits=ai.choices.filter(m=>m.blocks.includes('memory')).map(m=>m.minimumGiB);
 let message=!ai.online?t('ComfyUI bağlantısı yok.','ComfyUI offline.'):ai.selected?
  ai.selected+t(' için ilk kontroller geçti. Üretim henüz denenmedi.',' passed initial checks. Inference is untested.'):
  t('Yerel model dosyalarını ve donanımı kontrol edin.','Check local weights and hardware.');
 if(limits.length===ai.choices.length&&limits.length)message+=' '+t('Bu yapılandırmada en küçük modelin tahmini bellek eşiği ',
  'The smallest model in this configuration needs an estimated ')+Math.min(...limits)+' GiB.';
 section(t('Yerel yapay zekâ','Local AI'),ai.selected||'Wan',message);
 section(t('Ücretsiz çalışma','No-charge workflow'),t('Kendi araçlarınız','Your tools'),
  t('Kendi MP4 dosyalarınızı kullanın veya çekim metnini alıp kullandığınız araca kendiniz aktarın. Ücretsiz kotayı hesabınızdan kontrol edin.',
    'Use your own MP4s or take the shot prompt to a tool you use. Check any free allowance with that service.'));
 section(t('Bulut modelleri','Cloud models'),t('Ücretli · Onay gerekir','Paid · Approval required'),
  cloud.map(m=>m.label).join('  ·  ')+'. '+t('Hesap erişimi ve bakiye kontrol edilmedi.','Account access and balance have not been checked.'));
 const host=make('details');
 host.append(make('summary',t('Sohbette bağlı araçlar · MCP','Connected tools in chat · MCP')),
  make('p',t('Sohbette etkin araçlar için bir üretim planı isteyin. Veri aktarımı ve varsa ücret ayrı ayrı onaylanır. Studio, sohbet hesaplarınıza erişmez.',
   'Ask for a plan with tools enabled in your chat. Review transfers and charges separately. Studio cannot read your chat accounts.')));
 const choose=button(t('Yapay zekâ planı hazırla →','Plan with AI →'),()=>{
  modal.close();selectMode('ai');$('prompt').focus();
 },'hot');choose.id='choose-ai';
 const notebook=link(t('GPU çalışma defteri hazırla ↗','Prepare a GPU notebook ↗'),'/cloud');
 body.append(list,host,notebook,choose,make('small',t('Bu kontrol dış servislere bağlanmaz ve üretim başlatmaz.',
   'This check runs locally and does not start production.')));
}
async function exportsPanel(){
 open(t('Son çıktılar','Recent exports'));
 const [items,{interruption}]=await Promise.all([api('deliveries'),api('status')]);
 if(interruption){
  const message=t('Önceki üretim yarıda kalmış. Başka üretim çalışmadığından emin olun. Kilidi kaldırmak videoyu veya ücretli bir işlemi yeniden başlatmaz.',
   'An export was interrupted. Make sure no other export is running. Releasing the lock will not restart rendering or any paid request.');
  const notice=make('div',message,'row');
  notice.append(button(t('Kilidi kaldır','Release lock'),async()=>{
   if(!confirm(message))return;
   await api('recover-export',{interruption,consent:'RECOVER_LOCK'});
   notice.textContent=t('Kilit kaldırıldı. Üretimi yeniden başlatabilirsiniz.','Lock released. You can start a new export.');
  }));
  body.append(notice);
 }
 body.append(make('p',t('En son 60 çıktı. Dönüştürme ayrı dosya oluşturur. ProRes daha fazla disk alanı kullanır.','Last 60 exports. Conversion creates a new file. ProRes needs more disk space.')));
 if(!items.length)body.append(link(t('İlk videonu oluştur ↗','Make your first video ↗'),'/stories'));
 for(const d of items)body.append(download(d));
}
function voice(){
 if(recognizer){recognizer.stop();return}
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const box=$('voice');box.hidden=false;
 const fallback=t('Sistem diktesini metin alanında da kullanabilirsin. Mac’te Düzen → Dikteyi Başlat, Windows’ta Win + H.','You can also dictate in the text field. On Mac use Edit → Start Dictation. On Windows use Win + H.');
 $('prompt').focus();
 if(!Speech){box.textContent=fallback;return}
 if(!confirm(t('Tarayıcı konuşmanı bir ses tanıma sunucusuna gönderebilir. Gizli bilgi söyleme. Mikrofon kullanılsın mı?','Your browser may send audio to a speech service. Avoid private information. Use the microphone?'))){box.textContent=fallback;return}
 const rec=new Speech();rec.lang=tr?'tr-TR':'en-US';rec.continuous=false;rec.interimResults=false;
 rec.onresult=e=>{const el=$('prompt');el.value=(el.value+' '+e.results[0][0].transcript).trim().slice(0,32000);count();box.textContent=t('Metni kontrol et.','Review your transcript.')};
 rec.onerror=()=>{box.textContent=fallback};
 rec.onend=()=>{recognizer=null;$('speak').textContent=t('Konuş','Dictate')};
 try{rec.start();recognizer=rec;box.textContent=t('Dinliyorum…','Listening…');$('speak').textContent=t('Durdur','Stop')}catch{box.textContent=fallback}
}
async function frames(hash){
 if(!hash)return [];
 const world=await api('world/'+hash);
 if(world.hash!==hash)throw Error('Different world');
 const items=[];
 for(const a of world.assets){
  const scene=await Motion.createStory({assets:[a]});
  try{
   const canvas=make('canvas');
   const w=Math.max(1,Math.round(768*Math.min(1,a.ratio))),h=Math.max(1,Math.round(768*Math.min(1,1/a.ratio)));
   const layer={kind:'asset',value:a.id,start:0,end:1,width:1,height:1,color:'#fffafa',keys:[{time:0,x:.5,y:.5,rotation:0,scale:1,opacity:1}]};
   await scene.frame(canvas,{layers:[layer],width:w,height:h,background:'#e8e7e5',duration:1},0);
   items.push({name:a.name,role:a.role,image:canvas.toDataURL('image/png')});
  }finally{scene.dispose()}
 }
 return items;
}
async function launch(plan){
 if(plan.mode==='film'){
  sessionStorage.setItem('mf.filmPlan',JSON.stringify(plan.settings));location.assign('/film');return;
 }
 const saved=await api('story',plan.episode);
 location.assign('/stories?'+new URLSearchParams({id:saved.id,revision:saved.revision,format:plan.format}));
}
// Re-plan from text and allowlisted delivery fields. Never restore credentials,
 // references, paid approval or a provider choice from an untrusted file.
async function loadBoard(file){
 const invalid=t('Bu planı okuyamadım. Motion Foundry’den indirdiğin storyboard.json dosyasını seç.','Choose a storyboard.json file saved by Motion Foundry.');
 if(!file||file.size>2*1024*1024)throw Error(invalid);
 let p;
 try{p=JSON.parse(await file.text())}catch{throw Error(invalid)}
 if(typeof p?.source!=='string'||!p.source.trim()||p.source.length>32000||
   ![24,25,30,60].includes(p.fps)||!['16:9','9:16'].includes(p.aspect)||!['720p','1080p','2160p'].includes(p.resolution)||
   !Number.isInteger(p.duration)||p.duration<3||p.duration>120||!Array.isArray(p.scenes)||!p.scenes.length||p.scenes.length>40||
   p.scenes.some(s=>typeof s?.prompt!=='string'||s.prompt.length>32000))throw Error(invalid);
 if($('prompt').value.trim()&&!confirm(t('Açık metin değiştirilsin mi?','Replace the current brief?')))return;
 mode='ai';sync();
 $('prompt').value=p.source;count();
 for(const k of ['fps','aspect','resolution','duration'])$(k).value=String(p[k]);
 await plan(p);
}
function promoOptions(){
 const copy={};
 const depth=$('promo-depth').value;
 if(depth!=='auto')copy.depth=depth;
 for(const key of ['title','brand','subtitle','endcard']){
  const value=$('promo-'+key).value.trim();
  if(value)copy[key]=value;
 }
 const audio=$('promo-audio').value;
 if(audio!=='auto')copy.audio=audio!=='silent';
 if(audio==='source')copy.sourceAudio=true;
 const footage=$('promo-footage');
 if(!footage.validity.valid){$('promo-extra').open=true;footage.reportValidity();return}
 if(footage.value)copy.footage=footage.value;
 const lines=id=>$(id).value.split('\n').map(x=>x.trim().replace(/\t/g,' ')).filter(Boolean);
 const points=lines('promo-points'),values=lines('promo-values');
 if(points.length>24)throw Error(t('En fazla 24 sahne girebilirsin.','Enter up to 24 scenes.'));
 if(points.length)copy.points=points.map((line,i)=>{
  const [headline,...rest]=line.split('|').map(x=>x.trim()),detail=rest.join(' | ');
  if(!headline||headline.length>70||detail.length>110)
   throw Error(t('Sahne '+(i+1)+' için 1–70 karakterlik başlık ve en fazla 110 karakterlik açıklama gir.',
    'Use 1–70 characters for the headline and up to 110 for the detail in scene '+(i+1)+'.'));
  return {headline,detail};
 });
 if(values.length){
  if(values.length<2||values.length>5)throw Error(t('Grafik için 2–5 satır gir.','Use 2–5 rows for the chart.'));
  copy.values=values.map((line,i)=>{
   const [label,number,...extra]=line.split('|').map(x=>x.trim());
   if(!label||label.length>30||extra.length||!/^[-+]?\d+(?:[.,]\d+)?$/.test(number))
    throw Error(t('Grafiğin '+(i+1)+'. satırını kontrol et. En fazla 30 karakterlik etiket ve sayı arasına | koy.',
     'Check chart row '+(i+1)+'. Separate the label (up to 30 characters) and the number with |.'));
   return {label,value:Number(number.replace(',','.'))};
  });
 }
 return copy;
}
// Only show the server's local checks. Treat names, reasons and sources as text.
// A download, a tool choice and a paid submission each require separate consent.
function toolSummary(plan,title=t('Üretim araçları','Production tools')){
 const panel=make('details','','tool-summary');
 const items=plan?.tools||[];
 panel.append(make('summary',title+' · '+items.map(tool=>tool.name).join(', ')));
 panel.open=!plan?.canProceed;
 if(!items.length){
  panel.append(make('p',t('Araçlar doğrulanamadı. Planı yeniden oluştur.','Tools could not be checked. Recreate the plan.'),'mf-warning'));
  return panel;
 }
 const list=make('ul');
 for(const {name,reason,available,issue,note,download} of items){
  const item=make('li'),state=available?t('Hazır','Ready'):t('Gerekli','Needs attention');
  item.append(make('strong',name),make('span',state,available?'available':'unavailable'),make('div',reason));
  if(note)item.append(make('small',note));
  if(issue)item.append(make('div',issue,'unavailable'));
  if(!available&&download?.source){
   const size=download.bytes?Math.ceil(download.bytes/1048576)+' MiB':'';
   item.append(make('small',[download.component,size,download.files?.join(', '),download.source,download.terms].filter(Boolean).join(' · ')));
  }
  list.append(item);
 }
 panel.append(list);
 if(plan.customWork)panel.append(make('p',plan.customWork,'mf-warning'));
 for(const message of plan.blockers||[])panel.append(make('p',message,'mf-warning'));
 if(!plan.claims?.blockers?.length&&plan.downloadsAllowedByBrief!==false&&items.some(item=>!item.available&&item.download)){
  panel.append(make('p',t('İndirme için ayrıca izin gerekir. Stüdyo kurulum yapmaz. Motion Foundry sohbetinde eksik araçları ve kaynaklarını inceleyip yalnızca istediğin indirmeleri onayla. Ardından planı yeniden kontrol et.',
   'Downloads need separate permission. Studio cannot install software. Review missing tools and sources in Motion Foundry chat, approve only the downloads you want, then recheck the plan.'),'mf-warning'));
 }
 return panel;
}
function cameraEditor(scene,num,change,preview){
 const group=make('fieldset','','promo-camera'),toggle=make('input'),settings=make('div');
 group.setAttribute('aria-label',num+' · '+t('Kamera','Camera'));
 const label=make('label','','camera-toggle');
 toggle.type='checkbox';toggle.checked=!!scene.cameraMove;
 label.append(toggle,t('Kamera hareketini ayarla','Customize camera move'));
 group.append(label,settings);
 let move=scene.cameraMove??{from:{zoom:100},to:{zoom:120},easing:'smooth'};
 function sync(){
  settings.replaceChildren();
  group.hidden=['bars','footage','close'].includes(scene.kind);
  if(!toggle.checked||group.hidden){delete scene.cameraMove;return}
  const spatial=scene.kind.endsWith('3d');
  scene.cameraMove=move;
  const heading=make('label',t('Hız eğrisi','Easing')),ease=make('select');
  for(const [key,text] of [['smooth',t('Yumuşak','Smooth')],['linear',t('Sabit hız','Linear')],
    ['ease-in',t('Hızlan','Ease in')],['ease-out',t('Yavaşla','Ease out')]])ease.add(new Option(text,key));
  ease.value=move.easing;
  ease.onchange=()=>{move.easing=ease.value;change()};
  heading.append(ease);settings.append(heading);
  const columns=make('div','','camera-poses');
  const axes=[['zoom',t('Yakınlık','Zoom'),75,175],['x',t('Yatay','Pan X'),-25,25],['y',t('Düşey','Pan Y'),-25,25]];
  if(spatial)axes.push(['orbit',t('Dönüş','Orbit'),-30,30]);
  for(const [key,name] of [['from',t('İlk kare','First frame')],['to',t('Son kare','Last frame')]]){
   const pose=move[key],column=make('div'),show=make('button',name,'pill');
   if(!spatial)delete pose.orbit;
   show.type='button';show.onclick=()=>preview(key);
   column.append(show);
   for(const [axis,title,min,max] of axes){
    const line=make('label'),caption=make('span'),value=make('output'),slider=make('input');
    slider.type='range';slider.min=min;slider.max=max;slider.value=pose[axis]??0;
    slider.setAttribute('aria-label',[num,name,title].join(' · '));
    slider.name=key+'-'+axis;
    const display=()=>{
     value.textContent=slider.value+(axis==='orbit'?'°':'%');
     slider.setAttribute('aria-valuetext',value.textContent);
    };
    display();
    slider.oninput=()=>{pose[axis]=slider.valueAsNumber;display();change(key)};
    caption.append(title,value);line.append(caption,slider);column.append(line);
   }
   columns.append(column);
  }
  settings.append(columns,make('small',t('Pozitif değerler kamerayı sağa ve aşağı kaydırır.','Positive pan moves the camera right and down.')));
 }
 toggle.onchange=()=>{sync();change()};
 sync();
 return {group,sync};
}
function environmentEditor(scene,num,change){
 const group=make('fieldset','','promo-camera'),details=make('details');
 const title=make('summary');
 group.setAttribute('aria-label',num+' · '+t('Işık ve renk','Lighting and color'));
 group.append(details);details.append(title);
 const effects=[
  ['shadowMap',t('Gölge haritası','Shadow map'),true],
  ['hdri',t('Çevre ışığı','HDRI lighting'),false],
  ['atmosphere',t('Atmosfer','Atmosphere'),false],
  ['bloom',t('Işık halesi','Bloom'),false],
  ['grading',t('Renk düzenleme','Color grading'),false]
 ];
 const settings={...scene.environment};
 function sync(){
  group.hidden=!scene.kind.endsWith('3d');
  const customized=Object.keys(settings).length>0;
  title.textContent=t('Işık ve renk','Lighting and color')+(customized?t(' · Özel',' · Custom'):'');
  if(group.hidden||!customized)delete scene.environment;
  else scene.environment=settings;
 }
 for(const [key,label,initial] of effects){
  const line=make('label','','camera-toggle'),toggle=make('input');
  toggle.type='checkbox';toggle.name=key;
  toggle.checked=settings[key]??initial;
  toggle.onchange=()=>{
   if(toggle.checked===initial)delete settings[key];
   else settings[key]=toggle.checked;
   sync();change();
  };
  line.append(toggle,label);details.append(line);
 }
 sync();
 return {group,sync};
}
async function promoPanel(result){
 const {project:p,modules=[],blockers=[],suggestions=[]}=result;
 const ready=result.status==='ready'&&!blockers.length&&p?.engine==='hyperframes'&&p.promo?.scenes?.length;
 // Don't build or download the Three.js bundle on unrelated Studio screens.
 const previewReady=ready&&!result.toolPlan?.tools?.some(tool=>!tool.available&&['three','esbuild'].includes(tool.id));
 const {promoPreview}=previewReady?await import('./promo-preview.js'):{};
 open(t('Tanıtım planı','Promo plan'));
 modal.classList.add('mf-wide');
 const names={hyperframes:'HyperFrames',gsap:'GSAP',three:'Three.js',score:t('Müzik','Music'),'source-audio':t('Kaynak sesi','Source audio'),
  performance:t('Oyunculuk','Performance'),voice:t('Seslendirme','Voice'),cad:'CAD',cinema:t('3B sahne','3D scene'),
  type:t('Tipografi','Typography'),wind:t('Rüzgâr (2B)','Wind (2D)'),daylight:t('Gün ışığı (2B)','Daylight (2D)'),
  wind3d:t('Rüzgâr (3B)','Wind (3D)'),daylight3d:t('Gün ışığı (3B)','Daylight (3D)'),
  flow:t('Akış','Flow'),bars:t('Sütun grafiği','Bar chart'),footage:t('Video','Footage'),close:t('Kapanış','Closing')};
 const labelOf=kind=>Object.hasOwn(names,kind)?names[kind]:kind;
 const seconds=new Intl.NumberFormat(tr?'tr-TR':'en-US',{maximumFractionDigits:3});
 if(p)body.append(make('div',['HyperFrames',p.width+' × '+p.height,p.duration+' s',p.fps+' fps',
  p.promo?.sourceAudio?names['source-audio']:p.audio?t('Müzikli','Music'):t('Sessiz','Silent'),'MP4'].join(' · '),'mf-summary'));
 if(result.toolPlan?.customWork)body.append(make('p',result.toolPlan.customWork,'mf-warning'));
 const monitor=make('div','','promo-viewer');
 if(ready)body.append(monitor);
 const concept=make('p',result.concept||''),visuals=make('p','','mf-time');
 function describeScenes(){
  // A comparison keeps the same headline in both drawings.
  if(!p.promo.footage)concept.textContent=p.promo.scenes.map(s=>s.headline)
   .filter((line,i,lines)=>line&&line!==lines[i-1]).join(' → ');
  const kinds=new Set(p.promo.scenes.map(s=>s.kind));
  const spatial=kinds.has('wind3d')||kinds.has('daylight3d');
  visuals.textContent=['gsap',...(spatial?['three']:[]),...kinds].map(labelOf).join(' · ');
 }
 if(ready||result.concept||modules.length){
  body.append(make('h3',t('Görsel fikir','Visual concept')));
  if(ready)describeScenes();
  else visuals.textContent=modules.map(labelOf).join(' · ');
  if(concept.textContent)body.append(concept);
  if(visuals.textContent)body.append(visuals);
 }
 if(!ready){
  body.append(make('h3',t('Üretim için eksikler','Before you can export')));
  if(!blockers.length)body.append(make('p',t('Kullanılabilir bir HyperFrames projesi oluşturulamadı.','No usable HyperFrames project was returned.'),'mf-warning'));
  for(const issue of blockers)body.append(make('p',issue,'mf-warning'));
 }
 if(suggestions.length){
  const list=make('ul');
  for(const note of suggestions)list.append(make('li',note));
  body.append(make('h3',t('Öneriler','Suggestions')),list);
 }
 const back=button(t('Fikri düzenle','Edit brief'),()=>{modal.close();$('prompt').focus()});
 if(!ready){body.append(toolSummary(result.toolPlan),back);return}

 const editor=make('div','','promo-editor');
 while(monitor.nextSibling)editor.append(monitor.nextSibling);
 const split=make('div','','promo-workspace');
 split.append(monitor,editor);body.append(split);
 const refresh=previewReady?promoPreview(monitor,p,t,labelOf):()=>{};
 if(!previewReady)monitor.append(make('p',t('Önizleme için eksik araçları kontrol et.','Check missing tools for the preview.'),'mf-warning'));
 refresh(0);
 const review=make('div');
 review.id='promo-tools';
 review.append(toolSummary(result.toolPlan));
 editor.append(review);
 editor.append(make('h3',t('Sahneleri düzenle','Edit scenes')));
 const grid=make('div','','mf-shots promo-scenes'),inputs=[];
 const styles=make('div','','promo-style'),pace=make('select'),speed=make('label',t('Hareket','Motion'));
 const controls=[pace];
 for(const [value,label] of [['minimal',t('Sakin','Subtle')],['smooth',t('Akıcı','Smooth')],['kinetic',t('Dinamik','Kinetic')]])
  pace.add(new Option(label,value));
 // Never carry approval across edits, including changes from flat to 3D.
 const change=(index,pose)=>{review.replaceChildren();refresh(index,pose);status.textContent='';output.replaceChildren()};
 pace.value=p.motion;pace.onchange=()=>{p.motion=pace.value;change()};
 speed.append(pace);styles.append(speed);
 for(const [key,label] of [['background',t('Zemin','Paper')],['ink',t('Yazı','Ink')],['accent',t('Vurgu','Accent')]]){
  const wrap=make('label',label),input=make('input');
  input.type='color';input.value=p[key];input.oninput=()=>{p[key]=input.value;change()};
  controls.push(input);wrap.append(input);styles.append(wrap);
 }
 if(!p.promo.footage)editor.append(styles);
 for(const [index,scene] of p.promo.scenes.entries()){
  const card=make('article','','mf-shot'),num=String(index+1).padStart(2,'0');
  const clock=make('div',num+'  /  '+seconds.format(scene.start)+'–'+seconds.format(scene.end)+' s','mf-time');
  card.append(clock);
  const camera=cameraEditor(scene,num,key=>change(index,key),key=>refresh(index,key));
  const lighting=environmentEditor(scene,num,()=>change(index));
  if(!p.promo.footage&&!scene.values){
   const kind=make('select');
   kind.setAttribute('aria-label',num+' · '+t('Görsel','Visual'));
   for(const tag of ['wind','wind3d','daylight','daylight3d','flow','type','close'])kind.add(new Option(labelOf(tag),tag));
   kind.value=scene.kind;kind.onchange=()=>{scene.kind=kind.value;camera.sync();lighting.sync();describeScenes();change(index)};
   controls.push(kind);card.append(kind);
  }else clock.textContent+=' · '+labelOf(scene.kind);
  if(scene.values?.length)card.append(make('p',scene.values.map(v=>v.label+'  '+v.value).join(' · ')));
  for(const [key,label,max] of [['headline',t('Başlık','Headline'),70],['detail',t('Ayrıntı','Detail'),110]]){
   const wrap=make('label',label),input=make(key==='headline'?'input':'textarea');
   input.setAttribute('aria-label',num+' · '+label);
   input.name=key;input.maxLength=max;input.required=key==='headline';input.value=scene[key]||'';
   if(key==='detail')input.rows=2;
   input.oninput=()=>{
    input.setCustomValidity(input.required&&!input.value.trim()?t('Sahne başlığı gerekli.','Add a headline.'):'');
    scene[key]=input.value.trim().replace(/[\r\n\t]+/g,' ');
    if(index===0)p[key==='headline'?'title':'subtitle']=scene[key];
    if(scene.kind==='close'&&key==='headline')p.endcard=scene[key].length<=48?scene[key]:'';
    if(key==='headline')describeScenes();
    change(index);
   };
   input.onfocus=()=>refresh(index);
   inputs.push(input);wrap.append(input);card.append(wrap);
  }
  controls.push(camera.group,lighting.group);card.append(camera.group,lighting.group);grid.append(card);
 }
 const actions=make('div','','mf-actions'),status=make('p'),output=make('div');
 status.setAttribute('role','status');
 const valid=()=>{
  if(!inputs.every(input=>input.reportValidity()))return false;
  const tooLong=p.promo.scenes.findIndex(s=>s.headline.length+s.detail.length>26*(s.end-s.start));
  if(tooLong<0)return true;
  inputs[2*tooLong].focus();
  status.textContent=t('Sahne '+(tooLong+1)+' için metni kısalt veya süreyi uzat.','Shorten the copy or extend scene '+(tooLong+1)+'.');
  return false;
 };
 const source=button(t('Projeyi indir ↓','Download project ↓'),()=>{
  if(!valid())return;
  const a=make('a'),url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}));
  a.href=url;a.download=p.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 });
 const language=tr?'tr':'en';
 const render=button(t('Araçları incele →','Review tools →'),async()=>{
  if(!valid())return;
  review.replaceChildren();
  const snapshot=JSON.stringify(p);
  const plan=await api('tool-review',{project:p,language});
  if(!modal.open||!review.isConnected||snapshot!==JSON.stringify(p))return;
  const panel=toolSummary(plan);
  panel.open=true;
  review.append(panel);
  if(plan.canProceed&&plan.reviewId&&plan.tools?.length){
   if(plan.question)review.append(make('p',plan.question));
   const accept=button(t('Araçları onayla ve MP4 üret','Approve tools and export MP4'),async()=>{
    if(!accept.isConnected||snapshot!==JSON.stringify(p)||!valid())return;
    review.replaceChildren();
    await exportMovie(plan.reviewId);
   },'hot');
   accept.id='approve-promo';
   review.append(accept);
  }
  review.scrollIntoView({block:'nearest'});
 },'hot');
 async function exportMovie(reviewId){
  const locked=[...inputs,...controls,back,source,render];
  for(const el of locked)el.disabled=true;
  status.textContent=t('Bu bilgisayarda MP4 üretiliyor. Sonucu Çıktılar bölümünde de bulabilirsin.',
   'Exporting locally. The finished MP4 will also appear in Exports.');
  status.scrollIntoView({block:'nearest'});
  try{
   const file=await api('render-approved',{project:p,language,reviewId});
   if(!file.ok||!file.url||!file.qa)throw Error(t('MP4 doğrulanamadı.','Could not verify the MP4.'));
   status.textContent=t('MP4 hazır. Metinleri ve sesleri paylaşmadan önce kontrol et.',
    'MP4 ready. Review text and audio before sharing.');
   output.replaceChildren(download({...file,title:p.title}));
   output.scrollIntoView({block:'nearest'});
  }catch(error){status.textContent='';throw error}
  finally{for(const el of locked)el.disabled=false}
 }
 source.id='promo-download';render.id='promo-render';
 actions.append(back,source,render);editor.append(grid);monitor.append(actions,status,output);
}
async function plan(saved){
 if(!$('duration').reportValidity())return;
 const text=$('prompt').value.trim();
 if(!text){$('prompt').focus();throw Error(t('Bir fikir yaz veya örnek istemi kullan.','Enter a brief or use the sample.'))}
 if(mode==='story'&&defaultWorld&&['pavilion','kepler'].includes($('world').value)&&/\b(?:tan[ıi]t[ıi]m|promo(?:tional)?\b|hyperframes\b)/iu.test(text)){
  open(t('Tanıtım mı hazırlıyorsun?','Making a promo?'));
  body.append(make('p',t('Tanıtım seçeneği metnini hareketli grafiklere dönüştürür. Sahne kur seçeneği hazır görselleri kullanır.',
   'Promo turns your brief into motion graphics. Direct a scene uses the selected sample artwork.')),
   button(t('Tanıtım planını göster','Preview promo'),()=>{modal.close();selectMode('promo');return plan()},'hot'),
   button(t('Seçili sahneyle devam et','Continue with selected scene'),()=>{defaultWorld=false;return plan()},'link'));
  return;
 }
 const request={prompt:text,mode,aspect:$('aspect').value,language:tr?'tr':'en',world:mode==='film'||mode==='auto'?'none':$('world').value};
 if(mode==='promo'){
  request.world='none';
  const copy=promoOptions();if(!copy)return;
  if(Object.keys(copy).length)request.promo=copy;
 }
 if(request.world.startsWith('ref-')){
  const r=lib.stories.find(s=>s.revision===request.world.slice(4));request.world=r.world;request.base={id:r.id,revision:r.revision};
 }
 if($('duration').value)request.duration=+$('duration').value;
 if(mode!=='auto'&&mode!=='promo'&&$('format').value!=='auto')request.format=$('format').value;
 if(mode!=='auto'){
  if($('resolution').value!=='auto')request.resolution=$('resolution').value;
  if($('fps').value!=='auto')request.fps=+$('fps').value;
 }
 const result=await api('brief',request);
 if(result.toolPlan?.claims?.status==='needs_evidence'){
  open(t('İddiayı kontrol edin','Review the claim'));
  body.append(toolSummary(result.toolPlan));
  for(const item of result.toolPlan.claims.findings.slice(0,8)){
   body.append(make('p',item.reason+' · '+item.text.slice(0,240),'mf-warning'));
  }
  return;
 }
 const route=result.mode||mode;
 if(route==='promo')return promoPanel(result);
 if(route==='ai'&&saved?.scenes){
  const p=result.settings;
  if(saved.scenes.length!==p.scenes.length||p.scenes.some((s,i)=>s.start!==saved.scenes[i].start||s.end!==saved.scenes[i].end))
   throw Error(t('Zaman çizelgesi değişti. Metni kontrol edip yeni plan oluştur.','Timing changed. Check the brief and create a new plan.'));
  p.warnings.push(t('İçe aktarılan istemleri, seçili evreni ve yerel MP4 kaynaklarını kontrol et.','Review imported prompts, the selected world and any local MP4 sources.'));
  p.scenes.forEach((s,i)=>{s.prompt=saved.scenes[i].prompt;s.imported=true});
 }
 open(t('Üretim planı','Production plan'));
 if(route==='ai'){
  body.append(toolSummary(result.toolPlan,t('Önerilen yerel araçlar','Suggested local tools')));
  modal.classList.add('mf-wide');
  return production(result,{api,session,t,modal,body,make,link,frames,download,close:$('close')});
 }
 else{
  if(route==='story'){
   const e=result.episode;
   body.append(make('p',e.width+' × '+e.height+' · '+e.duration+' s · '+e.fps+' fps · '+result.format.toUpperCase()+'\n'+t('Kilitli evren ','Locked world ')+result.world.slice(0,12)+'\n'+result.sourceNames.join('  ·  ')));
   const motion=(result.motions||[]).map(m=>[m.name,m.hold&&t('Sabit','Hold'),
    m.direction===-1?t('Sola','Left'):m.direction===1?t('Sağa','Right'):'',
    m.vertical===-1?t('Yukarı','Up'):m.vertical===1?t('Aşağı','Down'):'',
    m.jump&&t('Sıçrama','Jump'),m.zoom===1?t('Yakınlaş','Push in'):m.zoom===-1?t('Uzaklaş','Pull back'):''].filter(Boolean).join(' '));
   if(result.title)motion.push(result.title);
   body.append(make('p',(motion.join(' · ')||t('Mevcut hareketler korunur.','Existing motion is preserved.'))+'\n'+t('Düzenleyicide yeni bir bölüm açılır. Kaynak çizimlerin kimliği sabit kalır. Tanınmayan eylemler otomatik üretilmez.','Opens a new episode. Source art stays locked. Unrecognized actions are not generated.')));
  }else{
   const p=result.settings;
   const bounds=p.cuts?p.cuts.map(c=>c.start+'–'+c.end+' s').join(' → '):t('Başlangıç ','Start ')+p.start+' s';
   body.append(make('p',[bounds+' · '+(p.duration?t('Süre ','Length ')+p.duration+' s':t('dosya sonuna kadar','to end')),p.aspects?p.aspects.length+t(' dosya · ',' files · ')+p.aspects.join(' + '):p.aspect,p.size&&p.size+'p',p.fps&&p.fps+' fps',
    p.speed+'×',p.look,p.fade&&t('Kararma','Fade'),p.normalize&&t('Ses dengeleme','Normalize audio'),p.volume===0&&t('Sessiz','Muted'),p.format.toUpperCase(),p.title].filter(Boolean).join(' · ')));
  }
  body.append(toolSummary(result.toolPlan));
  if(route==='film'){
   const {captions,narration}=result.toolPlan||{};
   if(captions?.requiresTranscription)body.append(make('p',captions.note));
   if(narration?.tool==='draft_narration')body.append(make('p',narration.note));
   if(captions?.requiresTranscription||narration?.tool==='draft_narration')
    body.append(link(t('Kayıtlı bir çıktıyı aç →','Open a saved export →'),'/finish'));
  }
  if(result.toolPlan?.canProceed){
   body.append(button(route==='film'?t('Araçları onayla ve video seç →','Approve tools and choose footage →'):
    t('Araçları onayla ve sahneyi aç →','Approve tools and open scene →'),()=>launch(result),'hot'));
  }
 }
 body.append(make('h3',t('Çekim önerileri','Suggested coverage')));
 const tips=make('ul');
 for(const s of result.suggestions)tips.append(make('li',s));
 body.append(tips,button(t('Planı metin olarak indir ↓','Download plan as text ↓'),()=>{
  const lines=['Motion Foundry · '+result.reviewed,body.querySelector('textarea')?.value||text,body.querySelector('p').innerText,'',...result.suggestions];
  if(result.world)lines.push('','SHA-256 · '+result.world);
  for(const c of result.cards)lines.push('',c.title,c.rule,...c.steps.map(step=>'[ ] '+step),c.check,...c.sources);
  const a=make('a'),url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
  a.href=url;a.download='Motion-Foundry-'+result.mode+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
 }));
 body.append(make('h3',t('Bu iş için kontroller','Review for this project')));
 for(const c of result.cards)body.append(card(c));
}
function selectMode(id){
 if(id===mode)return;
 const returning=mode==='promo';
 if(id==='promo'){
  previousSettings={mode,format:$('format').value,aspect:$('aspect').value,duration:$('duration').value,
   resolution:$('resolution').value,fps:$('fps').value};
  if(+$('duration').value>120)$('duration').value='';
 }
 const from=returning?previousSettings.mode:mode;
 const prev=$('world').value;
 const ref=prev.startsWith('ref-')?lib.stories.find(s=>s.revision===prev.slice(4)):null;
 if(id==='ai'&&['pavilion','kepler'].includes(prev)&&(from==='story'||from==='auto'))$('world').selectedIndex=-1;
 if(returning)$('format').value=previousSettings.format;
 if(from==='ai'&&id!=='ai')$('format').value='auto';
 mode=id;sync();
 if(returning){
  for(const key of ['aspect','duration','resolution','fps']){
   const value=previousSettings[key];
   if(key==='duration'||[...$(key).options].some(o=>o.value===value))$(key).value=value;
  }
 }
 if(id==='ai'&&ref)$('world').value=ref.world===lib.demo?'kepler':ref.world===lib.pavilion?.world?'pavilion':ref.world;
}
async function start(){
 [session,guide,lib]=await Promise.all([api('session'),api('cinema'),api('library')]);
 $('format').prepend(new Option('Auto','auto'));$('format').value='auto';
 $('lang').onclick=()=>{tr=!tr;try{localStorage.setItem('mf.lang',tr?'tr':'en')}catch{}labels()};
 for(const id of ['auto','promo','story','film','ai'])$(id).onclick=()=>{if(!working)selectMode(id)};
 $('world').onchange=()=>{defaultWorld=false;$('prompt').placeholder=example($('world').value)};
 $('importPlan').onclick=()=>$('planFile').click();
 $('promo-load').onclick=()=>$('promo-file').click();
 $('promo-add').onclick=()=>$('promo-source').click();
 $('promo-footage').oninput=()=>{$('promo-source-state').textContent=''};
 $('promo-source').onchange=task(async()=>{
  const input=$('promo-source'),file=input.files[0];input.value='';
  if(!file)return;
  if(!/\.mp4$/i.test(file.name)||file.size>512*1024*1024)
   throw Error(t('512 MB veya daha küçük MP4 seç.','Choose an MP4 up to 512 MB.'));
  const note=$('promo-source-state');
  $('promo-footage').value='';
  note.textContent=t('Yerel video kontrol ediliyor…','Checking the local video…');
  try{
   const response=await fetch('/api/promo-source',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Motion-Token':session.token},body:file});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'MP4');
   $('promo-footage').value=data.id;
   note.textContent=file.name+' · '+data.width+' × '+data.height+' · '+data.duration.toFixed(2)+' s · '+(data.audio?t('Sesli','Sound'):t('Sessiz','Silent'));
  }catch(e){note.textContent=t('Video eklenemedi.','Could not add video.');throw e}
 });
 $('promo-file').onchange=task(async()=>{
  const input=$('promo-file'),file=input.files[0];input.value='';
  if(!file)return;
  if(file.size>256*1024)throw Error(t('En fazla 256 KB boyutunda bir JSON seç.','Choose a JSON up to 256 KB.'));
  const data=JSON.parse(await file.text());
  if(data.promo?.scenes)await promoPanel(await api('promo-review',data));
  else if(data.mode==='promo')await promoPanel(await api('brief',data));
  else throw Error(t('Bir tanıtım projesi seç.','Choose a promo project.'));
 });
 $('planFile').onchange=task(async()=>{
  const input=$('planFile'),file=input.files[0];input.value='';
  if(file)await loadBoard(file);
 });
 $('prompt').oninput=count;
 $('idea').onclick=()=>{$('prompt').value=example($('world').value);count();$('prompt').focus()};
 $('voice').hidden=true;$('speak').onclick=voice;$('help').onclick=help;
 $('plan').onclick=task(()=>plan());$('knowledge').onclick=$('all').onclick=()=>library();
 $('exports').onclick=task(exportsPanel);
 $('capacity').onclick=task(capacityPanel);
 $('prev').onclick=()=>{page--;showSample().catch(fail)};
 $('next').onclick=()=>{page++;showSample().catch(fail)};
 $('open-sample').onclick=task(async()=>{
  pauseSample();
  if(sampleId==='winter'){
   return launch(await api('brief',{mode:'story',world:'winter',language:tr?'tr':'en',prompt:t('Kışın izinde 15 saniye belgesel','Tracks in winter 15 second documentary')}));
  }
  location.assign('/stories?sample='+sampleId);
 });
 $('poster').onclick=()=>sampleId==='winter'?$('open-sample').click():toggleSample();
 $('close').onclick=()=>modal.close();$('warning').onclick=()=>$('warning').hidden=true;
 labels();
 const params=new URLSearchParams(location.search);
 if(params.get('mode')==='promo'){
  selectMode('promo');
  const take=params.get('take'),profile=params.get('profile');
  if(take&&/^\d{8}T\d{9}Z-[a-z][a-z0-9-]+$/.test(take)){
   const {project}=await (await fetch('/exports/'+take+'/report.json')).json();
   if(project?.promo)await promoPanel(await api('promo-review',project));
  }else if(profile){
   const p=(await api('state')).profiles.find(x=>x.id===profile);
   if(p?.promo)await promoPanel(await api('promo-review',p));
  }
 }
}
start().catch(fail);
