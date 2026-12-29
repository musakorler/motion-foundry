// Each layer instance has its own paused decoder. Use a local object URL so a
// project cannot use this helper to fetch remote or filesystem references.
function localURL(clip){
 const prefix=typeof clip==='string'&&/^data:(video\/(?:mp4|webm));base64,/.exec(clip);
 if(!prefix)throw Error('Embed an MP4 or WebM clip.');
 const encoded=clip.slice(prefix[0].length);
 if(!encoded||encoded.length%4||encoded.length>16*1024*1024||/[^A-Za-z0-9+/=]/.test(encoded))
  throw Error('Invalid or oversized clip.');
 const raw=atob(encoded);
 const bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return URL.createObjectURL(new Blob([bytes],{type:prefix[1]}));
}

export async function videoLayer(asset){
 const frame=document.createElement('video');
 frame.preload='auto';frame.muted=true;frame.defaultMuted=true;frame.playsInline=true;
 const url=localURL(asset.clip);
 const tolerance=asset.clip.startsWith('data:video/webm;') ? .00051 : .000002;
 let pending=null,closed=false,last=null;
 const abort=()=>new DOMException('Video seek cancelled.','AbortError');
 function dispose(){
  if(closed)return;
  closed=true;
  pending?.cancel();
  frame.pause();
  frame.removeAttribute('src');
  frame.load();
  URL.revokeObjectURL(url);
 }
 function validate(){
  if(!(Number.isFinite(frame.duration)&&frame.duration>0&&frame.duration<=120))
   throw Error('The clip must have a known duration up to 120 seconds.');
  if(frame.videoWidth!==asset.videoWidth||frame.videoHeight!==asset.videoHeight||
    !frame.videoWidth||!frame.videoHeight||!Number.isFinite(asset.ratio)||
    Math.abs(frame.videoWidth/frame.videoHeight-asset.ratio)>1e-6)
   throw Error('Clip dimensions do not match the saved world.');
 }
 // Chromium can fire seeked while drawImage still sees the previous frame.
 // Also observe presentation, without depending on playback or a visible tab.
 function load(target){
  if(pending?.target===target)return pending.promise;
  pending?.cancel();
  last=null;
  const job={target};
  pending=job;
  job.promise=new Promise((resolve,reject)=>{
   const controller=new AbortController();
   const timer=setTimeout(()=>finish(Error('Timed out decoding the clip.')),12000);
   function finish(error){
    if(pending!==job)return;
    pending=null;
    clearTimeout(timer);
    controller.abort();
    if(error)reject(error);
    else{last=target;resolve()}
   }
   job.cancel=()=>finish(abort());
   function ready(){
    if(frame.error)return finish(Error('Unable to decode this clip. Check its container and codec.'));
    if(frame.seeking||frame.readyState<2)return;
    try{validate();finish()}catch(e){finish(e)}
   }
   const on=(event,fn)=>frame.addEventListener(event,fn,{signal:controller.signal});
   on('error',()=>finish(Error('Unable to decode this clip. Check its container and codec.')));
   on('abort',job.cancel);
   try{
    if(!frame.hasAttribute('src')){
     on('loadeddata',ready);
     on('canplay',ready);
     frame.src=url;
    }else{
     let seeked=false,presented=false,fallback;
     if(frame.requestVideoFrameCallback){
      const handle=frame.requestVideoFrameCallback(()=>{
       presented=true;
       if(seeked)ready();
      });
      controller.signal.addEventListener('abort',()=>frame.cancelVideoFrameCallback(handle));
     }
     on('seeked',()=>{
      seeked=true;
      if(presented)return ready();
      // Seeking within a held frame or in a hidden tab may not present again.
      fallback=setTimeout(ready,100);
     });
     controller.signal.addEventListener('abort',()=>clearTimeout(fallback));
     // Chromium rounds internal timestamps to microseconds. WebM typically
     // stores whole milliseconds (24 fps frame 1 lands at 42 ms). Resolve
     // half-tick ties forward without jumping to the end of the clip.
     frame.currentTime=target+Math.min(tolerance,(frame.duration-target)/2);
    }
   }catch(e){finish(e)}
  });
  return job.promise;
 }
 async function seek(t){
  if(closed)throw abort();
  if(!Number.isFinite(t)||t<0)throw Error('Expected a non-negative clip time in seconds.');
  validate();
  // Subtract whole loops explicitly. A floating-point remainder can be
  // almost one full duration when t is an exact multiple of the source.
  const offset=t%frame.duration;
  const target=frame.duration-offset<=tolerance||offset<=Number.EPSILON*Math.max(1,t) ? 0 : offset;
  if(target===last&&!frame.seeking&&frame.readyState>=2&&!frame.error)return;
  await load(target);
 }
 try{
  await load(0);
  return {frame,seek,dispose};
 }catch(error){dispose();throw error}
}
