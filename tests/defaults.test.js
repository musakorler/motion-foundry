import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planBrief} from '../src/director.js';
import {filmLayout,filmSettings} from '../src/film.js';
import {assemblySchema} from '../src/assembly.js';
import {reviews} from '../src/tool-review.js';

const film=(prompt,language='tr')=>planBrief({},{mode:'film',language,prompt}).settings;
const id='20260101T120000000Z-film-example';
const settings={start:.125,end:1.75,speed:1,aspect:'9:16',fit:'cover',size:'source',look:'natural',
 fade:false,volume:1,normalize:false,title:'',format:'mp4'};
const assembly={clips:[{id,duration:1.25}],aspect:'16:9',fps:24,resolution:'720p'};

test('Existing single cuts and MP4 assemblies keep their shape, center and audio defaults',()=>{
 assert.deepEqual(filmSettings.parse(settings),settings);
 assert.deepEqual(assemblySchema.parse(assembly),assembly);
 for(const [w,h] of [[1920,1080],[720,1440]]){
  assert.deepEqual(filmLayout(w,h,settings),filmLayout(w,h,{...settings,focusX:.5,focusY:.5}));
 }
 assert.deepEqual(film('Videomu 3. saniyeden başlat, 6 saniye seç. Belgesel olarak düzenle.'),{
  look:'documentary',format:'mp4',start:3,speed:1,aspect:'source',fit:'cover',fade:false,
  volume:1,normalize:false,title:'',duration:6
 });
 assert.deepEqual(film('5 saniye, 4:5. Ses kullanma, 0,5x, WebM.'),{
  look:'natural',format:'webm',start:0,speed:.5,aspect:'4:5',fit:'cover',fade:false,
  volume:0,normalize:false,title:'',duration:5
 });
});

test('Only explicitly requested output lists create multiple deliveries',()=>{
 for(const [prompt,language] of [
  ['16:9 videomu 9:16 olarak dışa aktar.','tr'],
  ['Export my 16:9 video in 9:16','en']
 ]){
  const result=film(prompt,language);
  assert.equal(result.aspect,'9:16',prompt);
  assert.ok(!result.aspects,prompt);
 }
 assert.deepEqual(film('Videomu 16:9 ve 9:16 olarak dışa aktar.').aspects,['16:9','9:16']);
 assert.deepEqual(film('Export both 16:9 and 9:16 versions of my video.','en').aspects,['16:9','9:16']);
 assert.equal(film('Export my video in 16:9 or 9:16.','en').aspects,undefined);
});

test('A requested duration range cannot silently become a tiny excerpt',()=>{
 assert.throws(()=>film('Videomu 8–10 saniyelik bir tanıtıma dönüştür.'),/süre|saniye|aralık/i);
 assert.throws(()=>film('Make an 8–10-second trailer from my video.','en'),/duration|seconds?|range/i);
 assert.throws(()=>film('Make an 8–10 second trailer from my video.','en'),/duration|seconds?|range/i);
 assert.equal(film('Edit my video with the title “8–10-second trailer”.','en').title,'8–10-second trailer');
 assert.deepEqual(film('Videomdan 8–10 sn kesitini al.').cuts,[{start:8,end:10}]);
 assert.deepEqual(film('Trim my video to 8–10 seconds.','en').cuts,[{start:8,end:10}]);
});

test('Action previews preserve existing media tools and isolate optional dependencies',async()=>{
 const inspect=ids=>ids.map(id=>({id,name:id,available:true}));
 const review=reviews({},{inspect});
 for(const [action,data,expected] of [
  ['assemble_clips',assembly,['ffmpeg','ffprobe']],
  ['edit_export',{id,settings},['ffmpeg','ffprobe']],
  ['edit_export',{id,settings:{...settings,title:'Opening'}},['chrome','puppeteer','ffmpeg','ffprobe']],
  ['render_cinema',{},['three','chrome','puppeteer','esbuild','ffmpeg','ffprobe']],
  ['render_realism',{},['three','chrome','puppeteer','esbuild','ffmpeg','ffprobe']],
  ['create_pavilion',{},['blender']]
 ]){
  const result=await review.run(action,data,undefined,()=>assert.fail('No render during preview'));
  assert.equal(result.rendered,false);
  assert.equal(result.status,'approval_required');
  assert.deepEqual(result.toolPlan.tools.map(t=>t.id),expected,action);
 }
});
