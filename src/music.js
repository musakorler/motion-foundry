import {promoMusic} from './promo-music.js';
import {writeFileSync} from 'node:fs';
// Synthesized on a sample clock so that exports never fetch stock audio.
export function score(p,dest){
 const rate=48000,n=p.duration*rate,pcm=Buffer.alloc(44+4*n);
 const put=(at,v)=>pcm.writeUInt32LE(v,at);
 pcm.write('RIFF',0);put(4,pcm.length-8);pcm.write('WAVEfmt ',8);put(16,16);put(20,131073);
 put(24,rate);put(28,rate*4);put(32,1048580);pcm.write('data',36);put(40,n*4);
 const mix=p.promo?promoMusic(p,rate):profileMusic(p,rate,n);
 for(let i=0;i<n;i++){
  const gain=29500*Math.max(0,Math.min(1,i/(rate*.05),(n-1-i)/(rate*.47)));
  for(let c=0;c<2;c++)pcm.writeInt16LE(Math.round(gain*Math.tanh(mix[i*2+c])),44+i*4+2*c);
 }
 writeFileSync(dest,pcm);
}

function profileMusic(p,rate,n){
 const beat=60/({smooth:84,kinetic:120,minimal:68}[p.motion]);
 const root=110*2**((p.seed%8)/12);
 const notes=[[0,7,12,16,19,14,12,7],[0,12,19,15,7,10,12,14],[0,7,14,16,12,19,21,16]][p.seed%3];
 const mix=new Float32Array(n*2);
 for(let k=0;k*beat<p.duration;k++){
  const start=Math.round(k*beat*rate);
  const f=root*2**(notes[k%8]/12)*2,pan=.28*Math.sin(k*1.86);
  const bass=root*2**([0,-5,-3,-7][Math.floor(k/4)%4]/12);
  for(let j=0;j<rate*4&&start+j<n;j++){
   const t=j/rate,ph=2*Math.PI*t, attack=1-Math.exp(-t*44);
   const tone=attack*Math.exp(-t*2.4)*(.11*Math.sin(ph*f)+.018*Math.sin(ph*f*2.002));
   const pad=k%2===0?.135*attack*Math.exp(-t*1.6)*(Math.sin(ph*bass)+.25*Math.sin(ph*bass*1.499)):0;
   const idx=(start+j)*2;
   mix[idx]+=pad+tone*(1+pan);mix[idx+1]+=pad+tone*(1-pan);
  }
 }
 return mix;
}
