import {presetSamples} from '/finish-presets.js';

const $=id=>document.getElementById(id);
const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node};
let tr=navigator.language.startsWith('tr');
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const words={
 voiceDraft:['Metinden ses taslağı · Piper','Voice draft from text · Piper'],
 voiceHint:['Yapılandırılan yerel modelle bir önizleme oluşturun. Ses ve model kullanım haklarını kontrol edin.','Preview with your configured local model. Check usage rights for the voice and model.'],
 voiceMissing:['Yerel Piper ayarı gerekli · MOTION_PIPER_BIN ve MOTION_PIPER_MODEL','Set up local Piper · MOTION_PIPER_BIN and MOTION_PIPER_MODEL'],
 line:['Okunacak metin','Narration text'],previewVoice:['Ses taslağı oluştur','Create voice preview'],
 listen:['Dinledim, bu konuma ekle','I listened, add here'],
 autoText:['Konuşmadan altyazı · Whisper','Captions from speech · Whisper'],
 asrHint:['Yalnızca bu MP4’ün sesi yerelde işlenir. Kaydetmeden önce tüm metni ve zamanlamayı gözden geçirin.','Only this MP4’s audio is processed locally. Check every line and its timing before saving.'],
 asrMissing:['Yerel whisper.cpp ayarı gerekli · MOTION_WHISPER_BIN ve MOTION_WHISPER_MODEL','Set up local whisper.cpp · MOTION_WHISPER_BIN and MOTION_WHISPER_MODEL'],
 spoken:['Konuşma dili','Spoken language'],detect:['Otomatik algıla','Auto-detect'],transcribe:['Altyazı taslağı çıkar','Draft captions'],
 title:['Ses ve altyazı','Sound & captions'],film:['Video düzenle','Edit video'],
 source:['Çıktılardan MP4 seçin · en çok 20 dk','Choose an exported MP4 · up to 20 min'],
 empty:['Önce Film’de bir MP4 kaydedin.','Save an MP4 in Film to get started.'],
 hint:['Zamanı seçip ses veya altyazı ekleyin. Önizleme yaklaşıktır. Sonucu kaydettikten sonra dinleyin.',
  'Seek to the moment you want, then add audio or a caption. Preview is approximate. Listen to the saved mix.'],
 mix:['Ses miksi','Sound mix'],bed:['Video sesi','Original volume'],pick:['+ Kayıt ekle','+ Add recording'],
 effect:['+ Ses efekti','+ Sound effect'],audioNote:['En çok 12 ses. Kendi ses kaydınızı veya efektinizi seçin. Kayıtlar yalnızca dışa aktarırken yerel Studio’ya gönderilir.',
  'Up to 12 sounds. Choose your own narration or effect. Recordings go to local Studio only on export.'],
 rights:['Bu sesleri kullanma iznim var. Studio normal kapandığında veya 30 dakika işlem yapılmadığında geçici ses kopyaları silinir. Ani kapanışta dosya kalabilir.',
  'I have permission to use these recordings. Temporary audio copies are cleared after 30 minutes of inactivity or a normal server shutdown. An abrupt exit can leave files behind.'],
 captions:['Altyazılar','Captions'],import:['SRT aç','Import SRT'],addCue:['+ Altyazı ekle','+ Add caption'],
 cueNote:['Her altyazı en fazla iki satır ve toplam 240 karakter olabilir. Süreleri saniye olarak girin.',
  'Up to two plain lines and 240 characters per caption. Enter start and end in seconds.'],
 export:['Yeni MP4 kaydet','Save new MP4'],ready:['Çıktıyı inceleyin','Review the export'],
 exportNote:['FFmpeg ve FFprobe yerelde çalışır. Altyazılar açılıp kapatılabilir. Kaynak dosya korunur.',
  'FFmpeg and FFprobe run locally. Captions can be toggled. The original stays intact.'],
 start:['Başla (sn)','Start (s)'],end:['Bitiş (sn)','End (s)'],gain:['Seviye (%)','Level (%)'],
 voice:['Anlatım','Voice'],effectKind:['Efekt','Effect'],whoosh:['Geçiş','Whoosh'],click:['Tık','Click'],impact:['Darbe','Impact']
};
const word=key=>t(...words[key]);
const video=$('video'),source=$('source'),rate=48000;
let maxSourceSeconds=1200,token,items=[],current,tracks=[],cues=[],busy=false,ready=false,ctx,bed,playing=[],animation,highlight;
const pos=()=>Math.round(video.currentTime*1000);
const total=()=>Math.round((current?.duration||0)*1000);
const presetMs={whoosh:480,click:80,impact:320};
const duration=r=>r.buffer?Math.ceil(r.buffer.length/48):presetMs[r.sound];
function labels(){
 document.documentElement.lang=t('tr','en');
 document.title='Motion Foundry · '+word('title');
 for(const node of document.querySelectorAll('[data-t]'))node.textContent=word(node.dataset.t);
 $('lang').textContent=t('EN','TR');
 $('seek').setAttribute('aria-label',t('Zaman (sn)','Playhead (s)'));
 render();validate();
}
$('lang').onclick=()=>{
 tr=!tr;try{localStorage.setItem('mf.lang',t('tr','en'))}catch{}
 labels();
};
function updateTime(){
 const ms=pos();
 $('time').textContent=(ms/1000).toFixed(3);
 $('seek').value=ms/1000;
 const active=cues.find(c=>ms>=c.startMs&&ms<c.endMs);
 const text=active?.text||'';
 if($('caption').textContent!==text)$('caption').textContent=text;
 if(highlight!==active?.row){
  highlight?.classList.remove('active');
  highlight=active?.row;
  highlight?.classList.add('active');
 }
}
function tick(){
 updateTime();
 if(!video.paused)animation=requestAnimationFrame(tick);
}
function stop(){
 cancelAnimationFrame(animation);
 for(const sound of playing)sound.stop();
 playing=[];
}
function mix(){
 stop();updateTime();
 if(video.paused||video.seeking)return;
 animation=requestAnimationFrame(tick);
 if(!ctx){
  ctx=new AudioContext();
  bed=ctx.createGain();
  ctx.createMediaElementSource(video).connect(bed).connect(ctx.destination);
 }
 bed.gain.value=+$('bed').value;
 ctx.resume().catch(()=>{$('audioError').textContent=t('Önizleme için oynatın.','Press play to hear audio.')});
 if(video.muted)return;
 for(const track of tracks){
  const offset=video.currentTime-track.startMs/1000;
  if(!Number.isFinite(offset)||offset>=duration(track)/1000||track.startMs<0||!(track.gain>0&&track.gain<=2))continue;
  const sound=ctx.createBufferSource(),volume=ctx.createGain();
  sound.buffer=track.buffer||preset(track.sound);
  sound.playbackRate.value=video.playbackRate;
  volume.gain.value=video.volume*track.gain;
  sound.connect(volume).connect(ctx.destination);
  sound.start(ctx.currentTime+Math.max(0,-offset/video.playbackRate),Math.max(offset,0));
  playing.push(sound);
 }
}
for(const event of ['pause','waiting','ended','seeking'])video.addEventListener(event,stop);
for(const event of ['playing','seeked','ratechange','volumechange'])video.addEventListener(event,mix);
video.ontimeupdate=updateTime;
video.onplay=()=>$('output').pause();
$('output').onplay=()=>video.pause();
$('seek').oninput=()=>{video.currentTime=+$('seek').value;updateTime()};
$('bed').oninput=()=>{if(bed)bed.gain.value=+$('bed').value;$('level').value=Math.round(+$('bed').value*100)+'%';changed()};
$('rights').onchange=validate;
function cueIssue(list){
 let end=0;
 for(const [i,c] of list.entries()){
  const label=t('Altyazı ','Caption ')+(i+1)+' · ';
  if(!(c.startMs>=end&&c.endMs>c.startMs&&c.endMs<=total()))
   return label+t('Süreleri video içinde, sıralı ve çakışmadan girin.','Keep times in order, within the video and without overlaps.');
  const lines=c.text.trim().split('\n');
  if(c.text.length>240||lines.length>2||lines.some(s=>!s||s!==s.trim()||/[<>{}\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]|\\[Nnh]/u.test(s)))
   return label+t('En fazla iki satır düz metin ve toplam 240 karakter girin.','Use up to two plain lines and 240 characters total.');
  end=c.endMs;
 }
 return '';
}
function issue(){
 if(!ready)return '';
 const bad=tracks.findIndex(r=>!(r.startMs>=0&&r.startMs+duration(r)<=total()&&r.gain>=0&&r.gain<=2));
 if(bad>=0)return t('Ses ','Sound ')+(bad+1)+' · '+t('Sesi videonun içine yerleştirin. Seviye %0–200 olabilir.',
  'Fit this sound inside the video. Use a level of 0–200%.');
 if(!tracks.length&&!cues.length&&+$('bed').value===1)return t('Ses veya altyazı ekleyin.','Add sound or captions.');
 return cueIssue(cues);
}
function validate(){
 const uploads=tracks.some(r=>r.buffer),problem=issue();
 $('editor').disabled=!ready||busy;
 source.disabled=!items.length||busy;
 $('lang').disabled=busy;
 $('seek').disabled=!ready;
 $('pick').disabled=$('effect').disabled=tracks.length>=12;
 $('addCue').disabled=cues.length>=600;
 $('approval').hidden=!uploads;
 $('problem').textContent=problem;
 $('export').disabled=busy||!ready||!!problem||(uploads&&!$('rights').checked);
}
function changed(){
 $('status').textContent='';
 $('result').hidden=true;$('output').pause();
 validate();mix();
}
function input(label,value,fn,level=false){
 const box=el('label',label),field=el('input');
 field.type='number';field.min=0;field.max=level?200:total()/1000;
 field.step=level?'1':'.001';field.value=value;
 field.oninput=()=>{fn(field.valueAsNumber);changed()};
 box.append(field);return box;
}
function pick(values,value,fn){
 const box=el('label',values[0]==='voice'?t('Tür','Type'):word('effectKind')),sel=el('select');
 for(const key of values)sel.add(new Option(word(key),key));
 sel.value=value;
 sel.onchange=()=>{fn(sel.value);changed()};
 box.append(sel);return box;
}
function action(symbol,title,fn){
 const button=el('button',symbol);button.title=title;button.setAttribute('aria-label',title);button.onclick=fn;
 return button;
}
function render(){
 $('tracks').replaceChildren();$('cues').replaceChildren();
 for(const [i,r] of tracks.entries()){
  const row=el('div');row.className='item';
  if(r.buffer){
   const name=el('small',r.name+' · '+(duration(r)/1000).toFixed(3)+' s');name.className='wide';row.append(name);
   row.append(pick(['voice','effectKind'],r.kind==='voice'?'voice':'effectKind',k=>r.kind=k==='voice'?'voice':'effect'));
  }else row.append(pick(Object.keys(presetMs),r.sound,key=>r.sound=key));
  row.append(input(word('start'),r.startMs/1000,n=>r.startMs=Math.round(n*1000)),
   input(word('gain'),Math.round(r.gain*100),n=>r.gain=n/100,true),
   action('×',t('Sesi kaldır','Remove sound')+' '+(i+1),()=>{
    tracks.splice(i,1);if(r.buffer)$('rights').checked=false;rebuild();
   }));
  $('tracks').append(row);
 }
 for(const [i,c] of cues.entries()){
  const row=c.row=el('div');row.className='item cue';
  const line=el('textarea');line.rows=2;line.className='wide';line.maxLength=240;line.value=c.text;line.dir='auto';
  line.placeholder=t('Altyazı metni','Caption text');line.setAttribute('aria-label',line.placeholder+' '+(i+1));
  line.oninput=()=>{c.text=line.value;changed()};
  row.append(action('▶',t('Altyazıya git','Seek to caption')+' '+(i+1),()=>{
   if(c.startMs>=0)video.currentTime=c.startMs/1000;
  }),input(word('start'),c.startMs/1000,n=>c.startMs=Math.round(n*1000)),
  input(word('end'),c.endMs/1000,n=>c.endMs=Math.round(n*1000)),
  action('×',t('Altyazıyı kaldır','Remove caption')+' '+(i+1),()=>{cues.splice(i,1);rebuild()}),line);
  $('cues').append(row);
 }
 updateTime();
}
function rebuild(){
 $('cueError').textContent=$('audioError').textContent='';
 render();changed();
}
$('effect').onclick=()=>{
 tracks.push({kind:'effect',sound:'whoosh',startMs:pos(),gain:.65});rebuild();
 $('tracks').lastElementChild.querySelector('select').focus();
};
$('addCue').onclick=()=>{
 const startMs=Math.max(pos(),cues.at(-1)?.endMs||0);
 if(startMs>=total()){$('cueError').textContent=t('Son altyazıdan sonra yer kalmadı.','No time left after the last caption.');return}
 video.pause();
 cues.push({startMs,endMs:Math.min(total(),startMs+2000),text:''});
 rebuild();$('cues').lastElementChild.querySelector('.wide').focus();
};
function parseSrt(text){
 const blocks=text.replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n+/);
 if(blocks.length>600)throw Error(t('En fazla 600 altyazı.','Up to 600 captions.'));
 function stamp(s){
  const match=/^(\d{2}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(s);
  if(!match)return NaN;
  const [,h,m,sec,ms]=match.map(Number);
  return ((h*60+m)*60+sec)*1000+ms;
 }
 const list=blocks.map(block=>{
  const lines=block.trim().split('\n');
  if(/^\d+$/.test(lines[0]))lines.shift();
  const [a,b,extra]=lines.shift().split(/\s+-->\s+/);
  if(extra!==undefined)throw Error(t('SRT zamanlarını kontrol edin.','Check the SRT timestamps.'));
  return {startMs:stamp(a),endMs:stamp(b),text:lines.join('\n').trim()};
 });
 const problem=cueIssue(list);
 if(problem)throw Error(problem);
 return list;
}
$('import').onclick=()=>$('srtInput').click();
$('srtInput').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 busy=true;validate();
 try{
  if(file.size>512*1024)throw Error(t('SRT en fazla 512 KiB olmalı.','Choose an SRT up to 512 KiB.'));
  const list=parseSrt(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
  if(cues.length&&!confirm(t('Mevcut altyazılar değiştirilsin mi?','Replace existing captions?')))return;
  cues=list;rebuild();
 }catch(e){$('cueError').textContent=e.message}
 finally{busy=false;validate()}
};
// Identical mono samples are used in the browser and the final local mix.
const sounds=new Map();
function preset(name){
 if(!sounds.has(name)){
  const samples=presetSamples(name),buffer=new AudioBuffer({length:samples.length,numberOfChannels:1,sampleRate:rate});
  const out=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)out[i]=samples[i]/32768;
  sounds.set(name,buffer);
 }
 return sounds.get(name);
}
async function decode(file){
 if(file.size>64*1024**2)throw Error(t('En çok 64 MiB ses dosyası seçin.','Select audio up to 64 MiB.'));
 const url=URL.createObjectURL(file),audio=new Audio();
 const invalid=t('En fazla 121 saniyelik okunabilir bir ses kaydı seçin.','Choose a readable recording up to 121 seconds.');
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error(invalid)),15000);
   audio.onloadedmetadata=()=>{clearTimeout(timer);resolve()};
   audio.onerror=()=>{clearTimeout(timer);reject(Error(invalid))};
   audio.preload='metadata';audio.src=url;
  });
  if(!(audio.duration>0&&audio.duration<=121.05))throw Error(invalid);
 }finally{
  audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url);
 }
 const decoder=new OfflineAudioContext(1,1,rate);
 const decoded=await decoder.decodeAudioData(await file.arrayBuffer());
 if(decoded.length>rate*121)throw Error(invalid);
 const mono=decoder.createBuffer(1,decoded.length,rate),out=mono.getChannelData(0);
 for(let c=0;c<decoded.numberOfChannels;c++){
  const data=decoded.getChannelData(c);
  for(let i=0;i<data.length;i++)out[i]+=data[i]/decoded.numberOfChannels;
 }
 return mono;
}
function wav(buffer){
 const data=buffer.getChannelData(0),bytes=new ArrayBuffer(44+data.length*2),view=new DataView(bytes);
 const tag=(pos,s)=>{for(let i=0;i<s.length;i++)view.setUint8(pos+i,s.charCodeAt(i))};
 const u32=(pos,value)=>view.setUint32(pos,value,true);
 tag(0,'RIFF');u32(4,bytes.byteLength-8);tag(8,'WAVEfmt ');u32(16,16);
 view.setUint16(20,1,true);view.setUint16(22,1,true);u32(24,rate);u32(28,rate*2);
 view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');u32(40,data.length*2);
 for(let i=0;i<data.length;i++)view.setInt16(44+2*i,Math.max(-32768,Math.min(32767,Math.round(data[i]*32768))),true);
 return bytes;
}
$('pick').onclick=()=>$('audioInput').click();
$('audioInput').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 video.pause();busy=true;validate();
 $('audioError').textContent=t('Ses okunuyor…','Reading audio…');
 try{
  const buffer=await decode(file);
  tracks.push({kind:'voice',sound:'upload',buffer,name:file.name,startMs:pos(),gain:1});
  $('rights').checked=false;rebuild();
 }catch(e){$('audioError').textContent=e.message}
 finally{busy=false;validate()}
};
async function api(path,body){
 const binary=body instanceof ArrayBuffer;
 const response=await fetch('/api/'+path,body===undefined?{}:{
  method:'POST',headers:{'X-Motion-Token':token,'Content-Type':binary?'application/octet-stream':'application/json'},
  body:binary?body:JSON.stringify(body)
 });
 const data=await response.json();
 if(!response.ok||data.error)throw Error(data.error||t('İşlem başarısız.','Request failed.'));
 return data;
}
function show(data){
 const player=$('output');player.replaceChildren();player.src=data.url;
 if(data.vtt){
  const sub=el('track');sub.kind='captions';sub.label=word('captions');sub.src=data.vtt;sub.default=true;
  player.append(sub);
 }
 for(const [id,url] of Object.entries({mp4:data.url,srt:data.srt,vtt:data.vtt})){
  const a=$(id);a.hidden=!url;
  if(url){a.href=url;a.download=data.id+'.'+id}else a.removeAttribute('href');
 }
 $('result').hidden=false;
 $('result').scrollIntoView({block:'nearest'});
}
$('export').onclick=async()=>{
 validate();if($('export').disabled)return;
 if(cues.length&&current.captions&&!confirm(t('Bu kopyada yeni altyazılar mevcut altyazıların yerini alacak. Devam edilsin mi?',
   'New captions will replace the existing subtitles in this copy. Continue?')))return;
 video.pause();$('output').pause();busy=true;validate();
 $('status').textContent=t('Yerelde hazırlanıyor…','Processing locally…');
 try{
  const payload={id:current.id,bedGain:+$('bed').value,tracks:[],cues:cues.map(({startMs,endMs,text})=>({startMs,endMs,text:text.trim()}))};
  for(const {kind,sound,startMs,gain,buffer,synthetic} of tracks){
   const track={kind,sound,startMs,gain,synthetic};
   if(buffer)track.audioHash=(await api('finish-audio',wav(buffer))).audioHash;
   payload.tracks.push(track);
  }
  const data=await api('finish',payload);
  $('status').textContent='';
  show(data);
 }catch(e){$('status').textContent=e.message}
 finally{busy=false;validate()}
};
function choose(){
 const item=items.find(i=>i.id===source.value);
 if(current&&(tracks.length||cues.length||+$('bed').value!==1)&&!confirm(t('Videoyu değiştirip düzenlemeleri temizleyeyim mi?','Switch video and reset the edits?'))){
  source.value=current.id;return;
 }
 clearDraft();video.pause();current=item;ready=false;tracks=[];cues=[];
 $('rights').checked=false;$('bed').value=1;$('level').value='100%';
 if(bed)bed.gain.value=1;
 $('sourceError').textContent='';
 rebuild();
 if(!item)return;
 $('empty').hidden=true;video.hidden=false;
 $('duration').textContent=item.duration.toFixed(3)+' s';$('seek').max=item.duration;
 video.onloadedmetadata=()=>{
  ready=Number.isFinite(video.duration)&&video.duration<=maxSourceSeconds+.05;
  if(!ready)$('sourceError').textContent=t('En fazla 20 dakikalık bir MP4 seçin.','Select an MP4 up to 20 minutes.');
  validate();updateTime();
 };
 video.onerror=()=>{
  ready=false;validate();$('sourceError').textContent=t('Video okunamadı. Başka bir MP4 seçin.','Cannot play the video. Select another MP4.');
 };
 video.src=item.url;
}
source.onchange=choose;
async function init(){
 labels();
 try{
  const [session,list]=await Promise.all([api('session'),api('deliveries')]);token=session.token;
  maxSourceSeconds=session.maxSourceSeconds;
  $('asrMissing').hidden=!!session.speech?.whisper;
  $('voiceMissing').hidden=!!session.speech?.piper;
  $('transcribe').disabled=!session.speech?.whisper;
  $('scriptLine').disabled=!session.speech?.piper;
  $('spoken').value=tr?'tr':'en';
  items=list.filter(i=>i.format==='mp4'&&i.duration>0&&i.duration<=maxSourceSeconds);
  for(const i of items)source.add(new Option(i.title+' · '+i.duration.toFixed(2)+' s · '+i.width+'×'+i.height,i.id));
  const id=new URLSearchParams(location.search).get('id');
  if(id&&!items.some(i=>i.id===id)){
   source.selectedIndex=-1;
   $('sourceError').textContent=t('Bu çıktı uygun değil. Başka bir MP4 seçin.','This export is unavailable or too long. Choose another MP4.');
   validate();return;
  }
  if(id)source.value=id;
  choose();
 }catch(e){$('sourceError').textContent=e.message}
}

