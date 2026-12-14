// User-scoped stdio registration. Keep host output private (it can include credentials).
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {accessSync,constants,lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {homedir,tmpdir} from 'node:os';
import {delimiter,dirname,isAbsolute,join,resolve} from 'node:path';

const name='motion-foundry',timeout=1800,win=process.platform==='win32';
const conflict=()=>Error('A different or disabled motion-foundry registration already exists. Review it in your assistant before trying again.');
const unsafe=()=>Error('Could not verify the user configuration safely. Review your assistant settings and retry.');
const missing=client=>Error('Install the '+(client==='codex'?'Codex':client==='agy'?'Google Antigravity':'Claude Code')+' CLI, make '+client+' available on PATH and try again.');
const fileExists=file=>{try{return statSync(file).isFile()}catch{return false}};
function sameFile(a,b){
 if(typeof a!=='string'||!isAbsolute(a))return false;
 try{return realpathSync(a)===realpathSync(b)}catch{return false}
}

function executable(client,env,home){
 const dirs=(env.PATH||env.Path||'').split(delimiter).filter(isAbsolute);
 if(client!=='agy')dirs.push(join(home,'.local','bin'),dirname(process.execPath));
 if(client==='codex'){
  dirs.push(join(env.CODEX_HOME,'packages','standalone','current','bin'));
  if(process.platform==='darwin'){
   for(const apps of ['/Applications',join(home,'Applications')]){
    dirs.push(join(apps,'Codex.app','Contents','Resources'));
   }
  }
 }
 for(const folder of new Set(dirs)){
  // npx prepends project-local executable directories to PATH.
  if(client==='agy'&&folder.toLowerCase().split(/[\\/]/).includes('node_modules'))continue;
  const bin=join(folder,client+(win?'.exe':''));
  try{accessSync(bin,constants.X_OK);if(fileExists(bin))return [bin]}catch{}
  // Never pass paths to cmd.exe. Resolve npm wrappers to the actual JS/native entry.
  if(win&&client!=='agy'){
   const pkg=join(folder,'node_modules',client==='codex'?'@openai/codex':'@anthropic-ai/claude-code');
   for(const file of (client==='codex'?['bin/codex.js']:['bin/claude.exe','cli-wrapper.cjs','cli.js'])){
    const path=join(pkg,file);
    if(fileExists(path))return file.endsWith('.exe')?[path]:[process.execPath,path];
   }
  }
 }
}

function read(file){
 try{
  if(!lstatSync(file).isFile())throw unsafe();
  return readFileSync(file,'utf8');
 }catch(e){if(e.code==='ENOENT')return null;throw unsafe()}
}
function matches(server,entry){
 return (server?.type??'stdio')==='stdio'&&server?.enabled!==false&&server?.disabled!==true&&sameFile(server?.command,process.execPath)
  &&Array.isArray(server.args)&&server.args.length===1&&sameFile(server.args[0],entry);
}

function claude(run,config,entry){
 // 'claude mcp get' can start the configured program. Inspect only the named
 // user setting instead, so a pre-existing collision is never executed.
 const check=()=>{
  const text=read(config);if(text===null)return false;
  let settings;
  try{settings=JSON.parse(text)}catch{throw unsafe()}
  if(!settings||typeof settings!=='object'||Array.isArray(settings))throw unsafe();
  const servers=settings.mcpServers??{};
  if(typeof servers!=='object'||Array.isArray(servers))throw unsafe();
  if(!Object.hasOwn(servers,name))return false;
  if(!matches(servers[name],entry))throw conflict();
  return true;
 };
 if(check())return {status:'existing'};
 const result=run(['mcp','add','--scope','user','--transport','stdio',name,'--',process.execPath,entry]);
 if(result.status!==0||!check())throw Error('Claude Code user registration could not be confirmed. Check claude mcp get motion-foundry and retry.');
 return {status:'added'};
}

// agy mcp add can replace an existing record. Check only the global JSON.
// Do not run any configured server or expose host output during discovery.
function agyState(home,entry){
 if(!isAbsolute(home))throw unsafe();
 const config=join(home,'.gemini','config');
 for(const path of [dirname(config),config]){
  const st=lstatSync(path,{throwIfNoEntry:false});
  if(st&&!st.isDirectory())throw unsafe();
 }
 const file=join(config,'mcp_config.json');
 const raw=read(file);
 if(raw===null)return false;
 let settings;
 try{settings=JSON.parse(raw)}catch{throw unsafe()}
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(!object(settings))throw unsafe();
 if(!Object.hasOwn(settings,'mcpServers'))return false;
 const servers=settings.mcpServers;
 if(!object(servers))throw unsafe();
 if(!Object.hasOwn(servers,name))return false;
 const server=servers[name];
 if(!matches(server,entry)||['serverUrl','url','httpUrl','sseUrl'].some(k=>Object.hasOwn(server,k))
    ||(server.env!=null&&(!object(server.env)||Object.keys(server.env).length)))throw conflict();
 return true;
}

const userHome=env=>win?(env.USERPROFILE||env.HOME||homedir()):(env.HOME||homedir());
export function preflightAgy(root,env=process.env){
 const home=userHome(env);
 if(!executable('agy',env,home))throw missing('agy');
 agyState(home,resolve(root,'src','mcp.js'));
}

function agy(run,home,entry){
 if(agyState(home,entry))return {status:'existing'};
 const result=run(['mcp','add',name,'--',process.execPath,entry]);
 if(result.status!==0||!agyState(home,entry))
  throw Error('Antigravity registration could not be confirmed. Check agy mcp list and your user settings.');
 return {status:'added'};
}

const section='[mcp_servers.'+name+']';
const block=entry=>section+'\ncommand = '+JSON.stringify(process.execPath)+'\nargs = ['+JSON.stringify(entry)+']\n';
function codex(run,file,entry){
 mkdirSync(dirname(file),{recursive:true,mode:0o700});
 // CLI-less desktop fallback only creates a new file. Existing TOML is never
 // parsed or rewritten heuristically. The caller must report pending activation.
 if(!run){
  const settings=block(entry)+'tool_timeout_sec = '+timeout+'\n';
  const before=read(file);
  if(before!==null&&before!==settings)throw missing('codex');
  if(before===null){
   try{writeFileSync(file,settings,{flag:'wx',mode:0o600})}catch{throw missing('codex')}
  }
  if(read(file)!==settings)throw unsafe();
  return {status:before===null?'added':'existing',method:'config-file',toolTimeoutSec:timeout};
 }
 const check=()=>{
  const result=run(['mcp','get',name,'--json']);
  if(result.status!==0){
   if(result.status===1&&/No MCP server named ['"]motion-foundry['"] found/i.test(result.stderr))return null;
   throw unsafe();
  }
  let server;
  try{server=JSON.parse(result.stdout)}catch{throw unsafe()}
  if(server.name!==name||server.enabled===false||!matches(server.transport,entry))throw conflict();
  return server;
 };
 read(file); // Refuse symlinks and non-files before invoking a writer.
 const existing=check();
 if(existing)return {status:'existing',toolTimeoutSec:existing.tool_timeout_sec??60};
 if(run(['mcp','add',name,'--',process.execPath,entry]).status!==0)
  throw Error('Codex user registration failed. Check codex mcp get motion-foundry and retry.');
 let current=check();
 if(!current)throw unsafe();
 // mcp add has no tool timeout flag. Only extend our exact, freshly generated
 // table. Different client spellings or concurrent edits keep client defaults.
 if(current.tool_timeout_sec==null){
  const raw=read(file),needle=block(entry);
  if(raw&&raw.split(section).length===2&&raw.includes(needle)){
   const next=raw.replace(needle,()=>needle+'tool_timeout_sec = '+timeout+'\n');
   const temp=file+'.'+randomUUID()+'.tmp';
   try{
    writeFileSync(temp,next,{flag:'wx',mode:0o600});
    if(read(file)===raw)renameSync(temp,file);
   }finally{rmSync(temp,{force:true})}
   current=check();
   if(!current)throw unsafe();
  }
 }
 return {status:'added',toolTimeoutSec:current.tool_timeout_sec??60};
}

export function registerAgent({client,root,env=process.env}){
 if(!['codex','claude','agy'].includes(client))throw Error('Choose codex, claude or agy.');
 if(typeof root!=='string'||!isAbsolute(root)||!fileExists(join(root,'src','mcp.js')))throw Error('Set root to the installed Motion Foundry directory.');
 const entry=resolve(root,'src','mcp.js');
 const home=userHome(env);
 const child=client==='agy'?Object.fromEntries(Object.entries(env).filter(([key])=>
  /^(HOME|USERPROFILE|LOCALAPPDATA|APPDATA|PATH|SYSTEMROOT|TEMP|TMPDIR|TMP|LANG|LC_ALL)$/i.test(key))):{...env};
 child.NO_COLOR='1';
 delete child.MOTION_GEMINI_KEY;
 delete child.MOTION_FAL_KEY;
 if(client==='codex')child.CODEX_HOME=resolve(env.CODEX_HOME||join(home,'.codex'));
 if(client==='claude'&&env.CLAUDE_CONFIG_DIR)child.CLAUDE_CONFIG_DIR=resolve(env.CLAUDE_CONFIG_DIR);
 const bin=executable(client,child,home);
 if(client!=='codex'&&!bin)throw missing(client);
 // Avoid project-specific registrations and hooks in the caller's checkout.
 const cwd=mkdtempSync(join(tmpdir(),'motion-register-'));
 const run=bin&&(args=>spawnSync(bin[0],[...bin.slice(1),...args],{cwd,env:child,stdio:['ignore','pipe','pipe'],
  encoding:'utf8',timeout:90000,windowsHide:true,maxBuffer:1024*1024}));
 try{
  const outcome=client==='codex'?codex(run,join(child.CODEX_HOME,'config.toml'),entry):
   client==='agy'?agy(run,home,entry):claude(run,join(child.CLAUDE_CONFIG_DIR||home,'.claude.json'),entry);
  return {client,name,entry,method:'cli',...outcome};
 }finally{rmSync(cwd,{force:true,recursive:true})}
}
