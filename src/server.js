import {speechOptions} from './speech-config.js';
import {transcribeExport,transcriptionSchema,draftNarration,narrationSchema} from './speech.js';
import {studioAudio,maxFinishBytes} from './finish-audio.js';
import {finishMovie} from './finish.js';
import {productionOptions} from './capacity.js';
import {createPavilion,renderRealism} from './realism.js';
import {videoTools} from './video-tools.js';
import {compareStories,library,saveStory,readStory,importStory,renderStory} from './stories.js';
import {getWorld,createWorld} from './worlds.js';
import {renderCad} from './cad.js';
import {models,checkAccess,generateClip,validateBatch} from './providers.js';
import {localModels,generateLocal,localClipSchema} from './local-video.js';
import {needsPerformance} from '../studio/wan-route.js';
import {assemble,checkSources,maxSourceSeconds} from './assembly.js';
import http from 'node:http';
import {build} from 'esbuild';
import {randomBytes} from 'node:crypto';
import {createReadStream,statSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tools,root} from './runtime.js';
import {bundle} from '../engines/three/index.js';
import {reviews} from './tool-review.js';
import {validate} from './projects.js';
import {importProduction,verifyProductionMovie} from './production-archive.js';
import {validateSource} from './promo-schema.js';
import {mkdirSync,writeFileSync} from 'node:fs';
import {guide} from './director.js';
import {editFilm,convertFilm,filmSettings} from './film.js';
import {createWriteStream,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {produce,acquire,interruptedExport,recoverExport} from './render.js';

import {deliveries as listDeliveries,exportName as take} from './deliveries.js';
const deliveries=ws=>Array.from(listDeliveries(ws,{limit:60}));
async function upload(ws,req,progress,promo=false){
 const ext=promo?'mp4':req.headers['x-motion-ext'];
 const len=Number(req.headers['content-length']);
 if(!['mp4','mov','webm'].includes(ext)||!Number.isSafeInteger(len)||len<16||len>512*1024*1024)
  throw Error('Use an MP4, MOV or WebM file up to 512 MiB.');
 const settings=promo?null:filmSettings.parse(JSON.parse(decodeURIComponent(req.headers['x-motion-edit']||'')));
 const tmp=mkdtempSync(join(ws.state,'clip-'));
 try{
  const file=join(tmp,'input.'+ext);
  progress('Import');
  await pipeline(req,createWriteStream(file,{flags:'wx',mode:0o600}));
  if(statSync(file).size!==len)throw Error('Incomplete video');
  if(promo){
   // Only the selected media bytes and a fixed description enter the archive.
   const source=join(tmp,'source');
   mkdirSync(source);
   writeFileSync(join(source,'source.txt'),'Local Motion Foundry promo video');
   const {id,movie}=await importProduction(ws,{source,title:'Promo · MP4',movie:file});
   const {width,height,duration,audio}=movie;
   return {id,width,height,duration,audio};
  }
  return await editFilm(ws,file,settings,progress);
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
function stream(file,req,res,type){
 const {size}=statSync(file);
 res.setHeader('Content-Type',type);
 res.setHeader('Accept-Ranges','bytes');
 let start=0,end=size-1;
 if(req.headers.range){
  const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  const suffix=match&&!match[1];
  if(suffix)start=match[2]?Math.max(0,size-Number(match[2])):NaN;
  else{start=Number(match?.[1]);end=match?.[2]?Math.min(end,Number(match[2])):end}
  if(!match||!(start<=end)||suffix&&!Number(match[2])){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
  res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
 }
 res.setHeader('Content-Length',end-start+1);
 if(req.method==='HEAD'){res.end();return}
 const data=createReadStream(file,{start,end});
 res.on('close',()=>data.destroy());
 data.on('error',e=>res.destroy(e)).pipe(res);
}
export async function serve(ws,port=4318,providerKey){
 const keys=typeof providerKey==='string'?{MOTION_GEMINI_KEY:providerKey}:providerKey||{};
 const available=models.map(m=>({...m,configured:Boolean(keys[m.env]?.trim())}));
 const review=reviews(ws);
 const token=randomBytes(32).toString('hex');
 let js,promoArt,realismArt;
 let busy=false,stage='';
 const allowed=new Map([['/',['welcome.html','text/html']],['/studio',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]]);
 allowed.set('/cad',['cad.html','text/html']);
 allowed.set('/cad.js',['cad.js','text/javascript']);
 allowed.set('/cad.css',['cad.css','text/css']);
 allowed.set('/promo-preview.js',['promo-preview.js','text/javascript']);
 for(const name of ['cloud.html','cloud.css','cloud.js','finish.html','finish.css','finish.js','realism.html','realism.css','realism.js','video-tools.html','video-tools.css','video-tools.js','stories.html','stories.css','stories.js','cut.js','cut.css','film.html','film.css','film.js','welcome.js','welcome.css','board.js','board.css','production.js','wan-route.js']){
  const type={html:'text/html',css:'text/css',js:'text/javascript'}[name.split('.')[1]];
  allowed.set(name.endsWith('.html')?'/'+name.slice(0,-5):'/'+name,[name,type]);
 }
 const server=http.createServer(async(req,res)=>{
  const json=(data,code=200)=>{
   res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));
  };
  const host='127.0.0.1:'+server.address().port;
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy',"camera=(), geolocation=(), payment=(), usb=(), microphone="+(req.url==='/'?'(self)':'()'));
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'");
  // An external app can open the static landing page in a top-level tab.
  // A navigation never grants cross-origin access to sessions, media or APIs.
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  const landing=req.method==='GET'&&req.url==='/'&&req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document';
  if(req.headers.host!==host || (!landing&&((req.headers.origin && req.headers.origin!=='http://'+host) ||
    ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))))return json({error:'Local requests only'},403);
  try{
   const path=req.url.split('?')[0];
   if(req.method==='GET'||req.method==='HEAD'){
    if(path==='/kepler.jpg'||path==='/winter.jpg')return stream(join(root,'studio',path.slice(1)),req,res,'image/jpeg');
    if(path==='/api/session')return json({token,speech:speechOptions(),blender:!!tools().blender,cloud:available.some(m=>m.configured),models:available,maxSourceSeconds});
    if(path==='/api/cinema')return json(guide);
    if(path==='/api/deliveries')return json(deliveries(ws));
    if(path==='/api/library')return json({...library(ws),token});
    if(path==='/story-engine.js'){
     const source=await bundle(true);
     res.setHeader('Content-Type','text/javascript');res.end(source);return;
    }
    const worldId=/^\/api\/world\/([a-f0-9]{64})$/.exec(path);
    if(worldId)return json(getWorld(ws,worldId[1]));
    const ref=/^\/api\/story\/([a-z][a-z0-9-]{0,39})\/([a-f0-9]{64})$/.exec(path);
    if(ref)return json(readStory(ws,ref[1],ref[2]));
    if(path==='/api/state')return json({active:existsSync(join(ws.state,'active.json')),project:ws.get(),profiles:ws.profiles(),engines:tools().engines,history:ws.history(),token});
    if(path==='/sample.dxf')return stream(join(root,'examples/footprint.dxf'),req,res,'text/plain');
    if(path==='/api/status')return json({busy,stage,...(!busy&&{interruption:interruptedExport(ws)})});
    if(path==='/finish-presets.js')return stream(join(root,'src','finish-presets.js'),req,res,'text/javascript');
    if(path==='/realism-art.js'){
     realismArt??=(await build({entryPoints:[join(root,'engines/realism-player.js')],
      bundle:true,format:'esm',minify:true,write:false,legalComments:'inline'})).outputFiles[0].contents;
     res.setHeader('Content-Type','text/javascript');res.end(realismArt);return;
    }
    if(path==='/promo-art.js'){
     promoArt??=(await build({entryPoints:[join(root,'engines/visual/promo-3d.js')],
      bundle:true,format:'esm',minify:true,write:false,legalComments:'inline'})).outputFiles[0].contents;
     res.setHeader('Content-Type','text/javascript');res.end(promoArt);return;
    }
    if(path==='/scene.js'){js??=await bundle();res.setHeader('Content-Type','text/javascript');res.end(js);return}
    if(allowed.has(path)){
     const [file,type]=allowed.get(path);
     res.setHeader('Content-Type',type+'; charset=utf-8');
     res.end(readFileSync(join(root,'studio',file)));return;
    }
    const blend=/^\/exports\/(\d{8}T\d{9}Z-pavilion-[a-f0-9]{8})\/scene\.blend$/.exec(path);
    if(blend){
     res.setHeader('Content-Disposition','attachment; filename="pavilion.blend"');
     return stream(join(ws.exports,blend[1],'scene.blend'),req,res,'application/octet-stream');
    }
    const subtitles=/^\/exports\/(\d{8}T\d{9}Z-[a-z][a-z0-9-]+)\/captions\.(srt|vtt)$/.exec(path);
    if(subtitles){
     const ext=subtitles[2];
     return stream(join(ws.exports,subtitles[1],'captions.'+ext),req,res,ext==='vtt'?'text/vtt; charset=utf-8':'application/x-subrip; charset=utf-8');
    }
    const match=/^\/exports\/(\d{8}T\d{9}Z-[a-z][a-z0-9-]+)\/(movie\.(?:mp4|webm|mov)|cover\.jpg|report\.json)$/.exec(path);
    if(match) return stream(join(ws.exports,match[1],match[2]),req,res,{'movie.mp4':'video/mp4','movie.mov':'video/quicktime','movie.webm':'video/webm','cover.jpg':'image/jpeg','report.json':'application/json'}[match[2]]);
   }
   if(req.method==='POST'){
    if(req.headers['x-motion-token']!==token)return json({error:'Refresh this Studio window.'},403);
    const progress=s=>{stage=s};
    const locked=async fn=>{
     if(busy)return json({error:'An export is running'},409);
     const release=acquire(ws);
     busy=true;
     try{return json(await fn())}
     finally{busy=false;stage='';release()}
    };
    if(path.startsWith('/api/finish')&&req.headers['x-motion-key']!==undefined)
     return json({error:'Do not send a provider key to local tools.'},400);
    if(path==='/api/finish-audio'){
     if(req.headers['content-type']!=='application/octet-stream')return json({error:'WAV required'},415);
     const size=Number(req.headers['content-length']);
     if(!Number.isSafeInteger(size)||size<46||size>maxFinishBytes)return json({error:'Invalid WAV length'},413);
     const parts=[];
     for await(const chunk of req)parts.push(chunk);
     if(busy)return json({error:'An export is running'},409);
     return json(audio.upload(Buffer.concat(parts)));
    }
    if(path==='/api/edit-film'&&req.headers['content-type']==='application/octet-stream')return await locked(()=>upload(ws,req,progress));
    if(path==='/api/promo-source'&&req.headers['content-type']==='application/octet-stream')return await locked(()=>upload(ws,req,progress,true));
    if(!req.headers['content-type']?.startsWith('application/json'))return json({error:'JSON required'},415);
    const limit=path==='/api/finish'?768*1024:['/api/brief','/api/promo-review','/api/tool-review','/api/render-approved','/api/render'].includes(path)?256*1024:['/api/generate','/api/validate-batch','/api/world','/api/import-story'].includes(path)?24*1024*1024:path==='/api/story'?2*1024*1024:32768;
    const parts=[];let bytes=0;
    for await(const part of req){
     bytes+=part.length;
     if(bytes>limit)return json({error:'Body too large'},413);
     parts.push(part);
    }
    let data;
    try{data=JSON.parse(Buffer.concat(parts).toString('utf8'))}
    catch{return json({error:'Invalid JSON'},400)}
    if(path==='/api/finish-transcribe')return await locked(()=>transcribeExport(ws,transcriptionSchema.parse(data)));
    if(path==='/api/finish-narration')return await locked(async()=>{
     const draft=await draftNarration(ws,narrationSchema.parse(data),{browser:true});
     audio.preview(Buffer.from(draft.wav,'base64'));
     return draft;
    });
    if(path==='/api/finish')return await locked(()=>audio.mix(data,async local=>{
     const {id,url,qa,srt,vtt,synthetic}=await finishMovie(local,data,progress);
     return {id,url,qa,synthetic,...(srt&&vtt?{srt:'/exports/'+id+'/captions.srt',vtt:'/exports/'+id+'/captions.vtt'}:{})};
    }));
    if(path==='/api/recover-export'){
     if(busy||!data?.interruption||data.consent!=='RECOVER_LOCK')return json({error:'Confirm the interrupted export first.'},409);
     recoverExport(ws,data.interruption);
     return json({ok:true});
    }
    if(path==='/api/realism'||path==='/api/pavilion-blend'){
     if(busy)return json({error:'An export is running'},409);
     busy=true;
     try{
      const job=path==='/api/realism'?renderRealism:createPavilion;
      const {id,url,qa}=await job(ws,data,progress);
      return json({id,url,qa});
     }finally{busy=false;stage=''}
    }
    if(path==='/api/production-options'){
     if(req.headers['x-motion-key']!==undefined||!data||Object.keys(data).length)
      return json({error:'No options or keys required.'},400);
     return json(await productionOptions(ws));
    }
    if(path==='/api/cloud-notebook'){
     if(req.headers['x-motion-key']!==undefined)return json({error:'Do not send a key.'},400);
     const {cloudNotebook}=await import('./cloud-notebook.js');
     return json(cloudNotebook(data));
    }
    if(path==='/api/video-tools')return json(videoTools(data));
    if(path==='/api/brief')return json(await review.brief(data));
    if(path==='/api/tool-review'||path==='/api/render-approved'){
     const {project,language,reviewId}=data;
     if(!['tr','en'].includes(language))throw Error('Choose tr or en.');
     if(path==='/api/tool-review')return json(await review.check('render_project',{project},undefined,language));
     if(!reviewId)return json({error:'Review and approve the selected tools first.'},403);
     if(busy)return json({error:'An export is running'},409);
     busy=true;
     try{return json(await review.run('render_project',{project},reviewId,()=>produce(ws,project,progress),language))}
     finally{busy=false;stage=''}
    }
    if(path==='/api/promo-review'){
     const project=validate(data);
     if(!project.promo)throw Error('Choose a promo project JSON.');
     if(project.promo.footage)validateSource(verifyProductionMovie(ws,project.promo.footage),project);
     const toolPlan=await review.check('render_project',{project});
     return json({mode:'promo',status:'ready',project,humanReviewRequired:true,rendered:false,toolPlan});
    }
    if(path==='/api/local-models'||path==='/api/local-clip'||path==='/api/check-sources'){
     if(req.headers['x-motion-key']!==undefined)return json({error:'Do not send a provider key to local tools.'},400);
     if(path==='/api/check-sources'){
      if(busy)return json({error:'An export is running'},409);
      busy=true;
      try{return json(await checkSources(ws,data))}
      finally{busy=false}
     }
     if(path==='/api/local-models')return json(await localModels(ws));
     if(data?.consent!=='RUN_LOCAL_COMFY')return json({error:'Confirm local generation first.'},403);
     const parsed=localClipSchema.safeParse(data);
     if(!parsed.success||needsPerformance(parsed.data.prompt))
      return json({error:'Local Wan needs a silent text-only shot without actors or references, up to 5 s and 1200 characters.'},400);
     if(busy)return json({error:'An export is running'},409);
     busy=true;
     try{
      // generateLocal rechecks eligibility and already owns the filesystem render lock.
      const {id,qa}=await generateLocal(ws,parsed.data,progress);
      return json({id,qa,url:'/exports/'+id+'/movie.mp4'});
     }finally{busy=false;stage=''}
    }
    if(path==='/api/convert'){
     if(typeof data.id!=='string'||!take.test(data.id)||!['mp4','mov','webm'].includes(data.format))throw Error('Invalid export ID or format');
     const item=deliveries(ws).find(d=>d.id===data.id);
     if(!item)throw Error('Unknown or expired export');
     return await locked(()=>convertFilm(ws,join(ws.exports,data.id,'movie.'+item.format),data.format,progress));
    }
    if(path==='/api/assemble')return await locked(()=>assemble(ws,data,progress));
    if(path==='/api/validate-batch'){
     if(req.headers['x-motion-key']!==undefined)return json({error:'Do not send a provider key to local checks.'},400);
     return json(validateBatch(data));
    }
    if(path==='/api/generate'||path==='/api/check-access'){
     const model=models.find(m=>m.id===data?.model);
     if(!model)return json({error:'Choose a supported video model.'},400);
     const key=(req.headers['x-motion-key']??keys[model.env]??'').trim();
     if(!/^[!-~]{1,512}$/.test(key))return json({error:'Check your API key.'},403);
     if(path==='/api/check-access'){
      if(data.consent!=='CHECK_ACCESS')return json({error:'Confirm the access check first.'},403);
      return json(await checkAccess(model.id,key));
     }
     if(data.consent!=='SEND_AND_PAY')return json({error:'Paid generation requires explicit approval.'},403);
     return await locked(()=>generateClip(ws,data,progress,key));
    }
    if(path==='/api/world')return json(createWorld(ws,data));
    if(path==='/api/compare-stories')return json(compareStories(ws,data));
    if(path==='/api/story')return json(saveStory(ws,data));
    if(path==='/api/import-story')return json(importStory(ws,data));
    if(path==='/api/save'){ws.save(data);return json({ok:true})}
    if(path==='/api/feedback'){ws.feedback(data.id,data.score,data.note);return json({ok:true})}
    if(path==='/api/render'&&data?.promo)return json({error:'Review this promo via /api/tool-review first.'},403);
    if(path==='/api/render'||path==='/api/render-cad'||path==='/api/render-story'){
     if(busy)return json({error:'An export is running'},409);
     busy=true;
     const render=path==='/api/render-story'?renderStory:path==='/api/render-cad'?renderCad:produce;
     try{return json(await render(ws,data,s=>{stage=s}))}
     finally{busy=false;stage=''}
    }
   }
   json({error:'Not found'},404);
  }catch(e){
   if(!res.headersSent)json({error:e.code==='ENOENT'?'Not found':e.message.slice(-1100)},e.code==='ENOENT'?404:400);
  }
 });
 const audio=studioAudio(ws,server);
 return new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(port,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port+'/'}));
 });
}
