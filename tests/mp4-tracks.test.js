import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hasAudioTrack} from '../portable/mp4-tracks.js';

const bytes=buf=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
function box(name,...parts){
 const data=Buffer.concat([Buffer.alloc(4),Buffer.from(name),...parts]);
 data.writeUInt32BE(data.length);
 return data;
}
const track=type=>box('trak',box('mdia',box('hdlr',Buffer.alloc(8),Buffer.from(type),Buffer.alloc(12))));
const video=track('vide'),audio=track('soun');

test('MP4 music detection follows track metadata, ignoring embedded payloads',()=>{
 const payload=box('mdat',audio);
 assert.equal(hasAudioTrack(bytes(Buffer.concat([payload,box('moov',video)]))),false);
 assert.equal(hasAudioTrack(bytes(box('moov',video,audio))),true);
 const extended=Buffer.concat([Buffer.from([0,0,0,1]),Buffer.from('moov'),Buffer.alloc(8),video,audio]);
 extended.writeUInt32BE(extended.length,12);
 assert.equal(hasAudioTrack(bytes(extended)),true);
});

test('unknown, truncated and inconsistent layouts do not establish missing audio',()=>{
 for(const malformed of [Buffer.alloc(0),box('mdat',video),box('moov',track('meta')),
  box('moov',video,box('trak')),box('moov',video,audio).subarray(0,-1),
  box('moov',video,box('trak',box('mdia',box('hdlr')))),Buffer.from([0,0,0,1,109,111,111,118])]){
  assert.equal(hasAudioTrack(bytes(malformed)),null);
 }
});

test('MP4 frame reporting separates audio runs, fragments and regular sample counts',async()=>{
 const {videoSamples}=await import('../portable/mp4-tracks.js');
 const u32=n=>{const data=Buffer.alloc(4);data.writeUInt32BE(n);return data};
 const movie=count=>box('moov',audio,box('trak',box('tkhd',Buffer.alloc(12),u32(3)),
  box('mdia',box('hdlr',Buffer.alloc(8),Buffer.from('vide')),
   box('minf',box('stbl',box('stsz',Buffer.alloc(8),u32(count)))))));
 const run=(id,count)=>box('traf',box('tfhd',u32(0),u32(id)),box('trun',u32(0),u32(count)));
 const clip=Buffer.concat([movie(0),box('moof',run(3,48),run(1,87)),box('moof',run(3,24))]);
 assert.equal(videoSamples(bytes(movie(144))),144);
 assert.equal(videoSamples(bytes(clip)),72);
 assert.equal(videoSamples(bytes(clip.subarray(0,-1))),null);
 assert.equal(videoSamples(bytes(movie(0))),null);
 assert.equal(videoSamples(bytes(box('moov',video))),null);
});
