const $=id=>document.getElementById(id);
const prompt=$('prompt'),target=$('target');
let tr=navigator.language.startsWith('tr'),shot,token,busy=false;
try{tr=(localStorage.getItem('mf.lang')||(tr?'tr':'en'))==='tr'}catch{}
const t=(a,b)=>tr?a:b;
const words={
 title:['GPU çalışma defteri','GPU notebook'],film:['Video düzenle ↗','Edit video ↗'],
 intro:['Tek bir çekim için .ipynb dosyası hazırlayın. Studio dosyayı yerelde oluşturur. Buluta bağlanmaz ve üretimi başlatmaz.',
  'Prepare an .ipynb file for one shot. Studio creates the file locally without connecting to a cloud service or starting generation.'],
 target:['Çalışma ortamı','Notebook environment'],prompt:['Çekim istemi','Shot prompt'],model:['Video modeli','Video model'],
 seconds:['Süre (sn)','Duration (s)'],aspect:['Görüntü oranı','Aspect ratio'],seed:['Tohum','Seed'],
 download:['Defteri indir ↓','Download notebook ↓'],guide:['Defteri nasıl kullanırım?','Using the notebook'],
 free:['Ücretsiz araçlar istediniz. Hesabınızda maliyetin sıfır olduğunu doğrulayamıyorsanız defteri çalıştırmayın.',
  'You requested free tools. Run the notebook only if you can verify zero cost on your account.'],
 check:['Metni ve kodu inceleyin','Review the text and code'],
 checkBody:['Dosya buradaki istemi içerir. Özel bilgileri ve anahtarları çıkarın. Kodu paylaşmadan veya çalıştırmadan önce kontrol edin.',
  'The file includes the prompt shown here. Remove sensitive details and keys. Review the code before sharing or running it.'],
 manual:['Uygun GPU’yu kontrol edin','Check GPU availability'],
 return:['Videoyu Studio’ya alın','Bring the video back'],
 notice:['Kota, ücret ve veri işleme koşullarını kendi hesabınızda kontrol edin. GPU belleği ve erişim değişebilir. 14B daha fazla bellek ister.',
  'Check pricing, quotas and data handling on your account. GPU memory and access vary. The 14B model requires more memory.']
};
function receive(){
 try{
  const raw=sessionStorage.getItem('mf.notebook');
  sessionStorage.removeItem('mf.notebook');
  if(!raw)return;
  const data=JSON.parse(raw);
  if(typeof data.prompt!=='string'||!Number.isFinite(data.seconds)||!['16:9','9:16'].includes(data.aspect))return;
  shot=data;prompt.value=data.prompt;
  $('seconds').value=Math.max(1,Math.min(5,Math.ceil(data.seconds)));
  $('aspect').value=data.aspect;
  $('handoff').hidden=false;$('free').hidden=data.freeOnly!==true;
 }catch{ /* A standalone form works without browser storage. */ }
}
function validate(){
 const size=prompt.value.trim().length;
 $('count').value=size+' / 1500';
 $('download').disabled=busy||!token||!size||size>1500||!$('seed').validity.valid;
 $('error').textContent=size>1500?t('İstemi 1.500 karaktere kısaltın.','Shorten the prompt to 1,500 characters.'):
  !$('seed').validity.valid?t('0 ile 2147483647 arasında bir tam sayı girin.','Use an integer from 0 to 2147483647.'):'';
 $('status').textContent='';
 const name=target.selectedOptions[0].textContent;
 $('steps').textContent=t(name+' ortamına dosyayı kendiniz aktarın. Kullanım koşullarını kontrol edip hücreleri sırayla çalıştırın.',
  'Open the file yourself in '+name+'. Check the terms, then run the cells in order.');
}
function labels(){
 document.documentElement.lang=t('tr','en');
 document.title='Motion Foundry · '+t(...words.title);
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(...words[el.dataset.t]);
 $('lang').textContent=t('EN','TR');
 prompt.placeholder=t('Sisli bir koyda süzülen yeşil kayığın havadan görünümü.','Aerial shot of a green boat drifting across a misty bay.');
 if(shot)$('handoff').textContent=t('Seçilen çekim alındı.','Selected shot loaded.')+
  (shot.seconds!==+$('seconds').value?t(' Kaynak '+shot.seconds+' sn. Bu defter 1–5 tam saniye destekler.',
   ' The shot is '+shot.seconds+' s. This notebook supports 1–5 whole seconds.'):'');
 $('return').textContent=shot?t('MP4 dosyasını indirip planınızın açık olduğu sekmede MP4 ekle düğmesini kullanın.',
  'Download the MP4, return to the tab with your plan and choose Add MP4.'):
  t('MP4 dosyasını indirip Film’de açın.','Download the MP4 and open it in Film.');
 validate();
}
$('lang').onclick=()=>{
 tr=!tr;try{localStorage.setItem('mf.lang',t('tr','en'))}catch{}
 labels();
};
$('notebook').oninput=validate;
$('notebook').onsubmit=async event=>{
 event.preventDefault();validate();
 if($('download').disabled)return;
 const payload={target:target.value,model:$('model').value,prompt:prompt.value.trim(),aspect:$('aspect').value,
  seconds:+$('seconds').value,seed:+$('seed').value,language:t('tr','en')};
 busy=true;$('fields').disabled=$('lang').disabled=true;
 try{
  const response=await fetch('/api/cloud-notebook',{method:'POST',headers:{'X-Motion-Token':token,'Content-Type':'application/json'},
   body:JSON.stringify(payload)});
  const data=await response.json();
  if(!response.ok||!Array.isArray(data.notebook?.cells))throw Error(data.error||t('Defter oluşturulamadı.','Could not create the notebook.'));
  const url=URL.createObjectURL(new Blob([JSON.stringify(data.notebook,null,2)],{type:'application/x-ipynb+json'}));
  const a=document.createElement('a');a.href=url;a.download=data.filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  $('status').textContent=data.filename+' · '+t('İndirme istendi. Üretim başlatılmadı.','Download requested. Generation has not started.');
 }catch(e){$('error').textContent=e.message}
 finally{busy=false;$('fields').disabled=$('lang').disabled=false}
};
receive();labels();
try{
 token=(await (await fetch('/api/session')).json()).token;
 if(!token)throw Error();
 validate();
}catch{$('error').textContent=t('Yerel Studio’ya bağlanılamadı. Sayfayı yenileyin.','Cannot connect to local Studio. Refresh this page.')}
