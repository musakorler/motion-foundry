// End-to-end, offline portrait graphics test. Measure the encoded animation
// separately from the headline so an animated title over a still cannot pass.
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {renderBrief} from '../src/chat.js';
import {workspace,read} from '../src/projects.js';
import {framePassthrough} from '../src/quality.js';
import {tools,run} from '../src/runtime.js';

const {ffmpeg,ffprobe,engines}=tools();
assert.ok(engines.hyperframes,'Local HyperFrames, Chrome, FFmpeg and FFprobe required');
const base=mkdtempSync(join(tmpdir(),'Promo native '));
const guard=registerHooks({resolve(id,context,next){
 const module=next(id,context);
 assert.doesNotMatch(module.url,/\/engines\/three\/index\.js$/,'Native diagrams must not start the 3D engine');
 return module;
}});

async function decode(file,args){
 const {stdout}=await run(ffmpeg,['-v','error','-xerror','-nostdin','-i',file,...args,'pipe:1'],
  {encoding:'buffer',timeout:60000,maxBuffer:8*1024*1024});
 return stdout;
}

async function picture(file){
 const frames=await decode(file,['-an','-vf','scale=180:320:flags=area,format=gray',
  ...await framePassthrough(ffmpeg),'-f','rawvideo']);
 const stride=180*320;
 assert.equal(frames.length,96*stride);
 const region=(frame,first,last)=>frames.subarray(frame*stride+180*first,frame*stride+180*last);
 const art=frame=>region(frame,150,302);
 function changes(a,b){
  let count=0;
  for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>18)count++;
  return count;
 }
 for(const [label,first] of [['wind',0],['daylight',48]]){
  const title=region(first+24,26,120);
  assert.ok(title.filter(x=>x<130).length>175,label+' headline missing');
  // The title entry has finished after 0.83 s. Sample the last second
  // at regular intervals and require persistent, non-trivial diagram motion.
  const motion=[24,30,36].map(i=>changes(art(first+i),art(first+i+6)));
  console.log(label,'changed pixels in diagram at 250 ms intervals',motion);
  assert.ok(motion.every(n=>n>35),label+' stopped moving');
 }
 const cut=changes(art(24),art(72));
 console.log('Changed diagram pixels between scenes',cut);
 assert.ok(cut>1800,'The two diagrams should be visually distinct');
}

async function audio(file){
 const pcm=await decode(file,['-vn','-t','4','-f','s16le']);
 assert.equal(pcm.length,4*48000*4);
 for(const first of [0,2])for(const ch of [0,1]){
  let energy=0;
  for(let i=first*48000;i<(first+2)*48000;i++)energy+=(pcm.readInt16LE(4*i+2*ch)/32768)**2;
  assert.ok(energy/96000>1e-5,'Missing score at '+first+'s, channel '+ch);
 }
}

try{
 Object.assign(process.env,{TMPDIR:base,TEMP:base,TMP:base,HOME:base,USERPROFILE:base,
  XDG_CACHE_HOME:base,HYPERFRAMES_NO_UPDATE_CHECK:'1',HYPERFRAMES_NO_AUTO_INSTALL:'1',
  HYPERFRAMES_NO_TELEMETRY:'1',DO_NOT_TRACK:'1',npm_config_offline:'true'});
 const ws=workspace(join(base,'workspace'));
 const result=await renderBrief(ws,{mode:'promo',language:'tr',world:'none',aspect:'9:16',
  duration:4,resolution:'720p',fps:24,prompt:'Başlık "Rüzgâr". 0–2 sn rüzgâr. 2–4 sn gün ışığı.',
  promo:{audio:true,points:[
   {kind:'wind',headline:'Rüzgâr',detail:'Hava cepheyi dolaşır.'},
   {kind:'daylight',headline:'Gün ışığı',detail:'Gölge gün içinde yer değiştirir.'}
  ]}},stage=>console.log(stage));
 const {project,qa,passed}=read(result.report);
 assert.ok(passed&&result.ok&&result.humanReviewRequired);
 assert.equal(project.engine,'hyperframes');
 assert.equal(project.promo.footage,undefined);
 assert.deepEqual(project.promo.scenes.map(s=>[s.kind,s.start,s.end]),[['wind',0,2],['daylight',2,4]]);
 assert.deepEqual(qa.reviewFrames,[{kind:'wind',frame:24},{kind:'daylight',frame:72}]);
 const composition=join(dirname(result.file),'hyperframes');
 assert.ok(!existsSync(join(composition,'assets','plate.mp4')));
 assert.ok(!existsSync(join(composition,'assets','three.min.js')));
 assert.doesNotMatch(readFileSync(join(composition,'index.html'),'utf8'),/<video\b/i);
 const probe=await run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',result.file]);
 const {streams,format}=JSON.parse(probe.stdout);
 const v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio');
 assert.deepEqual([v.codec_name,v.width,v.height,v.avg_frame_rate,+v.duration,+format.duration],
  ['h264',720,1280,'24/1',4,4]);
 assert.deepEqual([a.codec_name,+a.sample_rate,a.channels],['aac',48000,2]);
 assert.ok(Math.abs(+a.duration-4)<.04);
 await picture(result.file);
 await audio(result.file);
 console.log('HyperFrames · 720×1280, 96 frames, 4s, stereo AAC, no plate',qa.sound);
}finally{
 guard.deregister();
 rmSync(base,{recursive:true,force:true,maxRetries:3});
}
