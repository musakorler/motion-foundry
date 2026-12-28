const $=id=>document.getElementById(id);
const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
let tr=navigator.language.startsWith('tr');
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const words={
 film:['Video düzenle','Edit film'],title:['Video araçları','Video tools'],
 summary:['Bir araç seçin, kesitleri sıralayın ve kullanacağınız dosyayı indirin.','Choose a tool, arrange your cuts and download the handoff.'],
 local:['Yerel önizleme','Local preview'],choose:['Araç seçin','Choose a tool'],
 cuts:['Kaynak kesitleri','Source cuts'],start:['Giriş (sn)','In (s)'],end:['Çıkış (sn)','Out (s)'],add:['+ Kesit ekle','+ Add cut'],
 aspect:['Oran','Aspect'],hint:['Kaynak videonun saniyelerini girin. Hız, efekt ve diğer düzenlemeler aktarılmaz. Oran ve FPS yalnızca destekleyen araçlarda kullanılır.',
  'Enter source seconds. Speed, effects and other edits stay in Film. Only compatible tools use aspect and FPS.'],
 preview:['Dosya önizlemesi','File preview'],copy:['Kopyala','Copy'],download:['Dosyayı indir ↓','Download file ↓']
};
let token,tools=[],id='hyperframes',timer,serial=0,output,origin='example';
let cuts=[{start:0,end:3},{start:3,end:6}];
function loadFilm(){
 try{
  const raw=sessionStorage.getItem('mf.handoff');
  if(!raw)return;
  sessionStorage.removeItem('mf.handoff');
  const data=JSON.parse(raw);
  if(!Array.isArray(data.cuts)||!data.cuts.length||data.cuts.length>40||
   data.cuts.some(c=>!Number.isFinite(c.start)||!Number.isFinite(c.end)))throw Error();
  cuts=data.cuts.map(({start,end})=>({start,end}));
  if([...$('aspect').options].some(o=>o.value===data.aspect))$('aspect').value=data.aspect;
  origin='film';
 }catch{origin='failed'}
}
async function post(data){
 const response=await fetch('/api/video-tools',{method:'POST',headers:{'X-Motion-Token':token,'Content-Type':'application/json'},
  body:JSON.stringify({...data,language:t('tr','en')})});
 const info=await response.json();
 if(!response.ok||info.error)throw Error(info.error||t('İşlem başarısız.','Request failed.'));
 return info;
}
function text(){
 document.documentElement.lang=t('tr','en');
 document.title='Motion Foundry · '+t(...words.title);
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(...words[el.dataset.t]);
 $('lang').textContent=t('EN','TR');
 $('tool').setAttribute('aria-label',t(...words.choose));
 $('content').setAttribute('aria-label',t(...words.preview));
}
function selectTool(value){
 id=value;
 const item=tools.find(tool=>tool.id===id);
 $('tool').value=id;
 for(const button of $('tools').children)button.setAttribute('aria-pressed',button.dataset.id===id);
 $('name').textContent=item.name;
 $('purpose').textContent=item.summary;
 $('repo').href=item.url;
 $('repo').setAttribute('aria-label',item.repo+' · GitHub');
 $('license').textContent=item.license;
 const state=item.available==null?t('Harici araç','External tool'):item.available?
  (item.mode==='native'?t('Yerel bileşen bulundu','Local component found'):t('Yerel kartlar bulundu','Local cards found')):
  t('Yerel bileşen bulunamadı','Local component not found');
 $('availability').textContent=state+' · '+t('Hiçbir araç çalıştırılmaz veya dosya gönderilmez.','No tools run and no files are sent.');
 preview();
}
function list(){
 $('tools').replaceChildren();$('tool').replaceChildren();
 for(const item of tools){
  const button=make('button',item.name);
  button.dataset.id=item.id;button.append(make('small',item.summary));
  button.onclick=()=>selectTool(item.id);
  $('tools').append(button);
  $('tool').add(new Option(item.name,item.id));
 }
 selectTool(id);
}
function renderRows(){
 const rows=$('rows');
 rows.replaceChildren();
 cuts.forEach((cut,i)=>{
  const row=make('li','');row.className='row';
  row.append(make('span',String(i+1).padStart(2,'0')));
  for(const edge of ['start','end']){
   const field=document.createElement('input');
   field.inputMode='decimal';field.maxLength=12;
   field.setAttribute('aria-label',(i+1)+' · '+t(...words[edge]));
   field.value=cut[edge];field.dataset.edge=edge;
   field.oninput=()=>{cut[edge]=field.value;origin='manual';preview(200)};
   row.append(field);
  }
  function action(name,label,symbol,disabled,fn){
   const button=make('button',symbol);
   button.disabled=disabled;button.dataset.action=name;
   button.title=label+' · '+(i+1);button.setAttribute('aria-label',button.title);
   button.onclick=()=>{
    const target=fn();
    change();rows.children[target]?.querySelector('input')?.focus();
   };
   row.append(button);
  }
  const move=delta=>{cuts.splice(i+delta,0,...cuts.splice(i,1));return i+delta};
  action('up',t('Yukarı taşı','Move up'),'↑',i===0,()=>move(-1));
  action('down',t('Aşağı taşı','Move down'),'↓',i===cuts.length-1,()=>move(1));
  action('remove',t('Kaldır','Remove'),'×',cuts.length===1,()=>{cuts.splice(i,1);return Math.min(i,cuts.length-1)});
  rows.append(row);
 });
 $('add').disabled=cuts.length>=40;
}
function change(){origin='manual';renderRows();preview()}
const number=value=>/^\d+(?:[.,]\d{1,6})?$/.test(value)?Number(String(value).replace(',','.')):NaN;
function warning(msg){$('warning').textContent=msg;$('warning').hidden=!msg}
function preview(delay=0){
 const request=++serial;
 clearTimeout(timer);
 output=null;$('copy').disabled=$('download').disabled=true;
 $('filename').textContent=$('content').textContent=$('note').textContent=$('status').textContent=$('total').textContent='';
 $('origin').textContent=origin==='film'?t('Film’den alındı','Imported from Film'):origin==='manual'?t('Elle düzenlendi','Edited'):t('Örnek süreler','Sample timings');
 $('ribbon').replaceChildren();
 if(origin==='failed')return warning(t('Film zamanları alınamadı. Örnekleri düzenleyin.','Film timings could not be loaded. Edit the sample cuts.'));
 const fps=Number($('fps').value);
 const ranges=cuts.map(c=>({start:number(c.start),end:number(c.end)}));
 const bad=ranges.findIndex(c=>!(c.start>=0&&c.end<=86400&&(c.end-c.start)*fps>=1-1e-4));
 if(bad>=0)return warning(t('Kesit '+(bad+1)+' için geçerli saniyeler girin. En az bir kare seçin.',
  'Enter valid seconds for cut '+(bad+1)+'. Select at least one frame.'));
 warning('');
 for(const {start,end} of ranges){
  const span=make('span','');
  span.style.flexGrow=end-start;$('ribbon').append(span);
 }
 timer=setTimeout(async()=>{
  try{
   const data=await post({tool:id,cuts:ranges,aspect:$('aspect').value,fps});
   if(request!==serial)return;
   output=data.handoff;
   $('total').textContent=data.duration+' s';
   $('filename').textContent=output.filename;
   $('content').textContent=output.content;
   $('note').textContent=output.note;
   $('copy').disabled=$('download').disabled=false;
  }catch(e){if(request===serial)warning(e.message)}
 },delay);
}
$('tool').onchange=()=>selectTool($('tool').value);
$('aspect').onchange=$('fps').onchange=()=>preview();
$('add').onclick=()=>{
 const start=number(cuts.at(-1).end);
 cuts.push({start:Number.isFinite(start)?start:0,end:Number.isFinite(start)?+(start+3).toFixed(6):3});
 change();$('rows').lastChild.querySelector('input').focus();
};
$('copy').onclick=async()=>{
 if(!output)return;
 const current=output;
 try{await navigator.clipboard.writeText(current.content);if(current===output)$('status').textContent=t('Kopyalandı','Copied')}
 catch{if(current===output)$('status').textContent=t('Önizlemeyi elle kopyalayın.','Copy the preview manually.')}
};
$('download').onclick=()=>{
 if(!output)return;
 const a=document.createElement('a');
 const url=URL.createObjectURL(new Blob([output.content],{type:'text/plain;charset=utf-8'}));
 a.href=url;a.download=output.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
};
async function init(){
 text();$('lang').disabled=true;
 try{
  const session=await (await fetch('/api/session')).json();token=session.token;
  tools=(await post({})).tools;
  $('error').hidden=true;$('editor').hidden=false;
  renderRows();list();
 }catch(e){$('error').textContent=e.message;$('error').hidden=false}
 finally{$('lang').disabled=false}
}
$('lang').onclick=()=>{
 tr=!tr;
 try{localStorage.setItem('mf.lang',t('tr','en'))}catch{}
 init();
};
loadFilm();
init();
