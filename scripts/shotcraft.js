import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {createReadStream,createWriteStream,mkdirSync,mkdtempSync,existsSync,rmSync,renameSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {root} from './blender.js';

const rev='904cc60a5948149c203b9368ac9e162433e880f4';
const sha='96234780b7cba0ed752546e3b11fb921aaac091c7f2c30b9b5813bb8afe10112';
const base=join(root,'.motion','tools.nosync'),folder=join(base,'video-shotcraft');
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
