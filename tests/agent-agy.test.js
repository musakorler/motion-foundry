import assert from 'node:assert/strict';
import {test} from 'node:test';
import {accessSync,copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {locations} from '../scripts/agent-home.mjs';
import {preflightAgy,registerAgent} from '../scripts/agent-register.mjs';

const win=process.platform==='win32';
function lab(t){
 const home=realpathSync(mkdtempSync(join(tmpdir(),'Antigravity İzmir & test ')));
 t.after(()=>rmSync(home,{recursive:true,force:true}));
 const bin=join(home,'bin'),root=join(home,'Local Studio'),entry=join(root,'src','mcp.js');
 const config=join(home,'.gemini','config','mcp_config.json');
 const env={HOME:home,USERPROFILE:home,LOCALAPPDATA:home,PATH:bin,LANG:'en',
  MOTION_FAL_KEY:'fixture',GOOGLE_API_KEY:'fixture',OTHER_SECRET:'private-token'};
 if(win)env.SystemRoot=process.env.SystemRoot;
 for(const dir of [bin,dirname(entry),dirname(config)])mkdirSync(dir,{recursive:true});
 writeFileSync(entry,'throw Error("must not start a server during registration")');
 const run=()=>registerAgent({client:'agy',root,env});
 const cli=join(bin,win?'agy.exe':'agy');
 const fake=program=>{
  // A Windows fixture is never run. Native .exe discovery and collision tests
  // use a placeholder, with the executable mock exercised on POSIX.
  if(win)writeFileSync(cli,'fixture');
  else{
   symlinkSync(process.execPath,join(bin,'node'));
   writeFileSync(cli,'#!/usr/bin/env node\n'+
    'const fs=require("node:fs"),args=process.argv.slice(2),file='+JSON.stringify(config)+';\n'+
    'if(process.env.MOTION_FAL_KEY||process.env.GOOGLE_API_KEY||process.env.OTHER_SECRET)process.exit(7);\n'+program,{mode:0o700});
  }
 };
 return {home,bin,root,entry,env,config,run,fake};
}

test('agy requires a separately installed CLI and a dedicated global skill',t=>{
 const {home,bin,root,env,run}=lab(t);
 const cfg=locations('agy',env);
 assert.equal(cfg.skill,join(home,'.gemini','config','skills','motion-foundry'));
 assert.equal(cfg.root,locations('codex',env).root);
 const local=join(bin,'node_modules','.bin');
 mkdirSync(local,{recursive:true});
 writeFileSync(join(local,win?'agy.exe':'agy'),'reject local wrapper',{mode:0o700});
 env.PATH=local;
 assert.throws(()=>preflightAgy(root,env),/Antigravity/);
 assert.throws(run,/Antigravity/);
 assert.ok(!existsSync(cfg.skill));
});

test('agy checks exact existing registration and rejects collisions, private config and links',t=>{
 const {config,entry,root,env,fake,run,home}=lab(t);
 fake('throw Error("registration would overwrite an existing configuration")');
 const valid={command:process.execPath,args:[entry]};
 const settings=server=>JSON.stringify({mcpServers:{'motion-foundry':server}});
 writeFileSync(config,settings(valid));
 assert.equal(run().status,'existing');
 for(const text of ['{"secret":"private-token"','{"mcpServers":null}',settings({...valid,disabled:true}),
   settings({...valid,args:['private-token']}),settings({...valid,env:{TOKEN:'private-token'}}),
   settings({...valid,serverUrl:'https://example.invalid'}),settings({command:'another'})]){
  writeFileSync(config,text);
  for(const check of [run,()=>preflightAgy(root,env)])
   assert.throws(check,e=>/already exists|configuration safely/.test(e.message)&&!e.message.includes('private-token'));
  assert.equal(readFileSync(config,'utf8'),text);
 }
 if(!win){
  rmSync(config);
  symlinkSync(entry,config);
  assert.throws(run,/safely/);
  rmSync(dirname(config),{recursive:true});
  symlinkSync(home,dirname(config));
  assert.throws(()=>preflightAgy(root,env),/safely/);
 }
});

if(!win){
 test('agy installer uses the exact stdio command from a temporary checkout and keeps unrelated settings',t=>{
  const {home,root,env,entry,config,fake,run}=lab(t);
  const other={serverUrl:'https://example.invalid',headers:{TOKEN:'private-token'}};
  writeFileSync(config,JSON.stringify({mcpServers:{other}}));
  fake(`
   if(JSON.stringify(args.slice(0,4))!==JSON.stringify(['mcp','add','motion-foundry','--']))process.exit(8);
   const json=JSON.parse(fs.readFileSync(file));
   if(json.mcpServers['motion-foundry'])process.exit(9);
   json.mcpServers['motion-foundry']={command:args[4],args:args.slice(5)};
   fs.writeFileSync(file,JSON.stringify(json));
   console.log("private-token");
  `);
  const scripts=join(root,'scripts');
  mkdirSync(scripts);
  for(const file of ['install-agent.mjs','agent-register.mjs','agent-home.mjs','setup-diagnostics.mjs'])
   copyFileSync(new URL('../scripts/'+file,import.meta.url),join(scripts,file));
  writeFileSync(join(root,'package.json'),'{"version":"1.6.2"}');
  writeFileSync(join(scripts,'launch.mjs'),'// installation fixture');
  writeFileSync(join(scripts,'agent-check.mjs'),'export function checkAgent(){return {version:"1.6.2",tools:1,file:"fixture.mp4"}}');
  const result=spawnSync(process.execPath,['scripts/install-agent.mjs','agy'],{cwd:root,env,encoding:'utf8',timeout:15000});
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/Runtime · MCP · Skill · 1\.6\.2/);
  assert.match(result.stdout,/MCP · added · cli/);
  assert.match(result.stdout,/\/motion-foundry/);
  assert.doesNotMatch(result.stdout+result.stderr,/private-token/);
  assert.equal(run().status,'existing');
  assert.deepEqual(JSON.parse(readFileSync(config)).mcpServers,{other,'motion-foundry':{command:process.execPath,args:[entry]}});
  accessSync(join(locations('agy',env).skill,'SKILL.md'));
  for(const name of ['.claude','.codex','.agents'])assert.ok(!existsSync(join(home,name)));
 });
 test('agy success message without a verified write does not count',t=>{
  const {fake,run}=lab(t);
  fake('console.error("private-token")');
  assert.throws(run,e=>/could not be confirmed/.test(e.message)&&!e.message.includes('private-token'));
 });
}
