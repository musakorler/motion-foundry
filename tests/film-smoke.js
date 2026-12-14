// Real synthetic-source edit, title and codec checks. Run after base setup.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {copyFileSync,mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {editFilm,convertFilm} from '../src/film.js';
import {run,tools} from '../src/runtime.js';
import {checksum} from '../src/quality.js';

const ws=workspace(mkdtempSync(join(tmpdir(),'Motion film smoke ')));
try{
 const {ffmpeg}=tools();
 const input=join(ws.state,'source.mp4');
 await run(ffmpeg,['-v','error','-f','lavfi','-i','testsrc2=size=480x320:rate=30000/1001:duration=3',
  '-f','lavfi','-i','sine=frequency=475:sample_rate=48000:duration=3','-c:v','libx264','-c:a','aac',input]);
 const original=await checksum(input);
 const base={start:.4,end:2.8,speed:1.5,aspect:'9:16',fit:'cover',size:'source',look:'warm',fade:true,
  volume:.8,normalize:true,title:"Türkçe film · Opaklık %90 [1] '",format:'mp4'};
 const pathOf=out=>join(ws.base,out.url);
 const mp4=await editFilm(ws,input,base);
 assert.equal(mp4.qa.audioCodec,'aac');
 assert.equal(mp4.qa.codec,'h264');
 assert.equal(mp4.qa.height,568);assert.equal(mp4.qa.width,320);
 assert.equal(mp4.qa.frames,48);
 assert.ok(Math.abs(mp4.qa.fps-30000/1001)<.01);
 assert.ok(Number.isFinite(mp4.qa.levels?.integratedLUFS));
 assert.equal(await checksum(input),original);
 assert.deepEqual(readdirSync(join(ws.exports,mp4.id)).sort(),['movie.mp4','report.json']);
 const report=JSON.parse(readFileSync(join(ws.exports,mp4.id,'report.json'),'utf8'));
 assert.ok(report.passed);assert.equal(report.settings.title,base.title);
 const webm=await convertFilm(ws,pathOf(mp4),'webm');
 assert.equal(webm.qa.audioCodec,'opus');assert.equal(webm.qa.codec,'vp9');
 assert.equal(webm.qa.frames,mp4.qa.frames);
 const sourceWebm=join(ws.state,'source.webm');
 copyFileSync(pathOf(webm),sourceWebm);
 const mov=await editFilm(ws,sourceWebm,{...base,start:.35,end:.65,aspect:'1:1',title:'',look:'noir',
   fit:'contain',speed:.5,format:'mov'});
 assert.equal(mov.qa.codec,'prores');assert.equal(mov.qa.pixelFormat,'yuv422p10le');
 assert.equal(mov.qa.audioCodec,'pcm_s24le');
 assert.equal(mov.qa.width,mov.qa.height);assert.equal(mov.qa.frames,18);
 const sourceMov=join(ws.state,'source.mov');
 copyFileSync(pathOf(mov),sourceMov);
 const silent=await editFilm(ws,sourceMov,{...base,start:0,end:.55,look:'cool',volume:0,speed:2,title:''});
 assert.equal(silent.qa.audio,false);
 const rotated=join(ws.state,'rotated.mp4');
 await run(ffmpeg,['-v','error','-i',input,'-metadata:s:v:0','rotate=90','-c','copy',rotated]);
 const portrait=await editFilm(ws,rotated,{...base,start:0,end:.95,aspect:'source',look:'documentary',speed:1,title:''});
 assert.deepEqual([portrait.qa.width,portrait.qa.height],[320,480]);
 await assert.rejects(editFilm(ws,input,{...base,end:30}),/outside/);
 assert.equal(readdirSync(ws.exports).length,5);
 console.log('Film passed · MP4, WebM, MOV, title, source integrity, 29.97 fps, trim, speed, rotation and audio checks.');
}finally{rmSync(ws.base,{recursive:true,force:true})}
