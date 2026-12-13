import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {get} from 'node:http';
import {serve} from '../src/server.js';
import {workspace} from '../src/projects.js';

test('Only the landing page accepts external navigation. Keys, access and generation stay gated.',async t=>{
 const tmp=mkdtempSync(join(tmpdir(),'motion local API '));
 const marker='fake-server-credential-for-offline-tests';
 const {server,url}=await serve(workspace(tmp),0,{MOTION_GEMINI_KEY:marker});
 const local=globalThis.fetch;
 let attempts=0;
 globalThis.fetch=async()=>{attempts++;throw Error('Unexpected network')};
 t.after(()=>{
  globalThis.fetch=local;
  server.close();server.closeAllConnections();rmSync(tmp,{recursive:true,force:true});
 });
 const nav={'Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document','Sec-Fetch-Site':'cross-site'};
 const status=(path,headers)=>new Promise((resolve,reject)=>{
  get(url+path,{headers},r=>{r.resume();resolve(r.statusCode)}).on('error',reject);
 });
 assert.equal(await status('',nav),200);
 assert.equal(await status('',{...nav,host:'outside.invalid'}),403);
 assert.equal(await status('',{...nav,'Sec-Fetch-Dest':'iframe'}),403);
 for(const path of ['api/session','api/deliveries','exports/','api/status'])assert.equal(await status(path,nav),403);
 const s=await (await local(url+'api/session')).json();
 assert.ok(!JSON.stringify(s).includes(marker));
 assert.ok(s.models[0].configured&&!s.models[1].configured);
 const post=async(route,data,extra={})=>local(url+'api/'+route,{method:'POST',headers:{
  'Content-Type':'application/json','X-Motion-Token':s.token,...extra
 },body:JSON.stringify(data)});
 const google={model:s.models[0].id};
 assert.equal((await post('check-access',google)).status,403);
 assert.equal((await post('check-access',{model:s.models[1].id,consent:'CHECK_ACCESS'})).status,403);
 assert.equal((await post('generate',google)).status,403);
 assert.equal((await post('generate',{...google,consent:'SEND_AND_PAY'},{origin:'https://outside.invalid'})).status,403);
 assert.equal((await post('assemble',{}, {'X-Motion-Token':'wrong'})).status,403);
 const prompt='40-second film 4K. '+'Gökyüzü ışığı. '.repeat(1750).trim();
 const response=await post('brief',{prompt,language:'tr',world:'none',mode:'ai'});
 const result=await response.json();
 assert.ok(response.ok,result.error);
 assert.ok(Buffer.byteLength(prompt)>32768);
 assert.equal(result.settings.source,prompt);
 assert.equal(result.settings.scenes.length,8);
 assert.equal(attempts,0);
});
