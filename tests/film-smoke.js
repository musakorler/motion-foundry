// Real synthetic-source edit, title and codec checks. Run after base setup.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {writeFileSync,copyFileSync,mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {editFilm,convertFilm} from '../src/film.js';
import {run,tools} from '../src/runtime.js';
import {captionText,readSubtitles} from '../src/captions.js';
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
 // FFmpeg 6+ writes the display matrix through an input option.
 const {stdout:version}=await run(ffmpeg,['-version']);
 const modern=Number(version.match(/ffmpeg version n?(\d+)\./)?.[1])>=6;
 await run(ffmpeg,['-v','error',...(modern?['-display_rotation:v:0','90']:[]),'-i',input,
  ...(modern?[]:['-metadata:s:v:0','rotate=90']),'-c','copy',rotated]);
 const portrait=await editFilm(ws,rotated,{...base,start:0,end:.95,aspect:'source',look:'documentary',speed:1,title:''});
 assert.deepEqual([portrait.qa.width,portrait.qa.height],[320,480]);
 await assert.rejects(editFilm(ws,input,{...base,end:30}),/outside/);
 assert.equal(readdirSync(ws.exports).length,5);
 // Cut and speed changes rebuild subtitle timing. Conversion rechecks the
 // export hash before inheriting the synthesis flag and world identity.
 const srt=join(ws.state,'source.srt'),subbed=join(ws.state,'subbed.mp4');
 writeFileSync(srt,captionText([{startMs:50,endMs:1300,text:'İlk\nsatır'},{startMs:1500,endMs:2200,text:'Son'}],'srt'));
 await run(ffmpeg,['-v','error','-i',input,'-i',srt,'-map','0:v','-map','0:a','-map','1:s','-c','copy','-c:s','mov_text','-metadata:s:s:0','language=tur',subbed]);
 const {start,end,...options}=base;
 const origin={id:mp4.id,hash:await checksum(subbed),world:'c'.repeat(64),synthetic:true};
 const recut=await editFilm(ws,subbed,{...options,cuts:[{start:1.4,end:2.4},{start:.3,end:1.3}],
  speed:2,fps:60,normalize:false,fade:false,aspect:'source',look:'natural'},undefined,origin);
 assert.equal(recut.qa.frames,60);assert.equal(recut.qa.fps,60);
 assert.equal(recut.qa.captions,2);assert.ok(recut.qa.warnings.some(w=>w.includes('Frame rate')));
 const expected=[{startMs:50,endMs:400,text:'Son'},{startMs:500,endMs:1000,text:'İlk\nsatır'}];
 assert.deepEqual(await readSubtitles(ffmpeg,pathOf(recut)),expected);
 const {stdout}=await run(tools().ffprobe,['-v','error','-select_streams','s:0','-show_entries','stream_tags=language','-of','json',pathOf(recut)]);
 assert.equal(JSON.parse(stdout).streams[0].tags.language,'tur');
 await assert.rejects(editFilm(ws,input,{...base,start:0,end:.25,fps:1}),/at least one frame/);
 assert.equal(report.sourceHash,original);assert.equal(report.synthetic,null);
 for(const format of ['mov','webm']){
  const converted=await convertFilm(ws,pathOf(recut),format);
  const folder=join(ws.exports,converted.id);
  assert.equal(converted.qa.captions,2);
  const meta=JSON.parse(readFileSync(join(folder,'report.json'),'utf8'));
  assert.equal(meta.source,recut.id);assert.equal(meta.sourceHash,recut.qa.hash);
  assert.equal(meta.synthetic,true);assert.equal(meta.world,origin.world);
  for(const ext of ['srt','vtt'])assert.equal(readFileSync(join(folder,'captions.'+ext),'utf8'),captionText(expected,ext));
 }
 const reportFile=join(ws.exports,recut.id,'report.json');
 const changed=JSON.parse(readFileSync(reportFile,'utf8'));
 changed.qa.hash='0'.repeat(64);
 writeFileSync(reportFile,JSON.stringify(changed));
 await assert.rejects(convertFilm(ws,pathOf(recut),'mov'),/no longer matches/);
 console.log('Film passed · MP4, WebM, MOV, title, provenance, 29.97 and 60 fps, cuts, speed, rotation, audio and captions.');
}finally{rmSync(ws.base,{recursive:true,force:true})}
