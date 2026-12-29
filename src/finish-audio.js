// Store only PCM audio. Metadata, filenames and external streams never enter a mix.
import {createHash} from 'node:crypto';
import {lstatSync,mkdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

export const maxFinishBytes=12*1024*1024;
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');

export function parseFinishAudio(buffer){
 const check=ok=>{if(!ok)throw Error('Use a mono 16-bit PCM WAV at 44100 or 48000 Hz, up to 121 seconds and 12 MiB.')};
 check(Buffer.isBuffer(buffer)&&buffer.length>=46&&buffer.length<=maxFinishBytes);
 const tag=i=>buffer.toString('latin1',i,i+4);
 const u32=i=>buffer.readUInt32LE(i);
 const u16=i=>buffer.readUInt16LE(i);
 check(tag(0)==='RIFF'&&u32(4)===buffer.length-8&&tag(8)==='WAVE');
 let rate,start,samples;
 for(let pos=12;pos<buffer.length;){
  check(pos+8<=buffer.length);
  const chunk=tag(pos),size=u32(pos+4),payload=pos+8;
  pos=payload+size+(size%2);
  check(pos<=buffer.length);
  if(chunk==='fmt '){
   check(!rate&&(size===16||size===18&&u16(payload+16)===0)&&u16(payload)===1&&u16(payload+2)===1);
   rate=u32(payload+4);
   check([44100,48000].includes(rate)&&u32(payload+8)===rate*2&&u16(payload+12)===2&&u16(payload+14)===16);
  }else if(chunk==='data'){
   check(rate&&!start&&size>0&&size%2===0&&size<=rate*2*121);
   start=payload;samples=size/2;
  }else check(['LIST','JUNK','bext','fact','iXML','PAD '].includes(chunk));
 }
 check(start);
 return {rate,samples,duration:samples/rate,start};
}

function normalize(buffer){
 const {rate,samples,start}=parseFinishAudio(buffer);
 // Normalize the header, dropping recording device, author and BWF metadata.
 const wav=Buffer.alloc(44+samples*2);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);
 wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
 wav.write('data',36);wav.writeUInt32LE(samples*2,40);
 buffer.copy(wav,44,start,start+samples*2);
 return wav;
}

export function saveFinishAudio(ws,buffer,{synthetic=false}={}){
 const wav=normalize(buffer),audioHash=digest(wav);
 const folder=join(ws.state,'finish-audio'),file=join(folder,audioHash+'.wav');
 if(!lstatSync(ws.state).isDirectory())throw Error('Invalid local workspace.');
 mkdirSync(folder,{recursive:true,mode:0o700});
 if(!lstatSync(folder).isDirectory())throw Error('Invalid recording folder.');
 // Local synthetic takes keep their provenance even if a later client
 // omits the flag or uploads the same PCM again as a recording.
 if(synthetic){
  const marker=join(folder,audioHash+'.synthetic');
  try{writeFileSync(marker,'piper\n',{mode:0o600,flag:'wx'})}
  catch(error){if(error.code!=='EEXIST'||!lstatSync(marker).isFile())throw error}
 }
 try{writeFileSync(file,wav,{mode:0o600,flag:'wx'})}
 catch(error){
  if(error.code!=='EEXIST')throw error;
  const info=lstatSync(file);
  if(!info.isFile()||info.size!==wav.length||digest(readFileSync(file))!==audioHash)
   throw Error('Recording changed. Check the local copy.');
 }
 return {audioHash};
}

// Keep browser uploads in memory. Only material selected for a mix enters
// that job's private folder. CLI recordings are never addressable over HTTP.
export function studioAudio(ws,server){
 const cache=new Map(),previews=new Set();
 let expiry;
 function clear(){
  clearTimeout(expiry);
  cache.clear();previews.clear();
 }
 server.once('close',clear);
 return {
  preview(buffer){
   // Keep only digests. A rejected preview must never become a reusable take.
   const hash=digest(normalize(buffer));
   previews.add(hash);
   if(previews.size>24)previews.delete(previews.values().next().value);
  },
  upload(buffer){
   const wav=normalize(buffer),audioHash=digest(wav);
   cache.delete(audioHash);
   cache.set(audioHash,{wav,synthetic:previews.has(audioHash)});
   if(cache.size>12)cache.delete(cache.keys().next().value);
   clearTimeout(expiry);
   expiry=setTimeout(clear,30*60*1000);
   expiry.unref();
   return {audioHash};
  },
  async mix(data,action){
   const state=mkdtempSync(join(tmpdir(),'mf-finish-'));
   try{
    const tracks=Array.isArray(data?.tracks)?data.tracks:[];
    const selected=new Set(tracks.map(t=>t?.audioHash).filter(Boolean));
    for(const hash of selected){
     const take=cache.get(hash);
     if(!take)throw Error('Recording unavailable. Select the recording again.');
     saveFinishAudio({state},take.wav,{synthetic:take.synthetic});
    }
    return await action({...ws,state});
   }finally{rmSync(state,{recursive:true,force:true,maxRetries:3})}
  }
 };
}
