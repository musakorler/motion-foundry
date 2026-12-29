const $=id=>document.getElementById(id);
const video=$('video');
let tr=navigator.language.startsWith('tr');
try{tr=(localStorage.getItem('mf.lang')|| (tr?'tr':'en'))==='tr'}catch{}
const t=(turkish,english)=>tr?turkish:english;
const words={
 adaptive:['İşlemci ve belleğe göre iş parçacığı sayısını ayarla','Adapt thread count to CPU and memory'],
 editor:['Video düzenle','Edit film'],stories:['Sahneler ↗','Stories ↗'],change:['Değiştir','Replace'],compare:['Kaynağı göster','Show source'],
 drop:['Videonuzu buraya bırakın','Drop your video here'],select:['Video seç','Choose video'],privacy:['Düzenleme bilgisayarınızda yapılır. Özgün dosya korunur.','Editing stays on this computer. Your original file is preserved.'],
 play:['Seçimi oynat','Play cut'],reset:['Sıfırla','Reset'],in:['Giriş','In'],out:['Çıkış','Out'],speed:['Hız','Speed'],
 trim:['Beyaz çizgiyi sürükleyin. I ve O ile giriş ve çıkış noktalarını belirleyin veya saniye girin. En fazla 10 dakika seçin.','Drag the playhead. Use I and O to set in and out points, or enter seconds. Select up to ten minutes.'],
 handoff:['Kesit sürelerini video araçlarında aç ↗','Open cut timings in Video tools ↗'],
 list:['Kurgu listesi','Edit list'],add:['+ Kesit ekle','+ Add cut'],sequence:['Kurguyu oynat','Play sequence'],
 badPlan:['Plandaki kesitler bu videoya veya kurgu sınırlarına uymuyor. Başka bir kaynak seçin ya da planın kesitlerini kaldırın.','The planned cuts do not fit this clip or the edit limits. Choose another source or discard the planned cuts.'],
 discardPlan:['Planın kesitlerini kaldır','Discard planned cuts'],
 picture:['Görüntü','Picture'],ratio:['En boy oranı','Aspect ratio'],fit:['Kadraj','Framing'],original:['Kaynak','Source'],contain:['Sığdır','Fit'],cover:['Kırparak doldur','Fill and crop'],
 focusX:['Yatay odak','Horizontal focus'],focusY:['Dikey odak','Vertical focus'],center:['Ortala','Center'],
 focusHelp:['Odak yalnızca kırpılan yönde etkilidir.','Focus applies only along the cropped axis.'],
 natural:['Doğal','Natural'],doc:['Belgesel','Doc'],warm:['Sıcak','Warm'],cool:['Soğuk','Cool'],noir:['Mono','Mono'],
 title:['Açılış başlığı · ilk 4 saniye','Opening title · first 4 seconds'],fade:['Giriş ve çıkışta kararma','Fade in and out'],
 sound:['Kaynak sesi','Source audio'],mute:['Sessiz','Mute'],normalize:['Ses düzeyini dengele · −16 LUFS hedefi','Balance loudness · −16 LUFS target'],
 fps:['Kare hızı (fps)','Frame rate (fps)'],output:['Teslim','Delivery'],format:['Dosya türü','Format'],size:['Boyut','Size'],export:['Dışa aktar ↗','Export ↗'],
 ratios:['Çıktı oranları','Output ratios'],ratioHelp:['Önizleme oranı daima dahildir. Eklediğiniz her oran için ayrı bir dosya kaydedilir.','The preview ratio is always included. Each additional ratio saves a separate file.']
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
let file=null,url='',serial=0,duration=0,start=0,end=0,look='natural',original=false,rendering=false,loading=false,oldVolume=1;
let output=null,sampler=null;
let cuts=[],playing=null,aspects=['source'];
const total=items=>items.reduce((sum,cut)=>sum+cut.end-cut.start,0);
const ratioLabel=ratio=>ratio==='source'?t(...words.original):ratio;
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
 drawCuts();update();
}
function busy(){
 for(const id of ['edits','timeline'])$(id).disabled=rendering||loading||!file;
 for(const id of ['pick','change','lang'])$(id).disabled=rendering||loading;
 $('compare').disabled=loading;
 $('handoff').disabled=$('export').disabled=!$('planWarning').hidden;
}
const warningLabels={
 'Upscaled footage. Output dimensions do not imply native source detail.':'Görüntü büyütüldü. Ayrıntı düzeyi kaynakla sınırlı.',
 'Output dimensions were limited to 3840 on the long edge and 2160 on the short edge.':'Boyut uzun kenarda 3840, kısa kenarda 2160 piksel ile sınırlandı.',
 'Frame rate converted. Resampling cannot add recorded motion detail.':'Kare hızı dönüştürüldü. Hareket ayrıntısı kaynakla sınırlı.',
 'This MP4 exceeds the 512 MiB limit for further editing in Studio.':'Bu MP4, Studio ile sonraki düzenlemelerde geçerli olan 512 MiB sınırını aşıyor.',
 'Only the first audio stream was retained.':'Yalnızca ilk ses kanalı aktarıldı.',
 'Only the first subtitle stream can be retained.':'Yalnızca ilk altyazı kanalı aktarılabilir.',
 'No captions fall inside the selected cuts.':'Seçilen kesitlerde altyazı yok.',
 'Subtitles omitted. Check the plain text, cue count and timing of the original track.':'Altyazı aktarılmadı. Kaynak metni, altyazı sayısını ve süreleri kontrol edin.',
 'Subtitles omitted. The first track uses an unsupported subtitle codec.':'İlk kanalın altyazı kodlaması desteklenmediği için altyazı aktarılmadı.',
 'ProRes conversion preserves the source limits. It cannot recover lost detail.':'ProRes dönüşümünde ayrıntı düzeyi kaynakla sınırlı.',
 'No audible samples detected.':'Duyulabilir ses bulunamadı.',
 'Check true peak and clipping after gain.':'Ses düzeyi değişti. Seste bozulma ve kırpılma olup olmadığını kontrol edin.',
 'Audio loudness measurement unavailable.':'Ses düzeyi ölçülemedi.'
};
function quality(q){
 const details=[q.width+' × '+q.height,q.codec,rounded(q.duration)+' s',(q.bytes/1048576).toFixed(1)+' MiB',q.audio?t('Sesli','With audio'):t('Sessiz','Silent')];
 if(Number.isFinite(q.fps)){
  const source=Math.abs(q.sourceFps-q.fps)>.005?rounded(q.sourceFps)+' → ':'';
  details.push(source+rounded(q.fps)+' fps');
 }
 if(q.captions)details.push(q.captions+t(' altyazı',' captions'));
 if(q.upscaled&&q.picture)details.push(t('Kaynak alanı ','Source area ')+q.picture.keptWidth+' × '+q.picture.keptHeight);
 if(Number.isFinite(q.levels?.integratedLUFS))details.push(q.levels.integratedLUFS+' LUFS');
 if(Number.isFinite(q.levels?.truePeakDbTP))details.push(q.levels.truePeakDbTP+' dBTP');
 const warning=(q.warnings||[]).map(msg=>tr&&Object.hasOwn(warningLabels,msg)?warningLabels[msg]:msg).join(' ');
 return {text:details.join(' · ')+(warning?' — '+warning:''),warn:!!warning};
}
const canFinish=qa=>$('format').value==='mp4'&&qa?.duration<=1200&&qa.bytes<=512*1024*1024;
const finishLabel=()=>t('Ses ve altyazı ↗','Sound and captions ↗');
function showStatus(){
 if(rendering||loading)return;
 if(output?.outputs){
  const items=output.outputs;
  status(t(items.length+' dosya kaydedildi.',items.length+' files saved.'));
  $('batchResults').replaceChildren(...items.map(({id,aspect,qa,url})=>{
   const li=document.createElement('li'),name=document.createElement('strong'),info=document.createElement('p');
   const {text,warn}=quality(qa);
   name.textContent=ratioLabel(aspect);
   info.textContent=text;info.classList.toggle('warn',warn);
   const save=document.createElement('a');save.href=url;
   save.download=file.name.replace(/\.[^.]+$/,'')+'-edit-'+aspect.replace(':','x')+'.'+$('format').value;
   save.textContent=t('İndir ↓','Download ↓')+' · '+name.textContent;
   li.append(name,info,save);
   if($('format').value!=='mov'){
    const watch=document.createElement('a');watch.href=url;watch.target='_blank';watch.rel='noopener';
    watch.textContent=t('İzle ↗','Watch ↗')+' · '+name.textContent;li.append(watch);
   }
   if(canFinish(qa)){
    const edit=document.createElement('a');edit.href='/finish?id='+encodeURIComponent(id);
    edit.target='_blank';edit.rel='noopener';edit.textContent=finishLabel();li.append(edit);
   }
   return li;
  }));
  return;
 }
 if(output){
  const {text,warn}=quality(output.qa);status(text,warn);
  $('result').textContent=t('Dosyayı indir ↓','Download file ↓');
  $('finish').textContent=finishLabel();
  $('watch').textContent=t('Sonucu izle ↗','Watch export ↗');
  return;
 }
 status(!file?(Object.keys(plan).length?t('Planınız hazır. Uygulamak için videonuzu seçin.','Your plan is ready. Choose a clip to apply it.'):t('Başlamak için bir kaynak video seçin.','Choose a source video to start.')):
  $('format').value==='mov'?t('ProRes kurgu içindir. Dosya büyük olabilir.','ProRes is for editing. Allow extra disk space.'):
  aspects.length>1?t('Tüm dosyalara aynı kurgu ve odak ayarları uygulanır.','All files share the same edit and framing settings.'):
  t('Çıktı yeni bir dosya olarak kaydedilir.','Your export is saved as a new file.'));
}
function position(){
 const time=file?video.currentTime:0;
 $('clock').textContent=stamp(time);
 $('seek').value=time;
 $('strip').style.setProperty('--now',(duration?time/duration*100:0)+'%');
 const current=cuts[playing]||{start,end};
 const elapsed=time-current.start+(playing>0?total(cuts.slice(0,playing)):0);
 $('caption').textContent=!original&&time>=current.start&&time<current.end&&elapsed<4*Number($('speed').value)?$('title').value.trim():'';
 const pause=t('Duraklat','Pause');
 $('play').textContent=playing===-1?pause:t(...words.play);
 $('playSequence').textContent=playing!==null&&playing>=0?pause:t(...words.sequence);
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
 video.style.objectPosition=video.style.objectFit==='cover'?$('focusXValue').textContent+' '+$('focusYValue').textContent:'50% 50%';
 video.style.filter=original?'none':filters[look];
}
function drawCuts(){
 $('cutList').replaceChildren(...cuts.map(({start,end},index)=>{
  const row=document.createElement('li');
  const number=String(index+1).padStart(2,'0'),range=stamp(start)+' – '+stamp(end);
  const button=(action,label,text,disabled=false)=>{
   const b=document.createElement('button');b.type='button';b.dataset.action=action;
   b.disabled=disabled;b.title=label+' · '+number;
   b.setAttribute('aria-label',b.title+' · '+range);b.textContent=text;
   row.append(b);return b;
  };
  const load=button('load',t('Seçime kopyala','Copy to selection'),range);
  const n=document.createElement('b'),length=document.createElement('small');
  n.textContent=number;length.textContent=rounded(end-start)+' s';load.prepend(n);load.append(length);
  button('up',t('Yukarı taşı','Move up'),'↑',!index);
  button('down',t('Aşağı taşı','Move down'),'↓',index===cuts.length-1);
  button('remove',t('Kesiti kaldır','Remove cut'),'×');
  return row;
 }));
 showPlayingCut();
}
function showPlayingCut(){
 for(const [i,row] of Array.from($('cutList').children).entries())row.setAttribute('aria-current',String(i===playing));
}
function cutSummary(speed){
 const length=total(cuts);
 $('cutPanel').hidden=!file;
 $('playSequence').hidden=!cuts.length;
 $('cutSummary').textContent=cuts.length?' · '+cuts.length+'/12 · '+stamp(length/speed):'';
 $('exportCuts').hidden=!cuts.length;
 $('exportCuts').textContent=t('Kurgu listesindeki '+cuts.length+' kesit aktarılacak.',
  'Exporting '+cuts.length+(cuts.length===1?' cut':' cuts')+' from the edit list.');
 const full=cuts.length>=12||length+end-start>600+1e-8;
 $('addCut').disabled=full||!$('planWarning').hidden;
 const hint=cuts.length?t('Yalnızca listedeki kesitler sırayla aktarılır. Bir aralığı seçime kopyalamak için tıklayın.','Only listed cuts export, in order. Click a range to copy it to the selection.'):
  t('Seçimi doğrudan aktarın veya sıralamak istediğiniz kesitleri ekleyin.','Export the current selection or add cuts to build a sequence.');
 $('cutHint').textContent=hint+(full?t(' En fazla 12 kesit ve toplam 600 saniye kaynak görüntü eklenebilir.',' Limit of 12 cuts and 600 seconds of source footage in total.'):'');
 $('cutHint').classList.toggle('warn',full);
 $('outDuration').textContent=file?stamp((cuts.length?length:end-start)/speed):'—';
}
for(const ratio of choices.aspect){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type='checkbox';input.value=ratio;
 input.onchange=()=>{
  aspects=input.checked?[...aspects,ratio]:aspects.filter(r=>r!==ratio);invalidate();
 };
 label.append(input,document.createElement('span'));$('ratioOptions').append(label);
}
function outputOptions(){
 $('focus').hidden=$('fit').value!=='cover';
 $('ratios').hidden=!file;
 $('ratioSummary').textContent=aspects.length>1?' · '+aspects.map(ratioLabel).join(' / '):'';
 for(const id of ['focusX','focusY']){
  const value=Math.round(Number($(id).value)*100)+'%';
  $(id+'Value').textContent=value;$(id).setAttribute('aria-valuetext',value);
 }
 for(const input of $('ratioOptions').querySelectorAll('input')){
  input.checked=aspects.includes(input.value);
  input.disabled=input.value===aspects[0];
  input.nextElementSibling.textContent=ratioLabel(input.value);
 }
 $('export').textContent=aspects.length>1?t(aspects.length+' dosya dışa aktar ↗','Export '+aspects.length+' files ↗'):t(...words.export);
}
function previewLayout(){
 const [a,b]=$('aspect').value.split(':').map(Number);
 const ratio=$('aspect').value==='source'?video.videoWidth/video.videoHeight:a/b;
 const short=$('size').value==='source'?Math.min(video.videoWidth,video.videoHeight):Number($('size').value);
 const width=short*Math.max(1,ratio),height=short*Math.max(1,1/ratio);
 const reduce=Math.min(1,3840/Math.max(width,height),2160/Math.min(width,height));
 const even=n=>Math.max(2,2*Math.round(n*reduce/2));
 const w=even(width),h=even(height);
 const sx=w/video.videoWidth,sy=h/video.videoHeight;
 const upscaled=($('fit').value==='cover'?Math.max(sx,sy):Math.min(sx,sy))>1;
 return {size:w+' × '+h,upscaled,limited:reduce<1};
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
 $('result').hidden=!output?.qa;
 $('finish').hidden=!canFinish(output?.qa);
 $('watch').hidden=!output?.qa||$('format').value==='mov';
 $('batchResults').hidden=!output?.outputs;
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
 const preview=file&&video.videoWidth?previewLayout():null;
 $('outDetail').textContent=(preview?.size||$('format').value.toUpperCase())+' · '+codec;
 if(preview?.limited)$('previewHint').textContent+=t(' Boyut teslim sınırına uyarlandı.',' Size adjusted to delivery limits.');
 if(preview?.upscaled)$('previewHint').textContent+=t(' Bu kadrajda görüntü büyütülecek.',' Picture will be enlarged in this framing.');
 if($('fps').value!=='source')$('previewHint').textContent+=t(' Çıkış ',' Export at ')+$('fps').value+' fps.';
 cutSummary(speed);outputOptions();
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
 const fps=Number.isFinite(plan.fps)&&plan.fps>=1&&plan.fps<=60?String(plan.fps):'source';
 $('fps').querySelector('[data-custom]')?.remove();
 if(!Array.from($('fps').options).some(o=>o.value===fps)){
  const option=new Option(fps,fps);option.dataset.custom='';$('fps').append(option);
 }
 $('fps').value=fps;
 for(const [id,list] of Object.entries(choices))$(id).value=(typeof plan[id]==='string'||typeof plan[id]==='number')&&list.includes(String(plan[id]))?String(plan[id]):list[0];
 aspects=[$('aspect').value];
 if(Array.isArray(plan.aspects))for(const ratio of plan.aspects)if(choices.aspect.includes(ratio)&&!aspects.includes(ratio))aspects.push(ratio);
 for(const id of ['focusX','focusY'])$(id).value=Number.isFinite(plan[id])?clamp(plan[id],0,1):.5;
 look=typeof plan.look==='string'&&Object.hasOwn(filters,plan.look)?plan.look:'natural';
 $('speed').value=plan.speed===.5?'.5':[1,1.5,2].includes(plan.speed)?String(plan.speed):'1';
 $('volume').value=Number.isFinite(plan.volume)?clamp(plan.volume,0,2):1;
 oldVolume=Number($('volume').value)||1;
 $('adaptive').checked=plan.adaptive===true;
 $('fade').checked=plan.fade===true;$('normalize').checked=plan.normalize===true;
 $('title').value=typeof plan.title==='string'?plan.title.slice(0,80):'';
 const requested=Number.isFinite(plan.start)?Math.max(0,rounded(plan.start)):0;
 const length=Number.isFinite(plan.duration)?rounded(plan.duration*Number($('speed').value)):duration-requested;
 start=clamp(requested,0,rounded(duration-minTime));
 end=rounded(Math.min(duration,start+clamp(length,minTime,600)));
 cuts=[];
 const validCuts=Array.isArray(plan.cuts)&&plan.cuts.length>=1&&plan.cuts.length<=12&&
  plan.cuts.every(c=>Number.isFinite(c?.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end<=duration&&c.end-c.start>=minTime-1e-8)&&
  total(plan.cuts)<=600+1e-8;
 if(validCuts){
  ({start,end}=plan.cuts[0]);
  // A single planned range stays directly editable via the familiar I/O marks.
  if(plan.cuts.length>1)cuts=plan.cuts.map(({start,end})=>({start,end}));
 }
 $('cutPanel').open=cuts.length>0;
 $('ratios').open=aspects.length>1;
 $('planWarning').hidden=plan.cuts===undefined||validCuts;
 if($('planWarning').hidden)plan={};
 video.currentTime=start;drawCuts();invalidate();
 if(!validCuts&&$('planWarning').hidden&&(start!==requested||length>600||rounded(start+length)!==end))notice(t('Aralık dosya süresine veya seçim sınırına uyarlandı. Giriş ve çıkışı kontrol edin.','The range was adjusted to the clip or selection limit. Check both marks.'));
}
function stop(){
 playing=null;video.pause();showPlayingCut();position();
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
 if(!file||rendering||loading||!$('planWarning').hidden)return;
 stop();rendering=true;output=null;notice('');update();
 const settings={
  ...(cuts.length?{cuts}:{start,end}),speed:Number($('speed').value),aspect:aspects[0],fit:$('fit').value,
  size:$('size').value,look,fade:$('fade').checked,volume:Number($('volume').value),
  normalize:$('normalize').checked&&Number($('volume').value)>0,title:$('title').value.trim(),format:$('format').value
 };
 if($('adaptive').checked)settings.adaptive=true;
 if($('fps').value!=='source')settings.fps=Number($('fps').value);
 if(aspects.length>1)settings.aspects=aspects;
 if(settings.fit==='cover')for(const id of ['focusX','focusY'])settings[id]=Number($(id).value);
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
  const items=settings.aspects?result.outputs:[result];
  if(!Array.isArray(items)||items.length!==aspects.length||items.some((item,i)=>
   !item?.qa||!item.url?.startsWith('/exports/')||(settings.aspects&&item.aspect!==aspects[i])))
   throw Error(t('Çıktı doğrulanamadı.','Could not confirm output.'));
  output=result;
  if(!settings.aspects){
   $('watch').href=$('result').href=result.url;
   $('finish').href='/finish?id='+encodeURIComponent(result.id);
   $('result').download=file.name.replace(/\.[^.]+$/,'')+'-edit.'+settings.format;
  }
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
$('discardPlan').onclick=()=>{plan={};$('planWarning').hidden=true;invalidate();$('start').focus()};
$('addCut').onclick=()=>{stop();cuts.push({start,end});drawCuts();invalidate()};
$('cutList').onclick=e=>{
 const button=e.target.closest('button');
 if(!button||button.disabled||loading||rendering)return;
 stop();
 const i=Array.from($('cutList').children).indexOf(button.parentElement);
 const action=button.dataset.action;
 if(action==='load'){
  ({start,end}=cuts[i]);video.currentTime=start;update();$('start').focus();return;
 }
 const [cut]=cuts.splice(i,1);
 const next=action==='remove'?Math.min(i,cuts.length-1):i+(action==='up'?-1:1);
 if(action!=='remove')cuts.splice(next,0,cut);
 drawCuts();invalidate();
 const row=$('cutList').children[next];
 (row?.querySelector('[data-action="'+action+'"]:enabled')||row?.querySelector('button')||$('addCut')).focus();
};
// The transport uses the source clock. Sequence playback leaves the user's
// in/out marks intact even for repeated or out-of-order excerpts.
async function play(index){
 playing=index;
 video.currentTime=cuts[index]?.start??start;
 showPlayingCut();position();
 try{await video.play()}catch(e){
  if(e.name==='AbortError')return;
  stop();notice(t('Video oynatılamadı.','Cannot play video.'));
 }
}
$('play').onclick=()=>playing===-1?stop():play(-1);
$('playSequence').onclick=()=>{
 if(playing!==null&&playing>=0){stop();return}
 if(original){original=false;update()}
 play(0);
};
$('reset').onclick=()=>{stop();start=0;end=Math.min(duration,600);video.currentTime=0;invalidate()};
function clock(){
 const out=cuts[playing]?.end??end;
 if(playing!==null&&!video.seeking&&(video.currentTime>=out||video.ended)){
  if(playing>=0&&playing+1<cuts.length)play(playing+1);
  else{stop();video.currentTime=out}
 }
 position();
}
let running=0;
video.onplay=()=>{
 const tick=()=>{clock();if(!video.paused)running=requestAnimationFrame(tick)};
 cancelAnimationFrame(running);tick();
};
video.onpause=()=>{
 if(!video.paused)return;
 cancelAnimationFrame(running);
 if(video.ended)clock();else stop();
};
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
 if(!file||loading||rendering||event.ctrlKey||event.metaKey||event.altKey||event.target.closest('input:not([type=range]),select,textarea,[contenteditable]'))return;
 if(event.code==='KeyI'||event.code==='KeyO'){
  event.preventDefault();mark(event.code==='KeyI'?'start':'end',video.currentTime);
 }
});
for(const el of document.querySelectorAll('[data-look]'))el.onclick=()=>{look=el.dataset.look;invalidate()};
for(const id of ['speed','fit','focusX','focusY','size','fps','title','volume','normalize','fade','format','adaptive'])$(id).oninput=invalidate;
$('aspect').oninput=()=>{
 const ratio=$('aspect').value,index=aspects.indexOf(ratio);
 if(index>0)aspects[index]=aspects[0];
 aspects[0]=ratio;invalidate();
};
$('center').onclick=()=>{$('focusX').value=$('focusY').value=.5;invalidate()};
$('mute').onclick=()=>{
 const val=Number($('volume').value);if(val)oldVolume=val;
 $('volume').value=val?0:oldVolume;invalidate();
};
$('handoff').onclick=()=>{
 if(!file||!$('planWarning').hidden)return;
 stop();
 const aspect=$('aspect').value;
 // Open a new tab without an opener. Only timing and aspect cross the tab
 // boundary. The source file and unsaved edit stay in this window.
 try{
  const data={cuts:cuts.length?cuts:[{start,end}],...(aspect!=='source'&&{aspect})};
  const target=window.open('about:blank','_blank');
  if(!target)throw Error();
  target.opener=null;
  target.sessionStorage.setItem('mf.handoff',JSON.stringify(data));
  target.location.replace('/video-tools');
 }catch{notice(t('Yeni sekme açılamadı. Tarayıcı ayarlarını kontrol edin.','Could not open Video tools. Check pop-up settings.'))}
};
$('export').onclick=exportFilm;
new ResizeObserver(frame).observe($('drop'));
for(const event of ['dragover','drop'])document.addEventListener(event,e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()});
window.addEventListener('beforeunload',event=>{if(rendering){event.preventDefault();event.returnValue=''}});
labels();
