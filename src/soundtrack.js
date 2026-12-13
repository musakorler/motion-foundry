import {writeFileSync} from 'node:fs';

// Stereo synthesis on one sample clock. Durations and cues stay independent
// of GPU throughput. Use Hz ramps for fly-bys and pan for screen direction.
export function soundtrack(film,file){
 const rate=48000,n=Math.round(film.shots.at(-1).end*rate),mix=new Float32Array(n*2);
 let seed=film.environment.seed;
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648)-1;
 for(const cue of film.sounds){
  const start=Math.round(cue.at*rate),len=Math.min(n-start,Math.round(cue.length*rate));
  const pan=(1+(cue.pan??0))*Math.PI/4,L=Math.cos(pan),R=Math.sin(pan);
  let rumble=0,air=0;
  const soft=['wind','engine','strings'].includes(cue.type);
  for(let i=0;i<len;i++){
   const t=i/rate,u=i/len;
   const ph=2*Math.PI*t*(cue.hz+.5*((cue.toHz??cue.hz)-cue.hz)*u);
   const fade=Math.min(1,t*(soft?4:400),(len-i)/rate*(soft?3:80),u*20,(1-u)*20);
   const tap=noise();
   rumble+=.018*(tap-rumble);air+=.26*(tap-air);
   let v;
   switch(cue.type){
    case 'wind':v=rumble*3+air*.16;break;
    case 'impact':v=Math.sin(ph)*Math.exp(-6*u)+3*rumble*Math.exp(-3*u)+air*Math.exp(-25*u);break;
    case 'engine':v=.4*Math.sin(ph)+.24*Math.sin(2.004*ph)+.14*Math.sin(4.97*ph)+rumble;break;
    case 'pulse':v=Math.sin(ph)*Math.exp(-9*u);break;
    case 'bell':v=(Math.sin(ph)+.3*Math.sin(ph*2.007)+.12*Math.sin(ph*3.012))*Math.exp(-4*u);break;
    case 'strings':v=.3*Math.sin(ph)+.25*Math.sin(ph*1.004)+.23*Math.sin(ph*1.501)+.16*Math.sin(ph*2.005)+.06*Math.sin(ph*2.996);break;
   }
   const gain=cue.gain*fade*v;
   mix[2*(start+i)]+=L*gain;mix[2*(start+i)+1]+=R*gain;
  }
 }
 const pcm=Buffer.alloc(44+n*4);
 pcm.write('RIFF');pcm.write('WAVEfmt ',8);pcm.write('data',36);
 for(const [offset,value] of [[4,pcm.length-8],[16,16],[20,131073],[24,rate],[28,rate*4],[32,1048580],[40,n*4]])pcm.writeUInt32LE(value,offset);
 for(let i=0;i<mix.length;i++)pcm.writeInt16LE(Math.round(30000*Math.tanh(mix[i])),44+2*i);
 writeFileSync(file,pcm);
}
