import {shotcraft} from '../scripts/shotcraft.js';
import {execFile,execFileSync} from 'node:child_process';
import {existsSync,statSync,readFileSync} from 'node:fs';
import {join,delimiter,resolve} from 'node:path';
import {promisify} from 'node:util';
import {root, localBlender} from '../scripts/blender.js';
export {root};
export const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
export const run=promisify(execFile);
const win=process.platform==='win32';
export const hf=join(root,'node_modules/hyperframes/bin/hyperframes.mjs');
const saved=join(root,'.motion/browser.txt');
function locate(...paths){
 return paths.find(p=>p && statSync(p,{throwIfNoEntry:false})?.isFile());
}
function binary(name) {
 return locate(...(process.env.PATH||'').split(delimiter).filter(Boolean).map(p=>join(p,name+(win?'.exe':''))));
}
function codec(name){
 const key='HYPERFRAMES_'+name.toUpperCase()+'_PATH';
 const override=process.env[key];
 if(override)return locate(resolve(override));
 // One optional platform package ships a matching encoder and probe.
 const folder='ffmpeg-'+process.platform+'-'+process.arch;
 return locate(join(root,'node_modules','@mkpkg',folder,'bin',name+(win?'.exe':'')))||binary(name);
}
export function tools(){
 const ffmpeg=codec('ffmpeg'),ffprobe=codec('ffprobe');
 const chrome=locate(process.env.CHROME_PATH,process.env.HYPERFRAMES_BROWSER_PATH,
   existsSync(saved)&&readFileSync(saved,'utf8').trim(),
   '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
   '/Applications/Chromium.app/Contents/MacOS/Chromium',
   ...['PROGRAMFILES','PROGRAMFILES(X86)','LOCALAPPDATA'].map(k=>process.env[k]&&join(process.env[k],'Google/Chrome/Application/chrome.exe')),
   ...['google-chrome-stable','google-chrome','chromium','chromium-browser'].map(binary));
 const blender=locate(process.env.BLENDER_PATH,localBlender,'/Applications/Blender.app/Contents/MacOS/Blender',binary('blender'));
 const remotion=existsSync(join(root,'engines/remotion/node_modules/@remotion/renderer/package.json'));
 const ready=!!(chrome&&ffmpeg&&ffprobe);
 return {ffmpeg,ffprobe,chrome,blender,engines:{three:ready,hyperframes:ready&&existsSync(hf),remotion:ready&&remotion,blender:!!blender&&ready}};
}
export function hyperEnv(t=tools()){
 return {...process.env,DO_NOT_TRACK:'1',HYPERFRAMES_TELEMETRY_DISABLED:'1',HYPERFRAMES_NO_TELEMETRY:'1',
 ...(t.chrome?{HYPERFRAMES_BROWSER_PATH:t.chrome}:{}),
 HYPERFRAMES_FFMPEG_PATH:t.ffmpeg||'',HYPERFRAMES_FFPROBE_PATH:t.ffprobe||''};
}
export async function diagnose(){
 const t=tools(),checks={};
 for(const name of ['ffmpeg','ffprobe','chrome','blender','git']){
  const file=name==='git'?binary('git'):t[name];
  if(!file){checks[name]='missing';continue;}
  try{
   if(name==='chrome')checks[name]=file;
   else checks[name]=execFileSync(file,[name.startsWith('ff')?'-version':'--version'],{encoding:'utf8',windowsHide:true,timeout:20000}).split(/\r?\n/)[0];
  }catch{checks[name]='failed'}
 }
 if(t.chrome){
  let browser;
  try{
   const {default:puppeteer}=await import('puppeteer-core');
   browser=await puppeteer.launch({headless:true,executablePath:t.chrome,args:['--no-first-run','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
   const page=await browser.newPage();
   if(!await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2')))throw Error('WebGL 2 unavailable');
   checks.webgl='WebGL 2 · '+await browser.version();
  }catch(error){checks.chrome='failed';checks.webgl=error.message.split('\n')[0]}
  finally{if(browser)await browser.close()}
 }
 checks.shotcraft=existsSync(shotcraft)?'installed':'optional';
 const versions={};
 for(const pkg of ['three','hyperframes','gsap','puppeteer-core','esbuild','@modelcontextprotocol/sdk'])versions[pkg]=JSON.parse(readFileSync(join(root,'node_modules',pkg,'package.json'))).version;
 const ok=t.engines.hyperframes&&['ffmpeg','ffprobe','chrome'].every(k=>!['missing','failed'].includes(checks[k]));
 const engines=Object.fromEntries(Object.entries(t.engines).map(([k,v])=>[k,ok&&v&&(k!=='blender'||checks.blender!=='failed')]));
 return {version,node:process.version,versions,checks,engines,ok};
}
