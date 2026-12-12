// All positions and sizes are fractions of the full frame, around the centre
// of the layer. Seeking is a pure function of absolute episode time.
export function pose(layer,time){
 const keys=layer.keys;
 let i=0;
 while(i+1<keys.length && time>=keys[i+1].time)i++;
 const a=keys[i],b=keys[i+1];
 if(!b||time<=a.time||layer.ease==='hold')return {...a};
 const u=(time-a.time)/(b.time-a.time);
 const k=layer.ease==='linear'?u:u*u*(3-2*u);
 const lerp=field=>a[field]+k*(b[field]-a[field]);
 return {time,x:lerp('x'),y:lerp('y'),rotation:lerp('rotation'),scale:lerp('scale'),opacity:lerp('opacity')};
}
