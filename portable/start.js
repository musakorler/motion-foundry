import {reviewClaims} from '../src/claim-review.js';
import {planShots} from '../src/storyboard.js';
import {board,sampleBrief} from '../studio/board.js';
import {createStory} from '../engines/story.js';
import {interpret} from '../src/intent.js';
import {episode,initial,loadPhoto,resume,sizes,validDuration} from './scene.js';
import {recordingFormat,record} from './record.js';

const $=id=>document.getElementById(id);
let tr=true,playing=0,frame=1,current,scene,original,world=initial,preset='1',recording=null,media=null,unsaved=false;
const t=(turkish,english)=>tr?turkish:english;
const labels={
 planner:['Çok sahneli film planla','Plan a multi-shot film'],capacity:['3–120 sn · 32.000 karakter','3–120 s · 32,000 characters'],
 planHelp:['Bu dosyada çekim planını ücretsiz hazırla ve JSON olarak indir. Video kaydı ana ekranda 3–15 saniyedir. Montaj ve isteğe bağlı ücretli üretim için tam Studio’da Yapay zekâ → Kaydedilmiş planı aç seçeneğini kullan.','Plan locally and save a JSON shot list. The main screen records 3–15 s. For assembly or optional paid generation, use Generate with AI → Open saved plan in the full Studio.'],
 brief:['Fikrini veya zaman kodlu senaryonu yaz','Enter an idea or a timed script'],back:['Kapat','Close'],sample:['Örnek senaryo','Sample script'],plan:['Planı göster →','Preview plan →'],
 open:['Proje aç','Open project'],save:['Projeyi kaydet','Save project'],studio:['Tam stüdyo ↗','Full studio ↗'],
 offline:['Çevrimdışı çalışır','Works offline'],heading:['İlk sahneni oluştur','Create your first scene'],
 add:['Görsel ekle','Add image'],guide:['Hızlı komut','Quick direction'],apply:['Uygula','Apply'],
 panel:['Sahne ayarları','Scene controls'],reset:['Sıfırla','Reset'],title:['Başlık','Title'],kicker:['Üst yazı','Eyebrow'],
 ratio:['Kadraj','Aspect'],duration:['Süre','Duration'],movement:['Kamera hareketi','Camera movement'],
 base:['Özgün hareket','Original motion'],left:['Sola kaydır','Slide left'],right:['Sağa kaydır','Slide right'],
 in:['Yakınlaş','Push in'],out:['Uzaklaş','Pull back'],music:['Çıktıya müzik ekle','Add music to export'],
 create:['Videoyu oluştur','Create video'],cancel:['İptal','Cancel'],ready:['Video hazır','Video ready'],download:['Videoyu indir','Download video'],
 license:['Lisans ↗','License ↗'],privacy:['Görseller bu cihazda işlenir. Çıkmadan önce projeni dosya olarak kaydet.','Images stay on this device. Save a project file before leaving.'],
 more:['Tam stüdyoya geç','Move to the full studio'],
 extra:['Bu sayfa tarayıcıda kısa animasyonlar üretir. Bir fotoğraf veya Kepler sahnesiyle başlayabilirsin. Tam sürümde kendi çekimlerini düzenleyebilir, yeni karakterler ekleyebilir ve ProRes MOV alabilirsin.','This page makes short browser animations with a photo or the Kepler cast. The full studio adds footage editing, custom characters and ProRes MOV.'],
 how:['Tam paket için ZIP’i çıkarıp SETUP.html dosyasını aç. Kurulum internet gerektirir. Burada kaydettiğin .mfstory.json dosyasını Sahneler → Aç ile içeri al.','Extract the full ZIP and open SETUP.html. Installation requires internet. Use Stories → Open to import the .mfstory.json file saved here.'],
 zip:['Tam paketi indir ↓','Download full ZIP ↓'],steps:['Kurulum adımları ↗','Installation guide ↗']
};
const example=()=>t('Dikey, 6 saniye, yakınlaş, “Yeni bir sinyal”','Portrait, 6 seconds, zoom in, “A new signal”');
const other=()=>t('Süre, kadraj, kamera, müzik ve tırnak içinde başlık. Boş bırakırsan örneği uygular.','Use duration, aspect, camera, music or a quoted title. Leave blank to apply the example.');
const durationError=()=>t('3–15 aralığında tam saniye gir. Örneğin 4 saniye.','Use whole seconds (3–15), for example 4 seconds.');
const canExport=()=>validDuration(current?.duration)&&current.duration===Number($('duration').value);
const titleOf=n=>n==='1'?t('İlk sinyal','First signal'):n==='2'?t('Yakın temas','Close encounter'):t('Bir an','A moment');
function failure(message){
 $('alert').textContent=message;$('alert').hidden=false;$('alert').scrollIntoView({block:'nearest'});
}
function hideError(){$('alert').hidden=true}
function lock(value){
 $('workspace').inert=value;document.querySelector('nav').inert=value;
}
function setLabels(){
 document.documentElement.lang=tr?'tr':'en';$('lang').textContent=tr?'EN':'TR';
 for(const node of document.querySelectorAll('[data-i]'))node.textContent=t(...labels[node.dataset.i]);
 const seconds=$('duration').value;
 $('duration').replaceChildren();
 for(let i=3;i<=15;i++)$('duration').add(new Option(i+t(' sn',' s'),i));
 $('duration').value=seconds||'6';
 $('scrub').setAttribute('aria-label',t('Zaman çizelgesi','Timeline'));
 $('close').setAttribute('aria-label',t('Kapat','Close'));
 $('preview').setAttribute('aria-label',t('Sahne önizlemesi','Scene preview'));
 $('guide').href='https://github.com/musakorler/motion-foundry/blob/v1.5.0/docs/'+t('first.tr.md','first.md');
 $('idea').placeholder=example();$('feedback').textContent=other();
 playerLabel();updateFormat();
}
function updateFormat(){
 const format=recordingFormat($('audio').checked);
 $('create').disabled=!format;
 $('hint').textContent=format?format.toUpperCase()+t(' · Video oluşana kadar bu sekmeyi açık ve önde tut. Önizleme sessizdir.',' · Keep this tab visible while recording. The preview is silent.'):
 t('Bu tarayıcı kaydı desteklemiyor. Müziği kapatmayı, masaüstü Chrome’u veya tam stüdyoyu dene.','Recording unavailable. Try turning off music, using desktop Chrome or saving your project for the full studio.');
}
function values(){
 return {preset,move:$('move').value,ratio:$('ratio').value,duration:Number($('duration').value),
 audio:$('audio').checked,kicker:$('kicker').value.trim(),title:$('title').value.trim()};
}
function stamp(s){return '00:'+String(Math.floor(s)).padStart(2,'0')+'.'+Math.floor(s*10)%10}
function display(s){
 frame=Math.min(current.duration,Math.max(0,s));scene.draw($('preview'),current,frame);
 $('time').textContent=stamp(frame);$('scrub').value=frame;
}
function playerLabel(){
 $('play').textContent=playing?'Ⅱ':'▶';
 $('play').setAttribute('aria-label',playing?t('Duraklat','Pause'):t('Oynat','Play'));
}
function stop(){cancelAnimationFrame(playing);playing=0;playerLabel()}
function play(){
 if(playing)return stop();
 if(frame>=current.duration)frame=0;
 const from=performance.now()-1000*frame;
 function tick(now){
  display((now-from)/1000);
  if(frame<current.duration)playing=requestAnimationFrame(tick);
  else stop();
 }
 playing=requestAnimationFrame(tick);playerLabel();
}
function changed(dirty=true){
 if(!scene)return;
 const controls=values();
 if(!validDuration(controls.duration))return failure(durationError());
 stop();hideError();
 current=episode(world,controls);
 if(dirty)unsaved=true;
 $('scrub').max=current.duration;$('end').textContent=stamp(current.duration);
 $('technical').textContent=current.width+' × '+current.height+'  ·  '+current.duration+' s  ·  24 fps'+t(' hedef',' target');
 $('preview').width=current.width;$('preview').height=current.height;
 display(Math.min(1,current.duration*.25));updateFormat();
}
async function choose(next,options,dirty){
 stop();lock(true);
 try{
  const nextScene=next===initial?original:await createStory(next);
  if(scene&&scene!==original)scene.dispose();
  scene=nextScene;world=next;preset=options.preset;
  for(const field of ['title','kicker','ratio','move','duration'])$(field).value=options[field];
  $('audio').checked=options.audio;
  for(const [i,btn] of Array.from(document.querySelectorAll('.shot')).entries())btn.setAttribute('aria-pressed',String(Number(preset)===i+1));
  $('idea').value='';$('feedback').textContent=other();unsaved=dirty;changed(false);
 }finally{lock(false)}
}
const defaults=p=>({preset:p,title:titleOf(p),kicker:p==='3'?'':('K E P L E R    /    0 '+p),duration:6,move:'natural',audio:!!recordingFormat(true),ratio:'16:9'});
const mayLeave=()=>!unsaved||confirm(t('Kaydedilmemiş değişiklikler var. Sahne değiştirilsin mi?','Discard unsaved scene changes?'));
function command(){
 const text=$('idea').value.trim()||example();
 let v;
 try{v=interpret({mode:'story',prompt:text,language:tr?'tr':'en',aspect:'auto',world:'kepler'})}
 catch{$('feedback').textContent=durationError();return}
 // Story mode reads unsigned times. Only inspect unquoted text for a minus sign.
 if((v.duration!=null&&!validDuration(v.duration))||/(?:^|[\s,:;=(])[-‐‑‒–—−]\s*\d/.test(v.s)){
  $('feedback').textContent=durationError();return;
 }
 if(v.title.length>52||(v.aspect&&!Object.hasOwn(sizes,v.aspect))){
  $('feedback').textContent=t('Listeden bir kadraj ve en çok 52 karakterlik bir başlık kullan.','Use a listed aspect and a title up to 52 characters.');return;
 }
 const move=v.zoom===1?'in':v.zoom===-1?'out':v.direction===1?'right':v.direction===-1?'left':null;
 const list=[];
 for(const [name,value] of Object.entries({move,title:v.title,duration:v.duration,ratio:v.aspect})){
  if(!value)continue;
  $(name).value=value;list.push($(name).selectedOptions?.[0]?.text||value);
 }
 if(v.sound!==undefined){$('audio').checked=v.sound;list.push(v.sound?t('Müzikli','Music'):t('Sessiz','Silent'))}
 if(list.length)changed();
 $('feedback').textContent=list.length?t('Uygulandı · ','Applied · ')+list.join(' · '):t('Komut tanınmadı. ','Unrecognized direction. ')+other();
}
function clearOutput(){
 if(media){$('movie').pause();$('movie').removeAttribute('src');$('movie').load();URL.revokeObjectURL(media);media=null}
 $('ready').hidden=true;$('result').hidden=true;
}
async function exportMovie(){
 if(recording)return;
 if(!canExport())return failure(durationError());
 const claims=reviewClaims(current,tr?'tr':'en');
 if(claims.blockers.length)return failure(claims.blockers[0]);
 stop();lock(true);hideError();clearOutput();
 const take=current,ab=new AbortController();
 recording=ab;$('progress').value=0;
 $('progressLabel').textContent=t('Oluşturuluyor…','Recording…');
 $('making').hidden=false;$('result').hidden=false;
 $('result').scrollIntoView({block:'nearest'});
 try{
  const {format,blob}=await record({width:take.width,height:take.height,fps:take.fps,duration:take.duration,audio:take.audio,signal:ab.signal,
   async draw(canvas,s){
    await scene.frame(canvas,take,s);
    const screen=$('preview');screen.getContext('2d').drawImage(canvas,0,0);
    frame=s;$('time').textContent=stamp(s);$('scrub').value=s;
   },
   onProgress(f){$('progress').value=f}
  });
  media=URL.createObjectURL(blob);
  $('movie').src=media;$('download').href=media;$('download').download=take.id+'.'+format;
  $('summary').textContent=take.title+' · '+format.toUpperCase()+' · '+(blob.size/1048576).toFixed(1)+' MiB';
  $('ready').hidden=false;$('result').scrollIntoView({block:'nearest'});
 }catch(e){
  clearOutput();
  if(e.code==='MISSING_AUDIO')failure(e.message);
  else if(e.name!=='AbortError')failure(t('Kayıt tamamlanamadı. Sekmeyi önde tutarak veya müziği kapatarak tekrar dene. Projeni kaydedip tam stüdyoya da aktarabilirsin.','Recording failed. Keep this tab visible, try without music or save a project for the full studio.'));
 }finally{
  $('making').hidden=true;recording=null;lock(false);display(Math.min(1,take.duration/4));
 }
}
function save(){
 if(!canExport())return failure(durationError());
 const file=new Blob([JSON.stringify({world,episode:current})],{type:'application/json'});
 const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=current.id+'.mfstory.json';
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),45000);unsaved=false;
 $('feedback').textContent=t('İndirilen proje dosyası görselleri de içerir. Proje aç ile yeniden kullanabilirsin.','The project includes its images. Use Open project to continue from the saved file.');
}
async function load(input,photo){
 const file=input.files[0];input.value='';
 if(!file||!mayLeave())return;
 lock(true);hideError();stop();
 try{
  const v=photo?{world:await loadPhoto(file),controls:defaults('3')}:await resume(file);
  await choose(v.world,v.controls,photo);
 }catch(e){failure(photo?t('En çok 16 MiB ve 48 MP boyutunda bir PNG, JPEG veya WebP dosyası seç.','Choose a PNG, JPEG or WebP up to 16 MiB and 48 MP.'):
  t('START ile kaydettiğin özgün .mfstory.json dosyasını seç. Diğer projeleri tam stüdyoda aç.','Choose a .mfstory.json saved with Start. Use the full studio for other projects.'))}
 finally{lock(false)}
}
async function init(){
 setLabels();original=await createStory(initial);
 for(const n of ['1','2']){
  const control=defaults(n),thumb=$('s'+n).querySelector('canvas');
  const tmp=document.createElement('canvas');
  await original.frame(tmp,episode(initial,control),2.5);
  thumb.getContext('2d').drawImage(tmp,0,0,thumb.width,thumb.height);
  $('s'+n).onclick=()=>{if(mayLeave())choose(initial,defaults(n),false)};
 }
 await choose(initial,defaults('1'),false);
 $('lang').onclick=()=>{
  const isDefault=$('title').value===titleOf(preset);
  tr=!tr;setLabels();if(isDefault){$('title').value=titleOf(preset);changed(false)}
 };
 $('boardOpen').onclick=()=>{
  stop();$('planner').showModal();$('longPrompt').focus();
 };
 $('boardClose').onclick=()=>$('planner').close();
 const clearBoard=()=>{$('planOutput').replaceChildren();$('planError').hidden=true};
 $('longPrompt').oninput=clearBoard;
 $('boardSample').onclick=()=>{clearBoard();$('longPrompt').value=sampleBrief(t)};
 $('boardPreview').onclick=()=>{
  clearBoard();
  try{
   const p=planShots({prompt:$('longPrompt').value,language:tr?'tr':'en'});
   board($('planOutput'),p,t);$('planOutput').scrollIntoView({block:'start'});
  }catch(e){$('planError').textContent=e.message;$('planError').hidden=false}
 };
 $('help').onclick=()=>$('about').showModal();$('close').onclick=()=>$('about').close();
 $('play').onclick=play;$('scrub').oninput=()=>{stop();display(+$('scrub').value)};
 $('reset').onclick=()=>{if(mayLeave())choose(world,defaults(preset),preset==='3')};
 for(const field of ['title','kicker','ratio','duration','move','audio'])$(field).oninput=()=>changed();
 $('photo').onclick=()=>$('imageInput').click();$('imageInput').onchange=()=>load($('imageInput'),true);
 $('restore').onclick=()=>$('projectInput').click();$('projectInput').onchange=()=>load($('projectInput'),false);
 $('save').onclick=save;$('create').onclick=exportMovie;$('cancel').onclick=()=>recording?.abort();
 $('apply').onclick=command;$('idea').onkeydown=e=>{if(e.key==='Enter')command()};
 window.addEventListener('beforeunload',e=>{if(unsaved||recording){e.preventDefault();e.returnValue=''}});
}
init().catch(()=>failure('Güncel bir masaüstü tarayıcıda açın. / Open in a current desktop browser.'));
