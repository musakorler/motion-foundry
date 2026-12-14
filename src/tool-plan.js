// Translate the director's decisions and the actual render adapters into one
// short, local proposal. No provider calls, installation or inference here.
import {inspectTools} from './tool-inventory.js';
import {clean,unquoted} from './intent.js';
import {positiveDirection} from './direction-cues.js';

const reasons={
 hyperframes:['Sahneleri, yazıları ve sesi birleştirir.','Composes scenes, text and sound.'],
 gsap:['Hareketleri ve geçişleri zamanlar.','Times motion and transitions.'],
 three:['3B geometriyi, kamerayı ve ışığı işler.','Renders geometry, camera and light in 3D.'],
 blender:['Özel modelleme veya fizik animasyonu için kullanılır.','Supports custom modelling or physics animation.'],
 remotion:['Veriye bağlı sahneleri bileşenlerle üretir.','Renders data-driven compositions.'],
 chrome:['Görüntü katmanlarını yerel olarak çizer.','Draws visual layers locally.'],
 puppeteer:['Tarayıcıdaki kareleri kaydeder.','Captures browser frames.'],
 esbuild:['Yerel sahne kodunu paketler.','Bundles local scene code.'],
 ffmpeg:['Görüntü ve sesi kurgular, çıktıyı kodlar.','Edits and encodes picture and sound.'],
 ffprobe:['Süreyi ve medya özelliklerini kontrol eder.','Checks duration and media streams.'],
 espeak:['Hazır Türkçe ve İngilizce seslerle yerel kılavuz kaydı üretir.','Reads Turkish or English text with a synthetic guide voice locally.'],
 captions:['Zamanlanmış metni iki altyazı dosyasına dönüştürür.','Writes timed captions in two sidecar formats.'],
 voice:['Türkçe zamanlama için kılavuz ses üretir.','Creates a Turkish timing guide.'],
 piper:['Türkçe karakter sesleri üretir.','Synthesizes Turkish character voices.'],
 lipsync:['Konuşan yüzü izinli ses kaydına uyarlar.','Aligns a speaking face with authorized audio.'],
 vace:['Referanslarla yerel video adayı oluşturur.','Creates a local candidate with references.'],
 comfyui:['Yerel modeli çalıştırır. İstem ve kareler yerel geçmişte kalabilir.','Runs the model locally. Prompts and frames may persist in local history.'],
 wan:['Kısa, sessiz görüntü üretir.','Generates short, silent video.']
};
const browser=['chrome','puppeteer','esbuild'];
const animation=['hyperframes','gsap'];
const encode=['ffmpeg','ffprobe'];
const threeKinds=new Set(['daylight3d','wind3d']);
const distinct=items=>[...new Set(items)];

function engines(engine){
 switch(engine){
  case 'hyperframes':return [...animation,'chrome','esbuild'];
  case 'cinema':case 'rig':case 'rig-preview':case 'three':return ['three',...browser];
  case 'blender':return ['blender',...browser];
  case 'remotion':return ['remotion','three','chrome'];
  case 'wan':return ['comfyui','wan'];
  case 'actor-footage':return ['vace'];
  case 'story':return browser; // The locked artwork adapter uses Canvas, not WebGL.
  default:throw Error('Unknown production engine · '+engine);
 }
}

export function projectTools(p){
 if(p.engine==='hyperframes'){
  if(!p.promo)return [...animation,...engines('three')]; // 3D plate behind titles
  const spatial=p.promo.scenes.some(s=>threeKinds.has(s.kind));
  return [...engines('hyperframes'),...(spatial?['three']:[])];
 }
 return engines(p.engine);
}

export function actionTools(action,data){
 switch(action){
  case 'render_project':case 'render_episode':return projectTools(data.project);
  case 'render_story':return engines('story');
  case 'render_massing':case 'render_cinema':return engines('three');
  case 'render_ready_voice':return ['espeak'];
  case 'mix_narration':return [];
  case 'export_captions':return ['captions'];
  case 'render_voice_cast':return data.lines.some(x=>x.voice)?['piper']:[];
  case 'render_dialogue':return data.lines.some(x=>x.voice)?['voice']:[];
  case 'generate_local_clip':return engines('wan');
  case 'repair_shots':case 'assemble_clips':return [];
  default:throw Error('No tool selection for '+action);
 }
}

