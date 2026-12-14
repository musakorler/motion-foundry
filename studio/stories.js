import {mountEditor} from '/cut.js';
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{
 const el=document.createElement(tag);
 if(text!==undefined)el.textContent=text;
 if(cls)el.className=cls;
 return el;
};
let tr=navigator.language.startsWith('tr');
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
let lib,world,episode,editor,renderer,revision,dirty=false,busy=false;
const body=$('content'),panel=$('panel');
const key=()=> 'e-'+crypto.randomUUID().slice(0,12);
const short=id=>id.slice(0,9);
const fileLimit=24*1024*1024;

function report(e){
 const message=e?.message||String(e);
 if(panel.open)$('error').textContent=message;
 else{
  $('warning').textContent=message;
  $('warning').hidden=false;
 }
}
async function api(path,data){
 const options=data===undefined?{}:{
  method:'POST',headers:{'Content-Type':'application/json','X-Motion-Token':lib.token},
  body:JSON.stringify(data)
 };
 const response=await fetch('/api/'+path,options);
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Request failed');
 return result;
}
function job(fn){
 return async event=>{
  if(busy)return;
  busy=true;
  $('warning').hidden=true;$('error').textContent='';
  $('top').inert=$('sub').inert=$('cutHost').inert=true;
  try{await fn(event)}catch(e){report(e)}
  finally{
   busy=false;
   $('top').inert=$('sub').inert=false;
   $('cutHost').inert=!episode;
   summary();
  }
 };
}
function click(name,fn){$(name).onclick=job(fn)}
function action(text,fn,accent=false){
 const btn=make('button',text,accent?'primary':'');
 btn.type='button';btn.onclick=job(fn);return btn;
}
function openPanel(title){
 $('modalName').textContent=title;body.replaceChildren();
 $('error').textContent='';if(!panel.open)panel.showModal();
 panel.scrollTop=0;
}
function item(text,side,fn,active=false){
 const button=action('',fn);
 button.className='item'+(active?' active':'');
 button.append(make('span',text),make('small',side));
 return button;
}
function field(parent,title,type,value,extra={}){
 const label=make('label',title);
 const el=make(type==='textarea'||type==='select'?type:'input');
 if(el.tagName==='INPUT')el.type=type;
 if(type==='select'){
  for(const [v,name] of extra.choices)el.add(new Option(name,v));
 }else Object.assign(el,extra);
 if(type==='checkbox'){label.classList.add('option');el.checked=value}
 else el.value=value;
 label.append(el);parent.append(label);return el;
}
function labels(){
 document.documentElement.lang=tr?'tr':'en';
 const names={
  subtitle:t('Sahneler','Stories'),episodes:t('Bölümler','Episodes'),new:t('+ Yeni','+ New'),lang:t('EN','TR'),
  save:t('Kaydet','Save'),export:t('Üret ↗','Export ↗'),backup:t('Yedekle','Back up'),
  duplicate:t('Çoğalt','Duplicate'),upload:t('Aç','Open'),movie:t('MP4 indir ↓','Get MP4 ↓')
 };
 for(const [id,label] of Object.entries(names))$(id).textContent=label;
 $('backup').title=t('Evren ve bölümü .mfstory.json olarak indir','Save the entire world and episode to .mfstory.json');
 $('world').title=t('Karakterler, mekânlar ve evren notları','Cast, locations and world notes');
 $('settings').title=t('Başlık, süre, ses ve boyut','Title, timing, sound and size');
}
function summary(){
 for(const k of ['world','settings','duplicate','save','backup','export'])$(k).disabled=!episode;
 if(!episode)return;
 $('worldName').textContent=world.name;
 $('worldID').textContent=short(world.hash);$('worldID').title=world.hash;
 $('settings').textContent=episode.title+'  ▾';
 $('state').className=dirty?'dirty':'';
 $('state').textContent=dirty?t('● Kaydedilmedi','● Unsaved'):revision?t('Kayıt ','Saved ')+short(revision):t('Örnek','Example');
}
function changed(){
 dirty=true;revision=null;$('movie').hidden=true;summary();
}
function remount(){
 editor?.destroy();
 editor=mountEditor($('cutHost'),episode,world,renderer,tr,changed);
 summary();
}
async function install(e,w,rev=null,edited=false){
 const prepared=await Motion.createStory(w,report);
 if(e.world!==w.hash)throw Error('World mismatch');
 panel.close();
 renderer?.dispose();
 episode=structuredClone(e);world=w;renderer=prepared;revision=rev;dirty=edited;
 $('movie').hidden=true;
 remount();
}
function mayLeave(){
 return !dirty||confirm(t('Kaydedilmemiş değişikliklerden vazgeçilsin mi?','Discard unsaved changes?'));
}
function blank(w){
 const asset=w.assets.find(a=>a.role==='location');
 const first={time:0,x:.5,y:.5,scale:1,rotation:0,opacity:1};
 return {id:key(),title:t('Yeni bölüm','New episode'),world:w.hash,width:1280,height:720,
  fps:24,duration:6,audio:false,background:'#102237',layers:[{
   kind:asset?'asset':'text',value:asset?asset.id:t('İlk sahnem','My first scene'),color:'#f8ead0',width:asset?1:.66,height:asset?1:.16,
   start:0,end:6,ease:'smooth',keys:[first,{...first,time:6,scale:asset?1.06:1.19}]
  }]};
}
async function library(create=false){
 lib=await api('library');
 openPanel(create?t('Yeni bölüm','New episode'):t('Bölümler ve sürümler','Episodes and versions'));
 if(create){
  body.append(make('p',t('Kayıtlı bir evrenle başlayın veya kendi karakter ve mekânlarınızı ekleyin.','Start with an existing world or add your own cast and locations.')));
  body.append(action(t('+ Yeni evren oluştur','+ Create a world'),()=>worldForm(false),true));
  body.append(make('h3',t('Aynı evrende yeni bölüm','New episode in a saved world')));
  for(const w of lib.worlds)body.append(item(w.name,short(w.hash),async()=>{
   if(!mayLeave())return;
   const source=await api('world/'+w.hash);
   await install(blank(source),source,null,true);
  },world?.hash===w.hash));
  return;
 }
 if(lib.damaged.length||!lib.demo)body.append(make('p',t('Bazı kayıtlar doğrulanamadı. Kaynak dosyaları yedekten geri yükleyin.','Some records could not be verified. Restore their source files from backup.')));
 if(lib.stories.length>=2)body.append(action(t('Devamlılık kontrolü','Compare continuity'),compare,true));
 body.append(make('h3',t('Örnek projeler','Sample projects')));
 const sample=tr?lib.pavilion:lib.pavilionEn;
 if(sample)body.append(item(sample.title,sample.duration+' s · '+sample.fps+' fps',async()=>{
  if(mayLeave())await install(sample,await api('world/'+sample.world));
 }));
 for(const [i,e] of lib.samples.entries())body.append(item('Kepler 0'+(i+1)+'   /   '+e.title,'6 s · 24 fps',async()=>{
  if(mayLeave())await install(e,await api('world/'+e.world));
 }));
 body.append(make('h3',t('Kayıtlı bölümler','Saved episodes')));
 if(!lib.stories.length)body.append(make('p',t('Kaydettiğiniz her sürüm burada görünür.','Every saved version will appear here.')));
 const names=new Map(lib.worlds.map(w=>[w.hash,w.name]));
 for(const rec of lib.stories){
  const when=new Date(rec.mtime).toLocaleString(tr?'tr-TR':'en-GB',{dateStyle:'short',timeStyle:'short'});
  body.append(item(names.get(rec.world)+'  /  '+rec.title,when+' · '+short(rec.revision),async()=>{
   if(mayLeave())await install(await api('story/'+rec.id+'/'+rec.revision),await api('world/'+rec.world),rec.revision);
  },rec.revision===revision));
 }
}
function compare(){
 openPanel(t('Devamlılık kontrolü','Compare continuity'));
 const choices=lib.stories.map((s,i)=>[i,s.title+' · '+short(s.revision)]);
 const base=field(body,t('Referans bölüm','Reference episode'),'select',1,{choices});
 const next=field(body,t('Karşılaştırılacak bölüm','Compared episode'),'select',0,{choices});
 const results=make('div');
 async function run(){
  const ref=sel=>{const {id,revision}=lib.stories[+sel.value];return {id,revision}};
  if(base.value===next.value)throw Error(t('İki farklı sürüm seçin.','Choose two different versions.'));
  const diff=await api('compare-stories',{base:ref(base),next:ref(next)});
  results.replaceChildren();
  results.append(make('h3',diff.sameWorld?t('Aynı evren doğrulandı','Same world verified'):t('Evren sürümleri farklı','World versions differ')));
  results.append(make('small',short(diff.before.world)+'  →  '+short(diff.after.world)));
  if(!diff.sameWorld){
   results.append(make('p',t('Adları eşleşse bile farklı evrenlerdeki kaynaklar otomatik eşleştirilmez.','Names alone cannot match sources across different worlds.')));
  }
  for(const [list,label] of [[diff.shared,t('Ortak kaynaklar','Same sources')],[diff.removed,t('Yalnızca referansta','Reference only')],[diff.added,t('Yalnızca ikinci bölümde','Second episode only')]]){
   results.append(make('h3',label+' · '+list.length));
   for(const asset of list)results.append(make('p',asset.name+' · '+{character:t('Karakter','Character'),location:t('Mekân','Setting'),prop:t('Nesne','Object')}[asset.role]+' · '+asset.id));
  }
  results.append(make('p',t('Kontrol, katmanların başvurduğu dosyaları ve çizimleri karşılaştırır. Görünürlüğü, kostüm değişimini ve olay örgüsünü ayrıca inceleyin.','This compares referenced assets. Review visibility, costume changes and plot separately.')));
 }
 base.onchange=next.onchange=()=>results.replaceChildren();
 body.append(action(t('Karşılaştır','Compare'),run,true),results);
 return run();
}
function settings(){
 openPanel(t('Bölüm ayarları','Episode settings'));
 const g=make('div',undefined,'grid');body.append(g);
 const title=field(g,t('Başlık','Title'),'text',episode.title,{maxLength:70});title.parentElement.className='both';
 const width=field(g,t('Genişlik','Width'),'number',episode.width,{min:320,max:3840,step:2});
 const height=field(g,t('Yükseklik','Height'),'number',episode.height,{min:320,max:3840,step:2});
 const duration=field(g,t('Süre (sn)','Duration (s)'),'number',episode.duration,{min:3,max:120,step:1});
 const fps=field(g,'FPS','select',episode.fps,{choices:[24,25,30,60].map(n=>[n,n])});
 const background=field(g,t('Arka plan','Background'),'color',episode.background);
 const audio=field(g,t('MP4 için müzik','Music on MP4'),'checkbox',episode.audio);
 body.append(make('p',t('Süre değişince zaman çizelgesi orantılı olarak uzar veya kısalır. Önizleme sessizdir.','Changing duration retimes every layer proportionally. Preview is silent.')));
 body.append(make('small','ID  '+episode.id));
 const row=make('div',undefined,'buttons');body.append(row);
 row.append(action(t('Uygula','Apply'),()=>{
  if(!title.value.trim()||[width,height,duration].some(i=>!i.value||!i.checkValidity())||width.value*height.value>8294400)
   throw Error(t('Başlık, 320–3840 arası çift boyutlar, en çok 8.294.400 piksel ve 3–120 saniye gerekir.','Enter a title, even sizes 320–3840, up to 8,294,400 pixels and 3–120 seconds.'));
  const retime=s=>s===episode.duration?+duration.value:s/episode.duration*duration.value;
  if(episode.duration!==+duration.value)for(const l of episode.layers){
   l.start=retime(l.start);l.end=retime(l.end);for(const k of l.keys)k.time=retime(k.time);
  }
  Object.assign(episode,{title:title.value.trim(),width:+width.value,height:+height.value,duration:+duration.value,fps:+fps.value,background:background.value,audio:audio.checked});
  changed();panel.close();remount();
 },true));
}
function showWorld(){
 openPanel(world.name);
 body.append(make('small',t('Kilitli evren','Locked world')+' · '+short(world.hash)));
 if(world.notes)body.append(make('p',world.notes));
 for(const a of world.assets)body.append(item(a.name,{character:t('Karakter','Character'),location:t('Mekân','Location'),prop:t('Nesne','Object')}[a.role],()=>{},false));
 body.append(make('p',t('Bu kaynaklar tüm bölümlerde aynıdır. Değişiklikler ayrı bir evren sürümü ve yeni bir bölüm olarak başlar.','These sources are locked across episodes. Changes create a new world version and a separate episode.')));
 body.append(action(t('+ Yeni sürüm','+ New version'),()=>worldForm(true),true));
}
async function videoMeta(file){
 const v=make('video');
 const url=URL.createObjectURL(file);
 try{
  v.preload='metadata';v.muted=true;
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Video metadata timeout')),12000);
   v.onloadedmetadata=()=>{clearTimeout(timer);resolve()};
   v.onerror=()=>{clearTimeout(timer);reject(Error('Unsupported video'))};v.src=url;
  });
  if(!v.videoWidth||!v.videoHeight||!(v.duration>0&&v.duration<=120))throw Error('Use a video up to 120 s');
  return {videoWidth:v.videoWidth,videoHeight:v.videoHeight};
 }finally{v.removeAttribute('src');URL.revokeObjectURL(url)}
}
async function readImage(file){
 if(/^video\/(mp4|webm)$/.test(file.type)){
  if(file.size>12*1024*1024)throw Error('MP4 / WebM · 12 MiB maximum');
 }else if(!/^image\/(png|webp|jpeg)$/.test(file.type)||file.size>5*1024*1024)throw Error(t('En fazla 5 MiB PNG, JPEG veya WebP seçin.','Choose PNG, JPEG or WebP up to 5 MiB.'));
 return new Promise((resolve,reject)=>{
  const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=()=>reject(f.error);f.readAsDataURL(file);
 });
}
function worldForm(fork){
 openPanel(fork?t('Evreni genişlet','Extend world'):t('Yeni evren','New world'));
 const name=field(body,t('Evren adı','World name'),'text',fork?world.name.slice(0,55)+' II':'',{maxLength:60});
 const notes=field(body,t('Evren kuralları ve devamlılık notları','World rules and continuity notes'),'textarea',fork?world.notes:'',{maxLength:2000,rows:3});
 const assets=fork?structuredClone(world.assets):[];
 const inputs=make('div');body.append(inputs);
 function paint(){
  inputs.replaceChildren();
  for(const [index,a] of assets.entries()){
   const row=make('div',undefined,'slot');
   const thumb=make(a.builtin?'canvas':a.clip?'span':'img');row.append(thumb);
   if(a.builtin){
    const h=96,w=Math.round(h*a.ratio);thumb.width=w;thumb.height=h;
    renderer.draw(thumb,{width:w,height:h,background:'#11141c',duration:6,layers:[{...blank(world).layers[0],kind:'asset',value:a.id,width:1,height:1}]},0);
   }else if(a.clip)thumb.textContent='▶ '+a.videoWidth+' × '+a.videoHeight;
   else thumb.src=a.data;
   const n=field(row,t('Ad','Name'),'text',a.name,{maxLength:60});
   n.oninput=()=>a.name=n.value;
   const role=field(row,t('Tür','Role'),'select',a.role,{choices:[['character',t('Karakter','Character')],['location',t('Mekân','Location')],['prop',t('Nesne','Object')]]});
   role.onchange=()=>a.role=role.value;
   if(a.builtin||a.clip){row.append(make('span'),make('span'))}
   else{
    const count=field(row,t('Kare','Frames'),'number',a.frames,{min:1,max:32});
    const rate=field(row,'FPS','number',a.rate,{min:1,max:30});
    count.oninput=()=>{a.frames=+count.value;delete a.ratio};
    rate.oninput=()=>a.rate=+rate.value;
   }
   row.append(action('×',()=>{
    if(fork&&episode.layers.some(l=>l.kind==='asset'&&l.value===a.id))throw Error(t('Önce bölümdeki ilgili katmanı kaldırın.','Remove its layer in the editor first.'));
    assets.splice(index,1);paint();
   }));
   inputs.append(row);
  }
 }
 paint();
 const add=make('input');add.type='file';add.accept='image/png,image/jpeg,image/webp,video/mp4,video/webm';add.multiple=true;add.id='assetFiles';
 add.onchange=job(async()=>{
  for(const file of add.files){
   if(assets.length>=24)throw Error(t('En fazla 24 kaynak.','Maximum 24 assets.'));
   const data=await readImage(file);
   const source=file.type.startsWith('video/')?{role:'location',clip:data,...await videoMeta(file)}:{role:'character',data,frames:1,rate:12};
   assets.push({id:key(),name:file.name.replace(/\.[^.]+$/,'').slice(0,60)||'Asset',...source});paint();
  }
  add.value='';
 });
 body.append(make('p',t('PNG, JPEG veya WebP ekleyin. Sabit görsel için 1 kare, yatay animasyon şeridi için eşit genişlikte 2–32 kare kullanın. En fazla 24 kaynak, her biri 5 MiB, toplam 16 MiB.','Add PNG, JPEG or WebP. Use 1 frame for stills or 2–32 equal-width frames for a horizontal sprite strip. Up to 24 sources, 5 MiB each, 16 MiB total.')),add);
 body.append(make('p',t('En fazla 3 kısa MP4 veya WebM klibi eklenebilir. Klip başına 12 MiB ve 120 saniye. Klipler sessiz olarak döngüye girer. Kaynak ses yedekte kalır.','Add up to 3 MP4 or WebM clips, up to 12 MiB and 120 s each. Clips loop without sound. Backups retain the original audio.')));
 body.append(make('p',t('Yalnızca izinli görseller kullanın. Dosyalar ve notlar yerel yedeğe girer. Notlar yaratıcı rehberdir.','Use authorised images only. Backups include source files and notes. Notes provide creative guidance.')));
 const row=make('div',undefined,'buttons');body.append(row);
 row.append(action(t('Evreni kilitle ve başla','Lock world and start'),async()=>{
  if(!name.value.trim())throw Error(t('Evrene bir ad verin.','Enter a world name.'));
  if(fork&&dirty)await save();
  if(!fork&&!mayLeave())return;
  const source=await api('world',{name:name.value.trim(),notes:notes.value,assets});
  const next=fork?{...episode,id:key(),world:source.hash}:blank(source);
  await install(next,source,null,true);
 },true));
}
async function save(){
 const saved=await api('story',episode);
 dirty=false;revision=saved.revision;summary();
 return {id:saved.id,revision};
}
async function render(){
 const ref=await save();
 $('movie').hidden=true;
 $('state').textContent=t('Hazırlanıyor…','Preparing…');
 const timer=setInterval(async()=>{
  try{const s=await api('status');if(busy&&s.stage)$('state').textContent=s.stage}catch{}
 },900);
 try{
  let result=await api('render-story',ref);
  const format=$('format').value;
  if(format!=='mp4')result=await api('convert',{id:result.id,format});
  $('movie').href=result.url;$('movie').download=episode.id+'.'+format;$('movie').textContent=format.toUpperCase()+t(' indir ↓',' download ↓');$('movie').hidden=false;
 }finally{clearInterval(timer)}
}
function download(name,data){
 const a=make('a');a.download=name;
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
click('save',save);
click('settings',settings);
click('episodes',()=>library());
click('new',()=>library(true));
click('duplicate',async()=>{
 if(dirty)await save();
 await install({...episode,id:key(),title:(episode.title.slice(0,60)+t(' · Kopya',' · Copy'))},world,null,true);
 settings();
});
click('world',showWorld);
click('export',render);
click('lang',()=>{
 tr=!tr;try{localStorage.setItem('mf.lang',tr?'tr':'en')}catch{}
 labels();if(episode)remount();
});
click('backup',async()=>{
 await save();
 if(confirm(t('Bu yedek tüm görselleri ve evren notlarını içerir. Yerel olarak indirilsin mi?','This backup contains all source images and notes. Download locally?')))
  download(episode.id+'.mfstory.json',{world,episode});
});
click('upload',()=>$('package').click());
$('package').onchange=job(async()=>{
 const file=$('package').files[0];$('package').value='';
 if(!file||!mayLeave())return;
 if(file.size>fileLimit)throw Error('24 MiB maximum');
 const ref=await api('import-story',JSON.parse(await file.text()));
 await install(await api('story/'+ref.id+'/'+ref.revision),await api('world/'+ref.world),ref.revision);
});
$('close').onclick=()=>panel.close();
$('warning').onclick=()=>$('warning').hidden=true;
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
labels();
const desired=new URLSearchParams(location.search).get('format');
if(['mov','webm'].includes(desired))$('format').value=desired;
await job(async()=>{
 lib=await api('library');
 const query=new URLSearchParams(location.search);
 const saved=query.has('revision')?lib.stories.find(r=>r.id===query.get('id')&&r.revision===query.get('revision')):lib.stories[0];
 if(query.has('revision')&&!saved)throw Error('Unknown or damaged revision. Open Episodes.');
 const pavilion=tr?lib.pavilion:lib.pavilionEn;
 const sample=query.get('sample');
 if(!query.has('revision')&&sample==='kepler'&&lib.samples.length)await install(lib.samples[0],await api('world/'+lib.demo));
 else if(!query.has('revision')&&pavilion&&(sample==='pavilion'||!saved))await install(pavilion,await api('world/'+pavilion.world));
 else if(saved)await install(await api('story/'+saved.id+'/'+saved.revision),await api('world/'+saved.world),saved.revision);
 else if(lib.samples.length)await install(lib.samples[0],await api('world/'+lib.demo));
 else await library(true);
 if(query.get('new')==='world')worldForm(false);
})();
