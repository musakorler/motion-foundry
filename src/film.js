// File-only SDR finishing. The HTTP layer owns the upload, render lock and
// cleanup. It never passes a caller-supplied path or an FFmpeg expression.
import {threadBudget} from './capacity.js';
import {randomUUID} from 'node:crypto';
import {closeSync,openSync,readSync,readFileSync,lstatSync,realpathSync,mkdtempSync,statfsSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {join,dirname,basename,relative,isAbsolute,sep,extname} from 'node:path';
import {z} from 'zod';
import {tools,run} from './runtime.js';
import {saveJson} from './projects.js';
import {assertClaims} from './claim-guard.js';
import {checksum} from './quality.js';
import {exportName} from './deliveries.js';
import {readSubtitles,captionText,orderedCues} from './captions.js';

// The local benchmark and Film use identical x264 settings and thread budgets.
export const filmH264=Object.freeze(['-c:v','libx264','-crf','16','-preset','fast']);
export function filmThreads(adaptive,layout,cuts){
 return adaptive?threadBudget({...layout,cuts}):{encoder:4,filters:2,decoder:1};
}
const formats={
 mp4:{video:'h264',audio:'aac',pix:'yuv420p',v:filmH264,a:['-c:a','aac','-b:a','192k']},
 webm:{video:'vp9',audio:'opus',pix:'yuv420p',v:['-c:v','libvpx-vp9','-crf','24','-b:v','0','-row-mt','1','-deadline','good','-cpu-used','4'],a:['-c:a','libopus','-b:a','160k']},
 mov:{video:'prores',audio:'pcm_s24le',pix:'yuv422p10le',v:['-c:v','prores_ks','-profile:v','2'],a:['-c:a','pcm_s24le']}
};
const looks={
 natural:[],
 documentary:['eq=contrast=1.07:saturation=0.89'],
 warm:['eq=contrast=1.04:saturation=1.08','colorbalance=rh=0.038:rm=0.022:bm=-0.04'],
 cool:['eq=contrast=1.06:saturation=0.86','colorbalance=bs=0.038:bm=0.024:rm=-0.023'],
 noir:['eq=contrast=1.17:saturation=0']
};
const aspectRatios={'16:9':16/9,'9:16':9/16,'1:1':1,'4:5':4/5,'2.39:1':2.39};
const formatSchema=z.enum(['mp4','webm','mov']);
const aspectSchema=z.enum(['source',...Object.keys(aspectRatios)]);
const cutFields={start:z.number().min(0),end:z.number().positive()};
const validCut=c=>c.end-c.start>=.25-1e-8&&c.end-c.start<=600;
const cut=z.strictObject(cutFields).refine(validCut,'Select 0.25–600 seconds per cut.');
export const cutList=z.array(cut).min(1).max(12)
 .refine(list=>list.reduce((sum,c)=>sum+(c.end-c.start),0)<=600+1e-8,'Select at most 600 seconds in total.');
const focus=z.number().min(0).max(1);
const common={
 adaptive:z.boolean().optional(),fps:z.number().min(1).max(60).optional(),
 focusX:focus.optional(),focusY:focus.optional(),
 aspects:z.array(aspectSchema).min(2).max(6).optional(),
 speed:z.union([0.5,1,1.5,2].map(v=>z.literal(v))),
 aspect:aspectSchema,fit:z.enum(['cover','contain']),
 size:z.enum(['source','720','1080','2160']),look:z.enum(Object.keys(looks)),
 fade:z.boolean(),volume:z.number().min(0).max(2),normalize:z.boolean(),
 title:z.string().max(80).regex(/^[^\u0000-\u001f\u007f]*$/).trim(),format:formatSchema
};
export const filmSettings=z.union([
 z.strictObject({...common,...cutFields}).refine(validCut,'Select 0.25–600 seconds of source material.'),
 z.strictObject({...common,cuts:cutList})
]).refine(s=>!s.aspects||(s.aspects[0]===s.aspect&&new Set(s.aspects).size===s.aspects.length),
 'Choose unique delivery ratios with the preview ratio first.');

function check(ok,message){if(!ok)throw Error(message)}
const even=v=>Math.max(2,Math.round(v/2)*2);
const seconds=v=>v.toFixed(6);
function fraction(s){
 const [n,d]=String(s).split(/[/:]/).map(Number);
 return n>0 && d>0 && Number.isFinite(n/d) ? n/d : 0;
}
function container(file){
 const fd=openSync(file,'r'),buf=Buffer.alloc(16);
 try{check(readSync(fd,buf,0,16,0)===16,'Incomplete movie.')}finally{closeSync(fd)}
 const ext=extname(file).toLowerCase();
 if(ext==='.webm'&&buf.readUInt32BE(0)===0x1a45dfa3)return 'matroska';
 if(['.mp4','.mov'].includes(ext)&&/^(ftyp|moov|mdat|wide|free|skip)$/.test(buf.toString('latin1',4,8)))return 'mov';
 throw Error('Choose an MP4, MOV or WebM video with a matching file extension.');
}
function local(root,file){
 const path=realpathSync(file);
 const sub=relative(realpathSync(root),path);
 check(sub&&!isAbsolute(sub)&&!sub.split(sep).includes('..')&&lstatSync(file).isFile(),'Invalid local media file.');
 return path;
}
function demux(file){
 const kind=container(file);
 return ['-protocol_whitelist','file','-f',kind,
  ...(kind==='mov'?['-enable_drefs','0','-use_absolute_path','0']:[])];
}
function input(file){return [...demux(file),'-i',file]}
const maxBuffer=4*1024*1024;
async function probe(file,rt,decode=false){
 let result;
 try{
  const args=['-v','error',...(decode?['-count_frames']:[]),'-show_streams','-show_format','-of','json',...input(file)];
  const {stdout,stderr}=await run(rt.ffprobe,args,{maxBuffer,timeout:decode?1800000:30000});
  if(decode&&stderr.trim())throw Error('Decoder reported errors.');
  result=JSON.parse(stdout);
 }catch{
  throw Error(decode?'The encoded file did not pass decoding checks.':'Unable to read the selected file. Check its codec and container.');
 }
 const v=result.streams.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic);
 const audioStreams=result.streams.filter(s=>s.codec_type==='audio'),a=audioStreams[0];
 check(v?.width>=2&&v?.height>=2&&Math.max(v.width,v.height)<=8192&&v.width*v.height<=36000000,'Choose a video stream up to 8K.');
 check(!['arib-std-b67','smpte2084'].includes(v.color_transfer)&&!['bt2020','smpte432','smpte431'].includes(v.color_primaries),
       'HDR and wide-gamut mastering require a separate colour-managed conversion. Choose an SDR source.');
 const rotation=Number(v.side_data_list?.find(s=>s.rotation!=null)?.rotation??v.tags?.rotate??0);
 check(Number.isInteger(rotation/90),'Rotate the source to a multiple of 90 degrees.');
 const sar=fraction(v.sample_aspect_ratio)||1;
 const rotated=Math.abs(rotation%180)===90;
 const [w,h]=rotated?[v.height,v.width*sar]:[v.width*sar,v.height];
 check(w/h>=1/32&&w/h<=32,'Unsupported source aspect ratio.');
 const reported=fraction(v.avg_frame_rate)||fraction(v.r_frame_rate);
 if(decode)check(reported>0,'Delivery frame rate is missing.');
 const rate=reported||24;
 const fps=rate>60?60:rate<1?1:rate;
 const duration=Number(v.duration)||Number(result.format.duration);
 check(duration>0&&Number.isFinite(duration),'Video duration is missing.');
 const offsetMs=Math.round(((Number(v.start_time)||0)-(Number(result.format.start_time)||0))*1000);
 const subtitles=result.streams.filter(s=>s.codec_type==='subtitle');
 const pixels=rotated?[v.height,v.width]:[v.width,v.height];
 return {v,a,audioCount:audioStreams.length,w,h,pixels,rate,fps,duration,subtitles,offsetMs,bytes:Number(result.format.size)};
}

