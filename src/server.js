import {compareStories,library,saveStory,readStory,importStory,renderStory} from './stories.js';
import {getWorld,createWorld} from './worlds.js';
import {renderCad} from './cad.js';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {createReadStream,statSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tools,root} from './runtime.js';
import {bundle} from '../engines/three/index.js';
import {produce} from './render.js';

function stream(file,req,res,type){
 const {size}=statSync(file);
 res.setHeader('Content-Type',type);
 res.setHeader('Accept-Ranges','bytes');
 let start=0,end=size-1;
 if(req.headers.range){
  const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
  start=Number(match?.[1]);end=match?.[2]?Math.min(end,Number(match[2])):end;
  if(!match||start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
  res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
 }
 res.setHeader('Content-Length',end-start+1);
 if(req.method==='HEAD'){res.end();return}
 const data=createReadStream(file,{start,end});
 res.on('close',()=>data.destroy());
 data.on('error',e=>res.destroy(e)).pipe(res);
}
export async function serve(ws,port=4318){
 const token=randomBytes(32).toString('hex'),js=await bundle();
 let busy=false,stage='';
 const allowed=new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]]);
 allowed.set('/cad',['cad.html','text/html']);
 allowed.set('/cad.js',['cad.js','text/javascript']);
 allowed.set('/cad.css',['cad.css','text/css']);
 for(const name of ['stories.html','stories.css','stories.js','cut.js','cut.css']){
  const type={html:'text/html',css:'text/css',js:'text/javascript'}[name.split('.')[1]];
  allowed.set(name==='stories.html'?'/stories':'/'+name,[name,type]);
 }
 const server=http.createServer(async(req,res)=>{
  const json=(data,code=200)=>{
   res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));
  };
  const host='127.0.0.1:'+server.address().port;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'");
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host) ||
    ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return json({error:'Local requests only'},403);
  try{
   const path=req.url.split('?')[0];
   if(req.method==='GET'||req.method==='HEAD'){
    if(path==='/api/library')return json({...library(ws),token});
    if(path==='/story-engine.js'){
     const source=await bundle(true);
     res.setHeader('Content-Type','text/javascript');res.end(source);return;
    }
    const worldId=/^\/api\/world\/([a-f0-9]{64})$/.exec(path);
    if(worldId)return json(getWorld(ws,worldId[1]));
    const ref=/^\/api\/story\/([a-z][a-z0-9-]{0,39})\/([a-f0-9]{64})$/.exec(path);
    if(ref)return json(readStory(ws,ref[1],ref[2]));
    if(path==='/api/state')return json({project:ws.get(),profiles:ws.profiles(),engines:tools().engines,history:ws.history(),token});
    if(path==='/sample.dxf')return stream(join(root,'examples/footprint.dxf'),req,res,'text/plain');
    if(path==='/api/status')return json({busy,stage});
    if(path==='/scene.js'){res.setHeader('Content-Type','text/javascript');res.end(js);return}
    if(allowed.has(path)){
     const [file,type]=allowed.get(path);
     res.setHeader('Content-Type',type+'; charset=utf-8');
     res.end(readFileSync(join(root,'studio',file)));return;
    }
    const match=/^\/exports\/(\d{8}T\d{9}Z-[a-z][a-z0-9-]+)\/(movie\.mp4|cover\.jpg|report\.json)$/.exec(path);
    if(match) return stream(join(ws.exports,match[1],match[2]),req,res,{'movie.mp4':'video/mp4','cover.jpg':'image/jpeg','report.json':'application/json'}[match[2]]);
   }
   if(req.method==='POST'){
    if(req.headers['x-motion-token']!==token||!req.headers['content-type']?.startsWith('application/json'))return json({error:'Refresh this Studio window.'},403);
    const limit=path==='/api/world'||path==='/api/import-story'?24*1024*1024:path==='/api/story'?2*1024*1024:32768;
    const parts=[];let bytes=0;
    for await(const part of req){
     bytes+=part.length;
     if(bytes>limit)return json({error:'Body too large'},413);
     parts.push(part);
    }
    const data=JSON.parse(Buffer.concat(parts).toString('utf8'));
    if(path==='/api/world')return json(createWorld(ws,data));
    if(path==='/api/compare-stories')return json(compareStories(ws,data));
    if(path==='/api/story')return json(saveStory(ws,data));
    if(path==='/api/import-story')return json(importStory(ws,data));
    if(path==='/api/save'){ws.save(data);return json({ok:true})}
    if(path==='/api/feedback'){ws.feedback(data.id,data.score,data.note);return json({ok:true})}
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
 return new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(port,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port+'/'}));
 });
}
