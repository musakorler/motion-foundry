import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planBrief} from '../src/director.js';
import {routeShots} from '../src/preflight.js';

const plan=(prompt,language='tr')=>planBrief(null,{prompt,language}).settings;
const frames=board=>board.scenes.map(s=>s.endFrameExclusive-s.firstFrame);
const example=file=>{
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const prompt=source.match(/^> (Motion Foundry ile yalnızca yerel çalış\..+)$/m)?.[1];
 assert.ok(prompt,'Missing local production example in '+file);
 return prompt;
};

test('the README local prompt in auto mode yields five shots of two seconds each',()=>{
 const prompt=example('README.md'),board=plan(prompt);
 assert.equal(board.source,prompt);
 assert.deepEqual(frames(board),[48,48,48,48,48]);
});

test('equal durations split at frame boundaries for Turkish and English counts',()=>{
 for(const prompt of ['10 saniye, 4 sahne. Her sahne eşit sürede olsun.',
  '10 saniyelik filmi dört eşit çekime böl.','10 saniye, 4 eşit sahneye ayır.',
  '10 saniye, 4 çekim. Süreler eşit olsun.', 'Split 10 seconds into four equal shots.']){
  assert.deepEqual(frames(plan(prompt)),[60,60,60,60],prompt);
 }
 const board=plan('7 saniye, 25 fps. Dört eşit plana ayır.');
 assert.equal(board.scenes.length,4);
 assert.ok(frames(board).every(n=>n===43||n===44));
 assert.equal(board.scenes.at(-1).endFrameExclusive,175);
 board.scenes.forEach((s,i)=>assert.equal(s.firstFrame,board.scenes[i-1]?.endFrameExclusive??0));
});

test('explicit ranges outrank equal durations and unrequested fractional cuts stay opt-in',()=>{
 assert.deepEqual(frames(plan('10 saniye. İki eşit plan. 0–3s Baş. 3–10s Son.')),[72,168]);
 assert.deepEqual(frames(plan('10 saniye, 4 sahne. Eşit ışık kullan.')),[72,72,48,48]);
 assert.deepEqual(frames(plan('10 seconds, four shots, evenly lit.')),[72,72,48,48]);
 assert.deepEqual(frames(plan('10 saniye. “Dört eşit plana ayır” yazısı görünür.')),[240]);
});

const env={engines:{three:true},video:{hardware:{codecs:true,freeDiskMiB:4096}},
 vision:{available:false},takes:[],voices:[],renderMiB:128};
function checkSpeech(board,expected){
 const shots=routeShots(board,env);
 for(const key of ['dialogue','lipSync'])assert.deepEqual(shots.filter(s=>s.requires.includes(key)).map(s=>s.index),expected,key);
}
test('local guide sync follows the line when global instructions precede or follow the shots',()=>{
 const prompt=example('docs/local-production.md');
 const start=prompt.indexOf('0–2 s'),end=prompt.indexOf('Oyuncuların yüzleri');
 assert.ok(start>0&&end>start);
 const notes=prompt.slice(end);
 for(const text of [prompt,prompt.slice(0,start)+notes+' '+prompt.slice(start,end).trim(),
  prompt.slice(0,end).replace('8–10 s',notes+' 8–10 s').trim()]){
  const board=plan(text);
  assert.equal(board.source,text);
  checkSpeech(board,[2]);
  assert.equal(board.scenes[4].description,'kamera denize döner.');
  assert.ok((board.productionNotes??board.context).includes(notes));
 }
});

test('a trailing shared sync request works without a continuity note, while local cues stay local',()=>{
 checkSpeech(plan('4 saniye. 0–2s “Git!” der. 2–4s Deniz. Türkçe dudak senkronu istiyorum.'),[1]);
 checkSpeech(plan('4 seconds. 0–2s Ada says “Go!” 2–4s The sea. Use Turkish lip sync.','en'),[1]);
 checkSpeech(plan('4 saniye. 0–2s “Git!” der. 2–4s Deniz. Türkçe dudak senkronu istiyorum. Teslimat MP4 olsun.'),[1]);
 const board=plan('4 saniye. 0–2s “Git!” der. 2–4s “Tamam.” der. Bu çekimde dudak senkronu olsun.');
 assert.deepEqual(routeShots(board,env).map(s=>s.requires.includes('lipSync')),[false,true]);
});

test('black cut direction respects negation and quoted dialogue',()=>{
 for(const line of ['Son karede siyaha kesme.','Siyaha kesilmesin.','Asla siyaha kes.',
  'Do not cut to black on the last frame.',"Don't cut to black.",'Never cut to black.', 'No cut to black.',
  'Avoid a cut to black.', 'Ada “Son karede siyaha kes.” der.']){
  const shot=plan('4 saniye. 0–2s Açılış. 2–4s '+line).scenes[1];
  assert.doesNotMatch(shot.prompt,/Son hareketin ardından siyaha kes\./,line);
  assert.doesNotMatch(shot.cues.at(-1).note,/siyaha kes/,line);
 }
 for(const line of ['Son karede siyaha kes.','Görüntü siyaha kesilsin.','Cut to black.','On the last frame, cut to black.']){
  assert.match(plan('4 saniye. 0–2s Açılış. 2–4s '+line).scenes[1].cues.at(-1).note,/siyaha kes/,line);
 }
});
