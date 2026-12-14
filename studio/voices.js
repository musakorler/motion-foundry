const $=id=>document.getElementById(id);
let tr=navigator.language.startsWith('tr'),catalog,token,take,films=[],busy=false;
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const label=id=>id.startsWith('tr')?'Türkçe':'English';
const role=id=>label(id)+' · '+(id.endsWith('female')?t('Kadın','Female'):t('Erkek','Male'));
const current=()=>document.querySelector('input:checked')?.value;
const counter=()=>$('counter').textContent=$('text').value.length+' / 500';
const dialog=document.querySelector('dialog');
function localize(){
 document.documentElement.lang=tr?'tr':'en';
 const labels={
  lang:t('EN','TR'),local:t('YEREL SES','LOCAL AUDIO'),back:t('← Stüdyo','← Studio'),
  heading:t('Ses kütüphanesi','Voice library'),library:t('01 / Bir ses seç','01 / Choose a voice'),
  script:t('02 / Seslendirme','02 / Narration'),copy:t('Okunacak metin','Script'),
  info:t('Dört sentetik sesi dinle, ardından kendi metnini okut. Bu sesler kurgu ve zamanlama denemeleri içindir.','Listen to four synthetic voices and try your own script. These voices are designed for timing and rough cuts.'),
  limit:t('Tek satır, en fazla 500 karakter','One line, up to 500 characters'),create:t('Seslendirmeyi hazırla','Create narration'),
  download:t('WAV indir','Download WAV'),mixLabel:t('03 / Videoya ekle','03 / Add to film'),mix:t('Yeni MP4 oluştur','Make a new MP4'),
  target:t('Önceki MP4 çıktıları','Previous MP4 exports'),at:t('Başlangıç (saniye)','Start time (seconds)'),
  bed:t('Eski sesin seviyesi %18’e iner. İlk video korunur.','The original soundtrack plays at 18% gain. The first video is preserved.'),
  save:t('MP4 indir','Download MP4'),approve:t('Onayla','Approve'),cancel:t('Vazgeç','Cancel'),
  scope:t('Bu işlem yerel çalışır. Çıktı bilgisayarındaki exports klasörüne kaydedilir.','Runs locally and saves the result in your exports folder.')
 };
 for(const [id,value] of Object.entries(labels))$(id).textContent=value;
 document.title=labels.heading+' · Motion Foundry';
 $('lang').ariaLabel=t('Switch to English','Türkçeye geç');
 $('recording').ariaLabel=labels.script;
 for(const node of document.querySelectorAll('article')){
  const name=role(node.querySelector('input').value);
  node.querySelector('span').textContent=name;
  node.querySelector('audio').ariaLabel=name;
 }
 if(!films.length)$('film').replaceChildren(new Option(t('Önce bir MP4 oluştur','Create an MP4 first'),''));
}
function resetFilm(){
 $('filmResult').hidden=true;
 $('screen').pause();
 $('screen').removeAttribute('src');
 $('save').removeAttribute('href');
 $('status').textContent='';
}
function reset(){
 resetFilm();take=null;
 $('result').hidden=true;
 $('recording').pause();$('recording').removeAttribute('src');
 $('download').removeAttribute('href');
 counter();
}
function lock(value){
 busy=value;
 for(const el of document.querySelectorAll('main input, main select, main button, textarea, #lang'))el.disabled=value;
 $('mix').disabled=value||!films.length;
 $('create').disabled=value||!catalog?.available;
}
async function get(path,input){
 const response=await fetch(path,input?{method:'POST',headers:{'Content-Type':'application/json','X-Motion-Token':token},body:JSON.stringify(input)}:{});
 if(!response.ok)throw Error('Request failed');
 return response.json();
}
async function act(speech){
 if(busy)return;
 const id=speech?'voice':'mix',url='/api/'+id;
 const input=speech?{voice:current(),text:$('text').value.trim()}:{id:$('film').value,voiceId:take?.id,startMs:Math.round($('start').valueAsNumber*1000),bedGain:.18};
 if(!speech&&!$('start').reportValidity())return;
 if(speech)reset();else resetFilm();
 lock(true);
 try{
  const request={language:tr?'tr':'en',input};
  const plan=await get(url,request);
  if(!plan.reviewId||!plan.canProceed){$('status').textContent=plan.question;return}
  $('question').textContent=plan.question;
  $('review').textContent=plan.summary+'\n\n'+role(current())+'\n'+(speech?input.text:
   $('film').selectedOptions[0].text+' · '+input.startMs+' ms\n'+$('bed').textContent);
  dialog.returnValue='';
  const answer=new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true}));
  dialog.showModal();
  if(await answer!=='yes')return;
  $('status').textContent=t('Hazırlanıyor…','Working…');
  const output=await get(url,{...request,reviewId:plan.reviewId});
  if(speech){
   take=output;
   $('result').hidden=false;$('recording').src=output.url;$('download').href=output.url;
   $('status').textContent=output.seconds.toFixed(2)+' s · '+t('Telaffuzu kontrol et.','Check the pronunciation.');
  }else{
   $('filmResult').hidden=false;$('screen').src=output.url;$('save').href=output.url;
   $('status').textContent=output.sound.integratedLUFS+' LUFS · '+output.sound.truePeakDbTP+' dBTP';
  }
 }catch{
  $('status').textContent=speech?t('Tek satır Türkçe veya İngilizce metin kullan. Gerekirse sayfayı yenile.','Use one line of Turkish or English text. Refresh the page if needed.'):
   t('Sesin videoya sığdığını ve kaynakların değişmediğini kontrol et.','Check that the voice fits the film and sources are unchanged.');
 }finally{lock(false);$(speech?'create':'mix').focus()}
}
$('lang').onclick=()=>{tr=!tr;try{localStorage.setItem('mf.lang',tr?'tr':'en')}catch{}localize()};
$('text').oninput=reset;
$('create').onclick=()=>act(true);
$('mix').onclick=()=>act(false);
$('film').onchange=$('start').oninput=resetFilm;
document.addEventListener('play',event=>{
 for(const other of document.querySelectorAll('audio,video'))if(other!==event.target)other.pause();
},true);
localize();
try{
 [catalog,{token},films]=await Promise.all([get('/api/voices'),get('/api/session'),get('/api/deliveries')]);
 films=films.filter(f=>f.format==='mp4');
 if(films.length)$('film').replaceChildren(...films.map(f=>new Option(f.title+' · '+f.duration+' s · '+f.id.slice(-6),f.id)));
 for(const item of catalog.voices){
  const node=document.createElement('article');
  node.innerHTML='<label><input type="radio" name="preset"><span></span></label><audio controls preload="metadata"></audio><p></p>';
  const radio=node.querySelector('input');
  radio.value=item.voice;radio.checked=item.language===(tr?'tr':'en')&&item.gender==='female';
  radio.onchange=()=>{if(!catalog.voices.some(v=>v.transcript===$('text').value))return reset();$('text').value=item.transcript;reset()};
  node.querySelector('audio').src='/voice-samples/'+item.voice+'.wav';
  node.querySelector('p').lang=item.language;
  node.querySelector('p').textContent=item.transcript;
  $('choices').append(node);
 }
 $('text').value=catalog.voices.find(v=>v.voice===current()).transcript;
 localize();counter();lock(false);
 if(!catalog.available)$('status').textContent=t('Ses motorunu kontrol et.','Check the installed voice engine.');
}catch{$('status').textContent=t('Stüdyo bağlantısını kontrol et.','Check the Studio connection.')}
