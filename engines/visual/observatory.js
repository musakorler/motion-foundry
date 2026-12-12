// Original "Night Shift" artwork. All motion is a pure function of local time.
// The sky is 16:9, the two articulated characters are square. The caller
// supplies the layer's transform. There are no fonts, files or network inputs.
const {sin,cos,PI}=Math;
const TAU=PI*2;
const wave=a=>.5+.5*sin(a);
const pattern=i=>{const v=sin(i*131.717+8.69)*4831.74;return v-Math.floor(v)};
const navy='#12213b',gold='#ffb441',cream='#fff2c5',teal='#65f4ef';

function painter(ctx){
 function paint(shape,fill,stroke,width=1){
  if(fill){ctx.fillStyle=fill;ctx.fill(shape)}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke(shape)}
 }
 const path=(d,...args)=>paint(new Path2D(d),...args);
 function oval(x,y,rx,ry,...args){
  const p=new Path2D();p.ellipse(x,y,rx,ry,0,0,TAU);paint(p,...args);
 }
 const disc=(x,y,r,...args)=>oval(x,y,r,r,...args);
 function box(x,y,w,h,r,...args){
  const p=new Path2D();p.roundRect(x,y,w,h,r);paint(p,...args);
 }
 function lines(coords,color,width=1,fill){
  const p=new Path2D();
  coords.forEach(([x,y])=>p.lineTo(x,y));
  if(fill)p.closePath();
  paint(p,fill,color,width);
 }
 function stops(g,colors){
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
 }
 const grad=(x,y,u,v,...colors)=>stops(ctx.createLinearGradient(x,y,u,v),colors);
 const halo=(x,y,r,...colors)=>stops(ctx.createRadialGradient(x,y,0,x,y,r),colors);
 const glow=(x,y,r,c)=>disc(x,y,r,halo(x,y,r,c,c.slice(0,7)+'00'));
 function pivot(x,y,rot,draw,scaleX=1,scaleY=1){
  ctx.save();
  ctx.translate(x,y);ctx.rotate(rot);ctx.scale(scaleX,scaleY);
  draw();
  ctx.restore();
 }
 function clip(d,draw){ctx.save();ctx.clip(new Path2D(d));draw();ctx.restore()}
 function spark(x,y,r,c){
  pivot(x,y,0,()=>path('M0 -1 Q.06 -.04 .8 0 Q.06 .05 0 1 Q-.06 .05 -.8 0 Q-.06 -.04 0 -1',c),r,r);
 }
 return {ctx,path,oval,disc,box,lines,grad,halo,glow,pivot,clip,spark};
}

