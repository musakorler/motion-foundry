// A film binds an unmodified brief, a locked cast and shot-specific direction.
// Only the host CLI selects files or grants one-shot paid authority.
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {copyFileSync,constants,lstatSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {z} from 'zod';
import {workspace,read,saveJson,slug} from './projects.js';
import {briefSchema,planBrief} from './director.js';
import {requestsBlackCut,blackEdges} from './black-cut.js';
import {png} from './worlds.js';
import {lipSyncStatus,renderLipSync} from './lip-sync.js';
import {voiceCastStatus,openVoiceStem} from './voice-cast.js';
import {openDialogue,waveHeader} from './dialogue.js';
import {tools,run} from './runtime.js';
import {vaceStatus,synthesizeShot} from './vace.js';
import {acquire} from './render.js';
import {assertClaims} from './claim-guard.js';
import {generateClip,models,validateClip} from './providers.js';
import {mp4,probe,assemble,source} from './assembly.js';
import {checksum,inspect} from './quality.js';
import {reviewShots} from './shot-review.js';
import {reviewVision} from './vision.js';

const MiB=2**20;
const modelId='bytedance/seedance-2.0/reference-to-video';
const sha=x=>createHash('sha256').update(x).digest('hex');
const digest=z.string().regex(/^[a-f0-9]{64}$/);
const blob=ext=>z.strictObject({file:z.string().max(120).regex(/^[a-zA-Z0-9][a-zA-Z0-9 _.-]*$/).endsWith(ext),sha256:digest});
const ref=z.int().min(1).max(9);
const manifest=z.strictObject({
 id:slug,brief:briefSchema.extend({mode:z.literal('ai'),world:z.literal('none'),format:z.literal('mp4').default('mp4')}),
 world:z.string().trim().min(1).max(650),worldLock:digest.optional(),
 references:z.array(blob('.png')).min(1).max(9),
 actors:z.array(z.strictObject({id:slug,look:z.string().trim().min(1).max(400),reference:ref})).min(1).max(8),
 shots:z.array(z.strictObject({
  index:z.int().min(1).max(40),actors:z.array(slug).min(1).max(4),reference:ref,
  direction:z.string().trim().min(1).max(900),seed:z.int().min(0).max(2147483646),
  expect:z.enum(['person','face','contact']),clip:blob('.mp4').optional()
 })).min(1).max(40),
 lines:z.array(z.strictObject({actor:slug,text:z.string().min(1).max(280),startFrame:z.int().min(0),
  endFrame:z.int().positive(),visible:z.boolean()})).max(64),
 sound:z.enum(['cast','location','silent']),attempts:z.int().min(1).max(2).default(1)
});

function bounded(file,limit){
 const s=lstatSync(file,{throwIfNoEntry:false});
 if(!s?.isFile()||!s.size||s.size>limit)throw Error('Missing, linked or oversized production input.');
}
function localAsset(folder,ref){
 const file=join(folder,ref.file);
 bounded(file,6*MiB);
 const bytes=readFileSync(file);
 if(sha(bytes)!==ref.sha256)throw Error('Reference changed: '+ref.file);
 png(bytes);
 return bytes;
}

export function loadPerformance(ws,path,{forProduction=false}={}){
 const file=resolve(path),base=dirname(file);
 bounded(file,512*1024);
 const raw=read(file),p=manifest.parse(raw);
 // Planning trims whitespace. The source and approval retain every input character.
 if(raw.brief.prompt.length>32000)throw Error('Brief exceeds 32000 characters.');
 p.brief.prompt=raw.brief.prompt;
 // Check all planned takes before opening references, starting local models
 // or creating a payment preview. Existing footage remains auditable.
 if(forProduction)assertClaims({
  brief:p.brief,lines:p.lines,copy:[p.world,...p.actors.map(a=>a.look),...p.shots.map(s=>s.direction)]
 },p.brief.language);
 const plan=planBrief(ws,p.brief).settings;
 if(!['16:9','9:16'].includes(plan.aspect)||plan.scenes.length!==p.shots.length||plan.duration>120)
  throw Error('Match each planned shot, aspect and duration.');
 const byId=new Map(p.actors.map(a=>[a.id,a]));
 if(byId.size!==p.actors.length||p.actors.some(a=>a.reference>p.references.length))throw Error('Check cast names and reference indices.');
 const images=p.references.map(r=>localAsset(base,r));
 const world=sha(JSON.stringify([p.world,p.actors.map(a=>[a.id,a.look,p.references[a.reference-1].sha256])]));
 if(p.worldLock&&world!==p.worldLock)throw Error('Cast or location changed. Check the approved world lock.');
 if((p.sound==='silent'&&p.lines.length)||(p.sound==='cast'&&!p.lines.length))throw Error('Check dialogue and sound mode.');
 const {fps,duration}=plan;
 for(const l of p.lines){
  if(!byId.has(l.actor)||l.startFrame>=l.endFrame||l.endFrame>fps*duration)throw Error('Invalid dialogue timing or actor.');
 }
 const shots=p.shots.map((s,i)=>{
  const cut=plan.scenes[i],actors=s.actors.map(id=>byId.get(id));
  if(s.index!==i+1||actors.some(a=>!a)||new Set(s.actors).size!==actors.length||s.reference>images.length)
   throw Error('Check shot order, reference and actor IDs.');
  const first=cut.firstFrame,end=cut.endFrameExclusive;
  const lines=p.lines.filter(l=>l.startFrame<end&&l.endFrame>first);
  const visible=lines.filter(l=>l.visible);
  if(visible.some(l=>!s.actors.includes(l.actor)))throw Error('Visible speaker not in shot '+s.index);
  const refs=[...new Set([s.reference,...actors.map(a=>a.reference)])];
  const prompt=[p.world,...actors.map(a=>a.id+' — '+a.look),s.direction].join('\n');
  const closing=i===p.shots.length-1&&[plan.context,cut.description,plan.productionNotes,s.direction].some(text=>text&&requestsBlackCut(text,{finalFrame:true}));
  const edges=blackEdges([plan.context,cut.description,plan.productionNotes,s.direction].filter(Boolean).join('\n'));
  return {...s,...(!i&&edges.intro?{intro:true}:{}),...(i===p.shots.length-1&&edges.outro?{outro:true}:{}),refs,first,end,duration:cut.duration,prompt,lines,visible,...(closing?{expectFinalBlack:true}:{})};
 });
 return {p,world,base,images,plan,shots};
}

export async function performanceStatus(){
 const [video,voices]=await Promise.all([vaceStatus(),voiceCastStatus()]);
 return {video,voices,lips:lipSyncStatus(),cloud:{model:modelId,configured:false,requires:'MOTION_FAL_KEY in the CLI or your own key in Studio'},sent:false};
}

export function chooseRoute(mode,localBlocks,cloudBlocks){
 if(!['auto','local','cloud'].includes(mode))throw Error('Choose auto, local or cloud.');
 if(mode!=='cloud'&&!localBlocks.length)return 'local';
 if(mode!=='local'&&!cloudBlocks.length)return 'cloud';
 return 'blocked';
}
function cloudInput(job){
 const {plan,p,images,shots}=job;
 const map=shots.map(s=>[s.first/plan.fps+'–'+s.end/plan.fps+'s', '@Image'+s.reference,
  s.direction,...s.lines.map(l=>l.actor+(l.visible?' (on screen)':' (off screen)')+' “'+l.text+'”')].join(' '));
 const prompt=['Create a new continuous short film with the following exact cuts. Use references for identity, wardrobe and setting only. Generate original moving performances, no still animation.',
  ...p.actors.map(a=>a.id+' = @Image'+a.reference+' · '+a.look),p.world,...map,
  'Respect visible speakers. Off-screen speech must not animate the listener. Original creative brief follows.',p.brief.prompt].join('\n');
 return {model:modelId,aspect:plan.aspect,resolution:plan.resolution==='2160p'?'1080p':plan.resolution,
  duration:plan.duration,prompt,references:images.map(b=>'data:image/png;base64,'+b.toString('base64'))};
}
async function inspectInputs(ws,job,{mode='auto',dialogue,key}){
 const {plan,p,shots,world,base}=job;
 const {video,lips,voices}=await performanceStatus();
 const blocks=[],cloudBlocks=[],both=[];
 const disk=statfsSync(ws.exports),t=tools();
 if(!t.ffmpeg||!t.ffprobe)both.push('ffmpeg');
 if(disk.bavail*disk.bsize<(512+plan.duration*16)*MiB)both.push('disk');
 const usesModel=shots.some(s=>!s.clip);
 if(usesModel&&!video.available)blocks.push(...video.blocking);

 if(usesModel&&shots.some(s=>!s.clip&&s.duration>5))blocks.push('split-local-shots-at-5s');
 if(p.sound==='location'&&usesModel)blocks.push('location-sound-requires-footage');
 for(const s of shots.filter(s=>s.clip)){
  const file=join(base,s.clip.file);
  bounded(file,512*MiB);
  if(await checksum(file)!==s.clip.sha256)throw Error('Changed footage in shot '+s.index);
  if(t.ffprobe){
   const data=await probe(t.ffprobe,file);
   if(s.visible.length&&p.sound==='cast'&&(![16,24,25,30,60].includes(data.fps)||
     Math.min(data.v.width,data.v.height)<256||Math.max(data.v.width,data.v.height)>1920||
     data.v.width*data.v.height>1920*1080))blocks.push('check-lip-source-'+s.index);
   if(Math.abs(data.duration-s.duration)>1e-6||p.sound==='location'&&!data.audio)blocks.push('check-footage-'+s.index);
  }
 }
 if(p.sound==='cast'){
  if(!dialogue)blocks.push('voice-cast-required');
  else{
   const {report}=await openDialogue(ws,dialogue);
   if(!report.cast||report.fps!==plan.fps||report.frames!==plan.fps*plan.duration||report.takes.length!==p.lines.length||
     p.lines.some((l,i)=>{
      const a=report.takes[i];
      return l.actor!==a.actor||a.startFrame!==l.startFrame||a.endFrame!==l.endFrame||a.visible!==l.visible||a.textSha256!==sha(l.text);
     }))throw Error('Dialogue differs from the locked speakers, text or timeline.');
   job.audio=report;
  }
  for(const s of shots)if(s.visible.length){
   if(new Set(s.visible.map(l=>l.actor)).size>1)blocks.push('split-visible-speakers-'+s.index);
   if(!lips.configured||lips.cudaSupported===false)blocks.push('lip-sync-unavailable');
   if(video.hardware.vramMiB<18*1024)blocks.push('lip-sync-gpu-memory');
  }
 }
 let cloud=null;
 if(mode!=='local'){
  if(shots.some(s=>s.clip)||p.sound==='location'||dialogue)cloudBlocks.push('keep-authorized-local-material');
  if(p.sound==='silent')cloudBlocks.push('native-sound-required');
  const input=cloudInput(job);
  try{
   const preview=validateClip(input);
   const model=models.find(m=>m.id===modelId);
   cloud={...preview,model:modelId,provider:model.provider,pricing:model.pricing,terms:model.terms,
    configured:!!key?.trim(),requests:1,nativeAudio:true,noAutomaticRetry:true,
    prompt:input.prompt,files:p.references.map((r,i)=>({...r,bytes:job.images[i].length}))};
  }catch(e){cloudBlocks.push(e.message)}
 }
 const localBlocks=[...new Set([...both,...blocks])];
 cloudBlocks.push(...both);
 const route=chooseRoute(mode,localBlocks,cloudBlocks);
 return {project:p.id,mode,route,world,sourceHash:sha(p.brief.prompt),
  status:route==='local'?'ready-for-test':route==='blocked'?'blocked':cloud.configured?'approval-required':'key-and-approval-required',
  local:{blocking:localBlocks,video,lips,voices},cloud,cloudBlocking:cloudBlocks,
  fps:plan.fps,frames:plan.fps*plan.duration,resolution:plan.resolution,aspect:plan.aspect,
  shots:shots.map(s=>({index:s.index,from:s.first,endExclusive:s.end,refs:s.refs,actors:s.actors,speakers:s.visible.map(l=>l.actor),
   source:s.clip?'footage':'vace',expect:s.expect,...(s.expectFinalBlack?{expectFinalBlack:true}:{})})),sent:false,rendered:false,approved:false};
}

// An approval is bound to the outbound bytes, mode and target edit. It cannot
// be embedded in project JSON, reused after a timeout, or read by an MCP tool.
function payment(ws,info,key,token){
 const bound=(id,request)=>sha(JSON.stringify([id,key.trim(),request]));
 const fingerprint=sha(JSON.stringify([info.mode,info.project,info.world,info.fps,info.resolution,info.shots,info.cloud]));
 const path=id=>join(ws.state,'review-'+id+'.json');
 const now=Date.now();
 if(token===undefined){
  const id=randomBytes(16).toString('hex'),expires=now+15*60*1000;
  writeFileSync(path(id),JSON.stringify({fingerprint:bound(id,fingerprint),expires}),{flag:'wx',mode:0o600});
  return {token:id,expires:new Date(expires).toISOString(),action:'Review the text, reference files and provider pricing. Only then explicitly approve this single paid generation.'};
 }
 if(!/^[0-9a-f]{32}$/.test(token))throw Error('Use a fresh approval code from the preview.');
 const file=path(token);
 try{
  bounded(file,1024);
  const record=read(file);
  if(record.fingerprint!==bound(token,fingerprint)||!(record.expires>now&&record.expires<=now+15*60*1000))throw Error();
  // Rename atomically before submitting. Even an ambiguous POST consumes it.
  const spent=join(ws.state,'used-'+randomUUID());
  renameSync(file,spent);
  rmSync(spent);
 }catch{throw Error('Expired, changed or previously used plan. Check provider activity and preview again.')}
}

function missingActors(s,samples){
 if(!samples?.length)return null;
 const peak=Math.max(...samples.map(a=>Math.max(a.poses,a.faces)));
 return s.expect==='face'?!samples.some(a=>a.faces):peak<(s.expect==='contact'?Math.min(2,s.actors.length):1);
}
export async function auditPerformance(job,movie,dir){
 const {plan,shots,base,p}=job,t=tools();
 const ends=shots.map(s=>s.end/plan.fps);
 const {v,fps}=await probe(t.ffprobe,resolve(movie));
 const short=parseInt(plan.resolution),long=short*16/9;
 const [w,h]=plan.aspect==='16:9'?[long,short]:[short,long];
 if(v.width!==w||v.height!==h||fps!==plan.fps)throw Error('Frame rate or dimensions differ from the production brief.');
 const checks=await reviewShots(movie,ends,t,dir,{intro:shots[0].intro,outro:shots.at(-1).outro,expectFinalBlack:shots.at(-1).expectFinalBlack});
 const refs=p.references.slice(0,5).map(r=>join(base,r.file));
 const vision=await reviewVision(movie,{ends,references:refs,samples:5,expect:['faces','poses','hands']});
 const warnings=[];
 for(const [i,s] of shots.entries()){
  const missed=missingActors(s,vision.samples?.filter(a=>a.shot===s.index));
  const reasons=[...checks[i].warnings];
  if(missed===null)reasons.push('manual-actor-review');
  if(missed)reasons.push('required-performers-not-detected');
  if(s.expect==='contact')reasons.push('check-contact');
  if(s.visible.length)reasons.push('check-lips-and-voice');
  checks[i].reasons=reasons;
  if(reasons.length)warnings.push({shot:s.index,reasons});
 }
 if(dir)saveJson(join(dir,'vision.json'),vision);
 return {status:checks.some(c=>c.flatFrames||c.finalFrameBlack===false||c.reasons.includes('required-performers-not-detected'))?'blocked':'review',
  checks,warnings,coverage:vision.coverage??null,samples:vision.samples?.length??0,
  identityVerified:false,lipSyncVerified:false,humanReviewRequired:true,finalMovie:false};
}

const ff=['-nostdin','-v','error','-xerror','-threads','2'];
const enc=['-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-threads','3'];
const sound=['-c:a','aac','-ar','48000','-ac','2','-b:a','224k'];
const opts={timeout:600000,windowsHide:true,maxBuffer:MiB};
async function cacheShot(ws,job,s,dialogue,progress){
 const t=tools(),{p,base,plan}=job;
 const fingerprint=sha(JSON.stringify(['performance-v1',job.world,plan.fps,plan.aspect,p.sound,s,
  s.refs.map(i=>p.references[i-1].sha256),job.audio?.wavHash,job.audio?.cast]));
 const state=join(ws.state,'take-'+fingerprint+'.json');
 if(lstatSync(state,{throwIfNoEntry:false})?.isFile()){
  const {id}=read(state);
  const src=source(ws,{id});
  if(await checksum(src.file)!==src.hash||read(join(dirname(src.file),'report.json')).fingerprint!==fingerprint)
   throw Error('Saved take changed. Restore it before resuming.');
  progress('Verified existing take '+s.index);
  return {id,duration:s.duration};
 }
 const attempts=s.clip?1:p.attempts;
 for(let i=0;i<attempts;i++){
  const dir=mkdtempSync(join(ws.exports,'.working-'));
  try{
   progress('Shot '+s.index+' · take '+(i+1));
   let raw;
   if(s.clip){
    raw=join(dir,'authorized.mp4');
    copyFileSync(join(base,s.clip.file),raw,constants.COPYFILE_EXCL);
    if(await checksum(raw)!==s.clip.sha256)throw Error('Footage changed.');
   }else raw=await synthesizeShot(dir,{...s,seed:s.seed+i,aspect:plan.aspect,fps:plan.fps,refs:s.refs.map(n=>job.images[n-1])});
   const [stats]=await reviewShots(raw,[s.duration],t,undefined,s);
   if(stats.finalFrameBlack===false){
    if(i+1<attempts)continue;
    throw Error('Shot '+s.index+' missing the requested cut to black on the last frame.');
   }
   if(stats.flatFrames||stats.meanChange<.15||stats.lowMotionSeconds>=s.duration-.1){
    if(i+1<attempts)continue;
    throw Error('Shot '+s.index+' failed the motion check.');
   }
   if(s.visible.length&&p.sound==='cast'){
    const actor=s.visible[0].actor;
    const {wav}=await openVoiceStem(ws,dialogue,actor);
    const bytes=readFileSync(wav),step=2*48000/plan.fps;
    if(sha(bytes)!==job.audio.cast.find(c=>c.actor===actor).stemHash)throw Error('Changed voice stem.');
    const cut=bytes.subarray(44+s.first*step,44+s.end*step);
    const dry=join(dir,'speech.wav');
    writeFileSync(dry,Buffer.concat([waveHeader(cut.length,1),cut]),{flag:'wx',mode:0o600});
    const result=await renderLipSync(workspace(dir),raw,dry,true);
    raw=result.movie;
   }
   const {v,fps}=await probe(t.ffprobe,raw);
   const output=join(dir,'out');mkdirSync(output);
   const file=join(output,'movie.mp4');
   await run(t.ffmpeg,[...ff,...mp4,'-i',raw,'-map','0:v:0','-map_metadata','-1','-t',String(s.duration),
    '-vf','fps='+plan.fps,...enc,...(p.sound==='location'?['-map','0:a:0',...sound]:['-an']),file],opts);
   const qa=await inspect(file,{...v,fps:plan.fps,duration:s.duration,audio:p.sound==='location',background:'#000000',ink:'#ffffff'},t,s);
   delete qa.contrast;
   const id=new Date().toISOString().replace(/[-:.]/g,'')+'-performance-take-'+randomUUID().slice(0,8);
   saveJson(join(output,'report.json'),{id,engine:'performance',passed:true,fingerprint,world:job.world,
    shot:s.index,attempt:i+1,nativeFps:s.clip?fps:16,seed:s.clip?undefined:s.seed+i,synthetic:!s.clip||p.sound==='cast',
    status:'review',finalMovie:false,humanReviewRequired:true,qa});
   renameSync(output,join(ws.exports,id));saveJson(state,{id});
   return {id,duration:s.duration};
  }finally{rmSync(dir,{recursive:true,force:true})}
 }
}

async function localEdit(ws,job,dialogue,stage,progress){
 const {plan}=job,clips=[];
 for(const shot of job.shots)clips.push(await cacheShot(ws,job,shot,dialogue,progress));
 // Reuse the assembly verifier but keep intermediate, possibly silent cuts
 // outside the user's export history.
 const temp=workspace(stage);
 for(const clip of clips){
  const from=join(ws.exports,clip.id),to=join(temp.exports,clip.id);
  mkdirSync(to);
  for(const name of ['movie.mp4','report.json'])copyFileSync(join(from,name),join(to,name),constants.COPYFILE_EXCL);
 }
 const {fps,resolution,aspect}=plan;
 const cut=await assemble(temp,{clips,fps,resolution,aspect},progress,{expectFinalBlack:job.shots.at(-1).expectFinalBlack});
 const raw=join(temp.exports,cut.id,'movie.mp4');
 return {raw,clips,upscaled:cut.qa.upscaled};
}

async function master(ws,job,stage,edit,info,dialogue){
 const {plan,p}=job,t=tools(),{fps,duration}=plan;
 const short=parseInt(plan.resolution),long=short*16/9;
 const [width,height]=plan.aspect==='16:9'?[long,short]:[short,long];
 const target=join(stage,'checked');mkdirSync(target);
 const file=join(target,'movie.mp4'),local=info.route==='local';
 let mix=[];
 if(local&&p.sound==='cast'){
  const {wav}=await openDialogue(ws,dialogue),snapshot=join(stage,'mix.wav');
  copyFileSync(wav,snapshot,constants.COPYFILE_EXCL);
  if(await checksum(snapshot)!==job.audio.wavHash)throw Error('Mix changed.');
  mix=['-f','wav','-i',snapshot];
 }
 const audio=p.sound!=='silent';
 const video=local?['-c:v','copy']:['-vf','fps='+fps+',scale='+width+':'+height+':flags=lanczos',...enc];
 const args=audio?['-map',mix.length?'1:a:0':'0:a:0','-af','aresample=48000:first_pts=0',...sound]:['-an'];
 await run(t.ffmpeg,[...ff,...mp4,'-i',edit.raw,...mix,'-t',String(duration),'-map','0:v:0','-map_metadata','-1',
  ...video,...args,'-movflags','+faststart',file],opts);
 const qa=await inspect(file,{width,height,fps,duration,audio,background:'#000000',ink:'#ffffff'},t,{intro:job.shots[0].intro,outro:job.shots.at(-1).outro,expectFinalBlack:job.shots.at(-1).expectFinalBlack});
 delete qa.contrast;
 qa.upscaled=edit.upscaled;
 if(edit.upscaled)qa.warnings.push('Scaled to target. Native source resolution was lower.');
 const review=await auditPerformance(job,file,target);
 const id=new Date().toISOString().replace(/[-:.]/g,'')+'-performance-'+randomUUID().slice(0,8),dest=join(ws.exports,id);
 const report={id,engine:'performance',world:job.world,project:p.id,passed:review.status!=='blocked',
  synthetic:!local||p.sound==='cast'||p.shots.some(s=>!s.clip),sourceHash:info.sourceHash,
  route:info.route,clips:edit.clips,dialogue,qa,...review};
 saveJson(join(target,'report.json'),report);
 saveJson(join(target,'source.json'),p);
 renameSync(target,dest);
 return {...report,rendered:true,sent:!local,file:join(dest,'movie.mp4'),report:join(dest,'report.json')};
}

export async function perform(ws,file,{mode='auto',dialogue,key,render=false,approval,audit,progress=()=>{},fetchImpl}={}){
 if([render,approval!==undefined,audit!==undefined].filter(Boolean).length>1)throw Error('Choose one production action.');
 const job=loadPerformance(ws,file,{forProduction:!audit});
 if(audit)return auditPerformance(job,audit);
 const info=await inspectInputs(ws,job,{mode,dialogue,key});
 if(approval===undefined&&!render){
  if(info.route==='cloud'&&info.cloud.configured)info.payment=payment(ws,info,key);
  return info;
 }
 if(approval!==undefined&&(info.route!=='cloud'||!info.cloud.configured))throw Error('No approved cloud route with credentials. Preview again.');
 if(render&&info.route!=='local')return {...info,reason:'Local production unavailable. Nothing was submitted.'};
 const release=acquire(ws);
 let stage,submitted;
 try{
  stage=mkdtempSync(join(ws.exports,'.performance-'));
  let edit;
  if(info.route==='cloud'){
   payment(ws,info,key,approval);
   const result=await generateClip(ws,{...cloudInput(job),consent:'SEND_AND_PAY'},progress,key,fetchImpl);
   submitted=result.id;
   const raw=join(stage,'provider.mp4');
   copyFileSync(join(ws.exports,result.id,'movie.mp4'),raw,constants.COPYFILE_EXCL);
   if(await checksum(raw)!==result.qa.hash)throw Error('Provider source changed.');
   edit={raw,clips:[{id:result.id,duration:job.plan.duration}],upscaled:job.plan.resolution==='2160p'};
  }else edit=await localEdit(ws,job,dialogue,stage,progress);
  return await master(ws,job,stage,edit,info,dialogue);
 }catch(error){
  if(submitted)throw Error('Provider clip saved as '+submitted+'. Do not repay. Local verification failed. '+error.message);
  throw error;
 }finally{try{if(stage)rmSync(stage,{recursive:true,force:true})}finally{release()}}
}
