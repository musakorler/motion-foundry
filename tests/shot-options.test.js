import {test} from 'node:test';
import assert from 'node:assert/strict';
import {models} from '../src/providers.js';
import {planShots} from '../src/storyboard.js';
import {routeShots,preflightBrief} from '../src/preflight.js';
import {workspace} from '../src/projects.js';
import {shotOptions} from '../src/shot-options.js';

const video={selected:'wan-1.3b',models:[{id:'wan-1.3b',eligible:true},{id:'wan-14b',eligible:false}],
 hardware:{codecs:true,freeDiskMiB:4000}};
const env={video,engines:{},takes:[],voices:[],vision:{available:false}};
const brief={mode:'ai',world:'none',language:'en',prompt:'4k, 9:16, 25 fps. 13 seconds.\n00.00–03.04 | Open water.\n03.04–13.00 | Harbor PRIVATE_STRING.'};
const plan=planShots(brief),checks=routeShots(plan,env);

test('preflight compares native detail and requested delivery locally, preserves a fractional cut and excludes sensitive text',t=>{
 t.mock.method(globalThis,'fetch',()=>assert.fail('no network'));
 const report=shotOptions(brief,plan,checks,video);
 assert.deepEqual(report.delivery,{width:2160,height:3840,aspect:'9:16',fps:25,resolution:'2160p'});
 assert.equal(report.humanReviewRequired,true);
 assert.equal(report.rendered,false);
 assert.doesNotMatch(JSON.stringify(report),/PRIVATE_STRING|Open water|MOTION_|ready/);
 const {shots,routes}=report;
 const small=routes.find(r=>r.kind==='local');
 assert.equal(small.model,'wan-1.3b');
 assert.equal(routes.filter(r=>r.kind==='local').length,1);
 assert.deepEqual([small.width,small.height,small.fps,small.detail,small.upscale],[480,832,16,'native',true]);
 const large=routes.find(r=>r.kind==='notebook'&&r.model==='wan-14b');
 assert.deepEqual([large.width,large.height,large.fps,large.upscale],[720,1280,16,true]);
 assert.deepEqual(shots[1].pieces,[
  {firstFrame:76,endFrameExclusive:201,requestSeconds:5,trimFrames:0},
  {firstFrame:201,endFrameExclusive:325,requestSeconds:5,trimFrames:1}
 ]);
 const option=shots[1].options.find(o=>o.id===large.id);
 assert.equal(option.requestSeconds,10);
 assert.ok(option.conditions.includes('split-manually'));
 assert.ok(option.conditions.includes('manual-notebook'));
 assert.ok(!checks[1].next.includes('generate_local_clip'));
});

test('every rate and frame boundary from 1 to 15 seconds has contiguous, bounded parts with no excess whole seconds',()=>{
 for(const fps of [24,25,30,60]){
  for(let frames=fps;frames<=15*fps;frames++){
   const [shot]=shotOptions({...brief,prompt:'local only'},{...plan,fps},
    [{...checks[0],firstFrame:17,endFrameExclusive:17+frames}],video).shots;
   let cut=17,total=0;
   assert.equal(shot.pieces.length,Math.ceil(frames/(5*fps)));
   for(const p of shot.pieces){
    assert.equal(p.firstFrame,cut);
    assert.ok(p.requestSeconds>=1&&p.requestSeconds<=5);
    assert.equal(p.endFrameExclusive-cut,p.requestSeconds*fps-p.trimFrames);
    assert.ok(p.trimFrames>=0&&p.trimFrames<fps);
    cut=p.endFrameExclusive;
    total+=p.requestSeconds;
   }
   assert.equal(cut,17+frames);
   assert.equal(total,Math.ceil(frames/fps));
  }
 }
});

test('paid options reflect the fixed adapter constraints with no inference of native detail, access or payment consent',()=>{
 const {routes,shots}=shotOptions(brief,plan,checks,video);
 for(const model of models){
  const route=routes.find(r=>r.id===model.id);
  for(const key of ['seconds','resolutions','maxPrompt','minRefs','maxRefs','maxRefBytes','maxTotalRefBytes'])
   assert.deepEqual(route[key],model[key]);
  assert.deepEqual([route.detail,route.fps,route.upscale],['requested',null,true]);
  const option=shots[0].options.find(o=>o.id===model.id);
  assert.equal(option.requestSeconds,model.seconds.find(s=>s>=3.04));
  assert.equal(option.trimFrames,option.requestSeconds*25-76);
  for(const code of ['verify-access','approve-transfer','approve-cost'])assert.ok(option.conditions.includes(code));
  if(model.minRefs)assert.ok(option.conditions.includes('supply-png-references'));
 }
 const withPrompt=prompt=>shotOptions(brief,{...plan,scenes:[{prompt}]},[checks[0]],video).shots[0];
 for(const text of ['@Image10','@image2','x'.repeat(12001)])assert.deepEqual(withPrompt(text).options.map(o=>o.id),['footage']);
 assert.deepEqual(withPrompt('@Image7').options.map(o=>o.id),['footage',models.find(m=>m.maxRefs>=7).id]);
 assert.equal(withPrompt('x'.repeat(1501)).pieces.length,0);
});

test('speech, contact, cast and privacy constraints exclude incompatible routes',()=>{
 for(const requires of [['dialogue'],['lipSync'],['contact'],['actor']]){
  const shot=shotOptions(brief,plan,[{...checks[0],requires}],video).shots[0];
  assert.deepEqual(shot.pieces,[]);
  assert.ok(shot.options.every(o=>o.conditions.includes('review-performance')));
  if(['dialogue','lipSync'].includes(requires[0]))
   assert.deepEqual(shot.options.map(o=>o.id),['footage',...models.filter(m=>m.generateAudio).map(m=>m.id)]);
 }
 const local=shotOptions({...brief,prompt:'Sadece yerel çalış.'},plan,checks,video);
 assert.ok(local.policy.localOnly);
 assert.deepEqual(local.routes.map(r=>r.kind),['footage','local']);
 const free=shotOptions({...brief,prompt:'Free only.'},plan,checks,video);
 assert.ok(free.policy.freeOnly);
 assert.ok(!free.routes.some(r=>r.kind==='paid'));
 assert.ok(free.shots[0].options.find(o=>o.id.startsWith('notebook/')).conditions.includes('verify-zero-cost'));
});

test('actual preflight retains blockers and provides frame-identical shot options without rendering',async()=>{
 const result=await preflightBrief(workspace(),{brief,shots:[{index:2,requires:['lipSync']}]});
 assert.equal(result.status,'blocked');
 assert.equal(result.rendered,false);
 const ranges=shots=>shots.map(({index,firstFrame,endFrameExclusive})=>[index,firstFrame,endFrameExclusive]);
 assert.deepEqual(ranges(result.shotOptions.shots),ranges(result.shots));
 assert.deepEqual(result.shotOptions.shots[1].pieces,[]);
});