function sky(p,t){
 const {ctx,grad,glow,disc,lines,box,oval,pivot,path,spark,clip}=p;
 const opacity=ctx.globalAlpha;
 box(0,0,1600,900,0,grad(0,0,0,750,'#0f1234','#17275a','#256493','#59b8bf','#ffbd89'));
 glow(1142,460,600,'#50d9d44f');
 glow(1294,620,450,'#fff49eb2');
 // Silky bands of sky glow, a slow shift above the ridge.
 for(let i=0;i<3;i++){
  const y=275+i*32+13*sin(t*.48+i);
  path('M-130 532 C815 355 846 '+y+' 1370 '+(y-177)+' L1750 -80 V-200 H-130 Z',
   grad(0,y-275,95,y+152,'#74eee600','#74eee600','#74eee611','#74eee600'));
 }
 for(let i=1;i<418;i++){
  const x=pattern(i)*1600,y=pattern(i+450)*510;
  const s=pattern(i+867);
  ctx.globalAlpha=opacity*(.29+.59*wave(t*(1+s)+i))*(1-Math.max(0,y-305)/260);
  disc(x,y,.4+s*s*1.4,i%8?'#e1f7ff':'#ffe6bb');
 }
 ctx.globalAlpha=opacity;
 for(const [x,y,r] of [[880,146,9],[1175,87,6],[878,300,8],[542,226,6],[1424,229,8],[297,65,4],[129,339,6],[1264,175,5],[1534,68,6],[634,55,5],[362,278,4]]){
  const radius=r*(.86+.21*sin(t*1.85+x));
  glow(x,y,18,'#89faff54');
  spark(x,y,radius,'#fffbda');
 }
 // The meteor follows a fixed six-second orbit even while scrubbing.
 const phase=((t+.27)%6+6)%6/6;
 if(phase<.34){
  const s=phase/.34,x=1570-355*s,y=46+140*s;
  ctx.globalAlpha=opacity*sin(s*PI);
  lines([[x+189,y-74],[x,y]],grad(x,y,x+189,y-74,'#fff7ce','#ffd29300'),2.4);
  glow(x,y,20,'#ffe4967f');spark(x,y,6,'#fffae1');
  ctx.globalAlpha=opacity;
 }

 // The planet's rings are split by the limb, with small orbiting moons.
 const a=.52*t+.6;
 pivot(1035,200,-.32,()=>{
  const ring=(r,w,c)=>oval(0,0,r,r*.213,null,c,w);
  ring(165,1,'#aaf4ef9e');ring(151,3,'#96fffd92');
  glow(0,0,177,'#5bfdf663');
  const moon=()=>{
   const x=165*cos(a),y=35*sin(a);
   glow(x,y,13,'#bbfff699');disc(x,y,4,'#fcf8d1');
  };
  if(sin(a)<0)moon();
  disc(0,0,82,grad(0,-82,0,82,'#4e91bc','#75ced6','#c6f6d7'),'#9af2ed',1.5);
  clip('M-82 0 A82 82 0 1 0 82 0 A82 82 0 1 0 -82 0',()=>{
   for(const [y,h] of [[-50,12],[-30,5],[-20,3],[4,6],[30,3],[40,8],[55,2]]){
    box(-84,y,168,h,0,'#f9fde632');
   }
   disc(-24,-16,95,grad(-75,-85,62,79,'#192c5b','#2b5590','#52aec5'));
   oval(20,-18,54,3,'#93e4ec22');oval(-36,0,45,2,'#93e4ec26');
  });
  clip('M-173 0 H173 V50 H-173 Z',()=>{
   ring(142,4,'#86efeeb3');ring(151,2.4,'#fffbd6');ring(165,1,'#b5f4ed');
   if(sin(a)>=0)moon();
  });
  glow(55,57,21,'#f7fdcf85');
 });
 glow(930,118,27,'#fbdc7c69');disc(930,118,10,grad(925,105,935,129,'#ffbf6e','#fff4b7'));

 // Thin, warm, low clouds that drift below the dark title area.
 for(let i=0;i<14;i++){
  const x=pattern(i+125)*1850-220+21*sin(t*.23+i),y=345+pattern(i+191)*206;
  pivot(x,y,0,()=>{
   path('M0 0 L50 -4 L78 -12 L120 -11 L140 -17 L176 -17 L214 -8 L235 -8 L267 0Z','#e3ffed2b');
   lines([[173,4],[283,4]],'#eefff52e',2);
  },.48+pattern(i+205)*.72,.35+pattern(i)*.67);
 }
 // Alpine silhouettes. The facets share their ridgelines with the snow.
 path('M0 465L70 430L120 456L237 369L382 488L519 446L644 534L849 394L898 440L968 370L1092 493L1211 428L1469 536L1600 373V766H0Z',
  grad(0,377,0,656,'#4887a3','#aacdc2'));
 path('M0 411L140 518L193 489L329 572L401 540L509 629L610 551L730 580L936 462L1014 520L1094 470L1251 557L1365 495L1502 340L1600 432V805H0Z',
  grad(0,409,0,715,'#305a81','#36949c','#8acabe'));
 path('M1502 340L1461 418L1441 404L1352 525L1382 510L1468 440L1483 451L1507 408L1517 443L1576 448L1600 476L1600 432Z','#478ead');
 path('M1435 416L1502 340L1588 421L1525 390L1513 396L1501 375L1498 385L1485 378L1467 405L1468 390Z','#afded6');
 path('M926 412L968 370L1023 429L986 399L978 413L958 395L939 433L941 417Z','#b8e7d7');
 path('M153 432L237 369L288 412L251 396L242 399L233 389L217 403L217 395Z','#94cede');
 path('M0 489L154 569L216 551L448 659L587 625L713 661L865 594L902 601L1063 504L1148 556L1243 555L1427 471L1600 492V773H0Z',
  grad(0,509,0,746,'#21426a','#266885','#58a6b2'));
 path('M0 536L180 593L239 584L486 685L623 688L706 710L792 657L888 625L1024 607L1152 511L1600 582V795H0Z',
  grad(0,523,0,780,'#163659','#22536d','#34848b'));

 // Town lights and the lake shining up from the valley.
 for(let i=8;i<128;i++){
  const x=460+640*pattern(i+7),y=721+sin(x*.043)*6+pattern(i)*24;
  const w=1+pattern(i+9)*3;
  box(x,y,w,1.9,0,i%5?'#fff1b4bb':'#ffa876');
  if(i%7===0)glow(x,y,11,'#ffba5980');
 }
 path('M400 751H1100L904 900H434Z',grad(0,748,0,900,'#7acec9','#267692','#183d66'));
 for(let i=1;i<80;i++){
  const x=548+pattern(i+37)*480,y=753+pattern(i+865)*145;
  box(x+5*sin(t+i),y,4+pattern(i)*48,1.3,0,i%3?'#b4f0df50':'#ffd68877');
 }
 const pine=(x,y,h,c)=>{
  pivot(x,y,0,()=>path('M0 -100L-10 -72L-5 -74L-16 -50L-8 -53L-22 -26L-14 -29L-28 0L0 -4L27 0L14 -30L21 -26L8 -54L16 -50L5 -75L10 -72Z',c),h*.01,h*.01);
 };
 function ridge(points,color,h,count){
  lines([...points,[1600,930],[0,930]],null,0,color);
  for(let i=0;i<count;i++){
   const s=pattern(i+117)* (points.length-1),k=Math.floor(s),a=points[k],b=points[k+1];
   const x=a[0]+(s-k)*(b[0]-a[0]),y=a[1]+(s-k)*(b[1]-a[1]);
   const height=h*(.25+pattern(i+26)*.8);
   if(x<664||x>913)pine(x,y+height*.15,height,color);
  }
 }
 ridge([[0,631],[134,662],[300,718],[428,724],[614,807],[734,872],[960,738],[1114,629],[1266,574],[1424,579],[1600,503]],'#183c55',61,335);
 // Observatory on a basalt headland.
 path('M904 809L1011 729L1050 681L1126 638L1141 576L1420 553L1536 617L1600 582V900H894Z',
  grad(1000,572,1253,874,'#264967','#152943','#0c1b35'));
 path('M1141 581L1188 578L1116 703L1128 645L1048 704L1068 665L1126 635Z','#3f6882');
 path('M1233 563L1420 553L1444 600L1368 587L1281 650L1342 591Z','#365b70');
 path('M1126 635L1138 591L1028 727L1086 667L1059 725Z','#25445f');
 observatory(p,t);
 // Lit switchback railway to the summit.
 const trail='M1308 590 C1291 631 1412 610 1374 649 S1019 682 1052 746 C1070 784 1303 820 1240 915';
 path(trail,null,'#121e33',18);path(trail,null,'#b3563c',8);path(trail,null,'#ffca75',3);
 for(const [x,y] of [[1319,610],[1377,649],[1261,681],[1131,699],[1057,728],[1093,771],[1214,824]]){
  lines([[x,y-15],[x,y+2]],navy,3);glow(x,y-15,18,'#fd8e4885');disc(x,y-15,2.3,cream);
 }
 ridge([[0,722],[145,754],[353,815],[518,866],[710,928],[814,931],[936,858],[1161,807],[1260,773],[1397,693],[1600,610]],'#0e243b',103,219);
 ridge([[0,770],[137,845],[400,883],[683,967],[910,977],[1057,901],[1454,762],[1600,756]],'#091630',153,122);
 for(const [x,y,h] of [[1590,837,336],[1516,875,208],[1440,932,191],[77,894,252],[17,869,339],[169,912,173],[321,974,169]]){
  pine(x,y,h,'#091630');
 }
 for(let i=0;i<36;i++){
  const x=105+1401*pattern(i+780)+sin(t*.82+i)*5,y=793+pattern(i+50)*123+cos(t*.91+i)*7;
  ctx.globalAlpha=opacity*(.15+.75*wave(i+t*1.59));
  glow(x,y,9,'#ffad3955');disc(x,y,.7+pattern(i),'#ffe591');
 }
 ctx.globalAlpha=opacity;
}

