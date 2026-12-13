import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {workspace,read,saveJson} from '../src/projects.js';
import {chooseRoute,loadPerformance,perform} from '../src/performance.js';
import {tools,run} from '../src/runtime.js';
import {checksum} from '../src/quality.js';
import {probe} from '../src/assembly.js';

const {ffmpeg,ffprobe}=tools();
function local(t){
 const root=mkdtempSync(join(tmpdir(),'Local performance ')),ws=workspace(root);
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 for(const k of ['MOTION_FAL_KEY','MOTION_GEMINI_KEY','MOTION_PIPER_DIR','MOTION_PIPER_BIN',
  'MOTION_VACE_MODEL','MOTION_VACE_PYTHON','MOTION_LATENTSYNC_HOME','MOTION_LATENTSYNC_PYTHON']){
  const old=process.env[k];delete process.env[k];
  t.after(()=>{if(old!==undefined)process.env[k]=old;else delete process.env[k]});
 }
 return {root,ws,file:join(root,'sample film.json')};
}
// Original procedural fixtures. No inference, actor footage or paid service.
async function fixture(root,withClips=false){
 const references=[],shots=[];
 for(let index=1;index<=2;index++){
  const pic='ref '+index+'.png',image=join(root,pic);
  await run(ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','testsrc2=s=320x180:r=24','-vf','hue=h='+index*90,
   '-frames:v','1','-threads','1',image]);
  references.push({file:pic,sha256:await checksum(image)});
  const s={index,actors:['ada'],reference:index,direction:index===1?'Follow left.':'Close on a face.',seed:73+index,expect:'face'};
  if(withClips){
   const file='shot '+index+'.mp4',clip=join(root,file);
   await run(ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','testsrc2=s=480x270:r=24','-f','lavfi','-i',
    'sine=frequency='+index*330+':sample_rate=48000','-t','2','-vf','hue=h='+index*90,
    '-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-c:a','aac','-ac','2',clip]);
   s.clip={file,sha256:await checksum(clip)};
  }
  shots.push(s);
 }
 return {id:'demo',world:'An empty coastal platform at dusk.',references,
  actors:[{id:'ada',reference:1,look:'Navy coat and silver scarf.'}],shots,
  brief:{mode:'ai',world:'none',language:'en',duration:4,aspect:'16:9',resolution:'720p',fps:24,
   prompt:'4-second film.\n0–2s Ada walks left.\n2–4s Ada smiles.'},
  lines:[],sound:'location',attempts:2};
}

test('routing respects explicit local/cloud scope and only auto may choose another candidate',()=>{
 for(const mode of ['auto','local','cloud'])for(const local of [[],['unavailable']])for(const cloud of [[],['disabled']]){
  const expected=(!local.length&&mode!=='cloud')?'local':(!cloud.length&&mode!=='local')?'cloud':'blocked';
  assert.equal(chooseRoute(mode,local,cloud),expected);
 }
 assert.throws(()=>chooseRoute('remote',[],[]),/Choose/);
});

