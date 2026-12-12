import {installShotcraft} from './shotcraft.js';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {installBlender} from './blender.js';
import {root,tools,diagnose,hyperEnv,hf} from '../src/runtime.js';

process.chdir(root);
const flags=new Set(process.argv.slice(2));
const full=flags.has('--full');
mkdirSync('.motion',{recursive:true});
const opts={windowsHide:true,stdio:'inherit'};
if(!tools().chrome || flags.has('--browser')){
 const run=(cmd,output)=>execFileSync(process.execPath,[hf,'browser',cmd],{...opts,env:hyperEnv({...tools(),chrome:null}),...(output?{encoding:'utf8',stdio:['ignore','pipe','inherit']}:{})});
 run('ensure');
 const path=run('path',true).trim().split(/\r?\n/).find(p=>existsSync(p.trim()));
 if(!path)throw Error('Install Chrome or set CHROME_PATH and retry setup.');
 writeFileSync('.motion/browser.txt',path.trim());
}
if(full || flags.has('--remotion')){
 console.log('Remotion is separately licensed. Check https://www.remotion.dev/license before commercial use.');
 const npm=process.env.npm_execpath||join(process.execPath,'..',process.platform==='win32'?'node_modules/npm/bin/npm-cli.js':'../lib/node_modules/npm/bin/npm-cli.js');
 execFileSync(process.execPath,[npm,'ci','--no-fund','--no-audit'],{...opts,cwd:join(root,'engines/remotion')});
}
if(full||flags.has('--shotcraft'))await installShotcraft();
if((full||flags.has('--blender'))&&!tools().blender)await installBlender();
const report=await diagnose();
console.log(report);
if(!report.ok || ((full||flags.has('--blender'))&&(!report.engines.blender || report.checks.blender==='failed'))||((full||flags.has('--remotion'))&&!report.engines.remotion)){
 throw Error('Incomplete setup. See checks above and docs/setup.md.');
}
if(full&&!flags.has('--no-connect'))execFileSync(process.execPath,[join(root,'scripts/connect.js'),'all'],opts);
console.log('Studio ready. Run npm start. Test the export with npm run smoke.');
