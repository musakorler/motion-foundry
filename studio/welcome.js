const $=id=>document.getElementById(id);
const make=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
const modal=$('panel'),body=$('body');
let tr=navigator.language.startsWith('tr'),mode='story',page=0,working=false,recognizer;
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const docs='https://github.com/musakorler/motion-foundry/blob/main/docs/';
let session,lib,guide;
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
 $('title').textContent=title;$('error').textContent='';body.replaceChildren();if(!modal.open)modal.showModal();modal.scrollTop=0;
}
async function api(path,data){
 const response=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Motion-Token':session.token},body:JSON.stringify(data)});
 const value=await response.json();
 if(!response.ok)throw Error(value.error||'Request failed');
 return value;
}
function example(w){
 if(mode==='film')return t('Videomu 8 saniyeye kes, dikey kadraj, belgesel tonu. Sesi dengele. Başlık “Günün ilk ışığı”.','Trim my video to 8 seconds, portrait, documentary look. Normalize audio. Title “First light”.');
 if(mode==='ai')return t('Gün doğumunda sis içindeki bir dağ gölü. Belgesel gerçekçiliği, suya yakın yavaş ileri kamera hareketi, sazların sesi. 8 saniye.','Sunrise over a misty mountain lake. Documentary realism, slow push in at water level, reeds rustling. 8 seconds.');
 if(w==='winter')return t('Yellowstone’da 15 saniyelik sinematik belgesel. Geniş plandan ayrıntıya geç, başlık “Kışın izinde”.','A 15 second cinematic Yellowstone documentary. Move from wide shot to detail, title “Tracks in winter”.');
 return t('Mira sağa doğru yavaşça hareket etsin. 8 saniye, yatay, müzikli. Başlık “Yeni bir sinyal”.','Move Mira slowly to the right. 8 seconds, landscape with music. Title “Another signal”.');
}
function showSample(){
 $('frame').src=page?'/winter.jpg':'/kepler.jpg';
 $('pages').textContent=page?'02 / 02':'01 / 02';
 $('sampleTitle').textContent=page?t('Kışın izinde','Tracks in winter'):t('Kepler · İlk sinyal','Kepler · First signal');
 $('desc').textContent=page?'15 s  ·  Yellowstone  /  NPS · Neal Herbert':t('6 sn  ·  Karakter animasyonu','6 s  ·  Character animation');
 $('poster').setAttribute('aria-label',t('Örneği aç','Open example')+' · '+$('sampleTitle').textContent);
}
function sync(){
 for(const id of ['story','film','ai'])$(id).setAttribute('aria-pressed',String(id===mode));
 $('local').textContent=mode==='ai'?t('İSTEĞE BAĞLI BULUT ÜRETİMİ','OPTIONAL CLOUD GENERATION'):t('YEREL STÜDYO','LOCAL STUDIO');
 $('cast').hidden=mode==='film';$('fields').classList.toggle('simple',mode==='film');
 $('format').disabled=mode==='ai';if(mode==='ai')$('format').value='mp4';
 $('duration').max=mode==='ai'?15:mode==='film'?600:120;
 $('duration').placeholder=t('Otomatik','Auto');
 const options=mode==='ai'?['16:9','9:16']:['16:9','9:16','1:1','4:5','2.39:1'];
 const ratio=$('aspect').value;
 $('aspect').replaceChildren(new Option(t('Otomatik','Auto'),'auto'),...options.map(r=>new Option(r,r)));
 if(options.includes(ratio))$('aspect').value=ratio;
 const world=$('world').value;
 $('world').replaceChildren();
 if(mode==='ai')$('world').add(new Option(t('Referanssız','No references'),'none'));
 $('world').add(new Option('Kepler','kepler'));
 $('world').add(new Option('Yellowstone','winter'));
 for(const w of lib.worlds)if(w.hash!==lib.demo)$('world').add(new Option(w.name+' · '+w.hash.slice(0,6),w.hash));
 if(mode==='story')for(const r of lib.stories)$('world').add(new Option('↳ '+r.title+' · '+r.revision.slice(0,5),'ref-'+r.revision));
 if([...$('world').options].some(o=>o.value===world))$('world').value=world;
 $('details').textContent=mode==='film'?t('Sonraki adımda video dosyanızı seçin. Kesme, hız, renk, başlık ve kaynak sesi ayarlanabilir.','Select your file next. Adjust the cut, speed, color, title and original audio.'):
  mode==='ai'?t('Gemini Omni · 3–15 sn. Ücretli API anahtarı gerekir. Önce istemi ve referansları yerelde inceleyin.','Gemini Omni · 3–15 s. Requires a paid API key. Review prompt and references locally first.'):
  t('Yerel kurgu. Hazır kaynaklara yön, yakınlaşma, süre ve tırnak içindeki başlığı uygular. Yeni nesne çizmez.','Local editing applies direction, zoom, timing and a quoted title to existing sources. It cannot draw new subjects.');
 $('direct').href=mode==='film'?'/film':'/stories?new=world';
 $('direct').textContent=mode==='film'?t('Doğrudan video seç ↗','Choose a video ↗'):t('Kendi evrenimi oluştur ↗','Create my world ↗');
 $('prompt').placeholder=example($('world').value);
}
function labels(){
 $('format').options[0].text=t('Otomatik','Auto');
 document.documentElement.lang=tr?'tr':'en';
 const words={
  heading:t('Ne çekmek istiyorsun?','What do you want to make?'),knowledge:t('Sinema rehberi','Field guide'),exports:t('Çıktılar','Exports'),help:t('İlk adımlar','First steps'),lang:t('EN','TR'),
  story:t('Sahne kur','Direct a scene'),film:t('Video düzenle','Edit a video'),ai:t('Yapay zekâ','Generate with AI'),
  question:t('Fikrini yaz veya söyle','Write or dictate your idea'),speak:t('● Konuş','● Dictate'),idea:t('Örnek istemi kullan','Use example'),source:t('Evren veya bölüm','World or episode'),ratio:t('Kadraj','Aspect'),length:t('Süre (sn)','Seconds'),type:t('Çıktı','Format'),
  plan:t('Planı göster →','Preview plan →'),try:t('Bir örnekle başla','Start with a sample'),learn:t('Çekimden önce','Before the shoot'),all:t('Tüm rehber ↗','All topics ↗'),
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
 showSample();sync();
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
 t('Örnek görseline bas. Kepler karakter animasyonunu, Yellowstone gerçek doğa çekimlerini açar.','Click a sample to open the Kepler animation or Yellowstone wildlife footage.'),
 t('Yeni bir bölüm için Sahne kur alanına bir yön, süre ve tırnak içinde başlık yaz. Önceki bölümünü seç. Planı göster ile kullanılan kaynakları doğrula.','In Direct a scene, select a saved episode. Type a direction, duration and quoted title. Preview the plan to verify its sources.'),
 t('Zaman çizelgesinde düzenle, oynat ve Üret ile kaydet. Çıktılar bölümünden videonu indir.','Edit and play the timeline. Export, then download in Exports.'),
 t('Kendi videonu kesmek için Video düzenle ile bir dosya seç. Yeni görüntü üretimi isteğe bağlı ve ücretlidir.','To trim your own footage use Edit a video. New AI footage requires a separate paid service.')])list.append(make('li',s));
 body.append(list,link(t('Hızlı başlangıç ↗','Getting started ↗'),docs+(tr?'first.tr.md':'first.md')),link(t('Video düzenleme ↗','Edit film ↗'),docs+(tr?'film.tr.md':'film.md')),link(t('Devamlılık ↗','Continuity ↗'),docs+(tr?'stories.tr.md':'stories.md')));
}
function download(r){
 const row=make('div','','row');row.append(make('strong',r.title||r.id));
 const info=r.qa||r,format=r.url.split('.').pop();
 row.append(make('small',format.toUpperCase()+' · '+info.width+' × '+info.height+' · '+Number(info.duration).toFixed(2)+' s · '+(info.bytes/1048576).toFixed(1)+' MiB'));
 const tools=make('div','','down'),save=link(t('İndir ↓','Download ↓'),r.url);
 save.download=r.id+'.'+format;tools.append(save);
 if(format!=='mov'){const view=link(t('İzle','Watch'),r.url);view.target='_blank';view.rel='noopener';tools.append(view)}
 const sel=make('select');sel.setAttribute('aria-label','Format');
 for(const ext of ['mp4','webm','mov'])if(ext!==format)sel.add(new Option(ext==='mov'?'MOV · ProRes':ext.toUpperCase(),ext));
 tools.append(sel,button(t('Dönüştür','Convert'),async e=>{
  const el=e.currentTarget;el.textContent='…';
  try{row.after(download(await api('convert',{id:r.id,format:sel.value})))}finally{el.textContent=t('Dönüştür','Convert')}
 }));
 row.append(tools);
 return row;
}
async function exportsPanel(){
 open(t('Son çıktılar','Recent exports'));
 const items=await api('deliveries');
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
 rec.onresult=e=>{const el=$('prompt');el.value=(el.value+' '+e.results[0][0].transcript).trim().slice(0,1600);box.textContent=t('Metni kontrol et.','Review your transcript.')};
 rec.onerror=()=>{box.textContent=fallback};
 rec.onend=()=>{recognizer=null;$('speak').textContent=t('● Konuş','● Dictate')};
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
async function cloud(plan){
 const {settings:p}=plan;
 body.append(make('p','Gemini Omni · 720p · '+p.aspect+' · '+p.duration+' s · MP4'));
 const script=make('textarea','','script');script.value=p.prompt;script.rows=6;script.maxLength=5000;script.setAttribute('aria-label','Prompt');
 body.append(script);
 body.append(make('p',t('Seçtiğin referansların ilk kareleri ve üstteki metin Google’a iletilir. En fazla 6 kare. Yeni görüntüde birebir kimlik veya olgusal doğruluk garantisi yoktur.','Only selected first frames and the text above go to Google. Up to six frames. Verify identity and facts in the result.')));
 const refs=await frames(plan.world);
 const thumbs=make('div','','thumbs');
 for(const [i,r] of refs.entries()){
  const label=make('label'),img=make('img');img.src=r.image;img.alt=r.name;
  r.input=make('input');r.input.type='checkbox';r.input.checked=i<6;
  label.append(img,r.input,make('span',r.name));thumbs.append(label);
 }
 body.append(thumbs);
 body.append(link(t('Google API koşulları · 18+ profesyonel kullanım ↗','Google API terms · professional use, age 18+ ↗'),'https://aistudio.google.com/docs/terms'));
 body.append(link(t('Google model ve ücret bilgisi ↗','Google model and pricing ↗'),'https://ai.google.dev/gemini-api/docs/pricing'));
 if(!session.cloud){
  body.append(make('p',t('Bu kurulumda ücretli üretim kapalı. Kendi anahtarını MOTION_GEMINI_KEY ortam değişkeniyle tanımladıktan sonra Studio’yu yeniden başlat. Bu alana anahtar yazma.','Cloud generation is disabled. Set MOTION_GEMINI_KEY in your environment before starting Studio. Never paste a key here.')),
  link(t('Bağlantı adımları ↗','Connection instructions ↗'),docs+(tr?'first.tr.md':'first.md')));return;
 }
 const label=make('label','','check'),consent=make('input');consent.type='checkbox';
 label.append(consent,make('span',t('En az 18 yaşındayım. Google API koşullarına uygunum. İçeriği göndermeye yetkiliyim ve ücretli tek bir üretimi onaylıyorum.','I’m 18 or older and eligible under Google API terms. I have permission to send this content and approve one billable generation.')));
 const send=button(t('Ücretli video oluştur','Generate paid video'),async()=>{
  const chosen=refs.filter(r=>r.input.checked).map(r=>r.image);
  if(!consent.checked||chosen.length>6||(!chosen.length&&refs.length))throw Error(t('Onayı ve referans seçimini kontrol et.','Check approval and reference selection.'));
  if(!confirm(t('Seçilen içerik Google’a gönderilecek ve hesabına ücret yansıyabilir. Devam edilsin mi?','Send selected content to Google? Your account can be charged.')))return;
  consent.checked=false;send.textContent=t('Üretiliyor…','Generating…');
  try{
   const r=await api('generate',{...p,prompt:script.value,references:chosen,consent:'SEND_AND_PAY'});
   send.replaceWith(download(r));
  }finally{send.textContent=t('Ücretli video oluştur','Generate paid video')}
 },'hot');
 body.append(label,send);
}
async function launch(plan){
 if(plan.mode==='film'){
  sessionStorage.setItem('mf.filmPlan',JSON.stringify(plan.settings));location.assign('/film');return;
 }
 const saved=await api('story',plan.episode);
 location.assign('/stories?'+new URLSearchParams({id:saved.id,revision:saved.revision,format:plan.format}));
}
async function plan(){
 if(!$('duration').reportValidity())return;
 const text=$('prompt').value.trim();
 if(!text){$('prompt').focus();throw Error(t('Bir fikir yaz veya örnek istemi kullan.','Enter a brief or use the sample.'))}
 const request={prompt:text,mode,aspect:$('aspect').value,language:tr?'tr':'en',world:mode==='film'?'none':$('world').value};
 if(request.world.startsWith('ref-')){
  const r=lib.stories.find(s=>s.revision===request.world.slice(4));request.world=r.world;request.base={id:r.id,revision:r.revision};
 }
 if($('duration').value)request.duration=+$('duration').value;
 if($('format').value!=='auto')request.format=$('format').value;
 const result=await api('brief',request);
 open(t('Üretim planı','Production plan'));
 if(mode==='ai')await cloud(result);
 else{
  if(mode==='story'){
   const e=result.episode,ctl=result.controls;
   body.append(make('p',e.width+' × '+e.height+' · '+e.duration+' s · '+e.fps+' fps · '+result.format.toUpperCase()+'\n'+t('Kilitli evren ','Locked world ')+result.world.slice(0,12)+'\n'+result.sourceNames.join('  ·  ')));
   const motion=[ctl.direction===-1?t('Sola','Left'):ctl.direction===1?t('Sağa','Right'):'',ctl.zoom===1?t('Yakınlaş','Push in'):ctl.zoom===-1?t('Uzaklaş','Pull back'):'',result.title].filter(Boolean);
   body.append(make('p',(motion.join(' · ')||t('Mevcut hareketler korunur.','Existing motion is preserved.'))+'\n'+t('Düzenleyicide yeni bir bölüm açılır. Kaynak çizimlerin kimliği sabit kalır. Tanınmayan eylemler otomatik üretilmez.','Opens a new episode. Source art stays locked. Unrecognized actions are not generated.')));
  }else{
   const p=result.settings;
   body.append(make('p',[t('Başlangıç ','Start ')+p.start+' s · '+(p.duration?t('Süre ','Length ')+p.duration+' s':t('dosya sonuna kadar','to end')),p.aspect,p.speed+'×',p.look,p.format.toUpperCase(),p.title].filter(Boolean).join(' · ')));
  }
  body.append(button(mode==='film'?t('Videomu seç →','Choose my footage →'):t('Sahneyi aç →','Open scene →'),()=>launch(result),'hot'));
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
async function start(){
 [session,guide,lib]=await Promise.all([api('session'),api('cinema'),api('library')]);
 $('format').prepend(new Option('Auto','auto'));$('format').value='auto';
 $('lang').onclick=()=>{tr=!tr;try{localStorage.setItem('mf.lang',tr?'tr':'en')}catch{}labels()};
 for(const id of ['story','film','ai'])$(id).onclick=()=>{
  if(mode==='ai'&&id!=='ai')$('format').value='auto';
  mode=id;
  const prev=$('world').value;
  const ref=prev.startsWith('ref-')?lib.stories.find(s=>s.revision===prev.slice(4)):null;
  if(id==='ai'&&prev==='kepler'&&!$('prompt').value.trim())$('world').selectedIndex=-1;
  sync();
  if(id==='ai'&&ref)$('world').value=ref.world===lib.demo?'kepler':ref.world;
 };
 $('world').onchange=()=>{$('prompt').placeholder=example($('world').value)};
 $('idea').onclick=()=>{$('prompt').value=example($('world').value);$('prompt').focus()};
 $('voice').hidden=true;$('speak').onclick=voice;$('help').onclick=help;
 $('plan').onclick=task(plan);$('knowledge').onclick=$('all').onclick=()=>library();
 $('exports').onclick=task(exportsPanel);
 $('prev').onclick=$('next').onclick=()=>{page=1-page;showSample()};
 $('poster').onclick=task(async()=>{
  if(page===0){
   const e=structuredClone(lib.samples[0]);if(!e)throw Error('Sample unavailable');
   e.id='take-'+crypto.randomUUID().slice(0,12);
   await launch({episode:e,format:'mp4'});
  }else await launch(await api('brief',{mode:'story',world:'winter',language:tr?'tr':'en',prompt:t('Kışın izinde 15 saniye belgesel','Tracks in winter 15 second documentary')}));
 });
 $('close').onclick=()=>modal.close();$('warning').onclick=()=>$('warning').hidden=true;
 labels();
}
start().catch(fail);
