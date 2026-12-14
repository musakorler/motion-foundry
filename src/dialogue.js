// Local Turkish guide speech and approximate visemes, on the cinema frame clock.
import {createHash,randomUUID} from 'node:crypto';
import {lstatSync,mkdtempSync,readFileSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {delimiter,dirname,isAbsolute,join,resolve} from 'node:path';
import {z} from 'zod';
import {slug,read,saveJson} from './projects.js';
import {run,tools} from './runtime.js';
import {acquire} from './render.js';
import {assertClaims} from './claim-guard.js';
import {checksum} from './quality.js';

const rate=48000,MiB=1024**2;
// [words per minute, guide pitch in semitones]. No voice cloning or cloud model.
const presets={neutral:[162,0],warm:[148,.6],urgent:[205,1.3],sad:[124,-1.6],angry:[188,-.8],calm:[137,-.5]};
const fps=z.union([24,25,30,60].map(n=>z.literal(n))),frame=z.int().min(0).max(7200);
const unit=z.number().min(0).max(1);
const timeline={id:slug,fps,frames:frame.min(1)};
const line={
 actor:slug,startFrame:frame,endFrame:frame,
 text:z.string().trim().min(1).max(300).regex(/^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû ’'.,!?:;…"“”()—–-]+$/,'Use plain Turkish speech. Spell out numbers.').regex(/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]/),
 gain:unit.min(.01).optional(),pan:z.number().min(-1).max(1).optional()
};
const spoken=z.strictObject({...line,voice:z.string().min(1).max(80).regex(/^[\p{L}0-9 ():_-]+$/u),
 emotion:z.enum(Object.keys(presets)).optional(),wpm:z.int().min(100).max(230).optional(),pitch:z.number().min(-3).max(3).optional()});
// Public input is path-free. Only a CLI manifest may name WAV files beside itself.
export const dialogueSchema=z.strictObject({...timeline,lines:z.array(spoken).min(1).max(64)});
const filename=z.string().max(120).regex(/^[\p{L}0-9_][\p{L}0-9 _.-]*\.wav$/iu)
 .refine(n=>!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])\s*\./i.test(n));
const recorded=z.strictObject({...line,wav:filename});
const fileSchema=z.strictObject({...timeline,lines:z.array(z.union([spoken,recorded])).min(1).max(64),
 room:filename.optional(),roomGain:unit.optional()});

function validate(p){
 if(p.frames>120*p.fps)throw Error('Dialogue cannot exceed 120 seconds.');
 if(p.roomGain!==undefined&&!p.room)throw Error('roomGain requires a room WAV.');
 const actors=new Map();
 let chars=0,total=0;
 for(const [i,l] of p.lines.entries()){
  if(l.endFrame>p.frames||l.endFrame-l.startFrame<2)throw Error('Check the frame range for line '+(i+1)+'.');
  const previous=actors.get(l.actor)??[];
  if(previous.some(o=>o.startFrame<l.endFrame&&l.startFrame<o.endFrame))throw Error('Overlapping lines for '+l.actor+'.');
  if(l.voice&&previous.some(o=>o.voice&&o.voice!==l.voice))throw Error('Keep one voice per actor.');
  previous.push(l);actors.set(l.actor,previous);
  chars+=l.text.length;total+=l.endFrame-l.startFrame;
 }
 if(chars>4000||total>240*p.fps||actors.size>12)throw Error('Limit dialogue to 4000 characters, 240 combined seconds and 12 actors.');
}

const say='/usr/bin/say';
function espeak(){
 const file=process.platform==='win32'?'espeak-ng.exe':'espeak-ng';
 return (process.env.PATH||'').split(delimiter).filter(isAbsolute).map(d=>join(d,file))
  .find(p=>lstatSync(p,{throwIfNoEntry:false}));
}
const child={windowsHide:true,timeout:10000,maxBuffer:MiB};
export async function voices({systemOnly=false}={}){
 const found=[];
 // Before approval do not execute a user-provided PATH entry or pass any inherited secrets.
 const opts=systemOnly?{...child,env:{PATH:'/usr/bin:/bin',LANG:'en_US.UTF-8'}}:child;
 if(process.platform==='darwin'){
  try{
   const {stdout}=await run(say,['-v','?'],opts);
   for(const row of stdout.split(/\r?\n/)){
    const m=row.match(/^([\p{L}0-9 ()_-]{1,80}?)\s+(tr[_-]TR)\s+/iu);
    if(m)found.push({voice:m[1].trim(),engine:'say',language:m[2]});
   }
  }catch{/* No usable system speech service. */}
 }
 const exe=espeak();
 if(exe&&(!systemOnly||exe==='/usr/bin/espeak-ng'))try{
  const {stdout}=await run(exe,['--voices=tr'],opts);
  if(/^\s*\d+\s+tr\s+/m.test(stdout))found.push({voice:'espeak-ng:tr',engine:'espeak-ng',language:'tr'});
 }catch{/* Not available on this machine. */}
 return found;
}

