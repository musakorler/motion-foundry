// Real offline Apple Vision inference. No user media or external test fixtures.
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {run,tools} from '../src/runtime.js';
import {checksum} from '../src/quality.js';
import {visionStatus,reviewVision} from '../src/vision.js';

const state=visionStatus();
if (!state.available) {
 const report=await reviewVision('unused.mp4');
 assert.equal(report.status,'unavailable');
 assert.equal(report.inferenceVerified,false);
 console.log('Skipped local inference:',state.reason);
} else {
 const dir=mkdtempSync(join(tmpdir(),'Vision smoke '));
 const {ffmpeg}=tools(), movie=join(dir,'two shots.mp4'), image=join(dir,'reference.png');
 try {
  const common=['-v','error','-nostdin'];
  await run(ffmpeg,[...common,'-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=2','-c:v','libx264','-pix_fmt','yuv420p',movie]);
  await run(ffmpeg,[...common,'-i',movie,'-frames:v','1',image]);
  const before=await checksum(movie);
  const report=await reviewVision(movie,{ends:[1,2],samples:2,references:[image],expect:['faces','hands','poses','contact']});
  assert.equal(report.status,'review_required',report.reason);
  assert.equal(report.inferenceVerified,true);
  assert.equal(report.humanReviewRequired,true);
  assert.equal(report.frames,48);
  assert.equal(report.fps,24);
  assert.deepEqual(report.samples.map(s=>s.frame),[6,18,30,42]);
  assert.equal(report.coverage.scenePairs,2);
  assert.equal(report.references.length,1);
  assert.ok(report.samples.every(s=>Number.isFinite(s.referenceDistances[0].scene)));
  assert.equal(report.samples[2].changeWithinShot,null);
  assert.equal(JSON.stringify(report).includes(dir),false);
  assert.equal(await checksum(movie),before);
  assert.deepEqual(readdirSync(dir).sort(),['reference.png','two shots.mp4']);
  writeFileSync(image,'invalid');
  await assert.rejects(reviewVision(movie,{references:[image]}),/JPEG and PNG/);
  await assert.rejects(reviewVision(image),/Could not read the local MP4/);
  console.log('Apple Vision verified with 4 real samples, 2 shots, 1 reference, unchanged source and mandatory human review.');
 } finally { rmSync(dir,{recursive:true,force:true}); }
}
