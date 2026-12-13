const $=id=>document.getElementById(id);
const video=$('video');
let tr=navigator.language.startsWith('tr');
try{tr=(localStorage.getItem('mf.lang')|| (tr?'tr':'en'))==='tr'}catch{}
const t=(turkish,english)=>tr?turkish:english;
const words={
 editor:['Video düzenle','Edit film'],stories:['Sahneler ↗','Stories ↗'],change:['Değiştir','Replace'],compare:['Kaynağı göster','Show source'],
 drop:['Videonuzu buraya bırakın','Drop your video here'],select:['Video seç','Choose video'],privacy:['Düzenleme bilgisayarınızda yapılır. Özgün dosya korunur.','Editing stays on this computer. Your original file is preserved.'],
 play:['Seçimi oynat','Play cut'],reset:['Sıfırla','Reset'],in:['Giriş','In'],out:['Çıkış','Out'],speed:['Hız','Speed'],
 trim:['Beyaz çizgiyi sürükleyin. I ve O ile giriş ve çıkış noktalarını belirleyin veya saniye girin. En fazla 10 dakika seçin.','Drag the playhead. Use I and O to set in and out points, or enter seconds. Select up to ten minutes.'],
 picture:['Görüntü','Picture'],ratio:['En boy oranı','Aspect ratio'],fit:['Kadraj','Framing'],original:['Kaynak','Source'],contain:['Sığdır','Fit'],cover:['Kırparak doldur','Fill and crop'],
 natural:['Doğal','Natural'],doc:['Belgesel','Doc'],warm:['Sıcak','Warm'],cool:['Soğuk','Cool'],noir:['Mono','Mono'],
 title:['Açılış başlığı · ilk 4 saniye','Opening title · first 4 seconds'],fade:['Giriş ve çıkışta kararma','Fade in and out'],
 sound:['Kaynak sesi','Source audio'],mute:['Sessiz','Mute'],normalize:['Ses düzeyini dengele · −16 LUFS hedefi','Balance loudness · −16 LUFS target'],
 output:['Teslim','Delivery'],format:['Dosya türü','Format'],size:['Boyut','Size'],export:['Dışa aktar ↗','Export ↗']
};
const filters={
 natural:'none',documentary:'contrast(1.07) saturate(.89)',warm:'contrast(1.04) saturate(1.08) sepia(.15)',
 cool:'contrast(1.06) saturate(.86) hue-rotate(5deg)',noir:'grayscale(1) contrast(1.17)'
};
const choices={
 aspect:['source','16:9','9:16','1:1','4:5','2.39:1'],fit:['contain','cover'],
 size:['source','720','1080','2160'],format:['mp4','webm','mov']
};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const rounded=n=>Math.round(n*1000)/1000;
const stamp=n=>{
 const ms=Math.round(n*1000);
 return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
};
let plan={};
try{
 const raw=sessionStorage.getItem('mf.filmPlan');sessionStorage.removeItem('mf.filmPlan');
 const data=raw&&JSON.parse(raw);
 if(data&&typeof data==='object'&&!Array.isArray(data))plan=data;
}catch{}
let file=null,url='',serial=0,duration=0,start=0,end=0,look='natural',original=false,selectPlay=false,rendering=false,loading=false,oldVolume=1;
let output=null,sampler=null;
const minTime=.25;
const status=(msg,warn=false)=>{$('status').textContent=msg;$('status').classList.toggle('warn',warn)};
const notice=msg=>{$('notice').textContent=msg;$('notice').hidden=!msg};
function labels(){
 document.documentElement.lang=tr?'tr':'en';
 for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(...words[node.dataset.t]);
 $('lang').textContent=t('EN','TR');
 document.querySelector('[data-look=documentary]').title=t('Belgesel','Documentary');
 document.querySelector('[data-look=noir]').title=t('Siyah beyaz','Monochrome');$('title').placeholder=t('İsteğe bağlı','Optional');
 const labels={
  video:['Önizleme','Video preview'],inPoint:['Girişi sürükle','Drag in point'],outPoint:['Çıkışı sürükle','Drag out point'],
  start:['Giriş saniyesi','In point in seconds'],end:['Çıkış saniyesi','Out point in seconds'],seek:['Oynatma konumu','Playhead'],
  looks:['Renk stili','Colour grade'],volume:['Ses düzeyi','Source volume'],speed:words.speed
 };
 for(const [id,value] of Object.entries(labels))$(id).setAttribute('aria-label',t(...value));
 update();
}
function busy(){
 for(const id of ['edits','timeline'])$(id).disabled=rendering||loading||!file;
 for(const id of ['pick','change','lang'])$(id).disabled=rendering||loading;
 $('compare').disabled=loading;
}
function showStatus(){
 if(rendering||loading)return;
 if(output){
  const q=output.qa;
  const details=[q.width+' × '+q.height,q.codec,rounded(q.duration)+' s',(q.bytes/1048576).toFixed(1)+' MiB',q.audio?t('Sesli','With audio'):t('Sessiz','Silent')];
  if(Number.isFinite(q.levels?.integratedLUFS))details.push(q.levels.integratedLUFS+' LUFS');
  if(Number.isFinite(q.levels?.truePeakDbTP))details.push(q.levels.truePeakDbTP+' dBTP');
  const warning=(q.warnings||[]).join(' ');
  status(details.join(' · ')+(warning?' — '+warning:''),!!warning);
  $('result').textContent=t('Dosyayı indir ↓','Download file ↓');
  $('watch').textContent=t('Sonucu izle ↗','Watch export ↗');
  return;
 }
 status(!file?(Object.keys(plan).length?t('Planınız hazır. Uygulamak için videonuzu seçin.','Your plan is ready. Choose a clip to apply it.'):t('Başlamak için bir kaynak video seçin.','Choose a source video to start.')):
  $('format').value==='mov'?t('ProRes kurgu içindir. Dosya büyük olabilir.','ProRes is for editing. Allow extra disk space.'):
  t('Çıktı yeni bir dosya olarak kaydedilir.','Your export is saved as a new file.'));
}
function position(){
 const time=file?video.currentTime:0;
 $('clock').textContent=stamp(time);
 $('seek').value=time;
 $('strip').style.setProperty('--now',(duration?time/duration*100:0)+'%');
 $('caption').textContent=!original&&time>=start&&time<Math.min(end,start+4*Number($('speed').value))?$('title').value.trim():'';
 $('play').textContent=selectPlay&&!video.paused?t('Duraklat','Pause'):t(...words.play);
}
function frame(){
 if(!file)return;
 const ratio=$('aspect').value;
 const [x,y]=ratio.split(':').map(Number);
 const r=original||ratio==='source'?video.videoWidth/video.videoHeight:x/y;
 if(!Number.isFinite(r)||!r)return;
 const w=Math.min($('drop').clientWidth,$('drop').clientHeight*r);
 $('monitor').style.width=w+'px';$('monitor').style.height=w/r+'px';
 video.style.objectFit=original?'contain':$('fit').value;
 video.style.filter=original?'none':filters[look];
}
function sizeLabel(){
 const [a,b]=$('aspect').value.split(':').map(Number);
 const ratio=$('aspect').value==='source'?video.videoWidth/video.videoHeight:a/b;
 const short=$('size').value==='source'?Math.min(video.videoWidth,video.videoHeight):Number($('size').value);
 const width=short*Math.max(1,ratio),height=short*Math.max(1,1/ratio);
 const reduce=Math.min(1,3840/Math.max(width,height),2160/Math.min(width,height));
 const even=n=>Math.max(2,2*Math.round(n*reduce/2));
 return even(width)+' × '+even(height);
}
function update(){
 busy();
 $('sourceName').textContent=file?file.name:t('Kaynak video','Source video');
 $('sourceName').title=file?.name||'';
 $('change').hidden=$('compare').hidden=!file;
 $('compare').textContent=original?t('Düzenlemeyi göster','Show edit'):t(...words.compare);
 $('compare').setAttribute('aria-pressed',String(original));
 $('empty').hidden=!!file;
 $('monitor').hidden=!file;
 $('result').hidden=!output;
 $('watch').hidden=!output||$('format').value==='mov';
 $('previewHint').textContent=file?
  video.videoWidth+' × '+video.videoHeight+'  ·  '+t('Renk ve başlık yaklaşık gösterilir. Kararma ve ses işlemleri dışa aktarımda uygulanır.','Colour and title are approximations. Fades and audio processing apply on export.'):
  t('Tarayıcının okuyabildiği klipleri açın. Sesli ve sessiz videolar desteklenir.','Choose a clip your browser can decode, with or without sound.');
 $('sourceDuration').textContent='/ '+stamp(duration);
 for(const id of ['start','end','seek','inPoint','outPoint'])$(id).max=duration||1;
 $('inPoint').value=$('start').value=start;
 $('end').value=end;
 $('outPoint').value=duration?end:1;
 $('strip').style.setProperty('--in',(duration?start/duration*100:0)+'%');
 $('strip').style.setProperty('--out',(duration?end/duration*100:100)+'%');
 for(const button of document.querySelectorAll('[data-look]'))button.setAttribute('aria-pressed',String(button.dataset.look===look));
 const level=Number($('volume').value);
 $('level').textContent=Math.round(level*100)+'%';
 $('mute').setAttribute('aria-pressed',String(level===0));$('mute').textContent=level?t(...words.mute):t('Sesi aç','Unmute');
 $('normalize').disabled=!level;
 const speed=Number($('speed').value);
 const codec={mp4:'H.264',webm:'VP9',mov:'ProRes 422'}[$('format').value];
 $('outDetail').textContent=file&&video.videoWidth?sizeLabel()+' · '+codec:$('format').value.toUpperCase()+' · '+codec;
 $('outDuration').textContent=file?stamp((end-start)/speed):'—';
 if(file){
  video.playbackRate=original?1:speed;
  video.muted=original?false:level===0;
  video.volume=original?1:Math.min(1,level);
 }
 frame();position();showStatus();
}
function invalidate(){
 output=null;notice('');original=false;update();
}
function mark(edge,value,moveOther=true){
 if(!file||rendering)return;
 stop();
 if(!Number.isFinite(value)){update();return}
 let val=rounded(value);
 if(moveOther&&edge==='start'&&val>end-minTime)end=rounded(Math.min(duration,val+600));
 if(moveOther&&edge==='end'&&val<start+minTime)start=rounded(Math.max(0,val-600));
 if(edge==='start')start=clamp(val,Math.max(0,rounded(end-600)),rounded(end-minTime));
 else end=clamp(val,rounded(start+minTime),Math.min(duration,rounded(start+600)));
 video.currentTime=edge==='start'?start:end;
 invalidate();
 if(val!==(edge==='start'?start:end))notice(t('Seçilen aralık 0,25 ile 600 saniye arasında olmalıdır.','Select a range between 0.25 and 600 seconds.'));
}
function applyPlan(){
 for(const [id,list] of Object.entries(choices))$(id).value=(typeof plan[id]==='string'||typeof plan[id]==='number')&&list.includes(String(plan[id]))?String(plan[id]):list[0];
 look=typeof plan.look==='string'&&Object.hasOwn(filters,plan.look)?plan.look:'natural';
 $('speed').value=plan.speed===.5?'.5':[1,1.5,2].includes(plan.speed)?String(plan.speed):'1';
 $('volume').value=Number.isFinite(plan.volume)?clamp(plan.volume,0,2):1;
 oldVolume=Number($('volume').value)||1;
 $('fade').checked=plan.fade===true;$('normalize').checked=plan.normalize===true;
 $('title').value=typeof plan.title==='string'?plan.title.slice(0,80):'';
 const requested=Number.isFinite(plan.start)?Math.max(0,rounded(plan.start)):0;
 const length=Number.isFinite(plan.duration)?rounded(plan.duration*Number($('speed').value)):duration-requested;
 start=clamp(requested,0,rounded(duration-minTime));
 end=rounded(Math.min(duration,start+clamp(length,minTime,600)));
 plan={};video.currentTime=start;invalidate();
 if(start!==requested||length>600||rounded(start+length)!==end)notice(t('Aralık dosya süresine veya seçim sınırına uyarlandı. Giriş ve çıkışı kontrol edin.','The range was adjusted to the clip or selection limit. Check both marks.'));
}
function stop(){
 selectPlay=false;video.pause();position();
}
function openFile(input){
 if(!input||loading||rendering)return;
 const ext=input.name.split('.').pop().toLowerCase();
 if(!['mp4','webm','mov'].includes(ext)||!input.size||input.size>512*1024*1024){
  notice(t('MP4, MOV veya WebM seçin. Üst sınır 512 MiB.','Choose an MP4, MOV or WebM up to 512 MiB.'));return;
 }
 stop();notice('');loading=true;busy();
 const id=++serial;
 const nextURL=URL.createObjectURL(input);
 const source=document.createElement('video');
 source.preload='auto';source.muted=true;source.playsInline=true;
 status(t('Video okunuyor…','Reading clip…'));
 const timer=setTimeout(()=>finish(false),18000);
 function finish(ok){
  if(id!==serial||!loading)return;
  loading=false;clearTimeout(timer);
  source.onloadeddata=source.onerror=null;
  const length=Math.floor(source.duration*1000)/1000;
  ok=ok&&source.videoWidth>0&&source.videoHeight>0&&Number.isFinite(length)&&length>=minTime;
  source.removeAttribute('src');source.load();
  if(!ok){
   URL.revokeObjectURL(nextURL);busy();showStatus();
   notice(t('Klip tarayıcıda açılamadı. En az 0,25 saniyelik, desteklenen bir kodlamayla kaydedilmiş MP4 veya WebM deneyin.','The browser cannot open this clip. Try a compatible MP4 or WebM of at least 0.25 s.'));return;
  }
  if(url)URL.revokeObjectURL(url);
  url=nextURL;file=input;duration=length;original=false;output=null;
  video.src=url;video.load();
  video.onloadedmetadata=()=>{video.currentTime=start;update()};
  applyPlan();thumbnails(url);
 }
 source.onerror=()=>finish(false);source.onloadeddata=()=>finish(true);source.src=nextURL;
}
function thumbnails(sourceURL){
 if(sampler){sampler.onseeked=sampler.onloadedmetadata=null;sampler.removeAttribute('src');sampler.load()}
 const v=sampler=document.createElement('video');
 v.preload='auto';v.muted=true;v.playsInline=true;
 const canvas=$('frames'),ctx=canvas.getContext('2d'),count=12,w=canvas.width/count,h=canvas.height;
 ctx.clearRect(0,0,canvas.width,h);
 let i=0;
 const seekFrame=()=>{v.currentTime=duration*(i+.5)/count};
 v.onloadedmetadata=seekFrame;
 v.onseeked=()=>{
  if(v!==sampler)return;
  const scale=Math.max(w/v.videoWidth,h/v.videoHeight);
  ctx.drawImage(v,(v.videoWidth-w/scale)/2,(v.videoHeight-h/scale)/2,w/scale,h/scale,i*w,0,w,h);
  if(++i<count)seekFrame();
  else{v.onseeked=null;v.removeAttribute('src');v.load();sampler=null}
 };
 v.src=sourceURL;
}
async function exportFilm(){
 if(!file||rendering||loading)return;
 stop();rendering=true;output=null;notice('');update();
 const settings={
  start,end,speed:Number($('speed').value),aspect:$('aspect').value,fit:$('fit').value,
  size:$('size').value,look,fade:$('fade').checked,volume:Number($('volume').value),
  normalize:$('normalize').checked&&Number($('volume').value)>0,title:$('title').value.trim(),format:$('format').value
 };
 const pending=t('Bilgisayarda işleniyor…','Processing locally…');
 status(pending);
 const polling=setInterval(async()=>{
  try{const state=await (await fetch('/api/status')).json();if(rendering&&state.stage)status(pending+' '+state.stage)}catch{}
 },1200);
 try{
  const {token}=await (await fetch('/api/session')).json();
  if(!token)throw Error(t('Stüdyo oturumunu yenileyin.','Refresh your Studio session.'));
  const response=await fetch('/api/edit-film',{
   method:'POST',headers:{'X-Motion-Token':token,'X-Motion-Ext':file.name.split('.').pop().toLowerCase(),
   'X-Motion-Edit':encodeURIComponent(JSON.stringify(settings)),'Content-Type':'application/octet-stream'},body:file
  });
  const result=await response.json();
  if(!response.ok)throw Error(result.error||t('İşlem tamamlanamadı.','Export failed.'));
  if(!result.qa||!result.url?.startsWith('/exports/'))throw Error(t('Çıktı doğrulanamadı.','Could not confirm output.'));
  output=result;
  $('watch').href=$('result').href=result.url;
  $('result').download=file.name.replace(/\.[^.]+$/,'')+'-edit.'+settings.format;
 }catch(e){notice(e.message)}
 finally{clearInterval(polling);rendering=false;update()}
}
$('lang').onclick=()=>{tr=!tr;try{localStorage.setItem('mf.lang',tr?'tr':'en')}catch{}labels()};
$('pick').onclick=$('change').onclick=()=>$('file').click();
$('file').onchange=()=>{openFile($('file').files[0]);$('file').value=''};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('drag')};
$('drop').ondragleave=()=>$('drop').classList.remove('drag');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('drag');openFile(e.dataTransfer.files[0])};
$('compare').onclick=()=>{stop();original=!original;update()};
$('play').onclick=async()=>{
 if(selectPlay&&!video.paused){stop();return}
 selectPlay=true;video.currentTime=start;
 try{await video.play()}catch{selectPlay=false;notice(t('Video oynatılamadı.','Cannot play video.'))}
};
$('reset').onclick=()=>{stop();start=0;end=Math.min(duration,600);video.currentTime=0;invalidate()};
function clock(){
 if(selectPlay&&video.currentTime>=end){stop();video.currentTime=end}
 position();
}
let running=0;
video.onplay=()=>{
 const tick=()=>{clock();if(!video.paused)running=requestAnimationFrame(tick)};
 cancelAnimationFrame(running);tick();
};
video.onpause=()=>{cancelAnimationFrame(running);selectPlay=false;position()};
video.onseeked=clock;
$('seek').oninput=()=>{const time=Number($('seek').value);stop();video.currentTime=time;position()};
for(const edge of ['start','end']){
 const key=edge==='start'?'inPoint':'outPoint';
 $(edge).onchange=()=>mark(edge,$(edge).valueAsNumber);
 $(key).oninput=()=>mark(edge,$(key).valueAsNumber,false);
}
$('markIn').onclick=()=>mark('start',video.currentTime);
$('markOut').onclick=()=>mark('end',video.currentTime);
window.addEventListener('keydown',event=>{
 if(!file||rendering||event.ctrlKey||event.metaKey||event.altKey||event.target.closest('input:not([type=range]),select,textarea,[contenteditable]'))return;
 if(event.code==='KeyI'||event.code==='KeyO'){
  event.preventDefault();mark(event.code==='KeyI'?'start':'end',video.currentTime);
 }
});
for(const el of document.querySelectorAll('[data-look]'))el.onclick=()=>{look=el.dataset.look;invalidate()};
for(const id of ['speed','aspect','fit','size','title','volume','normalize','fade','format'])$(id).oninput=invalidate;
$('mute').onclick=()=>{
 const val=Number($('volume').value);if(val)oldVolume=val;
 $('volume').value=val?0:oldVolume;invalidate();
};
$('export').onclick=exportFilm;
new ResizeObserver(frame).observe($('drop'));
for(const event of ['dragover','drop'])document.addEventListener(event,e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()});
window.addEventListener('beforeunload',event=>{if(rendering){event.preventDefault();event.returnValue=''}});
labels();
