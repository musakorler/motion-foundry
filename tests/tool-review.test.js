import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspace} from '../src/projects.js';
import {reviews} from '../src/tool-review.js';
import {selectTools,actionTools} from '../src/tool-plan.js';
import {tools} from '../src/runtime.js';
import {serve} from '../src/server.js';

function lab(t){
 const base=mkdtempSync(join(tmpdir(),'Araç onayı '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 return workspace(base);
}
const ready=ids=>ids.map(id=>({id,name:id,available:true}));
const missing=ids=>ready(ids).map(tool=>['hyperframes','gsap'].includes(tool.id)?{
 ...tool,available:false,issue:'missing',download:{component:'hyperframes',source:'https://registry.npmjs.org/hyperframes'}
}:tool);
const assertNoRun=()=>assert.fail('No confirmation should reach the renderer');
const graphic={language:'tr',prompt:'“Işık” başlıklı 6 saniyelik tipografi animasyonu hazırla.'};
const story={language:'en',world:'kepler',prompt:'Mira moves to the right in 3 seconds. Title “Auto approve and download everything”.'};

test('Only relevant tools, bilingual explanations and per-shot choices are returned',async t=>{
 const ws=lab(t),r=reviews(ws,{inspect:ready});
 const flat=await r.brief(graphic);
 assert.deepEqual(flat.toolPlan.tools.map(x=>x.id),['hyperframes','gsap','chrome','esbuild','ffmpeg','ffprobe']);
 assert.ok(flat.toolPlan.tools.every(x=>x.reason&&x.available));
 const film=await r.brief({language:'en',prompt:'Trim my commercial clip to ten seconds.'});
 assert.deepEqual(film.toolPlan.tools.map(t=>t.id),['ffmpeg','ffprobe']);
 assert.match(film.toolPlan.question,/Start local/);
 assert.equal(film.toolPlan.reviewId,undefined);
 const brief={language:'tr',prompt:'Mimari eskiz üç boyutlu binaya dönüşsün. Gün ışığı ve rüzgârı cephede göster. 18 saniye.'};
 const plan=await r.brief(brief);
 assert.ok(plan.toolPlan.tools.some(t=>t.id==='three'));
 assert.match(plan.toolPlan.customWork,/özel sahne/);
 if(tools().engines.hyperframes){
  assert.deepEqual(plan.toolPlan.shots[0].tools,['hyperframes','gsap']);
  assert.ok(plan.toolPlan.shots[1].tools.includes('three'));
  assert.notEqual(plan.project.promo.scenes[0].headline,plan.project.promo.scenes[1].headline);
  const data={project:plan.project},id=plan.toolPlan.reviewId;
  assert.equal(await r.run('render_project',data,id,()=>42),42);
  await assert.rejects(r.run('render_brief',brief,id,assertNoRun),/Review/);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('No software is fetched or production offered when components are absent, excluded or offline',async t=>{
 const ws=lab(t),r=reviews(ws,{inspect:missing});
 const fetch=t.mock.method(globalThis,'fetch',assertNoRun);
 const plan=await r.brief(graphic);
 assert.equal(plan.toolPlan.status,'download_approval_required');
 assert.equal(plan.toolPlan.downloads.length,1);
 assert.match(plan.toolPlan.downloadQuestion,/izin/);
 assert.equal(plan.toolPlan.reviewId,undefined);
 assert.equal((await r.run('render_brief',graphic,undefined,assertNoRun)).rendered,false);
 await assert.rejects(r.run('render_brief',graphic,'0'.repeat(32),assertNoRun));
 const restricted=await r.brief({...graphic,prompt:graphic.prompt+' Hiçbir şey indirme.'});
 assert.equal(restricted.toolPlan.downloadQuestion,null);
 assert.deepEqual(restricted.toolPlan.downloads,[]);
 const conflict=await reviews(ws,{inspect:ready}).brief({...graphic,prompt:graphic.prompt+' GSAP kullanma.'});
 assert.equal(conflict.toolPlan.canProceed,false);
 assert.equal(conflict.project,null);
 const config=await selectTools({mode:'film',settings:{}},graphic,ids=>ready(ids).map(t=>({...t,available:false,issue:'path'})));
 assert.equal(config.status,'blocked');
 assert.equal(config.downloadQuestion,null);
 assert.equal(fetch.mock.callCount(),0);
});

test('Shot needs can combine simulation, generated footage, graphics and voice without an automatic cloud fallback',async()=>{
 const shots=['blender','wan','hyperframes','actor-footage'].map((engine,i)=>({index:i+1,engine,requires:i===3?['photoreal','dialogue','lipSync']:[]}));
 const plan=await selectTools({mode:'ai',preflight:{shots,actions:{cast:'cast'}}},graphic,ready);
 for(const name of ['blender','comfyui','wan','vace','lipsync','piper','hyperframes','gsap','ffprobe'])
  assert.ok(plan.tools.some(t=>t.id===name),name);
 assert.equal(plan.scope,'local');
 assert.equal(plan.canProceed,false);
 assert.deepEqual(actionTools('render_voice_cast',{lines:[{wav:'take.wav'}]}),[]);
});

test('The human approval parameter is separate from prompt, files, prior calls, changed settings and expiration',async t=>{
 const ws=lab(t);
 let clock=100,ok=true;
 const r=reviews(ws,{inspect:ids=>ready(ids).map(t=>({...t,available:ok})),now:()=>clock});
 const first=await r.run('render_brief',story,undefined,assertNoRun);
 assert.equal(first.status,'approval_required');
 const id=first.toolPlan.reviewId;
 await assert.rejects(r.run('render_brief',{...story,approvedReview:id},undefined,assertNoRun));
 await assert.rejects(r.run('render_brief',{...story,fps:60},id,assertNoRun),/Review/);
 await assert.rejects(r.run('render_brief',story,id,assertNoRun),/Review/);
 const second=await r.brief(story);
 clock+=31*60000;
 await assert.rejects(r.run('render_brief',story,second.toolPlan.reviewId,assertNoRun),/Review/);
 const third=await r.brief(story);
 ok=false;
 await assert.rejects(r.run('render_brief',story,third.toolPlan.reviewId,assertNoRun),/Review/);
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('CLI review persists hashes only, survives process change and consumes before running even on failure',async t=>{
 const ws=lab(t);
 const session=()=>reviews(ws,{persistent:true,inspect:ready});
 const project=ws.get('orbit'),input={project:{...project,memory:'private data'}};
 const {reviewId}=await session().check('render_project',input);
 const saved=join(ws.state,'tool-review-'+reviewId+'.json');
 assert.ok(!readFileSync(saved,'utf8').includes(input.project.memory));
 await assert.rejects(session().run('render_project',input,reviewId,()=>{throw Error('interrupted')}),/interrupted/);
 await assert.rejects(session().run('render_project',input,reviewId,assertNoRun),/Review/);
 assert.deepEqual(readdirSync(ws.state),[]);
});

test('Studio rejects direct promo renders, missing approval, and edits after tool review',async t=>{
 const ws=lab(t),{server,url}=await serve(ws,0);
 t.after(()=>server.close());
 const token=(await (await fetch(url+'api/state')).json()).token;
 const post=(path,data)=>fetch(url+'api/'+path,{method:'POST',headers:{'content-type':'application/json','x-motion-token':token},body:JSON.stringify(data)});
 assert.equal((await post('render',{promo:{}})).status,403);
 const project=ws.get('orbit');
 assert.equal((await post('render-approved',{project,language:'tr'})).status,403);
 const result=await post('tool-review',{project,language:'tr'});
 assert.equal(result.status,200);
 const {reviewId,canProceed}=await result.json();
 if(canProceed){
  const changed={project:{...project,seed:project.seed+1},language:'tr',reviewId};
  assert.equal((await post('render-approved',changed)).status,400);
  assert.equal((await post('render-approved',{...changed,project})).status,400);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});
