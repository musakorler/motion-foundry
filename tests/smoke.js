import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {workspace} from '../src/projects.js';
import {produce} from '../src/render.js';

const base=mkdtempSync(join(tmpdir(),'motion smoke '));
try{
 const ws=workspace(base);
 const engines=process.argv.slice(2);
 for(const engine of engines.length?engines:['three']){
  const result=await produce(ws,{...ws.get(),width:480,height:320,duration:3,fps:24,engine},console.log);
  assert.equal(result.qa.frames,72);assert.ok(statSync(result.file).size>4096);
  assert.equal(ws.history()[0].id,result.id);
  console.log(engine,result.qa);
 }
}finally{rmSync(base,{recursive:true,force:true})}
