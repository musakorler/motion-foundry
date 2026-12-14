// Read-only, per-request checks. A missing file, an offline service and an
// unusable host configuration need different actions. Never run an installer,
// a configured Python executable or a project-provided program in this pass.
import {accessSync,constants,existsSync,statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {root,tools} from './runtime.js';
import {listReadyVoices} from './ready-voices.js';
import {voices} from './dialogue.js';
import {voiceCastStatus} from './voice-cast.js';
import {lipSyncStatus} from './lip-sync.js';
import {vaceStatus} from './vace.js';
import {localModels} from './local-video.js';
import {filesFor,profiles} from './weights.js';
import registry from './wan-weights.json' with {type:'json'};
import manifest from '../package.json' with {type:'json'};
import remotion from '../engines/remotion/package.json' with {type:'json'};

const names={
 hyperframes:'HyperFrames',gsap:'GSAP',three:'Three.js',puppeteer:'Puppeteer Core',esbuild:'esbuild',
 chrome:'Chrome / Chromium',ffmpeg:'FFmpeg',ffprobe:'FFprobe',blender:'Blender',remotion:'Remotion',
 espeak:'eSpeak NG · WASM',captions:'SubRip / WebVTT',
 voice:'Türkçe / Turkish TTS',piper:'Piper',lipsync:'LatentSync 1.6',vace:'Wan VACE',
 comfyui:'ComfyUI',wan:'Wan 2.1'
};
const files={
 hyperframes:['hyperframes','bin/hyperframes.mjs','dist/cli.js','dist/runtimeVersion.js','dist/compileCache.js'],
 gsap:['hyperframes','dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js'],
 three:['three','build/three.module.js','build/three.core.js','LICENSE'],
 puppeteer:['puppeteer-core','lib/puppeteer/puppeteer-core.js'],
 esbuild:['esbuild','lib/main.js']
};
const binaries={
 chrome:['CHROME_PATH','https://www.google.com/chrome/'],
 ffmpeg:['HYPERFRAMES_FFMPEG_PATH','https://ffmpeg.org/download.html'],
 ffprobe:['HYPERFRAMES_FFPROBE_PATH','https://ffmpeg.org/download.html'],
 blender:['BLENDER_PATH','https://download.blender.org/release/Blender4.5/']
};
const ready=note=>note?{available:true,note}:{available:true};
const blocked=(issue,download)=>download?{available:false,issue,download}:{available:false,issue};
const npmSource=pkg=>'https://registry.npmjs.org/'+pkg;
const installed=join(root,'node_modules');
const remotionRequire=createRequire(join(root,'engines/remotion/index.js'));

function check(file,exe=false){
 if(!file)return false;
 const s=statSync(file,{throwIfNoEntry:false});
 if(!s)return false;
 if(!s.isFile()||!s.size)throw Error('Invalid file');
 accessSync(file,exe?constants.X_OK:constants.R_OK);
 return true;
}
function esbuildBinary(){
 const platform=process.platform+'-'+process.arch,win=process.platform==='win32';
 const path=win?'esbuild.exe':'bin/esbuild';
 return check(process.env.ESBUILD_BINARY_PATH,true)||
  check(join(installed,'@esbuild',platform,path),true)||
  check(join(installed,'esbuild/lib/downloaded-@esbuild-'+platform+'-'+(win?'esbuild.exe':'esbuild')),true);
}

function remotionStatus(t){
 const dir=join(root,'engines/remotion/node_modules');
 const {platform,arch}=process,win=platform==='win32';
 if(!(win&&arch==='x64'||['linux','darwin'].includes(platform)&&['arm64','x64'].includes(arch)))
  return blocked(t('Remotion bu platformu desteklemiyor.','Remotion does not support this platform.'));
 const suffixes=win?['-msvc']:platform==='linux'?['-gnu','-musl']:[''];
 const compositor=suffixes.some(suffix=>{
  const bin=join(dir,'@remotion/compositor-'+platform+'-'+arch+suffix);
  return ['remotion','ffmpeg','ffprobe'].every(name=>check(join(bin,name+(win?'.exe':'')),true));
 });
 try{
  if(compositor&&Object.keys(remotion.dependencies).every(pkg=>
   check(join(dir,pkg,'package.json'))&&check(remotionRequire.resolve(pkg))))return ready();
 }catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
 return blocked(t('Remotion paketleri eksik. Ayrı lisans koşullarını inceleyin.',
  'Remotion dependencies missing. Review the separate license.'),
  {component:'Remotion '+remotion.dependencies.remotion,source:npmSource('remotion'),terms:'https://www.remotion.dev/license'});
}

function wanStatus(info,t,model){
 if(!info.online)return blocked(t('ComfyUI çevrimdışı. Model dosyaları denetlenemedi.',
  'ComfyUI is offline. Weight availability is unknown.'));
 const models=info.models.filter(m=>!model||m.id===model);
 const selected=models.find(m=>m.eligible);
 if(selected)return ready(selected.id+' · '+t('Dosya adları eşleşti. Özetleri ve üretimi ayrıca doğrulayın.',
  'Names match. Verify file hashes and inference separately.'));
 const row=models.find(m=>m.blocks.length===1&&m.blocks[0]==='weights');
 if(!row)return blocked(t('Yerel model için önce şu engelleri giderin. ','Resolve these local model blockers first. ')+
  models[0].blocks.filter(b=>b!=='weights').join(', '));
 const missing=filesFor(row.id,row.encoder).filter(f=>row.missing.includes(f.name));
 return blocked(t('Eksik model dosyalarını indirmeden önce model-files ile doğrulayın.',
  'Check missing weights with model-files before any download.'),{
   component:row.id+' '+row.encoder,files:missing.map(f=>f.name),bytes:missing.reduce((n,f)=>n+f.size,0),
   source:'https://huggingface.co/Comfy-Org/Wan_2.1_ComfyUI_repackaged/tree/'+registry.commit
  });
}

async function localAI(id,t){
 if(id==='voice'){
  const list=await voices({systemOnly:true});
  if(list.length)return ready(list[0].engine);
  return blocked(t('Türkçe sistem sesi doğrulanamadı. Yüklü sesleri kontrol edin veya izinli WAV kullanın.',
   'No verified Turkish system voice. Check installed voices or use authorized WAV.'));
 }
 if(id==='piper'){
  const s=await voiceCastStatus();
  if(s.available)return ready(t('Farklı Türkçe ses modeli sayısı ','Distinct Turkish voice models ')+s.distinctModels);
  if(!s.skipped)return blocked(t('MOTION_PIPER_BIN ve MOTION_PIPER_DIR ayarlarını ve erişimi kontrol edin.',
   'Check MOTION_PIPER_BIN, MOTION_PIPER_DIR and permissions.'));
  if(s.skipped.length)return blocked(t('Türkçe .onnx ve .onnx.json çiftlerini kontrol edin.',
   'Check the Turkish .onnx and .onnx.json pairs.'));
  return blocked(t('Tanımlı dizinde Türkçe ses modeli bulunamadı.','No Turkish voice found in the configured directory.'),
   {component:'Piper tr_TR (.onnx + .onnx.json)',source:'https://huggingface.co/rhasspy/piper-voices/tree/main/tr/tr_TR'});
 }
 const lip=id==='lipsync';
 if(process.platform==='darwin')return blocked(t('Bu işlem CUDA gerektiriyor. macOS desteklenmiyor.',
  'This adapter requires CUDA, unavailable on macOS.'));
 const {blocking}=lip?lipSyncStatus():await vaceStatus({probe:false});
 const config=blocking.filter(b=>b.startsWith('MOTION_')||b==='FFmpeg / FFprobe'||b==='wrong-pipeline');
 if(config.length)return blocked(t('Ayarları kontrol edin. ','Check configuration. ')+config.join(', '));
 if(!check(process.env[lip?'MOTION_LATENTSYNC_PYTHON':'MOTION_VACE_PYTHON'],true))
  return blocked(t('Python yolunu kontrol edin.','Check the Python path.'));
 if(!blocking.length)return ready(t('Yerel dosyalar bulundu. CUDA ve üretim sınanmadı.',
  'Local files detected. CUDA and inference have not been tested.'));
 return blocked(t('Yerel dosyaları kontrol edin. ','Check local files. ')+blocking.join(', '),
  lip?{component:'LatentSync 1.6',source:'https://github.com/bytedance/LatentSync'}:
   {component:'Wan2.1-VACE-1.3B Diffusers',source:'https://huggingface.co/Wan-AI/Wan2.1-VACE-1.3B-diffusers'});
}

export async function inspectTools(ids,language='tr',model){
 const t=(tr,en)=>language==='tr'?tr:en;
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!Object.hasOwn(names,id)))
  throw Error(t('Bilinmeyen araç.','Unknown tool.'));
 if(ids.includes('wan')&&model!==undefined&&(typeof model!=='string'||!Object.hasOwn(profiles,model)))
  throw Error(t('Bilinmeyen Wan modeli.','Unknown Wan model.'));
 let runtime,video;
 async function inspect(id){
  if(id==='captions')return ready();
  if(id==='espeak')return listReadyVoices().available?ready(t('Dört sentetik kılavuz ses','Four synthetic guide voices')):
   blocked(t('Çevrimdışı ses bileşeni eksik veya değişmiş.','Voice engine missing or changed.'),
    {component:'espeak-ng@'+manifest.dependencies['espeak-ng'],source:npmSource('espeak-ng'),terms:'https://www.gnu.org/licenses/gpl-3.0.html'});
  if(files[id]){
   const [pkg,...list]=files[id];
   if(list.every(file=>check(join(installed,pkg,file)))&&(id!=='esbuild'||esbuildBinary()))return ready();
   return blocked(t('Kilitli paket eksik veya tamamlanmamış.','Pinned dependency missing or incomplete.'),
    {component:pkg+'@'+manifest.dependencies[pkg],source:npmSource(pkg)});
  }
  if(binaries[id]){
   const [key,source]=binaries[id];
   runtime??=tools();
   if(check(runtime[id],true))return ready();
   if(process.env[key]||(id==='chrome'&&process.env.HYPERFRAMES_BROWSER_PATH))
    return blocked(t('Çalıştırılabilir dosyanın ayarını kontrol edin. ','Check the executable setting. ')+
     (process.env[key]?key:'HYPERFRAMES_BROWSER_PATH'));
   return blocked(t('Yerel dosya bulunamadı. Kuruluysa şu yolu ayarlayın. ','Not found. If installed, set ')+key,
    {component:id==='blender'?'Blender 4.5 LTS':names[id],source});
  }
  if(id==='remotion')return remotionStatus(t);
  if(id==='comfyui'||id==='wan'){
   const exports=join(root,'exports');
   video??=localModels({exports:existsSync(exports)?exports:root});
   let info;
   try{info=await video}catch{return blocked(t('MOTION_COMFY_PORT ve disk erişimini kontrol edin.',
    'Check MOTION_COMFY_PORT and disk access.'))}
   if(id==='wan')return wanStatus(info,t,model);
   return info.online?ready():blocked(t('Yerel ComfyUI yanıt vermedi. Kurulu hizmeti ve MOTION_COMFY_PORT ayarını kontrol edin.',
    'Local ComfyUI did not respond. Check the service and MOTION_COMFY_PORT.'));
  }
  return localAI(id,t);
 }
 return Promise.all(ids.map(async id=>{
  const item={id,name:names[id]};
  try{return {...item,...await inspect(id)}}
  catch{return {...item,...blocked(t('Dosya ve erişim izinlerini kontrol edin.','Check files and access permissions.'))}}
 }));
}
