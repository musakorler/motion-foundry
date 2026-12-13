import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {assemble,probe} from '../src/assembly.js';
import {workspace} from '../src/projects.js';
import {run,tools} from '../src/runtime.js';
import {checksum} from '../src/quality.js';
import {planShots} from '../src/storyboard.js';

// Four original test signals, distinct levels and tones. Verify each cut
// after decoding, independently of storyboard metadata and encoder counts.
test('five-second 1080p edit keeps every picture cut and stereo sound on the 24 fps clock',async t=>{
 const root=mkdtempSync(join(tmpdir(),'Frame edit ')),ws=workspace(root);
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const {ffmpeg,ffprobe}=tools();
 const prompt='5 saniye, 1920 × 1080, 24 fps. 0–1.25s A. 1.25–2.75s B. 2.75–4s C. 4–5s D.';
 const {scenes,aspect,resolution,fps}=planShots({prompt,language:'tr'});
 const clips=[],colors=['202020','606060','a0a0a0','e0e0e0'];
 for(const [i,color] of colors.entries()){
  const id='20261213T100000000Z-clock-'+i,folder=join(ws.exports,id);
  mkdirSync(folder);
  const file=join(folder,'movie.mp4');
  await run(ffmpeg,['-v','error','-nostdin','-f','lavfi','-i','color=c=0x'+color+':s=320x180:r=30',
   '-f','lavfi','-i','sine=frequency='+(i+1)*440+':sample_rate=48000',
   '-t','2','-vf','drawbox=x=0:y=0:w=30:h=30:c=red:t=fill','-c:v','libx264','-c:a','aac','-threads','1',file]);
  writeFileSync(join(folder,'report.json'),JSON.stringify({id,synthetic:true,passed:true,qa:{hash:await checksum(file)}}));
  clips.push({id,duration:scenes[i].duration});
 }
 const result=await assemble(ws,{clips,aspect,resolution,fps});
 const dir=join(ws.exports,result.id),file=join(dir,'movie.mp4');
 const report=JSON.parse(readFileSync(join(dir,'report.json')));
 assert.deepEqual(report.assembly.clips.map(c=>[c.firstFrame,c.endFrameExclusive]),[[0,30],[30,66],[66,96],[96,120]]);
 const {v,audio,duration}=await probe(ffprobe,file,true);
 assert.deepEqual([v.codec_name,v.width,v.height,+v.nb_read_frames,duration],['h264',1920,1080,120,5]);
 assert.deepEqual([audio.codec_name,audio.channels,+audio.sample_rate],['aac',2,48000]);
 const decode=async args=>(await run(ffmpeg,['-v','error','-nostdin','-i',file,...args,'pipe:1'],{encoding:'buffer'})).stdout;
 const pixels=await decode(['-an','-vf','crop=32:32,scale=1:1,format=gray','-f','rawvideo']);
 assert.equal(pixels.length,120);
 const sound=await decode(['-vn','-ac','1','-ar','48000','-f','s16le']);
 for(const [i,end] of [30,66,96,120].entries()){
  const start=[0,30,66,96][i];
  for(let frame=start;frame<end;frame++)
   assert.ok(Math.abs(pixels[frame]-(32+i*64))<6,'wrong image at frame '+frame);
  // Verify frequency on both sides of every boundary outside the AAC window.
  for(const at of [start*2000+2400,end*2000-7200]){
   let crossings=0;
   for(let k=at;k<at+4800;k++)if(sound.readInt16LE(2*k)<=0&&sound.readInt16LE(2*k+2)>0)crossings++;
   assert.ok(Math.abs(crossings-(i+1)*44)<=1,'incorrect tone at sample '+at);
  }
 }
});
