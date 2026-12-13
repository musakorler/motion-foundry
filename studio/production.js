import {board} from './board.js';

// Keep the provider key in this dialog only. No disk, sessionStorage, URL or plan copies.
export async function production(plan,{api,session,t,modal,body,make,link,frames,download,close}){
 const p=plan.settings,{aspect,fps,resolution}=p;
 if(plan.preflight){
  const check=plan.preflight,details=make('details');
  details.open=check.status==='blocked';
  details.append(make('summary',t('Yerel üretim kontrolü','Local preflight')+' · '+check.summary));
  for(const s of check.shots){
   details.append(make('p','#'+s.index+'  ·  '+s.engine+'  ·  '+s.firstFrame+'–'+(s.endFrameExclusive-1)+
    (s.blocking.length?'  ·  '+s.blocking.map(key=>check.actions[key]).join(' '):'')));
  }
  body.append(details);
 }
 const {rows,technical,root}=board(body,p,t,plan.world);
 const [refs,files]=await Promise.all([frames(plan.world),api('deliveries')]);
 if(!modal.open)return;
 const local=files.filter(r=>r.format==='mp4');
 const refsBox=make('div','','thumbs');
 for(const [i,r] of refs.entries()){
  const label=make('label'),img=make('img');img.src=r.image;img.alt=r.name;
  r.input=make('input');r.input.type='checkbox';r.input.checked=i<6;
  label.append(img,r.input,make('span',r.name));refsBox.append(label);
 }
 const box=make('section','','mf-setup');
 const field=(caption,input)=>{const label=make('label');label.append(make('span',caption),input);return label};
 // A successfully verified clip becomes a reusable local source immediately.
 for(const row of rows){
  const sel=row.clip=make('select');sel.add(new Option(t('Yeni klip üret','Generate new shot'),''));
  for(const f of local)sel.add(new Option(f.id+' · '+Number(f.duration).toFixed(1)+' s',f.id));
  row.card.append(field(t('Kaynak · yerel MP4 veya bulut','Source · local MP4 or cloud'),sel));
 }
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
 const consent=make('input');consent.type='checkbox';consent.id='approval';
 const approval=make('label','','check');approval.append(consent,make('span',t('18 yaşını doldurdum. Sağlayıcı şartlarına uyuyorum. Seçtiğim metinleri ve görselleri göndermeye yetkiliyim. Aşağıda belirtilen ücretli üretimi onaylıyorum.','I’m at least 18, eligible under the provider terms and authorized to send the selected prompts and images. I approve this paid batch.')));
 const send=make('button','','hot');send.id='produce';
 const stop=make('button',t('Bu klipten sonra dur','Stop after this shot'),'pill');stop.hidden=true;
 const cloud=make('div','','mf-setup');
 cloud.append(field(t('Üretim modeli','Video model'),picker),field(t('Bulut klibi çözünürlüğü','Cloud clip resolution'),native),info,terms,refsBox,keyLabel,test,access);
 const note=make('p',t('Üretim için bu sekmeyi açık tut. Her planda arşivden bir MP4 de seçebilirsin. Uzun klipler kesilir, kısa kliplerde son kare tutulur. Eksik ses yerine sessizlik eklenir.','Keep this tab open. Each shot can also use a local MP4 from Exports. Long clips are trimmed, short clips hold the last frame. Missing audio becomes silence.'));
 box.append(make('h3',t('Üretim ve montaj','Production and assembly')),note,cloud,summary,approval,send,stop,status,results);body.append(box);
 let running=false,stopping=false;
 const beforeLeave=e=>{if(running){e.preventDefault();e.returnValue=''}};
 window.addEventListener('beforeunload',beforeLeave);
 const cancel=e=>{if(running)e.preventDefault()};
 modal.addEventListener('cancel',cancel);
 modal.addEventListener('close',()=>{
  key.value='';modal.removeEventListener('cancel',cancel);window.removeEventListener('beforeunload',beforeLeave);
  root.remove();box.remove();
 },{once:true});
 const chosen=()=>refs.filter(r=>r.input.checked).map(r=>r.image);
 const tasks=()=>rows.filter(r=>!r.clip.value).map(row=>({...row,duration:model().seconds.find(n=>n>=row.shot.duration),prompt:row.text.value.trim()}));
 function validate(batch){
  const m=model();
  if(!batch.length)return '';
  const invalid=batch.find(r=>!r.prompt||r.prompt.length>m.maxPrompt||!r.duration);
  if(invalid)return t('Plan '+invalid.shot.index+' için istemi düzenle. Sınır '+m.maxPrompt+' karakter.','Review the prompt for shot '+invalid.shot.index+'. Limit '+m.maxPrompt+' characters.');
  if(chosen().length>m.maxRefs)return t('Bu model en fazla '+m.maxRefs+' referans kabul ediyor. Seçimi değiştir.','This model accepts up to '+m.maxRefs+' references. Review your selection.');
  if(chosen().some(s=>s.length>2796226))return t('Referans karesi 2 MiB sınırını aşıyor. Daha küçük bir görsel seç.','A reference exceeds 2 MiB. Choose a smaller image.');
  if(!key.value.trim()&&!m.configured)return t('Bulut için kendi anahtarını gir veya yerel MP4 seç. Plan ücretsizdir.','Enter your own key for cloud generation or select local MP4s. Planning is free.');
  if(key.value.trim()&&!/^[!-~]+$/.test(key.value.trim()))return t('API anahtarını kontrol et.','Check your API key.');
  return '';
 }
 function refresh(){
  const batch=tasks(),m=model(),cost=batch.reduce((s,r)=>s+r.duration,0);
  const problem=validate(batch);
  cloud.hidden=approval.hidden=!batch.length;
  const extra=batch.some(r=>r.duration!==r.shot.duration);
  const charge=batch.length?[m.provider,m.label,batch.length+t(' ücretli klip',' paid clips'),cost+' s · '+native.value,chosen().length+t(' referans / klip',' refs per shot')].join(' · '):t('Yerel montaj · Buluta gönderim yok','Local assembly · No cloud requests');
  const details=batch.map(r=>'#'+r.shot.index+' · '+r.duration+'s').join('   ');
  const resize=batch.length&&parseInt(resolution)>parseInt(native.value)?t('Kaynak yerelde büyütülür. Yeni ayrıntı üretilmez.','Sources are upscaled locally. No new detail is generated.'):'';
  summary.textContent=[charge,details,extra?t('Model süreleri yukarı yuvarlandı. Fazlası kesilecek.','Model durations rounded up. Extra seconds will be trimmed.'):'',t('Teslim','Delivery')+' · '+technical,resize,problem].filter(Boolean).join('\n');
  summary.className=problem?'mf-warning':'';
  test.disabled=running||!batch.length||!(key.value.trim()||m.configured);
  send.textContent=batch.length?t('Ücretli üret ve birleştir','Generate and assemble · paid'):t('Yerelde birleştir','Assemble locally');
  send.disabled=running||!!problem||!!batch.length&&!consent.checked;
  return summary.textContent;
 }
 function resetAccess(){
  access.textContent='';consent.checked=false;refresh();
 }
 function updateModel(){
  const m=model();
  native.replaceChildren(...m.resolutions.map(r=>new Option(r,r)));
  native.disabled=m.resolutions.length===1;
  key.value='';key.placeholder=m.configured?t('Sunucu anahtarı mevcut','Server key configured'):m.env;
  terms.replaceChildren(link(m.provider+t(' koşulları ↗',' terms ↗'),m.terms),link(t('Ücretler ↗','Pricing ↗'),m.pricing),
   link(t('Bağlantı rehberi ↗','Connection guide ↗'),'https://github.com/musakorler/motion-foundry/blob/main/docs/providers.md'));
  info.textContent=[m.label+' · '+(m.seconds.length===3?'5 / 10 / 15':'3–15')+' s · '+m.maxPrompt+t(' karakter / klip',' characters per clip'),
   m.maxRefs?t('Seçili ilk kareler her yeni klibe eklenir. Devamlılığı sonuçta kontrol et.','The same selected reference frames go to every new shot. Verify continuity in the result.'):
   t('Yalnız metin. İngilizce veya Çince kullan. Referansları kaldır veya modeli değiştir.','Text only. Use English or Chinese. Deselect references or change models.'),
   t('Erişim testi sağlayıcıya sadece anahtarı ve model sorgusunu iletir. Bakiye ve üretim iznini doğrulamaz.','The access check sends only the key and a model lookup to the provider. It cannot verify balance or generation eligibility.'),
   plan.world?t('Evren ','World ')+plan.world.slice(0,12):''].filter(Boolean).join('\n');
  resetAccess();
 }
 const changed=()=>{consent.checked=false;refresh()};
 native.onchange=changed;picker.onchange=updateModel;key.oninput=resetAccess;
 root.addEventListener('input',changed);root.addEventListener('change',changed);refsBox.addEventListener('change',changed);
 consent.onchange=refresh;
 function lock(value){
  running=value;close.disabled=value;root.inert=cloud.inert=approval.inert=value;
  refresh();
 }
 test.onclick=async()=>{
  if(running)return;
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
  const m=model(),batch=tasks(),references=chosen(),review=refresh();
  if(send.disabled)return;
  if(batch.length&&!confirm(review+'\n\n'+t('Yukarıdaki istemler ve seçilen kareler sağlayıcıya gönderilecek. Her çağrı ücretli olabilir. Bu partiyi başlat?','Send the reviewed prompts and selected frames to this provider? Each request may incur charges. Start this batch?')))return;
  consent.checked=false;stop.hidden=!batch.length;stop.disabled=false;stopping=false;lock(true);
  let phase='';
  const timer=setInterval(async()=>{try{const s=await api('status');if(running&&s.stage)status.textContent=phase+' · '+s.stage}catch{}},2500);
  try{
   for(const row of batch){
    phase=t('Klip ','Shot ')+row.shot.index+' / '+rows.length;status.textContent=phase;
    const r=await api('generate',{model:m.id,prompt:row.prompt,duration:row.duration,aspect,resolution:native.value,references,consent:'SEND_AND_PAY'},key.value.trim());
    row.clip.add(new Option('✓ '+r.id,r.id));row.clip.value=r.id;
    if(stopping){status.textContent=t('Durduruldu. Hazır klipler arşivde.','Stopped. Completed clips are in Exports.');return}
   }
   stop.hidden=true;phase=t('Yerel montaj','Local assembly');status.textContent=phase;
   const clips=rows.map(r=>({id:r.clip.value,duration:r.shot.duration}));
   const r=await api('assemble',{clips,aspect,resolution,fps});
   results.prepend(download(r));const q=r.qa;
   status.textContent=[t('Hazır','Ready')+' · '+q.frames+t(' kare',' frames')+' · '+q.fps+' fps',...q.warnings].join('\n');
   results.scrollIntoView({block:'nearest'});key.value='';
  }catch(e){
   status.textContent=phase+' · '+e.message+'\n'+t('Otomatik tekrar yok. Tamamlanan klipler arşivde. Yeniden ücretli istek göndermeden önce sağlayıcı kayıtlarını kontrol et.','No automatic retries. Completed shots remain in Exports. Check provider history before any paid retry.');
  }finally{clearInterval(timer);stop.hidden=true;lock(false)}
 };
 updateModel();
}
