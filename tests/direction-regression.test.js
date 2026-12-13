import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planShots} from '../src/storyboard.js';

const shots=(prompt,language='en')=>planShots({prompt,language}).scenes;
test('Airborne motion, rescue and sound motifs take priority over background action',()=>{
 const scenes=shots(`25 seconds, 16:9
 0–5s. A mechanic taps the drone. Two beeps reply.
 5–10s. 50 mm close-up. The pilot jumps into free fall and sees a reflection. Heartbeat.
 10–15s. 18 mm tracking lens. Wings unfold in flight. The camera makes a half orbit in rain.
 15–20s. Rescue. A tower collapses as the pilot reaches for a hand and catches the drone in slow motion.
 20–25s. 85 mm close-up. A moment of silence. Its eye lights again. The beeps return. Cut to black.`);
 assert.deepEqual(scenes.map(s=>s.kind),['exchange','descent','flight','rescue','recovery']);
 assert.deepEqual(scenes.map(s=>s.lensMm),[undefined,50,18,undefined,85]);
 for(const s of scenes)assert.doesNotMatch(s.prompt,/plant feet|footfall|this shot silent/i);
 assert.match(scenes[1].sound,/heartbeat/);
 assert.match(scenes[2].camera,/18 mm.*180°/);
 assert.match(scenes[3].vfx,/relative speed.*slow motion/);
 assert.match(scenes[4].sound,/rhythm/);
 assert.match(scenes[4].cues.at(-1).note,/black/);
});
test('Turkish contact, missed catch and level-out have distinct physical cues',()=>{
 const scenes=shots(`12 saniye.
 0–4s. 35 mm lens. Omuz hizasında takip. Patlama sonrası pilot elini uzatır, yakalamayı kaçırır.
 4–8s. Dikey dalıştan yatay uçuşa geçip denizi sıyırır. Su yüzeyinde izler.
 8–12s. Kısa bir sessizlik. Mavi göz yeniden yanar ve elektronik sinyal gelir.`,'tr');
 assert.deepEqual(scenes.map(s=>s.kind),['impact','pullout','recovery']);
 assert.match(scenes[0].camera,/35 mm.*Omuz hizası/);
 assert.match(scenes[1].vfx,/yarıçap.*Su izlerini/);
 assert.match(scenes[2].sound,/sinyal/);
});
test('Optics do not misread object dimensions, weather or camera constraints',()=>{
 const scenes=shots(`15 seconds.
 0–5s. A train on a 12 mm rail. Tracking shot.
 5–10s. A 24–70 mm lens. Static camera. The car rotates 120°.
 10–15s. A silent interview, camera at 35 mm.`);
 assert.doesNotMatch(scenes[0].vfx,/rain|footfall/);
 assert.equal(scenes[0].lensMm,undefined);
 assert.equal(scenes[1].lensMm,undefined);
 assert.match(scenes[1].camera,/24–70 mm.*Lock/);
 assert.doesNotMatch(scenes[1].camera,/120/);
 assert.match(scenes[2].sound,/silent/);
});
