// Compare the same absolute time, with no DOM overlays or moving playhead.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {bundle} from '../engines/three/index.js';
import {tools} from '../src/runtime.js';
import {layers} from '../engines/realism-layers.js';

const browser=await puppeteer.launch({executablePath:tools().chrome,headless:true,
 args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.setOfflineMode(true);
 await page.addScriptTag({content:await bundle(false,false,true)});
 const result=await page.evaluate(()=>{
  const source=document.createElement('canvas'),sample=document.createElement('canvas');
  source.width=sample.width=576;source.height=sample.height=324;
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  const {createPlayer,layers}=window.Motion;
  const scene=createPlayer(source);
  function frame(effects={},time=0){
   scene.draw(time,{duration:8,effects});
   ctx.drawImage(source,0,0);
   return ctx.getImageData(0,0,sample.width,sample.height).data;
  }
  function diff(a,b){
   let count=0;
   for(let i=0;i<a.length;i+=4)
    if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>3)count++;
   return count;
  }
  const reference=frame(),differences={};
  for(const [key] of layers)differences[key]=diff(reference,frame({[key]:false}));
  const motion=diff(reference,frame({},4)),repeat=diff(reference,frame());
  scene.dispose();
  return {differences,motion,repeat};
 });
 assert.deepEqual(errors,[]);
 assert.equal(result.repeat,0,'Seeking back changed the original frame');
 assert.ok(result.motion>5000,'Expected a visibly different camera angle');
 for(const [key] of layers)assert.ok(result.differences[key]>15,key+' showed no visible effect');
 console.log('Realism · changed pixels by layer and after seeking',result);
}finally{await browser.close()}