function bounded(file,limit){
 const st=lstatSync(file,{throwIfNoEntry:false});
 if(!st?.isFile()||st.size<1||st.size>limit)throw Error('Missing, linked, empty or oversized local file.');
 return st.size;
}
async function synthesize(dir,l,engine,wpm){
 const input=join(dir,'speech.txt'),file=join(dir,engine==='say'?'take.aiff':'take.wav');
 writeFileSync(input,l.text,{mode:0o600});
 try{
  if(engine==='say')await run(say,['-v',l.voice,'-r',String(wpm),'-o',file,'-f',input],{...child,timeout:30000});
  else await run(espeak(),['-v','tr','-s',String(wpm),'-b','1','-w',file,'-f',input],{...child,timeout:30000});
  bounded(file,64*MiB);
  return file;
 }catch{throw Error('Local synthesis failed. Check the installed Turkish voice or use a recorded WAV.')}
 finally{rmSync(input,{force:true})}
}

async function pcm(ffmpeg,file,channels,seconds,pitch=0){
 // Pitch-shift guide speech, then compensate the rate change before measuring
 // the final duration and extracting cues. Never retime a recorded take.
 const shifted=Math.round(rate*2**(pitch/12));
 const filter=pitch?['-af','aresample='+rate+',asetrate='+shifted+',aresample='+rate+',atempo='+rate/shifted]:[];
 const fmt=file.endsWith('.aiff')?'aiff':'wav';
 // Force a single local demuxer. Never probe user files as playlists or URLs.
 try{
  const {stdout,stderr}=await run(ffmpeg,['-nostdin','-v','error','-xerror','-threads','1','-protocol_whitelist','file',
   '-f',fmt,'-i',file,'-map','0:a:0','-t',String(seconds+.1),...filter,'-ar',String(rate),'-ac',String(channels),'-f','s16le','pipe:1'],
   {...child,encoding:'buffer',maxBuffer:24*MiB,timeout:30000});
  if(stderr.length||!stdout.length||stdout.length%(2*channels))throw Error();
  return new Int16Array(stdout.buffer,stdout.byteOffset,stdout.length/2);
 }catch{throw Error('Could not decode local audio. Use a valid WAV file and check FFmpeg.')}
}

const shapes={PP:'pbm',FF:'fv',DD:'td',kk:'kg',CH:'çcşj',SS:'sz',nn:'ln',RR:'r',
 aa:'aâh',E:'e',I:'iıîy',O:'oö',U:'uüû'};
const mouth=new Map(Object.entries(shapes).flatMap(([id,s])=>[...s].map(c=>[c,id])));
function phones(text){
 const items=[];
 for(const c of text.toLocaleLowerCase('tr')){
  if(c==='ğ'&&items.length){items.at(-1).duration+=.65;continue}
  const viseme=mouth.get(c);
  if(viseme)items.push({viseme,duration:'aâeıiîoöuüû'.includes(c)?1.55:'pbm'.includes(c)?1.15:.85});
 }
 if(!items.length)throw Error('Provide a pronounceable Turkish transcript.');
 return items;
}

// Approximate a phoneme sequence from spelling. Advance it only during audible
// frames of the dry take, so another actor or ambient sound cannot move this rig.
function keysFor(l,samples,step){
 const seq=phones(l.text),duration=seq.reduce((sum,p)=>sum+p.duration,0),rms=[];
 for(let start=0;start<samples.length;start+=step){
  let energy=0;
  for(let j=start;j<Math.min(samples.length,start+step);j++)energy+=samples[j]**2;
  rms.push(Math.sqrt(energy/step));
 }
 const peak=Math.max(...rms),threshold=Math.max(8,.02*peak);
 const active=rms.filter(v=>v>threshold).length;
 if(active<2)throw Error('Dry speech is silent or too short.');
 let index=0,edge=seq[0].duration,k=0;
 return rms.map((v,i)=>{
  if(v<=threshold)return null;
  const pos=(k+++.5)*duration/active;
  while(index+1<seq.length&&pos>edge)edge+=seq[++index].duration;
  const viseme=seq[index].viseme;
  const weight=Math.round(1000*(viseme==='PP'?.95:.22+.78*Math.sqrt(v/peak)))/1000;
  return {frame:l.startFrame+i,viseme,weight};
 });
}
function actorTrack(id,track){
 const keys=[];
 for(let frame=0;frame<track.length;frame++){
  if(track[frame])keys.push(track[frame]);
  else if(!frame||frame===track.length-1||track[frame-1]||track[frame+1])keys.push({frame,viseme:'sil',weight:0});
 }
 return {id,keys};
}