function observatory(p,t){
 const {grad,glow,disc,lines,box,oval,pivot,path}=p;
 pivot(1283,569,0,()=>{
  const rim='#2b405b';
  // The station's annex and its brass roof.
  box(83,-73,103,80,2,'#577285',navy,4);
  path('M78 -72L111 -110H166L199 -72Z',rim,navy,4);
  lines([[101,-74],[188,-74]],gold,3);
  for(let i=0;i<4;i++)box(111+18*i,-54,10,29,1,cream,'#293853',3);
  lines([[156,-109],[156,-159]],rim,3);
  glow(156,-159,14,'#ffb16599');disc(156,-159,3,'#fff4c8');
  // Rotating instrument behind the aperture.
  pivot(-9,-105,.58+.038*sin(t*.81),()=>{
   box(-189,-22,196,44,3,grad(0,-20,0,22,'#ffefb4','#cb8a5b','#563c48'),navy,5);
   for(const x of [-185,-143,-72])box(x,-27,15,54,3,rim,navy,3);
   oval(-188,0,11,27,'#37738a',navy,3);
   oval(-190,-2,6,21,'#61d7d4');
   glow(-197,-4,28,'#9dffff5a');
  });
  // Two shells separated by a dark slit.
  path('M-97 -92 A97 97 0 0 1 97 -92Z','#203454',navy,5);
  path('M-97 -92 A97 97 0 0 1 -33 -183 Q-73 -142 -67 -92Z',
    grad(-91,-185,-44,-90,'#fff0b6','#eda866','#b4684b'),navy,3);
  path('M-42 -92 Q-51 -155 -17 -188 A97 97 0 0 1 97 -92Z',
   grad(-45,-154,102,-104,'#fbf2c3','#f2b476','#bc6942','#68404a'),navy,4);
  path('M19 -92 Q18 -172 -17 -188M61 -92Q53 -168 -17 -188M85 -92Q78 -149 27 -181',null,'#88524a',2.6);
  path('M-39 -96 Q-48 -154 -15 -185',null,'#fff8dc',4);
  box(-100,-92,200,98,1,grad(-100,0,100,0,'#fed797','#a0695c','#424359','#233959'),navy,4);
  box(-109,-99,218,10,2,rim,navy,3);
  box(-99,-86,198,25,1,grad(-100,0,100,0,'#fff1ae','#ffb24f','#de7149'),navy,3);
  for(let i=0;i<12;i++)box(-96+17*i,-87,4,27,0,navy);
  box(-105,-62,210,8,0,rim,navy,3);
  for(let i=0;i<5;i++){
   const x=-84+36*i;
   box(x,-43,17,35,2,navy);
   box(x+3,-40,11,27,1,i===3?rim:gold);
   lines([[x,-29],[x+16,-29]],navy,2);
  }
  glow(-61,-66,74,'#ffbe644c');
  path('M-143 0H206L165 23H-123Z',rim,navy,3);
  lines([[-142,0],[200,0]],'#efa958',4);
  lines([[-151,0],[-151,-19],[-103,-19]],navy,2);
  for(let j=0;j<3;j++)lines([[-145+j*17,-19],[-145+j*17,0]],navy,2);
  for(let i=0;i<5;i++){
   const x=-136+i*74;
   glow(x,3,12,'#ffa32f73');disc(x,3,2,'#ffe2a2');
  }
 });
}

