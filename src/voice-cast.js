// Separate voice identities, isolated dry speakers and optional external phone
// boundaries. A project never selects an executable, model path or remote URL.
import {createHash} from 'node:crypto';
import {closeSync,ftruncateSync,lstatSync,mkdtempSync,openSync,readFileSync,rmSync,writeFileSync,writeSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {z} from 'zod';
import {slug,read} from './projects.js';
import {assertClaims} from './claim-guard.js';
import {checksum} from './quality.js';
import {checkDialogueFile,dialogueSchema,openDialogue,recordedLineSchema,renderDialogueTracks,
 turkishVisemes,wavNameSchema,waveHeader} from './dialogue.js';

const rate=48000,MiB=1024**2;
const phone=z.strictObject({
 phone:z.string().max(3).refine(p=>p==='sil'||turkishVisemes.has(p.toLocaleLowerCase('tr')),'Use a Turkish phone or sil.'),
 startSample:z.int().min(0).max(120*rate),endSample:z.int().positive().max(120*rate)
});
// Apply the existing Turkish grammar without trimming the caller's bytes.
const text=z.string().max(300).refine(s=>!/[\r\n]/.test(s)&&recordedLineSchema.shape.text.safeParse(s).success,'Use a plain Turkish transcript.');
const recorded=recordedLineSchema.extend({text,speaker:slug,visible:z.boolean().optional(),
 phonemes:z.array(phone).min(1).max(600).optional()});
export const voiceCastSchema=dialogueSchema.extend({
 lines:z.array(recorded).min(1).max(64),
 room:wavNameSchema.optional(),roomGain:z.number().min(0).max(1).optional()
});
export async function voiceCastStatus(){
 return {available:false,voices:[],distinctModels:0,mode:'recordings-only',
  review:'Use the CLI with authorized WAV recordings. Confirm the source, rights and performance before mixing.'};
}

// Phone positions are half-open sample ranges relative to this exact dry
// take at 48 kHz. A gap closes the mouth. Subframe ties favor the first phone.
function aligned(line,mono,step,guide){
 const phones=line.phonemes;
 if(!phones)return guide;
 let end=0;
 for(const p of phones){
  if(p.startSample<end||p.endSample<=p.startSample||p.endSample>mono.length)
   throw Error('Check ordered, non-overlapping phone samples against the dry take for '+line.actor+'.');
  end=p.endSample;
 }
 let j=0;
 const keys=guide.map((g,i)=>{
  const start=i*step,end=start+step;
  while(j<phones.length&&phones[j].endSample<=start)j++;
  let best=0,picked;
  for(let k=j;k<phones.length&&phones[k].startSample<end;k++){
   const p=phones[k],overlap=Math.min(end,p.endSample)-Math.max(start,p.startSample);
   if(overlap>best){picked=p;best=overlap}
  }
  if(!picked||picked.phone==='sil')return null;
  const viseme=turkishVisemes.get(picked.phone.toLocaleLowerCase('tr'));
  return {frame:line.startFrame+i,viseme,weight:viseme==='PP'?.95:g?.weight??.65};
 });
 if(!keys.some(Boolean))throw Error('No speech phones in the take for '+line.actor+'.');
 return keys;
}

function bind(roles,l,identity,properties){
 const role=roles.get(l.actor);
 if(role&&role.identity!==identity)throw Error('Keep the same speaker for '+l.actor+'.');
 if([...roles.values()].some(r=>r.actor!==l.actor&&r.identity===identity))
  throw Error('Distinct actors require distinct speakers. No voice substitution.');
 if(!role)roles.set(l.actor,{actor:l.actor,identity,...properties,stem:'dry-'+l.actor+'.wav',visibleLines:0});
}
async function prepare(p){
 assertClaims({lines:p.lines});
 const roles=new Map(),takes=new Map();
 if(new Set(p.lines.map(l=>l.actor)).size>12)throw Error('Use at most 12 actors.');
 for(const l of p.lines){
  bind(roles,l,'recording:'+l.speaker,{speaker:l.speaker,source:'recorded'});
 }
 const samples=p.frames*rate/p.fps;
 return {
  review:'Unverified speakers. Check distinct voices, pronunciation and lips in the picture. Timing is estimated unless supplied. No speaker identification or cloning.',
  capture(dir,l,mono,guide,step){
   const role=roles.get(l.actor),file=join(dir,role.stem);
   const pcm=Buffer.from(mono.buffer,mono.byteOffset,mono.byteLength);
   const hash=createHash('sha256').update(pcm).digest('hex');
   if(takes.has(hash)&&takes.get(hash)!==l.actor)throw Error('Identical dry audio cannot represent different actors.');
   takes.set(hash,l.actor);
   const keys=aligned(l,mono,step,guide);
   // Sparse mono STEMs keep the complete film clock without retaining all
   // speakers in RAM. Off-screen speech is present only in the stereo mix.
   if(!role.created){
    writeFileSync(file,waveHeader(2*samples,1),{flag:'wx',mode:0o600});
    role.created=true;
   }
   const fd=openSync(file,'r+');
   try{
    ftruncateSync(fd,44+2*samples);
    if(l.visible===false)return [];
    role.visibleLines++;
    let n=0;
    while(n<pcm.length){
     const written=writeSync(fd,pcm,n,pcm.length-n,44+l.startFrame*step*2+n);
     if(!written)throw Error('Could not write dry stem.');
     n+=written;
    }
   }finally{closeSync(fd)}
   return keys;
  },
  async finish(dir){
   const cast=[];
   for(const {identity,created,...role} of roles.values()){
    if(!created)throw Error('Missing dry audio for '+role.actor+'.');
    cast.push({...role,stemHash:await checksum(join(dir,role.stem))});
   }
   return cast;
  }
 };
}

export async function renderVoiceCastFile(ws,jsonPath){
 const path=resolve(jsonPath);
 checkDialogueFile(path,512*1024);
 const p=voiceCastSchema.parse(read(path));
 return renderDialogueTracks(ws,p,dirname(path),await prepare(p));
}
export async function openVoiceStem(ws,id,actor){
 slug.parse(actor);
 const {report}=await openDialogue(ws,id);
 const role=report.cast?.find(r=>r.actor===actor);
 if(!role||role.stem!=='dry-'+actor+'.wav'||!role.visibleLines)
  throw Error('No visible speaker stem for '+actor+'.');
 const wav=join(ws.exports,id,role.stem);
 const {frames,fps,samples}=report;
 if(checkDialogueFile(wav,12*MiB)!==44+2*samples||await checksum(wav)!==role.stemHash||
  !readFileSync(wav).subarray(0,44).equals(waveHeader(samples*2,1)))throw Error('Dry speaker stem changed.');
 return {wav,actor,frames,fps,samples,rate,source:role.source,visibleLines:role.visibleLines,sha256:role.stemHash};
}

// Keep the exact shot duration and leading pauses. The full mix (including
// ambience and other actors) must never be used as a speaker reference.
export async function cutVoiceStem(ws,id,actor,firstFrame,endFrame){
 const stem=await openVoiceStem(ws,id,actor),{fps}=stem;
 if(!Number.isInteger(firstFrame)||!Number.isInteger(endFrame)||firstFrame<0||firstFrame>=endFrame||endFrame>stem.frames)
  throw Error('Check the speaker cut frame range. End frame is exclusive.');
 const source=readFileSync(stem.wav);
 if(createHash('sha256').update(source).digest('hex')!==stem.sha256)throw Error('Dry speaker stem changed.');
 const stride=2*rate/fps,pcm=source.subarray(44+firstFrame*stride,44+endFrame*stride);
 if(!pcm.some(Boolean))throw Error('This cut has no visible speech for '+actor+'.');
 const dir=mkdtempSync(join(ws.exports,'voice-stem-')),wav=join(dir,actor+'.wav');
 try{
  writeFileSync(wav,Buffer.concat([waveHeader(pcm.length,1),pcm]),{flag:'wx',mode:0o600});
  return {wav,actor,firstFrame,endFrame,frames:endFrame-firstFrame,fps,samples:pcm.length/2,rate,sha256:await checksum(wav)};
 }catch(err){rmSync(dir,{recursive:true,force:true});throw err}
}
