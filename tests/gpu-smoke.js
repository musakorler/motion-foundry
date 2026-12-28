// The automatic path may legitimately resolve to a software renderer.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {probeWebGL,startRenderer} from '../engines/three/backend.js';
import {tools} from '../src/runtime.js';
import {workspace,read} from '../src/projects.js';
import {renderRealism} from '../src/realism.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Motion GPU İzmir ')));
try{
 const input={width:480,height:320,duration:2,fps:24,accelerate:true};
 const result=await renderRealism(ws,input,console.log);
 const {qa}=read(result.report);
 assert.deepEqual(qa.backend,result.qa.backend);
 assert.equal(qa.backend.requested,'auto');
 assert.equal(qa.backend.selected,qa.backend.fallback?'swiftshader':'chrome-auto');
 assert.deepEqual([qa.frames,qa.fps,qa.width,qa.height,qa.codec],[48,24,480,320,'h264']);
 console.log('WebGL 2 · 48 decoded frames',qa.backend);

 // Disable WebGL on just the first launch. The fresh software session must
 // still be able to write and read colours and attach a floating-point target.
 const fallback=await startRenderer({
  launch:options=>{
   if(options.args.includes('--enable-gpu'))options.args.push('--disable-webgl');
   return puppeteer.launch(options);
  },
  chrome:tools().chrome,preferGPU:true,needsFloat:true,
  prepare:async page=>{
   const probe=await page.evaluate(probeWebGL,true);
   assert.equal(probe.reason,undefined);
  }
 });
 try{
  assert.equal(fallback.backend.selected,'swiftshader');
  assert.equal(fallback.backend.fallback,'webgl2');
  console.log('WebGL unavailable · verified a fresh software context');
 }finally{await fallback.browser.close()}
}finally{rmSync(ws.base,{recursive:true,force:true,maxRetries:3})}
