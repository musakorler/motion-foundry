import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planBrief} from '../src/director.js';
import {planShots} from '../src/storyboard.js';

const plan=prompt=>planShots({language:'tr',prompt});
const cuts=board=>board.scenes.map(s=>[s.firstFrame,s.endFrameExclusive]);

test('Turkish fractional storyboard keeps optics, choreography, dialogue and postproduction separate',()=>{
 const prompt=`“Kıyı” isimli fotogerçekçi bir film.
Süre: Tam 5,000 saniye
1920 × 1080 · 24 FPS, toplam 120 kare · 16:9 · MP4 H.264 AAC
Siyah, ıslak bir
yağmurluk giyiyor. Eski bir tren istasyonu.
0.00–1.25 SANİYE
85 mm makro yakın çekim. Metalin üzerinde yağmur damlaları.
1.25–2.75 SANİYE
Kamera yüze doğru yükseliyor. 50 mm sinematik yakın çekim.
Nefes nefese “Şimdi!” diyor. Dudak hareketleri konuşmayla senkronize olsun.
2.75–4.00 SANİYE
Zaman yavaşlıyor. Kamera karakterin çevresinde 90 derece dönüyor.
4.00–5.00 SANİYE
Anahtar su birikintisine çarpıyor. Su sıçraması. Siyaha kes.
SES TASARIMI
Son karede ani sessizlik.
ÜRETİM TALİMATLARI
Önce sistemi kontrol et.
KALİTE KONTROLÜ
1. Su ve yağmur fiziği
2. Kamera hareketi
TESLİMAT
- Nihai MP4 video`;
 const result=planBrief(null,{prompt,language:'tr'});
 assert.equal(result.mode,'ai');
 const board=result.settings;
 assert.deepEqual([board.source,board.frames,board.duration,board.resolution,board.aspect,board.fps],[prompt,120,5,'1080p','16:9',24]);
 assert.deepEqual(cuts(board),[[0,30],[30,66],[66,96],[96,120]]);
 assert.deepEqual(board.scenes.map(s=>s.duration),[1.25,1.5,1.25,1]);
 assert.deepEqual(board.warnings,[]);
 assert.match(board.productionNotes,/Nihai MP4 video/);
 for(const scene of board.scenes){
  assert.equal(scene.start*board.fps,scene.firstFrame);
  assert.equal(scene.end*board.fps,scene.endFrameExclusive);
  assert.doesNotMatch(scene.prompt,/TESLİMAT|KALİTE KONTROLÜ|Nihai MP4/);
  assert.match(scene.continuity,/Siyah, ıslak bir yağmurluk.*tren istasyonu/);
 }
 const [a,b,c,d]=board.scenes;
 assert.equal(a.lensMm,85);
 assert.match(a.camera,/Makro/);
 assert.doesNotMatch(a.camera,/Geniş/);
 assert.equal(b.lensMm,50);
 assert.match(b.camera,/yükselt/);
 assert.match(b.description,/Şimdi!/);
 assert.match(b.sound,/Repliği/);
 assert.match(c.camera,/90°/);
 assert.match(c.vfx,/Ağır çekim/);
 assert.match(d.vfx,/Dalgaları/);
 assert.match(d.sound,/Son karede sesi kes/);
 assert.match(d.cues.at(-1).note,/siyaha/);
});

test('round absolute timecodes once, keep the total and signal off-frame requests',()=>{
 const p=plan('5 saniye, 25 fps. 0–1,25 sn A. 1,25–2,75 sn B. 2,75–4 sn C. 4–5 sn D.');
 assert.deepEqual(cuts(p),[[0,31],[31,69],[69,100],[100,125]]);
 assert.equal(p.frames,125);
 assert.equal(p.warnings.filter(s=>s.includes('hizalandı')).length,1);
 const shifted=plan('5 saniye, 24 fps. Toplam 125 kare.');
 assert.match(shifted.warnings.join(' '),/125.*120/);
});

test('fractional gaps, long clips and trailing exact durations stay on one frame clock',()=>{
 for(const total of ['Süre: tam 5,000 saniye','Duration: exactly 5 seconds']){
  const p=plan('0–1.25s A. 1.25–3s B.\nTESLİMAT\n'+total);
  assert.deepEqual(cuts(p),[[0,30],[30,72],[72,120]]);
  assert.ok(p.productionNotes.includes(total));
 }
 const mixed=plan('5 saniye. Plan 1: 0–1,25 sn A. Plan 2 B. Plan 3 C. Plan 4: 4–5 sn D.');
 assert.deepEqual(cuts(mixed),[[0,30],[30,63],[63,96],[96,120]]);
 const split=plan('18s. 0–16.25s A. 16.25–18s B.');
 assert.deepEqual(cuts(split),[[0,195],[195,390],[390,432]]);
 assert.throws(()=>plan('5s. 0–2.25s A. 2.24–5s B.'),/çakışıyor/);
 assert.throws(()=>plan('5s. 0–0.5s A. 0.5–5s B.'),/en az 1/);
 assert.throws(()=>plan('Süre: tam 5 saniye. Toplam süre 6 saniye.'),/Birden fazla/);
});
