// Browser-only checks. Run with node tests/story-smoke.js after setup.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {tools} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {createWorld,demoWorld,getWorld} from '../src/worlds.js';
import {sample} from '../src/demos.js';
import {validateEpisode} from '../src/stories.js';
import {bundle} from '../engines/three/index.js';

const base=mkdtempSync(join(tmpdir(),'motion story smoke '));
let browser;
try{
 const ws=workspace(base);
 const world=demoWorld(ws);
 const first=validateEpisode(sample(world,1),world);
 const second=validateEpisode(sample(getWorld(ws,first.world),2),world);
 assert.equal(first.world,world.hash);
 assert.equal(second.world,first.world);
 assert.notEqual(first.id,second.id);
 const cast=episode=>episode.layers.filter(l=>l.kind==='asset').map(l=>l.value);
 assert.deepEqual(cast(first),['sky','rover','bird']);
 assert.deepEqual(cast(second),cast(first));

 browser=await puppeteer.launch({executablePath:tools().chrome,headless:true,
  args:['--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run']});
 const page=await browser.newPage();
 await page.setOfflineMode(true);
 await page.addScriptTag({content:await bundle(true)});
 const result=await page.evaluate(async(world,first,second)=>{
  const scene=await window.Motion.createStory(world);
  const canvas=document.createElement('canvas');
  const png=(ep,t)=>{
   scene.draw(canvas,ep,t);
   return canvas.toDataURL('image/png');
  };
  const a=png(first,1),b=png(first,4),repeat=png(first,1),other=png(second,1);
  const strip=document.createElement('canvas');
  strip.width=4;strip.height=2;
  const ctx=strip.getContext('2d');
  ctx.fillStyle='#ff0000';ctx.fillRect(0,0,2,2);
  ctx.fillStyle='#0000ff';ctx.fillRect(2,0,2,2);
  return {valid:a.startsWith('data:image/png;base64,'),repeat:a===repeat,animated:a!==b,
   distinct:a!==other,data:strip.toDataURL('image/png')};
 },world,first,second);
 assert.ok(result.valid,'Expected a PNG');
 assert.ok(result.repeat,'Seeking back to one second changed the PNG');
 assert.ok(result.animated,'One and four seconds must differ');
 assert.ok(result.distinct,'Episodes must use different cuts');

 const spriteWorld=createWorld(ws,{name:'Sprite test',notes:'',assets:[
  {id:'strip',name:'Two squares',role:'character',data:result.data,frames:2,rate:2}
 ]});
 const portrait=validateEpisode({...first,world:spriteWorld.hash,width:360,height:640,
  background:'#000000',layers:[{kind:'asset',value:'strip',color:'#ffffff',
   start:0,end:6,width:1,height:1,ease:'hold',
   keys:[{time:0,x:.5,y:.5,scale:1,rotation:0,opacity:1}]}]},spriteWorld);
 const pixels=await page.evaluate(async(world,episode)=>{
  const scene=await window.Motion.createStory(world);
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const pixel=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
  scene.draw(canvas,episode,0);
  const right=pixel(359,320);
  const column=[139,140,499,500].map(y=>pixel(180,y));
  scene.draw(canvas,episode,.5);
  return {size:[canvas.width,canvas.height],column,right,left:pixel(0,320)};
 },spriteWorld,portrait);
 const black=[0,0,0,255],red=[255,0,0,255],blue=[0,0,255,255];
 assert.deepEqual(pixels.size,[360,640]);
 assert.deepEqual(pixels.column,[black,red,red,black],'A square character must stay square in portrait');
 assert.deepEqual(pixels.right,red,'Blue bleed into frame one at its right edge');
 assert.deepEqual(pixels.left,blue,'Red bleed into frame two at its left edge');
 console.log('Story smoke passed: shared world, deterministic seeking, distinct cuts, portrait fit and sprite edges.');
}finally{
 try{await browser?.close()}finally{rmSync(base,{recursive:true,force:true})}
}
