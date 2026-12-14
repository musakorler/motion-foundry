import assert from 'node:assert/strict';
import {test} from 'node:test';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {workspace,saveJson} from '../src/projects.js';
import {chatHistory} from '../src/chat.js';
import {serve} from '../src/server.js';
import {acquire,interruptedExport} from '../src/render.js';

async function lab(t){
 const dir=mkdtempSync(join(tmpdir(),'Test stüdyo ')),ws=workspace(dir);
 const {url,server}=await serve(ws,0);
 t.after(()=>{server.close();rmSync(dir,{force:true,recursive:true})});
 return {ws,url:url+'api/'};
}
test('Studio and chat agree on existing exports without exposing local paths or incomplete jobs',async t=>{
 const {ws,url}=await lab(t);
 const movies=[
  [{engine:'cinema',title:'Limanın İlk Işığı',revision:3},'cinema','mp4'],
  [{settings:{title:'Dikey film'}},'film','mov'],
  [{repair:{}},'repair','mp4'],[{assembly:{}},'assembly','mp4']
 ];
 for(const [i,[info,,format]] of movies.entries()){
  const id='20261215T010000000Z-sample-abcde'+i,folder=join(ws.exports,id);
  mkdirSync(folder);
  writeFileSync(join(folder,'movie.'+format),'metadata fixture');
  saveJson(join(folder,'report.json'),{id,...info,passed:true,qa:{duration:3,hash:'b'.repeat(64)}});
 }
 const chat=chatHistory(ws),home=await (await fetch(url+'deliveries')).json();
 assert.equal(home.length,4);
 assert.equal(chat.length,4);
 for(const [i,[info,source,format]] of movies.entries()){
  const a=chat.find(r=>r.id.endsWith('abcde'+i)),b=home.find(r=>r.id===a.id);
  for(const row of [a,b])assert.deepEqual([row.title,row.source,row.format],[info.title||info.settings?.title||a.id,source,format]);
  assert.equal(a.engine,source);assert.ok(!('file' in b));
 }
});
test('recovery needs a dead owner, an unchanged ticket, user consent and a Studio token',async t=>{
 const {ws,url}=await lab(t);
 const lock=join(ws.state,'render.lock'),pid=join(lock,'pid');
 const dead=spawnSync(process.execPath,['-e','process.exit(0)']);
 assert.equal(dead.status,0);
 mkdirSync(lock);
 writeFileSync(pid,'invalid');
 assert.equal(interruptedExport(ws),null);
 writeFileSync(pid,String(dead.pid));
 const {interruption}=await (await fetch(url+'status')).json();
 assert.ok(interruption);
 const {token}=await (await fetch(url+'session')).json();
 const post=(id,consent='RECOVER_LOCK',key=token)=>fetch(url+'recover-export',{method:'POST',
  headers:{'Content-Type':'application/json','X-Motion-Token':key},body:JSON.stringify({interruption:id,consent})});
 assert.equal((await post(interruption,undefined,'wrong')).status,403);
 assert.equal((await post(interruption,'')).status,409);
 writeFileSync(pid,String(process.pid));
 assert.notEqual((await post(interruption)).status,200);
 assert.equal(interruptedExport(ws),null);
 assert.ok(existsSync(pid));
 writeFileSync(pid,String(dead.pid));
 const fresh=interruptedExport(ws);
 assert.equal((await post(fresh)).status,200);
 const release=acquire(ws);
 assert.notEqual((await post(fresh)).status,200);
 assert.ok(existsSync(pid));release();
});