function addLine(mix,mono,l,start){
 let peak=0;
 for(const s of mono)peak=Math.max(peak,Math.abs(s));
 const gain=.82*(l.gain??1)/peak,angle=(1+(l.pan??0))*Math.PI/4;
 const left=Math.cos(angle)*gain,right=Math.sin(angle)*gain;
 for(let i=0;i<mono.length;i++){
  const s=mono[i]*Math.min(1,i/120,(mono.length-1-i)/120),j=(start+i)*2;
  mix[j]+=left*s;mix[j+1]+=right*s;
 }
}
function header(bytes,channels=2){
 const h=Buffer.alloc(44);
 h.write('RIFF');h.write('WAVEfmt ',8);h.write('data',36);
 h.writeUInt32LE(36+bytes,4);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(channels,22);
 h.writeUInt32LE(rate,24);h.writeUInt32LE(rate*2*channels,28);h.writeUInt16LE(2*channels,32);h.writeUInt16LE(16,34);h.writeUInt32LE(bytes,40);
 return h;
}
function saveMix(file,mix){
 let peak=0;
 for(const s of mix)peak=Math.max(peak,Math.abs(s));
 if(peak<.001)throw Error('Silent final mix. Check levels and polarity.');
 const scale=32767*Math.min(1,.84/peak),out=Buffer.alloc(44+mix.length*2);
 header(out.length-44).copy(out);
 for(let i=0;i<mix.length;i++)out.writeInt16LE(Math.round(mix[i]*scale),44+2*i);
 writeFileSync(file,out,{flag:'wx',mode:0o600});
 return 20*Math.log10(peak*scale/32767);
}

async function render(ws,p,base,cast){
 validate(p);
 assertClaims({lines:p.lines});
 const {ffmpeg}=tools();
 if(!ffmpeg)throw Error('Install FFmpeg before rendering dialogue.');
 const installed=!cast&&p.lines.some(l=>l.voice)?await voices():[];
 for(const l of p.lines)if(!cast&&l.voice&&!installed.some(v=>v.voice===l.voice))
  throw Error('Turkish voice unavailable for '+l.actor+'. List local voices or supply a recorded WAV through the CLI.');
 let bytes=0;
 for(const name of [p.room,...p.lines.map(l=>l.wav)].filter(Boolean))bytes+=bounded(join(base,name),64*MiB);
 if(bytes>256*MiB)throw Error('Limit source audio to 256 MiB.');
 if(!lstatSync(ws.exports).isDirectory())throw Error('Invalid exports folder.');
 const disk=statfsSync(ws.exports);
 if(disk.bavail*disk.bsize<150*MiB)throw Error('Free at least 150 MiB for dialogue.');
 const release=acquire(ws);
 let dir;
 try{
  dir=mkdtempSync(join(ws.exports,'.dialogue-'));
  const {fps,frames}=p,step=rate/fps,n=frames*step,mix=new Float32Array(n*2),tracks=new Map(),takes=[];
  if(p.room){
   const bed=await pcm(ffmpeg,join(base,p.room),2,n/rate);
   if(bed.length>mix.length)throw Error('Trim the room WAV to the film duration.');
   for(let i=0;i<bed.length;i++)mix[i]=bed[i]*(p.roomGain??.15)/32768;
  }
  for(const [index,l] of p.lines.entries()){
   const {actor,startFrame,endFrame}=l,start=startFrame*step,slot=(endFrame-startFrame)*step;
   const engine=cast&&l.voice?'piper':installed.find(v=>v.voice===l.voice)?.engine??'recorded';
   const [speed,tone]=presets[l.emotion??'neutral'];
   const wpm=l.voice&&!cast?(l.wpm??speed):undefined,pitch=l.voice&&!cast?(l.pitch??tone):undefined;
   const source=l.wav?join(base,l.wav):cast?await cast.synthesize(dir,l):await synthesize(dir,l,engine,wpm);
   const mono=await pcm(ffmpeg,source,1,120,pitch);
   if(l.voice)rmSync(source);
   if(mono.length>slot)throw Error('Line '+(index+1)+' exceeds its slot. Allow '+Math.ceil(mono.length/step)+' frames or shorten the take.');
   const guide=keysFor(l,mono,step);
   const keys=cast?cast.capture(dir,l,mono,guide,step):guide;
   const track=tracks.get(actor)??new Array(frames);
   for(const key of keys)if(key)track[key.frame]=key;
   tracks.set(actor,track);
   addLine(mix,mono,l,start);
   takes.push({actor,startFrame,endFrame,startSample:start,endSample:start+mono.length,engine,voice:l.voice,
    emotion:l.emotion,wpm,pitch,activeFrames:keys.filter(Boolean).length,
    ...(cast?{visible:l.visible!==false,timing:l.phonemes?'supplied':'estimated',
     textSha256:createHash('sha256').update(l.text,'utf8').digest('hex')}:{})});
  }
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-dialogue-'+p.id+'-'+randomUUID().slice(0,8);
  const dest=join(ws.exports,id),wav=join(dir,'dialogue.wav'),cues=join(dir,'cues.json');
  const peakDb=saveMix(wav,mix);
  saveJson(cues,{fps,frames,actors:Array.from(tracks,([actor,track])=>actorTrack(actor,track))});
  const review=cast?.review??'Guide audio and approximate Turkish mouth cues. Check pronunciation, timing and the actual rig by ear and eye.';
  const extras=cast?{cast:await cast.finish(dir)}:{};
  saveJson(join(dir,'report.json'),{id,engine:'dialogue',fps,frames,rate,channels:2,samples:n,peakDb,room:!!p.room,
   takes,review,...extras,wavHash:await checksum(wav),cuesHash:await checksum(cues)});
  renameSync(dir,dest);dir=undefined;
  return {id,dir:dest,wav:join(dest,'dialogue.wav'),cues:join(dest,'cues.json'),report:join(dest,'report.json'),fps,frames,review,...extras};
 }finally{try{if(dir)rmSync(dir,{recursive:true,force:true})}finally{release()}}
}

