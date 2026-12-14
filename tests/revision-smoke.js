// Optional local regression for a synthetic release fixture. No personal projects,
// prompt submissions, network generation, speech synthesis or account setup.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspace,read} from '../src/projects.js';
import {renderBrief} from '../src/chat.js';
import {produce} from '../src/render.js';
import {tools,diagnose} from '../src/runtime.js';
import {checksum,framePassthrough} from '../src/quality.js';

const stage=process.argv[2], dir=process.argv[3];
const hash=b=>createHash('sha256').update(b).digest('hex');
const runtime=tools();
function save(file,data){writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600})}
if(['before','edit','repeat','wide'].includes(stage)){
 const ws=workspace(join(dir,'fixture'));
 const started=performance.now();
 let result;
 if(stage==='before'){
  const brief={mode:'promo',language:'tr',world:'none',aspect:'9:16',duration:4,resolution:'720p',fps:24,
   prompt:'Başlık "Rüzgâr". 0–2 sn rüzgâr. 2–4 sn gün ışığı.',
   promo:{audio:true,points:[
    {kind:'wind',headline:'Rüzgâr',detail:'Hava cepheyi dolaşır.'},
    {kind:'daylight',headline:'Gün ışığı',detail:'Gölge gün içinde yer değiştirir.'}
   ]}};
  save(join(dir,'brief.json'),brief);
  result=await renderBrief(ws,brief,console.error);
 }else{
  const original=read(join(dir,'before.json'));
  const first=read(join(ws.exports,original.id,'project.json'));
  if(stage==='edit'){
   const p=structuredClone(first);
   const [wind,light]=p.promo.scenes;
   wind.headline='Rüzgârın rotası';
   wind.end+=1;light.start+=1;light.end+=1;p.duration+=1;
   ws.save(p);
  }
  const project=ws.get(first.id);
  if(stage==='wide')[project.width,project.height]=[project.height,project.width];
  result=await produce(ws,project,console.error);
 }
 const {id,qa,file}=result;
 const folder=dirname(file),p=read(join(folder,'project.json'));
 const report=read(join(folder,'report.json')),check=read(join(folder,'hyperframes-check.json'));
 assert.ok(report.passed&&qa.humanReviewRequired&&check.ok&&!check.browserSkipped);
 assert.equal(qa.frames,stage==='before'?96:120);
 assert.ok(qa.sound&&qa.sound.peakDb<0);
 assert.equal(qa.hash,await checksum(file));
 assert.deepEqual([qa.width,qa.height],stage==='wide'?[1280,720]:[720,1280]);
 assert.equal(qa.fps,24);
 assert.ok(existsSync(join(folder,'hyperframes/assets/score.wav')));
 const stats={id,projectHash:hash(JSON.stringify(p)),movieHash:qa.hash,frames:qa.frames,sound:qa.sound,
  wallSeconds:+((performance.now()-started)/1000).toFixed(1),warnings:qa.warnings};
 save(join(dir,stage+'.json'),stats);
 console.log(stage,JSON.stringify(stats));
}else{
 const keep=stage==='--keep',base=mkdtempSync(join(tmpdir(),'MF revizyon '));
 const env={...process.env,HOME:base,USERPROFILE:base,TMPDIR:base,TEMP:base,TMP:base,XDG_CACHE_HOME:base,
  HYPERFRAMES_NO_UPDATE_CHECK:'1',HYPERFRAMES_NO_AUTO_INSTALL:'1',HYPERFRAMES_NO_TELEMETRY:'1',
  HYPERFRAMES_TELEMETRY_DISABLED:'1',DO_NOT_TRACK:'1',npm_config_offline:'true'};
 const exportsDir=join(base,'fixture','exports');
 try{
  if(keep)console.log('QA folder',base);
  const {node,versions,checks,ok}=await diagnose();
  assert.ok(ok);
  const details={node,versions,webgl:checks.webgl,ffmpeg:checks.ffmpeg,ffprobe:checks.ffprobe};
  const stages=['before','edit','repeat','wide'];
  for(const part of stages){
   const job=spawnSync(process.execPath,[import.meta.filename,part,base],{env,stdio:'inherit',timeout:600000});
   assert.equal(job.status,0,part+' failed');
  }
  const frameOptions=await framePassthrough(runtime.ffmpeg);
  function decode(name){
   const {id,movieHash,frames}=read(join(base,name+'.json')),folder=join(exportsDir,id);
   const movie=join(folder,'movie.mp4'),project=read(join(folder,'project.json'));
   assert.equal(hash(readFileSync(movie)),movieHash);
   function media(args){
    const s=spawnSync(runtime.ffmpeg,['-hide_banner','-v','error','-xerror','-nostdin','-i',movie,...args,'pipe:1'],
      {maxBuffer:16*1024*1024,timeout:120000});
    assert.equal(s.status,0,String(s.stderr));
    return s.stdout;
   }
   const video=media(['-an',...frameOptions,'-f','framemd5']).toString().split('\n').filter(x=>x&&!x.startsWith('#'));
   assert.equal(video.length,frames);
   const samples=media(['-vn','-ac','2','-ar','48000','-f','s16le']);
   const small=media(['-an','-vf','scale=90:160:flags=area,format=gray',...frameOptions,'-f','rawvideo']);
   assert.equal(small.length,frames*90*160);
   return {project,movieHash,video:hash(video.join('\n')),audio:hash(samples),small};
  }
  const [a,b,c,d]=stages.map(decode);
  assert.deepEqual(b.project,c.project);
  assert.deepEqual({...b.project,width:1280,height:720},d.project);
  const [prev1,prev2]=a.project.promo.scenes,[next1,next2]=b.project.promo.scenes;
  assert.deepEqual({...prev1,headline:'Rüzgârın rotası',end:3},next1);
  assert.deepEqual({...prev2,start:3,end:5},next2);
  assert.deepEqual({...a.project,duration:5,promo:b.project.promo},b.project);
  const changes=[];
  for(let i=0;i<48;i++){
   let delta=0;
   for(let k=0;k<90*160;k++)delta+=Math.abs(a.small[(48+i)*90*160+k]-b.small[(72+i)*90*160+k]);
   changes.push(delta/(90*160));
  }
  const summary={details,comparedFrames:changes.length,scene2MeanAbsDifference:changes.reduce((s,x)=>s+x)/changes.length,
   scene2MaxFrameMean:Math.max(...changes),sameMovie:b.movieHash===c.movieHash,
   sameDecodedPicture:b.video===c.video,sameDecodedAudio:b.audio===c.audio,manualReviewRequired:true};
  console.log(summary);
  save(join(base,'checks.json'),summary);
  assert.notEqual(a.video,b.video);
  assert.ok(summary.sameDecodedPicture&&summary.sameDecodedAudio,'Same-host decoded result drifted. Review before release.');
 }finally{if(!keep)rmSync(base,{recursive:true,force:true,maxRetries:3})}
}
