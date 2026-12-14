// Keep the standalone file and Studio's two language samples on one timeline.
export const pavilionTitle=tr=>tr?'Işık ve Form':'Light and Form';
export const pavilionLabel=tr=>tr?'M İ M A R İ   /   0 1':'A R C H I T E C T U R E   /   0 1';
export function pavilionEpisode(world,{
 title=pavilionTitle(true),kicker=pavilionLabel(true),audio=true,move='natural',
 width=1280,height=720,duration=6,id='pavilion-01'
}={}){
 const tall=height>=width,d=duration;
 const key=(time,x,y,scale=1,opacity=1)=>({time,x,y,rotation:0,scale,opacity});
 const layer=(kind,value,w,h,color,keys)=>({kind,value,color,width:w,height:h,start:0,end:d,ease:'smooth',keys});
 const widthFactor=tall?height/width*16/9:1;
 const anchor=tall?.5-widthFactor*.153:.5;
 const at=(time,scale,shift=0)=>key(time,.5+(anchor-.5)*scale+shift,.5,scale);
 const camera={
  natural:[at(0,1),at(d,1.056,-.021)],
  in:[at(0,1),at(d,1.18)],out:[at(0,1.18),at(d,1)],
  left:[at(0,1.2,.09),at(d,1.2,-.09)],right:[at(0,1.2,-.09),at(d,1.2,.09)]
 };
 const layers=[layer('asset','pavilion',widthFactor,1,'#ffffff',camera[move])];
 const x=tall?.5:.215,y=tall?.113:.271;
 const reveal=(y,delay=0,alpha=1)=>[
  key(0,x,y+.026,1,0),key(d*(.10+delay),x,y,1,alpha),
  key(d*(.69+delay),x,y,1,alpha),key(d*(.85+delay),x,y-.016,1,0)
 ];
 if(tall&&(title||kicker))layers.push(layer('rect','',1,.29,'#fcf2e1',reveal(.117,0,.97)));
 if(kicker)layers.push(layer('text',kicker,tall?.74:.25,tall?.028:.036,'#924328',reveal(y)));
 if(title)layers.push(layer('text',title,tall?.87:.345,tall?.084:.129,'#202321',reveal(y+(kicker?(tall?.076:.103):.03),.035)));
 return {id,title:title||kicker||'Motion Foundry',world:world.hash,width,height,duration:d,fps:24,audio,background:'#f8f1df',layers};
}