test('performance binds shot order, visible speakers, original reference bytes and cast continuity',async t=>{
 const {root,ws,file}=local(t);
 const data=await fixture(root);
 const load=(p=data)=>{saveJson(file,p);return loadPerformance(ws,file)};
 const plan=load();data.worldLock=plan.world;
 assert.deepEqual(load().shots.map(s=>[s.first,s.end,s.refs]),[[0,48,[1]],[48,96,[2,1]]]);
 assert.equal(load().p.brief.prompt,data.brief.prompt);
 assert.equal(load({...data,brief:{...data.brief,prompt:data.brief.prompt.replace('smiles','laughs')}}).world,plan.world);
 for(const edit of [{world:'An inland station.'},{actors:[{...data.actors[0],look:'Red coat.'}]},
  {actors:[{...data.actors[0],reference:2}]}])assert.throws(()=>load({...data,...edit}),/world lock/);
 assert.throws(()=>load({...data,shots:[...data.shots].reverse()}),/shot order/);
 const other={id:'leo',reference:2,look:'Grey boots.'};
 const line={actor:'leo',text:'Merhaba!',startFrame:8,endFrame:26,visible:false};
 const talking={...data,actors:[...data.actors,other],worldLock:undefined,lines:[line],sound:'cast'};
 assert.equal(load(talking).shots[0].visible.length,0);
 assert.throws(()=>load({...talking,lines:[{...line,visible:true}]}),/Visible speaker/);
 assert.throws(()=>load({...data,approval:'untrusted'}));
 const changed=readFileSync(join(root,data.references[1].file));
 writeFileSync(join(root,data.references[0].file),changed);
 assert.throws(()=>load(),/Reference changed/);
 assert.throws(()=>load({...data,references:[data.references[1],data.references[1]]}),/world lock/);
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('local location-audio edit renders 4 seconds, requires review and verifies cached takes on resume',async t=>{
 const {root,ws,file}=local(t),data=await fixture(root,true);
 saveJson(file,data);data.worldLock=loadPerformance(ws,file).world;saveJson(file,data);
 const events=[];
 const options={mode:'local',progress:s=>events.push(s),fetchImpl:()=>assert.fail('No network requests for a local edit')};
 const preview=await perform(ws,file,options);
 assert.equal(preview.route,'local');assert.equal(preview.rendered,false);assert.equal(preview.sent,false);
 assert.equal(preview.approved,false);assert.equal(preview.cloud,null);assert.equal(preview.payment,undefined);
 assert.deepEqual(preview.local.blocking,[]);assert.deepEqual(readdirSync(ws.exports),[]);
 const render=()=>perform(ws,file,{...options,render:true});
 const out=await render();
 assert.equal(out.rendered,true);assert.equal(out.sent,false);assert.equal(out.route,'local');
 assert.equal(out.humanReviewRequired,true);assert.equal(out.finalMovie,false);
 assert.equal(out.identityVerified,false);assert.equal(out.lipSyncVerified,false);
 assert.ok(['blocked','review'].includes(out.status));assert.equal(out.world,data.worldLock);
 assert.equal(read(out.report).finalMovie,false);
 assert.equal(read(join(dirname(out.file),'source.json')).brief.prompt,data.brief.prompt);
 assert.deepEqual(out.checks.map(c=>c.frames),[48,48]);
 assert.equal(out.clips.length,2);assert.notEqual(out.clips[0].id,out.clips[1].id);
 assert.equal(await checksum(out.file),out.qa.hash);
 assert.equal(out.qa.upscaled,true);assert.ok(out.qa.sound.meanDb>-50);
 assert.deepEqual([out.qa.width,out.qa.height,out.qa.duration,out.qa.fps,out.qa.frames],[1280,720,4,24,96]);
 const {v,audio,duration,fps}=await probe(ffprobe,out.file,true);
 assert.deepEqual([v.codec_name,Number(v.nb_read_frames),duration,fps],['h264',96,4,24]);
 assert.deepEqual([audio.codec_name,+audio.sample_rate,audio.channels],['aac',48000,2]);
 assert.ok(Math.abs(+audio.duration-4)<.03);
 events.length=0;
 const resumed=await render();
 assert.deepEqual(resumed.clips,out.clips);assert.notEqual(resumed.id,out.id);
 assert.equal(resumed.sent,false);assert.equal(resumed.finalMovie,false);
 assert.equal(events.filter(s=>s.startsWith('Verified existing take')).length,2);
 assert.ok(!events.some(s=>s.startsWith('Shot ')));
 assert.equal(await checksum(out.file),out.qa.hash);
 const saved=join(ws.exports,out.clips[0].id,'movie.mp4');
 writeFileSync(saved,'damaged');
 await assert.rejects(render(),/Saved take changed/);
 assert.ok(!readdirSync(ws.exports).some(x=>x.startsWith('.')));
 assert.ok(!readdirSync(ws.state).includes('render.lock'));
});
