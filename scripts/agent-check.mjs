// Verify the exact stdio server the host will launch. No HTTP listener.
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {join,resolve} from 'node:path';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {checksum} from '../src/quality.js';
import {root,version} from '../src/runtime.js';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
async function verified(id){
 if(!/^\d{8}T\d{9}Z-[a-z][a-z0-9-]+$/.test(id))throw Error('Unexpected demo identifier.');
 const dir=join(root,'exports',id),file=join(dir,'movie.mp4');
 const {qa,passed}=read(join(dir,'report.json'));
 if(!passed||qa.width!==1280||qa.height!==720||qa.frames!==72||Math.abs(qa.fps-24)>.001||qa.hash!==await checksum(file))
  throw Error('Demo verification failed.');
 return {id,file,frames:qa.frames};
}
export async function checkAgent(){
 const client=new Client({name:'motion-foundry-setup',version:read(join(root,'package.json')).version});
 const transport=new StdioClientTransport({command:process.execPath,args:[join(root,'src','mcp.js')],cwd:root,
  env:Object.fromEntries(['CHROME_PATH','HYPERFRAMES_BROWSER_PATH','HYPERFRAMES_FFMPEG_PATH','HYPERFRAMES_FFPROBE_PATH'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]))});
 const call=async(name,args={})=>{
  const result=await client.callTool({name,arguments:args},undefined,{timeout:240000});
  if(result.isError)throw Error(result.content[0].text);
  return JSON.parse(result.content[0].text);
 };
 try{
  await client.connect(transport);
  const {tools}=await client.listTools();
  for(const name of ['production_options','cloud_notebook','video_tools','edit_export','finish_movie','create_pavilion','render_realism','mix_narration','measure_loudness','export_captions','review_connector','render_brief','assemble_clips','plan_brief','render_project','list_profiles','preflight_brief','local_models','inspect_rig',
   'cinema_check','review_vision','generate_local_clip',
   'performance_status'])
   if(!tools.some(t=>t.name===name))throw Error('Missing tool '+name);
  if(tools.some(t=>['list_ready_voices','render_ready_voice','render_dialogue','render_voice_cast','voice_cast_status','dialogue_voices'].includes(t.name)))
   throw Error('Obsolete voice service detected. Check the installation.');
  const {engines,version:runtime}=await call('list_profiles');
  if(client.getServerVersion()?.version!==version||runtime!==version)throw Error('Motion Foundry runtime and MCP versions differ. Check the active installation.');
  if(!engines.three||!engines.hyperframes)throw Error('Missing video engines. Run npm run doctor.');
  const plan=await call('plan_brief',read(join(root,'examples','promo.json')));
  if(plan.mode!=='promo'||plan.status!=='ready'||plan.rendered!==false||
     plan.project?.engine!=='hyperframes'||plan.project.promo?.scenes?.length!==2)
   throw Error('The installed server did not prepare a local HyperFrames promo.');
  if(plan.toolPlan?.connectors?.source!=='unavailable'||!plan.toolPlan.reviewId)throw Error('Check discovery and review support.');
  await call('validate_project',{project:plan.project});
  const comparison=await call('plan_brief',read(join(root,'examples','architecture.json')));
  if(comparison.status!=='ready'||comparison.project?.promo?.scenes?.map(s=>s.kind).join(',')!=='daylight,daylight3d,wind,wind3d'||
    !['three','gsap','hyperframes'].every(mod=>comparison.modules.includes(mod)))
   throw Error('The installed server did not plan the local 2D and 3D comparison.');
  await call('validate_project',{project:comparison.project});
  const marker=join(root,'.motion','agent-demo-pavilion.json');
  let sample;
  if(existsSync(marker)){
   try{sample=await verified(read(marker).id)}catch{ /* Missing or edited demo. Preserve it and make a fresh sample. */ }
  }
  if(!sample){
   // The installer only exercises its built-in 3-second diagnostic.
   const demo=read(join(root,'examples','chat-brief.json'));
   const {toolPlan}=await call('plan_brief',demo);
   if(!toolPlan?.reviewId||!toolPlan.canProceed)throw Error('Check the installed tools for the bundled sample.');
   const result=await call('render_brief',{...demo,approvedReview:toolPlan.reviewId});
   sample=await verified(result.id);
   if(resolve(result.file)!==sample.file)throw Error('Unexpected output location.');
   writeFileSync(marker,JSON.stringify({id:sample.id}),{mode:0o600});
  }
  return {...sample,version,tools:tools.length};
 }finally{await client.close()}
}
