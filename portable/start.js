import {reviewClaims} from '../src/claim-review.js';
import {planShots} from '../src/storyboard.js';
import {board,sampleBrief} from '../studio/board.js';
import {createStory} from '../engines/story.js';
import {interpret} from '../src/intent.js';
import {directLayers} from '../src/story-action.js';
import {pavilionTitle,pavilionLabel} from './pavilion.js';
import {episode,initial,pavilion,loadPhoto,resume,sizes,validDuration} from './scene.js';
import {recordingFormat,record} from './record.js';

const $=id=>document.getElementById(id);
let tr=true,playing=0,frame=1,current,scene,original,coast,world=pavilion,preset='4',filmTimer,recording=null,media=null,unsaved=false;
const t=(turkish,english)=>tr?turkish:english;
const labels={
 planner:['Çok sahneli film planla','Plan a multi-shot film'],capacity:['3–120 sn · 32.000 karakter','3–120 s · 32,000 characters'],
 planHelp:['Bu dosyada çekim planını ücretsiz hazırla ve JSON olarak indir. Video kaydı ana ekranda 3–15 saniyedir. Montaj ve isteğe bağlı ücretli üretim için tam Studio’da Yapay zekâ → Kaydedilmiş planı aç seçeneğini kullan.','Plan locally and save a JSON shot list. The main screen records 3–15 s. For assembly or optional paid generation, use Generate with AI → Open saved plan in the full Studio.'],
 brief:['Fikrini veya zaman kodlu senaryonu yaz','Enter an idea or a timed script'],back:['Kapat','Close'],sample:['Örnek senaryo','Sample script'],plan:['Planı göster →','Preview plan →'],
 open:['Proje aç','Open project'],save:['Projeyi kaydet','Save project'],studio:['Tam stüdyo ↗','Full studio ↗'],
 offline:['ÇEVRİMDIŞI','OFFLINE'],heading:['Sahne editörü','Scene editor'],
 skip:['Sahne ayarlarına geç','Skip to scene controls'],source:['Sahne seç','Choose scene'],
 add:['Görsel ekle','Add image'],guide:['Hızlı komut','Quick direction'],apply:['Uygula','Apply'],
 panel:['Sahne ayarları','Scene controls'],reset:['Sıfırla','Reset'],title:['Başlık','Title'],kicker:['Üst yazı','Eyebrow'],
 ratio:['Kadraj','Aspect'],duration:['Süre','Duration'],movement:['Kamera hareketi','Camera movement'],
 base:['Özgün hareket','Original motion'],left:['Sola kaydır','Slide left'],right:['Sağa kaydır','Slide right'],
 in:['Yakınlaş','Push in'],out:['Uzaklaş','Pull back'],music:['Çıktıya müzik ekle','Add music to export'],
 create:['Dışa aktar','Export video'],cancel:['İptal','Cancel'],ready:['Video hazır','Video ready'],download:['Videoyu indir','Download video'],
 license:['Lisans ↗','License ↗'],privacy:['Görseller bu cihazda işlenir. Çıkmadan önce projeni dosya olarak kaydet.','Images stay on this device. Save a project file before leaving.'],
 more:['Tam stüdyoya geç','Move to the full studio'],
 extra:['Bu sayfa tarayıcıda kısa animasyonlar üretir. Mimari bir sahne, bir fotoğraf veya Kepler karakterleriyle başlayabilirsin. Tam sürümde kendi çekimlerini düzenleyebilir, yeni karakterler ekleyebilir ve ProRes MOV alabilirsin.','This page makes short browser animations with architecture, a photo or the Kepler cast. The full studio adds footage editing, custom characters and ProRes MOV.'],
 how:['Tam paket için ZIP’i çıkarıp SETUP.html dosyasını aç. Kurulum internet gerektirir. Burada kaydettiğin .mfstory.json dosyasını Sahneler → Aç ile içeri al.','Extract the full ZIP and open SETUP.html. Installation requires internet. Use Stories → Open to import the .mfstory.json file saved here.'],
 zip:['Tam paketi indir ↓','Download full ZIP ↓'],steps:['Kurulum adımları ↗','Installation guide ↗']
};
const example=()=>t('Dikey, 6 saniye, yakınlaş, “Deniz kıyısı”','Portrait, 6 seconds, zoom in, “At the water’s edge”');
const other=()=>t('Süre, kadraj, kamera, müzik ve tırnak içinde başlık. Boş bırakırsan örneği uygular.','Use duration, aspect, camera, music or a quoted title. Leave blank to apply the example.');
const durationError=()=>t('3–15 aralığında tam saniye gir. Örneğin 4 saniye.','Use whole seconds (3–15), for example 4 seconds.');
const canExport=()=>validDuration(current?.duration)&&current.duration===Number($('duration').value);
const titleOf=n=>n==='4'?pavilionTitle(tr):n==='1'?t('İlk sinyal','First signal'):n==='2'?t('Yakın temas','Close encounter'):t('Bir an','A moment');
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
 $('lang').setAttribute('aria-label',t('Switch to English','Türkçeye geç'));
 $('previous').setAttribute('aria-label',t('Önceki kare','Previous frame'));
 $('next').setAttribute('aria-label',t('Sonraki kare','Next frame'));
 for(const n of ['1','2','4'])$('s'+n).querySelector('span').textContent=titleOf(n);
 $('guide').href='https://github.com/musakorler/motion-foundry/blob/v1.8.0/docs/'+t('first.tr.md','first.md');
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
function stamp(s){
 const frames=Math.floor(s*current.fps+1e-7);
 return '00:'+String(Math.floor(frames/current.fps)).padStart(2,'0')+':'+String(frames%current.fps).padStart(2,'0');
}
function display(s){
 frame=Math.min(current.duration,Math.max(0,s));scene.draw($('preview'),current,frame);
 $('time').textContent=stamp(frame);$('scrub').value=frame;
}
function playerLabel(){
 $('play').classList.toggle('pause',!!playing);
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
// Render a lightweight seek strip only after edits settle. No autoplay and
// no frame-by-frame live region announcements for keyboard/screen reader users.
function filmstrip(){
 const ctx=$('frames').getContext('2d'),take=current;
 const tmp=document.createElement('canvas');
 const width=Math.round(160*take.width/take.height),height=160;
 const small={...take,width,height};
 ctx.fillStyle='#121314';ctx.fillRect(0,0,1440,90);
 for(let i=0;i<9;i++){
  scene.draw(tmp,small,take.duration*(i+.5)/9);
  const span=90*width/height;
  ctx.drawImage(tmp,i*160+(160-span)/2,0,span,90);
  ctx.fillStyle='#111213';ctx.fillRect(i*160,0,2,90);
 }
}
function changed(dirty=true){
 if(!scene)return;
 const controls=values();
 if(!validDuration(controls.duration))return failure(durationError());
 stop();hideError();
 current=episode(world,controls);
 if(dirty)unsaved=true;
 clearTimeout(filmTimer);filmTimer=setTimeout(filmstrip,95);
 const alt=preset==='4'?t('Kıyıdaki kemerli yapı, ilerleyen gölgeler ve suya yansıyan ışık','Arched pavilion on the coast, moving shadows and reflections on water'):
  preset==='3'?t('Yüklediğin fotoğraf','Your photograph'):t('Kepler gözlemevi, Mira ve Piko','Kepler observatory, Mira and Piko');
 $('preview').setAttribute('aria-label',[alt,controls.kicker,controls.title].filter(Boolean).join(' · '));
 $('scrub').max=current.duration;$('end').textContent=stamp(current.duration);
 $('technical').textContent=current.width+' × '+current.height+'  ·  '+current.duration+' s  ·  24 fps'+t(' hedef',' target');
 $('preview').width=current.width;$('preview').height=current.height;
 display(Math.min(1,current.duration*.25));updateFormat();
}
async function choose(next,options,dirty){
 stop();lock(true);
 try{
  const nextScene=next===initial?original:next===pavilion?coast:await createStory(next);
  if(scene&&scene!==original&&scene!==coast)scene.dispose();
  scene=nextScene;world=next;preset=options.preset;
  for(const field of ['title','kicker','ratio','move','duration'])$(field).value=options[field];
  $('audio').checked=options.audio;
  for(const btn of document.querySelectorAll('[data-preset]'))btn.setAttribute('aria-pressed',String(preset===btn.dataset.preset));
  $('idea').value='';$('feedback').textContent=other();unsaved=dirty;changed(false);
 }finally{lock(false)}
}
const defaults=p=>({preset:p,title:titleOf(p),kicker:p==='4'?pavilionLabel(tr):p==='3'?'':('K E P L E R    /    0 '+p),duration:6,move:'natural',audio:!!recordingFormat(true),ratio:'16:9'});
const mayLeave=()=>!unsaved||confirm(t('Kaydedilmemiş değişiklikler var. Sahne değiştirilsin mi?','Discard unsaved scene changes?'));
function command(){
 const text=$('idea').value.trim()||example();
 let v;
 try{v=interpret({mode:'story',prompt:text,language:tr?'tr':'en',aspect:'auto',world:preset==='4'?'pavilion':preset==='3'?'none':'kepler'})}
 catch{$('feedback').textContent=durationError();return}
 // Story mode reads unsigned times. Only inspect unquoted text for a minus sign.
 if((v.duration!=null&&!validDuration(v.duration))||/(?:^|[\s,:;=(])[-‐‑‒–—−]\s*\d/.test(v.s)){
  $('feedback').textContent=durationError();return;
 }
 if(v.title.length>52||(v.aspect&&!Object.hasOwn(sizes,v.aspect))){
  $('feedback').textContent=t('Listeden bir kadraj ve en çok 52 karakterlik bir başlık kullan.','Use a listed aspect and a title up to 52 characters.');return;
 }
 // The quick editor moves only the camera. Never translate cast directions
 // into an unrelated camera pan or apply only half of a compound move.
 const {moves,blockers}=directLayers(initial.assets,v.s,tr);
 const [camera]=moves.values();
 const location=initial.assets.find(a=>a.role==='location');
 if(blockers.length||camera&&(camera.id!==location.id||camera.hold||camera.jump||camera.vertical||camera.zoom&&camera.direction)){
  $('feedback').textContent=blockers[0]||t('Tek kamera hareketi seçin. Karakterleri ayrı yönlendirmek için tam Studio’da Sahne kur seçeneğini kullanın.',
   'Choose one camera move. To direct individual characters, use Direct a scene in the full Studio.');
  return;
 }
 const move=camera?.zoom===1?'in':camera?.zoom===-1?'out':camera?.direction===1?'right':camera?.direction===-1?'left':null;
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
 $('result').scrollIntoView({block:'nearest'});$('cancel').focus({preventScroll:true});
 try{
  const {format,blob,samples}=await record({width:take.width,height:take.height,fps:take.fps,duration:take.duration,audio:take.audio,signal:ab.signal,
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
  const target=Math.ceil(take.duration*take.fps);
  $('summary').textContent+=samples?
   ' · '+samples+' / '+target+t(' kare',' frames')+(samples===target?'':t(' · Kare sayısı hedeften farklı. Tam Studio’da tekrar üretin.',' · Frame count differs. Render in Studio for exact timing.')):
   t(' · Gerçek zamanlı kayıt. Kare sayısı doğrulanamadı.',' · Real-time recording. Frame count unavailable.');
  $('ready').hidden=false;$('result').scrollIntoView({block:'nearest'});
 }catch(e){
  clearOutput();
  if(e.code==='MISSING_AUDIO')failure(e.message);
  else if(e.name!=='AbortError')failure(t('Kayıt tamamlanamadı. Sekmeyi önde tutarak veya müziği kapatarak tekrar dene. Projeni kaydedip tam stüdyoya da aktarabilirsin.','Recording failed. Keep this tab visible, try without music or save a project for the full studio.'));
 }finally{
  $('making').hidden=true;recording=null;lock(false);display(Math.min(1,take.duration/4));
  ($('ready').hidden?$('create'):$('download')).focus({preventScroll:true});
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
 setLabels();[original,coast]=await Promise.all([createStory(initial),createStory(pavilion)]);
 $('showScenes').onclick=()=>{stop();$('samples').showModal()};
 $('hideScenes').onclick=()=>$('samples').close();
 for(const n of ['4','1','2']){
  const target=n==='4'?pavilion:initial;
  const control=defaults(n),thumb=$('s'+n).querySelector('canvas');
  const tmp=document.createElement('canvas');
  await (n==='4'?coast:original).frame(tmp,episode(target,{...control,kicker:'',title:''}),2.5);
  thumb.getContext('2d').drawImage(tmp,0,0,thumb.width,thumb.height);
  $('s'+n).onclick=()=>{if(mayLeave()){$('samples').close();choose(target,defaults(n),false)}};
 }
 await choose(pavilion,defaults('4'),false);
 $('lang').onclick=()=>{
  const isDefault=$('title').value===titleOf(preset);
  const isLabel=preset==='4'&&$('kicker').value===pavilionLabel(tr);
  tr=!tr;setLabels();
  if(isDefault)$('title').value=titleOf(preset);
  if(isLabel)$('kicker').value=pavilionLabel(tr);
  changed(false);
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
 for(const [name,by] of [['previous',-1],['next',1]])$(name).onclick=()=>{stop();display(frame+by/current.fps)};
 $('scrub').onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();stop();display(frame+(e.key==='ArrowLeft'?-1:1)/current.fps);
  }
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 $('reset').onclick=()=>{if(mayLeave())choose(world,defaults(preset),preset==='3')};
 for(const field of ['title','kicker','ratio','duration','move','audio'])$(field).oninput=()=>changed();
 $('photo').onclick=()=>$('imageInput').click();$('imageInput').onchange=()=>load($('imageInput'),true);
 $('restore').onclick=()=>$('projectInput').click();$('projectInput').onchange=()=>load($('projectInput'),false);
 $('save').onclick=save;$('create').onclick=exportMovie;$('cancel').onclick=()=>recording?.abort();
 $('apply').onclick=command;$('idea').onkeydown=e=>{if(e.key==='Enter')command()};
 window.addEventListener('beforeunload',e=>{if(unsaved||recording){e.preventDefault();e.returnValue=''}});
}
init().catch(()=>failure('Güncel bir masaüstü tarayıcıda açın. / Open in a current desktop browser.'));
