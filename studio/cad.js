'use strict';
const $=id=>document.getElementById(id);
let tr=navigator.language.startsWith('tr');
try{tr=(localStorage.getItem('mf.lang')|| (tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const strings={
 preview:['Kütle önizlemesi','Massing preview'],area:['Bina oturumu','Footprint'],height:['Toplam yükseklik','Total height'],dimensions:['Dış ölçüler · X × Y','Extents · X × Y'],
 title:['Plandan 3B modele','From plan to 3D'],intro:['Kapalı bir bina sınırı seçin. Her katta aynı dış hat kullanılır.','Choose one closed building outline. Each storey repeats the same footprint.'],
 pick:['Dosya seç','Choose file'],demo:['Örneği aç','Load example'],layer:['DXF katmanı','DXF layer'],units:['Çizim birimi','Drawing unit'],
 floors:['Kat sayısı','Storeys'],floor:['Kat yüksekliği (m)','Floor height (m)'],glb:['GLB indir','Get GLB'],movie:['MP4 oluştur','Render MP4'],
 foot:['DXF tarayıcıda kalır. MP4 için ortalanmış noktalar ve kat bilgileri yerel çıktı klasörüne kaydedilir. Temsili modeldir.','DXF stays in the browser. MP4 export stores centred points and floor settings in your local export folder. Illustrative model only.'],
 result:['Kontrol edilen MP4’ü indir ↓','Download checked MP4 ↓']
};
let raw='',fileName='',json=false,model,scene,playing=false,last=0,serial=0;
function labelPlay(){
 $('play').textContent=playing?t('Duraklat','Pause'):t('Oynat','Play');
}
function labels(){
 document.documentElement.lang=tr?'tr':'en';
 for(const el of document.querySelectorAll('[data-key]'))el.textContent=strings[el.dataset.key][tr?0:1];
 $('guide').textContent=t('Kılavuz ↗','Guide ↗');
 $('guide').href='https://github.com/musakorler/motion-foundry/blob/main/docs/cad'+(tr?'.tr':'')+'.md';
 $('lang').textContent=t('EN','TR');
 labelPlay();
}
function message(text,warn=false){$('note').textContent=text;$('note').className=warn?'warn':''}
function reset(){
 scene?.dispose();scene=null;model=null;playing=false;
 $('empty').hidden=false;$('empty').textContent=t('Geçerli bir kontur ve kat ölçüleri girin.','Set a valid outline and floor dimensions.');
 $('glb').disabled=$('movie').disabled=$('play').disabled=$('time').disabled=true;
 $('result').hidden=true;
 $('area').textContent=$('height').textContent=$('dimensions').textContent='—';
 labelPlay();
}
function draw(){
 scene?.draw(+$('time').value);
 $('position').textContent=(+$('time').value).toFixed(2)+' / 6 s';
}
function frame(stamp){
 if(!playing)return;
 const dt=Math.min(.1,(stamp-last)/1000);last=stamp;
 $('time').value=(+$('time').value+dt)%6;draw();
 requestAnimationFrame(frame);
}
function refresh(){
 reset();$('source').textContent=fileName||t('Örnek · L plan','Sample · L plan');
 $('layer').disabled=$('units').disabled=json;
 try{
  const data=json?JSON.parse(raw):null;
  if(json&&!['mm','cm','ft','m'].includes(data?.units))throw Error('Missing units');
  const ring=json?Motion.polygon(data.points,data.units):Motion.footprint(raw,{layer:$('layer').value,units:$('units').value});
  const fmt=n=>n.toLocaleString(tr?'tr-TR':'en-GB',{maximumFractionDigits:3});
  const span=i=>2*Math.max(...ring.points.map(p=>Math.abs(p[i])));
  $('area').textContent=fmt(ring.area)+' m²';
  $('dimensions').textContent=fmt(span(0))+' × '+fmt(span(1))+' m';
  if(!$('floors').validity.valid||!$('floor').validity.valid)throw Error(t('1–80 kat ve 1–10 m kat yüksekliği girin.','Enter 1–80 storeys and 1–10 m floor height.'));
  const floors=+$('floors').value,floorHeight=+$('floor').value;
  const next={points:ring.points,units:'m',floors,floorHeight};
  scene=Motion.createMassing(document.querySelector('canvas'),next);
  draw();model=next;
  $('height').textContent=fmt(floors*floorHeight)+' m';
  $('empty').hidden=true;
  $('glb').disabled=$('movie').disabled=$('play').disabled=$('time').disabled=false;
  message(ring.warnings.join(' ')||t('Ölçeği bilinen bir ölçüyle karşılaştırın. MP4 süresi 6 saniyedir.','Check scale against a known dimension. The MP4 runs for 6 seconds.'),!!ring.warnings.length);
 }catch(e){message(e.message,true)}
}
async function load(file){
 const id=++serial;
 reset();raw='';fileName=file?.name||'';$('source').textContent=fileName;
 $('floors').value=$('floor').value='';$('time').value=0;
 $('layer').value='MF-OUTLINE';$('units').value='auto';
 json=/\.mfplan\.json$/i.test(fileName);
 try{
  if(file&&(file.size>8*1024**2||!(json||/\.dxf$/i.test(fileName))))throw Error(t('DXF veya .mfplan.json seçin. En fazla 8 MiB.','Choose DXF or .mfplan.json up to 8 MiB.'));
  const content=file?await file.text():await (await fetch('/sample.dxf')).text();
  if(id!==serial)return;
  raw=content;
  if(!file||json){
   const config=json?JSON.parse(raw):{floors:4,floorHeight:3.2};
   $('floors').value=config.floors;$('floor').value=config.floorHeight;
  }
  refresh();
 }catch(e){if(id===serial)message(e.message,true)}
}
$('pick').onclick=()=>$('file').click();
$('file').onchange=()=>{const file=$('file').files[0];if(file)load(file);$('file').value=''};
$('demo').onclick=()=>load();
$('lang').onclick=()=>{
 tr=!tr;try{localStorage.setItem('mf.lang',tr?'tr':'en')}catch{}
 labels();if(raw)refresh();
};
for(const id of ['layer','units','floors','floor'])$(id).oninput=refresh;
$('play').onclick=()=>{playing=!playing;labelPlay();if(playing){last=performance.now();requestAnimationFrame(frame)}};
$('time').oninput=()=>{playing=false;labelPlay();draw()};
$('glb').onclick=async()=>{
 if(!model)return;
 try{
  const bytes=await Motion.exportGLB(model);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
  a.download='massing.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }catch(e){message(e.message,true)}
};
$('movie').onclick=async()=>{
 if(!model)return;
 playing=false;labelPlay();
 const controls=document.querySelector('fieldset');
 controls.disabled=$('lang').disabled=true;
 $('result').hidden=true;
 message(t('Yerel video hazırlanıyor…','Rendering locally…'));
 const timer=setInterval(async()=>{
  try{const status=await (await fetch('/api/status')).json();if(controls.disabled&&status.stage)message(status.stage)}catch{}
 },1200);
 try{
  const {token}=await (await fetch('/api/state')).json();
  const response=await fetch('/api/render-cad',{method:'POST',headers:{'Content-Type':'application/json','X-Motion-Token':token},body:JSON.stringify(model)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error);
  $('result').href=result.url;$('result').hidden=false;
  message('1280 × 720  ·  24 fps  ·  '+result.qa.frames+t(' kare',' frames'));
 }catch(e){message(e.message,true)}
 finally{clearInterval(timer);controls.disabled=$('lang').disabled=false}
};
labels();load();
