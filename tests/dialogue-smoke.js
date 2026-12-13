// Separate from the unit suite because system languages differ by machine.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run,tools} from '../src/runtime.js';
import {workspace} from '../src/projects.js';
import {openDialogue,renderDialogue,voices} from '../src/dialogue.js';

const list=await voices();
if(!list.length)console.log('SKIP · No local Turkish voice. Recorded WAV input is covered by the unit suite.');
for(const {voice,engine} of list){
 const home=mkdtempSync(join(tmpdir(),'Motion dialogue '));
 try{
  const ws=workspace(home);
  const output=await renderDialogue(ws,{id:'greeting',fps:24,frames:144,lines:[
   {actor:'deniz',text:'Merhaba dünya!',startFrame:3,endFrame:72,voice,emotion:'warm'},
   {actor:'deniz',text:'Merhaba dünya!',startFrame:72,endFrame:144,voice,emotion:'urgent'}
  ]});
  const {wav,cues,report}=await openDialogue(ws,output.id);
  const {stdout}=await run(tools().ffprobe,['-v','error','-show_streams','-of','json',wav]);
  const [a]=JSON.parse(stdout).streams;
  assert.equal(a.codec_name,'pcm_s16le');
  assert.equal(a.channels,2);assert.equal(+a.sample_rate,48000);assert.equal(+a.duration,6);
  assert.equal(cues.actors.length,1);
  assert.ok(cues.actors[0].keys.some(k=>k.viseme==='PP'&&k.weight>0));
  assert.ok(cues.actors[0].keys.some(k=>k.frame>=72&&k.weight>0));
  const [first,second]=report.takes;
  assert.equal(first.startSample,6000);
  assert.ok(first.pitch<second.pitch&&first.wpm<second.wpm);
  assert.ok(first.activeFrames>2&&second.activeFrames>2);
  console.log('PASS · Turkish local guide audio ·',engine,voice,'· 144 frames ·',report.samples,'samples per channel ·',cues.actors[0].keys.length,'mouth keys');
 }finally{rmSync(home,{recursive:true,force:true})}
}
