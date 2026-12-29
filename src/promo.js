// Rule-based, local direction. This module chooses and sequences techniques.
// Fields intended for display are kept separate from creative instructions.
import {createHash} from 'node:crypto';
import {clean,unquoted,wantsTranscript,wantsVoiceDraft} from './intent.js';
import {positiveDirection,hasActor,hasSpeech,simulation} from './direction-cues.js';
import {validate,contrast} from './projects.js';
import {tools} from './runtime.js';
import {verifyProductionMovie} from './production-archive.js';
import {validateSource} from './promo-schema.js';

const promoTerms=/\b(?:tanitim\w*|reklam\w*|lansman\w*|promosyon\w*|promo(?:tional)?|advert(?:ising|isement)?|commercial|product launch|explainer|motion graphics?|(?:motion|hareketli) grafik\w*|hiperframes|hyperframes|infografik\w*|infographics?|kinetic type|typography|tipografi\w*|baslik kart\w*|title cards?|logo (?:animasyon\w*|animation|reveal)|(?:animate|reveal) (?:the |my )?logo|(?:yazi|metin) animasyon\w*|(?:logoyu|logomu|logomuzu) (?:canlandir|hareketlendir)\w*)\b/;
const editTerms=/\b(?:trim|crop|kirp\w*|montaj\w*|remux|normalize|sesi dengele|(?:edit|cut|shorten|reframe|convert) (?:my |the |this |these |existing |uploaded )*(?:(?:promo|ad|commercial|source|raw) )?(?:video|footage|clip|film|reel)s?|(?:join|merge|combine|splice) (?:\w+ ){0,3}(?:videos?|clips?|footage)|(?:video|klip|cekim|goruntu|film|kayit)\w* (?:\w+ ){0,4}(?:duzenle\w*|kisalt\w*|birlestir\w*|kes|kesin))\b/;
const productTerms=/\b(?:urun\w*|products?|telefon\w*|smartphones?|otomobil\w*|araba\w*|cars?|sise\w*|bottles?|sneakers?|ayakkabi\w*|wristwatch\w*|kol saat\w*)\b/;
const orbit=/\b(?:orbit\w*|turntable|camera (?:goes|moves|circles|flies) around|360\s*(?:°|derece|degrees)|(?:etraf|cevre)\w* (?:\w+ ){0,3}(?:don|dolas)\w*)/;
const productShot=s=>productTerms.test(s.replace(/\btelefon (?:ekran\w*|boyut\w*|format\w*)/g,''));
const spatialTopic=/\b(?:golgeleme\w*|gun(?:es)?\s*isig\w*|ruzgar\w*|hava\s+akis\w*|daylight\w*|sunlight|shading|wind|air[ -]?flow)\b/;
const architecture=/\b(?:mimari\w*|bina\w*|cephe\w*|pencere\w*|golgeleme\w*|oda(?:da|nin|lar\w*)?|mekan(?:da|in|lar\w*)?|yapi(?:da|nin|lar\w*)?|kule\w*|facade\w*|architectur\w*|building\w*|window\w*|shading|room|tower\w*)\b/;
// Lighting and shadows can describe the look of any product. Only infer a
// 3D office from these cues if the brief places them in a building.
const lightCue=/\b(?:aydinlatma\w*|gunes\w*|golge\w*|shadow\w*|lighting)\b/;
const equipment=/\b(?:ruzgar\s+(?:turbin|santral|enerji|degirmen)\w*|wind[ -](?:turbines?|farms?|mills?|power|energy)|gunes\s+(?:panel|enerji|santral)\w*|solar[ -](?:panels?|farms?))\b/;
const diagram=kind=>kind==='wind'||kind==='daylight';
const model=kind=>kind==='wind3d'||kind==='daylight3d';
function dimension(term){
 const before=/(?:no|not(?: in| using)?|(?:without|avoid)(?: using)?|do not use|don['’]t use)\s+/;
 const after=/(?:['’]?(?:siz|suz)|(?:['’]y?[iu])?\s+(?:olmasin|olmayacak|olmadan|olmaksizin|yok|istemiyor(?:um|uz)|(?:kullan|yap)ma(?:yin|dan|ksizin)?|gerekmesin|degil))/;
 return {
  yes:new RegExp('\\b'+term+'\\b'),
  no:new RegExp('\\b(?:'+before.source+term+'|'+term+after.source+')\\b')
 };
}
const flat=dimension('(?:2[db]|(?:2|iki) boyutlu|two[- ]dimensional)');
const three=dimension('(?:3[db]|(?:3|uc) boyutlu|three[- ]dimensional|three[. ]?js)');
function depthHint(s){
 if(three.no.test(s))return 'flat';
 if(flat.no.test(s))return 'three';
 if(!flat.yes.test(s))return three.yes.test(s)?'three':'auto';
 // A tool name alone does not override an explicit 2D request.
 if(!three.yes.test(s.replace(/\bthree[. ]?js\b/g,'')))return 'flat';
 const compare=/\b(?:karsilastir\w*|kiyasla\w*|hem|both|compar\w*|vs|versus)\b|\b[23][db]\s*(?:ve|and|\/|\+)\s*[23][db]\b/;
 return compare.test(s)?'both':'mixed';
}
// Keep the existing recording as the source. A recording alone is not an edit request.
export function recordingSummary(prompt){
 const sourceTR=/\b(?:(?:webinar|konferans|panel|seminer|toplanti|podcast|etkinlik|konusma)\s+(?:videosundan|kayd(?:i|ini|imdan|indan|imizi|imizdan)|kayitlar\w*)|kaydedil(?:en|mis)\s+(?:konusma|toplanti|seminer|webinar)dan)\b/;
 const sourceEN=/\b(?:webinar|conference|event|podcast|talk)\s+(?:recordings?|footage)\b/;
 const excerptTR=/\b(?:ozet(?:le\w*|i|ini)?|kesit\w*|kisa (?:klip|video)\w*|(?:anlamli|onemli) (?:an|bolum)(?:i|u|lar\w*|ler\w*)?)\b/;
 const excerptEN=/\b(?:summari[sz]e|summary|highlights?|short clips?|recap)\b/;
 return clean(unquoted(prompt)).split(/[.!?\n]/).some(part=>{
  if(/\b(?:olmadan|kullanma(?:dan|yin)?|istemiyorum|degil|yok|cikarma(?:yin)?|ozetleme(?:yin)?|secme(?:yin)?|without|avoid|no|not|don['’]t)\b/.test(part))return false;
  return (sourceTR.test(part)&&excerptTR.test(part))||(sourceEN.test(part)&&excerptEN.test(part));
 });
}
export function routeBrief(b){
 if(b.mode!=='auto')return b.mode;
 if(b.base||b.world!=='none')return 'story';
 if(b.promo)return 'promo';
 const intent=positiveDirection(b.prompt);
 // Existing material takes precedence over the genre of that material.
 const source=/\b(?:(?:yukledigim|yuklenmis|mevcut|elimdeki|kendi) (?:video|klip|goruntu|cekim|kay[di])\w*|(?:my|uploaded|existing|recorded) (?:(?:\d+:\d+|[248]k|\d{3,5}p|\d{3,5}[x×]\d{3,5}|landscape|portrait|square|vertical|horizontal) )?(?:videos?|recordings?|clips?|footage)|kayitlarim\w*|kaydim\w*)\b/.test(intent);
 const output=/\b(?:aktar\w*|donustur\w*|export|render|upscale|format|fps|[248]k|\d+p|alt\s*yazi\w*|captions?|subtitles?|seslendir\w*)\b/.test(intent);
 const finishing=wantsTranscript(intent)||wantsVoiceDraft(intent);
 const create=/\b(?:olustur\w*|hazirla\w*|uret\w*|create|make|generate)\b/.test(intent)&&/\b(?:film\w*|video\w*|scene\w*|sahne\w*)\b/.test(intent);
 if(editTerms.test(intent)||recordingSummary(b.prompt)||(source&&output)||
  (finishing&&(source||!create&&!promoTerms.test(intent)&&!hasActor(intent)))||
  (/\bvideomu\b/.test(intent)&&!/\b(?:olustur\w*|uret\w*|hazirla\w*)\b/.test(intent))||
  (/\bvideomu[n]?\b/.test(intent)&&/\b(?:mevcut|aktar\w*|donustur\w*|kesit\w*)\b|\d\s*[-–—]\s*\d/.test(intent))||
  /\b(?:videomdan|klibimden|kaydimdan|kesit\w* (?:birlestir\w*|sec|sirala)|(?:join|combine|reorder) (?:the |my )?(?:cuts|excerpts|segments))\b/.test(intent))return 'film';
 // Route performances through shot-level preflight even for commercials.
 if(hasActor(intent)||simulation(intent)||/\b(?:live[ -]action|gercek oyuncu|konusur|speaks?)\b/.test(intent))return 'ai';
 const depth=depthHint(clean(unquoted(b.prompt)));
 if(promoTerms.test(intent)||(b.language==='en'&&/\b(?:ad|teaser)\b/.test(intent)))return 'promo';
 if(/\b(?:cad|dxf|dwg|bim|ifc)\b/.test(intent)||
    ((['three','both','mixed'].includes(depth)||(depth==='auto'&&orbit.test(intent)))&&productShot(intent)))return 'promo';
 const building=architecture.test(intent);
 if((spatialTopic.test(intent)||(building&&lightCue.test(intent)))
   &&/\b(?:animasyon\w*|animat\w*|video\w*|anlat\w*|sahne\w*|scenes?|karsilastir\w*|compar\w*|goster\w*|show|film\w*|kamera\w*|camera\w*|gorsellestir\w*|visuali[zs]\w*|hareket\w*|dolas\w*|gezinsin|suzul\w*|moves?)\b/.test(intent)
   &&(building||depth!=='auto'))return 'promo';
 return 'ai';
}
const subjects=[
 {kind:'wind',matches:/\b(?:ruzgar\w*|wind|cfd|hava akis\w*)\b/,
  tr:['Rüzgâr cepheyi nasıl etkiler?','Hava, yapının çevresinde yön değiştirir.','Köşelerde akış değişir.','Ön ve arka yüzlerdeki basınç farklıdır.'],
  en:['How does wind affect a façade?','Air changes direction around the building.','Flow changes at the corners.','Pressure varies between the front and rear faces.']},
 {kind:'daylight',matches:/\b(?:gun(?:es)?\s*isig\w*|golgeleme\w*|daylight\w*|sunlight|shading)\b/,contextual:lightCue,
  tr:['Gün ışığı nereye ulaşır?','Işığın geliş açısı gün boyunca değişir.','Pencere konumu ışığın dağılımını etkiler.','Gölgeleme ile doğrudan ışık kontrol edilir.'],
  en:['How far does daylight reach?','The angle of sunlight changes throughout the day.','Window position affects light distribution.','Shading controls direct sunlight.']},
 {kind:'flow',matches:/\b(?:akis\w*|devre\w*|elektrik\w*|surec\w*|dagitim\w*|workflow|flow|process|circuit\w*|distribution)\b/}
];
// A wind-flow phrase is one topic. A separate process flow stays distinct.
function topics(text,allowLightCue){
 const input=clean(text).replace(/\b(?:(?:hava|ruzgar(?:in)?)\s+akis\w*|(?:air|wind)[ -]?flow)\b/g,'ruzgar');
 return subjects.map(d=>{
  const direct=input.search(d.matches),context=allowLightCue&&d.contextual?input.search(d.contextual):-1;
  return {d,index:context>=0&&(direct<0||context<direct)?context:direct};
 })
  .filter(x=>x.index>=0).sort((a,b)=>a.index-b.index).map(x=>x.d);
}
function shortSubject(prompt){
 // Accept a short noun phrase. Never print the instructions as copy.
 const words=prompt.trim().match(/^([\p{L}\d][\p{L}\d&'’ -]{1,45}?)\s+(?:için|tanıtımı|tanıtım videosu|lansmanı)(?=[\s.,!]|$)/iu)?.[1]
  ??prompt.match(/\b(?:promo|commercial|explainer) for (?:the )?([\p{L}\d][\p{L}\d&'’ -]{1,45}?)(?=[.!?,\n]|$)/iu)?.[1];
 if(!words||words.trim().split(/\s+/).length>5||/\b(?:saniye\w*|tanitim\w*|promo|video|muzik\w*|dikey|yatay|uret|hazirla|yap|with|please|seconds?|fps|sn|hyperframes)\b/.test(clean(words)))return '';
 return words.trim();
}
// Distribute spare frames according to the copy and graphics in each scene.
// The final boundary is exact even when seconds are fractional at this fps.
function boundaries(beats,duration,fps,paired){
 const minimum=beats.map(b=>Math.ceil(fps*Math.max(1.5,(b.headline.length+b.detail.length)/26,b.values?2:0)));
 if(paired){
  // Keep the comparison on an even beat, including at fractional frame boundaries.
  const cuts=Array.from({length:beats.length+1},(_,i)=>Math.round(i*duration*fps/beats.length)/fps);
  return {cuts,short:minimum.some((n,i)=>Math.round((cuts[i+1]-cuts[i])*fps)<n)};
 }
 const extra=duration*fps-minimum.reduce((a,b)=>a+b,0);
 const weights=beats.map(b=>1+(b.headline.length+b.detail.length)/55+(b.values?.length||0)*.25);
 const sum=weights.reduce((a,b)=>a+b,0),cuts=[0];
 let frames=0;
 for(const [i,n] of minimum.entries()){
  frames+=n+Math.max(0,extra)*weights[i]/sum;
  cuts.push(Math.round(frames)/fps);
 }
 return {cuts,short:extra<0};
}
const sizes={'16:9':[16,9],'9:16':[9,16],'1:1':[1,1],'4:5':[4,5]};
const digits=s=>(s.match(/\b(\d+(?:[.,]\d+)?)\s*(?:fps|kare\s*\/\s*(?:sn|saniye|s)|frames per second)\b/)?.[1]
 ??s.match(/\b(?:kare hizi|frame rate|fps)[ \t]*[:=]?[ \t]*(\d+(?:[.,]\d+)?)\b/)?.[1])?.replace(',','.');
export function planPromo(ws,b,p){
 const tr=b.language==='tr',t=(a,c)=>tr?a:c,opt=b.promo??{},s=p.s;
 const depth=opt.depth&&opt.depth!=='auto'?opt.depth:depthHint(s);
 const requirements=positiveDirection(s),building=architecture.test(requirements),requiresModel=['three','both','mixed'].includes(depth);
 const infer=text=>topics(text,building||!requiresModel);
 const topicText=[opt.title,p.title,requirements].filter(Boolean).join(' ');
 const selected=infer(topicText),subject=selected[0];
 const notes=subject?.[b.language]??[];
 const blockers=[],suggestions=[],mods=new Set(['hyperframes','gsap']);
 const block=(a,c)=>blockers.push(t(a,c));
 const need=(mod,a,c)=>{mods.add(mod);block(a,c)};
 const pic=opt.footage,sourceAudio=!!opt.sourceAudio;
 // A product name in the title can contain a topic word (e.g. wind farm).
 // Don't substitute the built-in tower for an unprovided product model.
 const product=productShot(requirements)||equipment.test(clean(topicText));
 const infer3D=requiresModel||(depth==='auto'&&(orbit.test(requirements)||building&&selected.some(x=>diagram(x.kind))));
 const custom=/\b(?:cad|dxf|dwg|bim|ifc|glb|gltf)\b/.test(requirements)
  ||(infer3D&&product&&!opt.points?.some(x=>model(x.kind)));
 // A comparison without a supplied timeline can be expanded in pairs.
 // Never insert extra shots into authored points, timecodes or footage.
 const paired=depth==='both'&&!custom&&!pic&&!opt.points&&!opt.values&&!p.ranges.length&&selected.length>0&&selected.every(x=>diagram(x.kind));
 // A sketch becoming a model is one transition. Keep the following views in
 // depth, instead of alternating the same two diagrams for the whole film.
 const sketch=building&&infer3D&&!paired&&!custom&&!pic&&!opt.points&&!opt.values&&!p.ranges.length&&
  selected.length>0&&selected.every(x=>diagram(x.kind))&&
  /\b(?:eskiz\w*|cizim\w*|sketch\w*|drawing\w*|blueprint\w*|2[db])\b[^.!?]{0,150}\b(?:donus\w*|yuksel\w*|canlan\w*|transform\w*|become\w*|turns? into|ris\w*|extrud\w*)\b/.test(requirements);
 let movie;
 if(pic){
  try{movie=verifyProductionMovie(ws,pic)}
  catch{block('Yerel çekim arşivi bulunamadı veya geçersiz.','The local source archive is missing or invalid.')}
 }
 const dim=s.match(/\b(\d{3,5})\s*[x×]\s*(\d{3,5})\b/);
 const sourceAspect=movie&&Object.keys(sizes).find(k=>movie.width*sizes[k][1]===movie.height*sizes[k][0]);
 const aspect=dim&&+dim[1]*5===+dim[2]*4&&b.aspect==='auto'&&!/\d\s*:\s*\d/.test(s)?'4:5':p.aspect||sourceAspect||'16:9';
 const preferred=movie&&Math.min(movie.width,movie.height)<1080?720:1080;
 const short=parseInt(b.resolution||s.match(/\b(\d{3,5}p)\b/)?.[1]||(dim?Math.min(+dim[1],+dim[2]):/\b4k\b/.test(s)?2160:preferred));
 const [aw,ah]=sizes[aspect]||[16,9],unit=short/Math.min(aw,ah);
 const width=2*Math.round(aw*unit/2),height=2*Math.round(ah*unit/2);
 const fps=b.fps??Number(digits(s)??30);
 const count=paired?selected.length*2:(opt.points?.length??Math.max(1,selected.length-1))+1;
 const duration=p.duration??Math.min(120,movie?Math.floor(movie.duration):Infinity,Math.max(8,4*(count+(opt.endcard?1:0))));
 const music=/\b(?:muzik|music)\b/;
 const excludedMusic=music.test(s)&&!music.test(requirements);
 const audio=opt.audio??(!p.muted&&!excludedMusic&&!/\b(?:muzik (?:olmasin|yok|istemiyorum|kullanma)|without music)\b/.test(s));
 if(![24,25,30,60].includes(fps))block('24, 25, 30 veya 60 fps seçin.','Choose 24, 25, 30 or 60 fps.');
 const frames=s.match(/\b(\d+)\s*(?:kare(?!\s*\/)|frames(?!\s+per))\b/)?.[1];
 if(frames!==undefined&&Number(frames)!==duration*fps)
  block('Toplam kare sayısı, süre ve kare hızı uyuşmuyor.','Total frame count, duration and frame rate do not agree.');
 if(![720,1080,2160].includes(short)||(dim&&!b.resolution&&b.aspect==='auto'&&(width!==+dim[1]||height!==+dim[2])))
  block('Desteklenen bir çözünürlük seçin.','Choose a supported resolution.');
 if(!sizes[aspect]||Math.max(width,height)>3840||p.format!=='mp4'||!Number.isInteger(duration)||duration<3)
  block('Tam saniye, MP4 ve desteklenen bir ekran oranı seçin.','Choose whole seconds, MP4 and a supported aspect ratio.');
 if(b.world!=='none'||b.base)block('Kilitli dünyayı korumak için hikâye akışını kullanın.','Keep locked artwork in the story workflow.');
 if(/\b(?:yazisiz|metinsiz|(?:yazi|metin) (?:olmasin|istemiyorum|kullanma)|(?:without|no) (?:on-screen )?(?:text|titles))\b/.test(s))
  block('Bu akış başlık kullanır. Yazısız çalışma için özel bir kompozisyon hazırlayın.','This workflow uses titles. Author a custom composition for a text-free film.');
 if(!tools().engines.hyperframes)block('Yerel HyperFrames, tarayıcı ve kodlayıcıları kontrol edin.','Check local HyperFrames, browser and encoders.');
 const sync=/\b(?:dudak senkron\w*|lip[ -]?sync)\b/.test(requirements);
 const wantsVoice=hasSpeech(requirements)||sync;
 if((hasActor(requirements)||sync)&&!pic)
  need('performance','Oyunculuk için performans ön kontrolü ve onaylı çekim gerekli.','Check performance requirements and provide approved footage.');
 if(custom&&!pic)
  need(/\b(cad|dxf|dwg|bim|ifc)\b/.test(requirements)?'cad':'cinema','3B planı ilgili yerel motorda hazırlayın ve çekimi bağlayın.','Prepare the 3D shot in the appropriate local engine and attach it.');
 if(/\b(?:parsel\w*|harita\w*|uydu\w*|kadastro\w*|drone|satellite|aerial|map|parcel|fotogercekci\w*|photorealis\w*|live action|gercek (?:cekim|goruntu)\w*|referans video\w*|footage)\b/.test(requirements)&&!pic)
  need('footage','İzinli, tam kadraj görüntüyü bağlayın. Konum ve sınır çizgileri kaynaktan gelmeli.','Supply authorized full-frame footage, including any required map boundaries.');
 if(wantsVoice&&!sourceAudio)need('voice','Kullanım izni olan kaydı dinleyip onaylayın veya sesli kaynak bağlayın.','Review and approve an authorized recording or attach source audio.');
 if(sourceAudio&&(!audio||!pic))block('Kaynak sesi için görüntü ve ses açık olmalı.','Source audio needs footage and sound enabled.');
 if(pic){
  mods.add('footage');
  if(movie)try{validateSource(movie,{duration,width,height,promo:{sourceAudio,language:b.language}})}
  catch(error){blockers.push(error.message)}
  suggestions.push(t('Kaynak haklarını, varsa parsel sınırlarını, yazı çakışmalarını ve sesi kontrol edin.','Check source rights, any map boundaries, existing titles and sound.'));
 }
 if((/\b(?:veri grafig\w*|sutun grafig\w*|bar chart|data chart|chart)\b/.test(s))&&!opt.values&&!opt.points?.some(x=>x.values))need('bars','Grafik için etiketli değerleri ekleyin.','Add labeled values for the chart.');
 const ranges=p.ranges;
 if(ranges.length&&ranges.length!==opt.points?.length)
  block('Zaman kodlu her sahneye bir metin girin.','Supply one copy point per timed scene.');
 const title=opt.title||p.title||opt.points?.[0].headline||notes[0]||shortSubject(b.prompt)||opt.brand;
 if(!title)block('Gösterilecek başlığı tırnak içinde yazın veya başlık alanını doldurun.','Quote a display title or supply a title field.');
 const headline=title||'',subtitle=opt.subtitle||'',brand=opt.brand||'',endcard=opt.endcard||'';
 // Resolve inferred kinds before copying the points. Authored kinds remain
 // exact even when the intro shifts their indices or the project is reopened.
 const spatial=!pic&&!custom&&(sketch||depth==='three'||(depth==='auto'&&building));
 const inferred=kind=>spatial&&diagram(kind)?kind+'3d':kind;
 const primary=pic?'footage':subject?.kind||'type';
 const point=x=>({...x,kind:x.kind??(x.values?'bars':pic?'footage':inferred(infer(x.headline+' '+x.detail)[0]?.kind||primary))});
 const intro={kind:inferred(primary),headline,detail:subtitle};
 let beats=opt.points?.map(point)??[];
 if(beats.length&&beats[0].headline===headline&&!beats[0].detail)beats[0].detail=subtitle;
 if(ranges.length){
  if(opt.values)block('Değerleri zaman kodlu grafik sahnesine ekleyin.','Attach chart data to a timed scene.');
  if(endcard&&beats.at(-1)?.headline!==endcard)block('Kapanışı son zaman kodlu sahneye yazın.','Include the closing line in the last timed scene.');
  if(endcard&&beats.at(-1)?.headline===endcard&&!opt.points.at(-1).kind)beats.at(-1).kind='close';
  if((opt.title||p.title||opt.subtitle)&&beats[0]?.headline!==headline)
   block('Başlığı ilk zaman kodlu sahneye ekleyin.','Include the title in the first timed scene.');
 }else{
  const chartOnly=opt.values&&!pic&&!beats.length&&!subject;
  if(!chartOnly&&(!beats.length||beats[0].headline!==headline))beats.unshift(intro);
  if(opt.values)beats.push({kind:'bars',headline,detail:subtitle,values:opt.values});
  if(!opt.points&&!pic&&selected.length){
   for(const topic of selected.slice(1)){
    const label=topic[b.language]?.[0]??t('Akış nasıl ilerler?','How does the flow progress?');
    beats.push({kind:inferred(topic.kind),headline:label,detail:''});
   }
   const slots=Math.floor(duration/(p.pace==='fast'?3:p.pace==='slow'?6:4))-(endcard?1:0);
   const target=paired?Math.floor(slots/2):slots;
   for(let i=1;i<4&&beats.length<target;i++)for(const topic of selected){
    const line=topic[b.language]?.[i];
    if(!line||beats.length>=target||beats.some(x=>x.headline===line))continue;
    beats.push({kind:inferred(topic.kind),headline:line,detail:t('Temsili çizim','Illustrative drawing')});
   }
   if(paired)beats=beats.flatMap(beat=>[beat,{...beat,kind:beat.kind+'3d'}]);
   if(sketch){
    if(beats.length>selected.length)beats.pop();
    beats=selected.flatMap(topic=>beats.filter(beat=>beat.kind===inferred(topic.kind)));
    beats[0]={...beats[0],headline:notes[0],detail:''};
    const grains=/\b(?:kum(?:dan|lu| tanecik\w*)?|sand|grains?)\b/.test(requirements);
    const label=grains?t('Kumdan bir eskiz','A sketch in sand'):t('Mimari eskiz','Architectural sketch');
    beats.unshift({...intro,headline:headline===notes[0]?label:headline,kind:subject.kind});
    mods.add('custom-transition');
    suggestions.push(t('Eskizden modele kesintisiz kamera geçişi için özel kompozisyon hazırla. Plan yalnızca sahne sırasını verir.',
     'Author the continuous camera transition from sketch to model in a custom composition. The plan specifies scene order only.'));
   }
  }
  if(endcard)beats.push({kind:'close',headline:endcard,detail:''});
 }
 const hasThree=beats.some(x=>model(x.kind)),hasFlat=beats.some(x=>diagram(x.kind));
 if(hasThree&&depth==='flat')block('2B isteğiyle 3B sahne seçimi çelişiyor.','A 3D scene conflicts with the flat drawing setting.');
 if(!custom&&(depth==='both'||depth==='mixed')&&(!hasThree||!hasFlat))
  block('Karşılaştırma için 2B ve 3B sahne türlerini ayrı ayrı seçin.','Select both 2D and 3D scene types for the comparison.');
 if(depth==='three'&&!hasThree&&!pic&&!custom&&!hasFlat)
  need('cinema','Bu 3B konu için özgün bir model veya çekim gerekli. Hazır teknik sahneler gün ışığı ve rüzgârı gösterir.','This 3D subject needs a model or footage. Built-in architectural scenes show daylight and wind.');
 if(depth==='three'&&!custom&&!hasThree&&hasFlat)
  suggestions.push(t('Sahne bazında seçtiğiniz 2B türler korundu.','Your explicit 2D scene selections were preserved.'));
 if(hasThree)mods.add('three');
 const {cuts,short:tooShort}=boundaries(beats,duration,fps,paired);
 if(beats.length>24)block('En fazla 24 sahne kullanın.','Use at most 24 scenes.');
 if(!ranges.length&&tooShort)block('Sahne sayısı için daha fazla okuma süresi gerekiyor.','Allow more reading time for these scenes.');
 if(!ranges.length&&!pic&&duration/beats.length>8)block('Tekrarı önlemek için daha fazla sahne metni girin veya süreyi kısaltın.','Add more scene copy or shorten the timeline to avoid repeating content.');
 const scenes=beats.map((x,i)=>{
  const start=ranges[i]?.start??cuts[i],end=ranges[i]?.end??cuts[i+1];
  mods.add(x.kind);
  if(x.kind==='footage'&&!pic)block('Bu sahne için bir çekim gerekli.','This scene needs approved footage.');
  if((end-start)*26+1e-6<(x.headline.length+x.detail.length))block('Sahne '+(i+1)+' için metni kısaltın veya süreyi uzatın.','Shorten the copy or extend scene '+(i+1)+'.');
  return {...x,start,end};
 });
 if(audio)mods.add(sourceAudio?'source-audio':'score');
 if(scenes.length&&scenes.every(x=>['type','close'].includes(x.kind)))
  suggestions.push(t('Bu planda hareketli yazı ve soyut çizgiler var. Ürünün kendisini göstermek için çekim veya özel çizim ekleyin.','This plan uses animated type and abstract lines. Add a shot or custom artwork to show the actual product.'));
 if(hasFlat||hasThree)suggestions.push(t('Yapıyı ve ışık veya akış yönünü inceleyin. Bu çizimler ölçüm ya da simülasyon sonucu içermez.','Check the geometry and light or flow direction. These illustrations contain no measured or simulated results.'));
 const concept=pic?t('Çekimi tam kadrajda tut, kısa metinleri görüntünün üzerine yerleştir.','Keep the shot full-frame with short on-screen copy.'):
  scenes.map(x=>x.headline).filter((line,i,lines)=>line&&line!==lines[i-1]).join(' → ');
 suggestions.push(t('Önce görüntüyü telefon boyutunda inceleyin, varsa sesi dinleyin.','Review at phone size and listen to the mix if present.'));
 const signature=omitView=>createHash('sha256').update(JSON.stringify([b.prompt,b.language,opt],
  omitView?(name,value)=>name==='cameraMove'||name==='environment'?undefined:value:null)).digest('hex').slice(0,10);
 const key=signature(false);
 // Visual adjustments to one shot must not reseed the rest of the project.
 const seedKey=opt.points?.some(point=>point.cameraMove||point.environment)?signature(true):key;
 let project=null;
 if(!blockers.length){
  try{
   const draft={id:'promo-'+key,title:headline,subtitle,brand,endcard,width,height,duration,fps,audio,
    engine:'hyperframes',background:opt.background??'#fbfbf7',ink:opt.ink??'#162320',accent:opt.accent??'#e4eb36',
    style:'wave',camera:'front',motion:opt.motion??(/\b(?:dinamik|dynamic)\b/.test(s)?'kinetic':{normal:'smooth',slow:'minimal',fast:'kinetic'}[p.pace]),
    seed:1+parseInt(seedKey,16)%999999,intensity:.65,memory:'',
    promo:{language:b.language,scenes,...(pic?{footage:pic,sourceAudio}:{})}};
   if(contrast(draft.background,draft.ink)<4.5)block('Yazı ve zemin kontrastını artırın.','Increase text contrast.');
   else project=validate(draft);
  }catch(err){blockers.push(err.message)}
 }
 return {mode:'promo',status:blockers.length?'blocked':'ready',blockers:[...new Set(blockers)],modules:[...mods],concept,suggestions,
  project,format:'mp4',humanReviewRequired:true,rendered:false};
}
