import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {join} from 'node:path';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {structure} from '../engines/visual/massing.js';
import {planData,readPlan} from '../src/cad.js';
import {workspace,saveJson} from '../src/projects.js';
import {serve} from '../src/server.js';
import {root} from '../src/runtime.js';

const dxf=join(root,'examples','footprint.dxf');
test('CAD geometry retains a concave metric footprint and the exact height in the assembled model',()=>{
 const model=readPlan(dxf,['4','3.2']);
 const obj=structure(model);
 assert.equal(obj.children.length,4);
 const size=new Box3().setFromObject(obj).getSize(new Vector3());
 assert.deepEqual(size.toArray().map(n=>+n.toFixed(4)),[20,12.8,14]);
 const vertices=obj.children[0].children[0].geometry.attributes.position;
 let cap=0;
 for(let i=0;i<vertices.count;i+=3){
  const [a,b,c]=[0,1,2].map(j=>new Vector3().fromBufferAttribute(vertices,i+j));
  if([a,b,c].every(p=>Math.abs(p.y-1)<1e-6))cap+=b.sub(a).cross(c.sub(a)).length()/2;
 }
 assert.equal(cap,232);
});
test('CAD only accepts known units, explicit heights and a bounded shape. A plan reopens without drawing metadata.',t=>{
 const plan=readPlan(dxf,['2','3.5']);
 for(const change of [{units:undefined},{floorHeight:-1},{floors:1.5},{floors:81},{file:'a.dwg'},{points:[[0,0],[0,0],[2,4]]}])
  assert.throws(()=>planData({...plan,...change}));
 assert.throws(()=>readPlan(dxf,[]));
 assert.throws(()=>readPlan('drawing.dwg',[]));
 const dir=mkdtempSync(join(tmpdir(),'cad test '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,'model.mfplan.json');
 saveJson(file,plan);
 assert.deepEqual(readPlan(file,[]),plan);
 assert.throws(()=>readPlan(file,['3','3.1']));
});
test('CAD Studio serves its sample only. Render requires local token and strict plan fields.',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'cad test ')),ws=workspace(dir);
 const {server,url}=await serve(ws,0);
 t.after(()=>{server.close();rmSync(dir,{recursive:true,force:true})});
 assert.equal((await fetch(url+'cad')).status,200);
 assert.match(await (await fetch(url+'sample.dxf')).text(),/MF-OUTLINE/);
 const id='20260403T000000000Z-cad-study-123456';
 assert.equal((await fetch(url+'exports/'+id+'/model.mfplan.json')).status,404);
 const {token}=await (await fetch(url+'api/state')).json();
 const body=JSON.stringify({...readPlan(dxf,['3','3.1']),source:'unwanted data'});
 const send=t=>fetch(url+'api/render-cad',{method:'POST',headers:{'content-type':'application/json','x-motion-token':t},body});
 assert.equal((await send('')).status,403);
 assert.equal((await send(token)).status,400);
 assert.deepEqual(ws.history(),[]);
});
