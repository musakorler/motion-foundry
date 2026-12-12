import {join} from 'node:path';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {root} from '../src/runtime.js';
const entry=join(root,'src','mcp.js');
const server={command:process.execPath,args:[entry]};
const config={mcpServers:{'motion-foundry':server}};
const codex='[mcp_servers.motion-foundry]\ncommand = '+JSON.stringify(server.command)+'\nargs = '+JSON.stringify(server.args)+'\ntool_timeout_sec = 1800\n';
const candidates={
 codex:['.codex','config.toml',codex],
 claude:['.','.mcp.json',JSON.stringify(config,null,2)],
 gemini:['.gemini','settings.json',JSON.stringify({mcpServers:{'motion-foundry':{...server,timeout:1800000}}},null,2)]
};
const action=process.argv[2];
if(!action){
 console.log('Codex configuration\n'+codex+'\nClaude Desktop / Claude Code / Gemini CLI\n'+JSON.stringify(config,null,2));
 console.log('Run npm run connect -- codex, claude, gemini or all for project-local registration. Restart your host and approve this trusted project.');
}else{
 if(action!=='all'&&!Object.hasOwn(candidates,action))throw Error('Expected codex, claude, gemini or all');
 for(const [key,[dir,name,content]] of Object.entries(candidates)){
  if(action!=='all'&&action!==key)continue;
  const file=join(root,dir,name);
  if(existsSync(file)){
   console.log('Kept existing '+file+'. Merge the following block if needed:\n'+content);continue;
  }
  mkdirSync(join(root,dir),{recursive:true});
  writeFileSync(file,content+'\n',{flag:'wx',mode:0o600});console.log('Created '+file);
 }
}
