import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,delimiter,join} from 'node:path';
import {registerAgent} from '../scripts/agent-register.mjs';

// No network, credentials, real client executables or existing user configuration.
function lab(t,client){
 const home=mkdtempSync(join(tmpdir(),'motion agent config '));
 t.after(()=>rmSync(home,{recursive:true,force:true}));
 const root=join(home,'Studio & Test'),bin=join(home,'bin'),entry=join(root,'src','mcp.js');
 const env={HOME:home,USERPROFILE:home,CODEX_HOME:join(home,'codex dir'),CLAUDE_CONFIG_DIR:join(home,'claude dir'),
  PATH:[bin,dirname(process.execPath)].join(delimiter),MOTION_GEMINI_KEY:'fixture',MOTION_FAL_KEY:'fixture'};
 if(process.platform==='win32')env.SystemRoot=process.env.SystemRoot;
 const config=client==='codex'?join(env.CODEX_HOME,'config.toml'):join(env.CLAUDE_CONFIG_DIR,'.claude.json');
 const cli=process.platform==='win32'?join(bin,'node_modules',client==='codex'?'@openai/codex/bin/codex.js':'@anthropic-ai/claude-code/cli.js'):join(bin,client);
 for(const folder of [dirname(entry),dirname(cli),dirname(config)])mkdirSync(folder,{recursive:true});
 writeFileSync(join(home,'package.json'),'{"type":"commonjs"}');
 writeFileSync(entry,'// fixture');
 const fake=program=>writeFileSync(cli,'#!/usr/bin/env node\n'+
  'if(process.env.MOTION_GEMINI_KEY||process.env.MOTION_FAL_KEY)process.exit(90);\n'+
  'const args=process.argv.slice(2),file='+JSON.stringify(config)+';\n'+program,{mode:0o700});
 const run=()=>registerAgent({client,root,env});
 return {fake,run,root,entry,home,config,env};
}

test('Claude registration uses user scope and literal paths, keeps existing servers and never runs a collision',t=>{
 const {fake,run,config,entry,env}=lab(t,'claude');
 const unrelated={type:'http',url:'https://example.invalid',headers:{token:'sensitive-marker'}};
 writeFileSync(config,JSON.stringify({mcpServers:{other:unrelated}}));
 fake(`
 const fs=require('node:fs');
 const json=JSON.parse(fs.readFileSync(file));
 if(JSON.stringify(args.slice(0,8))!==JSON.stringify(['mcp','add','--scope','user','--transport','stdio','motion-foundry','--']))process.exit(2);
 if(json.mcpServers['motion-foundry'])process.exit(3);
 json.mcpServers['motion-foundry']={type:'stdio',command:args[8],args:args.slice(9)};
 fs.writeFileSync(file,JSON.stringify(json));
 `);
 const result=run();
 assert.equal(result.status,'added');
 assert.equal(result.method,'cli');
 assert.equal(run().status,'existing');
 assert.ok(!JSON.stringify(result).includes('sensitive-marker'));
 const servers=JSON.parse(readFileSync(config)).mcpServers;
 assert.deepEqual(servers.other,unrelated);
 assert.deepEqual(servers['motion-foundry'],{type:'stdio',command:process.execPath,args:[entry]});
 assert.ok(!existsSync(join(env.CODEX_HOME,'config.toml')));
 const collision=JSON.stringify({mcpServers:{'motion-foundry':unrelated}});
 writeFileSync(config,collision);
 assert.throws(run,/already exists/);
 assert.equal(readFileSync(config,'utf8'),collision);
});

test('Codex verifies CLI writes and adds a timeout only to its own fresh server',t=>{
 const {fake,run,config,entry,env}=lab(t,'codex');
 const before='# keep me\n[mcp_servers.other]\ncommand = "other-command"\n';
 writeFileSync(config,before);
 fake(`
 const fs=require('node:fs');
 const old=fs.readFileSync(file,'utf8');
 const tag='[mcp_servers.motion-foundry]';
 if(args[0]!=='mcp'||args[2]!=='motion-foundry')process.exit(4);
 if(args[1]==='get'&&args[3]==='--json'){
  if(!old.includes(tag)){console.error("Error: No MCP server named 'motion-foundry' found.");process.exit(1)}
  const own=old.split(tag)[1];
  const command=JSON.parse(own.match(/command = (.+)/)[1]);
  const argv=JSON.parse(own.match(/args = (.+)/)[1]);
  console.log(JSON.stringify({name:'motion-foundry',enabled:true,transport:{type:'stdio',command,args:argv},tool_timeout_sec:own.includes('tool_timeout_sec = 1800')?1800:null}));
 }else if(args[1]==='add'&&args[3]==='--'&&!old.includes(tag)){
  fs.appendFileSync(file,tag+'\\ncommand = '+JSON.stringify(args[4])+'\\nargs = '+JSON.stringify(args.slice(5))+'\\n');
 }else process.exit(5);
 `);
 const result=run();
 assert.equal(result.status,'added');
 assert.equal(result.toolTimeoutSec,1800);
 const saved=readFileSync(config,'utf8');
 assert.ok(saved.startsWith(before));
 assert.ok(saved.includes(JSON.stringify(entry)));
 assert.equal(run().status,'existing');
 assert.equal(readFileSync(config,'utf8'),saved);
 assert.ok(!existsSync(join(env.CLAUDE_CONFIG_DIR,'.claude.json')));
 const collision=saved.replace(JSON.stringify(entry),JSON.stringify(entry+'.other'));
 writeFileSync(config,collision);
 assert.throws(run,/already exists/);
 assert.equal(readFileSync(config,'utf8'),collision);
});

test('Registration fails closed for invalid settings or ambiguous CLI errors',t=>{
 const {fake,run,config}=lab(t,'codex');
 fake('console.error("invalid configuration sensitive-marker");process.exit(1)');
 const secret='sensitive-marker';
 writeFileSync(config,secret);
 assert.throws(run,e=>/configuration safely/.test(e.message)&&!e.message.includes(secret));
 assert.equal(readFileSync(config,'utf8'),secret);
 const claude=lab(t,'claude');
 claude.fake('process.exit(0)');
 writeFileSync(claude.config,'{"broken":"sensitive-marker"');
 assert.throws(claude.run,e=>!e.message.includes(secret));
 assert.throws(()=>registerAgent({client:'all',root:claude.root}),/Choose/);
 assert.throws(()=>registerAgent({client:'claude',root:'relative/path'}),/root/);
});
