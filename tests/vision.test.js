import test from 'node:test';
import assert from 'node:assert/strict';
import {planVisionFrames,summarizeVision,visionStatus,reviewVision} from '../src/vision.js';

test('the runtime probe cannot imply a film passed or a model ran',()=>{
 const state=visionStatus();
 assert.equal(state.probe,'prerequisites');
 assert.equal(state.inferenceVerified,false);
 assert.equal(state.localOnly,true);
 assert.equal(state.available,!state.reason);
 assert.equal(state.passed,undefined);
});

test('sampling stays inside shot bounds and deduplicates very short shots',()=>{
 assert.deepEqual(planVisionFrames(80,24,{samples:5}).map(s=>s.frame),[8,24,40,56,72]);
 assert.deepEqual(planVisionFrames(72000,60).map(s=>s.frame),[12000,36000,60000]);
 const ids=planVisionFrames(48,24,{ends:[1/24,1,2],samples:3});
 assert.deepEqual(ids.map(s=>s.frame),[0,4,12,20,28,36,44]);
 assert.deepEqual(ids.map(s=>s.shot),[1,2,2,2,3,3,3]);
 assert.equal(planVisionFrames(720,24,{ends:[5,10,15,20,25,30]}).length,18);
});

test('malformed cuts, zones, references, inputs and online providers are rejected',async()=>{
 for (const options of [
  {ends:[.05,1]},{ends:[.5]},{ends:[1,1]},{ends:[0,1]},{ends:[]},{samples:6},
  {samples:0},{samples:'3'},{samples:1.3},{expect:['smiles']},{references:[1]},
  {references:Array(6).fill('image.png')},{url:'https://example.com'},
  {contactZones:[{shot:2,x:0,y:0,width:1,height:1}]},
  {contactZones:[{shot:1,x:.5,y:0,width:.6,height:1}]}
 ]) assert.throws(()=>planVisionFrames(24,24,options));
 for (const [count,fps] of [[72001,60],[0,24],[72,72],[24,0]]) assert.throws(()=>planVisionFrames(count,fps));
 await assert.rejects(reviewVision('unused.mp4',{references:[{}]}),/references/);
});

const empty={faces:0,usableCrops:0,hands:[],poses:[]};
const observation=(observed=empty)=>({observed,previous:{scene:.4,faceCrop:null},references:[]});
test('missing detections remain unchecked and are never converted to success',()=>{
 const options={expect:['hands','poses','faces','contact'],contactZones:[{shot:1,x:0,y:0,width:.5,height:.5}]};
 const report=summarizeVision(planVisionFrames(1,24),{samples:[observation()],references:[]},options);
 assert.equal(report.status,'review_required');
 assert.equal(report.humanReviewRequired,true);
 assert.equal(report.passed,undefined);
 assert.ok(Object.values(report.coverage).every(n=>n===0));
 assert.deepEqual(report.flaggedFrames,[0]);
 assert.deepEqual(report.samples[0].flags,['faces-not-detected','hands-not-detected','poses-not-detected','zone-unchecked']);
 assert.deepEqual(report.samples[0].contact,{minimumHandGap:null,zoneHits:[null]});
 assert.throws(()=>summarizeVision(planVisionFrames(2,24),{samples:[]}),/Incomplete/);
});

test('contact uses 2D landmarks only, and continuity comparisons stop at cuts',()=>{
 const options={ends:[2,3],samples:2,contactZones:[{shot:1,x:.25,y:.25,width:.05,height:.05}]};
 const pose={arm:[.1,.2],leg:[.2,.1],head:[.2,.1],foot:[.3,.2]};
 const first={faces:1,usableCrops:1,hands:[[[.1,.1],[.25,.25]],[[.25,.35]]],poses:[pose]};
 const second={...first,hands:[[[.7,.5]]],poses:[{...pose,arm:[.1,.4]}]};
 const samples=[observation(first),observation(second),observation(second)];
 for (const sample of samples) {
  sample.references=[{faceCrop:.25,scene:.3}];
  sample.previous.faceCrop=.1;
 }
 const report=summarizeVision(planVisionFrames(3,1,options),{samples,references:[first]},options);
 const [a,b,c]=report.samples;
 assert.deepEqual(a.contact,{minimumHandGap:.1,zoneHits:[true]});
 assert.deepEqual(b.contact,{minimumHandGap:null,zoneHits:[false]});
 assert.ok(b.flags.includes('hands-count-changed') && b.flags.includes('no-hand-in-zone'));
 assert.deepEqual(b.poseShift,{joints:4,mean:.05,max:.2});
 assert.equal(c.poseShift,null);
 assert.equal(c.changeWithinShot,null);
 assert.equal(report.coverage.facePairs,1);
 assert.deepEqual(report.largestWithinShotChanges.faceCrop,[{shot:1,from:0,to:1,value:.1}]);
 assert.deepEqual(report.largestWithinShotChanges.pose,[{shot:1,from:0,to:1,value:.05}]);
 assert.equal(report.coverage.faceReferenceSamples,3);
 assert.equal(report.coverage.posePairs,1);
 assert.deepEqual(report.references[0].handPoints,[2,1]);
 assert.equal(JSON.stringify(report).includes('arm'),false);
});
