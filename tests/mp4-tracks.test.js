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
