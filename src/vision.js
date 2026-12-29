import {execFileSync} from 'node:child_process';
import {existsSync, lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir, release} from 'node:os';
import {join, resolve} from 'node:path';
import {maxSourceSeconds} from './media-limits.js';
import {framePassthrough} from './quality.js';
import {run, tools} from './runtime.js';

const source = join(import.meta.dirname, 'vision-macos.m');
const engine = 'apple-vision';
const input = ['-protocol_whitelist','file','-f','mov','-enable_drefs','0','-use_absolute_path','0'];
const expected = ['faces','hands','poses','contact'];
const round = x => Math.round(x * 1000) / 1000;

// Avoid the /usr/bin/clang shim, which can pop up a software installer.
// Only use the selected local developer directory and an existing SDK.
function developerTools() {
 if (process.platform !== 'darwin' || parseInt(release(),10) < 20) return null;
 try {
  const dir = execFileSync('/usr/bin/xcode-select',['-p'],{encoding:'utf8',timeout:3000,stdio:['ignore','pipe','ignore']}).trim();
  for (const [bin,sdks] of [['usr/bin','SDKs'],['Toolchains/XcodeDefault.xctoolchain/usr/bin','Platforms/MacOSX.platform/Developer/SDKs']]) {
   const clang = join(dir,bin,'clang'), sdk = join(dir,sdks,'MacOSX.sdk');
   if (existsSync(clang) && existsSync(sdk)) return {clang,sdk};
  }
 } catch { /* No developer directory selected. */ }
 return null;
}

export function visionStatus() {
 return prerequisites(developerTools());
}
function prerequisites(toolchain) {
 const {ffmpeg,ffprobe} = tools();
 const reason = !toolchain ? 'Requires macOS 11+ and existing Xcode Command Line Tools. No installation started.'
  : !existsSync(source) ? 'Apple Vision helper is missing. Check the installation.'
  : !(ffmpeg && ffprobe) ? 'FFmpeg and FFprobe are required.' : '';
 return {engine, available:!reason, reason, probe:'prerequisites', inferenceVerified:false, localOnly:true};
}

function validateOptions(options) {
 const allowed = ['ends','references','samples','expect','contactZones'];
 if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(k=>!allowed.includes(k)))
  throw Error('Vision options must contain only '+allowed.join(', ')+'.');
 const {ends,references=[],samples=3,expect=[],contactZones=[]} = options;
 if (!Number.isInteger(samples) || samples<1 || samples>5) throw Error('Use 1–5 samples per shot.');
 if (ends!==undefined && (!Array.isArray(ends) || !ends.length || ends.length>40 || ends.some(t=>!Number.isFinite(t))))
  throw Error('Provide 1–40 cut ends in seconds.');
 if (!Array.isArray(expect) || expect.some(k=>!expected.includes(k))) throw Error('Expected cues are '+expected.join(', ')+'.');
 if (!Array.isArray(references) || references.length>5 || references.some(s=>typeof s!=='string' || !s.trim()))
  throw Error('Use up to five local JPEG or PNG references.');
 if (!Array.isArray(contactZones) || contactZones.length>40 || contactZones.some(z=>!z || !Number.isInteger(z.shot) ||
  z.shot<1 || z.shot>(ends?.length ?? 1) || ![z.x,z.y,z.width,z.height].every(Number.isFinite) ||
  z.x<0 || z.y<0 || z.width<=0 || z.height<=0 || z.x+z.width>1 || z.y+z.height>1))
  throw Error('Contact zones require a 1-based shot and x, y, width, height inside the normalized frame.');
}

// Frame indexes are zero based. Center each sample in its own time bin and
// never duplicate a frame when a shot is shorter than the sampling budget.
export function planVisionFrames(frameCount,fps,options={}) {
 validateOptions(options);
 const {ends=[frameCount/fps],samples=3} = options;
 const cuts=ends.map(t=>Math.round(t*fps));
 if (!Number.isInteger(frameCount) || frameCount<1 || !(fps>0 && fps<=60) || frameCount/fps>maxSourceSeconds+.001 ||
  cuts.at(-1)!==frameCount || cuts.some((n,i)=>n<=(cuts[i-1]??0) || Math.abs(ends[i]*fps-n)>.01))
  throw Error('Use a constant-rate MP4 up to 20 minutes and 60 fps, with increasing frame-aligned cuts including the end.');
 const plan=[];
 for (const [index,end] of cuts.entries()) {
  const start=cuts[index-1]??0, count=Math.min(samples,end-start);
  for (let i=0;i<count;i++) {
   const frame=start+Math.floor((i+.5)*(end-start)/count);
   plan.push({shot:index+1,frame,time:round(frame/fps)});
  }
 }
 return plan;
}

