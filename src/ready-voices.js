// Built-in presets for offline guide tracks. No model lookup, voice cloning,
// system fallback, browser speech service or network access.
import {execFile} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {lstatSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {z} from 'zod';
import {assertClaims} from './claim-guard.js';

const home=resolve(import.meta.dirname,'..');
const worker=join(home,'scripts','espeak-voice.mjs');
const dist=join(home,'node_modules','espeak-ng','dist');
const engine='eSpeak NG · WebAssembly 1.0.2';
const rate=22050,limit=44+rate*2*120;
const review='Synthetic guide voice. Check pronunciation and timing before use. No cloned or recorded speaker.';
const ids=['tr-female','tr-male','en-female','en-male'];
const voice=z.enum(ids);
const idSchema=z.string().regex(/^voice-[a-f0-9]{32}$/);
const sha256=data=>createHash('sha256').update(data).digest('hex');
const specs={
 tr:'Sabah oldu. Perdeler açılıyor.',
 en:'It’s morning. The curtains open.'
};
export const readyVoiceSchema=z.strictObject({
 voice,
 text:z.string().min(1).max(500)
  .regex(/^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 ’'.,!?:;…“”"()—–%+-]+$/u,'Use one line of plain Turkish or English text.')
  .regex(/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9]/u,'Enter words to speak.')
});

function fileData(path,limit){
 const stat=lstatSync(path);
 if(!stat.isFile()||!stat.size||stat.size>limit)throw Error('Missing or invalid local voice file.');
 return readFileSync(path);
}

// Inspect files only. Never load executable code as part of tool discovery.
function available(){
 try{
  return lstatSync(worker).isFile()&&lstatSync(dist).isDirectory()
   &&sha256(fileData(join(dist,'espeak-ng.js'),178386))==='406c6655a6cacf34d84fc69dc4478c81b71518809080ce2d05df1b706d76429d'
   &&sha256(fileData(join(dist,'espeak-ng.wasm'),18485010))==='10d24bb7e4124e983aa9cd8cd96c52c8ea4b607d81956ec70846684e2827d532';
 }catch{return false}
}

export function listReadyVoices(){
 const voices=ids.map(voice=>{
  const [language,gender]=voice.split('-');
  return {voice,language,gender,sample:'examples/voices/'+voice+'.wav',transcript:specs[language]};
 });
 return {available:available(),engine,voices,review};
}

// The stand-alone eSpeak process reads a single line via stdin. Do not pass
// text as a shell argument, retain it on disk or leak it in process errors.
function speak({voice,text}){
 return new Promise((ok,fail)=>{
  const child=execFile(process.execPath,[worker,voice],{
   cwd:home,env:process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{},
   encoding:'buffer',maxBuffer:limit,timeout:30000,windowsHide:true
  },(err,wav,stderr)=>{
   if(err||stderr.length)fail(Error('Local speech failed. Check the installation and try a shorter line.'));
   else ok(wav);
  });
  child.stdin?.on('error',()=>child.kill());
  child.stdin?.end(text,'utf8');
 });
}

// eSpeak's memory filesystem emits a canonical 44-byte PCM16 mono header.
function inspect(wav){
 const bytes=wav.length-44;
 if(bytes<2||wav.length>limit||bytes%2||wav.toString('ascii',0,4)!=='RIFF'||
    wav.readUInt32LE(4)!==bytes+36||wav.toString('ascii',8,16)!=='WAVEfmt '||
    wav.readUInt32LE(16)!==16||wav.readUInt16LE(20)!==1||wav.readUInt16LE(22)!==1||
    wav.readUInt32LE(24)!==rate||wav.readUInt32LE(28)!==2*rate||
    wav.readUInt16LE(32)!==2||wav.readUInt16LE(34)!==16||
    wav.toString('ascii',36,40)!=='data'||wav.readUInt32LE(40)!==bytes||
    !wav.subarray(44).some(Boolean))throw Error('Invalid or silent voice track.');
 return {sha256:sha256(wav),seconds:bytes/(2*rate),rate};
}

export async function renderReadyVoice(ws,input){
 if(!lstatSync(ws.exports).isDirectory()||!lstatSync(ws.state).isDirectory())throw Error('Invalid output folder.');
 const p=readyVoiceSchema.parse(input);
 assertClaims(p,p.voice.slice(0,2));
 if(!available())throw Error('Local voice engine missing or changed. Check the pinned npm installation.');
 const data=await speak(p);
 const id='voice-'+randomUUID().replaceAll('-','');
 const report={id,voice:p.voice,...inspect(data)};
 const dest=resolve(ws.exports,id);
 const dir=mkdtempSync(join(ws.state,'voice-'));
 try{
  writeFileSync(join(dir,'voice.wav'),data,{mode:0o600,flag:'wx'});
  writeFileSync(join(dir,'report.json'),JSON.stringify(report)+'\n',{mode:0o600,flag:'wx'});
  renameSync(dir,dest);
 }catch(error){rmSync(dir,{recursive:true,force:true});throw error}
 return {...report,wav:join(dest,'voice.wav'),review};
}

export async function openReadyVoice(ws,id){
 const dir=resolve(ws.exports,idSchema.parse(id));
 if(!lstatSync(ws.exports).isDirectory()||!lstatSync(dir).isDirectory())throw Error('Invalid voice export.');
 const report=JSON.parse(fileData(join(dir,'report.json'),1024).toString('utf8'));
 const wav=join(dir,'voice.wav');
 const check=inspect(fileData(wav,limit));
 if(report.id!==id||check.sha256!==report.sha256||check.seconds!==report.seconds||check.rate!==report.rate)
  throw Error('The exported voice track changed. Review the audio again.');
 return {id,voice:voice.parse(report.voice),...check,wav,review};
}
