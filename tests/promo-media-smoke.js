// Exercise the real archived-media path, including the encoded picture and sound.
// No reference footage, account, Studio session or cloud provider is needed.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderBrief} from '../src/chat.js';
import {importProduction} from '../src/production-archive.js';
import {workspace,read} from '../src/projects.js';
import {tools,run} from '../src/runtime.js';

const {ffmpeg,engines}=tools();
assert.ok(engines.hyperframes,'Local HyperFrames, Chrome, FFmpeg and FFprobe required');
const base=mkdtempSync(join(tmpdir(),'Promo media '));
const title='Renk ve hareket',tone=997;
const guard=registerHooks({resolve(id,context,next){
 const module=next(id,context);
 assert.doesNotMatch(module.url,/\/engines\/three\/index\.js$/,'Archived video must bypass the 3D renderer');
 return module;
}});
const ff=async args=>(await run(ffmpeg,['-v','error','-nostdin',...args],
 {timeout:60000,encoding:'buffer',maxBuffer:4*1024*1024})).stdout;

async function picture(file,time){
 const rgb=await ff(['-ss',time,'-i',file,'-frames:v','1','-vf','scale=640:360:flags=area',
  '-pix_fmt','rgb24','-f','rawvideo','pipe:1']);
 assert.equal(rgb.length,640*360*3);
 return rgb;
}

async function checkTone(file){
 // Measure the energy at the source frequency after loudness adjustment and AAC.
 const samples=await ff(['-ss','0.5','-i',file,'-t','2','-vn','-ac','1','-ar','48000','-f','f32le','pipe:1']);
 assert.equal(samples.length,96000*4);
 let energy=0,re=0,im=0;
 for(let i=0;i<96000;i++){
  const value=samples.readFloatLE(i*4),phase=2*Math.PI*tone*i/48000;
  re+=value*Math.cos(phase);im+=value*Math.sin(phase);energy+=value*value;
 }
 const fraction=2*(re*re+im*im)/(96000*energy);
 assert.ok(fraction>.95,'Source tone missing or replaced by a score: '+fraction);
 return fraction;
}

try{
 Object.assign(process.env,{TMPDIR:base,TEMP:base,TMP:base,HOME:base,USERPROFILE:base,
  XDG_CACHE_HOME:base,HYPERFRAMES_NO_UPDATE_CHECK:'1',HYPERFRAMES_NO_AUTO_INSTALL:'1',
  HYPERFRAMES_NO_TELEMETRY:'1',DO_NOT_TRACK:'1',npm_config_offline:'true'});
 const ws=workspace(join(base,'workspace')),source=join(base,'fixture'),movie=join(base,'source.mp4');
 mkdirSync(source);
 // A dark, empty band isolates the drawn letters. The top-right patch changes
 // colour halfway through so a single repeated frame cannot pass this test.
 const pattern="testsrc2=size=1280x720:rate=24:duration=3,drawbox=y=400:w=1280:h=320:c=black:t=fill,"+
  "drawbox=x=880:y=0:w=400:h=280:c=cyan:t=fill,drawbox=x=880:y=0:w=400:h=280:c=red:t=fill:enable='gte(t,1.5)'";
 writeFileSync(join(source,'pattern.txt'),pattern);
 await ff(['-f','lavfi','-i',pattern,'-f','lavfi','-i','sine=frequency='+tone+':sample_rate=48000:duration=3',
  '-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-ac','2',movie]);
 const {id}=await importProduction(ws,{title:'Synthetic calibration clip',source,movie});
 const result=await renderBrief(ws,{mode:'promo',world:'none',language:'tr',aspect:'16:9',
  resolution:'720p',duration:3,fps:24,prompt:'Başlık "'+title+'".',
  promo:{footage:id,sourceAudio:true}},stage=>console.log(stage));
 const {project,qa,passed}=read(result.report);
 assert.ok(passed&&result.ok&&result.humanReviewRequired);
 assert.equal(project.engine,'hyperframes');
 assert.equal(project.promo.footage,id);
 assert.equal(project.promo.sourceAudio,true);
 assert.deepEqual(project.promo.scenes.map(s=>[s.kind,s.headline]),[['footage',title]]);
 assert.deepEqual([qa.width,qa.height,qa.fps,qa.frames],[1280,720,24,72]);
 const fraction=await checkTone(result.file);
 console.log('Source audio',tone,'Hz, energy fraction',fraction.toFixed(4));
 for(const time of ['1','2']){
  const a=await picture(movie,time),b=await picture(result.file,time);
  let error=0,letters=0;
  const top=640*175*3;
  for(let i=0;i<top;i++)error+=Math.abs(a[i]-b[i]);
  for(let y=280;y<330;y++)for(let x=35;x<308;x++){
   const k=(y*640+x)*3;
   if(Math.min(b[k],b[k+1],b[k+2])>185)letters++;
  }
  console.log(time+'s: mean RGB error', (error/top).toFixed(2),'caption pixels',letters);
  assert.ok(error/top<12,'The moving source is missing or obscured at '+time+'s');
  assert.ok(letters>300&&letters<4800,'The title is missing or obscured at '+time+'s');
 }
 console.log('HyperFrames · archived picture, caption and source sound verified');
}finally{
 guard.deregister();
 rmSync(base,{recursive:true,force:true,maxRetries:3});
}
