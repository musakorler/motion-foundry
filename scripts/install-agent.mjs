#!/usr/bin/env node
import {dirname,join,resolve} from 'node:path';
import {existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {locations,materialize,installSkill} from './agent-home.mjs';
import {registerAgent} from './agent-register.mjs';

const source=resolve(import.meta.dirname,'..');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const installedModule=(root,name)=>import(pathToFileURL(join(root,'scripts',name)).href);
const tr=/^tr/i.test(process.env.LC_ALL||process.env.LANG||Intl.DateTimeFormat().resolvedOptions().locale);
const t=(a,b)=>tr?a:b;
const help='Motion Foundry · codex | claude [--full]\n'+
 'Install in the selected assistant’s user profile, verify local tools and create a short MP4. No web panel or API key.\n'+
 'Seçilen asistanın kullanıcı profiline kurar, yerel araçları doğrular ve kısa bir MP4 oluşturur.\n'+
 'Optional --full adds Blender, Remotion and Video Shotcraft. Review docs/setup.md before choosing it.';

async function main(){
 const [client,opt,...rest]=process.argv.slice(2);
 if(client==='--help'||client==='-h'){console.log(help);return}
 if(!['codex','claude'].includes(client)||rest.length||(opt&&opt!=='--full'))throw Error(help);
 const [major,minor]=process.versions.node.split('.').map(Number);
 if(major<22||major===22&&minor<19)throw Error('Install Node.js 24 LTS with npm. Minimum 22.19.');
 for(const name of ['MOTION_GEMINI_KEY','MOTION_FAL_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY','GOOGLE_API_KEY','FAL_KEY'])delete process.env[name];
 const cfg=locations(client);
 const outer=join(dirname(source),'package.json');
 const bundle=existsSync(outer)&&read(outer).name==='motion-foundry-agent'?read(outer):null;
 const version=read(join(source,'package.json')).version;
 const root=bundle?cfg.root:source;
 const host=client==='claude'?'Claude Code':'Codex';
 console.log('Motion Foundry '+version+' · '+host+' · '+root);
 if(bundle){
  if(bundle.version!==version)throw Error('Release version mismatch.');
  materialize(source,root,bundle.motionFoundryCommit);
 }else if(source.split(/[\\/]/).includes('_npx')){
  throw Error('Missing installer metadata. Use the official mf.tgz release.');
 }
 const state=join(root,'.motion'),lock=join(state,'agent-setup.lock');
 mkdirSync(state,{recursive:true});
 try{writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})}
 catch{throw Error('Another setup may be running. Check '+lock+' before retrying.')}
 try{
  console.log(t('1/3 · Yerel video araçları kuruluyor ve test ediliyor…','1/3 · Preparing local video tools and tests…'));
  if(opt)console.log('Full setup · https://www.remotion.dev/license');
  // Run in the permanent directory so npm and child tools never depend on npx's cache.
  const env={...process.env,DO_NOT_TRACK:'1',HYPERFRAMES_TELEMETRY_DISABLED:'1'};
  try{
   execFileSync(process.execPath,[join(root,'scripts','launch.mjs'),'--no-start',...(opt?[opt]:[])],
    {cwd:root,env,windowsHide:true,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:16*1024*1024});
  }catch(e){
   console.error((e.stdout||'').slice(-1250),(e.stderr||'').slice(-1000));
   throw Error(t('Kurulum tamamlanamadı. Bağlantını ve Node sürümünü kontrol edip komutu tekrarla.','Setup failed. Check the connection and Node version, then rerun this command.'));
  }
  console.log(t('2/3 · MCP araçları ve örnek video doğrulanıyor…','2/3 · Checking the MCP server and sample MP4…'));
  const {checkAgent}=await installedModule(root,'agent-check.mjs');
  const demo=await checkAgent();
  console.log('MCP · '+demo.tools+t(' araç',' tools')+' · 1280 × 720 · 24 fps · 3 s\nMP4 · '+demo.file);
  console.log('CLI · '+JSON.stringify([process.execPath,join(root,'src','cli.js'),'profiles']));
  console.log(t('Bu oturumda yeni bir video için render-brief ile kendi JSON dosyanı kullan.','For another video in this session, use render-brief with your own local JSON file.'));
  console.log('CLI · '+JSON.stringify([process.execPath,join(root,'src','cli.js'),'render-brief',join(root,'examples','chat-brief.json')]));
  console.log('3/3 · '+host+' · '+cfg.skill);
  const skill=installSkill(cfg.skill,root);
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
  console.log(t('Motion Foundry ile Mira’nın sağa ilerlediği 6 saniyelik dikey bir video üret ve MP4 dosyasını göster.',
   'Use Motion Foundry to render Mira moving to the right in a 6-second portrait video. Show me the MP4.'));
  console.log(t('Araçlar hemen görünmezse yeni sohbet aç veya asistanı yeniden başlat. Bu oturumda yukarıdaki CLI ile devam edebilirsin.',
   'If tools are not visible, start a new chat or restart the assistant. The CLI above works in this session.'));
 }finally{rmSync(lock,{force:true})}
}
main().catch(err=>{console.error('Motion Foundry · '+err.message);process.exitCode=1});