export async function selectTools(plan,brief,inspect=inspectTools){
 const language=brief.language,shots=[],ids=[],direction=positiveDirection(brief.prompt);
 const add=(index,tools)=>{shots.push({index,tools:distinct(tools)});ids.push(...tools)};
 if(plan.mode==='promo'){
  const mods=new Set(plan.modules);
  ids.push(...engines('hyperframes'));
  for(const [i,scene] of (plan.project?.promo.scenes??[]).entries())
   add(i+1,[...animation,...(threeKinds.has(scene.kind)?['three']:[])]);
  if(mods.has('three')||mods.has('cinema')||mods.has('cad'))ids.push('three');
  if(mods.has('cinema')||mods.has('cad'))ids.push(...browser);
  if(mods.has('performance'))ids.push('vace');
  if(mods.has('voice'))ids.push(mods.has('performance')&&language==='tr'?'piper':'espeak');
 }else if(plan.mode==='story')ids.push(...engines('story'));
 else if(plan.mode==='film'){
  if(plan.settings.title)ids.push('chrome','puppeteer');
 }else{
  for(const shot of plan.preflight.shots){
   const needs=new Set(shot.requires);
   const tools=engines(shot.engine);
   if(needs.has('dialogue')&&language==='tr'){
    const cast=needs.has('photoreal')||/\b(?:farkli ses\w*|piper)\b/.test(direction);
    tools.push(cast?'piper':'voice');
   }
   if(needs.has('lipSync')&&needs.has('photoreal'))tools.push('lipsync');
   add(shot.index,tools);
  }
 }
 const narration=/\b(?:voice[ -]?overs?|narration|seslendir\w*|dis ses\w*|sesli anlatim\w*|(?:kadin|erkek) sesi\w*)\b/.test(direction);
 if(narration&&!ids.includes('piper')&&!ids.includes('lipsync')&&!plan.modules?.includes('source-audio'))ids.push('espeak');
 if(/\b(?:altyazi\w*|subtitles?|captions?|srt|webvtt)\b/.test(direction))ids.push('captions');
 const blockers=[...(plan.blockers??Object.values(plan.preflight?.actions??{}))];
 const raw=clean(unquoted(brief.prompt));
 const excluded=distinct([...ids,...encode]).filter(id=>{
  const name=id==='espeak'?'espeak(?:[ -]ng)?':id==='three'?'three[.]?js':id;
  const mention=new RegExp('\\b'+name+'\\b');
  return mention.test(raw)&&!mention.test(direction);
 });
 if(excluded.length)blockers.push((language==='tr'?'Bu plan kullanmak istemediğiniz bir aracı gerektiriyor. ':'This plan needs an excluded tool. ')+excluded.join(', '));
 const noDownloads=excluded.length>0||/\b(?:indirme(?:yin)?|kurma(?:yin)?|kurulum (?:yapma|istemiyorum)|indirmeden|do not (?:install|download)|no (?:installs?|downloads?)|without (?:installing|downloading))\b/.test(raw);
 const proposal=await describe(ids,language,{shots,blockers,inspect,noDownloads});
 if(ids.includes('espeak')){
  const tr=/\b(?:turkce|turkish)\b/.test(direction),en=/\b(?:ingilizce|english)\b/.test(direction);
  const female=/\b(?:kadin|female)\b/.test(direction),male=/\b(?:erkek|male)\b/.test(direction);
  const languages=tr||en?[...(tr?['tr']:[]),...(en?['en']:[])]:[language];
  proposal.narration={presets:languages.flatMap(code=>(female===male?['female','male']:[female?'female':'male']).map(g=>code+'-'+g)),
   synthetic:true,steps:['render_ready_voice','mix_narration','measure_loudness'],requiresSeparateReview:true};
 }
 if(ids.includes('captions'))proposal.captions={tool:'export_captions',requiresTimedText:true};
 if(plan.modules?.includes('custom-transition')){
  proposal.customWork=language==='tr'?
   'Eskizden kuleye kesintisiz dönüşüm için özel sahne gerekir. Hazır çizimler yalnızca zamanlamayı gösterir.':
   'The continuous sketch-to-building transition requires a custom scene. Built-in drawings only preview the timing.';
 }
 return proposal;
}

export async function describe(ids,language,{shots=[],blockers=[],inspect=inspectTools,model,noDownloads=false,encodeVideo=true}={}){
 const tr=language==='tr',t=(a,b)=>tr?a:b;
 const selected=distinct(encodeVideo?[...ids,...encode]:ids);
 const inventory=await inspect(selected,language,model);
 if(inventory.length!==selected.length||inventory.some((entry,i)=>entry.id!==selected[i]))throw Error('Incomplete tool inventory.');
 const tools=inventory.map(entry=>({...entry,reason:reasons[entry.id][tr?0:1]}));
 const missing=tools.filter(x=>!x.available);
 const downloads=noDownloads?[]:[...new Map(missing.filter(x=>x.download).map(x=>[x.download.component,x.download])).values()];
 const canProceed=!missing.length&&!blockers.length;
 const names=tools.map(x=>x.name).join(', ');
 const question=canProceed?t('Bu araçlarla yerel üretime başlayayım mı?','Start local production with these tools?'):
  t('Üretim bekliyor. Önce eksikleri giderip planı yeniden kontrol edelim.','Production is on hold. Resolve the gaps and check the plan again.');
 const downloadQuestion=downloads.length?t('Yalnızca şu bileşenleri indirip kurmama izin veriyor musun? ',
  'May I download and install only these components? ')+downloads.map(d=>d.component).join(', '):null;
 return {scope:'local',tools,shots,blockers,downloads,canProceed,
  status:canProceed?'approval_required':downloads.length?'download_approval_required':'blocked',
  summary:names,question,downloadQuestion,downloadsAllowedByBrief:!noDownloads,rendered:false};
}
