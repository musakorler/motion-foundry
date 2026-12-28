import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {checksum} from '../src/quality.js';
import {tools,run} from '../src/runtime.js';
import {source} from '../src/assembly.js';
import {finishMovie,finishSchema,plainSubtitles} from '../src/finish.js';
import {saveFinishAudio} from '../src/finish-audio.js';
import {presetSamples} from '../src/finish-presets.js';

const id='20261212T000000000Z-test-finish';
const cues=[{startMs:112,endMs:623,text:'İzmir & ışık.'},{startMs:720,endMs:1500,text:'Çığlık\nÖykü, Şule ve Ümit'}];
const click={kind:'effect',sound:'click',startMs:150,gain:1};
const {ffmpeg,ffprobe}=tools();
const ff=async(args,options={})=>(await run(ffmpeg,['-nostdin','-v','error',...args],{windowsHide:true,...options})).stdout;
const hash=(file,map)=>ff(['-i',file,'-map',map,'-c','copy','-f','hash','-hash','sha256','pipe:1']);
async function lab(t,sound=false){
 const base=mkdtempSync(join(tmpdir(),'Final İzmir '));
 t.after(()=>rmSync(base,{recursive:true,force:true,maxRetries:3}));
 const ws=workspace(base),dir=join(ws.exports,id),movie=join(dir,'movie.mp4');
 mkdirSync(dir);
 await ff(['-f','lavfi','-i','testsrc2=size=160x90:rate=24',
  ...(sound?['-f','lavfi','-i','sine=frequency=120:sample_rate=48000','-c:a','aac']:[]),
  '-t','2','-c:v','libx264','-threads','1','-pix_fmt','yuv420p',movie]);
 writeFileSync(join(dir,'report.json'),JSON.stringify({id,passed:true,synthetic:true,qa:{hash:await checksum(movie)}}));
 return ws;
}
async function upload(ws,rate){
 const file=join(ws.state,'tone '+rate+'.wav');
 await ff(['-f','lavfi','-i','sine=frequency=440:duration=0.2:sample_rate='+rate,file]);
 return saveFinishAudio(ws,readFileSync(file));
}
test('Final mix bounds and ordered plain-text captions',()=>{
 const parse=changes=>finishSchema.parse({id,tracks:[click],...changes});
 assert.equal(parse({}).bedGain,1);
 for(const patch of [{tracks:[]},{id:'../film'},{file:'a.wav'},{bedGain:2},{tracks:Array(13).fill(click)},
  {cues:Array(241).fill(cues[0])},{cues:cues.toReversed()},{cues:[cues[0],cues[0]]},
  ...['<i>Tag</i>','{\\b1}Hi','a\nb\nc','a\u0000b','a'.repeat(241)].map(text=>({cues:[{...cues[0],text}]})),
  ...[{kind:'voice'},{sound:'upload'},{gain:2.1},{startMs:-1},{startMs:1.1},{audioHash:'a'.repeat(64)},
   {sound:'upload',audioHash:'A'.repeat(64)},{path:'tone.wav'}].map(x=>({tracks:[{...click,...x}]}))])
  assert.throws(()=>parse(patch));
 for(const [sound,ms] of Object.entries({whoosh:480,click:80,impact:320})){
  const samples=presetSamples(sound);
  assert.ok(samples instanceof Int16Array&&samples.some(x=>Math.abs(x)>2000));
  assert.equal(samples.length,ms*48);
  assert.deepEqual(presetSamples(sound),samples);
 }
});
test('FFmpeg 4.1 default font wrappers retain cue timing, Unicode and both lines',()=>{
 const cue='1\n00:00:00,112 --> 00:00:00,623\n';
 const body='Çığlık\nÖykü, Şule ve Ümit';
 const old=cue+'<font face="Serif" size="18">'+body+'</font>';
 assert.equal(plainSubtitles(old.replaceAll('\n','\r\n')+'\r\n\r\n'),cue+body);
 assert.equal(plainSubtitles(cue+body),cue+body);
 for(const changed of [old.replace('112','100'),old.replace('Ümit','Ali'),old.replace('Serif','Other')])
  assert.notEqual(plainSubtitles(changed),cue+body);
});
test('Selectable Turkish subtitles preserve picture and soundtrack packets, including silent sources',async t=>{
 for(const sound of [true,false]){
  const ws=await lab(t,sound),before=source(ws,{id});
  const output=await finishMovie(ws,{id,cues});
  assert.equal(output.qa.frames,48);
  assert.equal(output.qa.hash,await checksum(output.file));
  assert.equal(source(ws,output).synthetic,true);
  assert.equal(output.url,'/exports/'+output.id+'/movie.mp4');
  assert.equal(await hash(before.file,'0:v'),await hash(output.file,'0:v'));
  if(sound)assert.equal(await hash(before.file,'0:a'),await hash(output.file,'0:a'));
  else assert.equal(output.qa.audio,null);
  const {stdout}=await run(ffprobe,['-v','error','-select_streams','s','-show_entries','stream=codec_name','-of','json',output.file]);
  assert.deepEqual(JSON.parse(stdout).streams,[{codec_name:'mov_text'}]);
  assert.match(readFileSync(output.srt,'utf8'),/00:00:00,112 --> 00:00:00,623\nİzmir & ışık./);
  assert.match(readFileSync(output.vtt,'utf8'),/^WEBVTT\n\n00:00:00.112 --> 00:00:00.623\nİzmir &amp; ışık./);
 }
});
test('An audio-only revision keeps embedded captions and rebuilds both sidecars from the MP4',async t=>{
 const ws=await lab(t);
 const a=await finishMovie(ws,{id,cues});
 writeFileSync(a.srt,'changed');
 rmSync(a.vtt);
 const b=await finishMovie(ws,{id:a.id,tracks:[click]});
 assert.equal(JSON.parse(readFileSync(join(ws.exports,b.id,'report.json'),'utf8')).engine,'finish');
 assert.equal(await hash(a.file,'0:s'),await hash(b.file,'0:s'));
 assert.match(readFileSync(b.srt,'utf8'),/İzmir & ışık/);
 assert.match(readFileSync(b.vtt,'utf8'),/İzmir &amp; ışık/);
 const muted=await finishMovie(ws,{id:b.id,bedGain:0});
 assert.equal(muted.qa.captions,cues.length);
});
test('Multiple uploaded recordings and effects fit a silent movie and a scored movie',async t=>{
 for(const sound of [false,true]){
  const ws=await lab(t,sound);
  const tracks=[click,{...click,sound:'whoosh',startMs:300},{...click,sound:'impact',startMs:1730},
   {kind:'voice',sound:'upload',startMs:850,gain:1,...await upload(ws,44100)},
   {...click,sound:'upload',startMs:1200,...await upload(ws,48000)}];
  const output=await finishMovie(ws,{id,tracks,bedGain:.25,cues});
  assert.equal(output.qa.frames,48);
  assert.equal(output.qa.audio,'aac');
  assert.equal(await hash(source(ws,{id}).file,'0:v'),await hash(output.file,'0:v'));
  const bytes=await ff(['-i',output.file,'-map','0:a','-ac','1','-f','s16le','pipe:1'],{encoding:'buffer'});
  const peak=(a,b)=>{
   let level=0;
   for(let i=a*48;i<b*48;i++)level=Math.max(level,Math.abs(bytes.readInt16LE(i*2)));
   return level;
  };
  assert.ok(peak(20,100)<1500);
  if(sound)assert.ok(peak(20,100)>100);
  for(const track of tracks)assert.ok(peak(track.startMs,track.startMs+200)>1800,track.sound);
 }
});
test('Changed, linked and overlong sources leave no unfinished exports',async t=>{
 const ws=await lab(t);
 const take={...click,sound:'upload',...await upload(ws,44100)};
 const path=join(ws.state,'finish-audio',take.audioHash+'.wav');
 await assert.rejects(finishMovie(ws,{id,tracks:[{...take,startMs:1851}]}),/fit/);
 await assert.rejects(finishMovie(ws,{id,cues:[{...cues[0],endMs:2010}]}),/fit/);
 await assert.rejects(finishMovie(ws,{id,cues:[{...cues[0],text:'Net zero carbon.'}]}),{code:'NEEDS_EVIDENCE'});
 if(process.platform!=='win32'){
  renameSync(path,path+'.real');
  symlinkSync(path+'.real',path);
  await assert.rejects(finishMovie(ws,{id,tracks:[take]}),/Invalid recording/);
  rmSync(path);
 }
 writeFileSync(path,'edited');
 await assert.rejects(finishMovie(ws,{id,tracks:[take]}),/changed/);
 writeFileSync(source(ws,{id}).file,'corrupt');
 await assert.rejects(finishMovie(ws,{id,cues}),/changed/);
 assert.deepEqual(readdirSync(ws.exports),[id]);
});
