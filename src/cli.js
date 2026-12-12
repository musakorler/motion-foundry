import {readPlan,renderCad} from './cad.js';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {copyFileSync,constants,mkdirSync} from 'node:fs';
import {root} from './runtime.js';
import {workspace,read,parse,schema} from './projects.js';
import {tools,diagnose,hf,hyperEnv} from './runtime.js';
import {plan,loadSeries} from './series.js';
import {produce} from './render.js';
import {shots,shot} from './shots.js';
import {serve} from './server.js';

const [cmd='help',arg,...rest]=process.argv.slice(2);
const ws=workspace(),out=x=>console.log(JSON.stringify(x,null,2));
const project=name=>name?.endsWith('.json')?parse(read(name)):ws.get(name);
const progress=s=>console.error(s);
try{
 switch(cmd){
  case 'studio':{
   const {url}=await serve(ws,Number(process.env.MOTION_PORT||4318));
   console.log('Motion Foundry · '+url+'\nCtrl+C to stop');
   if(!process.argv.includes('--no-open')){
    const [bin,args]=process.platform==='darwin'?['open',[url]]:process.platform==='win32'?['explorer.exe',[url]]:['xdg-open',[url]];
    spawn(bin,args,{stdio:'ignore',windowsHide:true}).on('error',()=>console.log('Open '+url));
   }
   break;
  }
  case 'doctor':{const report=await diagnose();out(report);if(!report.ok)process.exitCode=1;break}
  case 'shots':out(shots(arg));break;
  case 'shot':out(shot(arg));break;
  case 'profiles':out(ws.profiles());break;
  case 'show':out(project(arg));break;
  case 'schema':out(schema());break;
  case 'save':out(ws.save(read(arg)));break;
  case 'cad':out(await renderCad(ws,readPlan(arg,rest),progress));break;
  case 'render':out(await produce(ws,project(arg),progress));break;
  case 'history':out(ws.history());break;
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
   console.log('npm run mf -- studio | doctor | profiles | shots [query] | shot id | schema | show [id] | save file.json | render [id or file.json] | cad file.dxf floors height-m [layer] [units] | cad file.mfplan.json | history | feedback id 1-5 note | init-series | plan | daily | schedule HH:MM | preview export-id');
   if(cmd!=='help')process.exitCode=1;
 }
}catch(e){console.error(e.message);process.exitCode=1}
