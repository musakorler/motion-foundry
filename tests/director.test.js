import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {planBrief} from '../src/director.js';
import {workspace} from '../src/projects.js';
import {getWorld,createWorld} from '../src/worlds.js';
import {saveStory,readStory,compareStories} from '../src/stories.js';

function local(t){
 const folder=mkdtempSync(join(tmpdir(),'director test '));
 t.after(()=>rmSync(folder,{recursive:true,force:true}));
 return workspace(folder);
}
function pin(ws,episode){
 const {id,revision}=saveStory(ws,episode);
 return {id,revision};
}
const film={mode:'film',language:'tr',world:'none'};
const story={mode:'story',language:'en',world:'kepler'};

test('Local editing plans parse Turkish and English, keeping quoted text out of the controls',t=>{
 const ws=local(t);
 const cut=planBrief(ws,{...film,prompt:'Başlangıç 2.5, 12 saniye, dikey belgesel, sığdır, ağır çekim, yumuşak geçiş, sesi dengele, ProRes “Siyah beyaz”'});
 assert.deepEqual(cut.settings,{look:'documentary',format:'mov',start:2.5,duration:12,speed:.5,aspect:'9:16',
  fit:'contain',fade:true,volume:1,normalize:true,title:'Siyah beyaz'});
 assert.ok(cut.cards.some(c=>c.id==='documentary'));
 assert.ok(cut.cards.some(c=>c.id==='ethics'));
 assert.equal(cut.world,null);
 const alt=planBrief(ws,{...film,language:'en',prompt:'Warm, silent, double speed, 8 seconds, WebM, portrait "Cold for 15 seconds"',
  duration:6,aspect:'4:5'});
 assert.deepEqual(alt.settings,{look:'warm',format:'webm',start:0,duration:6,speed:2,aspect:'4:5',
  fit:'cover',fade:false,volume:0,normalize:false,title:'Cold for 15 seconds'});
 assert.deepEqual(ws.history(),[]);
});

test('Start offsets in seconds are not mistaken for requested clip duration',t=>{
 const ws=local(t);
 for(const [prompt,start,duration] of [
  ['5 saniyeden başla, 12 saniye',5,12],['5. saniyeden itibaren',5,undefined],
  ['başlangıç 2,5 saniye, 10 saniye',2.5,10],['from 3 seconds for 12 seconds',3,12],
  ['from 3.5s for 12s',3.5,12]
 ]){
  const settings=planBrief(ws,{...film,prompt}).settings;
  assert.deepEqual([settings.start,settings.duration],[start,duration],prompt);
 }
});

test('Two prompts direct Mira in one locked world without recasting Piko or moving the sky',t=>{
 const ws=local(t);
 const first=planBrief(ws,{...story,language:'tr',prompt:'Mira sağa gitsin, sessiz, 8 saniye. “İlk temas”'});
 const base=pin(ws,first.episode);
 const second=planBrief(ws,{...story,world:first.world,base,prompt:'Mira move left, push in. "Looking for Piko"'});
 const next=pin(ws,second.episode);
 assert.deepEqual(first.targets,['rover']);
 assert.deepEqual(second.targets,['rover']);
 assert.equal(first.episode.audio,false);
 assert.equal(second.episode.duration,8);
 assert.equal(second.episode.title,'Looking for Piko');
 assert.ok(second.episode.layers.some(l=>l.value==='K E P L E R    /    0 2'));
 assert.equal(second.episode.world,first.world);
 const layer=(cut,id)=>cut.episode.layers.find(l=>l.kind==='asset'&&l.value===id);
 for(const id of ['bird','sky'])assert.deepEqual(layer(second,id),layer(first,id));
 const a=layer(first,'rover').keys.at(-1),b=layer(second,'rover').keys.at(-1);
 assert.ok(a.x>layer(first,'rover').keys[0].x);
 assert.ok(b.x<layer(second,'rover').keys[0].x);
 assert.ok(b.x<a.x&&b.scale>a.scale);
 assert.deepEqual(readStory(ws,base.id,base.revision),first.episode);
 const check=compareStories(ws,{base,next});
 assert.equal(check.sameWorld,true);
 assert.deepEqual(check.shared.map(a=>a.name),['Kepler','Mira','Piko']);
 assert.deepEqual(check.removed,[]);
 assert.deepEqual(check.added,[]);
 const other=createWorld(ws,{name:'Kepler',notes:'New revision',assets:getWorld(ws,first.world).assets});
 assert.throws(()=>planBrief(ws,{...story,world:other.hash,base,prompt:'Mira move left'}),/different world/);
});

test('Winter uses three bundled shots on a contiguous timeline and keeps the source credit',t=>{
 const ws=local(t);
 const cut=planBrief(ws,{...story,world:'winter',language:'tr',prompt:'15 saniye, dikey belgesel. “Karda izler”'});
 const {width,height,duration,layers}=cut.episode;
 assert.deepEqual([width,height,duration],[720,1280,15]);
 assert.deepEqual(layers.filter(l=>l.kind==='asset').map(l=>[l.value,l.start,l.end]),
  [['plain',0,5],['forage',5,10],['snow',10,15]]);
 assert.ok(layers.some(l=>l.kind==='text'&&l.value==='Karda izler'));
 assert.ok(layers.some(l=>l.kind==='text'&&l.value.includes('Neal Herbert')));
 const world=getWorld(ws,cut.world);
 assert.equal(world.name,'Yellowstone');
 assert.ok(world.assets.every(a=>a.clip.startsWith('data:video/mp4;base64,')));
});

test('Reject empty or oversized briefs, unsupported choices, unsafe references and mode limits locally',t=>{
 const ws=local(t);
 for(const changes of [{prompt:'  '},{prompt:'x'.repeat(32001)},{world:'none'},{world:'../outside'},
  {base:{id:'../other',revision:'a'.repeat(64)}},{filename:'other.mp4'},{format:'exe'},
  {prompt:'121 seconds'},{mode:'film',duration:601},{mode:'ai',duration:121},{mode:'ai',aspect:'4:5'}]){
  assert.throws(()=>planBrief(ws,{...story,prompt:'Look up',...changes}));
 }
 assert.deepEqual(ws.history(),[]);
});

test('The production plan links dated, bilingual checks to the selected job',async t=>{
 const {guide,cinemaGuide}=await import('../src/director.js');
 const sources=new Set(guide.sources.map(s=>s.url));
 assert.equal(sources.size,guide.sources.length);
 assert.ok(/^\d{4}-\d\d-\d\d$/.test(guide.reviewed));
 for(const language of ['en','tr']){
  const {cards}=cinemaGuide({language});
  assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
  for(const c of cards){
   assert.ok(c.title&&c.rule&&c.check&&c.steps.length&&c.sources.length);
   assert.ok(c.sources.every(s=>sources.has(s)&&new URL(s).protocol==='https:'));
  }
 }
 const ws=local(t);
 const result=planBrief(ws,{...film,prompt:'Dikey belgesel, röportaj, ışık, altyazı, ses ve renk'});
 for(const id of ['documentary','ethics','social','interview','lighting','accessibility','color','sound'])assert.ok(result.cards.find(c=>c.id===id),id);
 assert.ok(result.suggestions.some(s=>s.includes('9:16')));
});