let draft;
const take=$('take'),line=$('scriptLine');
function clearDraft(){
 take.pause();
 if(draft)URL.revokeObjectURL(draft.url);
 draft=null;take.removeAttribute('src');take.load();take.hidden=$('addTake').hidden=true;
 $('speak').disabled=line.disabled||!line.value.trim();
}
line.oninput=clearDraft;
take.onplay=()=>{video.pause();$('output').pause()};
take.onended=()=>{if(draft)$('addTake').hidden=false};
$('speak').onclick=async()=>{
 if(busy||line.disabled||!line.value.trim())return;
 clearDraft();video.pause();busy=true;validate();
 $('audioError').textContent=t('Ses hazırlanıyor…','Preparing voice…');
 try{
  const {wav}=await api('finish-narration',{text:line.value.trim().replace(/\s+/g,' '),consent:'PREVIEW_LOCAL_VOICE'});
  const blob=new Blob([Uint8Array.from(atob(wav),c=>c.charCodeAt(0))],{type:'audio/wav'});
  draft={buffer:await decode(blob),url:URL.createObjectURL(blob)};
  take.src=draft.url;take.hidden=false;
  $('audioError').textContent=t('Eklemek için taslağı dinleyin.','Listen through the draft to add it.');
 }catch(e){$('audioError').textContent=e.message}
 finally{busy=false;validate()}
};
$('addTake').onclick=()=>{
 if(!draft||busy||$('addTake').hidden)return;
 if(tracks.length>=12||pos()+Math.ceil(draft.buffer.length/48)>total()){
  $('audioError').textContent=t('Yeterli yer yok. Sesi kısaltın veya konumu değiştirin.','No room for this track. Shorten the line or move the playhead.');
  return;
 }
 tracks.push({kind:'voice',sound:'upload',buffer:draft.buffer,synthetic:true,name:'Piper',startMs:pos(),gain:1});
 $('rights').checked=false;clearDraft();rebuild();
};
$('transcribe').onclick=async()=>{
 if(!ready||busy||$('transcribe').disabled)return;
 if(cues.length&&!confirm(t('Taslak hazır olunca mevcut altyazıları değiştireyim mi?','Replace the current captions once the draft is ready?')))return;
 video.pause();busy=true;validate();$('cueError').textContent=t('Konuşma çözümleniyor…','Transcribing speech…');
 try{
  const result=await api('finish-transcribe',{id:current.id,language:$('spoken').value,consent:'TRANSCRIBE_LOCAL'});
  const problem=cueIssue(result.cues);
  if(problem)throw Error(problem);
  cues=result.cues;rebuild();
  $('cueError').textContent=t('Taslak hazır. Sesi dinleyip satırları doğrulayın.','Draft ready. Listen and verify each line.');
 }catch(e){$('cueError').textContent=e.message}
 finally{busy=false;validate()}
};
init();
