import test from 'node:test';
import assert from 'node:assert/strict';
import {deviceType,probeWebGL,startRenderer} from '../engines/three/backend.js';

function fakeDriver(failure,failBoth=false){
 const calls=[],closed=[],draws=[],jpeg=Buffer.from([255,216,1,2,3,255,217]);
 let count=0;
 async function launch({args}){
  const id=++count;
  calls.push(args);
  if((id===1||failBoth)&&failure==='launch')throw Error('Chrome unavailable');
  let offline=false;
  return {
   newPage:async()=>({
    async setOfflineMode(value){offline=value},
    async evaluate(fn,needsFloat){
     assert.equal(fn,probeWebGL);assert.equal(offline,true);assert.equal(needsFloat,true);
     assert.equal(id,1,'Only automatic mode runs the capability probe');
     if(['webgl2','float-buffer','readback'].includes(failure))return {reason:failure};
     return {renderer:'ANGLE (Apple, ANGLE Metal Renderer: Apple M3)'};
    }
   }),
   async close(){closed.push(id)}
  };
 }
 async function prepare(){
  const id=count;
  if((id===1||failBoth)&&failure==='setup')throw Error('Scene setup failed.');
  return async index=>{
   draws.push([id,index]);
   if(id===1&&failure==='first-frame')return Buffer.from('failed');
   return jpeg;
  };
 }
 return {calls,closed,draws,jpeg,start:preferGPU=>startRenderer({launch,preferGPU,needsFloat:true,prepare})};
}

test('software rendering uses the original flags and no extra frame or probe',async()=>{
 const fake=fakeDriver();
 const active=await fake.start(false);
 try{
  assert.equal(fake.calls.length,1);
  assert.ok(fake.calls[0].includes('--use-angle=swiftshader'));
  assert.ok(!fake.calls[0].includes('--enable-gpu'));
  assert.deepEqual(fake.draws,[]);
  assert.equal(active.first,null);
  assert.deepEqual(active.backend,{requested:'swiftshader',selected:'swiftshader',device:'software',fallback:null});
 }finally{await active.browser.close()}
});

test('automatic rendering reuses the validated JPEG without advancing cinema frame reports twice',async()=>{
 const fake=fakeDriver();
 const active=await fake.start(true);
 try{
  assert.equal(fake.calls.length,1);
  assert.ok(fake.calls[0].includes('--enable-gpu'));
  assert.ok(!fake.calls[0].some(flag=>flag.includes('swiftshader')));
  assert.deepEqual(fake.draws,[[1,0]]);
  assert.deepEqual(active.first,fake.jpeg);
  assert.deepEqual(active.backend,{requested:'auto',selected:'chrome-auto',device:'hardware-reported',fallback:null});
 }finally{await active.browser.close()}
});

test('a failed automatic session closes before one software retry',async()=>{
 for(const failure of ['launch','webgl2','float-buffer','readback','setup','first-frame']){
  const fake=fakeDriver(failure);
  const active=await fake.start(true);
  try{
   assert.equal(fake.calls.length,2);
   assert.ok(fake.calls[1].includes('--use-angle=swiftshader'));
   assert.deepEqual(fake.closed,failure==='launch'?[]:[1]);
   assert.equal(active.first,null);
   assert.deepEqual(active.backend,{requested:'auto',selected:'swiftshader',device:'software',
    fallback:failure==='setup'?'first-frame':failure});
   assert.deepEqual(await active.readFrame(0),fake.jpeg);
  }finally{await active.browser.close()}
 }
 for(const failure of ['launch','setup']){
  const fake=fakeDriver(failure,true);
  await assert.rejects(fake.start(true),/Chrome unavailable|Scene setup failed/);
  assert.equal(fake.calls.length,2);
  assert.deepEqual(fake.closed,failure==='launch'?[]:[1,2]);
 }
});

test('Chrome auto selection and unidentified renderers do not imply a hardware GPU',()=>{
 for(const name of ['Mesa llvmpipe','ANGLE (Google, Vulkan 1.3 SwiftShader Device)','Microsoft Basic Render Driver'])
  assert.equal(deviceType(name),'software');
 for(const name of ['',null,'ANGLE','WebKit WebGL'])assert.equal(deviceType(name),'unverified');
 assert.equal(deviceType('NVIDIA GeForce'),'hardware-reported');
});
