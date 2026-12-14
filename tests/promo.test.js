import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {briefSchema,planBrief} from '../src/director.js';
import {renderBrief} from '../src/chat.js';
import {routeBrief} from '../src/promo.js';
import {validate,workspace} from '../src/projects.js';
import {importProduction} from '../src/production-archive.js';
import {tools,root,run} from '../src/runtime.js';
import {preparePromoTrack} from '../engines/hyperframes/promo.js';

const canRender=tools().engines.hyperframes;
const preview=(prompt,options={})=>planBrief({},{prompt,language:'tr',...options});
function ready(prompt,options){
 const p=preview(prompt,options);
 assert.equal(p.status,'ready',p.blockers.join(' '));
 assert.equal(p.mode,'promo');
 assert.equal(p.rendered,false);
 assert.ok(p.humanReviewRequired);
 assert.equal(p.project.engine,'hyperframes');
 assert.deepEqual(validate(p.project),p.project);
 return p.project;
}
function local(t){
 const dir=mkdtempSync(join(tmpdir(),'Promo test '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 return workspace(dir);
}
test('auto chooses local graphics for promotions, respects explicit modes and pinned worlds',()=>{
 const route=(prompt,opt={})=>routeBrief(briefSchema.parse({language:'tr',prompt,...opt}));
 assert.equal(route('Tanıtım yap'),'promo');
 assert.equal(route('An ad for a new bike',{language:'en'}),'promo');
 assert.equal(route('A',{promo:{brand:'Beta'}}),'promo');
 assert.equal(route('Videomu kırp. Başlık “Tanıtım”'),'film');
 assert.equal(route('Sesli öykü'),'ai');
 assert.equal(route('Tanıtım',{world:'kepler'}),'story');
 for(const mode of ['ai','story','film'])assert.equal(route('Tanıtım',{mode}),mode);
 assert.throws(()=>preview('Reklam',{mode:'ai',promo:{title:'Q'}}),/promo mode/);
 assert.equal(preview('Tanıtım',{mode:'promo',world:'kepler'}).status,'blocked');
});
test('technical topics follow brief order and beat count adapts to pace and time',{skip:!canRender},()=>{
 const a=ready('Gün ışığı ve rüzgâr tanıtımı. Dikey 8 saniye, 24 fps. Dinamik.');
 assert.deepEqual(a.promo.scenes.map(x=>x.kind),['daylight','wind']);
 assert.equal(a.motion,'kinetic');
 assert.deepEqual([a.width,a.height,a.fps],[1080,1920,24]);
 const b=ready('Wind and daylight explainer, 12 seconds, fast, no music',{language:'en'});
 assert.deepEqual(b.promo.scenes.map(x=>x.kind),['wind','daylight','wind','daylight']);
 assert.equal(b.audio,false);
 assert.ok(b.promo.scenes.every(x=>x.headline));
 assert.deepEqual(b,ready('Wind and daylight explainer, 12 seconds, fast, no music',{language:'en'}));
 assert.equal(ready('Rüzgâr tanıtımı 12 saniye sakin').promo.scenes.length,2);
 assert.equal(ready('Hava akışı tanıtımı 4 sn').promo.scenes.length,1);
});
test('architectural routing requires context and leaves film, story and generic wind briefs alone',()=>{
 const route=(prompt,opt={})=>routeBrief(briefSchema.parse({language:'tr',prompt,...opt}));
 assert.equal(route('Rüzgâr için bir video yap.'),'ai');
 assert.equal(route('Gün ışığı için animasyon hazırla.'),'ai');
 assert.equal(route('Bina cephesindeki rüzgârı anlat.'),'promo');
 assert.equal(route('Three.js ile gün ışığı animasyonu.'),'promo');
 assert.equal(route('2D animation of airflow around a tower.',{language:'en'}),'promo');
 assert.equal(route('Show daylight in 2D and 3D.',{language:'en'}),'promo');
 assert.equal(route('Gün ışığı ve rüzgârı hem 2B hem 3B olarak göster.'),'promo');
 assert.equal(route('3D animation of a dancer with dramatic shadows.',{language:'en'}),'ai');
 assert.equal(route('Cephedeki gölgeleri 3B göster.'),'promo');
 assert.equal(route('Rüzgâr animasyonu için videomu kırp. Cephe görünsün.'),'film');
 assert.equal(route('3B gün ışığı animasyonu.',{world:'kepler'}),'story');
 assert.throws(()=>preview('Tanıtım',{promo:{depth:'webgl'}}));
});
test('only inferred architectural shots gain depth. Explicit preferences and negations win',{skip:!canRender},()=>{
 const kinds=(prompt,promo={},language='tr')=>ready(prompt,{promo,language,duration:5}).promo.scenes.map(s=>s.kind);
 assert.deepEqual(kinds('Rüzgâr için tanıtım',{brand:'Workshop'}),['wind']);
 assert.deepEqual(kinds('Binada gün ışığı ve rüzgâr tanıtımı',{depth:'auto'}),['daylight3d','wind3d']);
 assert.deepEqual(kinds('Binada gün ışığı ve rüzgâr tanıtımı',{depth:'flat'}),['daylight','wind']);
 assert.deepEqual(kinds('Gün ışığı ve rüzgâr tanıtımı',{depth:'three'}),['daylight3d','wind3d']);
 for(const no of ['2B','iki boyutlu','3B olmasın','3D kullanmayın','Three.js istemiyorum','üç boyutlu değil','3B olmadan','3B kullanmadan','3B’yi kullanmaksızın'])
  assert.deepEqual(kinds('Cephede rüzgâr tanıtımı. '+no),['wind'],no);
 for(const no of ['without 3D','avoid Three.js','2D','no 3D','without using 3D','2D, not in 3D'])
  assert.deepEqual(kinds('Daylight in a room. '+no,{},'en'),['daylight'],no);
 assert.deepEqual(kinds('Rüzgâr tanıtımı, başlık “3B Cephe”.'),['wind']);
 assert.deepEqual(kinds('2B değil, üç boyutlu rüzgâr tanıtımı.'),['wind3d']);
 assert.deepEqual(kinds('2B olmadan gün ışığı tanıtımı.'),['daylight3d']);
 assert.deepEqual(kinds('Show wind without using 2D.',{},'en'),['wind3d']);
 assert.deepEqual(kinds('3D daylight and wind explainer.',{},'en'),['daylight3d','wind3d']);
});
test('wind flow is a single topic in both languages, alongside independent flows',{skip:!canRender},()=>{
 const kinds=(prompt,language)=>ready(prompt,{language}).promo.scenes.map(x=>x.kind);
 assert.deepEqual(kinds('Rüzgâr akışı ve gün ışığını hem 2B hem 3B göster.','tr'),['wind','wind3d','daylight','daylight3d']);
 assert.deepEqual(kinds('Compare 2D and 3D wind flow around a tower.','en'),['wind','wind3d']);
 assert.deepEqual(kinds('Rüzgârın akışını 2B + 3B göster.','tr'),['wind','wind3d']);
 assert.deepEqual(kinds('Air flow and process flow explainer.','en'),['wind','flow']);
});
test('an unrelated product or styling cue cannot supply a 3D architectural subject',()=>{
 for(const [language,prompt] of [
  ['tr','Rüzgâr türbini için 3B tanıtım videosu.'],['en','3D animation of a wind turbine.'],
  ['tr','3B tanıtım “Rüzgâr türbini”'],['en','Compare 2D and 3D wind farms.'],
  ['tr','Güneş paneli için 3B tanıtım.'],['en','3D product launch of a car in daylight.'],
  ['tr','Telefon için 3B tanıtım, dramatik aydınlatma ve gölgeler.'],['en','3D promo for a sports car with dramatic lighting.']
 ]){
  const p=preview(prompt,{language});
  assert.equal(p.status,'blocked',prompt);
  assert.ok(p.modules.includes('cinema'),prompt);
  assert.ok(!p.modules.includes('three'),prompt);
  assert.equal(p.project,null);
 }
});
test('an architectural lighting brief still selects the office',{skip:!canRender},()=>{
 assert.equal(ready('Cephedeki gölgeleri 3B göster.').promo.scenes[0].kind,'daylight3d');
 assert.equal(ready('Show 3D lighting in a room.',{language:'en'}).promo.scenes[0].kind,'daylight3d');
});
test('authored kind survives copying, title insertion, timecodes and a JSON round trip',{skip:!canRender},()=>{
 const points=[{kind:'wind',headline:'Rüzgâr'},{headline:'Gün ışığı'}];
 const p=ready('Cephe tanıtımı. 0–2 sn rüzgâr. 2–6 sn gün ışığı.',{promo:{points}});
 assert.deepEqual(p.promo.scenes.map(s=>[s.kind,s.start,s.end]),[['wind',0,2],['daylight3d',2,6]]);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(p))),p);
 const q=ready('3B rüzgâr tanıtımı.',{duration:8,promo:{title:'Cephe',points}});
 assert.deepEqual(q.promo.scenes.map(s=>s.kind),['wind3d','wind','daylight3d']);
 assert.equal(points[1].kind,undefined);
 const flat=preview('Cephede rüzgâr tanıtımı',{promo:{depth:'three',points:points.slice(0,1)}});
 assert.equal(flat.project.promo.scenes[0].kind,'wind');
 assert.ok(!flat.modules.includes('three'));
 const spatial=preview('Tanıtım',{promo:{points:[{kind:'wind3d',headline:'A'},{kind:'daylight3d',headline:'B'}]}});
 assert.equal(spatial.status,'ready');
 for(const m of ['hyperframes','gsap','three','wind3d','daylight3d'])assert.ok(spatial.modules.includes(m));
 assert.equal(preview('Tanıtım',{promo:{depth:'flat',points:[{kind:'wind3d',headline:'A'}]}}).status,'blocked');
});
test('an explicit comparison pairs like-for-like views without adding shots to authored timelines',{skip:!canRender},()=>{
 const prompt='Gün ışığı ve rüzgâr sahnelerini hem 2B hem 3B üretip karşılaştıralım.';
 const {promo:{scenes}}=ready(prompt);
 assert.deepEqual(scenes.map(s=>s.kind),['daylight','daylight3d','wind','wind3d']);
 for(const i of [0,2]){
  const a=scenes[i],b=scenes[i+1];
  assert.equal(a.headline,b.headline);
  assert.equal(a.detail,b.detail);
  assert.equal(a.end-a.start,b.end-b.start);
 }
 const en=ready('Compare 2D and 3D wind.',{language:'en',fps:25,duration:5});
 assert.deepEqual(en.promo.scenes.map(s=>[s.kind,Math.round((s.end-s.start)*en.fps)]),[['wind',63],['wind3d',62]]);
 assert.deepEqual(ready('Gün ışığı 2B ve 3B tanıtımı.').promo.scenes.map(s=>s.kind),['daylight','daylight3d']);
 const points=[{kind:'wind3d',headline:'A'},{kind:'wind',headline:'B'}];
 const tr=ready('2B ve 3B rüzgârı karşılaştır. 0–2 sn A. 2–5 sn B.',{promo:{points}});
 assert.deepEqual(tr.promo.scenes.map(s=>[s.kind,s.start,s.end]),[['wind3d',0,2],['wind',2,5]]);
 const mixed=ready('Rüzgâr 2B, gün ışığı 3B olsun.',{promo:{points:[{kind:'wind',headline:'A'},{kind:'daylight3d',headline:'B'}]}});
 assert.deepEqual(mixed.promo.scenes.map(s=>s.kind),['wind','daylight3d']);
 assert.equal(preview(prompt,{duration:3}).status,'blocked');
});
test('a generic 3D or custom asset requirement cannot be satisfied with an unrelated drawing',()=>{
 for(const [prompt,module] of [['3B ürün tanıtımı “Masa”','cinema'],['3B gün ışığı tanıtımı, DWG kullan','cad'],
  ['BIM ile rüzgâr tanıtımı','cad'],['Rüzgâr tanıtımı için GLTF modelim','cinema']]){
  const p=preview(prompt);
  assert.equal(p.status,'blocked');
  assert.ok(p.modules.includes(module));
  assert.equal(p.project,null);
 }
});
test('short subject, typed copy, brand and negations do not trigger unwanted services',{skip:!canRender},()=>{
 const p=ready('Kahve makinesi için 8 saniyelik tanıtım videosu. Oyuncu yok, 3B olmasın. Seslendirme istemiyorum, müzik olmasın.');
 assert.equal(p.title,'Kahve makinesi');
 assert.equal(p.audio,false);
 assert.equal(p.promo.scenes[0].kind,'type');
 const b=ready('Promo for Orbit. No actor, no 3D, without narration. 1080×1350.',{language:'en',promo:{brand:'Orbit',endcard:'Discover',accent:'#ee4433'}});
 assert.deepEqual([b.title,b.brand,b.accent,b.width,b.height],['Orbit','Orbit','#ee4433',1080,1350]);
 assert.equal(b.promo.scenes.at(-1).kind,'close');
 assert.equal(ready('Tanıtım “Yeni ürün” 720x1280').width,720);
 assert.equal(ready('Tanıtım “İş akışı”').promo.scenes[0].kind,'flow');
});
test('missing requirements block, never fall through to a generic render',async t=>{
 const ws=local(t);
 for(const [subject,module] of [['Uydu ve parsel sınırı','footage'],['CAD','cad'],['3D','cinema'],['Diyalog','voice'],['Dudak senkronu','performance'],['Sütun grafiği','bars'],['Fotogerçekçi çekim','footage']]){
  const b={language:'tr',prompt:subject+' tanıtımı “Yarın”'};
  const p=planBrief(ws,b);
  assert.equal(p.status,'blocked');
  assert.ok(p.modules.includes(module),subject);
  assert.equal(p.project,null);
  await assert.rejects(renderBrief(ws,b));
 }
 await assert.rejects(renderBrief(ws,{language:'en',prompt:'A story about a forest.'}),/story world/);
 assert.deepEqual(readdirSync(ws.exports),[]);
});
const values=[{label:'A',value:0},{label:'B',value:-2.5},{label:'C',value:14}];
test('data remains exact and an unneeded intro does not consume a short chart',{skip:!canRender},()=>{
 const p=ready('Sütun grafiği tanıtımı “Aralık” 3 sn',{promo:{values}});
 assert.equal(p.promo.scenes.length,1);
 assert.deepEqual(p.promo.scenes[0].values,values);
 assert.equal(p.promo.scenes[0].kind,'bars');
 assert.throws(()=>preview('Tanıtım',{promo:{values:values.slice(0,1)}}));
 assert.throws(()=>preview('Tanıtım',{promo:{footage:'file:///tmp/a.mp4'}}));
 assert.throws(()=>preview('Tanıtım',{promo:{script:'x'}}));
 assert.throws(()=>preview('Tanıtım',{promo:{points:[{headline:'A',kind:'html'}]}}));
});
test('time is apportioned on whole frames, copy edits and explicit cuts are respected',{skip:!canRender},()=>{
 const points=[{headline:'Bir'},{headline:'Gün ışığını içeri al',detail:'Derin bir odada ışığın dağılımı değişir.'}];
 for(const fps of [24,25,30,60]){
  const p=ready('Tanıtım',{duration:7,fps,promo:{points}});
  const [a,b]=p.promo.scenes;
  assert.ok(a.end<3.5);
  assert.equal(a.end,b.start);
  assert.equal(b.end,7);
  assert.ok(Math.abs(a.end*fps-Math.round(a.end*fps))<1e-6);
  assert.equal(b.kind,'daylight');
  assert.throws(()=>validate({...p,engine:'three'}),/HyperFrames/);
  assert.throws(()=>validate({...p,promo:{...p.promo,scenes:[a,{...b,start:b.start+.1}]}}),/contiguous/);
 }
 const p=ready('Tanıtım. 0–2 sn başlangıç. 2–8 sn gün ışığı.',{promo:{points}});
 assert.equal(p.promo.scenes[0].end,2);
 assert.equal(p.promo.scenes[1].end,8);
 assert.equal(preview('Tanıtım “Evim”. 0–2 sn başlangıç. 2–8 sn gün ışığı.',{promo:{points}}).status,'blocked');
 assert.equal(preview('Evim tanıtımı. 8 saniye, 24 fps, toplam 120 kare.').status,'blocked');
 assert.equal(ready('Evim tanıtımı. 5 saniye, 24 kare/sn, toplam 120 kare.').fps,24);
 assert.equal(ready('Promo for Dawn. 5 seconds, 24 frames per second, 120 frames.',{language:'en'}).fps,24);
});
test('ambiguous or unsupported timing, settings, sources and combinations stay blocked',()=>{
 for(const prompt of ['Tanıtım yap','Yazısız tanıtım “Yeni”','Tanıtım “Yeni” 48 fps','Reklam “Yeni” 0–2 sn. 2–6 sn.','Tanıtım “Yeni” 800x600','Tanıtım “Yeni” 3.5 sn','Tanıtım “Yeni” ProRes','20 sn tanıtım “Yeni”']){
  assert.equal(preview(prompt).status,'blocked',prompt);
 }
 for(const promo of [{sourceAudio:true},{footage:'b'.repeat(64)},{points:[{kind:'footage',headline:'X'}]},
  {points:[{headline:'Tek',kind:'bars'}]},{background:'#ffffff',ink:'#eeeeee'}]){
  assert.equal(preview('Tanıtım “Test”',{promo}).status,'blocked');
 }
 const points=[{headline:'Bir'},{headline:'İki'}];
 for(const fields of [{values},{endcard:'Kapanış'}])
  assert.equal(preview('Tanıtım 0–2 sn bir. 2–6 sn iki.',{promo:{points,...fields}}).status,'blocked');
 assert.throws(()=>preview('Tanıtım 121 saniye'));
});
test('planning verifies a referenced movie and rejects wrong shape, size, length or modified bytes',{skip:!canRender},async t=>{
 const ws=local(t),source=join(ws.base,'source');
 mkdirSync(source);writeFileSync(join(source,'copy.txt'),'test');
 const archive=await importProduction(ws,{source,title:'Local',movie:join(root,'examples','winter','plain.mp4')});
 const opts={language:'en',mode:'promo',prompt:'Footage titled “Snow”',promo:{footage:archive.id},duration:4,resolution:'720p'};
 assert.equal(planBrief(ws,opts).status,'ready');
 for(const change of [{resolution:'1080p'},{duration:7},{aspect:'1:1'}])
  assert.equal(planBrief(ws,{...opts,...change}).status,'blocked');
 writeFileSync(archive.movie.file,Buffer.alloc(archive.movie.bytes));
 assert.equal(planBrief(ws,opts).status,'blocked');
 assert.equal(ws.history().length,0);
});

