import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {planBrief} from '../src/director.js';
import {workspace} from '../src/projects.js';
import {reviews} from '../src/tool-review.js';
import {actionTools} from '../src/tool-plan.js';

const plan=(prompt,extra={})=>planBrief(null,{language:'tr',prompt,...extra});
const edit=(prompt,extra={})=>plan(prompt,{mode:'film',...extra}).settings;
const ready=ids=>ids.map(id=>({id,name:id,available:true}));
function story(t){
 const dir=mkdtempSync(join(tmpdir(),'Motion Foundry · intent '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const review=reviews(workspace(dir),{inspect:ready});
 return prompt=>review.brief({language:'tr',world:'kepler',prompt});
}
test('Bilingual examples, inflected durations and compound numbers stay on the delivery clock',()=>{
 const tr=edit('Videomu 8 saniyeye kes, dikey kadraj, belgesel tonu. Sesi dengele. Başlık “Günün ilk ışığı”.');
 const en=edit('Trim my video to 8 seconds, portrait, documentary look. Normalize audio. Title “First light”.',{language:'en'});
 assert.deepEqual({...en,title:tr.title},tr);
 assert.equal(tr.duration,8);
 for(const [prompt,duration] of [
  ['İki dakika süren bir film yap.',120],['Bir dakikalık oyunculu kısa film yap.',60],
  ['On beş saniyelik video.',15],['Yarım dakika.',30],['Bir dakika otuz saniye.',90],
  ['One and a half minutes.',90],['Thirty-five seconds.',35],
  ['“Bir dakika” yazsın. Sekiz saniyelik video.',8],['İki dakika değil on beş saniye.',15]
 ])assert.equal(plan(prompt,{mode:'ai'}).settings.duration,duration,prompt);
 assert.equal(edit('Beş saniyeden başla, on saniyeye kes.').start,5);
 assert.equal(edit('Beş saniyeden başla, on saniyeye kes.').duration,10);
 assert.match(plan('Bir kuş uçuyor.').settings.warnings.join(' '),/Süre belirtilmedi/);
});
test('Reject only the adjacent effect and never infer a smaller multiplier from a longer number',()=>{
 for(const request of ['siyah beyaz olmasın, kararma olmasın, ses dengeleme yapma',
  'siyah beyaz ve kararma olmasın. Ses dengeleme istemiyorum.',
  'no fade, no black and white, do not normalize the audio',
  'without monochrome or fade or audio normalization']){
  const {look,normalize,fade}=edit('Videomu 0–5 sn kes, '+request);
  assert.deepEqual({look,normalize,fade},{look:'natural',normalize:false,fade:false},request);
 }
 assert.equal(edit('Sıcak ton yerine siyah beyaz. Kararma olmasın, sesi dengele.').look,'noir');
 assert.equal(edit('Kararma olmasın, sesi dengele.').normalize,true);
 assert.equal(edit('No fade, normalize audio.').normalize,true);
 assert.equal(edit('Sesi dengeleme.').normalize,false);
 for(const speed of ['2 kat','iki kat hız','2x','2×'])assert.equal(edit(speed).speed,2);
 for(const speed of ['12x','0.25x','2 kat hız ve ağır çekim'])assert.throws(()=>edit(speed),/hız/);
 assert.equal(edit('1920 x 1080. “12x”').speed,1);
});
test('Film keeps written output lists, delivery fps and size without confusing quoted or source settings',()=>{
 for(const prompt of [
  'Videomu 0–5 sn ve 10–15 sn kes, yatay, dikey ve kare olarak dışa aktar. 4K 60 fps.',
  'Yüklediğim videoyu 4K 60 fps yap, 16:9, 9:16 ve 1:1 olarak dışa aktar.',
  'Export my video in landscape, portrait and square at 4K 60 fps.'
 ]){
  const p=plan(prompt);
  assert.equal(p.mode,'film');
  assert.deepEqual(p.settings.aspects,['16:9','9:16','1:1']);
  assert.deepEqual([p.settings.size,p.settings.fps],['2160',60]);
 }
 assert.equal(plan('Export my 16:9 video in portrait.').settings.aspect,'9:16');
 assert.equal(edit('Videomu 0–5 sn kes. 1920x1080. 29,97 fps. "120fps"').fps,29.97);
 assert.equal(edit('4K 60fps',{fps:25,resolution:'720p'}).size,'720');
 assert.equal(edit('Videomu 4K değil 1080p yap.').size,'1080');
 assert.throws(()=>edit('8K 60 fps'),/2160p/);
 assert.throws(()=>edit('120fps'),/fps/);
 assert.throws(()=>edit('1440p'),/2160p/);
 for(const format of ['mov','webm']){
  const ai=plan('Manzara, 5 saniye.',{mode:'ai',format});
  assert.equal(ai.format,'mp4');
  assert.match(ai.settings.warnings.join(' '),/MP4.*MOV.*WebM/);
 }
});
test('Independent layer instructions, shared directions, jumps and negative directions use the locked cast',async t=>{
 const direct=story(t);
 const keys=(p,id)=>p.episode.layers.find(l=>l.kind==='asset'&&l.value===id).keys;
 const direction=(p,id)=>Math.sign(keys(p,id).at(-1).x-keys(p,id)[0].x);
 for(const prompt of ['Mira sağa gitsin, Piko sola gitsin.','Move Mira right and Piko left.']){
  const p=await direct(prompt);
  assert.equal(p.toolPlan.canProceed,true);
  assert.deepEqual([direction(p,'rover'),direction(p,'bird')],[1,-1]);
  assert.equal(p.controls.direction,0);
 }
 const both=await direct('Mira ve Piko sağa geçsin.');
 assert.deepEqual([direction(both,'rover'),direction(both,'bird')],[1,1]);
 const locked=await direct('Mira sağa gitmesin. Piko zıplasın.');
 assert.equal(new Set(keys(locked,'rover').map(k=>k.x)).size,1);
 assert.ok(keys(locked,'bird').length>5);
 assert.equal(locked.motions.find(m=>m.name==='Piko').jump,true);
 assert.equal((await direct('Mira sola ve sağa gitsin.')).toolPlan.canProceed,false);
});
test('Unavailable performances identify missing action art and get no approval key',async t=>{
 const direct=story(t);
 for(const [prompt,why] of [
  ['Mira ve Piko koşup birbirine sarılsın.',/sarılma/],
  ['Mira ve Piko bir masada oturup satranç oynasın.',/satranç/],
  ['Mira smiles at Piko.',/gülümseme/]
 ]){
  const p=await direct(prompt);
  assert.equal(p.toolPlan.canProceed,false);
  assert.match(p.toolPlan.blockers.join(' '),why);
  assert.equal(p.toolPlan.reviewId,undefined);
 }
});
test('Source transcription is a reviewed local action, not an invented shot or a timed script',async()=>{
 const review=reviews({},{inspect:ready});
 for(const prompt of ['Kendi kayıtlarıma otomatik Türkçe altyazı ekle.','Transcribe my recording.']){
  const p=await review.brief({prompt,language:'tr'});
  assert.equal(p.mode,'film');
  assert.equal(p.toolPlan.captions.tool,'transcribe_export');
  assert.ok(p.toolPlan.tools.some(t=>t.id==='whisper'));
  assert.equal(p.rendered,false);
 }
 const manual=await review.brief({prompt:'Videomu kes. SRT altyazı ekle.',language:'tr'});
 assert.equal(manual.toolPlan.captions.requiresTimedText,true);
 assert.ok(!manual.toolPlan.tools.some(t=>t.id==='whisper'));
 assert.deepEqual(actionTools('transcribe_export',{}),['whisper']);
 assert.deepEqual(actionTools('draft_narration',{}),['piper']);
});
test('A local voice preview is explicit and separate from a recorded narration or a video brief',async()=>{
 const r=reviews({},{inspect:ready});
 const requested=await r.brief({language:'tr',prompt:'Videomu düzenle ve metinden seslendir.'});
 assert.equal(requested.mode,'film');
 assert.equal(requested.toolPlan.narration.tool,'draft_narration');
 assert.equal(requested.toolPlan.narration.requiresListeningApproval,true);
 assert.equal(requested.toolPlan.narration.synthetic,true);
 assert.ok(requested.toolPlan.tools.some(t=>t.id==='piper'));
 const recorded=await r.brief({language:'en',prompt:'Edit my video with recorded narration, no TTS.'});
 assert.equal(recorded.toolPlan.narration.source,'recording');
 assert.ok(!recorded.toolPlan.tools.some(t=>t.id==='piper'));
 assert.equal(plan('Create a new mountain video with automatic subtitles.').mode,'ai');
});
