// MediaRecorder may accept a live audio track yet return a video-only MP4.
// Inspect track handlers in the local recording, never codec strings or mdat.
// A non-standard or incomplete layout is inconclusive, not proof of silence.
function inspect(buffer,frames){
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
  if(handler==='soun'&&!frames)return true;
  if(handler!=='vide')continue;
  if(!frames){video=true;continue}
  if(video)return null;
  video={track,media:media[0]};
 }
 if(!frames)return video?false:null;
 if(!video)return null;
 // Ordinary MP4 stores sample counts in stsz. Browser fragmented MP4
 // typically has an empty stsz and one or more per-track trun boxes.
 function single(parent,name){
  if(!parent)return null;
  const matches=children(parent,name);
  return matches?.length===1?matches[0]:null;
 }
 function value(box,offset){
  return box&&box.end-box.start>=offset+4?view.getUint32(box.start+offset):null;
 }
 const sizes=single(single(single(video.media,'minf'),'stbl'),'stsz');
 let total=value(sizes,8);
 if(total===null)return null;
 const fragments=children({start:0,end:buffer.byteLength},'moof');
 if(!fragments)return null;
 if(fragments.length){
  const header=single(video.track,'tkhd');
  if(!header||header.end===header.start)return null;
  const version=view.getUint8(header.start);
  if(version>1)return null;
  const id=value(header,version?20:12);
  if(!id)return null;
  for(const fragment of fragments){
   const tracks=children(fragment,'traf');
   if(!tracks?.length)return null;
   for(const track of tracks){
    const owner=value(single(track,'tfhd'),4);
    if(!owner)return null;
    if(owner!==id)continue;
    const runs=children(track,'trun');
    if(!runs?.length)return null;
    for(const run of runs){
     const count=value(run,4);
     if(count===null)return null;
     total+=count;
    }
   }
  }
 }
 return total>0&&total<=10000?total:null;
}
export const hasAudioTrack=buffer=>inspect(buffer,false);
// Sample count from recorder metadata, never a claim of decoded picture quality.
export const videoSamples=buffer=>inspect(buffer,true);
