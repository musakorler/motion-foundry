import {test} from 'node:test';
import assert from 'node:assert/strict';
import {interpret,silentAudio} from '../src/intent.js';
import {planShots} from '../src/storyboard.js';
import {positiveDirection} from '../src/direction-cues.js';
import {planBrief} from '../src/director.js';

const plan=(prompt,language='tr',extra={})=>planShots({prompt,language,...extra});
test('rejected numeric and written controls do not override the chosen delivery',()=>{
 for(const prompt of ['16:9 değil 9:16 dikey 12 saniyelik video.', '16:9 yerine 9:16, 12 saniye.',
  '12-second video, not 16:9 but 9:16.', '12 seconds vertical instead of horizontal.']){
  const board=plan(prompt);
  assert.deepEqual([board.aspect,board.duration],['9:16',12],prompt);
  assert.equal(board.source,prompt);
 }
 for(const prompt of ['60 saniye değil 30 saniye olsun.', '60 saniye yerine 30 saniye.',
  'Not 60 seconds, use 30 seconds.', '30 seconds instead of 60 seconds.'])assert.equal(plan(prompt).duration,30,prompt);
 for(const prompt of ['24 fps değil 30 fps', '30 fps rather than 24 fps', 'Not 24 fps. Choose 30 fps.'])assert.equal(plan(prompt).fps,30);
 assert.equal(plan('4K değil 1080p').resolution,'1080p');
 assert.equal(plan('24 fps değil 30 fps', 'tr',{fps:60}).fps,60);
 assert.equal(plan('“60 saniye değil 30” başlığı. 12 saniye.').duration,12);
 assert.equal(plan('60 saniye değil 6 saniye. 0–3 sn İlk. 3–6 sn Son.').frames,144);
 assert.match(plan('16:9, 9:16. 25 fps, 30 fps.').warnings.join(' '),/kadraj/);
 assert.match(plan('25 fps, 30 fps.').warnings.join(' '),/kare hızı/);
});
test('silence has a polarity and a scope',()=>{
 for(const prompt of ['Sessiz olmayan 12 saniyelik video üret.','Sessiz olmasın.','Not silent.','Do not mute the clip.','“Mute” başlığı.']){
  assert.equal(interpret({prompt,mode:'film'}).muted,false,prompt);
  assert.equal(silentAudio(prompt),false,prompt);
 }
 assert.equal(planBrief({},{prompt:'Sessiz olmayan 12 saniyelik video üret.',mode:'film',language:'tr'}).settings.volume,1);
 assert.equal(plan('No dialogue. Wind over trees.','en').scenes[0].sound.includes('silent'),false);
 assert.equal(plan('6 seconds. 0–3s No audio. 3–6s A bird lands.','en').scenes[0].sound,'Keep this shot silent.');
});
test('excluded action, camera and speech remain in the brief but never trigger matching directions',()=>{
 for(const prompt of ['Patlama olmasın; sakin bir bahçeyi göster.', 'Patlama istemiyorum. Bahçe.',
  'No explosion. Show a calm garden.', 'Without an explosion, show an empty road.', 'Avoid explosions and smoke. Show a tree.']){
  const shot=plan(prompt).scenes[0];
  assert.equal(shot.description,prompt);
  assert.notEqual(shot.kind,'impact');
  assert.doesNotMatch([shot.camera,shot.light,shot.sound,shot.vfx].join(' '),/parlama|parçacık|sarsıntı|bas vurgusu/i);
  assert.doesNotMatch(positiveDirection(prompt),/patla|explosi/);
 }
 for(const prompt of ['Kadın konuşmadan kameraya bakar.', 'She looks into the camera without speaking.', 'No dialogue. A woman smiles.']){
  const shot=plan(prompt).scenes[0];
  assert.notEqual(shot.kind,'interview');
  assert.doesNotMatch(shot.sound,/Konuşmaya|Repliği/);
 }
 assert.match(plan('Kamera sabit olmasın, yavaşça bir yay çizsin.').scenes[0].camera,/yay/);
 assert.match(plan('No static camera. Move in an arc.','en').scenes[0].camera,/arc/);
 assert.equal(plan('No dialogue. A real explosion.','en').scenes[0].kind,'impact');
 assert.deepEqual(plan('6s. 0–3s No explosion. 3–6s An explosion.','en').scenes.map(x=>x.kind),['establish','impact']);
});
test('only scoped creative notes reach individual shots, with delivery details kept locally',()=>{
 const prompt='6 saniye. 0–3 sn Kutu durur. 3–6 sn Kalem düşer.\nKısıtlar:\nEkranda kesinlikle yazı veya logo görünmesin.\nRenkler yalnız siyah beyaz olsun.\n2. sahnede kamera sabit.\nDosya adı logo.pdf\nTeslimat:\nRenk raporunu gönder.';
 const board=plan(prompt);
 assert.equal(board.source,prompt);
 assert.match(board.productionNotes,/logo\.pdf/);
 assert.equal(board.scenes.length,2);
 for(const shot of board.scenes){
  assert.match(shot.prompt,/yazı veya logo görünmesin/);
  assert.match(shot.prompt,/siyah beyaz/);
  assert.doesNotMatch(shot.prompt,/pdf|Teslimat|raporunu|Kapanış dosyası/);
  assert.notEqual(shot.kind,'graphics');
 }
 assert.doesNotMatch(board.scenes[0].prompt,/kamera sabit/i);
 assert.match(board.scenes[1].camera,/sabitle/);
 const en=plan('6 seconds. 0–3s A box. 3–6s A pencil.\nConstraints:\nBlack and white only.\nNo logos or text.\nNo audio.\nShot 2: Static camera.\nDeliverables:\nSend camera notes to name@example.org.','en');
 assert.equal(en.scenes.length,2);
 for(const s of en.scenes){
  assert.match(s.prompt,/Black and white only/);
  assert.match(s.prompt,/No logos or text/);
  assert.doesNotMatch(s.prompt,/example\.org|Deliverables/);
  assert.equal(s.sound,'Keep this shot silent.');
 }
 assert.doesNotMatch(en.scenes[0].prompt,/Shot 2: Static/);
 assert.match(en.scenes[1].camera,/Lock/);
});
test('an unnumbered brief with private delivery notes keeps one creative description',()=>{
 const p=plan('6s. One bird lands.\nConstraints:\nNo logo.\nDelivery requirements:\nStore lighting notes in a private folder.','en');
 assert.equal(p.scenes.length,1);
 assert.match(p.scenes[0].prompt,/No logo/);
 assert.doesNotMatch(p.scenes[0].prompt,/private folder/);
});
