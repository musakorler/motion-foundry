import {test} from 'node:test';
import assert from 'node:assert/strict';
import {interpret} from '../src/intent.js';
import {planShots} from '../src/storyboard.js';

const plan=(prompt,extra={})=>planShots({prompt,language:'en',aspect:'auto',...extra});
const spans=result=>result.scenes.map(s=>s.duration);
function check(result,expected){
 assert.equal(result.duration,expected);
 let cursor=0;
 for(const [i,shot] of result.scenes.entries()){
  assert.equal(shot.index,i+1);
  assert.equal(shot.start,cursor);
  assert.ok(Number.isInteger(shot.duration)&&shot.duration>=1&&shot.duration<=15);
  assert.equal(shot.end,cursor+=shot.duration);
  assert.ok(shot.prompt.length<=5000);
  for(const name of ['description','camera','light','vfx','sound','continuity']){
   assert.ok(shot[name].trim().length>0,name);
   assert.ok(shot.prompt.includes(shot[name]),name);
  }
  assert.ok(shot.cues.every(c=>c.at>=shot.start&&c.at<shot.end&&c.note));
 }
 assert.equal(cursor,expected);
}

test('A leading total outranks an incomplete first shot, whatever its punctuation',()=>{
 for(const [prompt,n] of [
  ['30-second, first shot 0–5s inside',30],['30-second, first shot 0–7s outside',30],
  ['Duration 30 seconds',30],['15-second film',15],['15 seconds',15],
  ['A 30‑second cinematic sequence, 0–5s push in',30],['15-second film. 0–5s. Cloud',15],
  ['30 saniyelik film. 0–7 sn: Yaklaş.',30],['30 saniye, ilk sahne 0–5 saniye.',30],
  ['0–5s: Sun. 5–10s: Rain. Total duration: 20 seconds.',20],
  ['0–5s and 5–12s in silhouette',12],['Duration 00:30.',30],['1 minute film',60],
  ['Title “60-second film” then a 12s story',12],['A "9:16, 30 seconds" sign for 10s',10]
 ]){
  assert.equal(interpret({prompt,mode:'ai'}).duration,n,prompt);
  check(plan(prompt),n);
 }
});

test('An unabridged 7,031 character six-shot brief gets distinct treatment and continuous timing',()=>{
 const actions=['Approach a research base.','A mysterious light appears.','Visual explosion in slow motion.',
  'Astronaut escapes.','A bridge collapses.','Jump with a 120° camera turn.'];
 const intro='A 30-second cinematic film, 4K 24 fps 16:9.\nCharacter: Nova, blue visor.';
 const build=n=>intro+actions.map((a,i)=>'\nScene '+(i+1)+' ('+5*i+'–'+5*(i+1)+'s): '+a+' '+String.fromCharCode(65+i).repeat(1100+(i===0?n:0))).join('');
 const source=build(7031-build(0).length);
 assert.equal(source.length,7031);
 const p=plan(source);
 check(p,30);
 assert.equal(p.source,source);
 assert.deepEqual([p.aspect,p.fps,p.resolution],['16:9',24,'2160p']);
 assert.deepEqual(spans(p),[5,5,5,5,5,5]);
 assert.deepEqual(p.scenes.map(s=>s.kind),['establish','reveal','impact','chase','collapse','leap']);
 assert.equal(new Set(p.scenes.map(s=>s.camera)).size,6);
 assert.match(p.scenes[2].vfx,/slow motion/);
 assert.match(p.scenes[5].camera,/120°/);
 p.scenes.forEach((shot,i)=>{
  assert.ok(shot.description.startsWith(actions[i]));
  assert.ok(shot.description.endsWith(String.fromCharCode(65+i).repeat(1100)));
  assert.ok(shot.prompt.includes('Nova, blue visor'));
  assert.ok(shot.continuity.includes('Nova, blue visor')&&shot.continuity.includes('research base'));
  if(i)assert.ok(shot.continuity.includes(p.scenes[i-1].cues.at(-1).note));
 });
});

test('Continuity favors wardrobe and location over titles or generic instructions',()=>{
 const p=plan('Cycle 1 of 3. 10 seconds. Keep the identity. The rider has a red jacket.\n0–5s. A descending drone in rain approaches the harbor.\n5–10s. Close-up as she takes a breath.');
 assert.match(p.scenes[0].camera,/Descend/);
 assert.match(p.scenes[0].vfx,/rain/);
 assert.match(p.scenes[1].sound,/breathing/);
 for(const scene of p.scenes)assert.match(scene.continuity,/red jacket.*harbor/);
});

test('Two short plans share technical specs and differ on story and direction',()=>{
 const head='First half • 15 seconds • 16:9 • 3840x2160 • 24 fps. Three edited shots.\n\n';
 const tail='\n\nCheck requested output settings before rendering.';
 const a=plan(head+'0–5s. Approach a research station.\n\n5–9s. Mysterious light.\n\n9–15s. Blast in slow motion.'+tail);
 const b=plan(head+'0–5s. Astronaut runs.\n\n5–9s. Bridge collapses.\n\n9–15s. Leap with 120° camera arc.'+tail);
 for(const v of [a,b]){
  check(v,15);
  assert.deepEqual(spans(v),[5,4,6]);
  assert.deepEqual([v.aspect,v.fps,v.resolution],['16:9',24,'2160p']);
  assert.ok(v.scenes[2].description.endsWith(tail));
 }
 for(const key of ['camera','light','vfx','sound','continuity'])assert.notDeepEqual(a.scenes.map(s=>s[key]),b.scenes.map(s=>s[key]));
});

