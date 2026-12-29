import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createReadStream,createWriteStream,readFileSync,mkdirSync,existsSync,mkdtempSync,rmSync,renameSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {execFileSync} from 'node:child_process';

export const root = fileURLToPath(new URL('../', import.meta.url));
const mac=process.platform==='darwin', win=process.platform==='win32';
// 4.5 LTS is the last official Blender series for Intel Macs.
export const blenderVersion=mac&&process.arch==='x64'?'4.5.18':'5.3.1';
export const blenderSource='https://download.blender.org/release/Blender'+blenderVersion.split('.').slice(0,2).join('.')+'/';
const release='blender-'+blenderVersion, base=join(root,'.motion','tools.nosync'), dst=join(base,release);
export const localBlender=mac?join(dst,'Blender.app','Contents','MacOS','Blender'):join(dst,win?'blender.exe':'blender');

export async function installBlender() {
  if(existsSync(localBlender))return;
  const platform=mac?'macos':win?'windows':process.platform;
  const stem=release+'-'+platform+'-'+process.arch;
  const name=stem+(mac?'.dmg':win?'.zip':'.tar.xz');
  const expected=readFileSync(new URL('blender.sha256',import.meta.url),'utf8').split(/\r?\n/).find(l=>l.endsWith('  '+name))?.split(' ')[0];
  if(!expected)throw Error('Install Blender and set BLENDER_PATH to its executable on this system.');
  mkdirSync(base,{recursive:true});
  const tmp=mkdtempSync(join(base,'blender-')),archive=join(base,name), mount=join(tmp,'image'), stage=join(tmp,'staged');
  const run=(bin,...args)=>execFileSync(bin,args,{stdio:'inherit',windowsHide:true});
  console.log('Downloading and verifying '+name);
  let mounted=false;
  try {
    if(!existsSync(archive)){
    const response=await fetch(blenderSource+name,{signal:AbortSignal.timeout(1200000)});
    if(!response.ok)throw Error('Blender download HTTP '+response.status);
    await pipeline(response.body,createWriteStream(join(tmp,name)));
    renameSync(join(tmp,name),archive);
    }
    const hash=createHash('sha256');
    for await(const chunk of createReadStream(archive))hash.update(chunk);
    if(hash.digest('hex')!==expected){rmSync(archive);throw Error('Blender checksum mismatch')}
    if(mac){
      mkdirSync(stage);
      run('hdiutil','attach','-nobrowse','-readonly','-mountpoint',mount,archive);
      mounted=true;
      run('codesign','--verify','--deep','--strict',join(mount,'Blender.app'));
      run('ditto','--norsrc','--noextattr',join(mount,'Blender.app'),join(stage,'Blender.app'));
      run('codesign','--verify','--deep',join(stage,'Blender.app'));
      renameSync(stage,dst);
    } else {
      run('tar','-xf',archive,'-C',tmp);
      renameSync(join(tmp,stem),dst);
    }
    run(localBlender,'--version');
    rmSync(archive);
  } finally {
    if(mounted)run('hdiutil','detach',mount);
    rmSync(tmp,{recursive:true,force:true});
  }
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))await installBlender();
