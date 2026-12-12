// Two different cuts of one original series. Each references the same world.
const key=(time,x,y,scale=1,rotation=0,opacity=1)=>({time,x,y,scale,rotation,opacity});
const layer=(kind,value,width,height,keys,color='#fff2da')=>({
 kind,value,color,width,height,start:0,end:6,ease:'smooth',keys
});
export function sample(world,part=1){
 const second=part===2;
 const asset=(id,height,keys)=>layer('asset',id,height*9/16,height,keys);
 const sky=layer('asset','sky',1,1,second?
  [key(0,.42,.55,1.24),key(6,.49,.52,1.10)]:
  [key(0,.5,.5),key(6,.475,.493,1.055)]);
 const rover=asset('rover',second?.73:.56,second?[
  key(0,.30,.61,1,-6),key(1.9,.38,.57,1,4),key(3.35,.35,.58,1.04,9),key(6,.29,.56,1,-5)]:[
  key(0,.19,.64,.9,-8),key(2.2,.33,.53,1,4),key(3.9,.305,.6,.99,-3),key(6,.34,.565,1.05,5)]);
 const bird=asset('bird',second?.37:.28,second?[
  key(0,.71,.31,.76,-10),key(1.4,.64,.55,1.08,-17),key(3.35,.558,.49,.98,15),key(4.4,.61,.43,1,5),key(6,.525,.35,.8,24)]:[
  key(0,.62,.43,.66,-18),key(1.45,.545,.34,.9,15),key(2.6,.501,.44,1,-9),key(4.4,.48,.385,1.1,13),key(6,.523,.45,1,1)]);
 const title=second?'Yakın temas':'İlk sinyal';
 const typeKeys=y=>[key(0,.204,y+.032,1,0,0),key(.67,.204,y),key(3,.204,y),key(3.7,.204,y-.012,1,0,0)];
 const label=layer('text',second?'K E P L E R    /    0 2':'K E P L E R    /    0 1',.22,.035,typeKeys(.10),'#ffbf6f');
 const heading=layer('text',title,.33,.108,typeKeys(.181));
 return {id:'kepler-0'+part,title,world:world.hash,width:1280,height:720,duration:6,fps:24,audio:true,background:'#0b162a',
   layers:[sky,rover,bird,label,heading]};
}
