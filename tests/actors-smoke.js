// Local-only integration. Use an installed Turkish voice when available.
// An artificial test tone exercises the WAV path on machines without TTS.
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workspace,saveJson} from '../src/projects.js';
import {openDialogue,renderDialogue,renderDialogueFile,voices} from '../src/dialogue.js';
import {openCinema,preflightCinema,renderCinema} from '../src/cinematic.js';
import {soundtrack} from '../src/soundtrack.js';
import {archiveRig} from './actor-fixture.js';

const home=mkdtempSync(join(tmpdir(),'Motion actor smoke '));
try{
 const ws=workspace(home),p=await archiveRig(ws,home);
 const voice=(await voices())[0]?.voice;
 const line={actor:'deniz',text:'Merhaba.',startFrame:0,endFrame:48};
 const spec={id:'take',fps:24,frames:48,lines:[line]};
 let take;
 if(voice){
  line.voice=voice;
  take=await renderDialogue(ws,spec);
 }else{
  line.wav='tone.wav';
  soundtrack(p,join(home,line.wav));
  const file=join(home,'take.json');
  saveJson(file,spec);
  take=await renderDialogueFile(ws,file);
 }
 p.dialogue=take.id;
 const {cues,report}=await openDialogue(ws,take.id);
 const plan=await preflightCinema(ws,p);
 assert.equal(plan.actors[0].visemeKeys,cues.actors[0].keys.length);
 assert.ok(plan.actors[0].visemeKeys>2);
 const result=await renderCinema(ws,p);
 assert.equal(result.qa.frames,48);assert.ok(result.qa.sound.meanDb>-50);
 assert.equal(result.qa.dialogue.mixed,true);
 assert.equal(result.qa.vision.humanReviewRequired,true);
 assert.equal(result.qa.dialogue.wavHash,report.wavHash);
 assert.equal(result.qa.dialogue.cuesHash,report.cuesHash);
 assert.equal(existsSync(join(result.file,'..','voice.wav')),false);
 const source=openCinema(ws,result.id);
 assert.equal(source.dialogue,take.id);assert.equal(source.parts[0].actor.visemes,undefined);
 // Shot repairs keep the same facial animation without duplicating the audio.
 source.shots[0].end=1;
 source.shots.push({...source.shots[0],end:2,camera:[{at:1,position:[0,0,4]}]});
 const insert=await renderCinema(ws,source,undefined,2);
 assert.equal(insert.qa.frames,24);assert.equal(insert.qa.sound,null);
 assert.equal(insert.qa.dialogue.mixed,false);assert.equal(result.world,insert.world);
 writeFileSync(take.wav,'modified');
 await assert.rejects(preflightCinema(ws,source),/Dialogue/);
 console.log('PASS · 48 frames · skinned triangle · '+(voice??'test WAV')+' · '+plan.actors[0].visemeKeys+' mouth keys · stereo mix · 24-frame silent insert');
}finally{rmSync(home,{recursive:true,force:true})}
