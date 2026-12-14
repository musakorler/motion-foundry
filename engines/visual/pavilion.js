// Original coastal pavilion. A single clock drives the sun, shadows, birds and
// ripples. All geometry is drawn locally and supports random access on seek.
const {sin,cos,PI}=Math;
const surfaces=new WeakMap();

function surface(ctx){
 let sheet=surfaces.get(ctx);
 if(sheet)return sheet;
 const canvas=document.createElement('canvas');
 canvas.width=1600;canvas.height=900;
 const brush=canvas.getContext('2d');
 // Reproducible paper tooth, fixed to the artwork rather than to the clock.
 const paper=document.createElement('canvas');
 paper.width=paper.height=256;
 const grain=paper.getContext('2d'),data=grain.createImageData(256,256);
 let seed=3122;
 for(let i=0;i<data.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  data.data.fill(seed&1024?255:0,i,i+3);data.data[i+3]=seed>>>28;
 }
 grain.putImageData(data,0,0);
 const reflection=document.createElement('canvas');
 reflection.width=1600;reflection.height=340;
 sheet={canvas,brush,reflection,noise:brush.createPattern(paper,'repeat')};
 surfaces.set(ctx,sheet);
 return sheet;
}

export function drawPavilion(ctx,t){
 const {brush:g,canvas,reflection,noise}=surface(ctx);
 const sun=(1-cos(t*PI/7))/2;
 const grad=(x,y,u,v,...colors)=>{
  const fill=g.createLinearGradient(x,y,u,v);
  colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
  return fill;
 };
 function fill(path,color){
  g.fillStyle=color;g.fill(typeof path==='string'?new Path2D(path):path,'evenodd');
 }
 function rect(x,y,w,h,color){
  g.fillStyle=color;g.fillRect(x,y,w,h);
 }
 function line(x,y,u,v,color,width=1){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=color;g.stroke();
 }
 function crop(path,draw){
  g.save();g.clip(new Path2D(path),'evenodd');draw();g.restore();
 }
 // Hills and open sea. Two drifting swifts sit just above the vanishing line.
 rect(0,0,1600,900,grad(0,0,450,570,'#efeadf','#f8f1df','#fce8ca'));
 const disc=new Path2D();
 disc.arc(719,362-96*sun,65,0,Math.PI*2);
 fill(disc,grad(717,284-96*sun,717,437-96*sun,'#d85b2c','#f49e52'));
 fill('M0 514Q62 486 125 497L178 489Q279 489 366 516L436 507L487 519L627 492L733 505L806 481L911 516L1046 506Q1125 470 1216 499L1284 488L1380 509L1470 479L1600 483V560H0Z','#decab3');
 fill('M0 493Q90 510 119 523L218 510Q304 525 420 535L672 503L761 523L884 501L1013 543L1194 522L1261 534L1334 530L1436 504L1518 503L1600 516V565H0Z','#b6b6a5');
 fill('M0 536L128 527Q190 531 233 544L321 536L371 547L635 516L709 535L911 549L1036 527L1289 550L1343 546L1502 522L1600 540V560H0Z','#839693');
 for(let i=0;i<3;i++){
  g.save();g.translate(495+40*t+40*i,159-12*t+24*Math.sin(i*2+t*.5));
  const d=2+5*sin(t*3.5+i);g.scale(1-.16*i,1-.16*i);
  fill('M-14 '+(-d)+' Q-6 '+(-d+1)+' 0 0 Q6 '+(-d-2)+' 12 '+(-d-2)+' Q5 '+(-d+1)+' 0 3Z','#484949');
  g.restore();
 }
 rect(0,554,1600,350,grad(0,550,0,760,'#e7d9bb','#86a6a5','#406d74'));
 for(let i=0;i<62;i++){
  const x=(i*377)%1600+sin(t+i)*13,y=559+i%31*2.2;
  rect(x,y,(i*79)%134,1.1,'#fff3d079');
 }
 // Stepped limestone plinth and planed edge of the reflecting pool.
 fill('M181 651L944 592L1600 629V738H55Z',grad(297,688,902,759,'#d6b69b','#fee2bc','#c39d81'));
 for(let i=0;i<6;i++){
  const x=395-51*i,y=624+i*17;
  fill('M'+x+' '+y+'h680v18H'+(x-51)+'Z',i===5?'#f8dcbd':'#fae4c3');
  rect(x,y,679,11,grad(x,y,x+670,y,'#ae8d74','#d2b294','#745648'));
 }
 // Colonnade under the low cantilever.
 fill('M568 463L996 384V669L568 627Z',grad(562,500,855,500,'#957e65','#433934','#161f23'));
 for(let i=0;i<8;i++){
  const x=578+i*42+i*i*2,y=479-i*8;
  rect(x,y,32+i*3,134+i*13,grad(x,y,x,y+150,'#202931','#344448','#a48c6e'));
  rect(x-2,y,2,142+i*13,'#ccaf89');
 }
 fill('M417 467L1001 370L1042 408L537 488Z','#564130');
 fill('M417 442L1001 346V385L417 469Z',grad(435,447,1000,373,'#ffedca','#daaf8e'));
 fill('M507 476L547 485V634L507 630Z','#a55c36');
 fill('M507 476L519 478V631L507 630Z','#f4a96d');
 fill('M681 466L746 458V643L681 637Z',grad(681,470,711,585,'#a48769','#f3d1a2'));
 // Tall sunlit pier receding behind the front wall.
 const pier='M804 235L1017 111V694L804 656Z';
 fill(pier,grad(795,410,1017,398,'#ebc098','#ffeccc','#ffdeaf'));
 crop(pier,()=>{
  fill('M775 282L1060 '+(558-205*sun)+'V716H775Z',grad(823,373,972,622,'#ba8969','#846552'));
  for(let i=0;i<10;i++){
   const x=812+17*i+i*i*.49;
   line(x,90,x,700,'#59403b52',1.4);
  }
 });
 // Recess inside the portal, a second vaulted frame in the distance.
 const portal='M1080 704V362C1080 124 1474 41 1474 330V754Z';
 crop(portal,()=>{
  rect(1008,614,590,172,grad(1116,606,1218,721,'#f0be8b','#edb987','#8f5745'));
  fill('M1040 75H1510V666L1367 646V409C1367 215 1112 240 1112 410V620L1040 622Z',
   grad(1128,268,1357,595,'#813b29','#d47a4d','#f8bc82'));
  fill('M1040 70H1510V749L1418 705V371C1418 101 1064 169 1064 383V689H1040Z',
   grad(1083,243,1462,590,'#602a25','#853624','#4a2725'));
  fill('M1065 586L1210 '+(689-47*sun)+'L1530 738V800H1050Z','#ffe0ac');
  for(let i=0;i<4;i++)line(1128+i*66,612,1111+i*124,766,'#94533880',1);
 });
 // Narrow cypresses with individual flecks of bronze on the lit edges.
 function cypress(x,y,h){
  g.save();g.translate(x,y);g.scale(h/200,h/200);
  rect(-2,-65,4,65,'#4f4433');
  const silhouette=new Path2D();
  for(const side of [-1,1])for(let k=0;k<=100;k++){
   const u=(side===1?k:100-k)/100;
   const r=Math.pow(sin(u*PI),.56)*(21-10*u)*(1+.065*sin(231*u)*side+.033*sin(u*420));
   silhouette.lineTo(side*r+1.6*sin(u*7+t*.7)*u,-19-u*181);
  }
  fill(silhouette,grad(-17,0,13,0,'#93834b','#40482e','#212f26','#172521'));
  for(let i=0;i<155;i++){
   const u=i/155;
   rect(-(7+7*sin(i*13))*(1.26-u*.6)*sin(PI*u)**.47,-24-u*170,1.1,3.2,'#fff5ae26');
  }
  g.restore();
 }
 crop(portal,()=>{cypress(1169,618,168);cypress(1217,621,118)});
 cypress(486,632,145);cypress(445,632,100);
 fill('M350 650Q450 646 523 634L579 651Z','#77583b56');
 // Projected facade. The cut in the wall exposes the deeper arch behind it.
 const face='M1011 113L1604 -63V770L1011 695Z '+portal;
 fill(face,grad(1003,229,1506,735,'#faad73','#df764b','#b55130'));
 crop(face,()=>{
  fill('M965 189L1615 '+(697-422*sun)+'V811H957Z',grad(1290,85,1042,646,'#d06940','#9f4229','#713327'));
  for(let i=0;i<10;i++){
   const x=1021+i*53+i*i*1.7;
   line(x,0,x,805,'#35272035',1);
   line(x+1,0,x+1,805,'#ffe0a334',1);
  }
  for(let i=0;i<15;i++){
   const shift=i*68+sun*145;
   fill('M'+shift+' 842l820 -634v23l-820 651Z','#4f241927');
  }
 });
 line(1011,113,1011,693,'#ffe0a497',2);
 // Waterfront extends into the shot. Thin highlights break up the reflection.
 fill('M724 684L1080 704L1630 772V919H504Z','#9c785e');
 fill('M696 683L1090 698L1654 774V789L647 708Z','#f3c8a0');
 rect(0,736,1540,1,'#f8d197');
 reflection.getContext('2d').drawImage(canvas,0,396,1600,340,0,0,1600,340);
 for(let i=0;i<165;i++){
  const a=i/165,b=sin(i*.76+t*.98)+sin(i*.33+t*1.57);
  const offset=b*(2+5*a);
  g.drawImage(reflection,0,333-i*1.72+2*b,1600,2,offset-15,736+i,1630,1.2);
 }
 rect(0,736,1600,166,grad(0,734,0,902,'#6d99975d','#30676ed9'));
 for(let i=0;i<224;i++){
  const x=(i*347)%1632-49+sin(t+i*24)*12,y=738+i*87%165;
  rect(x,y,11+(i*17)%77,1.2,i%5===0?'#fff8d55e':'#294d581c');
 }
 rect(0,0,1600,900,noise);
 ctx.drawImage(canvas,0,0,1,1);
}
