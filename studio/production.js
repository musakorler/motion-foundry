import {board} from './board.js';
import {wanBlock} from './wan-route.js';

// Expose planning estimates on demand. Opening the comparison never probes a
// provider, and changing a prompt requires a fresh plan.
function comparison({routes,shots,policy},make,t){
 const view=make('details'),sources=new Map(routes.map(r=>[r.id,r]));
 view.id='shot-options';
 view.append(make('summary',t('Çekim kaynaklarını karşılaştır','Compare shot sources')));
 view.append(make('p',t('İlk plana göre tahmin. Değişikliklerden sonra planı yenileyin. Kullanım hakkını, süresini ve gerçek görüntü kalitesini kontrol edin.',
  'Estimates for the original plan. Replan after edits. Verify rights, usable duration and image quality.')));
 if(!policy.localOnly)view.append(make('p',policy.freeOnly?
  t('Defteri çalıştırmadan önce maliyetin sıfır olduğunu doğrulayın.','Verify zero cost before running a notebook.'):
  t('Bulutta erişim ve ücret doğrulanmadı. Aktarımı ve maliyeti ayrı onaylayın.','Cloud access and cost are unverified. Approve transfer and cost separately.')));
 for(const shot of shots){
  const row=make('details'),list=make('ul');
  row.append(make('summary','#'+shot.index+' · '+shot.frames+t(' kare',' frames')+' · '+shot.options.length+t(' seçenek',' options')));
  for(const {id,requestSeconds,trimFrames,conditions} of shot.options){
   const r=sources.get(id),item=[r.label];
   if(r.kind==='paid')item.push(t('ücretli','paid'));
   if(requestSeconds)item.push(requestSeconds+' s');
   if(r.width)item.push((r.detail==='requested'?t('istek ','requested '):'')+r.width+' × '+r.height+(r.fps?' · '+r.fps+' fps':''));
   if(r.upscale)item.push(t('büyütme','upscale'));
   if(trimFrames)item.push(t(trimFrames+' kare kes','trim '+trimFrames+' frames'));
   if(conditions.includes('supply-png-references'))item.push(t('PNG gerekli','PNG required'));
   list.append(make('li',item.join(' · ')));
  }
  row.append(list);
  if(shot.pieces.length>1)row.append(make('p',t('Wan için elle bölün ve birleşimleri inceleyin. Kareler ','Split Wan shots manually and review each cut. Frames ')+
   shot.pieces.map(p=>p.firstFrame+'–'+(p.endFrameExclusive-1)).join(' / ')));
  view.append(row);
 }
 return view;
}

