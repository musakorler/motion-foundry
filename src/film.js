// File-only SDR finishing. The HTTP layer owns the upload, render lock and
// cleanup. It never passes a caller-supplied path or an FFmpeg expression.
import {randomUUID} from 'node:crypto';
import {closeSync,openSync,readSync,lstatSync,realpathSync,mkdtempSync,statfsSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {join,relative,isAbsolute,sep,extname} from 'node:path';
import {z} from 'zod';
import {tools,run} from './runtime.js';
import {saveJson} from './projects.js';
import {assertClaims} from './claim-guard.js';
import {checksum} from './quality.js';

const formats={
 mp4:{video:'h264',audio:'aac',pix:'yuv420p',v:['-c:v','libx264','-crf','16','-preset','fast'],a:['-c:a','aac','-b:a','192k']},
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
export const filmSettings=z.strictObject({
 start:z.number().min(0),end:z.number().positive(),speed:z.union([0.5,1,1.5,2].map(v=>z.literal(v))),
 aspect:z.enum(['source',...Object.keys(aspectRatios)]),fit:z.enum(['cover','contain']),
 size:z.enum(['source','720','1080','2160']),look:z.enum(Object.keys(looks)),
 fade:z.boolean(),volume:z.number().min(0).max(2),normalize:z.boolean(),
 title:z.string().max(80).regex(/^[^\u0000-\u001f\u007f]*$/).trim(),format:formatSchema
}).refine(s=>s.end-s.start>=.25-1e-8 && s.end-s.start<=600,'Select 0.25–600 seconds of source material.');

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
function input(file){
 const kind=container(file);
 return ['-protocol_whitelist','file','-f',kind,
  ...(kind==='mov'?['-enable_drefs','0','-use_absolute_path','0']:[]),'-i',file];
}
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
 const a=result.streams.find(s=>s.codec_type==='audio');
 check(v?.width>=2&&v?.height>=2&&Math.max(v.width,v.height)<=8192&&v.width*v.height<=36000000,'Choose a video stream up to 8K.');
 check(!['arib-std-b67','smpte2084'].includes(v.color_transfer)&&!['bt2020','smpte432','smpte431'].includes(v.color_primaries),
       'HDR and wide-gamut mastering require a separate colour-managed conversion. Choose an SDR source.');
 const rotation=Number(v.side_data_list?.find(s=>s.rotation!=null)?.rotation??v.tags?.rotate??0);
 check(Number.isInteger(rotation/90),'Rotate the source to a multiple of 90 degrees.');
 const sar=fraction(v.sample_aspect_ratio)||1;
 const rotated=Math.abs(rotation%180)===90;
 const [w,h]=rotated?[v.height,v.width*sar]:[v.width*sar,v.height];
 check(w/h>=1/32&&w/h<=32,'Unsupported source aspect ratio.');
 const rate=fraction(v.avg_frame_rate)||fraction(v.r_frame_rate)||24;
 const fps=rate>60?60:rate<1?1:rate;
 const duration=Number(v.duration)||Number(result.format.duration);
 check(duration>0&&Number.isFinite(duration),'Video duration is missing.');
 return {v,a,w,h,rate,fps,duration,bytes:Number(result.format.size)};
}

export function filmLayout(w,h,p){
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
  if(sarScale>r)filters.push('crop=max(2\\,trunc(iw*'+r/sarScale+'/2)*2):ih');
  else if(sarScale<r)filters.push('crop=iw:max(2\\,trunc(ih*'+sarScale/r+'/2)*2)');
 }else{
  sw=Math.min(width,even(height*sarScale));sh=Math.min(height,even(width/sarScale));
 }
 filters.push('scale='+sw+':'+sh+':flags=lanczos:out_color_matrix=bt709:out_range=tv','setsar=1');
 filters.push(...looks[p.look]);
 if(sw!==width||sh!==height)filters.push('pad='+width+':'+height+':(ow-iw)/2:(oh-ih)/2:black');
 return {width,height,filters};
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
function timeline(info,p){
 check(p.start<info.duration && p.end<=info.duration+.15,'Trim is outside the source timeline.');
 const length=Math.min(p.end,info.duration)-p.start;
 const frames=Math.max(1,Math.round(length*info.fps/p.speed));
 const duration=frames/info.fps,fade=Math.min(.4,duration/4);
 return {length,frames,duration,fade};
}
function videoGraph(info,p,layout,t){
 const effects=['setpts=(PTS-STARTPTS)/'+p.speed,'fps='+info.fps.toFixed(8),
  'tpad=stop=4:stop_mode=clone','trim=end_frame='+t.frames,...layout.filters];
 const fades=p.fade?['fade=t=in:d='+seconds(t.fade),'fade=t=out:st='+seconds(t.duration-t.fade)+':d='+seconds(t.fade)]:[];
 let graph='[0:'+info.v.index+']'+effects.join(',');
 if(p.title){
  graph+='[picture];[picture][1:v]overlay=0:0:enable=lt(t\\,'+seconds(Math.min(4,t.duration))+'):format=auto';
 }
 if(fades.length)graph+=','+fades.join(',');
 return graph+',format='+formats[p.format].pix+'[video]';
}
const normalizer='loudnorm=I=-16:TP=-2:LRA=9';
function audioCut(p,t){
 const effects=['aresample=48000:async=1:first_pts=0','aformat=channel_layouts=stereo','atrim=duration='+seconds(t.length)];
 if(p.speed!==1)effects.push('atempo='+p.speed);
 return effects;
}
async function loudness(rt,file,stream='a:0',windowArgs=[],effects=[]){
 const {stderr}=await run(rt.ffmpeg,['-hide_banner','-nostdin','-nostats','-xerror',
  ...windowArgs,...input(file),'-map','0:'+stream,'-af',
  [...effects,normalizer+':print_format=json'].join(','),'-f','null','-'],{maxBuffer,timeout:600000});
 const block=stderr.match(/\{\s*"input_i"[^}]+\}/g)?.at(-1);
 if(!block)return null;
 const data=JSON.parse(block);
 const number=n=>Number.isFinite(+n)?+n:null;
 return {integratedLUFS:number(data.input_i),truePeakDbTP:number(data.input_tp),
  range:number(data.input_lra),threshold:number(data.input_thresh),offset:number(data.target_offset)};
}
function audioGraph(p,t,measured){
 const effects=audioCut(p,t);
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
 return effects.join(',');
}
async function verify(file,rt,p,layout,t,audio){
 const out=await probe(file,rt,true),profile=formats[p.format];
 const {v,a}=out;
 const frames=Number(v.nb_read_frames);
 check(v.codec_name===profile.video&&v.pix_fmt===profile.pix&&v.width===layout.width&&v.height===layout.height,'Unexpected dimensions or encoding.');
 check(Math.abs(out.duration-t.duration)<=.12+1/out.rate && Math.abs(frames-t.frames)<=1,'Unexpected video timing or frame count.');
 check(!!a===audio&&(!audio||(a.codec_name===profile.audio&&a.channels===2&&Number(a.sample_rate)===48000&&Number(a.nb_read_frames)>0)),'Unexpected audio stream.');
 if(audio&&Number.isFinite(+a.duration))check(Math.abs(+a.duration-t.duration)<.15,'Audio duration mismatch.');
 const warnings=[];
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
 return {width:v.width,height:v.height,duration:out.duration,frames,codec:v.codec_name,bytes:out.bytes,fps:out.rate,
  audio,levels,audioCodec:a?.codec_name||null,pixelFormat:v.pix_fmt,hash:await checksum(file),warnings};
}
async function encode(ws,file,info,p,rt,onStage){
 const layout=filmLayout(info.w,info.h,p);
 const t=timeline(info,p);
 const space=statfsSync(ws.exports),available=space.bavail*space.bsize;
 const estimate=layout.width*layout.height*t.frames*(p.format==='mov' ? .46 : .028)+t.duration*300000;
 check(available>=estimate+150e6,'Insufficient disk space. Reduce duration or output size.');
 const outputId=new Date().toISOString().replace(/[-:.]/g,'')+'-film-'+randomUUID().slice(0,8);
 const temp=mkdtempSync(join(ws.state,'finish-'));
 const name='movie.'+p.format,dest=join(temp,name),profile=formats[p.format];
 const audio=!!info.a&&p.volume>0;
 try{
  const windowArgs=['-ss',seconds(p.start),'-t',seconds(t.length)];
  let measured;
  if(audio&&p.normalize){
   onStage('Measure · LUFS');
   measured=await loudness(rt,file,info.a.index,windowArgs,audioCut(p,t));
  }
  const args=['-hide_banner','-v','error','-nostdin','-xerror',...windowArgs,...input(file)];
  if(p.title){
   onStage('Title');
   const plate=join(temp,'title.png');
   await titlePlate(plate,p.title,layout.width,layout.height,rt.chrome);
   args.push('-protocol_whitelist','file','-f','image2','-pattern_type','none','-i',plate);
  }
  args.push('-filter_complex',videoGraph(info,p,layout,t),'-map','[video]',...profile.v);
  if(audio)args.push('-map','0:'+info.a.index,'-af',audioGraph(p,t,measured),...profile.a,'-ar','48000','-ac','2');
  else args.push('-an');
  args.push('-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1','-sn','-dn','-colorspace','bt709','-color_range','tv','-threads','4','-t',seconds(t.duration),'-fs',String(Math.floor(available-100e6)));
  if(p.format==='mp4')args.push('-movflags','+faststart');
  onStage('Encode · '+p.format.toUpperCase());
  try{await run(rt.ffmpeg,[...args,dest],{timeout:3600000,maxBuffer})}
  catch(e){throw Error('FFmpeg '+p.format+' encode failed. '+(e.stderr||'Check source and encoder availability.').slice(-600))}
  if(p.title)rmSync(join(temp,'title.png'),{force:true});
  onStage('Verify · '+p.format.toUpperCase());
  const qa=await verify(dest,rt,p,layout,t,audio);
  const result={id:outputId,url:'/exports/'+outputId+'/'+name,qa};
  saveJson(join(temp,'report.json'),{...result,passed:true,settings:p});
  renameSync(temp,join(ws.exports,outputId));
  return result;
 }finally{rmSync(temp,{recursive:true,force:true})}
}
export async function editFilm(ws,sourcePath,settings,onStage=()=>{}){
 const p=filmSettings.parse(settings);
 assertClaims({title:p.title});
 const file=local(ws.state,sourcePath),rt=tools();
 onStage('Probe');
 const info=await probe(file,rt);
 return encode(ws,file,info,p,rt,onStage);
}
export async function convertFilm(ws,sourcePath,format,onStage=()=>{}){
 const file=local(ws.exports,sourcePath),rt=tools();
 formatSchema.parse(format);
 onStage('Probe');
 const info=await probe(file,rt);
 check(info.duration<=1200.2,'Conversion is limited to 20 minutes.');
 const p={start:0,end:info.duration,speed:1,aspect:'source',fit:'contain',size:'source',look:'natural',fade:false,volume:1,normalize:false,title:'',format};
 return encode(ws,file,info,p,rt,onStage);
}
