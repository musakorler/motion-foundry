import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {planBrief} from '../src/director.js';
import {positiveDirection} from '../src/direction-cues.js';
import {routeShots} from '../src/preflight.js';
import {workspace} from '../src/projects.js';
import {tools} from '../src/runtime.js';
import {saveStory} from '../src/stories.js';

const plan=(prompt,language='tr',options={})=>planBrief({},{prompt,language,...options});
const env={engines:{three:true,blender:false,hyperframes:true},video:{selected:null,hardware:{codecs:true,freeDiskMiB:4096}},
 vision:{available:false},takes:[],voices:[],renderMiB:1024};

test('a natural architectural brief starts in a sketch and changes depth without technical directions',()=>{
 for(const [language,prompt] of [
  ['tr','Bir ofis için “Görünmeyen” temalı 24 saniyelik reklam filmi. Mimari bir eskizin üç boyutlu bir binaya dönüşmesini, güneş ışığının iç mekândaki etkisini ve rüzgârın bina çevresindeki hareketini göster. Gerçek proje görselleri kullanma.'],
  ['en','An architectural sketch becomes an office tower. Show sunlight crossing the room and wind moving around the building in 24 seconds. No real footage.']
 ]){
  const p=plan(prompt,language);
  assert.equal(p.mode,'promo');
  for(const id of ['hyperframes','gsap','three'])assert.ok(p.modules.includes(id));
  assert.ok(!p.modules.includes('footage'));
  assert.equal(p.rendered,false);
  assert.ok(p.suggestions.some(text=>/ozel|özel kompozisyon|custom composition/.test(text)));
  if(tools().engines.hyperframes){
   assert.equal(p.status,'ready',p.blockers.join(' '));
   const kinds=p.project.promo.scenes.map(x=>x.kind);
   assert.deepEqual([...new Set(kinds)],['daylight','daylight3d','wind3d']);
   assert.ok(kinds.lastIndexOf('daylight3d')<kinds.indexOf('wind3d'));
   assert.equal(p.project.duration,24);
  }
 }
});

test('graphic and editorial intent outrank quoted copy and existing clip genre',()=>{
 for(const [language,prompt] of [
  ['tr','2B tipografi. Başlık “3D oyuncu”. Oyuncu, diyalog ve dış ses olmasın.'],
  ['en','Animate my logo “Actor”. No actors, narration or stock footage.'],
  ['tr','“Deneme” yazı animasyonu. DWG, Blender ve renkli 3B kullanma.']
 ]){
  const p=plan(prompt,language);
  assert.equal(p.mode,'promo');
  assert.ok(p.modules.includes('type'));
  for(const id of ['performance','voice','footage','cinema','cad','three'])assert.ok(!p.modules.includes(id),id);
 }
 assert.equal(plan('Reklam videomu 8 saniyeye kırp, sesi dengele').mode,'film');
 assert.equal(plan('Edit this commercial clip. Title “My actor”.','en').mode,'film');
 assert.equal(plan('Kliplerimi birleştir.').mode,'film');
 assert.equal(plan('No actors. Create motion graphics with narration. “News”.','en').modules.includes('voice'),true);
});

test('orbiting an unknown product or a CAD request requires original assets, never an unrelated building',()=>{
 for(const [language,prompt,needed] of [
  ['tr','Kamera ürünün etrafında dönsün. Dramatik gün ışığı.','cinema'],
  ['en','Orbit a glass bottle in sunlight.','cinema'],
  ['en','3D car animation with dramatic shadows.','cinema'],
  ['tr','DWG çizimindeki bina katlarını göster.','cad']
 ]){
  const p=plan(prompt,language);
  assert.equal(p.mode,'promo');
  assert.equal(p.status,'blocked');
  assert.equal(p.project,null);
  assert.ok(p.modules.includes(needed));
 }
});

test('actor-led commercials, narration, and simulation receive distinct shot-level checks',()=>{
 for(const [language,prompt] of [
  ['tr','Fotogerçekçi reklam. Kadın kameraya konuşuyor, Türkçe dudak senkronu.'],
  ['en','Photoreal commercial. An actor speaks to camera with lip sync.']
 ]){
  const p=plan(prompt,language);
  assert.equal(p.mode,'ai');
  const [shot]=routeShots(p.settings,env);
  for(const requirement of ['actor','dialogue','lipSync','photoreal'])assert.ok(shot.requires.includes(requirement));
  assert.ok(shot.blocking.includes('actor-rig-or-footage'));
 }
 const voice=plan('Kadın sesiyle anlatılan tanıtım. Oyuncu yok. “Dünya”.');
 assert.ok(voice.modules.includes('voice')&&!voice.modules.includes('performance'));
 for(const [language,prompt] of [
  ['tr','Kumaş simülasyonu içeren reklam. Oyuncu, seslendirme ve dudak senkronu istemiyorum.'],
  ['en','Cloth simulation in a commercial. No actors, voiceover or lip-sync.']
 ]){
  const p=plan(prompt,language);
  assert.equal(p.mode,'ai');
  const [shot]=routeShots(p.settings,env);
  assert.deepEqual(shot.requires,['physics']);
  assert.equal(shot.engine,'blender');
  assert.ok(shot.blocking.includes('missing-blender'));
 }
 assert.doesNotMatch(positiveDirection('Blender ve Three.js kullanma. “Piper”.'),/blender|three|piper/);
 assert.doesNotMatch(positiveDirection('Avoid using Three.js and Blender. “Piper”.'),/blender|three|piper/);
});

test('an exact saved revision pins the world even when a sequel omits its world hash',t=>{
 const dir=mkdtempSync(join(tmpdir(),'foundry sequel '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const ws=workspace(dir),first=planBrief(ws,{prompt:'Mira sağa gider.',language:'tr',world:'kepler'});
 const {id,revision}=saveStory(ws,first.episode);
 const next=planBrief(ws,{prompt:'Mira için bir tanıtım, sola dönsün.',language:'tr',base:{id,revision}});
 assert.equal(next.mode,'story');
 assert.equal(next.world,first.world);
 assert.deepEqual(next.targets,['rover']);
 assert.deepEqual(ws.history(),[]);
});

test('summaries of existing event recordings use the source edit path and request manual cuts',()=>{
 const tr=plan('Bir webinar kaydından anlamı korunmuş dikey bir özet çıkar.');
 assert.equal(tr.mode,'film');
 assert.equal(tr.settings.aspect,'9:16');
 assert.match(tr.suggestions[0],/transkript/);
 const en=plan('Make a short clip from this conference recording.','en');
 assert.equal(en.mode,'film');
 assert.match(en.suggestions[0],/transcript/);
 for(const prompt of ['Webinar için kısa tanıtım hazırla.', 'Başlık "webinar kaydından özet". Tanıtım hazırla.',
  'Webinar kaydı olmadan özet tanıtım hazırla.'])assert.equal(plan(prompt).mode,'promo');
 assert.equal(plan('Bir webinar kaydından özet çıkar.','tr',{mode:'ai'}).mode,'ai');
});

test('a recorded talk and a conference recap are edits, a new conference promo is not',()=>{
 for(const prompt of ['Elimdeki panel videosundan en anlamlı bölümü çıkar.', 'Konferans kaydından dikey özet çıkar.', 'Kaydedilen konuşmadan üç önemli anı seç.'])assert.equal(plan(prompt).mode,'film');
 assert.equal(plan('Konferans için kısa tanıtım videosu hazırla.').mode,'promo');
});
