#!/usr/bin/env node
import {dirname,join,resolve} from 'node:path';
import {existsSync,lstatSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {locations,materialize,installSkill,skillStatus,upgradeRelease} from './agent-home.mjs';
import {preflightAgy,registerAgent} from './agent-register.mjs';
import {setupFailure} from './setup-diagnostics.mjs';

const source=resolve(import.meta.dirname,'..');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const installedModule=(root,name)=>import(pathToFileURL(join(root,'scripts',name)).href);
const tr=/^tr/i.test(process.env.LC_ALL||process.env.LANG||Intl.DateTimeFormat().resolvedOptions().locale);
const t=(a,b)=>tr?a:b;
const help='Motion Foundry · codex | claude | agy [--full] [--upgrade]\n'+
 'Install in the selected assistant’s user profile, verify local tools and create a short MP4. No web panel or API key.\n'+
 'Seçilen asistanın kullanıcı profiline kurar, yerel araçları doğrular ve kısa bir MP4 oluşturur.\n'+
 'Optional agy requires an existing Google Antigravity CLI. Its global skill and MCP settings are shared with the Antigravity App.\n'+
 'Use --upgrade for an unmodified previous GitHub installation. Stop active renders first.\n'+
 'Önceki GitHub sürümünü güncellemek için işlemleri durdurup --upgrade kullan.\n'+
 'Optional --full adds Blender, Remotion and Video Shotcraft. Review docs/setup.md before choosing it.';

async function main(){
 const [client,...flags]=process.argv.slice(2);
 if(client==='--help'||client==='-h'){console.log(help);return}
 if(!['codex','claude','agy'].includes(client)||new Set(flags).size!==flags.length||
    flags.some(f=>!['--full','--upgrade'].includes(f)))throw Error(help);
 const full=flags.includes('--full'),upgrade=flags.includes('--upgrade');
 const [major,minor]=process.versions.node.split('.').map(Number);
 if(major<22||major===22&&minor<19)throw Error('Install Node.js 24 LTS with npm. Minimum 22.19.');
 for(const name of ['MOTION_GEMINI_KEY','MOTION_FAL_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY','GOOGLE_API_KEY','FAL_KEY'])delete process.env[name];
 const cfg=locations(client);
 const outer=join(dirname(source),'package.json');
 const bundle=existsSync(outer)&&read(outer).name==='motion-foundry-agent'?read(outer):null;
 const version=read(join(source,'package.json')).version;
 const root=bundle?cfg.root:source;
 const host=client==='claude'?'Claude Code':client==='agy'?'Google Antigravity CLI':'Codex';
 console.log('Motion Foundry '+version+' · '+host+' · '+root);
 if(client==='agy')preflightAgy(root);
 skillStatus(cfg.skill,root,upgrade);
 const updating=bundle&&upgrade&&existsSync(root);
 if(bundle){
  if(bundle.version!==version)throw Error('Release version mismatch.');
  if(!updating)materialize(source,root,bundle.motionFoundryCommit);
  else if(!lstatSync(root).isDirectory()||!lstatSync(join(root,'.motion')).isDirectory())
   throw Error('Cannot upgrade through a link or an unmanaged folder.');
 }else if(source.split(/[\\/]/).includes('_npx')){
  throw Error('Missing installer metadata. Use the official mf.tgz release.');
 }
 const state=join(root,'.motion'),lock=join(state,'agent-setup.lock');
 mkdirSync(state,{recursive:true});
 try{writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})}
 catch{throw Error('Another setup may be running. Check '+lock+' before retrying.')}
 try{
  console.log(t('1/3 · Yerel video araçları kuruluyor ve test ediliyor…','1/3 · Preparing local video tools and tests…'));
  if(full)console.log('Full setup · https://www.remotion.dev/license');
  // An upgrade prepares a clean sibling before any live code is replaced.
  const env={...process.env,DO_NOT_TRACK:'1',HYPERFRAMES_TELEMETRY_DISABLED:'1'};
  function prepare(dir){
   try{
    execFileSync(process.execPath,[join(dir,'scripts','launch.mjs'),'--no-start',...(full?['--full']:[])],
     {cwd:dir,env,windowsHide:true,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:16*1024*1024});
   }catch(e){
    throw Error(setupFailure(e,t));
   }
   skillStatus(cfg.skill,root,upgrade);
  }
  const backup=updating&&upgradeRelease(source,root,bundle.motionFoundryCommit,prepare);
  if(backup)console.log(t('Önceki kod yedeği · ','Previous code backup · ')+backup);
  else prepare(root);
  console.log(t('2/3 · MCP araçları ve örnek video doğrulanıyor…','2/3 · Checking the MCP server and sample MP4…'));
  const {checkAgent}=await installedModule(root,'agent-check.mjs');
  const demo=await checkAgent();
  console.log('MCP · '+demo.tools+t(' araç',' tools')+' · 1280 × 720 · 24 fps · 3 s\nMP4 · '+demo.file);
  console.log('CLI · '+JSON.stringify([process.execPath,join(root,'src','cli.js'),'profiles']));
  console.log(t('Önce brief ile araç planını incele. Üretim ve indirme izinleri ayrıdır.','Use brief to review tools. Production and downloads need separate permission.'));
  console.log('CLI · '+JSON.stringify([process.execPath,join(root,'src','cli.js'),'brief',join(root,'examples','chat-brief.json')]));
  console.log('3/3 · '+host+' · '+cfg.skill);
  const skill=installSkill(cfg.skill,root,upgrade);
  if(demo.version!==version||skillStatus(cfg.skill,root)!=='existing')throw Error('Verify the installed runtime, MCP and skill before using this profile.');
  console.log('Runtime · MCP · Skill · '+version+' ✓');
  console.log('Skill · '+skill+' · '+(client==='codex'?'$':'/')+'motion-foundry');
  let registration;
  try{registration=await registerAgent({client,root})}
  catch(e){
   console.error(t('Yerel video aracı ve beceri kuruldu. MCP bağlantısı doğrulanamadı.','Local renderer and skill are installed. MCP registration is unconfirmed.'));
   throw e;
  }
  console.log('MCP · '+registration.status+' · '+registration.method);
  if(registration.method==='config-file')console.log(t('Codex ayarı yazıldı. Uygulamada etkinleştiğini kontrol et.','Codex config written. Check activation in the app.'));
  console.log(t('Şimdi sohbete yazabilirsin.','Try this in your chat.'));
  console.log(t('Motion Foundry ile Pavilion sahnesinde ışığın değiştiği 6 saniyelik bir video üret ve MP4 dosyasını göster.',
   'Use Motion Foundry to render changing daylight in the Pavilion scene for 6 seconds. Show me the MP4.'));
  console.log(t('Araçlar hemen görünmezse yeni sohbet aç veya asistanı yeniden başlat. Bu oturumda yukarıdaki CLI ile devam edebilirsin.',
   'If tools are not visible, start a new chat or restart the assistant. The CLI above works in this session.'));
 }finally{rmSync(lock,{force:true})}
}
main().catch(err=>{console.error('Motion Foundry · '+err.message);process.exitCode=1});
