import test from 'node:test';
import assert from 'node:assert/strict';
import {routeShots,preflightBrief} from '../src/preflight.js';
import {planShots} from '../src/storyboard.js';
import {sampleFilm} from '../src/cinematic.js';
import {workspace} from '../src/projects.js';
import {assemblySchema} from '../src/assembly.js';

const brief=prompt=>({language:'tr',mode:'ai',world:'none',prompt});
const env={engines:{three:true,blender:true,hyperframes:true},video:{selected:null,hardware:{codecs:true,freeDiskMiB:4096}},
 vision:{available:false},takes:[],voices:[],renderMiB:1024};
const script=brief(`10 saniyelik fotogerçekçi film. Aynı karakterler. İki oyuncu, Türkçe dudak senkronu.
00.00–02.00 | Selin, uzaktan seslenir: “Dur!”
02.00–04.00 | Damlalar yola sıçrar. Bir an göz göze gelirler.
04.00–06.00 | 85 mm yakın plan. Dudakları titrer. Ada sesi titreyerek: “Geç oldu.”
06.00–08.00 | Gülümser ve fısıldar: “Gel.”
08.00–10.00 | İkisi sarılır. Kapı kapanır.
İNSAN GERÇEKÇİLİĞİ — EN YÜKSEK ÖNCELİK
1. El teması inandırıcı olsun.
2. Tanınabilir yüz hatları korunsun.`);

test('keeps five two-second shots, separates notes, checks missing performance even with a locked setting',()=>{
 const board=planShots(script);
 assert.match(board.productionNotes,/El teması/);
 assert.equal(board.scenes.at(-1).description.includes('El teması'),false);
 const shots=routeShots(board,{...env,worldLocked:true});
 assert.deepEqual(shots.map(s=>[s.firstFrame,s.endFrameExclusive]),[[0,48],[48,96],[96,144],[144,192],[192,240]]);
 assert.deepEqual(shots.filter(s=>s.requires.includes('lipSync')).map(s=>s.index),[1,3,4]);
 assert.deepEqual(shots.slice(1).map(s=>s.kind),['eyeline','performance','performance','embrace']);
 assert.ok(shots.every(s=>s.blocking.includes('actor-rig-or-footage')&&s.blocking.includes('photoreal-performance-unverified')));
 assert.ok(shots.at(-1).checks.includes('contact'));
 assert.equal(board.scenes[2].lensMm,85);
});

test('one second inserts have unique cues, and local assembly supports them',()=>{
 const plan=planShots(brief('3 saniye. 0–1s Tek. 1–3s Çift.'));
 assert.deepEqual(plan.scenes.map(s=>s.duration),[1,2]);
 assert.equal(new Set(plan.scenes[0].cues.map(c=>c.at)).size,3);
 const clips=plan.scenes.map(({duration})=>({id:'20260301T043501100Z-shot',duration}));
 assert.doesNotThrow(()=>assemblySchema.parse({clips,aspect:'16:9',fps:24,resolution:'1080p'}));
});
test('a prohibition and a quoted title are not dialogue, explicit geometry beats stochastic footage',()=>{
 const plan=planShots(brief('“Yol” isimli 6 saniyelik film. 3D model oluştur. Fotogerçekçi yüzeyler.\n0–3s Gece.\n3–6s Dalgalar.\nSes tasarımı\nDiyalog, dış ses veya anlatıcı kullanma.'));
 const shots=routeShots(plan,env,[{index:2,requires:['physics']}]);
 assert.deepEqual(shots.map(s=>s.engine),['three','blender']);
 assert.ok(shots.every(s=>!s.requires.includes('dialogue')));
 assert.throws(()=>routeShots(plan,env,[{index:3,requires:['actor']}]),/missing shot/);
});
test('timed takes cannot clear missing visemes, shots outside the active line, or a scene mismatch',()=>{
 const plan=planShots(script);
 const shot=routeShots(plan,{...env,mismatch:true,takes:[{actor:'speaker',startFrame:0,endFrame:30}],
  scene:{actors:[{id:'other',gestures:2,visemeKeys:40}]}});
 assert.ok(shot[0].blocking.includes('mouth-track'));
 assert.ok(!shot[0].blocking.includes('timed-dialogue'));
 assert.ok(shot[2].blocking.includes('timed-dialogue'));
 assert.ok(shot.every(s=>s.blocking.includes('scene-mismatch')));
});
test('typed shot requirements route to local engines without silent quality or hardware fallback',()=>{
 const board=planShots(brief('6 saniye. 0–2s Açılış. 2–4s Geçiş. 4–6s Final.'));
 const needs=['type','motion','synthetic'].map((n,i)=>({index:i+1,requires:[n]}));
 const shots=routeShots(board,{...env,engines:{...env.engines,remotion:true}},needs);
 assert.deepEqual(shots.map(s=>s.engine),['hyperframes','remotion','wan']);
 assert.ok(shots[2].blocking.includes('local-video-or-footage'));
});
test('real preflight sees missing actors on a prop-only scene and returns actions without rendering',async()=>{
 const result=await preflightBrief(workspace(),{brief:script,scene:sampleFilm()});
 assert.deepEqual(result.assets.actors,[]);
 assert.equal(result.status,'blocked');
 assert.equal(result.rendered,false);
 assert.ok(result.blocking.every(key=>result.actions[key]));
 assert.ok(result.blocking.includes('scene-mismatch'));
});

test('a second character requires its own archive binding and cannot borrow another voice',()=>{
 const shots=routeShots(planShots(script),{...env,scene:{actors:[{id:'lead',visemeKeys:40}]},
  takes:[{actor:'lead',startFrame:0,endFrame:15}]},[{index:1,requires:['dialogue'],actors:['guest']}]);
 assert.deepEqual(shots[0].missingActors,['guest']);
 assert.ok(shots[0].blocking.includes('cast-mismatch'));
 assert.ok(shots[0].blocking.includes('timed-dialogue'));
});