function detections({faces,usableCrops,hands,poses}) {
 return {faces,usableCrops,hands:hands.length,handPoints:hands.map(h=>h.length),
  poses:poses.length,bodyPoints:poses.map(p=>Object.keys(p).length)};
}
const gap = ([x,y],[u,v]) => Math.hypot(x-u,y-v);
function contact(hands,zones) {
 let distance=Infinity;
 for (let i=0;i<hands.length;i++) for (let j=i+1;j<hands.length;j++)
  for (const a of hands[i]) for (const b of hands[j]) distance=Math.min(distance,gap(a,b));
 const points=hands.flat();
 return {minimumHandGap:Number.isFinite(distance)?round(distance):null,
  zoneHits:zones.map(z=>points.length?points.some(([x,y])=>x>=z.x && x<=z.x+z.width && y>=z.y && y<=z.y+z.height):null)};
}
function poseShift(current,previous) {
 if (current.length!==1 || previous?.length!==1) return null;
 const delta=Object.keys(current[0]).filter(k=>previous[0][k]).map(k=>gap(current[0][k],previous[0][k]));
 if (delta.length<4) return null;
 return {joints:delta.length,mean:round(delta.reduce((a,b)=>a+b,0)/delta.length),max:round(Math.max(...delta))};
}

// Prioritize inspection without inventing an absolute threshold for a model
// whose distance scale can vary with OS revision, lens, framing and lighting.
function largestChanges(samples,measure) {
 return samples.flatMap((sample,i)=>{
  const value=measure(sample);
  return Number.isFinite(value) && value>0 && samples[i-1]?.shot===sample.shot
   ? [{shot:sample.shot,from:samples[i-1].frame,to:sample.frame,value}] : [];
 }).sort((a,b)=>b.value-a.value).slice(0,3);
}

export function summarizeVision(plan,data,{expect=[],contactZones=[]}={}) {
 if (!plan.length || data.samples.length!==plan.length) throw Error('Incomplete Vision sample set.');
 const samples=plan.map((entry,i)=>{
  const {observed,previous,references}=data.samples[i], counts=detections(observed);
  const prior=plan[i-1]?.shot===entry.shot ? data.samples[i-1].observed : null;
  const priorCounts=prior && detections(prior);
  const zones=contactZones.filter(z=>z.shot===entry.shot);
  const cues=contact(observed.hands,zones);
  const flags=[];
  for (const key of ['faces','hands','poses']) {
   if (expect.includes(key) && !counts[key]) flags.push(key+'-not-detected');
   if (prior && counts[key]!==priorCounts[key]) flags.push(key+'-count-changed');
  }
  if (counts.handPoints.some(n=>n<12)) flags.push('sparse-hand-landmarks');
  if (counts.bodyPoints.some(n=>n<6)) flags.push('sparse-body-landmarks');
  if (cues.zoneHits.some(hit=>hit!==true)) flags.push(counts.hands?'no-hand-in-zone':'zone-unchecked');
  if (expect.includes('contact') && !zones.length && cues.minimumHandGap===null) flags.push('contact-unchecked');
  return {...entry,...counts,flags,contact:cues,poseShift:poseShift(observed.poses,prior?.poses),
   changeWithinShot:prior?previous:null,referenceDistances:references};
 });
 const coverage={
  faces:samples.filter(s=>s.faces).length,
  hands:samples.filter(s=>s.hands).length,
  poses:samples.filter(s=>s.poses).length,
  posePairs:samples.filter(s=>s.poseShift).length,
  handPairs:samples.filter(s=>s.contact.minimumHandGap!==null).length,
  zoneSamples:samples.filter(s=>s.contact.zoneHits.some(hit=>hit!==null)).length,
  scenePairs:samples.filter(s=>s.changeWithinShot?.scene!=null).length,
  facePairs:samples.filter(s=>s.changeWithinShot?.faceCrop!=null).length,
  faceReferenceSamples:samples.filter(s=>s.referenceDistances.some(d=>d.faceCrop!=null)).length
 };
 const largestWithinShotChanges={
  scene:largestChanges(samples,s=>s.changeWithinShot?.scene),
  faceCrop:largestChanges(samples,s=>s.changeWithinShot?.faceCrop),
  pose:largestChanges(samples,s=>s.poseShift?.mean)
 };
 return {engine,status:'review_required',inferenceVerified:true,humanReviewRequired:true,localOnly:true,
  largestWithinShotChanges,
  review:'Sampled observations only. Null and zero coverage mean unchecked. Inspect the full film for character consistency, anatomy, contact, lip sync and motion.',
  coverage,flaggedFrames:samples.filter(s=>s.flags.length).map(s=>s.frame),
  references:data.references.map(detections),samples};
}

