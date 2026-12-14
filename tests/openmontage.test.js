import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {montageProposal,checkManifest} from '../src/openmontage.js';
import {workspace} from '../src/projects.js';
import {reviews} from '../src/tool-review.js';

const ok={claims:{blockers:[]},connectors:{localOnly:false}};
const suggest=(prompt,policy=ok,dir='')=>montageProposal({language:'tr',prompt},{},policy,dir);

test('only suggest relevant OpenMontage workflows, never send or infer permission',()=>{
 for(const [request,pipeline] of [
  ['tarih belgeseli','documentary-montage'],['Türkçe dublaj','localization-dub'],
  ['screen recording','screen-demo'],['podcast highlights','podcast-repurpose'],
  ['long video into short clips','clip-factory'],['fragman','cinematic'],['animated explainer','animation']]){
  const candidate=suggest('OpenMontage ile '+request);
  assert.equal(candidate.pipeline,pipeline);
  assert.equal(candidate.invoked,false);
  assert.equal(candidate.manifest,'not_configured');
  assert.ok(candidate.requiresSeparateApproval);
  assert.equal(candidate.runtimeVerified,false);
 }
 for(const prompt of ['fragman','OpenMontage kullanma. Fragman yap.','Trailer without OpenMontage','Title “OpenMontage” for a trailer','OpenMontage']){
  assert.equal(suggest(prompt),undefined,prompt);
 }
 assert.equal(suggest('OpenMontage belgesel',{...ok,connectors:{localOnly:true}}),undefined);
 assert.equal(suggest('OpenMontage belgesel',{...ok,claims:{blockers:['source']}}),undefined);
});
test('unknown checkouts and injected names never count as a matched pipeline',t=>{
 const dir=mkdtempSync(join(tmpdir(),'om check '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 mkdirSync(join(dir,'pipeline_defs'));
 writeFileSync(join(dir,'pipeline_defs','localization-dub.yaml'),'name: localization-dub\nversion: "2.0"\n');
 assert.equal(checkManifest(dir,'../other'),'unverified');
 assert.equal(checkManifest(dir,'localization-dub'),'unverified');
 assert.equal(suggest('podcast',ok,dir),undefined);
 assert.equal(suggest('OpenMontage dublaj',ok,dir).status,'setup_review_required');
});
test('chat preview carries only the shot clock and safe planning directions',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'om preview '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const review=reviews(workspace(dir));
 const brief={mode:'ai',language:'tr',prompt:'OpenMontage ile 6 saniyelik 24 fps belgesel. 0–3s: GizliProje. 3–6s: Deniz.'};
 const result=await review.brief(brief);
 const {preview}=result.toolPlan.openMontage;
 assert.deepEqual(preview.timing.frameRanges,[[0,72],[72,144]]);
 assert.equal(preview.timing.durationSeconds,6);
 assert.doesNotMatch(JSON.stringify(preview),/GizliProje|Deniz|reviewId|hostTools|world/);
 assert.equal(result.rendered,false);
 const local=await review.brief({...brief,prompt:'Yalnızca yerel çalış. '+brief.prompt});
 assert.equal(local.toolPlan.openMontage,undefined);
});