// Keep the provider key in this dialog only. No disk, sessionStorage, URL or plan copies.
export async function production(plan,{api,session,t,modal,body,make,link,frames,download,close}){
 const p=plan.settings,{aspect,fps,resolution}=p;
 // The server derives these restrictions from the original, unquoted brief.
 // Neither imported shot edits nor a provider key grant permission to relax them.
 const {localOnly=false,freeOnly=false}=plan.toolPlan?.connectors??{};
 const allowCloud=!localOnly&&!freeOnly&&session.models.length>0;
 if(plan.preflight){
  const check=plan.preflight,details=make('details');
  details.open=check.status==='blocked';
  details.append(make('summary',t('Yerel üretim kontrolü','Local preflight')+' · '+check.summary));
  for(const s of check.shots){
   details.append(make('p','#'+s.index+'  ·  '+s.engine+'  ·  '+s.firstFrame+'–'+(s.endFrameExclusive-1)+
    (s.blocking.length?'  ·  '+s.blocking.map(key=>check.actions[key]).join(' '):'')));
  }
  body.append(details);
  if(check.shotOptions)body.append(comparison(check.shotOptions,make,t));
 }
 const {rows,technical,root}=board(body,p,t,plan.world);
 const [refs,files]=await Promise.all([frames(plan.world),api('deliveries')]);
 if(!modal.open)return;
 const local=files.filter(r=>r.format==='mp4');
 const limit=session.maxSourceSeconds;
 const trim=t(`Kaynağın tamamı en fazla ${limit} saniye olabilir. Film bölümünde gereken aralığı kırpıp yeni bir MP4 kaydet.`,
  `The full source limit is ${limit} seconds. Trim the section you need in Film and save a new MP4.`);
 const sourceErrors=make('p','','mf-status');sourceErrors.id='source-errors';sourceErrors.setAttribute('role','alert');
 const long=new Set(local.filter(f=>Number.isFinite(f.duration)&&f.duration>limit).map(f=>f.id));
 const clipOf=r=>({id:r.clip.value,duration:r.shot.duration,...(r.hold.checked?{holdLastFrame:true}:{})});
 function sourceIssue({id,reason,duration,required}){
  const message={
   short:t('Klip '+duration+' sn, plan '+required+' sn. Daha uzun bir klip seç veya son kareyi tutmayı onayla.',
    'Clip is '+duration+' s for a '+required+' s shot. Select a longer clip or approve a frame hold.'),
   duration:duration+' s. '+trim,
   captions:t('Altyazıyı okuyamadık. Zamanlamayı kontrol edin ve tek bir düz metin altyazı kanalı içeren MP4 seçin.',
    'Cannot read captions. Check their timing and choose an MP4 with a single plain mov_text track.'),
   'caption-limit':t('Seçilen kesitler toplam 600 altyazı sınırını aşıyor. Tekrarları azaltın veya kurguyu bölün.',
    'The selected cuts exceed 600 captions in total. Reduce repeated cuts or split the edit.'),
   size:t('Kaynak 512 MiB sınırını aşıyor. Daha küçük bir MP4 seç.','Source exceeds 512 MiB. Choose a smaller MP4.'),
   changed:t('MP4 dışa aktarıldıktan sonra değişmiş. Doğrulanmış bir kopya seç.','MP4 changed after export. Choose a verified copy.'),
   format:t('MP4 okunamadı veya desteklenmiyor. Tek görüntü kanallı SDR MP4 seç. H.264, HEVC, AV1 veya VP9, en fazla 4096 px ve 1–120 fps.',
    'Unreadable or unsupported MP4. Choose one SDR video track in H.264, HEVC, AV1 or VP9, up to 4096 px and 1–120 fps.')
  }[reason]||t('Kaynak eksik veya doğrulanamadı. Arşivden doğrulanmış bir MP4 seç.','Source missing or unverified. Choose a verified MP4 from Exports.');
  return id+' · '+message;
 }
 async function checkSelected(ids){
  // Only export IDs go to the local checker. Fail closed if it is unavailable
  // or its response is incomplete, even when the user already ticked approval.
  let check,failure;
  try{check=await api('check-sources',{ids,clips:rows.filter(r=>r.clip.value).map(clipOf),fps})}
  catch(e){failure=e.message}
  const issues=Array.isArray(check?.issues)?check.issues:null;
  if(check?.ok===true&&issues?.length===0){
   for(const row of rows)row.warning.hidden=true;
   return true;
  }
  const messages=new Map((issues||[]).filter(i=>ids.includes(i?.id)).map(i=>[i.id,sourceIssue(i)]));
  for(const row of rows){
   const message=messages.get(row.clip.value);
   if(message){row.warning.hidden=false;row.warning.textContent=message}
  }
  sourceErrors.textContent=[t('Kaynak kontrolü başarısız. Üretim başlamadı.','Source check failed. Production did not start.'),
   failure,...messages.values()].filter(Boolean).join('\n');
  return false;
 }
 const refsBox=make('div','','thumbs');
 function addRef(r,checked){
  const label=make('label'),img=make('img');img.src=r.image;img.alt=r.name;
  r.input=make('input');r.input.type='checkbox';r.input.checked=checked;
  r.nameTag=make('span',r.name);label.append(img,r.input,r.nameTag);refsBox.append(label);
 }
 refs.forEach((r,i)=>addRef(r,i<6));
 const box=make('section','','mf-setup');
 const field=(caption,input)=>{const label=make('label');label.append(make('span',caption),input);return label};
 // A successfully verified clip becomes a reusable local source immediately.
 for(const row of rows){
  const sel=row.clip=make('select');sel.add(new Option(t('Yeni klip üret','Generate new shot'),''));
  for(const f of local){
   const length=Number.isFinite(f.duration)?' · '+f.duration.toFixed(1)+' s':'';
   sel.add(new Option((long.has(f.id)?'⚠ ':'')+f.id+length,f.id));
  }
  row.route=make('small');
  const warning=row.warning=make('p','','mf-warning');warning.hidden=true;warning.setAttribute('role','status');
  const hold=row.hold=make('input');hold.type='checkbox';hold.className='hold-last';
  const holdField=field(t('Kısa kalırsa son kareyi tut','Hold last frame if short'),hold);
  holdField.hidden=true;
  sel.onchange=()=>{
   hold.checked=false;holdField.hidden=!sel.value;changed();
   sourceErrors.textContent='';
   warning.hidden=!long.has(sel.value);
   warning.textContent=warning.hidden?'':t('Rapordaki süre sınırı aşıyor. ','Reported duration exceeds the limit. ')+trim;
  };
  row.card.append(field(t('Kaynak · yeni klip veya yerel MP4','Source · new shot or local MP4'),sel),holdField,row.route,warning);
  const actions=row.actions=make('div','','shot-actions');
  const save=row.savePrompt=make('button',t('İstemi indir ↓','Download prompt ↓'),'pill');
  const notebook=row.notebook=make('button',t('Colab ve diğerleri ↗','Colab & more ↗'),'pill');
  const add=make('button',t('MP4 ekle','Add MP4'),'pill');
  const input=make('input');input.type='file';input.accept='.mp4,video/mp4';input.hidden=true;
  save.classList.add('save-prompt');add.classList.add('add-mp4');
  notebook.classList.add('notebook');
  for(const button of [save,notebook,add])button.setAttribute('aria-label',button.textContent+' · '+row.shot.index);
  save.onclick=()=>{
   const text=row.text.value.trim();
   if(running||localOnly||mode.value!=='free'||!text)return;
   const a=make('a'),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
   a.href=url;a.download='shot-'+String(row.shot.index).padStart(2,'0')+'.txt';
   a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  notebook.onclick=()=>{
   const prompt=row.text.value.trim();
   if(running||localOnly||mode.value!=='free'||!prompt)return;
   // Copy only this shot into an isolated local tab. No prompt in URL/history.
   let tab;
   try{
    tab=window.open('about:blank','_blank');
    if(!tab)throw Error();
    tab.opener=null;
    tab.sessionStorage.clear();
    tab.sessionStorage.setItem('mf.notebook',JSON.stringify({prompt,aspect,seconds:row.shot.duration,freeOnly}));
    tab.location.replace('/cloud');
   }catch{
    tab?.close();warning.hidden=false;
    warning.textContent=t('Yeni sekme açılamadı. Tarayıcı ayarlarını kontrol edin.','Cannot open a new tab. Check your browser settings.');
   }
  };
  add.onclick=()=>input.click();
  input.onchange=()=>{
   const file=input.files[0];input.value='';
   if(file)importClip(row,file);
  };
  actions.append(add,save,notebook,input);row.card.append(actions);
 }
 const mode=make('select');mode.id='generation-mode';
 const permitsPaid=()=>allowCloud&&['auto','cloud'].includes(mode.value);
 for(const [id,label] of [
  ['auto',t('Otomatik · uygun planları yerelde üret','Auto · prefer local for eligible shots')],
  ['free',t('Ücretsiz · yerel üretim veya kendi MP4 dosyan','Free only · local generation or your MP4')],
  ['local',t('Yalnız yerel · buluta kapalı','Local only · no cloud')],
  ['cloud',t('Bulut · ücretli, onay gerekir','Cloud · paid, approval required')],
  ['exports',t('Yalnız arşivdeki MP4 dosyaları','Existing MP4 exports only')]
 ]){
  if((!allowCloud&&['auto','cloud'].includes(id))||(localOnly&&id==='free'))continue;
  mode.add(new Option(label,id));
 }
 const freeHelp=make('p',t(
  'Studio buluta bağlanmaz. Bir planı kendi aracında hazırlamak için istemi kontrol edip indir. Paylaşmadan önce aracın ücretsiz olduğunu ve veri koşullarını doğrula. Sonucu MP4 olarak ekle.',
  'Studio makes no cloud requests. To use your own tool, review and download a shot prompt. Verify the cost is zero and check privacy terms before sharing it. Add the resulting MP4 here.'));
 freeHelp.id='free-help';
 let inventory=plan.preflight?.video,localPreference;
 const localPicker=make('select');localPicker.id='local-model';
 const localField=field(t('Yerel model','Local model'),localPicker);
 const hardware=make('p'),recheck=make('button',t('Donanımı ve modelleri yenile','Recheck hardware and models'),'pill');
 hardware.id='hardware';recheck.id='recheck-models';
 const upload=make('input');upload.type='file';upload.id='reference-files';upload.accept='image/png';upload.multiple=true;
 const refsError=make('p','','mf-status');refsError.setAttribute('role','alert');
 const refGroup=make('div','','mf-refs');
 refGroup.append(field(t('Referans ekle · PNG dosyaları','Add references · PNG files'),upload),refsError,refsBox);
 const controls=make('section','','mf-setup');
 controls.append(field(t('Üretim tercihi','Generation preference'),mode),freeHelp,localField,hardware,recheck,refGroup);
 body.insertBefore(controls,root);
 const picker=make('select');picker.id='model';
 const native=make('select');native.id='source-resolution';
 for(const m of session.models)picker.add(new Option(m.label+' · '+m.provider,m.id));
 const model=()=>session.models.find(m=>m.id===picker.value);
 const key=make('input');key.type='password';key.autocomplete='off';key.maxLength=512;key.spellcheck=false;key.id='provider-key';
 const keyLabel=field(t('API anahtarı · yalnız bu pencere','API key · only in this dialog'),key);
 const test=make('button',t('Erişimi test et','Test access'),'pill');test.id='test-access';
 const access=make('p','','mf-status');access.setAttribute('role','status');
 const terms=make('div','','mf-actions');
 const info=make('p'),summary=make('p'),status=make('p','','mf-status'),results=make('div');
 status.setAttribute('role','status');
 const toolConsent=make('input');toolConsent.type='checkbox';toolConsent.id='tool-approval';
 const toolApproval=make('label','','check'),toolNames=make('span');
 toolApproval.append(toolConsent,toolNames);
 const consent=make('input');consent.type='checkbox';consent.id='approval';
 const approval=make('label','','check');approval.append(consent,make('span',t('18 yaşını doldurdum. Sağlayıcı şartlarına uyuyorum. Seçtiğim metinleri ve görselleri göndermeye yetkiliyim. Aşağıda belirtilen ücretli üretimi onaylıyorum.','I’m at least 18, eligible under the provider terms and authorized to send the selected prompts and images. I approve this paid batch.')));
 const send=make('button','','hot');send.id='produce';
 const stop=make('button',t('Bu klipten sonra dur','Stop after this shot'),'pill');stop.hidden=true;
 const localConsent=make('input');localConsent.type='checkbox';localConsent.id='local-approval';
 const localApproval=make('label','','check');
 localApproval.append(localConsent,make('span',t('İşaretli yerel planlarda oyuncu ve ses gerekmiyor. Güvendiğim yerel ComfyUI’ye gönderimi onaylıyorum. İstemler ve kareler cihazda kalabilir.','Local shots need no actors or sound. I approve sending them to my trusted local ComfyUI. Prompts and frames may remain on this device.')));
 const whole=make('input');whole.type='checkbox';whole.id='whole-story';
 const one=make('label','','check');
 one.append(whole,make('span',t('Tüm hikâyeyi tek istekte üret · aşağıdaki ortak metni kullan','Generate the whole story in one request · use the combined text below')));
 const full=make('textarea');full.id='whole-prompt';full.rows=9;full.value=p.source;
 const fullField=field(t('Sağlayıcıya yalnızca bu metin gider. Plan düzenlemelerini buraya aktar.','Only this text goes to the provider. Copy any shot edits here.'),full);
 const cloud=make('div','','mf-setup');
 cloud.append(field(t('Üretim modeli','Video model'),picker),field(t('Bulut klibi çözünürlüğü','Cloud clip resolution'),native),info,one,fullField,terms,keyLabel,test,access);
 const note=make('p',t('Üretim için bu sekmeyi açık tut. Seçilen MP4 dosyaları üretimden önce denetlenir. Uzun klipler kesilir, kısa klipler için ayrıca onay gerekir. Eksik ses yerine sessizlik eklenir.','Keep this tab open. Selected MP4s are checked before generation. Long clips are trimmed, short clips require approval for a frame hold. Missing audio becomes silence.')+' '+trim);
 box.append(make('h3',t('Üretim ve montaj','Production and assembly')),note,cloud,summary,toolApproval,localApproval,approval,sourceErrors,send,stop,status,results);body.append(box);
 let running=false,stopping=false,savedFull=null;
 summary.id='generation-summary';summary.setAttribute('aria-live','polite');
 const beforeLeave=e=>{if(running){e.preventDefault();e.returnValue=''}};
 window.addEventListener('beforeunload',beforeLeave);
 const cancel=e=>{if(running)e.preventDefault()};
 modal.addEventListener('cancel',cancel);
 modal.addEventListener('close',()=>{
  key.value='';modal.removeEventListener('cancel',cancel);window.removeEventListener('beforeunload',beforeLeave);
  root.remove();box.remove();
 },{once:true});
 const chosen=()=>refs.filter(r=>r.input.checked).map(r=>r.image);
 const mib=1024**2;
 const messages={
  refs:t('Referanslar yerel Wan metin modeline aktarılamaz.','Local Wan cannot condition on selected references.'),
  performance:t('Oyuncu veya konuşma için izinli görüntü ekle ya da uyumlu bir model seç.','For actors or dialogue select cleared footage or a compatible model.'),
  duration:t('Yerel planları 1–5 saniyeye böl.','Split local shots into 1–5 seconds.'),
  prompt:t('Yerel istem 1–1.200 karakter olmalı.','Use 1–1,200 characters per local prompt.'),
  offline:t('Güvendiğin ComfyUI sunucusunu başlat.','Start a trusted ComfyUI server.'),
  nodes:t('Wan düğümlerini kontrol et.','Check the required Wan nodes.'),
  weights:t('Wan model dosyalarını kontrol et.','Check the Wan model files.'),
  codecs:t('FFmpeg ve FFprobe kurulumunu kontrol et.','Check FFmpeg and FFprobe.'),
  disk:t('Yerel diskte alan aç.','Free up disk space.'),
  accelerator:t('Desteklenen bir GPU gerekiyor.','A supported accelerator is required.'),
  memory:t('Bellek, yerel model eşiğinin altında.','Memory is below the local model threshold.'),
  exports:t('Her açık planda arşivden MP4 seç.','Choose an exported MP4 in each remaining shot.')
 };
 function describeDevice(){
  const eligible=inventory?.models.filter(m=>m.eligible)??[];
  if(eligible.some(m=>m.id===localPreference))inventory={...inventory,selected:localPreference};
  localPicker.replaceChildren(...eligible.map(m=>new Option((m.label??m.id)+(m.id==='wan-14b'?t(' · büyük model',' · larger model'):
   m.id==='wan-1.3b'?t(' · hafif model',' · lighter model'):''),m.id)));
  if(eligible.some(m=>m.id===inventory.selected))localPicker.value=inventory.selected;
  const candidate=inventory?.models.find(m=>m.id===inventory.selected)??inventory?.models[0];
  if(!candidate){hardware.textContent=t('Yerel model denetlenemedi. Bağlantı ayarlarını kontrol et.','Cannot check local models. Check local settings.');return}
  hardware.textContent=[
   (inventory.hardware.totalMiB/1024).toFixed(1)+' GiB RAM · '+inventory.device.type.toUpperCase()+' · '+candidate.id+' · '+candidate.minimumGiB+t(' GiB eşik',' GiB threshold'),
   candidate.eligible?t('Donanım ve model adları uygun görünüyor. Üretim henüz denenmedi.','Hardware and model names appear compatible. Inference is untested.'):
    candidate.blocks.map(k=>messages[k]).join(' '),
   candidate.missing?.join(', '),
   t('Her plan için Çıktılar bölümünden bir MP4 seçebilirsin.','You can select an MP4 from Exports for any shot.')
  ].filter(Boolean).join('\n');
 }
 function route(){
  const m=model(),images=chosen(),local=[],paid=[],blocked=[];
  let number=0;
  for(const r of refs)r.nameTag.textContent=(r.input.checked?'@Image'+(++number)+' · ':'')+r.name;
  for(const row of rows){
   row.actions.hidden=!['free','local'].includes(mode.value);
   row.notebook.hidden=row.savePrompt.hidden=localOnly||mode.value!=='free';
   row.notebook.disabled=row.savePrompt.disabled=!row.text.value.trim();
   row.clip.options[0].textContent=mode.value==='exports'?t('MP4 seç','Choose MP4'):
    permitsPaid()?t('Yeni klip üret','Generate new shot'):t('Yerel üretim veya MP4 ekle','Generate locally or add MP4');
   if(row.clip.value){row.route.textContent=t('Yerel MP4','Local MP4');continue}
   const {shot}=row,prompt=row.text.value.trim(),task={...row,prompt,duration:shot.duration};
   const why=wanBlock(task,plan.preflight?.shots.find(s=>s.index===shot.index),images.length);
   if(mode.value==='exports')blocked.push({...task,why:'exports'});
   else if(mode.value!=='cloud'&&inventory?.selected&&!why){
    // ComfyUI accepts whole seconds. Assemble with the original shot length.
    local.push({...task,duration:Math.ceil(shot.duration)});
    row.route.textContent=inventory.selected+t(' · yerel, sessiz',' · local, silent');
    continue;
   }else if(!permitsPaid())blocked.push({...task,why});
   else{
    paid.push({...task,duration:m.seconds.find(n=>n>=shot.duration)});
    row.route.textContent=m.label+t(' · ücretli',' · paid')+(mode.value==='auto'&&why?' · '+messages[why]:'');
    continue;
   }
   row.route.textContent=messages[blocked.at(-1).why]||t('Yerel model hazır değil. MP4 ekle.','Local model unavailable. Add an MP4.');
  }
  const canCombine=permitsPaid()&&m?.generateAudio&&m.minRefs&&paid.length===rows.length&&m.seconds.includes(p.duration)&&rows.length>1;
  one.hidden=!canCombine;
  if(!canCombine)whole.checked=false;
  fullField.hidden=!whole.checked;
  if(whole.checked){
   for(const row of rows)row.route.textContent=m.label+t(' · tek ortak klip',' · one shared clip');
   paid.splice(0,paid.length,{prompt:full.value.trim(),duration:p.duration,whole:true});
  }
  return {local,paid,blocked,images};
 }
 function validate({blocked,paid,images}){
  if(blocked.length&&mode.value==='free')return t('Eksik planlara MP4 ekle veya yerel modeli hazırla.','Add an MP4 for missing shots or set up the local model.');
  if(blocked.length)return messages[blocked[0].why]||t('Yerel modeli hazırla veya MP4 seç.','Enable the local model or choose an MP4.');
  if(!paid.length)return '';
  const m=model();
  const invalid=paid.find(r=>!r.prompt||r.prompt.length>m.maxPrompt||!r.duration);
  if(invalid)return t('İstemi ve süreyi kontrol et. Karakter sınırı ','Check the prompt and duration. Character limit ')+m.maxPrompt+(invalid.shot?' · #'+invalid.shot.index:'');
  if(images.length<m.minRefs||images.length>m.maxRefs)return t('Bu model için seçilecek görsel sayısı ','Required reference count ')+m.minRefs+'–'+m.maxRefs+'.';
  if(!m.generateAudio&&paid.some(r=>plan.preflight?.shots.find(s=>s.index===r.shot?.index)?.requires.some(n=>n==='dialogue'||n==='lipSync')))
   return t('Replikler için sesli bir kaynak seçin veya görüntü ve sesi ayrı planlayın.','Choose a source with audio for dialogue or plan picture and speech separately.');
  if(paid.some(r=>Array.from(r.prompt.matchAll(/@Image(\d+)/gi)).some(([s,n])=>+n<1||+n>images.length||s!=='@Image'+Number(n))))
   return t('İstemdeki @Image numaralarını seçili görsellerle eşleştir.','Match the @Image numbers to your selected references.');
  const sizes=images.map(uri=>(uri.length-uri.indexOf(',')-1)*.75-(uri.endsWith('==')?2:uri.endsWith('=')?1:0));
  if(sizes.some(n=>n>m.maxRefBytes)||sizes.reduce((s,n)=>s+n,0)>m.maxTotalRefBytes)
   return t('Referans sınırlarını kontrol et.','Check the image size limits.');
  if(!key.value.trim()&&!m.configured)return t('Bulut için kendi anahtarını gir veya yerel MP4 seç. Plan ücretsizdir.','Enter your own key for cloud generation or select local MP4s. Planning is free.');
  if(key.value.trim()&&!/^[!-~]+$/.test(key.value.trim()))return t('API anahtarını kontrol et.','Check your API key.');
  return '';
 }
 function refresh(){
  const batch=route(),{local,paid,images}=batch,m=model(),cost=paid.reduce((s,r)=>s+(r.duration||0),0);
  const missingCodec=plan.toolPlan?.tools.some(item=>['ffmpeg','ffprobe'].includes(item.id)&&!item.available);
  const problem=missingCodec?t('Önce FFmpeg ve FFprobe kurulumunu kontrol et.','Check FFmpeg and FFprobe before starting.'):validate(batch);
  const activeTools=[local.length?'ComfyUI · '+inventory.selected:'',paid.length?m.provider+' · '+m.label:'',
   t('yerel montaj ve kontrol için FFmpeg ve FFprobe','FFmpeg and FFprobe for local assembly and checks')].filter(Boolean);
  toolNames.textContent=t('Bu araçların kullanımını onaylıyorum. ','I approve the use of these tools. ')+activeTools.join(' · ');
  cloud.hidden=approval.hidden=!paid.length;
  freeHelp.hidden=localOnly||mode.value!=='free';
  localField.hidden=localPicker.options.length<2||['cloud','exports'].includes(mode.value);
  localApproval.hidden=!local.length;
  refGroup.hidden=mode.value==='exports'||mode.value==='free'&&!refs.length;
  if(!paid.length){key.value='';access.textContent='';consent.checked=false}
  if(!local.length)localConsent.checked=false;
  const extra=paid.some(r=>!r.whole&&r.duration!==r.shot.duration);
  const charge=paid.length?[m.provider,m.label,paid.length+t(' ücretli klip',' paid clips'),cost+' s · '+native.value,images.length+t(' referans / klip',' refs per shot')].join(' · '):
    t('Buluta gönderim yok','No cloud requests');
  const details=paid.map(r=>(r.whole?t('Tüm hikâye','Whole story'):'#'+r.shot.index)+' · '+r.duration+'s').join('   ');
  const selected=inventory?.models.find(m=>m.id===inventory.selected);
  const [w,h]=selected?.native??[832,480];
  const source=(selected?.label??inventory?.selected)+' · '+(selected?.fps??16)+' fps · '+(aspect==='16:9'?w+' × '+h:h+' × '+w);
  const resize=local.length&&parseInt(resolution)>h||paid.length&&parseInt(resolution)>parseInt(native.value)?t('Kaynak yerelde büyütülür. Yeni ayrıntı üretilmez.','Sources are upscaled locally. No new detail is generated.'):'';
  summary.textContent=[local.length?source+t(' · sessiz yerel planlar ',' · silent local shots ')+local.map(r=>'#'+r.shot.index+' '+r.duration+' s'+(r.duration===r.shot.duration?'':' → '+Math.round(r.shot.duration*fps)+t(' kare',' frames'))).join(', '):'',
   charge,details,...rows.filter(r=>r.clip.value&&r.hold.checked).map(r=>'#'+r.shot.index+t(' · Gerekirse son kare tutulacak.',' · Last frame hold allowed.')),extra?t('Model süreleri yukarı yuvarlandı. Fazlası kesilecek.','Model durations rounded up. Extra seconds will be trimmed.'):'',t('Teslim','Delivery')+' · '+technical,resize,problem].filter(Boolean).join('\n');
  summary.className=problem?'mf-warning':'';
  test.disabled=running||!paid.length||!(key.value.trim()||m.configured);
  send.textContent=paid.length?t('Ücretli üret ve birleştir','Generate and assemble · paid'):local.length?t('Yerelde üret ve birleştir','Generate and assemble locally'):t('Yerelde birleştir','Assemble locally');
  send.disabled=running||!!problem||!toolConsent.checked||!!paid.length&&!consent.checked||!!local.length&&!localConsent.checked;
  return batch;
 }
 function changed(){toolConsent.checked=consent.checked=localConsent.checked=false;savedFull=null;refresh()}
 function resetAccess(){access.textContent='';changed()}
 function updateModel(){
  const m=model();
  if(!m){resetAccess();return}
  native.replaceChildren(...m.resolutions.map(r=>new Option(r,r)));
  native.disabled=m.resolutions.length===1;
  key.value='';key.placeholder=m.configured?t('Sunucu anahtarı mevcut','Server key configured'):m.env;
  terms.replaceChildren(link(m.provider+t(' koşulları ↗',' terms ↗'),m.terms),link(t('Ücretler ↗','Pricing ↗'),m.pricing),
   link(t('Bağlantı rehberi ↗','Connection guide ↗'),'https://github.com/musakorler/motion-foundry/blob/main/docs/providers.md'));
  info.textContent=[m.label+' · '+(m.seconds.length===3?m.seconds.join(' / '):m.seconds[0]+'–'+m.seconds.at(-1))+' s · '+m.maxPrompt+t(' karakter / klip',' characters per clip'),
   m.maxRefs?(m.minRefs+'–'+m.maxRefs+' PNG · '+m.maxRefBytes/mib+t(' MiB / dosya · toplam ',' MiB each · total ')+m.maxTotalRefBytes/mib+' MiB. '+
    t('Aynı seçim her bulut klibine gider. Devamlılığı kontrol et.','Each cloud clip receives the same selection. Review continuity.')):
   t('Yalnız metin. İngilizce veya Çince kullan. Referansları kaldır veya modeli değiştir.','Text only. Use English or Chinese. Deselect references or change models.'),
   m.generateAudio?t('İstemde @Image1, @Image2 şeklinde sırayı belirt. Model ses de üretir. Konuşmayı ve dudak uyumunu kontrol et.','Use @Image1, @Image2 in the prompt. This model also generates audio. Review speech and lip sync.'):'',
   t('Erişim testi sağlayıcıya sadece anahtarı ve model sorgusunu iletir. Bakiye ve üretim iznini doğrulamaz.','The access check sends only the key and a model lookup to the provider. It cannot verify balance or generation eligibility.'),
   plan.world?t('Evren ','World ')+plan.world.slice(0,12):''].filter(Boolean).join('\n');
  resetAccess();
 }
 // Only suggest the reference model before the user has picked one.
 // Never transfer a key or existing paid consent between providers.
 let manuallySelected=false;
 function suggestNativeStory(){
  if(mode.value!=='auto'||manuallySelected||key.value||!chosen().length||rows.some(r=>r.clip.value))return;
  const candidate=session.models.find(m=>m.generateAudio&&m.minRefs&&m.maxRefs>=chosen().length&&m.seconds.includes(p.duration));
  if(!candidate||p.source.length>candidate.maxPrompt)return;
  picker.value=candidate.id;
  updateModel();
  if(candidate.resolutions.includes(resolution))native.value=resolution;
  whole.checked=rows.length>1;
  changed();
 }
 mode.onchange=()=>{key.value='';resetAccess();suggestNativeStory()};
 localPicker.onchange=()=>{
  if(running||!inventory?.models.some(m=>m.eligible&&m.id===localPicker.value))return;
  localPreference=localPicker.value;
  describeDevice();changed();
 };
 native.onchange=whole.onchange=full.oninput=changed;picker.onchange=()=>{manuallySelected=true;updateModel()};key.oninput=resetAccess;
 root.addEventListener('input',changed);root.addEventListener('change',changed);refsBox.addEventListener('change',changed);
 toolConsent.onchange=consent.onchange=localConsent.onchange=refresh;
 function lock(value){
  running=value;close.disabled=value;root.inert=cloud.inert=toolApproval.inert=approval.inert=localApproval.inert=controls.inert=value;
  refresh();
 }
 // Reuse Film's bounded upload, encoder, report and temporary-file cleanup.
 // The browser reads duration first. Only an explicit confirmation sends
 // video bytes to the loopback server, without a filename or provider key.
 async function importClip(row,file){
  if(running||!modal.open||!['free','local'].includes(mode.value))return;
  const message=text=>{row.warning.hidden=false;row.warning.textContent=text};
  if(!/\.mp4$/i.test(file.name)||file.size<16||file.size>512*mib){
   message(t('512 MiB veya daha küçük bir MP4 seç.','Choose an MP4 up to 512 MiB.'));return;
  }
  const video=make('video'),url=URL.createObjectURL(file);
  lock(true);
  try{
   await new Promise((resolve,reject)=>{
    const fail=()=>reject(Error(t('Video bilgisi okunamadı.','Cannot read video metadata.')));
    const timer=setTimeout(fail,15000);
    video.onloadedmetadata=()=>{clearTimeout(timer);resolve()};
    video.onerror=()=>{clearTimeout(timer);fail()};
    video.preload='metadata';video.src=url;
   });
   const end=Math.min(video.duration,row.shot.duration);
   if(!video.videoWidth||!Number.isFinite(end)||end<.25)throw Error(t('En az 0,25 saniyelik MP4 seç.','Choose an MP4 of at least 0.25 s.'));
   const seconds=Number(end.toFixed(3));
   if(!confirm(t('Seçilen MP4 yerel Studio’da işlenecek. FFmpeg ve FFprobe ile ilk '+seconds+' saniyeyi yeni bir dosyaya kaydedip bu plana ekleyeyim mi?',
    'Process the selected MP4 in local Studio with FFmpeg and FFprobe, save the first '+seconds+' seconds as a new file and add it to this shot?')))return;
   changed();message(t('MP4 yerelde hazırlanıyor…','Preparing local MP4…'));
   const settings={start:0,end,speed:1,aspect:'source',fit:'contain',size:'source',look:'natural',
    fade:false,volume:1,normalize:false,title:'',format:'mp4'};
   const response=await fetch('/api/edit-film',{method:'POST',headers:{'Content-Type':'application/octet-stream',
    'X-Motion-Ext':'mp4','X-Motion-Edit':encodeURIComponent(JSON.stringify(settings)),'X-Motion-Token':session.token},body:file});
   const result=await response.json();
   if(!response.ok||!result.id||!result.qa?.hash)throw Error(result.error||t('MP4 doğrulanamadı.','Could not verify the MP4.'));
   for(const r of rows)r.clip.add(new Option('✓ '+result.id+' · '+result.qa.duration.toFixed(2)+' s',result.id));
   row.clip.value=result.id;row.clip.onchange();
  }catch(e){message(e.message)}
  finally{
   video.onloadedmetadata=video.onerror=null;
   video.removeAttribute('src');video.load();URL.revokeObjectURL(url);lock(false);
  }
 }
 recheck.onclick=async()=>{
  if(running)return;
  lock(true);changed();
  try{
   inventory=await api('local-models',{});
   describeDevice();
  }catch(e){inventory=null;localPicker.replaceChildren();hardware.textContent=e.message}
  finally{
   // A failed recheck cannot silently replace an explicit local selection with cloud.
   if(localPreference&&!inventory?.selected&&mode.value==='auto')mode.value='local';
   lock(false);
  }
 };
 upload.onchange=async()=>{
  if(running)return;
  const files=[...upload.files];
  if(!files.length)return;
  lock(true);changed();refsError.textContent='';
  try{
   if(files.length>9||files.some(f=>f.type!=='image/png'||f.size>6*mib)||files.reduce((s,f)=>s+f.size,0)>16*mib)
    throw Error(t('En çok 9 PNG ekle. Dosya başına 6 MiB, toplam 16 MiB.','Choose up to 9 PNGs. Limit 6 MiB each and 16 MiB total.'));
   const added=await Promise.all(files.map(async f=>{
    const image=await new Promise((ok,fail)=>{
     const reader=new FileReader();
     reader.onload=()=>ok(reader.result);reader.onerror=()=>fail(Error(t('Dosya okunamadı.','Could not read the file.')));
     reader.readAsDataURL(f);
    });
    if(!image.startsWith('data:image/png;base64,iVBORw0KGgo'))throw Error(t('Geçerli PNG seç.','Choose a valid PNG.'));
    const check=new Image();check.src=image;await check.decode();
    if(Math.max(check.width,check.height)>8192||check.width*check.height>16e6)throw Error(t('16 megapiksel sınırı aşıldı.','Image exceeds 16 megapixels.'));
    return {name:f.name,image};
   }));
   refs.splice(worldCount);refsBox.replaceChildren(...refs.map(r=>r.input.parentElement));
   for(const r of added){refs.push(r);addRef(r,true)}
   suggestNativeStory();
  }catch(e){refsError.textContent=e.message;for(const r of refs)r.input.checked=false}
  finally{upload.value='';lock(false)}
 };
 const worldCount=refs.length;
 test.onclick=async()=>{
  if(running||test.disabled||!permitsPaid())return;
  const m=model();lock(true);access.textContent=t('Kontrol ediliyor…','Checking…');
  try{
   await api('check-access',{model:m.id,consent:'CHECK_ACCESS'},key.value.trim());
   access.textContent=m.provider+t(' model bilgisi alındı. Video istenmedi.',' model lookup succeeded. No video requested.');
  }catch(e){access.textContent=t('Erişimi ve anahtarı kontrol et. ','Check access and key. ')+e.message}
  finally{lock(false)}
 };
 stop.onclick=()=>{stopping=true;stop.disabled=true};
 send.onclick=async()=>{
  if(running)return;
  const m=model(),{local,paid,images}=refresh();
  if(send.disabled)return;
  const ids=[...new Set(rows.map(r=>r.clip.value).filter(Boolean))];
  const batch=[...local,...paid];
  toolConsent.checked=consent.checked=localConsent.checked=false;stop.hidden=!batch.length;stop.disabled=false;stopping=false;lock(true);
  sourceErrors.textContent='';
  let phase='';
  const timer=setInterval(async()=>{try{const s=await api('status');if(running&&s.stage)status.textContent=phase+' · '+s.stage}catch{}},2500);
  try{
   if(ids.length){
    phase=t('Yerel MP4 dosyaları kontrol ediliyor','Checking local MP4s');status.textContent=phase;
    const valid=await checkSelected(ids);
    status.textContent='';
    if(!valid)return;
    if(stopping){status.textContent=t('Üretim başlamadan durduruldu.','Stopped before production.');return}
   }
   if(paid.length){
    if(!permitsPaid())return;
    await api('validate-batch',{model:m.id,aspect,resolution:native.value,references:images,
     shots:paid.map(({prompt,duration})=>({prompt,duration}))});
    if(stopping)return;
   }
   if(paid.length&&(!permitsPaid()||!confirm(summary.textContent+'\n\n'+t('Yalnız ücretli planların metinleri ve seçilen kareler sağlayıcıya gönderilecek. Her çağrı ücretli olabilir. Başlat?','Send only the paid prompts and selected frames to this provider? Each request may incur charges. Start this batch?'))))return;
   for(const row of batch){
    if(!local.includes(row)&&!permitsPaid())return;
    phase=row.whole?t('Tüm hikâye','Whole story'):t('Klip ','Shot ')+row.shot.index+' / '+rows.length;status.textContent=phase;
    const r=local.includes(row)?
     await api('local-clip',{model:inventory.selected,prompt:row.prompt,duration:row.duration,aspect,seed:crypto.getRandomValues(new Uint32Array(1))[0]>>>1,consent:'RUN_LOCAL_COMFY'}):
     await api('generate',{model:m.id,prompt:row.prompt,duration:row.duration,aspect,resolution:native.value,references:images,consent:'SEND_AND_PAY'},key.value.trim());
    if(row.whole){
     savedFull=r.id;
     results.prepend(download(r));
    }else{
     row.clip.add(new Option('✓ '+r.id,r.id));row.clip.value=r.id;row.hold.parentElement.hidden=false;row.hold.checked=false;
    }
    if(stopping){status.textContent=t('Durduruldu. Hazır klipler arşivde.','Stopped. Completed clips are in Exports.');return}
   }
   stop.hidden=true;phase=t('Yerel montaj','Local assembly');status.textContent=phase;
   const clips=savedFull?[{id:savedFull,duration:p.duration}]:rows.map(clipOf);
   const r=await api('assemble',{clips,aspect,resolution,fps});
   results.prepend(download(r));const q=r.qa;
   status.textContent=[t('Kurgu hazır · Görüntüyü ve sesi incele','Edit ready · Review picture and sound')+' · '+q.frames+t(' kare',' frames')+' · '+q.fps+' fps',...q.warnings].join('\n');
   results.scrollIntoView({block:'nearest'});key.value='';
  }catch(e){
   status.textContent=phase+' · '+e.message+'\n'+t('Otomatik tekrar veya buluta geçiş yapılmadı. Hazır klipler arşivde. Tekrar denemeden önce işlem geçmişini kontrol et.','No automatic retry or cloud fallback. Completed shots stay in Exports. Check the job history before retrying.');
  }finally{clearInterval(timer);stop.hidden=true;lock(false)}
 };
 describeDevice();updateModel();
}
