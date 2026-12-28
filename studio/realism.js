import {layers,atTime,createPlayer} from '/realism-art.js';
const $=id=>document.getElementById(id);
let tr=navigator.language.startsWith('tr');
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const words={
 accelerate:['Dışa aktarırken GPU hızlandırmayı dene','Try GPU acceleration for export'],
 title:['3B ışık ve malzeme','3D light and materials'],film:['Video düzenle ↗','Edit footage ↗'],
 play:['Oynat','Play'],effects:['Görsel katmanlar','Visual layers'],off:['Tümünü kapat','Disable all'],
 aspect:['Kadraj','Frame'],size:['Kısa kenar','Short edge'],seconds:['Süre (sn)','Seconds'],
 render:['MP4 oluştur','Render MP4'],blend:['.blend oluştur','Create .blend'],
 tip:['Aynı karede farkı görmek için katmanları açıp kapatın. Su, dağlar ve ışık yerel olarak hesaplanır. Sahne temsili bir mimari çalışmadır.',
  'Toggle layers to compare the same frame. Water, mountains and light are generated locally. This scene is an architectural illustration.'],
 build:['Katmanları sırayla ekle','Build up layers over time'],
 blendTip:['Kemerli bir kıyı galerisi, hareketli deniz ve kamera içeren ayrı bir Blender sahnesi. Kadrajı ve süreyi kullanır. WebGL katmanları aktarılmaz.',
  'A separate Blender design with a vaulted gallery, animated sea and camera. Uses your framing and duration. WebGL effects stay in the browser scene.']
};
let scene,session,playing=false,request=0,previous=0,rendering=false;
function labels(){
 document.documentElement.lang=tr?'tr':'en';
 $('lang').textContent=t('EN','TR');
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(...words[el.dataset.t]);
 $('time').setAttribute('aria-label',t('Oynatma konumu','Playhead'));
 $('preview').setAttribute('aria-label',t('Gün batımında yansıma havuzlu pavyon','Pavilion and reflecting pool at sunset'));
 for(const [key,name,en] of layers){
  $(key).parentElement.querySelector('.label').textContent=t(name,en);
  $(key).parentElement.title=en;
 }
 $('blenderHelp').textContent=session?.blender?'':t('Blender 4.5 LTS için BLENDER_PATH ayarını kontrol edin.','Check BLENDER_PATH for Blender 4.5 LTS.');
}
function settings(){
 const [x,y]=$('aspect').value.split(':').map(Number),s=Number($('size').value);
 const side=v=>Math.round(s*v/2)*2;
 return {width:side(Math.max(1,x/y)),height:side(Math.max(1,y/x)),fps:24,duration:Number($('duration').value),
  ...($('accelerate').checked?{accelerate:true}:{}),mode:$('build').checked?'build':'custom',effects:Object.fromEntries(layers.map(([key])=>[key,$(key).checked]))};
}
function paint(){
 const p=settings(),time=Number($('time').value);
 const list=atTime(p,time);
 const active=layers.filter(([key])=>list[key]);
 const last=active.at(-1);
 $('current').textContent=active.length+' / '+layers.length+(p.mode==='build'&&last?' · '+last[tr?1:2]:'');
 $('stamp').textContent=time.toFixed(2)+' / '+p.duration+' s';
 $('play').textContent=playing?t('Durdur','Pause'):t(...words.play);
 $('toggle').textContent=Object.values(p.effects).every(Boolean)?t(...words.off):t('Tümünü aç','Enable all');
 $('sizeHint').textContent=p.width+' × '+p.height+' · 24 fps · '+t('Sessiz · Yerel H.264','Silent · Local H.264');
 for(const [key] of layers)$(key).parentElement.classList.toggle('active',p.mode==='build'&&list[key]);
 scene?.draw(time,p);
}
function pause(){
 cancelAnimationFrame(request);playing=false;previous=0;
}
function tick(now){
 if(!playing)return;
 const time=Number($('time').value);
 if(previous)$('time').value=(time+(now-previous)/1000)%Number($('duration').value);
 previous=now;paint();request=requestAnimationFrame(tick);
}
function resize(){
 const p=settings(),canvas=$('preview');
 scene?.dispose();scene=null;
 canvas.width=p.width>p.height?960:Math.round(660*p.width/p.height);
 canvas.height=p.width>p.height?540:660;
 scene=createPlayer(canvas);
 paint();
}
function message(text,error=false){
 $('status').classList.toggle('error',error);
 $('status').textContent=text;
}
function lock(value){
 rendering=value;
 $('controls').disabled=$('delivery').disabled=value||!scene;
 $('blend').disabled=value||!session?.blender;
 $('accelerate').disabled=$('lang').disabled=$('play').disabled=$('time').disabled=value;
}
async function produce(blend){
 if(rendering||!session)return;
 pause();paint();lock(true);
 const p=settings(),ext=blend?'blend':'mp4';
 const pending=t('Hazırlanıyor…','Preparing…');
 message(pending);
 const timer=setInterval(async()=>{
  try{
   const state=await (await fetch('/api/status')).json();
   if(rendering&&state.stage)message(pending+' '+state.stage);
  }catch{}
 },1000);
 try{
  const response=await fetch(blend?'/api/pavilion-blend':'/api/realism',{method:'POST',
   headers:{'Content-Type':'application/json','X-Motion-Token':session.token},
   body:JSON.stringify(blend?{width:p.width,height:p.height,duration:p.duration,fps:p.fps}:p)});
  const r=await response.json();
  if(!response.ok||!r.qa||!r.url?.startsWith('/exports/'))throw Error(r.error||'Export failed');
  const link=document.createElement('a');link.href=r.url;link.download=(blend?'Pavilion':'Solstice')+'-'+r.id+'.'+ext;
  link.textContent=ext.toUpperCase()+' · '+p.width+' × '+p.height+' · '+p.duration+' s ↓';
  $('results').prepend(link);
  message(blend?t('Düzenlenebilir sahne hazır.','Editable scene ready.'):r.qa.frames+t(' kare doğrulandı.',' frames verified.'));
 }catch(e){message(e.message,true)}
 finally{clearInterval(timer);lock(false)}
}
for(const [i,[key]] of layers.entries()){
 const label=document.createElement('label'),num=document.createElement('span'),name=document.createElement('span'),input=document.createElement('input');
 num.className='number';num.textContent=String(i+1).padStart(2,'0');name.className='label';
 input.type='checkbox';input.id=key;input.checked=true;
 label.append(num,name,input);$('layers').append(label);
}
$('controls').onchange=paint;
$('toggle').onclick=()=>{
 const enable=layers.some(([k])=>!$(k).checked);
 for(const [k] of layers)$(k).checked=enable;
 paint();
};
$('play').onclick=()=>{
 if(playing){pause();paint()}
 else{playing=true;request=requestAnimationFrame(tick)}
};
$('time').oninput=()=>{pause();paint()};
$('aspect').onchange=()=>{pause();resize()};
$('size').onchange=paint;
$('duration').onchange=()=>{
 pause();const time=$('time'),ratio=time.value/time.max;
 time.max=$('duration').value;time.value=ratio*time.max;paint();
};
$('lang').onclick=()=>{tr=!tr;try{localStorage.setItem('mf.lang',t('tr','en'))}catch{}labels();paint()};
$('render').onclick=()=>produce(false);
$('blend').onclick=()=>produce(true);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();paint()}});
labels();lock(true);
$('wait').textContent=t('Sahne yükleniyor…','Loading scene…');
try{
 session=await (await fetch('/api/session')).json();
 $('state').classList.toggle('ok',session.blender);
 labels();resize();$('wait').hidden=true;
}catch(e){$('wait').textContent=t('WebGL 2 ve Studio bağlantısını kontrol edin.','Check WebGL 2 and your Studio connection.');message(e.message,true)}
finally{lock(false)}
