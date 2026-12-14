// Compose on the video clock. Set the pulse at each cut and let the harmony,
// instrumentation and breath follow the drawing. No samples or remote assets.
export function promoMusic(p,rate){
 const mix=new Float32Array(rate*p.duration*2);
 const tau=Math.PI*2,beat=60/({minimal:68,smooth:94,kinetic:122}[p.motion]);
 const root=55*2**((p.seed%5)/12),note=n=>root*2**(n/12);
 const calm=p.motion==='minimal',fast=p.motion==='kinetic';
 let seed=p.seed;
 const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
 function event(start,length,pan,wave){
  const pos=Math.round(start*rate),count=Math.round(length*rate);
  const left=Math.sqrt(1-pan),right=Math.sqrt(1+pan);
  for(let j=0;j<count&&pos+j<mix.length/2;j++){
   const t=j/rate,y=wave(t,tau*t)*Math.min(1,(count-j)/(.06*rate));
   if(pos+j<0)continue;
   const i=(pos+j)*2;
   mix[i]+=y*left;mix[i+1]+=y*right;
  }
 }
 function key(time,semitones,pan,level){
  const f=note(semitones);
  event(time,2.7,pan,(t,a)=>{
   const x=a*f;
   const tap=(1-Math.exp(-t*160))*Math.exp(-t*2.5);
   return level*tap*(Math.sin(x+.28*Math.exp(-7*t)*Math.sin(2.01*x))
    +.45*Math.sin(x*1.002)+Math.exp(-4*t)*(.23*Math.sin(2.005*x)+.14*Math.sin(3.98*x)));
  });
 }
 const scenes=p.promo.scenes;
 for(const [i,scene] of scenes.entries()){
  const {start,end,kind}=scene,length=end-start;
  const light=kind==='daylight'||kind==='daylight3d',wind=kind==='wind'||kind==='wind3d';
  const active=kind==='flow'||kind==='bars'||fast;
  const chord=kind==='close'?[0,19,28,35]:light?[-5,14,23,33]:
   wind?[0,19,26,35]:[[0,19,28,35],[-3,16,24,31],[-5,14,23,30],[2,21,26,33]][i%4];
  const bass=note(chord[0]);
  event(start,length+.55,0,(t,a)=>.17*(1-Math.exp(-30*t))*Math.exp(-1.65*t)*
   (Math.sin(a*bass)+.37*Math.sin(2*a*bass)+.14*Math.sin(3*a*bass)));
  for(let k=1;k<4;k++){
   const f=note(chord[k]),pan=[0,-.55,.4,.15][k];
   event(start,length+.6,pan,(t,a)=>{
    const env=(1-Math.exp(-3*t))*Math.min(1,(length+.6-t)/.95);
    const tone=Math.sin(a*f)+.52*Math.sin(a*f*1.003)+.18*Math.sin(a*f*2);
    return .032*env*(.85+.15*Math.sin(a/beat*.5+k))*tone;
   });
  }
  // A filtered stereo swell peaks at a cut, with a longer tail in airflow.
  for(const pan of [-.68,.68]){
   let low=0,slow=0;
   const rise=i?.52:.08,tail=wind?1.65:.72;
   event(start-rise,rise+tail,pan,t=>{
    low+=(noise()-low)*(light?.32:.14);slow+=(low-slow)*.035;
    const env=t<rise?(t/rise)**2:Math.exp(-4*(t-rise)/tail);
    return (low-slow)*env*(wind?.11:.064);
   });
  }
  key(start+.026,chord[light?3:2],-.2,.086);
  if(kind==='close')continue;
  const step=active?beat/2:beat;
  for(let k=0;k*step<length-.15;k++){
   const at=start+k*step;
   if(k%2===0&&!calm)event(at,.36,0,(t,a)=>
    .135*(1-Math.exp(-400*t))*Math.exp(-13*t)*Math.sin(52*a+16*(1-Math.exp(-38*t))));
   if(k&&(!calm||k%3===0)&&(!active||k%2||k%4===0)){
    const degree=[1,3,1,2,3,2,1,2][(k+i)%8];
    key(at+.01,chord[degree]+(light||k%3===0?12:0),.43*Math.sin(2*k+i),active?.042:.054);
   }
   if(!calm&&at+.54*step<end-.1){
    let last=0;
    event(at+.54*step,.091,k%2?.35:-.35,t=>{
     const x=noise(),tick=x-last;last=x;
     return (active?.019:.008)*tick*(1-Math.exp(-900*t))*Math.exp(-67*t);
    });
   }
  }
 }
 // Cross-channel early reflections and a dotted eighth echo.
 for(const [seconds,gain] of [[.033,.12],[.051,.09],[beat*.75,.155]]){
  const delay=Math.round(seconds*rate)*2;
  for(let i=delay;i<mix.length;i+=2){
   mix[i]+=gain*mix[i-delay+1];mix[i+1]+=gain*mix[i-delay];
  }
 }
 return mix;
}
