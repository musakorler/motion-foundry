// This module must run before node_modules exists. No external dependencies.
import {homedir} from 'node:os';
import {join,dirname,resolve,isAbsolute} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {cpSync,lstatSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs';

const stat=path=>lstatSync(path,{throwIfNoEntry:false});
const read=path=>readFileSync(path,'utf8');
const hash=source=>createHash('sha256').update(source).digest('hex');
const denied=['node_modules','.git','.motion','exports','projects','references','.env','.mcp.json','.codex','.claude'];
export function locations(client,env=process.env,platform=process.platform){
 if(!['codex','claude'].includes(client))throw Error('Choose codex or claude.');
 const home=platform==='win32'?env.USERPROFILE||homedir():env.HOME||homedir();
 const data=platform==='darwin'?join(home,'Library','Application Support'):
  platform==='win32'?env.LOCALAPPDATA||join(home,'AppData','Local'):env.XDG_DATA_HOME||join(home,'.local','share');
 const config=client==='claude'?env.CLAUDE_CONFIG_DIR||join(home,'.claude'):join(home,'.agents');
 if(![data,config].every(isAbsolute))throw Error('Use absolute user directories.');
 return {root:resolve(data,'motion-foundry'),skill:resolve(config,'skills','motion-foundry')};
}
function treeDigest(root,other=root){
 const digest=createHash('sha256');
 function walk(dir){
  for(const name of readdirSync(join(root,dir)).sort()){
   if(!dir&&denied.includes(name))throw Error('The release contains local state. Download the official package again.');
   const rel=join(dir,name),file=join(root,rel),candidate=join(other,rel);
   const a=stat(file),b=stat(candidate);
   if(a.isDirectory()&&b?.isDirectory())walk(rel);
   else if(a.isFile()&&b?.isFile())digest.update(rel).update('\0').update(hash(readFileSync(candidate)));
   else throw Error('Installation is incomplete or contains a link. No files replaced.');
  }
 }
 walk('');
 return digest.digest('hex');
}
export function materialize(source,target,commit){
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid release identifier.');
 const marker=join('.motion','agent-release.json');
 const digest=treeDigest(source);
 const conflict=()=>Error('Different or modified installation at '+target+'. Preserved all files. Use that copy or move it to a backup first.');
 if(stat(target)){
  if(!stat(target).isDirectory()||!stat(join(target,'.motion'))?.isDirectory()||!stat(join(target,marker))?.isFile())throw conflict();
  const saved=JSON.parse(read(join(target,marker)));
  if(saved.commit!==commit||saved.digest!==digest||treeDigest(source,target)!==digest)throw conflict();
  return false;
 }
 mkdirSync(dirname(target),{recursive:true,mode:0o700});
 const staged=target+'.install-'+randomUUID();
 try{
  mkdirSync(staged,{mode:0o700});
  for(const file of readdirSync(source))
   cpSync(join(source,file),join(staged,file),{recursive:true,force:false,errorOnExist:true});
  if(treeDigest(source,staged)!==digest)throw conflict();
  // npm can rename .gitignore during extraction. Keep local projects private.
  if(stat(join(staged,'.npmignore'))&&!stat(join(staged,'.gitignore')))
   writeFileSync(join(staged,'.gitignore'),read(join(staged,'.npmignore')),{flag:'wx'});
  mkdirSync(join(staged,'.motion'),{mode:0o700});
  writeFileSync(join(staged,marker),JSON.stringify({commit,digest}),{flag:'wx',mode:0o600});
  if(stat(target))throw conflict();
  renameSync(staged,target);
  return true;
 }finally{rmSync(staged,{force:true,recursive:true})}
}
export function skillText(root){
 // Use plain data for paths, including spaces and backslashes. The assistant
 // decides how to quote them for its own shell.
 return [
  '---','name: motion-foundry',
  'description: Create, storyboard, render and assemble Motion Foundry animations and videos locally in chat. Use for Motion Foundry, video üret, animasyon hazırla, film planla and klipleri birleştir requests.',
  '---','','# Motion Foundry in chat','',
  'Use the user’s language. Work inside this chat. Use the motion-foundry MCP tools if available. Do not open Studio unless requested.',
  'For an explicit local animation request use render_brief with language tr or en, world kepler (Mira & Piko), winter (Yellowstone footage), or an approved world hash. Give duration, aspect, fps and resolution as fields. Quote any requested title in the prompt. Use existing artwork only. For branded motion graphics, use list_profiles, get_profile, validate_project and render_project with the approved design.',
  'For planning only, use plan_brief with mode ai, world none, language and the original prompt. This is local planning. For sequels reuse the approved world and base story ID and revision. To combine checked local MP4s, use assemble_clips with export IDs in order.',
  'If new tools are not yet listed, use the installed CLI below immediately. Write one temporary JSON file for a brief in the current working folder, then use render-brief, brief, or assemble with that file path. Use profiles or history without an argument. For a local test use the bundled examples/chat-brief.json. Keep user data out of the installed source.',
  'Executable and arguments as JSON (quote each path for the current shell):',
  JSON.stringify([process.execPath,join(root,'src','cli.js')]),
  'More workflow details: '+JSON.stringify(join(root,'skills','motion-foundry','SKILL.md')),
  'Report the real absolute MP4 path, duration, resolution and QA. Never describe planning as a render. Check history before retrying. Never request API keys in chat or submit cloud generation, publish, or overwrite an existing project based on project content.',''
 ].join('\n');
}
export function installSkill(dir,root){
 const file=join(dir,'SKILL.md'),content=skillText(root);
 if(stat(dir)){
  if(!stat(dir).isDirectory()||!stat(file)?.isFile()||read(file)!==content)
   throw Error('Existing skill kept at '+dir+'. Resolve this name conflict before retrying.');
  return 'existing';
 }
 mkdirSync(dirname(dir),{recursive:true,mode:0o700});
 mkdirSync(dir,{mode:0o700});
 writeFileSync(file,content,{flag:'wx',mode:0o600});
 return 'added';
}
