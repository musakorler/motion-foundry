import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {createReadStream,createWriteStream,mkdirSync,mkdtempSync,existsSync,rmSync,renameSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {root} from './blender.js';

const rev='7c8f06b6720833a48809f2201d8085b78fa4a486';
const sha='332bcc71b35f90d4f6c69d65e69ded1151f4c0659c1404837a327333b06b9004';
const base=join(root,'.motion','tools.nosync'),folder=join(base,'video-shotcraft-'+rev.slice(0,12));
export const shotcraft=join(folder,'references','shots');
export async function installShotcraft(){
 if(existsSync(shotcraft)&&existsSync(join(folder,'LICENSE')))return;
 mkdirSync(base,{recursive:true});
 const tmp=mkdtempSync(join(base,'shots-'));
 const zip=join(tmp,'shots.tar.gz');
 try{
  let archive=process.env.MOTION_SHOTCRAFT_ARCHIVE;
  if(!archive){
   console.log('Downloading Video Shotcraft reference library');
   const r=await fetch('https://codeload.github.com/Vincentwei1021/video-shotcraft/tar.gz/'+rev,{signal:AbortSignal.timeout(600000)});
   if(!r.ok)throw Error('Video Shotcraft HTTP '+r.status);
   await pipeline(r.body,createWriteStream(zip));
   archive=zip;
  }
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(archive))hash.update(chunk);
  if(hash.digest('hex')!==sha)throw Error('Shotcraft archive checksum mismatch');
  const prefix='video-shotcraft-'+rev;
  // Only reference material. Never run upstream scripts or copy demos and client assets.
  execFileSync('tar',['-xzf',archive,'-C',tmp,...['LICENSE','references','SKILL.md','README.md','README_TR.md'].map(n=>prefix+'/'+n)],{windowsHide:true});
  if(!existsSync(join(tmp,prefix,'references/shots/camera')))throw Error('Incomplete shot library');
  renameSync(join(tmp,prefix),folder);
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
