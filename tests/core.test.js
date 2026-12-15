import {test} from 'node:test';
import {join} from 'node:path';
import {mkdtempSync,rmSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {root} from '../src/runtime.js';
import {read,workspace,validate,contrast,parse,saveJson} from '../src/projects.js';
import {signature,plan,calendarDay} from '../src/series.js';
import {produce} from '../src/render.js';
import {serve} from '../src/server.js';

const p=read(join(root,'templates/orbit.json')),cfg=read(join(root,'examples/series.json'));
function temp(t){
 const d=mkdtempSync(join(tmpdir(),'Motion tests '));
 t.after(()=>rmSync(d,{recursive:true,force:true}));
 return workspace(d);
}
test('valid profiles, no executable fields, no path traversal',t=>{
 const ws=temp(t);
 assert.deepEqual(ws.profiles().map(p=>validate(p).id),['orbit','stack','wave']);
 for(const bad of [{id:'../anything'},{id:'aux'},{engine:'shell'},{url:'file:///'},{width:1921},{height:3840,width:3840},{duration:0},{fps:27},{intensity:2},{audio:1},{title:'  '},{background:'lime'},{seed:0}]){
  assert.throws(()=>parse({...p,...bad}));
 }
 assert.equal(contrast('#000000','#ffffff'),21);
 assert.throws(()=>validate({...p,background:p.ink}));
});
test('local profile memory survives restart and tolerates an invalid neighbor',t=>{
 const ws=temp(t),draft={...p,id:'custom',memory:'Türkçe başlıklar'};
 ws.save(draft);
 writeFileSync(join(ws.projectDir,'broken.json'),'{');
 assert.deepEqual(workspace(ws.base).get(),draft);
 rmSync(join(ws.projectDir,'custom.json'));assert.equal(ws.get().id,'orbit');
 assert.throws(()=>ws.get('custom'));
});
test('same-day protection, stop on exhaustion, one creative change at a time',t=>{
 const ws=temp(t);
 const date=new Date('2026-04-01T21:30:00Z');
 assert.equal(calendarDay('Europe/Istanbul',date),'2026-04-02');
 assert.equal(calendarDay('Europe/London',date),'2026-04-01');
 const first=plan(ws,cfg,date);
 assert.equal(first.status,'ready');
 assert.equal(first.project.brand,p.brand);
 const past=[{...first.project,profile:p.id,daily:first.daily,review:{score:5,note:'Keep the finish'}}];
 const ws2={...ws,history:()=>past};
 assert.equal(plan(ws2,cfg,date).status,'already-delivered');
 const next=new Date('2026-04-02T22:00:00Z'),second=plan(ws2,cfg,next);
 assert.equal(second.daily.changed.length,1);
 assert.equal(second.guidance.recentReviews[0].score,5);
 assert.equal(second.project.title,cfg.episodes[1].title);
 assert.equal(second.project.accent,p.accent);
 assert.equal(plan(ws2,{...cfg,episodes:cfg.episodes.slice(0,1)},next).status,'queue-empty');
 assert.equal(signature({title:'TEST!',subtitle:''}),signature({title:'test',subtitle:''}));
});
test('failed validation cannot create a delivery or strand a lock',async t=>{
 const ws=temp(t);
 await assert.rejects(produce(ws,{...p,width:21}));
 assert.deepEqual(ws.history(),[]);
 const lock=join(ws.state,'render.lock');assert.equal(existsSync(lock),false);
 mkdirSync(lock);
 await assert.rejects(produce(ws,p),/already running/);
 assert.equal(existsSync(lock),true);
});
test('Studio loopback, anti-forgery, save and byte range playback',async t=>{
 const ws=temp(t),{server,url}=await serve(ws,0);
 t.after(()=>server.close());
 const state=await (await fetch(url+'api/state')).json();
 assert.equal(state.project.id,p.id);
 const req={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...p,id:'saved'})};
 assert.equal((await fetch(url+'api/save',req)).status,403);
 req.headers['x-motion-token']=state.token;
 assert.equal((await fetch(url+'api/save',req)).status,200);
 assert.equal(ws.get().id,'saved');
 req.headers.Origin='https://example.com';
 assert.equal((await fetch(url+'api/save',req)).status,403);
 assert.equal((await fetch(url+'package.json')).status,404);
 const id='20260403T000000000Z-saved-123456',d=join(ws.exports,id);
 mkdirSync(d);writeFileSync(join(d,'movie.mp4'),'123456');writeFileSync(join(d,'cover.jpg'),'cover');
 saveJson(join(d,'report.json'),{id,project:p,passed:true});
 const item=ws.history()[0];
 const range=await fetch(new URL(item.url,url),{headers:{range:'bytes=1-3'}});
 assert.equal(range.status,206);assert.equal(await range.text(),'234');
 const suffix=await fetch(new URL(item.url,url),{headers:{range:'bytes=-2'}});
 assert.equal(suffix.status,206);assert.equal(suffix.headers.get('content-range'),'bytes 4-5/6');assert.equal(await suffix.text(),'56');
 const whole=await fetch(new URL(item.url,url),{headers:{range:'bytes=-10'}});
 assert.equal(whole.status,206);assert.equal(await whole.text(),'123456');
 for(const bad of ['bytes=-0','bytes=-','bytes=6-'])
  assert.equal((await fetch(new URL(item.url,url),{headers:{range:bad}})).status,416);
 assert.throws(()=>ws.feedback(id,0,'invalid'));
 ws.feedback(id,4,'good');assert.equal(ws.history()[0].review.score,4);
});
