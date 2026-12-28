// Same original office and tower, same frames. Only light settings change.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {tools,root} from '../src/runtime.js';
import {read} from '../src/projects.js';
import {bundle} from '../engines/three/index.js';
import {compose} from '../engines/hyperframes/index.js';

const project={...read(join(root,'templates/orbit.json')),width:640,height:360,fps:24,duration:4,
 engine:'hyperframes',background:'#f8f8f3',ink:'#152e32',accent:'#008b97',audio:false,
 promo:{language:'tr',scenes:[
  {kind:'daylight3d',start:0,end:2,headline:'Pencere',detail:''},
  {kind:'wind3d',start:2,end:4,headline:'Kule',detail:''}
 ]}};
const dir=mkdtempSync(join(tmpdir(),'Promo lighting '));
let browser;
try{
 browser=await puppeteer.launch({executablePath:tools().chrome,headless:true,
  args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.setOfflineMode(true);
 await page.addScriptTag({content:await bundle()});
 await compose(dir,project);
 for(const file of ['three.min.js','scene.js'])await page.addScriptTag({path:join(dir,'assets',file)});
 const result=await page.evaluate(p=>{
  const canvas=document.createElement('canvas');
  canvas.width=p.width;canvas.height=p.height;
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  const defaults={shadowMap:true,hdri:false,atmosphere:false,bloom:false,grading:false};
  const overrides={shadowMap:false,hdri:true,atmosphere:true,bloom:true,grading:true};
  function frame(index,settings,renderer=window.Motion){
   const scene=p.promo.scenes[index];
   if(settings)scene.environment=settings;
   else delete scene.environment;
   renderer.drawPromo(ctx,p,scene.start+1);
   return ctx.getImageData(0,0,p.width,p.height).data;
  }
  function changes(a,b){
   let art=0,text=0;
   for(let i=0;i<a.length;i+=4){
    if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])<4)continue;
    if((i/4)%p.width<p.width*.45)text++;
    else art++;
   }
   return {art,text};
  }
  // Chromium can switch the 2D backing store after the initial readback.
  // Warm both models before comparing lighting against the unchanged view.
  frame(0);frame(1);
  const first=frame(0),second=frame(1),checks=[];
  for(const [i,base] of [first,second].entries()){
   const tests={};
   for(const [key,value] of Object.entries(overrides))
    tests[key]=changes(base,frame(i,{[key]:value}));
   const lit=frame(i,overrides);
   tests.export=changes(lit,frame(i,overrides,window.TypeLayer));
   tests.explicit=changes(base,frame(i,defaults));
   frame(1-i,overrides);
   tests.restored=changes(base,frame(i));
   checks.push(tests);
  }
  window.TypeLayer.disposePromo(ctx);
  window.Motion.disposePromo(ctx);
  return checks;
 },project);
 assert.deepEqual(errors,[]);
 for(const [i,checks] of result.entries()){
  const kind=project.promo.scenes[i].kind;
  console.log(kind,checks);
  for(const [key,{art,text}] of Object.entries(checks)){
   assert.equal(text,0,kind+' '+key+' changed the copy');
   if(['export','explicit','restored'].includes(key))assert.equal(art,0,kind+' '+key);
   else assert.ok(art>20,kind+' '+key+' did not affect the illustration');
  }
 }
}finally{
 await browser?.close();
 rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