function localFile(path,maxBytes,label) {
 if (typeof path!=='string' || !path.trim()) throw Error('Choose a local '+label+'.');
 const file=resolve(path), stat=lstatSync(file,{throwIfNoEntry:false});
 if (!stat?.isFile() || !stat.size || stat.size>maxBytes) throw Error('Invalid or oversized local '+label+'.');
 return file;
}
function copyReference(path,index,dir) {
 const bytes=readFileSync(localFile(path,20*1024**2,'reference (20 MiB limit)'));
 const png=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'));
 const jpeg=bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'));
 if (!png && !jpeg) throw Error('Only JPEG and PNG reference images are accepted.');
 writeFileSync(join(dir,'ref-'+(index+1)),bytes,{mode:0o600});
}

async function sampleVideo(file,dir,options) {
 const {ffmpeg,ffprobe}=tools();
 const {stdout}=await run(ffprobe,['-v','error',...input,'-select_streams','v:0','-show_entries',
  'stream=width,height,duration,nb_frames,r_frame_rate,avg_frame_rate','-of','json','-i',file],{timeout:30000});
 const stream=JSON.parse(stdout).streams[0];
 const rate=value=>{const [n,d]=String(value).split('/').map(Number);return n/d};
 const fps=rate(stream?.avg_frame_rate), frames=Number(stream?.nb_frames);
 if (!stream || !(stream.width>0 && stream.height>0 && stream.width<=4096 && stream.height<=4096) ||
  !(+stream.duration>0 && Math.abs(+stream.duration*fps-frames)<.01 && Math.abs(rate(stream.r_frame_rate)-fps)<.001))
  throw Error('Use a constant-rate local MP4 up to 4096 pixels per side with a valid video timeline.');
 const plan=planVisionFrames(frames,fps,options);
 const select=plan.map(s=>'eq(n,'+s.frame+')').join('+');
 const filter="select='"+select+"',scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease";
 await run(ffmpeg,['-v','error','-nostdin','-xerror',...input,'-i',file,'-map','0:v:0','-an','-vf',filter,
  ...await framePassthrough(ffmpeg),'-frames:v',String(plan.length),'-q:v','2','sample-%03d.jpg'],{cwd:dir,timeout:300000});
 for (let i=1;i<=plan.length;i++) if (!existsSync(join(dir,'sample-'+String(i).padStart(3,'0')+'.jpg')))
  throw Error('Missing sampled frames. Check the MP4 timeline.');
 return {plan,frames,fps};
}

export async function reviewVision(movie,options={}) {
 validateOptions(options);
 const toolchain=developerTools(), status=prerequisites(toolchain);
 const unavailable=reason=>({...status,available:false,status:'unavailable',reason,humanReviewRequired:true});
 if (!status.available) return unavailable(status.reason);
 const file=localFile(movie,4*1024**3,'MP4 (4 GiB limit)');
 const {clang,sdk}=toolchain;
 const dir=mkdtempSync(join(tmpdir(),'motion-vision-'));
 try {
  const references=options.references??[];
  references.forEach((ref,i)=>copyReference(ref,i,dir));
  const {plan,frames,fps}=await sampleVideo(file,dir,options).catch(error=>{
   if (error.cmd) throw Error('Could not read the local MP4. Check FFmpeg, FFprobe and the video file.');
   throw error;
  });
  const executable=join(dir,'inspect');
  try {
   await run(clang,['-isysroot',sdk,'-fobjc-arc','-framework','Foundation','-framework','Vision','-framework',
    'CoreGraphics','-framework','ImageIO','-framework','CoreML',source,'-o',executable],{cwd:dir,timeout:60000});
  } catch {
   return unavailable('Apple Vision helper compilation failed. Check the selected SDK and Command Line Tools.');
  }
  try {
   const {stdout}=await run(executable,[String(references.length),String(plan.length)],{cwd:dir,timeout:300000,maxBuffer:8*1024**2});
   return {...summarizeVision(plan,JSON.parse(stdout),options),frames,fps};
  } catch {
   return unavailable('Visual inference did not complete. Check the reference files and local Vision runtime. No visual approval.');
  }
 } finally {
  rmSync(dir,{recursive:true,force:true});
 }
}