// A floating maintenance drone. The wrist and claw pivots inherit their
// parent's rotation. The antenna's lag is a second harmonic of the hull.
function rover(p,t){
 const {path,oval,disc,lines,box,grad,halo,glow,pivot,spark}=p;
 const steel='#3d5166';
 function bolt(x,y,r){
  disc(x,y,r,steel,navy,3);disc(x,y,r*.59,'#b4c9c9');
  lines([[x-r*.32,y+r*.28],[x+r*.32,y-r*.28]],navy,r*.16);
 }
 function arm(x,y,side,shoulder,elbow,open){
  pivot(x,y,shoulder*side,()=>{
   box(-16,-12,32,90,14,'#798d94',navy,5);
   box(-8,-4,16,68,6,navy);
   box(-10,42,20,26,4,'#c1dcdb',navy,4);
   box(-24,-18,48,67,16,grad(-22,0,28,3,'#fff1aa','#ed9225','#bd4720'),navy,5);
   for(let i=0;i<2;i++)box(-17,21+i*8,33,4,2,'#94431e');
   pivot(0,73,elbow*side,()=>{
    box(-13,0,26,59,11,'#acc9c9',navy,5);
    box(-21,18,42,33,10,grad(-26,0,11,0,'#eff2d4','#588296'),navy,4);
    for(const dir of [-1,1]){
     pivot(9*dir,56,-open*dir,()=>{
      path('M-6 1 L-11 21L-3 38L7 39L2 22L9 5Z',steel,navy,4);
      box(-11,5,16,10,3,cream,navy,3);
     },-dir,1);
    }
    box(-24,43,48,21,7,'#ffa830',navy,4);
    bolt(0,0,20);
   });
  });
 }
 function jet(x,y,shift){
  const h=39+13*wave(15*t+shift)+9*wave(23*t+shift);
  pivot(x,y,0,()=>{
   glow(0,32,62,'#4efbffa3');
   path('M-19 12 Q-17 37 0 '+(24+h)+' Q17 36 19 12Z',grad(0,15,0,29+h,'#edffff','#49e8f2db','#3ae9fc00'));
   oval(0,20,17,7,'#c5ffff');
   box(-28,-6,56,25,7,steel,navy,5);
   box(-36,-15,72,18,6,'#d6ddca',navy,5);
   lines([[-18,14],[18,14]],teal,4);
  });
 }
 pivot(289,295+4*sin(2.3*t),.034*sin(2.3*t+.5),()=>{
  // Far arm periodically reaches out to the mechanical bird.
  const reach=wave(1.65*t-1)*.73;
  arm(136,40,-1,.41+reach,-.02+reach*.86,.41+.19*sin(t*4.3));
  jet(-61,158,1);jet(58,158,2);
  box(-110,118,220,39,16,steel,navy,6);
  oval(-2,140,97,19,'#68949e',navy,5);
  oval(0,131,96,17,navy);
  // Rear shell, antenna with counterweight, and tuning light.
  pivot(-87,-124,-.31+.12*sin(t*2.3-.72),()=>{
   box(-7,-94,14,106,6,'#d8e6d7',navy,5);
   box(-12,-33,24,46,5,steel,navy,5);
   box(-17,-19,34,39,6,gold,navy,4);
   disc(0,-93,20,'#ff7031',navy,5);disc(-4,-100,7,cream);
   glow(0,-93,39,'#ff9c4764');spark(3,-94,9+wave(t*4)*6,'#fff3ab');
  });
  box(145,-53,61,93,23,'#d96121',navy,6);
  box(169,-38,46,64,17,'#f7ad3a',navy,5);
  // Painted ceramic shell with a brass belt and bolted hatch.
  const shell='M-183 -2 C-185 -112 -119 -179 -8 -179 C109 -179 178 -114 182 -2 C186 85 133 146 2 146 C-130 146 -181 86 -183 -2Z';
  path(shell,halo(-57,-139,298,'#fff09b','#ffb929','#ff9322','#b83d19'),navy,7);
  path('M-176 32 Q-118 150 103 125 Q42 157 -70 135 Q-155 115 -176 32Z','#8b2c255f');
  path('M-167 -55 Q-126 -187 30 -169 Q-98 -155 -167 -55','#fffbc6');
  path('M-169 -57Q-103 -124 -39 -133M-102 -155L-78 -124M106 -140L97 -118',null,'#b75b23',3);
  path('M-150 69Q-85 130 125 91',null,'#b4461d',3);
  // Visor. Optical highlights on the left never obscure the eyes.
  path('M-95 -53 C-83 -126 32 -124 96 -116 Q164 -110 176 -58 C196 40 168 85 71 90 C-66 99 -120 59 -95 -53Z',
   grad(-60,-92,139,91,'#fff4c8','#f6cd85','#ee8437'),navy,6);
  path('M-77 -53 C-64 -109 36 -110 101 -100 Q161 -96 165 -35 C174 38 154 69 78 74 C-41 84 -101 59 -77 -53Z',
   grad(-12,-97,38,83,'#37647a','#152b47','#0b1c31','#132b47'),navy,6);
  path('M-64 -53Q-52 -102 78 -94Q-11 -90 -43 -49Z','#87cbcc83');
  oval(-54,-28,8,12,'#cefff54a');
  const blink=(t+1.51)%3.2;
  const eyeH=1-.928*Math.exp(-((blink-1.08)**2)/.0027);
  for(const [x,y,w] of [[15,-13,14],[107,-17,12.5]]){
   glow(x,y,44,'#36e4f54e');
   oval(x,y,w,29*eyeH,'#8afffd');
   oval(x-2,y-7*eyeH,w*.63,15*eyeH,'#eafffd');
   for(let i=-1;i<=1;i++)lines([[x+i*9-3,28],[x+i*9,22]],'#ffad78',4);
  }
  path('M45 26Q61 41 76 25',null,teal,5);
  // A hatched ventilation grille and the three-point compass emblem.
  for(let i=0;i<3;i++)box(-55+i*13,105+i*1.6,7,13,3,'#83311c');
  pivot(62,115,-.08,()=>{
   disc(0,0,19,navy);
   path('M-13 7L0 -13L13 7L0 2Z',cream);
   disc(0,8,2.6,teal);
  });
  // Port-side rotary joint and articulated tool.
  arm(-138,51,1,.47+.09*sin(t*2.3),-.93-.23*cos(t*2.3),.32+.055*cos(2*t));
  oval(-147,-6,54,65,'#c65120',navy,6);
  oval(-157,-8,50,59,grad(-194,-61,-127,55,'#fff4be','#ffae38','#d76021'),navy,5);
  oval(-162,-8,35,43,steel,navy,5);
  oval(-162,-8,26,33,navy,'#afcfce',4);
  oval(-162,-8,17,23,'#44d3d6');
  oval(-165,-12,11,15,'#c9ffff');
  for(const [x,y] of [[-106,-94],[-80,73],[135,83]])bolt(x,y,7);
 });
}

