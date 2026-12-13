// Only the loopback Studio API and a bundled, silent example are used.
// Upload and review must never produce a movie or contact a provider.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {serve} from '../src/server.js';
import {workspace} from '../src/projects.js';
import {listProductions,verifyProductionMovie} from '../src/production-archive.js';
import {root,tools} from '../src/runtime.js';

test('Studio archives a local MP4 and reviews the footage plan without rendering',
 {skip:!tools().engines.hyperframes},async t=>{
 const tmp=mkdtempSync(join(tmpdir(),'Promo source '));
 const ws=workspace(tmp),local=globalThis.fetch;
 let server,attempts=0;
 t.after(async()=>{
  globalThis.fetch=local;
  if(server)await new Promise(resolve=>{
   server.close(resolve);
   server.closeAllConnections();
  });
  rmSync(tmp,{recursive:true,force:true,maxRetries:3});
 });
 globalThis.fetch=async()=>{attempts++;throw Error('Unexpected external request')};
 const app=await serve(ws,0);
 server=app.server;
 assert.equal(new URL(app.url).hostname,'127.0.0.1');
 const api=app.url+'api/';
 const {token}=await (await local(api+'session',{redirect:'error'})).json();
 assert.ok(token);
 const upload=(body,authenticated=true)=>local(api+'promo-source',{
  method:'POST',redirect:'error',body,headers:{'Content-Type':'application/octet-stream',
   ...(authenticated?{'X-Motion-Token':token}:{})}
 });
 const post=(path,data)=>local(api+path,{method:'POST',redirect:'error',
  headers:{'Content-Type':'application/json','X-Motion-Token':token},body:JSON.stringify(data)});
 async function ok(response){
  const data=await response.json();
  assert.equal(response.status,200,data.error);
  return data;
 }

 const movie=readFileSync(join(root,'examples','winter','plain.mp4'));
 const truncated=movie.subarray(0,128);
 assert.equal((await upload(truncated,false)).status,403);
 assert.equal((await upload(truncated)).status,400);
 assert.deepEqual(listProductions(ws),[]);

 const clip=await ok(await upload(movie));
 assert.deepEqual(Object.keys(clip).sort(),['audio','duration','height','id','width']);
 assert.match(clip.id,/^[a-f0-9]{64}$/);
 assert.deepEqual([clip.width,clip.height,clip.audio],[1280,720,false]);
 assert.ok(clip.duration>=4);
 assert.deepEqual(listProductions(ws).map(item=>item.id),[clip.id]);
 const archived=verifyProductionMovie(ws,clip.id);
 assert.equal(clip.duration,archived.duration);
 assert.deepEqual(readFileSync(archived.file),movie);

 const plan=await ok(await post('brief',{mode:'promo',world:'none',language:'tr',
  prompt:'Başlık "Kış".',duration:4,aspect:'16:9',resolution:'720p',
  promo:{footage:clip.id,audio:false}}));
 assert.equal(plan.status,'ready',plan.blockers.join(' '));
 assert.equal(plan.rendered,false);
 const {project}=plan;
 assert.deepEqual([project.width,project.height,project.duration],[1280,720,4]);
 assert.equal(project.engine,'hyperframes');
 assert.equal(project.promo.footage,clip.id);
 assert.deepEqual(project.promo.scenes.map(s=>s.kind),['footage']);
 const review=await ok(await post('promo-review',project));
 assert.deepEqual(review.project,project);
 assert.deepEqual([review.mode,review.status,review.humanReviewRequired,review.rendered],
  ['promo','ready',true,false]);

 const {promo,...nonPromo}=project;
 for(const invalid of [nonPromo,{...project,engine:'three'},
  {...project,width:1920,height:1080},{...project,width:720,height:1280},
  {...project,audio:true,promo:{...promo,sourceAudio:true}},
  {...project,promo:{...promo,footage:'0'.repeat(64)}}]){
  assert.equal((await post('promo-review',invalid)).status,400);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
 assert.deepEqual(await (await local(api+'deliveries',{redirect:'error'})).json(),[]);
 assert.equal(attempts,0);
});
