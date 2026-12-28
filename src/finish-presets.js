// Repeatable, non-tonal foley from filtered noise and transient envelopes.
export function presetSamples(sound){
 const rate=48000,duration={whoosh:.48,click:.08,impact:.32}[sound];
 if(!Number.isFinite(duration))throw Error("Unknown sound effect.");
 const pcm=new Int16Array(rate*duration);
 let seed=14783,low=0,mid=0,air=0;
 for(let i=0;i<pcm.length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  const noise=seed/2147483648-1,t=i/rate,u=t/duration;
  const swell=Math.sin(Math.PI*u)**2;
  low+=.017*(noise-low);
  mid+=.13*(noise-mid);
  air+=(.08+.48*swell)*(noise-air);
  const value=sound==='whoosh'?1.05*swell*(air-low):
   sound==='click'?(noise-mid)*(.7*Math.exp(-t*380)+.34*Math.exp(-Math.abs(t-.016)*620)):
   (5*low*Math.exp(-t*18)+1.5*mid*Math.exp(-t*95)+.5*noise*Math.exp(-t*390))*(1-u);
  pcm[i]=Math.round(29490*Math.tanh(value));
 }
 return pcm;
}