export async function renderDialogue(ws,input){
 return render(ws,dialogueSchema.parse(input));
}
export async function renderDialogueFile(ws,jsonPath){
 const path=resolve(jsonPath);
 bounded(path,128*1024);
 return render(ws,fileSchema.parse(read(path)),dirname(path));
}

// Internal building blocks for the strict cast path. All providers use the same
// bounded decoder, timeline checks, mix, render lock and atomic export.
export {recorded as recordedLineSchema,filename as wavNameSchema,bounded as checkDialogueFile,
 header as waveHeader,render as renderDialogueTracks,mouth as turkishVisemes};

const trackSchema=z.strictObject({fps,frames:frame.min(1),actors:z.array(z.strictObject({id:slug,
 keys:z.array(z.strictObject({frame,viseme:z.enum(['sil',...Object.keys(shapes)]),weight:unit})).min(1).max(7200)
})).min(1).max(12)});
export async function openDialogue(ws,id){
 if(typeof id!=='string'||!/^\d{8}T\d{9}Z-dialogue-[a-z][a-z0-9-]{0,39}-[0-9a-f]{8}$/.test(id))throw Error('Use a dialogue export ID.');
 try{
  const dir=join(ws.exports,id),wav=join(dir,'dialogue.wav'),file=join(dir,'cues.json'),meta=join(dir,'report.json');
  if(!lstatSync(ws.exports).isDirectory()||!lstatSync(dir).isDirectory())throw Error();
  bounded(meta,128*1024);bounded(file,2*MiB);bounded(wav,24*MiB);
  const report=read(meta),cues=trackSchema.parse(read(file));
  const {fps,frames,actors}=cues,n=frames*rate/fps;
  if(report.id!==id||report.engine!=='dialogue'||report.frames!==frames||report.fps!==fps||frames>120*fps||
   report.samples!==n||report.rate!==rate||report.channels!==2||await checksum(wav)!==report.wavHash||
   await checksum(file)!==report.cuesHash)throw Error();
  if(new Set(actors.map(a=>a.id)).size!==actors.length||actors.some(({keys})=>keys.some((k,i)=>
   k.frame>=frames||(i&&k.frame<=keys[i-1].frame))))throw Error();
  const data=readFileSync(wav);
  if(data.length!==44+n*4||!data.subarray(0,44).equals(header(n*4)))throw Error();
  return {wav,cues,report};
 }catch{throw Error('Dialogue files missing, modified or invalid. Rebuild from the local manifest.')}
}
