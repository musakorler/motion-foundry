import {transcribeExport,transcriptionSchema,draftNarration,narrationSchema} from './speech.js';
import {productionOptions} from './capacity.js';
import {renderRealism,createPavilion,realismSchema,pavilionSchema} from './realism.js';
import {editSchema,editExport} from './edit-export.js';
import {finishSchema,finishMovie} from './finish.js';
import {maxFinishBytes,saveFinishAudio} from './finish-audio.js';
import {videoTools} from './video-tools.js';
import {mixNarration,measureLoudness,exportCaptions,mixSchema,captionsSchema,meterSchema} from './audio-post.js';
import {performanceTerminal} from './performance-terminal.js';
import {performanceStatus,perform} from './performance.js';
import {lipSyncStatus,renderLipSync,checkLipSyncClip} from './lip-sync.js';
import {cutVoiceStem,renderVoiceCastFile,voiceCastStatus} from './voice-cast.js';
import {compareBrief} from './conform.js';
import {repairShots} from './shot-repair.js';
import {reviews} from './tool-review.js';
import {preflightBrief} from './preflight.js';
import {localModels,generateLocal} from './local-video.js';
import {modelFiles} from './weights.js';
import {renderDialogueFile} from './dialogue.js';
import {reviewVision} from './vision.js';
import {inspectRig,preflightCinema} from './cinematic.js';
import {cinemaGuide} from './director.js';
import {assembleClips,chatHistory,renderBrief} from './chat.js';
import {compareStories,listStories,library,readStory,saveStory,renderStory,importStory,episodeSchema} from './stories.js';
import {z} from 'zod';
import {importProduction,listProductions,inspectProduction,verifyProduction,restoreProduction} from './production-archive.js';
import {sampleFilm,cinemaSchema,openCinema,renderCinema} from './cinematic.js';
import {reviewShots} from './shot-review.js';
import {readPlan,renderCad} from './cad.js';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {copyFileSync,constants,mkdirSync,readFileSync,statSync} from 'node:fs';
import {root} from './runtime.js';
import {workspace,read,parse,schema} from './projects.js';
import {tools,diagnose,hf,hyperEnv} from './runtime.js';
import {plan,loadSeries} from './series.js';
import {produce} from './render.js';
import {shots,shot} from './shots.js';
import {startStudio} from '../scripts/studio-port.js';

