// One plain-text cue contract for written sidecars, embedded subtitles and edits.
import {z} from 'zod';
import {run} from './runtime.js';
import {maxSourceSeconds,mp4} from './media-limits.js';

export const maxCues=600;
export const ms=z.int().min(0).max(maxSourceSeconds*1000);
export const cueSchema=z.strictObject({startMs:ms,endMs:ms,text:z.string().trim().min(1).max(240)
 .refine(text=>{
  const lines=text.split(/\r?\n/);
  return lines.length<=2&&lines.every(s=>s&&s===s.trim()&&!/[<>{}\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]|\\[Nnh]/u.test(s));
 },'Use one or two plain text lines.')});
export const orderedCues=z.array(cueSchema).max(maxCues)
 .refine(cues=>cues.every((c,i)=>c.endMs>c.startMs&&(!i||c.startMs>=cues[i-1].endMs)),
  'Order captions by time, without overlaps.');

function stamp(time,separator){
 return new Date(time).toISOString().slice(11,23).replace('.',separator);
}
export function captionText(cues,ext){
 const srt=ext==='srt',sep=srt?',':'.';
 const blocks=cues.map(({startMs,endMs,text},n)=>{
  const plain=text.replace(/\r\n/g,'\n');
  return (srt?n+1+'\n':'')+stamp(startMs,sep)+' --> '+stamp(endMs,sep)+'\n'+(srt?plain:plain.replaceAll('&','&amp;'));
 });
 return (srt?'':'WEBVTT\n\n')+blocks.join('\n\n')+'\n\n';
}

// Older FFmpeg mov_text decoders wrap each plain cue in their default font.
// Remove only that exact wrapper. Keep timestamps and content checks strict.
export function plainSubtitles(stdout){
 return stdout.replace(/\r\n/g,'\n').trim()
  .replace(/^<font face="Serif" size="18">([^<>\n]+(?:\n[^<>\n]+)?)<\/font>$/gm,'$1');
}

function millis(s){
 const m=/^(\d{2}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(s);
 if(!m)throw Error('Check the SRT timestamps.');
 const [,hours,minutes,seconds,ms]=m.map(Number);
 return ((hours*60+minutes)*60+seconds)*1000+ms;
}
export function parseSrt(text){
 const blocks=text.replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n+/);
 if(blocks.length>maxCues)throw Error('Use up to '+maxCues+' captions.');
 return orderedCues.parse(blocks.map(block=>{
  const lines=block.trim().split('\n');
  if(/^\d+$/.test(lines[0]))lines.shift();
  const [start,end,extra]=(lines.shift()||'').split(/\s+-->\s+/);
  if(extra!==undefined)throw Error('Check the SRT timestamps.');
  return {startMs:millis(start),endMs:millis(end),text:lines.join('\n')};
 }));
}

// Only call this for a supported subtitle stream in a verified local container.
export async function readSubtitles(ffmpeg,file,demuxArgs=mp4){
 const {stdout}=await run(ffmpeg,['-hide_banner','-nostdin','-v','error','-xerror',
  ...demuxArgs,'-i',file,'-map','0:s:0','-f','srt','pipe:1'],{windowsHide:true,timeout:600000,maxBuffer:1024**2});
 const text=plainSubtitles(stdout);
 return text?parseSrt(text):[];
}