test('Turkish, numbered and mixed-timing shots preserve order and distribute unused time',()=>{
 const text='30 saniyelik film, dikey 24 kare/saniye, 4K.\n1. Sahne: Araştırma üssüne yaklaş.\n2. Sahne: Gizemli ışık belirsin.\n3. Sahne: Patlama, ağır çekim.\n4. Sahne: Astronotun kaçışı.\n5. Sahne: Köprünün çöküşü.\n6. Sahne: Atlayış, kamera 120° dönsün.';
 const p=plan(text,{language:'tr'});
 check(p,30);
 assert.deepEqual(spans(p),[5,5,5,5,5,5]);
 assert.equal(p.aspect,'9:16');
 assert.match(p.scenes[2].vfx,/Ağır çekim/);
 assert.match(p.scenes[5].camera,/120°/);
 const partial=plan('A 30-second video. Scene 1 - 0–5s: Arrival. Scene 2: Walk. Scene 3: Talk. Scene 4: 20–30s. Farewell.');
 assert.deepEqual(spans(partial),[5,8,7,10]);
 assert.deepEqual(partial.scenes.map(s=>s.description),['Arrival.','Walk.','Talk.','Farewell.']);
 assert.deepEqual(spans(plan('30-second film, six scenes. 0–5s A train arrives.')),[5,5,5,5,5,5]);
 assert.deepEqual(spans(plan('Scene 1 (0–5s) Cat. Scene 2 Dog. Scene 3 Fish.')),[5,5,5]);
 assert.deepEqual(spans(plan('15s\n1. Opening\n2. Arrival\n3. Farewell')),[5,5,5]);
});

test('Clock ranges, ordered time labels, settings and explicit overrides are unambiguous',()=>{
 for(const prompt of [
  '00:00–00:05. A. 00:05–00:15. B.',
  '00:00:00—00:00:05 A.\n00:00:05—00:00:15 B.',
  '0s to 5s A. 5s to 15s B.',
  '[0–5s] Scene 1: First\n[5–15s] Scene 2: Second',
  '1. 0–5s A.\n2. 5–15s B.'
 ])assert.deepEqual(spans(plan(prompt)),[5,10],prompt);
 const control=plan('30 seconds, 16:9. 24 fps 4K.',{duration:12,aspect:'9:16',fps:30,resolution:'1080p'});
 assert.deepEqual([control.duration,control.aspect,control.fps,control.resolution],[12,'9:16',30,'1080p']);
 assert.ok(control.warnings.length);
 assert.equal(plan('A 24–70 mm lens, 30 fps, 1280×720. “0–10s 4K”').duration,8);
 assert.equal(plan('Camera 2160×3840, 25 fps. 5s sky.').aspect,'9:16');
 assert.equal(plan('24 kare/saniye, 16:9, 15 saniye.').aspect,'16:9');
});

test('Long prose is split without truncation, or raises a review error on a fixed short shot',()=>{
 const source='30-second film. '+('A'.repeat(7000))+' Last frame.';
 const p=plan(source);
 check(p,30);
 assert.equal(p.scenes.length,6);
 assert.ok(p.warnings.length);
 assert.equal(p.scenes.map(s=>s.description).join(''),source);
 assert.throws(()=>plan('5 seconds. 0–5s. '+'A'.repeat(5100)),/5,000/);
 check(plan('120 seconds, 4K 60fps. A city moves.'),120);
});

test('Reject contradictory, ambiguous, fractional and impossible requests before any provider call',()=>{
 for(const prompt of ['','121 seconds','Duration 2 seconds','-5 seconds','3.5-second film','Duration 30s. Total duration 15s.',
  '10s. 0–5s. A. 4–10s. B.','10s. 0–5s. A. 5–11s. B.','0–5s, 5–4s.','3s. Scene 1 A. Scene 2 B. Scene 3 C. Scene 4 D.',
  '4:5 frame, 30 seconds','120 fps','8K 24 fps'])assert.throws(()=>plan(prompt),Error,prompt);
 assert.throws(()=>plan('4K 120 fps',{language:'tr'}),/Çıkış/);
});

test('Duration fixes preserve source trim controls and quoted titles in non-AI modes',()=>{
 for(const [prompt,start,duration] of [
  ['5 saniyeden başla, 12 saniye',5,12],['5. saniyeden itibaren',5,undefined],
  ['başlangıç 2,5 saniye, 10 saniye',2.5,10],['from 3 seconds for 12 seconds',3,12],
  ['from 3.5s for 12s',3.5,12],['3-second WebM "15-second film"',0,3]
 ]){
  const p=interpret({mode:'film',prompt});
  assert.deepEqual([p.start,p.duration],[start,duration]);
 }
});

test('Appearance and environment in ordinary prose persist beyond the technical header',()=>{
 const result=plan('15-second video. 4K. 24 fps. 16:9.\nAda wears an ochre cloak. Inside the marble observatory.\nShot 1: Ada enters.\nShot 2: Match the cloak from shot 1.\nShot 3: A quiet exit.');
 assert.equal(result.scenes.length,3);
 for(const shot of result.scenes){
  assert.match(shot.continuity,/Ada wears an ochre cloak/);
  assert.match(shot.continuity,/marble observatory/);
 }
});
