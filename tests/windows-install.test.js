import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {setupEnvironment,setupFailure} from '../scripts/setup-diagnostics.mjs';

const en=(_,english)=>english,tr=(turkish)=>turkish;
const source=file=>new URL('../'+file,import.meta.url);
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'Motion Windows & test '));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 mkdirSync(join(root,'scripts'));
 return root;
}

test('Windows npm setup uses the system CA store only in its own supported child process',()=>{
 const env={Node_Options:'--no-warnings',MOTION_FAL_KEY:'secret'};
 const flags=new Set(['--use-system-ca']);
 const result=setupEnvironment(env,'win32',flags);
 assert.deepEqual(result,{Node_Options:'--no-warnings --use-system-ca'});
 assert.deepEqual(setupEnvironment(result,'win32',flags),result);
 assert.deepEqual(env,{Node_Options:'--no-warnings',MOTION_FAL_KEY:'secret'});
 assert.deepEqual(setupEnvironment({},'win32',new Set()),{});
 for(const os of ['linux','darwin'])assert.deepEqual(setupEnvironment({},os,flags),{});
 const custom={NODE_OPTIONS:'--no-use-system-ca'};
 assert.deepEqual(setupEnvironment(custom,'win32',flags),custom);
});

test('Setup separates certificate, access, lock, npm, browser and TAP failures',()=>{
 const tls=setupFailure({stderr:'npm error code UNABLE_TO_VERIFY_LEAF_SIGNATURE\nhttps://user:secret@proxy.example'},en);
 assert.match(tls,/UNABLE_TO_VERIFY_LEAF_SIGNATURE.*TLS/);
 assert.doesNotMatch(tls,/secret/);
 assert.match(setupFailure({stderr:'npm error code ENOTFOUND'},tr),/ENOTFOUND.*proxy/);
 assert.match(setupFailure({stderr:'Motion Foundry · Setup lock found. Wait for setup.'},en),/Setup lock/);
 assert.match(setupFailure({stderr:'Motion Foundry · npm is missing. Install Node.js with npm.'},en),/npm is missing/);
 assert.match(setupFailure({stderr:'Error: Install Chrome or set CHROME_PATH\nMotion Foundry · npm run setup failed.'},en),/npm run setup\nError: Install Chrome/);
 const output=setupFailure({stdout:'not ok 1 - assembly in a Windows folder\r\n  ---\r\n  error: ffmpeg failed\r\n'+'ok 2 - other\n'.repeat(300),
  stderr:'Motion Foundry · npm test failed.'},tr);
 assert.match(output,/npm test[\s\S]*assembly in a Windows folder[\s\S]*ffmpeg failed/);
 assert.doesNotMatch(output,/Bağlantı|other/);
});

test('Failed local tests retain the cause, release the lock and stop before assistant setup',t=>{
 const root=fixture(t);
 for(const name of ['install-agent.mjs','agent-home.mjs','agent-register.mjs','setup-diagnostics.mjs'])
  copyFileSync(source('scripts/'+name),join(root,'scripts',name));
 writeFileSync(join(root,'package.json'),'{"version":"1.0.0"}');
 writeFileSync(join(root,'scripts','launch.mjs'),[
  'console.log("✖ assembly in a Windows folder (4ms)\\n✖ failing tests:\\n\\ntest at tests/assembly.test.js:4:1");',
  'console.log("✖ assembly in a Windows folder (4ms)\\n  Error: ffmpeg concat failed");',
  'console.log("  at very long diagnostics\\n".repeat(300));',
  'console.error("Motion Foundry · npm test failed.");process.exitCode=1;'
 ].join('\n'));
 const env={HOME:root,USERPROFILE:root,LOCALAPPDATA:root,CLAUDE_CONFIG_DIR:root,LANG:'en',PATH:dirname(process.execPath)};
 if(process.platform==='win32')env.SystemRoot=process.env.SystemRoot;
 const result=spawnSync(process.execPath,['scripts/install-agent.mjs','claude'],{cwd:root,env,encoding:'utf8',timeout:20000});
 assert.equal(result.status,1,result.stderr);
 assert.match(result.stderr,/npm test[\s\S]*assembly in a Windows folder[\s\S]*ffmpeg concat failed/);
 assert.doesNotMatch(result.stderr,/connection|very long diagnostics/i);
 assert.equal(existsSync(join(root,'.motion','agent-setup.lock')),false);
 assert.equal(existsSync(join(root,'skills')),false);
 assert.equal(existsSync(join(root,'.claude.json')),false);
});

test('Windows bootstrap pins the x64 archive and requires a hash match before extraction',()=>{
 const script=readFileSync(source('scripts/windows-node.cmd'),'utf8');
 const version=script.match(/set "version=(v\d+\.\d+\.\d+)"/)[1];
 const hash=readFileSync(source('scripts/node.sha256'),'utf8').split(/\r?\n/).find(line=>line.endsWith('  node-'+version+'-win-x64.zip'));
 assert.match(hash,/^[0-9a-f]{64}  node-v/);
 assert.match(script,/--proto "=https" --proto-redir "=https"/);
 assert.match(script,/certutil\.exe" -hashfile .* SHA256[\s\S]*findstr\.exe" .*%expected%[\s\S]*if errorlevel 1 goto checksum[\s\S]*tar\.exe" -xf/);
});

if(process.platform==='win32'&&process.arch==='x64'){
 test('Windows commands route an existing Node to one assistant, Studio, or setup only',t=>{
  const root=fixture(t);
  // No hash manifest in this fixture. A failed Node probe cannot start a download.
  for(const file of ['Install.cmd','Quickstart.cmd','Studio.cmd','scripts/windows-node.cmd'])copyFileSync(source(file),join(root,file));
  for(const name of ['install-agent.mjs','launch.mjs'])
   writeFileSync(join(root,'scripts',name),'console.log(JSON.stringify(process.argv.slice(1)));');
  const run=command=>spawnSync(process.env.ComSpec,['/d','/c',command],{cwd:root,encoding:'utf8',windowsVerbatimArguments:true,
   env:{SystemRoot:process.env.SystemRoot,PATH:dirname(process.execPath)},timeout:15000});
  for(const [command,name,...args] of [
   ['Install.cmd -Agent claude','install-agent.mjs','claude'],
   ['Install.cmd -Agent codex','install-agent.mjs','codex'],
   ['Quickstart.cmd -NoStart','launch.mjs','--no-start'],
   ['Install.cmd -NoStart','launch.mjs','--full','--no-start'],
   ['Studio.cmd','launch.mjs']
  ]){
   const result=run(command);
   assert.equal(result.status,0,command+' '+result.stdout+' '+result.stderr);
   assert.deepEqual(JSON.parse(result.stdout.trim()),[join(root,'scripts',name),...args]);
  }
  assert.equal(run('Install.cmd -Agent unknown').status,2);
  writeFileSync(join(root,'scripts','launch.mjs'),'process.exitCode=1;');
  assert.equal(run('Quickstart.cmd -NoStart').status,1);
 });
}
