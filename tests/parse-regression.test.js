import assert from 'node:assert/strict';
import {test} from 'node:test';
import {interpret,timeRanges,silentAudio} from '../src/intent.js';
import {planShots} from '../src/storyboard.js';
import {planBrief} from '../src/director.js';

const parse=prompt=>interpret({mode:'ai',language:'tr',prompt});
const spans=p=>p.scenes.map(s=>[s.start,s.end]);

test('Turkish uppercase timing preserves offsets and ignores time codes in dialogue',()=>{
 const text='🌙 “PLAN 1 | 02–09 SANİYE” yazıyor.\nPLAN 01 | 00–04 SANİYE\r\nPlan 02 | 04–12 saniye\nPLAN 03 | 12–17';
 const indexes=timeRanges(text);
 assert.deepEqual(indexes.map(r=>text.slice(r.at,r.until)),['00–04 SANİYE','04–12 saniye','12–17']);
 assert.deepEqual(indexes.map(r=>[r.start,r.end]),[[0,4],[4,12],[12,17]]);
 for(const measurement of ['24–70 mm','70–80°','100–180 cm','15–20 kare','10–25 fps'])assert.equal(timeRanges(measurement).length,0);
});

test('Full Turkish brief with numbered sections keeps postproduction off the timeline',()=>{
 const cuts=[0,4,9,12,17,20,25,30];
 const actions=['Tepeden bir vadi belirir.','Nehirde kıpırtı.','Kuş dikey dalışa geçer.',
  'Dalga yükselir.','Bir balık belirir.','Kuş yatay uçuşa döner.','Kısa bir sessizlik. Ardından iki nota.'];
 const script=actions.map((line,i)=>'PLAN 0'+(i+1)+' | '+cuts[i]+'–'+cuts[i+1]+' SANİYE\n'+line).join('\n');
 const notes='4. GÖRSEL KALİTE VE FİZİK\n'+('Su izleri her planda sürsün.\n'.repeat(220))+
   '5. SES TASARIMI\nMüzik orijinal olacak.\n6. TEKNİK TESLİM\nSüre 30.000 saniye\nÇözünürlük 1920 × 1080\n'+
   'Kare hızı 24 FPS\nToplam kare 720\nEn boy oranı 16:9\nTeslim edilecekler:\n1. Video\n2. Kaynaklar\n3. Rapor';
 const prompt='“Vadi” isimli tam 30 saniyelik film.\n1. EVREN\nGüneşli bir kıyı.\n2. KARAKTERLER\nMavi kuş.\n3. ÇEKİM LİSTESİ\n'+script+'\n━━━━\n'+notes;
 const result=planBrief(null,{prompt,mode:'ai',language:'tr',world:'none'});
 const p=result.settings;
 assert.equal(result.title,'Vadi');
 assert.equal(p.source,prompt);
 assert.ok(p.context.includes('Mavi kuş.'));
 assert.equal(p.productionNotes,notes);
 assert.deepEqual([p.duration,p.fps,p.aspect,p.resolution],[30,24,'16:9','1080p']);
 assert.deepEqual(spans(p),cuts.slice(1).map((end,i)=>[cuts[i],end]));
 assert.deepEqual(p.scenes.map(s=>s.description),actions);
 for(const scene of p.scenes){
  assert.ok(scene.prompt.length<=5000);
  assert.ok(scene.prompt.includes(scene.description));
  assert.doesNotMatch(scene.prompt,/Rapor|TEKNİK TESLİM/);
 }
 assert.equal(parse(prompt).muted,false);
});

test('English sections and numbered lists are not shots, but plain numbered scripts still work',()=>{
 const p=planShots({language:'en',prompt:'Duration 12s\n1. Setting\nLake\n2. Cast\n1. Finch\n2. Wren\n3. Story\n'+
  'Shot 1 (0–4s) Finch flies.\nShot 2: Wren follows.\nShot 3 | 8–12s Finch lands.\n'+
  '4. Sound design\nKeep wind.\nDeliverables:\n1. MP4\n2. Files\nFrame rate: 25\nTotal 300 frames'});
 assert.deepEqual(spans(p),[[0,4],[4,8],[8,12]]);
 assert.equal(p.fps,25);
 assert.equal(p.scenes.at(-1).description,'Finch lands.');
 assert.match(p.productionNotes,/Keep wind/);
 const list=planShots({language:'en',prompt:'15s\n1. Arrival\n2. Delivery\n3. Exit'});
 assert.deepEqual(list.scenes.map(s=>s.description),['Arrival','Delivery','Exit']);
 const mixed=planShots({language:'en',prompt:'15s\n1. Arrival (0–5s)\n2. Delivery\n3. Exit (10–15s)'});
 assert.deepEqual(mixed.scenes.map(s=>s.description),['Arrival','Delivery','Exit']);
 const separate=planShots({language:'en',prompt:'Shot 1: Arrival\n0–5s Fly.\nShot 2: Drop\n5–10s Land.'});
 assert.deepEqual(spans(separate),[[0,5],[5,10]]);
});

test('Explicit output beats motion, frame counts and quoted titles',()=>{
 for(const [input,want] of [
  ['16:9 dikey dalış ve yatay uçuş','16:9'],['16:9\nToplam kare 720','16:9'],
  ['A vertical dive. Wide 16 : 9. Close on a square.','16:9'],['9:16. Landscape fills the frame.','9:16'],
  ['“16:9” 1080 × 1920, last frame.','9:16'],['1920x1080. Dikey kamera hareketi.','16:9'],
  ['Dikey dalış. İlk kare. Toplam 720 kare.',null],['24 kare/saniye',null],
  ['Kare video','1:1'],['Dikey belgesel','9:16'],['Yatay video','16:9']
 ])assert.equal(parse(input).aspect,want,input);
 assert.equal(parse('Total 720 frames, 30 seconds.').duration,30);
 assert.equal(parse('Toplam 720 kare. Süre 30.000 saniye.').duration,30);
 assert.equal(interpret({prompt:'16:9',aspect:'9:16',mode:'ai'}).aspect,'9:16');
});

test('Momentary silence preserves the other sound cues',()=>{
 for(const text of ['Kısa bir sessizlik.','A silent beat, then one note.','No music. Only a drum hit.'])assert.equal(silentAudio(text),false);
 for(const text of ['Sessiz, 8 saniye','Mute','No audio','Silent film'])assert.equal(silentAudio(text),true);
});