test('a phone rotation matrix selects portrait and the prepared plate keeps that shape',{skip:!canRender},async t=>{
 const ws=local(t),source=join(ws.base,'source'),movie=join(ws.base,'rotated.mp4');
 const {ffmpeg,ffprobe}=tools();
 mkdirSync(source);writeFileSync(join(source,'copy.txt'),'orientation');
 const {stdout}=await run(ffmpeg,['-version']);
 const modern=Number(stdout.match(/ffmpeg version n?(\d+)\./)?.[1])>=6;
 await run(ffmpeg,['-v','error','-nostdin',...(modern?['-display_rotation:v:0','90']:[]),
  '-i',join(root,'examples/winter/plain.mp4'),'-map','0:v:0','-c','copy',
  ...(modern?[]:['-metadata:s:v:0','rotate=90']),movie]);
 const {id}=await importProduction(ws,{source,title:'Portrait',movie});
 const plan=planBrief(ws,{language:'tr',mode:'promo',prompt:'Başlık “Kış”',duration:3,promo:{footage:id}});
 assert.equal(plan.status,'ready',plan.blockers.join(' '));
 assert.deepEqual([plan.project.width,plan.project.height],[720,1280]);
 const file=await preparePromoTrack(ws,ws.state,plan.project,ffmpeg);
 const video=JSON.parse((await run(ffprobe,['-v','error','-show_streams','-of','json',file])).stdout).streams[0];
 assert.deepEqual([video.width,video.height],[720,1280]);
 assert.equal(Number(video.side_data_list?.find(s=>s.rotation!=null)?.rotation??video.tags?.rotate??0),0);
});

test('promo score follows scene timing and movement while identical projects stay reproducible',async()=>{
 const {promoMusic}=await import('../src/promo-music.js');
 const settings=(cut,motion='smooth')=>({duration:5,seed:10,motion,promo:{scenes:[
  {start:0,end:cut,kind:'wind'},{start:cut,end:5,kind:'daylight'}
 ]}});
 const rate=8000;
 const a=promoMusic(settings(2),rate),b=promoMusic(settings(3),rate);
 assert.equal(a.length,2*rate*5);
 assert.deepEqual(a,promoMusic(settings(2),rate));
 const spatial=settings(2);
 for(const s of spatial.promo.scenes)s.kind+='3d';
 assert.deepEqual(a,promoMusic(spatial,rate));
 assert.deepEqual(a.slice(0,2*rate),b.slice(0,2*rate));
 assert.ok(a.some((x,i)=>i>4*rate&&Math.abs(x-b[i])>.01));
 const fast=promoMusic(settings(2,'kinetic'),rate);
 assert.ok(a.some((x,i)=>Math.abs(x-fast[i])>.01));
 assert.ok(a.every(Number.isFinite));
});
