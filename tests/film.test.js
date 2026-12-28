import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync,writeFileSync,readdirSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {filmSettings,filmLayout,editFilm,convertFilm} from '../src/film.js';

const base={start:0,end:1,speed:1,aspect:'source',fit:'cover',size:'source',look:'natural',
 fade:false,volume:1,normalize:false,title:'',format:'mp4'};
test('Film settings accept an exact cut, never raw paths, filter code or unsupported values',()=>{
 assert.deepEqual(filmSettings.parse(base),base);
 for(const change of [{start:-1},{end:.24},{end:602},{speed:0},{volume:2.1},{title:'a\nb'},{title:'a'.repeat(81)},
    {look:'crop=200:300'},{format:'../../bad'},{path:'/tmp'},{size:'4K'},{fit:'stretch'},{aspect:'1:2'}])
  assert.equal(filmSettings.safeParse({...base,...change}).success,false);
 const title="Çağrı'nın filmi [1] / 90%";
 assert.equal(filmSettings.parse({...base,title,start:120,end:120.25}).title,title);
});
test('Fit and crop use even, bounded dimensions across orientations',()=>{
 const dims=(w,h,options)=>{const {width,height}=filmLayout(w,h,{...base,...options});return [width,height]};
 assert.deepEqual(dims(1280,720,{}),[1280,720]);
 assert.deepEqual(dims(1080,1920,{}),[1080,1920]);
 assert.deepEqual(dims(640,480,{aspect:'4:5',size:'1080'}),[1080,1350]);
 assert.deepEqual(dims(640,480,{aspect:'16:9',size:'1080'}),[1920,1080]);
 assert.deepEqual(dims(640,480,{aspect:'9:16',size:'720'}),[720,1280]);
 assert.deepEqual(dims(640,480,{aspect:'1:1',size:'720'}),[720,720]);
 assert.deepEqual(dims(640,480,{aspect:'2.39:1',size:'1080'}),[2582,1080]);
 for(const aspect of ['source','2.39:1','9:16','4:5','16:9','1:1']){
  const [w,h]=dims(7680,4320,{aspect,size:'2160'});
  assert.ok(w%2===0&&h%2===0&&Math.max(w,h)<=3840&&Math.min(w,h)<=2160);
 }
 const graph=fit=>filmLayout(1920,1080,{...base,aspect:'1:1',fit}).filters.join(',');
 assert.match(graph('cover'),/crop=/);
 assert.match(graph('contain'),/pad=/);
});
test('Film job paths are confined and nonmedia input cannot become a delivery',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'movie test '));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const ws=workspace(dir),file=join(dir,'source.mp4'),invalid=join(ws.state,'bad.mp4');
 for(const path of [file,invalid])writeFileSync(path,'Not an MP4 container.');
 await assert.rejects(editFilm(ws,file,base),/local media/);
 await assert.rejects(convertFilm(ws,invalid,'mov'),/local media/);
 await assert.rejects(editFilm(ws,invalid,base),/extension|read the selected/);
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('Edit lists are exclusive, ordered and bounded. Batch ratios are unique and include the preview first',()=>{
 const {start,end,...options}=base;
 const cuts=[{start:2,end:3},{start,end}];
 const data={...options,cuts,focusX:0,focusY:1,aspects:['source','1:1','4:5']};
 assert.deepEqual(filmSettings.parse(data),data);
 for(const change of [{start},{end},{cuts:[]},{cuts:Array(13).fill(cuts[0])},{cuts:[{start,end:500},{start,end:101}]},
  {cuts:[{start,end:.2}]},{cuts:[{start,end,file:'invalid'}]},{focusX:1.1},{focusY:-1},
  {aspects:['source']},{aspects:['1:1','source']},{aspects:['source','source']},{aspects:['source','other']}]){
  assert.equal(filmSettings.safeParse({...data,...change}).success,false);
 }
});
