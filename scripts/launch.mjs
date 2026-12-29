// Runs before dependencies exist. Requires Node and npm, but no global packages.
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {join,dirname,resolve,delimiter} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setupEnvironment} from './setup-diagnostics.mjs';

const script=fileURLToPath(import.meta.url);
const read=file=>JSON.parse(readFileSync(file,'utf8'));
function fingerprint(root,full){
 const hash=createHash('sha256').update([process.platform,process.arch,process.versions.modules].join('-'));
 const files=['package.json','package-lock.json','scripts/setup.js'];
 if(full)files.push('engines/remotion/package.json','engines/remotion/package-lock.json','scripts/blender.js','scripts/shotcraft.js');
 for(const name of files)hash.update(readFileSync(join(root,name)));
 return hash.digest('hex');
}
function installed(root){
 try{
  const {dependencies,optionalDependencies}=read(join(root,'package.json'));
  const lock=read(join(root,'package-lock.json'));
  const names=Object.keys(dependencies);
  const media='@mkpkg/ffmpeg-'+process.platform+'-'+process.arch;
  if(optionalDependencies?.[media]){
   const needed=['ffmpeg','ffprobe'].filter(name=>!process.env['HYPERFRAMES_'+name.toUpperCase()+'_PATH']);
   if(needed.length){
    names.push(media);
    const bin=join(root,'node_modules',media,'bin');
    if(!needed.every(name=>existsSync(join(bin,name+(process.platform==='win32'?'.exe':'')))))return false;
   }
  }
  return names.every(name=>{
   const installed=read(join(root,'node_modules',name,'package.json'));
   return installed.version===lock.packages['node_modules/'+name].version;
  });
 }catch{return false}
}
function npm(root,args){
 // Call npm's JS entry directly on Windows. No shell interpolation or PowerShell.
 const win=process.platform==='win32';
 const folders=[dirname(process.execPath),...(win?(process.env.PATH||'').split(delimiter).filter(Boolean):[])];
 const cli=folders.map(folder=>join(folder,win?'node_modules':'../lib/node_modules','npm/bin/npm-cli.js')).find(f=>existsSync(f));
 if(win&&!cli)throw Error('npm is missing. Install Node.js with npm from https://nodejs.org/ and reopen Terminal.');
 const env=setupEnvironment();
 try{execFileSync(cli?process.execPath:'npm',cli?[cli,...args]:args,{cwd:root,env,stdio:'inherit',windowsHide:true})}
 catch(e){
  if(e.code==='ENOENT')throw Error('Install Node.js with npm, then reopen Terminal.');
  throw Error('npm '+args.join(' ')+' failed. Check the output above and docs/setup.md.');
 }
}

export function prepare(root,{full=false}={},run=npm){
 const state=join(root,'.motion'),stamp=join(state,'launch.json'),lock=join(state,'launch.lock');
 mkdirSync(state,{recursive:true});
 try{writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})}
 catch(e){
  if(e.code==='EEXIST')throw Error('Setup lock found. Wait for setup. After an interruption confirm it has stopped before removing .motion/launch.lock.');
  throw e;
 }
 try{
  let previous;
  try{previous=read(stamp)}catch{}
  const base=fingerprint(root,false);
  const extras=full?fingerprint(root,true):null;
  const refresh=previous?.base!==base||!installed(root);
  if(!refresh&&(!full||(previous.full===extras&&installed(join(root,'engines','remotion')))))return false;
  if(existsSync(join(state,'render.lock')))throw Error('An export is running. Finish the export before setup.');
  // A failed repair must not leave an old success marker behind.
  if(refresh)rmSync(stamp,{force:true});
  if(refresh)run(root,['ci','--no-audit','--no-fund','--include=optional']);
  run(root,full?['run','setup','--','--full','--no-connect']:['run','setup']);
  run(root,['test']);
  const temp=stamp+'.'+randomUUID()+'.tmp';
  writeFileSync(temp,JSON.stringify({base,full:extras})+'\n',{flag:'wx',mode:0o600});
  renameSync(temp,stamp);
  return true;
 }finally{rmSync(lock,{force:true})}
}

async function main(){
 const flags=new Set(process.argv.slice(2));
 if(flags.has('--help')||[...flags].some(f=>!['--full','--no-start','--no-open'].includes(f))){
  console.log('node scripts/launch.mjs [--full] [--no-start] [--no-open]');
  if(!flags.has('--help'))process.exitCode=1;
  return;
 }
 const [major,minor]=process.versions.node.split('.').map(Number);
 if(major<22||(major===22&&minor<19))throw Error('Node.js 22.19+ required. Install Node.js 26 LTS with npm and reopen Terminal.');
 const root=dirname(dirname(script));
 process.chdir(root);
 const full=flags.has('--full');
 if(full)console.log('Full setup includes Blender and Remotion. Check https://www.remotion.dev/license before commercial use.');
 const changed=prepare(root,{full});
 console.log(changed?'Motion Foundry · Setup complete.':'Motion Foundry · Using this installation.');
 if(flags.has('--no-start'))return;
 // Keep one foreground process so Ctrl+C also stops the HTTP server on Windows.
 process.argv=[process.execPath,join(root,'src','cli.js'),'studio'];
 if(flags.has('--no-open'))process.argv.push('--no-open');
 await import('../src/cli.js');
}
if(import.meta.main||(process.argv[1]&&resolve(process.argv[1])===script)){
 try{await main()}catch(e){console.error('Motion Foundry · '+e.message);process.exitCode=1}
}
