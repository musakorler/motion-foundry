// MediaRecorder may accept a live audio track yet return a video-only MP4.
// Inspect track handlers in the local recording, never codec strings or mdat.
// A non-standard or incomplete layout is inconclusive, not proof of silence.
export function hasAudioTrack(buffer){
 const view=new DataView(buffer);
 const type=pos=>String.fromCharCode(...new Uint8Array(buffer,pos,4));
 let budget=8192;
 function children({start,end},name){
  const found=[];
  for(let pos=start;pos<end;){
   if(--budget<0||end-pos<8)return null;
   let size=view.getUint32(pos),header=8;
   if(size===0)size=end-pos;
   else if(size===1){
    if(end-pos<16||view.getUint32(pos+8)!==0)return null;
    size=view.getUint32(pos+12);
    header=16;
   }
   if(size<header||pos+size>end)return null;
   if(type(pos+4)===name)found.push({start:pos+header,end:pos+size});
   pos+=size;
  }
  return found;
 }
 const movies=children({start:0,end:buffer.byteLength},'moov');
 if(movies?.length!==1)return null;
 const tracks=children(movies[0],'trak');
 if(!tracks?.length)return null;
 let video=false;
 for(const track of tracks){
  const media=children(track,'mdia');
  if(media?.length!==1)return null;
  const handlers=children(media[0],'hdlr');
  if(handlers?.length!==1)return null;
  const {start,end}=handlers[0];
  if(end-start<12)return null;
  const handler=type(start+8);
  if(handler==='soun')return true;
  if(handler==='vide')video=true;
 }
 return video?false:null;
}