// Left-facing clockwork swift. Separate shoulder, elbow and feather actions
// keep the wing tips trailing as the body banks.
function bird(p,t){
 const {path,oval,disc,lines,grad,halo,glow,pivot}=p;
 const beat=TAU*t*1.84;
 function wing(x,y,back){
  const q=beat+(back?.32:0);
  pivot(x,y,-.55+.72*sin(q),()=>{
   const wingShade=back?'#4f939e':'#89d0c5';
   // Broad coverts and long, individually hinged flight feathers.
   pivot(64,-17,.11+.22*sin(q-.6),()=>{
    for(let i=3;i>=0;i--){
     pivot(-i*4,i*2,.19*i-.16+.12*sin(q-.9-i*.065),()=>{
      const end=121-15*i;
      path('M-19 -14 Q30 -16 '+end+' -13 Q'+(end-36)+' 36 -15 22Z',
        back?'#699ca5':grad(0,-15,0,24,'#fff7ca','#fcd187','#bf7550'),navy,5);
      path('M15 -12 Q63 -6 '+(end-4)+' -11 Q'+(end-25)+' 5 22 4Z',back?'#335f7e':'#fff8dd');
     });
    }
   });
   path('M-3 -22 Q39 -51 106 -44 Q94 -7 65 11 Q28 39 -5 24Z',wingShade,navy,6);
   path('M3 -14Q41 -43 93 -34Q62 -9 12 2Z','#e7fbde');
   disc(36,-9,9,cream,navy,4);
  },back?.9:1,back?.94:1);
 }
 pivot(276,292+6*sin(beat-.8),-.03+.032*cos(beat),()=>{
  pivot(15,9,.07+.09*sin(beat-.6),()=>{
   path('M-4 14Q86 49 193 70 Q159 101 57 76 L3 62Z','#267889',navy,6);
   path('M-4 8Q105 10 211 33Q161 78 37 55L-2 47Z','#91d7d1',navy,6);
   path('M78 24L190 36L148 45Z',cream);
  });
  wing(-45,-32,true);
  path('M-60 -17Q33 -35 113 44Q42 120 -61 78Q-119 49 -112 4Z',
    grad(-13,-9,-7,94,'#fff9dc','#fff0bf','#cf8d53'),navy,6);
  path('M-121 -4Q-69 59 22 30Q-4 95 -98 61Z','#cf6134',navy,5);
  for(let i=0;i<3;i++)lines([[9+i*14,54],[2+i*14,70]],'#864f33',4);
  pivot(-95,-26,.035*sin(t*1.38),()=>{
   path('M-66 -7L-148 9L-68 22Z','#ffac30',navy,6);
   path('M-122 10L-65 13L-68 19Z','#c04b23');
   path('M-16 -62Q7 -105 61 -106L33 -72L77 -79L33 -39Z','#ffba5a',navy,6);
   path('M-87 -18Q-74 -94 12 -77Q89 -66 80 7Q68 67 -15 64Q-99 54 -87 -18Z',
    halo(-48,-62,130,'#fffde6','#fff0c0','#cc9355'),navy,6);
   path('M-81 -14Q-75 -51 -18 -45Q10 -38 24 -11Q19 35 -50 29Q-86 25 -81 -14Z',navy);
   glow(-42,-9,39,'#58f0f34b');
   oval(-43,-10,12,21*(1-.9*Math.exp(-(((t+.2)%2.7-1.4)**2)/.003)),teal);
   disc(39,-4,22,'#df8136',navy,5);disc(39,-4,11,cream,navy,3);
   lines([[34,1],[44,-9]],navy,3);
  });
  wing(24,1,false);
  disc(24,1,26,gold,navy,5);disc(24,1,14,'#236a7c',navy,3);disc(24,1,6,cream);
 });
}

export function drawOriginal(ctx,key,t){
 ctx.save();
 try{
  ctx.lineJoin='round';ctx.lineCap='round';
  const p=painter(ctx);
  if(key==='sky'){
   ctx.scale(1/1600,1/900);
   ctx.beginPath();ctx.rect(0,0,1600,900);ctx.clip();
   sky(p,t);
  }else{
   ctx.scale(1/600,1/600);
   if(key==='rover')rover(p,t);
   else if(key==='bird')bird(p,t);
   else throw Error('Unknown original artwork');
  }
 }finally{ctx.restore()}
}