export function filmLayout(w,h,p,[nativeWidth,nativeHeight]=[w,h]){
 const ratio=aspectRatios[p.aspect]||w/h;
 const side=p.size==='source'?Math.min(w,h):Number(p.size);
 const W=side*Math.max(1,ratio),H=side*Math.max(1,1/ratio);
 const shrink=Math.min(1,3840/Math.max(W,H),2160/Math.min(W,H));
 const width=even(W*shrink),height=even(H*shrink);
 const filters=[];
 const sarScale=w/h;
 const r=width/height;
 let sw=width,sh=height;
 if(p.fit==='cover'){
  // Crop before scaling to avoid enormous intermediate frames for tall media.
  if(sarScale>r)filters.push('crop=max(2\\,trunc(iw*'+r/sarScale+'/2)*2):ih:(iw-ow)*'+(p.focusX??.5)+':0');
  else if(sarScale<r)filters.push('crop=iw:max(2\\,trunc(ih*'+sarScale/r+'/2)*2):0:(ih-oh)*'+(p.focusY??.5));
 }else{
  sw=Math.min(width,even(height*sarScale));sh=Math.min(height,even(width/sarScale));
 }
 filters.push('scale='+sw+':'+sh+':flags=lanczos:out_color_matrix=bt709:out_range=tv','setsar=1');
 filters.push(...looks[p.look]);
 if(sw!==width||sh!==height)filters.push('pad='+width+':'+height+':(ow-iw)/2:(oh-ih)/2:black');
 // Match the crop filter's even rounding on the actual rotated pixel grid.
 // Letterbox padding never counts toward the scaled picture dimensions.
 const crop=n=>Math.max(2,Math.floor(n/2)*2);
 const keptWidth=p.fit==='cover'&&sarScale>r?crop(nativeWidth*r/sarScale):nativeWidth;
 const keptHeight=p.fit==='cover'&&sarScale<r?crop(nativeHeight*sarScale/r):nativeHeight;
 return {width,height,filters,limited:shrink<1,upscaled:sw>keptWidth||sh>keptHeight,
  picture:{keptWidth,keptHeight,scaledWidth:sw,scaledHeight:sh}};
}