const [cmd='help',arg,...rest]=process.argv.slice(2);
// Keep the optional Studio key out of child processes (browser, codecs, render engines).
const falKey=cmd==='performance'||cmd==='performance-status'?process.env.MOTION_FAL_KEY:undefined;
const providerKey=cmd==='studio'?{
 MOTION_GEMINI_KEY:process.env.MOTION_GEMINI_KEY,MOTION_FAL_KEY:process.env.MOTION_FAL_KEY
}:undefined;
delete process.env.MOTION_FAL_KEY;
delete process.env.MOTION_GEMINI_KEY;
const ws=workspace(),out=x=>console.log(JSON.stringify(x,null,2));
const project=name=>name?.endsWith('.json')?parse(read(name)):ws.get(name);
const progress=s=>console.error(s);
const review=reviews(ws,{persistent:true});
async function confirm(action,data,execute){
 let id;
 if(rest.length){
  if(rest.length!==2||rest[0]!=='--approve-tools'||!/^[a-f0-9]{32}$/.test(rest[1]))throw Error('Expected --approve-tools REVIEW_ID');
  id=rest[1];
 }
 const result=await review.run(action,data,id,execute);
 out(result);
 if(result?.toolPlan&&!result.toolPlan.canProceed)process.exitCode=2;
}
try{
 switch(cmd){
  case 'studio':{
   const {serve}=await import('./server.js');
   const {url:base}=await startStudio(port=>serve(ws,port,providerKey),process.env.MOTION_PORT);
   const url=process.argv.includes('--promo')?base+'?mode=promo':base;
   console.log('Motion Foundry · '+url+'\nCtrl+C to stop');
   if(!process.argv.includes('--no-open')){
    const [bin,args]=process.platform==='darwin'?['open',[url]]:process.platform==='win32'?['explorer.exe',[url]]:['xdg-open',[url]];
    spawn(bin,args,{stdio:'ignore',windowsHide:true}).on('error',()=>console.log('Open '+url));
   }
   break;
  }
  case 'realism':case 'pavilion-blend':case 'edit-export':case 'finish-movie':{
   const [action,schema,fn]={
    realism:['render_realism',realismSchema,renderRealism],
    'pavilion-blend':['create_pavilion',pavilionSchema,createPavilion],
    'edit-export':['edit_export',editSchema,editExport],
    'finish-movie':['finish_movie',finishSchema,finishMovie]
   }[cmd];
   await confirm(action,schema.parse(read(arg)),data=>fn(ws,data,progress));break;
  }
  case 'benchmark':{
   if(arg||rest.length)throw Error('Use benchmark without arguments.');
   const {benchmark}=await import('./benchmark.js');
   out(await benchmark(ws));break;
  }
  case 'doctor':{const report=await diagnose();out(report);if(!report.ok)process.exitCode=1;break}
  case 'cloud-notebook':{
   if(!arg||rest.length)throw Error('Use cloud-notebook settings.json > movie.ipynb');
   const {cloudNotebook}=await import('./cloud-notebook.js');
   out(cloudNotebook(read(arg)).notebook);break;
  }
  case 'video-tools':out(videoTools(arg?read(arg):{}));break;
  case 'shots':out(shots(arg));break;
  case 'shot':out(shot(arg));break;
  case 'production-import':{
   if(!arg||!rest[0]||rest.length>2)throw Error('Use production-import directory "Title" [movie.mp4]');
   out(await importProduction(ws,{source:arg,title:rest[0],movie:rest[1]}));break;
  }
  case 'productions':out(listProductions(ws));break;
  case 'production-show':out(inspectProduction(ws,arg));break;
  case 'production-verify':out(await verifyProduction(ws,arg));break;
  case 'production-restore':out(await restoreProduction(ws,arg,rest[0]));break;
  case 'cinema-example':out(sampleFilm());break;
  case 'cinema-schema':out(z.toJSONSchema(cinemaSchema));break;
  case 'cinema-check':{
   const report=compareBrief(ws,read(arg),rest[0]?read(rest[0]):undefined);
   out(report);if(report.settingsMatch===false)process.exitCode=2;break;
  }
  case 'cinema-open':out(openCinema(ws,arg));break;
  case 'cinema-shot':
  case 'cinema-render':{
   const data={scene:read(arg)};
   if(cmd==='cinema-shot'){
    data.onlyShot=Number(rest.shift());
    if(!Number.isInteger(data.onlyShot)||data.onlyShot<1)throw Error('Choose a shot.');
   }
   await confirm('render_cinema',data,d=>renderCinema(ws,d.scene,progress,d.onlyShot));break;
  }
  case 'repair':await confirm('repair_shots',read(arg),d=>repairShots(ws,d,progress));break;
  case 'shot-review':{
   if(!arg||!rest.length)throw Error('Use shot-review movie.mp4 4 8 12 ... end-in-seconds');
   out(await reviewShots(arg,rest.map(Number),tools()));break;
  }
  case 'profiles':out(ws.profiles());break;
  case 'show':out(project(arg));break;
  case 'schema':out(schema());break;
  case 'save':out(ws.save(read(arg)));break;
  case 'stories':out(listStories(ws));break;
  case 'brief':{
   if(rest.length&&!(rest.length===1&&rest[0]==='--host-tools'))throw Error('Use brief file.json [--host-tools < names.json]');
   out(await review.brief(read(arg),undefined,rest.length?JSON.parse(readFileSync(0,'utf8')):undefined));break;
  }
  case 'review-connector':{
   if(arg!=='-'||(rest.length&&!(rest[0]==='--approve-tools'&&rest[2]==='--allow-transfer'&&
      (rest.length===3||rest.length===4&&rest[3]==='--allow-charge'))))
    throw Error('Use review-connector - [--approve-tools ID --allow-transfer [--allow-charge]]');
   const grant=rest.length?{approvedReview:rest[1],allowTransfer:true,...(rest[3]?{allowCharge:true}:{})}:{};
   const result=review.connector(JSON.parse(readFileSync(0,'utf8')),grant);
   out(result);if(result.status==='blocked')process.exitCode=2;break;
  }
  case 'preflight':{
   const data=read(arg);
   const result=await preflightBrief(ws,data.brief?data:{brief:data,scene:rest[0]?read(rest[0]):undefined});
   out(result);if(result.status==='blocked')process.exitCode=2;break;
  }
  case 'performance-status':{
   const status=await performanceStatus();status.cloud.configured=!!falKey?.trim();out(status);break;
  }
  case 'performance':{
   if(!arg)throw Error('Use performance project.json [--mode auto|local|cloud] [--dialogue id] [--interactive | --render | --audit file.mp4 | --send-and-pay code]');
   let interactive=false;
   const options={key:falKey,progress},flags=new Map([['--mode','mode'],['--dialogue','dialogue'],['--audit','audit'],['--send-and-pay','approval']]);
   while(rest.length){
    const flag=rest.shift();
    if(flag==='--interactive'&&!interactive){interactive=true;continue}
    if(flag==='--render'&&!options.render){options.render=true;continue}
    const name=flags.get(flag);
    if(!name||name in options||!rest[0]||rest[0].startsWith('--'))throw Error('Check production flags. No request sent.');
    options[name]=rest.shift();
   }
   const result=await (interactive?performanceTerminal:perform)(ws,arg,options);
   out(result);if(result.status==='blocked'||options.render&&!result.rendered)process.exitCode=2;
   break;
  }
  case 'transcribe':await confirm('transcribe_export',transcriptionSchema.parse(read(arg)),d=>transcribeExport(ws,d));break;
  case 'draft-narration':await confirm('draft_narration',narrationSchema.parse(read(arg)),d=>draftNarration(ws,d));break;
  case 'finish-audio':{
   if(!arg||rest.length)throw Error('Use finish-audio recording.wav');
   const info=statSync(arg);
   if(!info.isFile()||info.size>maxFinishBytes)throw Error('Choose a regular WAV file up to 12 MiB.');
   out(saveFinishAudio(ws,readFileSync(arg)));break;
  }
  case 'mix-narration':await confirm('mix_narration',mixSchema.parse(read(arg)),d=>mixNarration(ws,d));break;
  case 'loudness':out(await measureLoudness(ws,meterSchema.parse({id:arg})));break;
  case 'captions':await confirm('export_captions',captionsSchema.parse(read(arg)),d=>exportCaptions(ws,d));break;
  case 'voice-cast':if(arg)await confirm('render_voice_cast',read(arg),()=>renderVoiceCastFile(ws,arg));else out(await voiceCastStatus());break;
  case 'voice-stem':out(await cutVoiceStem(ws,arg,rest[0],Number(rest[1]),Number(rest[2])));break;
  case 'lip-model':out(lipSyncStatus());break;
  case 'lip-check':out(await checkLipSyncClip(arg,rest[0]));break;
  case 'lip-sync':out(await renderLipSync(ws,arg,rest[0],rest.length===2&&rest[1]==='--authorized'));break;
  case 'capacity':out(await productionOptions(ws));break;
  case 'models':out(await localModels(ws));break;
  case 'model-files':{
   if(!arg||!rest[0]||!['fp8','fp16'].includes(rest[1])||rest.length>3||(rest[2]&&rest[2]!=='--download'))
    throw Error('Use model-files wan-1.3b|wan-14b|wan-2.2-5b|wan-2.2-a14b ComfyUI/models fp16|fp8 [--download]');
   const result=await modelFiles(arg,rest[0],rest[1],rest[2]==='--download');
   out(result);if(!result.verified)process.exitCode=2;break;
  }
  case 'local-clip':await confirm('generate_local_clip',read(arg),d=>generateLocal(ws,d,progress));break;
  case 'dialogue':await confirm('render_dialogue',read(arg),()=>renderDialogueFile(ws,arg));break;
  case 'rig':out(await inspectRig(ws,arg,rest[0]));break;
  case 'rig-check':out(await preflightCinema(ws,read(arg)));break;
  case 'vision':out(await reviewVision(arg,rest[0]?read(rest[0]):{}));break;
  case 'render-brief':
  case 'assemble':{
   if(!arg)throw Error('Use node src/cli.js '+cmd+' file.json [--approve-tools REVIEW_ID]');
   const run=cmd==='render-brief'?renderBrief:assembleClips;
   await confirm(cmd==='render-brief'?'render_brief':'assemble_clips',read(arg),d=>run(ws,d,progress));break;
  }
  case 'cinema':out(cinemaGuide({language:arg==='tr'?'tr':'en',id:rest[0]}));break;
  case 'story-schema':out(z.toJSONSchema(episodeSchema));break;
  case 'story-compare':out(compareStories(ws,{base:{id:arg,revision:rest[0]},next:{id:rest[1],revision:rest[2]}}));break;
  case 'story-open':out(readStory(ws,arg,rest[0]));break;
  case 'story-save':out(saveStory(ws,read(arg)));break;
  case 'story-import':out(importStory(ws,read(arg)));break;
  case 'story-demo':{
   if(!['1','2'].includes(arg))throw Error('Choose example 1 or 2');
   const {id,revision}=saveStory(ws,library(ws).samples[Number(arg)-1]);
   out({id,revision,render:await renderStory(ws,{id,revision},progress)});break;
  }
  case 'story-render':await confirm('render_story',{id:arg,revision:rest.shift()},d=>renderStory(ws,d,progress));break;
  case 'cad':{
   const n=rest.indexOf('--approve-tools');
   const input=readPlan(arg,rest.splice(0,n<0?rest.length:n));
   await confirm('render_massing',input,d=>renderCad(ws,d,progress));break;
  }
  case 'render':await confirm('render_project',{project:project(arg)},d=>produce(ws,d.project,progress));break;
  case 'history':out(chatHistory(ws));break;
  case 'feedback':out(ws.feedback(arg,Number(rest[0]),rest.slice(1).join(' ')));break;
  case 'init-series':{
   const folder=join(ws.projectDir,'series');mkdirSync(folder,{recursive:true});
   const file=join(folder,'queue.json');
   copyFileSync(join(root,'examples/series.json'),file,constants.COPYFILE_EXCL);out({file});break;
  }
  case 'plan':out(plan(ws,loadSeries(ws)));break;
  case 'daily':out(await produce(ws,null,progress,true));break;
  case 'schedule':{
   if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(arg||''))throw Error('Use schedule HH:MM');
   let busy=false,day='';
   async function tick(){
    if(busy)return;
    busy=true;
    try{
     const cfg=loadSeries(ws);
     const clock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:cfg.timezone,hourCycle:'h23'}).format(new Date());
     if(clock===arg){
      const next=plan(ws,cfg);
      if(day!==next.day){out(await produce(ws,null,progress,true));day=next.day}
     }
    }catch(e){console.error(e.message)}finally{busy=false}
   }
   console.log('Daily at '+arg+' · '+loadSeries(ws).timezone+' · Keep this process running.');
   await tick();setInterval(tick,20000);break;
  }
  case 'preview':{
   if(!ws.history().some(h=>h.id===arg&&h.engine==='hyperframes'))throw Error('Choose a HyperFrames export ID from history.');
   const cp=spawn(process.execPath,[hf,'preview','--foreground'],{cwd:join(ws.exports,arg,'hyperframes'),stdio:'inherit',env:hyperEnv(tools())});
   cp.on('exit',n=>{process.exitCode=n??1});break;
  }
  default:
   console.log('For tool review, first run the production command without flags. After user approval repeat unchanged with --approve-tools REVIEW_ID.');
   console.log('npm run mf -- studio | realism settings.json | pavilion-blend settings.json | edit-export edit.json | performance-status | performance project.json [--mode auto|local|cloud] [--dialogue id] [--interactive | --render | --audit movie.mp4 | --send-and-pay code] | transcribe clip.json | draft-narration line.json | finish-audio recording.wav | finish-movie finish.json | mix-narration file.json | loudness export-id | captions file.json | voice-cast [file.json] | voice-stem id actor first end | lip-model | lip-check shot.mp4 dry.wav | lip-sync shot.mp4 dry.wav --authorized | preflight brief.json [scene.json] | cloud-notebook settings.json > movie.ipynb | capacity | benchmark | models | model-files model directory encoder [--download] | local-clip clip.json |  dialogue lines.json | rig archive-id actor.glb | rig-check scene.json | vision movie.mp4 [options.json] | cinema-example | cinema-schema | cinema-check scene.json [brief.json] | cinema-render scene.json | cinema-shot scene.json shot-number | cinema-open export-id | production-import folder title [movie.mp4] | productions | production-show id | production-verify id | production-restore id new-folder | shot-review movie.mp4 cut-ends... | repair edit.json | brief file.json [--host-tools] | review-connector - [--approve-tools ID --allow-transfer [--allow-charge]] | render-brief brief.json | assemble clips.json | cinema [en|tr] [id] | doctor | profiles | video-tools [file.json] | shots [query] | shot id | schema | show [id] | save file.json | render [id or file.json] | cad file.dxf floors height-m [layer] [units] | cad file.mfplan.json | stories | story-schema | story-compare id revision id revision | story-open id revision | story-save episode.json | story-import file.mfstory.json | story-demo 1|2 | story-render id revision | history | feedback id 1-5 note | init-series | plan | daily | schedule HH:MM | preview export-id');
   if(cmd!=='help')process.exitCode=1;
 }
}catch(e){console.error(e.message);process.exitCode=1}