// User text reaches Canvas fillText only. Its punctuation is never interpolated
// into a filter graph or passed to a shell, subtitle parser or HTML renderer.
async function titlePlate(file,title,width,height,chrome){
 const {default:puppeteer}=await import('puppeteer-core');
 check(chrome,'Chrome is required for the title overlay.');
 const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run']});
 try{
  const page=await browser.newPage();await page.setOfflineMode(true);
  const bytes=await page.evaluate(({title,width:w,height:h})=>{
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d'),side=Math.min(w,h),x=w*.06,y=h*.905;
   const grad=ctx.createLinearGradient(0,h*.55,0,h);
   grad.addColorStop(0,'rgba(5,8,15,0)');grad.addColorStop(1,'rgba(4,7,13,.78)');
   ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
   let size=side*.061;
   ctx.font='650 '+size+'px system-ui,sans-serif';
   let lines=[title];
   if(ctx.measureText(title).width>w*.88){
    const words=Array.from(title);
    let split=Math.floor(words.length/2);
    let best=Infinity;
    for(let i=1;i<words.length;i++)if(/\s/.test(words[i])){
     const score=Math.abs(i-words.length/2);
     if(score<best){best=score;split=i}
    }
    lines=[words.slice(0,split).join('').trim(),words.slice(split).join('').trim()];
    size*=Math.min(1,w*.88/Math.max(...lines.map(l=>ctx.measureText(l).width)));
    ctx.font='650 '+size+'px system-ui,sans-serif';
   }
   ctx.fillStyle='#ecae58';ctx.fillRect(x,y-size*(1.35+(lines.length-1)*1.15),side*.087,Math.max(2,side*.005));
   ctx.fillStyle='#fffaf0';
   lines.forEach((line,i)=>ctx.fillText(line,x,y-size*(lines.length-i-1)*1.15));
   return canvas.toDataURL('image/png').split(',')[1];
  },{title,width,height});
  writeFileSync(file,Buffer.from(bytes,'base64'),{mode:0o600});
 }finally{await browser.close()}
}
// Round cumulative boundaries once. Audio and video stay on the same clock
// even across repeated, reordered cuts from a fractional-rate source.
function timeline(info,p){
 let frames=0,elapsed=0;
 const cuts=(p.cuts??[p]).map(({start,end})=>{
  check(start<info.duration&&end<=info.duration+.15,'Trim is outside the source timeline.');
  const length=Math.min(end,info.duration)-start;
  if(p.cuts||p.fps!==undefined)check(length*Math.min(info.rate,info.fps/p.speed)>=1-1e-8,
   'Select at least one frame per cut at the source and delivery rates.');
  const firstFrame=frames;
  elapsed+=length/p.speed;
  frames=Math.max(frames+1,Math.round(elapsed*info.fps));
  const samples=Math.round(frames*48000/info.fps)-Math.round(firstFrame*48000/info.fps);
  return {start,length,firstFrame,frames:frames-firstFrame,samples};
 });
 const duration=frames/info.fps;
 return {cuts,frames,duration,fps:info.fps,fade:Math.min(.4,duration/4)};
}
// Rebuild each excerpt in output order. Use the same rounded frame
// boundaries as picture and sound, including repeated and fractional cuts.
export function retimeFilmCues(cues,t,speed){
 const result=[];
 for(const c of t.cuts){
  const from=c.start*1000,to=(c.start+c.length)*1000;
  const base=c.firstFrame*1000/t.fps,limit=Math.round((c.firstFrame+c.frames)*1000/t.fps);
  const at=ms=>Math.min(limit,Math.round(base+(Math.max(ms,from)-from)/speed));
  for(const cue of cues){
   if(cue.endMs<=from||cue.startMs>=to)continue;
   const startMs=at(cue.startMs),endMs=cue.endMs>=to?limit:at(cue.endMs);
   if(endMs>startMs)result.push({startMs,endMs,text:cue.text});
  }
 }
 return orderedCues.parse(result);
}
async function pictureCues(file,rt,info){
 const cues=await readSubtitles(rt.ffmpeg,file,demux(file));
 // FFmpeg emits SRT relative to the container clock. Use picture time
 // instead, particularly for WebM with a negative Opus start timestamp.
 return cues.map(({startMs,endMs,text})=>({startMs:startMs-info.offsetMs,endMs:endMs-info.offsetMs,text}));
}
async function filmCaptions(file,rt,info,t,p){
 const warnings=[];
 if(!info.subtitles.length)return {cues:[],warnings};
 if(info.subtitles.length>1)warnings.push('Only the first subtitle stream can be retained.');
 if(['mov_text','webvtt','subrip'].includes(info.subtitles[0].codec_name)){
  try{
   const source=await pictureCues(file,rt,info);
   const cues=retimeFilmCues(source,t,p.speed);
   if(!cues.length)warnings.push('No captions fall inside the selected cuts.');
   return {cues,warnings};
  }catch{
   warnings.push('Subtitles omitted. Check the plain text, cue count and timing of the original track.');
  }
 }else warnings.push('Subtitles omitted. The first track uses an unsupported subtitle codec.');
 return {cues:[],warnings};
}
function inputs(file,t,threads=1){
 return t.cuts.flatMap(c=>['-ss',seconds(c.start),'-t',seconds(c.length),'-threads',String(threads),...input(file)]);
}
// Separate joins keep a short audio track from padding video (or vice versa).
function joinCuts(t,stream,kind,filters){
 const parts=t.cuts.map((c,i)=>'['+i+':'+stream+']'+filters(c).join(','));
 if(parts.length===1)return parts[0];
 const tags=parts.map((_,i)=>'['+kind+i+']');
 return parts.map((part,i)=>part+tags[i]).join(';')+';'+tags.join('')+
  'concat=n='+parts.length+(kind==='v'?':v=1:a=0':':v=0:a=1');
}
function videoGraph(info,p,layout,t){
 const fps=info.fps.toFixed(8);
 // At most two source frame intervals of rounding at low input rates.
 const pad=Math.max(4,Math.ceil(2*info.fps/Math.max(1,info.rate)/p.speed));
 let graph=joinCuts(t,info.v.index,'v',c=>['setpts=(PTS-STARTPTS)/'+p.speed,'fps='+fps,
  'tpad=stop='+pad+':stop_mode=clone','trim=end_frame='+c.frames]);
 if(t.cuts.length>1)graph+=',settb=1/'+fps+',setpts=N';
 graph+=','+layout.filters.join(',');
 const fades=p.fade?['fade=t=in:d='+seconds(t.fade),'fade=t=out:st='+seconds(t.duration-t.fade)+':d='+seconds(t.fade)]:[];
 if(p.title){
  graph+='[picture];[picture]['+t.cuts.length+':v]overlay=0:0:enable=lt(t\\,'+seconds(Math.min(4,t.duration))+'):format=auto';
 }
 if(fades.length)graph+=','+fades.join(',');
 return graph+',format='+formats[p.format].pix+'[video]';
}
const normalizer='loudnorm=I=-16:TP=-2:LRA=9';
function audioCuts(info,p,t){
 return joinCuts(t,info.a.index,'a',c=>[
  'aresample=48000:async=1:first_pts=0','aformat=channel_layouts=stereo','atrim=duration='+seconds(c.length),
  ...(p.speed!==1?['atempo='+p.speed]:[]),'apad=whole_len='+c.samples,'atrim=end_sample='+c.samples,'asetpts=N/SR/TB'
 ]);
}
async function loudness(rt,file,t,graph='[0:a:0]anull'){
 const {stderr}=await run(rt.ffmpeg,['-hide_banner','-nostdin','-nostats','-xerror',
  ...(t?inputs(file,t):input(file)),'-filter_complex',graph+','+normalizer+':print_format=json[level]',
  '-map','[level]','-f','null','-'],{maxBuffer,timeout:600000});
 const block=stderr.match(/\{\s*"input_i"[^}]+\}/g)?.at(-1);
 if(!block)return null;
 const data=JSON.parse(block);
 const number=n=>Number.isFinite(+n)?+n:null;
 return {integratedLUFS:number(data.input_i),truePeakDbTP:number(data.input_tp),
  range:number(data.input_lra),threshold:number(data.input_thresh),offset:number(data.target_offset)};
}
function audioGraph(graph,p,t,measured){
 const effects=[];
 if(p.normalize){
  // Silence and very short clips may have no finite loudness reading.
  let transform=normalizer;
  if(measured&&Object.values(measured).every(v=>v!==null&&Math.abs(v)<=99)){
   transform+=':measured_I='+measured.integratedLUFS+':measured_TP='+measured.truePeakDbTP+
     ':measured_LRA='+measured.range+':measured_thresh='+measured.threshold+
     ':offset='+measured.offset+':linear=true';
  }
  effects.push(transform,'aresample=48000','aformat=channel_layouts=stereo');
 }
 if(p.volume!==1)effects.push('volume='+p.volume);
 const n=Math.round(t.duration*48000);
 effects.push('apad=whole_len='+n,'atrim=end_sample='+n);
 if(p.fade)effects.push('afade=t=in:d='+seconds(t.fade),'afade=t=out:st='+seconds(t.duration-t.fade)+':d='+seconds(t.fade));
 return graph+','+effects.join(',')+'[sound]';
}
async function verify(file,rt,p,layout,t,audio){
 const out=await probe(file,rt,true),profile=formats[p.format];
 const {v,a}=out;
 const expected=t.captions.cues;
 if(expected.length){
  const actual=await pictureCues(file,rt,out);
  const tolerance=1;
  check(actual.length===expected.length&&actual.every((cue,i)=>cue.text===expected[i].text&&
   Math.abs(cue.startMs-expected[i].startMs)<=tolerance&&Math.abs(cue.endMs-expected[i].endMs)<=tolerance),
   'Subtitle verification failed.');
 }
 const frames=Number(v.nb_read_frames);
 check(v.codec_name===profile.video&&v.pix_fmt===profile.pix&&v.width===layout.width&&v.height===layout.height,'Unexpected dimensions or encoding.');
 check(Math.abs(out.rate-t.fps)<.005,'Unexpected frame rate.');
 check(Math.abs(out.duration-t.duration)<=.12+1/out.rate && Math.abs(frames-t.frames)<=(p.cuts||p.fps!==undefined?0:1),'Unexpected video timing or frame count.');
 check(!!a===audio&&(!audio||(a.codec_name===profile.audio&&a.channels===2&&Number(a.sample_rate)===48000&&Number(a.nb_read_frames)>0)),'Unexpected audio stream.');
 if(audio&&Number.isFinite(+a.duration))check(Math.abs(+a.duration-t.duration)<.15,'Audio duration mismatch.');
 const warnings=[...t.captions.warnings];
 let levels=null;
 if(audio){
  const reading=await loudness(rt,file);
  if(reading){
   levels={integratedLUFS:reading.integratedLUFS,truePeakDbTP:reading.truePeakDbTP};
   if(levels.truePeakDbTP===null)warnings.push('No audible samples detected.');
   else if(levels.truePeakDbTP>-.5)warnings.push('Check true peak and clipping after gain.');
  }else warnings.push('Audio loudness measurement unavailable.');
 }
 if(p.format==='mov')warnings.push('ProRes conversion preserves the source limits. It cannot recover lost detail.');
 return {width:v.width,height:v.height,captions:expected.length,duration:out.duration,frames,codec:v.codec_name,bytes:out.bytes,fps:out.rate,
  audio,levels,audioCodec:a?.codec_name||null,pixelFormat:v.pix_fmt,hash:await checksum(file),warnings};
}
async function encode(ws,file,info,p,rt,onStage,t,track,measured,origin){
 const layout=filmLayout(info.w,info.h,p,info.pixels);
 const space=statfsSync(ws.exports),available=space.bavail*space.bsize;
 const estimate=layout.width*layout.height*t.frames*(p.format==='mov' ? .46 : .028)+t.duration*300000;
 check(available>=estimate+150e6,'Insufficient disk space. Reduce duration or output size.');
 const outputId=new Date().toISOString().replace(/[-:.]/g,'')+'-film-'+randomUUID().slice(0,8);
 const temp=mkdtempSync(join(ws.state,'finish-'));
 const name='movie.'+p.format,dest=join(temp,name),profile=formats[p.format];
 const audio=!!track;
 try{
  const threads=filmThreads(p.adaptive,layout,t.cuts.length);
  const args=['-hide_banner','-v','error','-nostdin','-xerror','-filter_complex_threads',String(threads.filters),...inputs(file,t,threads.decoder)];
  if(p.title){
   onStage('Title');
   const plate=join(temp,'title.png');
   await titlePlate(plate,p.title,layout.width,layout.height,rt.chrome);
   args.push('-protocol_whitelist','file','-f','image2','-pattern_type','none','-i',plate);
  }
  const cues=t.captions.cues;
  if(cues.length){
   for(const ext of ['srt','vtt'])writeFileSync(join(temp,'captions.'+ext),captionText(cues,ext),{flag:'wx',mode:0o600});
   args.push('-protocol_whitelist','file','-f','srt','-i',join(temp,'captions.srt'));
  }
  let graph=videoGraph(info,p,layout,t);
  if(audio)graph+=';'+audioGraph(track,p,t,measured);
  args.push('-filter_complex',graph,'-map','[video]',...profile.v,'-r',info.fps.toFixed(8));
  if(audio)args.push('-map','[sound]',...profile.a,'-ar','48000','-ac','2');
  else args.push('-an');
  if(cues.length)args.push('-map',(t.cuts.length+(p.title?1:0))+':s:0','-c:s',p.format==='webm'?'webvtt':'mov_text','-disposition:s:0','default');
  else args.push('-sn');
  args.push('-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1','-dn','-colorspace','bt709','-color_range','tv','-threads',String(threads.encoder),'-t',seconds(t.duration),'-fs',String(Math.floor(available-100e6)));
  // Keep language identifiers without copying arbitrary file metadata.
  for(const [type,stream] of [['a',audio&&info.a],['s',cues.length&&info.subtitles[0]]]){
   const lang=stream?.tags?.language;
   if(typeof lang==='string'&&/^[a-z]{3}$/.test(lang))args.push('-metadata:s:'+type+':0','language='+lang);
  }
  if(p.format==='mp4')args.push('-movflags','+faststart');
  onStage('Encode · '+p.format.toUpperCase());
  try{await run(rt.ffmpeg,[...args,dest],{timeout:3600000,maxBuffer})}
  catch(e){throw Error('FFmpeg '+p.format+' encode failed. '+(e.stderr||'Check source and encoder availability.').slice(-600))}
  if(p.title)rmSync(join(temp,'title.png'),{force:true});
  onStage('Verify · '+p.format.toUpperCase());
  const qa=await verify(dest,rt,p,layout,t,audio);
  if(p.adaptive)qa.threads=threads;
  qa.picture=layout.picture;
  qa.sourceFps=info.rate;
  if(p.format==='mp4'&&qa.bytes>512*1024**2)
   qa.warnings.push('This MP4 exceeds the 512 MiB limit for further editing in Studio.');
  if(audio&&info.audioCount>1)qa.warnings.push('Only the first audio stream was retained.');
  if(layout.limited)qa.warnings.push('Output dimensions were limited to 3840 on the long edge and 2160 on the short edge.');
  if(Math.abs(info.rate-info.fps)>.005)qa.warnings.push('Frame rate converted. Resampling cannot add recorded motion detail.');
  if(origin.upscaled||layout.upscaled){
   qa.upscaled=true;
   qa.warnings.push('Upscaled footage. Output dimensions do not imply native source detail.');
  }
  const result={id:outputId,url:'/exports/'+outputId+'/'+name,qa};
  saveJson(join(temp,'report.json'),{...result,passed:true,settings:p,source:origin.id,sourceHash:origin.hash,synthetic:origin.synthetic??null,...(origin.world&&{world:origin.world}),...(p.cuts&&{timeline:t.cuts})});
  renameSync(temp,join(ws.exports,outputId));
  return result;
 }finally{rmSync(temp,{recursive:true,force:true})}
}
async function finish(ws,file,info,settings,rt,onStage,origin){
 const {aspects,...p}=settings;
 if(p.fps!==undefined)info={...info,fps:p.fps};
 const t=timeline(info,p);
 t.captions=await filmCaptions(file,rt,info,t,p);
 const track=info.a&&p.volume>0?audioCuts(info,p,t):null;
 let measured;
 if(track&&p.normalize){
  onStage('Measure · LUFS');
  measured=await loudness(rt,file,t,track);
 }
 if(!aspects)return encode(ws,file,info,p,rt,onStage,t,track,measured,origin);
 // Stage every variant out of library view. An encoder or QA failure must
 // never leave a batch that looks complete, or modify older deliveries.
 const dir=mkdtempSync(join(ws.exports,'.film-')),outputs=[],published=[];
 try{
  for(const aspect of aspects){
   const stage=label=>onStage((outputs.length+1)+' / '+aspects.length+' · '+aspect+' · '+label);
   const result=await encode({...ws,exports:dir},file,info,{...p,aspect},rt,stage,t,track,measured,origin);
   outputs.push({...result,aspect});
  }
  for(const {id} of outputs){
   const dest=join(ws.exports,id);
   renameSync(join(dir,id),dest);
   published.push(dest);
  }
  return {outputs};
 }catch(error){
  for(const dest of published)rmSync(dest,{recursive:true,force:true});
  throw error;
 }finally{rmSync(dir,{recursive:true,force:true})}
}
export async function editFilm(ws,sourcePath,settings,onStage=()=>{},origin){
 const p=filmSettings.parse(settings);
 assertClaims({title:p.title});
 const file=local(ws.state,sourcePath),rt=tools();
 onStage('Probe');
 const info=await probe(file,rt);
 return finish(ws,file,info,p,rt,onStage,origin??{hash:await checksum(file),synthetic:null});
}
export async function convertFilm(ws,sourcePath,format,onStage=()=>{}){
 const file=local(ws.exports,sourcePath),rt=tools();
 formatSchema.parse(format);
 onStage('Probe');
 const info=await probe(file,rt);
 check(info.duration<=1200.2,'Conversion is limited to 20 minutes.');
 const p={start:0,end:info.duration,speed:1,aspect:'source',fit:'contain',size:'source',look:'natural',fade:false,volume:1,normalize:false,title:'',format};
 const hash=await checksum(file),folder=dirname(file),id=basename(folder);
 const report=join(folder,'report.json'),meta=lstatSync(report,{throwIfNoEntry:false});
 let origin={hash,synthetic:null};
 if(meta&&exportName.test(id)&&dirname(folder)===realpathSync(ws.exports)){
  check(meta.isFile()&&meta.size<=1024**2,'Invalid export report.');
  const r=JSON.parse(readFileSync(report,'utf8'));
  check(r.id===id&&r.passed===true&&r.qa?.hash===hash,'Source no longer matches the verified export.');
  const world=r.world??r.story?.world??r.repair?.world;
  origin={hash,id,synthetic:typeof r.synthetic==='boolean'?r.synthetic:null,upscaled:r.qa.upscaled===true,
   world:typeof world==='string'&&/^[0-9a-f]{64}$/.test(world)?world:null};
 }
 return finish(ws,file,info,p,rt,onStage,origin);
}
