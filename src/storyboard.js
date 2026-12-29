// Pure local planning. No credentials, network calls, provider settings or UI state.
import {clean,interpret,silentAudio,unquoted} from './intent.js';
import {positiveDirection,hasSpeech} from './direction-cues.js';
import {requestsBlackCut} from './black-cut.js';

const totalParts=(n,parts,i)=>Math.floor(n/parts)+(i<n%parts?1:0);
const fail=message=>{throw Error(message)};
const trimLabel=text=>text.replace(/^[\s:|–—\-\])#*·,;.]+/,'').replace(/[\s[(#*]+$/,'').trim();

// Delivery instructions are part of the saved document, not another scene
// or a request to render every checklist item in the closing shot.
function notesStart(source,after){
 if(after===undefined)return source.length;
 for(const line of source.matchAll(/^[^\r\n]+/gm)){
  if(line.index<=after||line[0].length>120)continue;
  const heading=clean(line[0]).trim().replace(/^(?:[#*>-]+\s*)?(?:\d{1,3}[.)]\s+)?/,'');
  if(/^(?:insan gercekciligi(?:\s*[-–—]\s*en yuksek oncelik)?|human realism|sinematografi|cinematography|visual quality|visual style|physics|sound design|audio design|production (?:notes|instructions)|output settings|technical (?:delivery|requirements|specs|specifications)|delivery requirements|deliverables|constraints|quality control|negative prompt|notes|gorsel kalite|gorsel stil|fizik|ses tasarimi|yapim notlari|uretim talimatlari|teknik (?:teslim|gereksinimler|ozellikler)|cikti ayarlari|teslim edilecekler|teslimat|kisitlar|kalite kontrolu?|notlar|(?:kesinlikle )?istemedigim sonuclar)\b(?:\s+(?:and|ve|&)\s+[^.:]+)?[:*]*$/.test(heading)){
   return line.index;
  }
 }
 return source.length;
}

// In a conversational brief, a shot can be followed by film-wide notes
// on the same line. Move only complete, recognizable trailing instructions.
// Mask quotes for boundary detection but keep the author's original text.
function splitNotes(description){
 const boundaries=[...unquoted(description).matchAll(/(?<=[.!?;])\s|\r?\n/g)].map(m=>m.index);
 const action=[],notes=[];
 let start=0;
 for(const end of [...boundaries,description.length]){
  const original=description.slice(start,end);
  const sentence=clean(original).trim().replace(/[.!?;]+$/,'').replace(/\s+/g,' ');
  const sync=/^(?:(?:turkce )?dudak senkronu(?: istiyorum| olsun| gerekli)?|(?:use |i want )?(?:turkish )?lip[ -]?sync)$/.test(sentence);
  const continuity=/^(?:(?:oyuncularin|karakterlerin) yuzleri ayni (?:kalsin|olsun|kalmali)|keep (?:the )?(?:actors['’]? )?faces consistent)$/.test(sentence);
  const delivery=/^(?:(?:once )?her (?:cekimde|planda|sahnede) .+ kontrol et|model indirme|do not download (?:any )?models)$/.test(sentence);
  if(start&&(sync||continuity||delivery))notes.push(original);
  else action.push(original);
  start=end;
 }
 return {description:action.join('').trim(),notes:notes.join('').trim()};
}

// Make room for heading-only shots between the timed shots. Keep source offsets
// through parsing so numbers in dialogue and the text of the shots survive.
function labels(source,ranges){
 const candidates=[];
 const headings=/(?:\b(?:scene|shot|sahne|plan)[ \t]*#?[ \t]*(\d{1,3})\b|(?:^|(?<=[;:])[ \t]+)[ \t]*(?:[-#*>]+[ \t]*)?(\d{1,3})[.)][ \t]*(sahne\b|plan\b|scene\b|shot\b)?)/gim;
 for(const m of unquoted(source).matchAll(headings)){
  const before=source.slice(Math.max(0,m.index-50),m.index);
  // A reference to "the coat from shot 1" is not a new scene.
  if(m[1]&&/\b(?:from|in|to|after|before|as|like|of|match|repeat|same as|see|onceki|ayni)\s*$/i.test(clean(before)))continue;
  if(m[1]&&/^['’](?:de|da|den|dan|in|nin|te|ta)/i.test(source.slice(m.index+m[0].length)))continue;
  if(m[2]&&/\d/.test(source[m.index+m[0].length]??'')&&!/\s$/.test(m[0]))continue;
  if(ranges.some(r=>m.index<r.until&&m.index+m[0].length>r.at))continue;
  candidates.push({at:m.index,until:m.index+m[0].length,named:!!(m[1]||m[3])});
 }
 // Explicit shot labels take precedence over numbered sections, asset lists
 // and checklists. Bare numbering still works for a simple numbered script.
 const named=candidates.filter(m=>m.named);
 const start=named[0]?.at??ranges[0]?.at??candidates[0]?.at;
 const end=notesStart(source,Math.min(named[0]?.at??Infinity,ranges[0]?.at??Infinity,start??0));
 const notes=[];
 const headedNotes=source.slice(end).trim();
 source=source.slice(0,end).replace(/(?:\r?\n[ \t]*[━─=_*-]{3,}[ \t]*)+\s*$/,'');
 ranges=ranges.filter(r=>r.at<end);
 const explicit=candidates.filter(m=>m.at<end&&(m.named||
  ranges.some(r=>r.at>=m.until&&!/[\r\n]/.test(source.slice(m.until,r.at)))));
 // E.g. "1. Arrival (0–5s) / 2. Ride / 3. Exit (10–15s)".
 const numberedOnly=!named.some(n=>n.at<end)&&!ranges.length;
 const markers=candidates.filter(m=>m.at<end&&(numberedOnly||
  (m.at>=explicit[0]?.at&&m.at<=explicit.at(-1)?.at)));
 // One heading and its time code constitute one scene, in either order.
 for(const r of ranges){
  const before=markers.findLast(m=>m.until<=r.at);
  const after=markers.find(m=>m.at>=r.until);
  if(before&&!before.range&&!/[\r\n]/.test(source.slice(before.until,r.at).trim())){
   before.range=r;
  }else if(after&&!after.range&&/^[\t *:\])–—-]*$/.test(source.slice(r.until,after.at))){
   after.at=r.at;after.range=r;
  }else markers.push({at:r.at,until:r.until,range:r});
 }
 markers.sort((a,b)=>a.at-b.at);
 const shots=markers.map(({until,range},i)=>{
  const end=markers[i+1]?.at??source.length;
  const body=range&&range.at>=until?
   [source.slice(until,range.at).replace(/[\s[(|]+$/,''),source.slice(range.until,end).replace(/^[\])]+/,'').trim()].filter(Boolean).join(' '):
   source.slice(until,end);
  const split=splitNotes(trimLabel(body));
  if(split.notes)notes.push(split.notes);
  return {description:split.description,range};
 });
 if(headedNotes)notes.push(headedNotes);
 const productionNotes=notes.join('\n');
 return {context:markers.length?source.slice(0,markers[0].at).replace(/[\s[(#*]+$/,''):'',shots,productionNotes};
}

function divide(text,count){
 if(count===1)return [text];
 const result=[];
 for(let n=count;n>1;n--){
  const target=Math.ceil(text.length/n);
  // Prefer paragraph and sentence boundaries near the desired split.
  const low=Math.floor(target*.7),high=Math.ceil(target*1.25);
  let cut=target;
  for(const boundary of [/\n+/g,/[.!?;]\s+/g,/\s+/g]){
   const choices=[...text.slice(low,high).matchAll(boundary)].map(m=>low+m.index+m[0].length);
   if(choices.length){cut=choices.reduce((a,b)=>Math.abs(a-target)<Math.abs(b-target)?a:b);break}
  }
  if(/[\uD800-\uDBFF]/.test(text[cut-1]))cut++;
  result.push(text.slice(0,cut).trim());
  text=text.slice(cut);
 }
 result.push(text.trim());
 return result;
}

function layout(source,p,t,warnings,manual,fps){
 if(p.ranges.length>40)fail(t('Bir planda en fazla 40 sahne olabilir.','Plan at most 40 scenes at a time.'));
 const {shots,context,productionNotes}=labels(source,p.ranges);
 const requested=p.s.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)[ \t-]*((?:esit(?: sureli)?|equal(?:[ -]length| duration)?)[ \t-]+)?(?:sahne(?:ye|lik)?|plan(?:a|lik)?|cekim(?:e|lik)?|scenes?|shots?)\b/);
 const writtenCount=requested?.[1];
 const equal=!!requested?.[2]||/\b(?:esit (?:sure\w*|uzunluk\w*|bol|ayir)|sure(?:ler|leri)? esit|equal (?:durations?|lengths?|time)|(?:split|divide\w*|distribute\w*) (?:equally|evenly)|(?:equally|evenly) (?:split|divide\w*|timed))\b/.test(p.s);
 const count=Number(({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
  bir:1,iki:2,uc:3,dort:4,bes:5,alti:6,yedi:7,sekiz:8,dokuz:9,on:10})[writtenCount]??writtenCount);
 const lastTimed=shots.findLastIndex(s=>s.range);
 const untimedTail=shots.length-1-lastTimed;
 const duration=!manual&&p.declared==null&&p.duration===p.ranges.at(-1)?.end&&lastTimed>=0&&untimedTail?
  p.duration+untimedTail*5:p.duration??(shots.length?shots.length*5:count?count*5:Math.max(8,Math.ceil(source.length/3200)*4));
 if(!Number.isInteger(duration)||duration<3||duration>120)fail(t('Toplam süre 3–120 arasında tam saniye olmalı.','Use a whole duration of 3–120 seconds.'));
 if(count===0||count>40||shots.length>40)fail(t('Bir planda en fazla 40 sahne olabilir.','Plan at most 40 scenes at a time.'));
 if(count&&shots.length&&count!==shots.length){
  const room=duration-(shots[lastTimed]?.range.end??0);
  if(count>shots.length&&room>=(count-1-lastTimed)){
   warnings.push(t('Eksik sahneler için devam planları önerildi.','Continuation shots were inferred for missing scenes.'));
   while(shots.length<count)shots.push({description:t('Önceki hareketi sürdür ve kesme eksenini koru.','Continue the action across the cut without changing axis.')});
  }else warnings.push(t('Sahne sayısı ile başlıklar farklı. Başlıklar esas alındı.','The scene count differs from the headings. The plan follows the headings.'));
 }
 if(!shots.length){
  const scenes=count||Math.max(duration>15?Math.round(duration/5):1,Math.ceil(source.length/3600));
  // A single idea may need several shots. Do not chop short sentences into words.
  const body=productionNotes?source.slice(0,source.lastIndexOf(productionNotes)).trim():source;
  const text=scenes>1&&body.length<scenes*36?[body]:divide(body,scenes);
  for(let i=0;i<scenes;i++)shots.push({description:text[i]||body});
  if(scenes>1)warnings.push(t('Sahne sınırları önerildi. Üretimden önce akışı gözden geçir.','Shot boundaries are inferred. Check the sequence before generating.'));
 }
 // Resolve each boundary on the delivery clock. Rounding the length of
 // every shot separately would cause drift at the end of a sequence.
 const frame=at=>{
  const raw=at*fps,n=Math.round(raw);
  if(Math.abs(raw-n)>1e-6)warnings.push(t('Kesme zamanları en yakın kareye hizalandı.','Cut times were aligned to the nearest frame.'));
  return n;
 };
 // For equal shots round cumulative cuts, so an indivisible remainder
 // never shifts a cut more than half a frame. Keep ordinary inferred cuts
 // on whole seconds when possible.
 const part=(span,n,i)=>equal?Math.round(span*(i+1)/n)-Math.round(span*i/n):
  span%fps===0?totalParts(span/fps,n,i)*fps:totalParts(span,n,i);
 const result=[];
 let cursor=0,pending=[];
 function add(description,span){
  if(span<fps)fail(t('Her sahne en az 1 saniye sürmeli. Zaman kodlarını kontrol et.','Each scene needs at least 1 second. Check the time codes.'));
  const pieces=Math.ceil(span/(15*fps));
  const content=description.length<36*pieces?[description]:divide(description,pieces);
  for(let i=0;i<pieces;i++){
   const length=part(span,pieces,i);
   result.push({index:result.length+1,firstFrame:cursor,endFrameExclusive:cursor+length,
    start:cursor/fps,end:(cursor+length)/fps,duration:length/fps,description:content[i]||description});
   cursor+=length;
  }
  if(pieces>1)warnings.push(t('15 saniyeden uzun sahne birden fazla klibe ayrıldı.','A scene over 15 seconds was divided into clips.'));
 }
 function fill(end){
  const span=end-cursor;
  if(span<0)fail(t('Zaman aralıkları çakışıyor veya toplam süreyi aşıyor.','Time ranges overlap or exceed the total duration.'));
  if(!pending.length&&span){
   const gap=cursor/fps+'–'+end/fps;
   warnings.push(t(gap+' sn için eksik geçiş önerildi.', 'An unmarked section at '+gap+' s was filled in.'));
   pending.push(result.length?t('Önceki planın hareketini sürdür. ','Continue the previous action. ')+result.at(-1).description:
    t('İlk plan öncesinde mekânı tanıt. ','Establish the location before the first shot. ')+shots[0].description);
  }
  pending.forEach((body,i)=>add(body,part(span,pending.length,i)));
  pending=[];
 }
 let previousEnd=0;
 for(const {range,description} of shots){
  if(!description)warnings.push(t('Boş sahneye genel yönerge uygulandı.','A scene has no description and uses a suggested action.'));
  const body=description||t('Mevcut hareketi aynı eksende sürdür.','Continue the action on the same axis.');
  if(!range){pending.push(body);continue}
  if(range.start<previousEnd||range.end>duration)fail(t('Zaman aralıkları çakışıyor veya toplam süreyi aşıyor.','Time ranges overlap or exceed the total duration.'));
  previousEnd=range.end;
  const first=frame(range.start);
  fill(first);
  add(body,frame(range.end)-first);
 }
 fill(duration*fps);
 if(result.length>40)fail(t('Bir planda en fazla 40 sahne olabilir.','Plan at most 40 scenes at a time.'));
 return {duration,context,productionNotes,shots:result};
}

// Each beat provides a camera move, lighting cue, compositing/physics cue,
// sound cue and a cut point. More specific moves in the brief take precedence.
function beat(text,index,last,t){
 // Prefer the outcome of a compound action over incidental background events.
 // A rescue can contain a collapse, a dive a jump, and a reunion a flight.
 const impact=/\b(?:explosi|explod|blast\b|patla)/.test(text);
 const airborne=/\b(?:free[ -]?fall|skydiv|plummet|flies\b|flying\b|flight\b|airborne|mid[ -]?air|dives?\b|diving\b|glid(?:e|ing)|soars?\b|wings?\b|serbest dus|dususe|bas asagi|ucus|ucarak|ucuy|ucar\b|havada|dalis|kanat|suzul)/.test(text);
 const touch=/\b(?:taps?\b|tapping|dokun|tiklat)/.test(text);
 const reply=/\b(?:beeps?|chimes?|tones?\b|chirps?|electronic|elektronik|bip\b|yanit|karsilik)/.test(text);
 const wake=/\b(?:restarts?|reactivat|reawak|wakes?\b|reignit|reli(?:ght|t)|comes? back|back on|again\b|yeniden|tekrar|canlan|uyan)/.test(text);
 if(wake&&/\b(?:eye\b|optic|indicator|led\b|goz|optik|gosterge)/.test(text))return [
  'recovery',t('Yaşam belirtisi','Sign of life'),
  t('Gözü kadrajda tut. Tepkiyi gördükten sonra çevreye açıl.','Hold the eye in frame. Widen only after the response registers.'),
  t('Işık geri gelirken yalnızca yakın yüzeylerin yansımasını artır.','As light returns, lift reflections only on nearby surfaces.'),
  t('Gözdeki ilk hareketi ve çevresindeki yansımayı eşleştir. Önceki hasarı koru.','Match the first movement in the eye to its reflection. Retain earlier damage.'),
  reply?t('Kısa bir duraklamadan sonra ilk sinyalin ritmini ve perdesini tekrarla.','Pause briefly, then repeat the rhythm and pitch of the first signal.'):
   t('Ortamı kıs. Tepki okununca eski düzeyine getir.','Dip the ambience, then restore it once the response reads.'),
  t('Tepkinin ardından uzaklaşan silueti izle.','Hold the receding silhouette after the response.')];
 if(touch&&reply&&!impact)return [
  'exchange',t('İlk işaret','First signal'),
  t('Yaklaşırken eli ve temas noktasını aynı kadraja al. Yanıtı görmeye zaman bırak.','Approach with hand and contact point in one frame. Hold for the reply.'),
  t('Parmakların siluetini temas yüzeyinden ayır.','Separate the fingertips from the contact surface with a rim light.'),
  t('Dokunuşta eli yüzeyde durdur. Karşı hareketi temasın ardından başlat.','Stop the hand at the surface and start the response after contact.'),
  t('Dokunuş ve yanıtı aynı ritimde eşleştir. Tekrar için aralığı kaydet.','Echo the tap rhythm in the reply and retain the spacing for a reprise.'),
  t('Yanıt bitince bakış yönünü koru.','Keep the eyeline after the reply.')];
 if(!impact&&!airborne&&/\b(?:saril|kucakla|embrac|hug(?:s|ged|ging)?\b)/.test(text))return [
  'embrace',t('Kucaklaşma','Embrace'),
  t('İki yüzü ve kolları aynı planda tut. Temastan sonra yavaşça geri çekil.','Keep both faces and arms in the two-shot. Ease back after contact.'),
  t('Üst üste gelen omuzları yumuşak bir kenar ışığıyla ayır.','Separate the overlapping shoulders with a soft edge light.'),
  t('Ağırlık aktarımını ayaklardan başlat. Eller sırtla temas ettiğinde parmakların yüzeye girmediğini kontrol et.','Shift weight from the feet. Check that fingers stay on the back at contact.'),
  t('Kumaş sürtünmesini ilk temasa bağla.','Cue cloth movement at first contact.'),
  t('Son pozda nefesin tamamlanmasını bekle.','Let the breath finish in the closing pose.')];
 if(!impact&&!airborne&&/\b(?:goz goze|eye contact|eyes meet|lock eyes)/.test(text))return [
  'eyeline',t('Göz göze','Meeting eyes'),
  t('Bakış eksenini aşmadan yaklaşmayı izle. Gözler buluştuğunda kamerayı durdur.','Track the approach on one side of the axis. Settle when the eyes meet.'),
  t('Gözlerdeki ışığın yönünü koru.','Match catchlight direction.'),
  t('Adımın yavaşlayışını ve zemine teması eşleştir. Bakışları karşılıklı hizala.','Match footfall to deceleration and align reciprocal eyelines.'),
  t('Son adımın ardından ortama yer aç.','Leave room for ambience after the last step.'),
  t('Sonraki planda göz yüksekliğini koru.','Preserve eye height in the reverse angle.')];
 if(!impact&&!airborne&&/\b(?:gulums|dudag|dudak|tears? well|lips? tremble|smiles?\b|whispers?|fisilda)/.test(text))return [
  'performance',t('Yüzdeki tepki','Reaction'),
  t('Bakışa odaklan. Yaklaşmayı ifade değişmeden hemen önce bitir.','Focus on the eyeline. Settle just before the expression changes.'),
  t('Işığı ten dokusunu koruyacak açıdan yumuşat.','Soften the key while retaining skin texture.'),
  t('Göz, çene ve dudak hareketlerini ayrı zamanla. Diş ve dudak temasını kare kare kontrol et.','Offset eye, jaw and lip motion. Inspect lip and teeth contact frame by frame.'),
  t('Repliği nefese göre yerleştir, son heceyi kesme.','Place the line against the breath. Let the last syllable finish.'),
  t('Tepki okununca kes.','Cut once the reaction reads.')];
 const missed=/\b(?:miss(?:es|ed|ing)?\b|fails? to catch|kacir|yakalayama)/.test(text);
 if(!missed&&/\b(?:rescu|catch(?:es|ing)?\b|caught\b|grab(?:s|bed|bing)?\b|kurtar|yakala|kavra)/.test(text)
   &&/\b(?:reach|hand|arm[s]?\b|wrist|match\w* (?:their )?(?:speed|velocit)|uzat|kolu|elini|bileg|esitle)/.test(text))return [
  'rescue',t('Kavrama','Catch'),
  t('İki özneyi aynı eksende izle. Eller birleşirken aradaki boşluğu kadrajın merkezine al.','Track both subjects on one axis. Center the gap as their hands meet.'),
  impact?t('Parlamayı arkada tut, öndeki ellerin konturunu koru.','Keep the flash behind the hands and preserve their outlines.'):
   t('Temas noktasını arka plandan ayır.','Separate the point of contact from the background.'),
  t('Yaklaşırken hız farkını azalt. Kavramada iki eli aynı noktaya bağla, yükü kollara kademeli aktar.','Reduce relative speed on approach. Lock the hands together at contact and transfer load through the arms gradually.'),
  impact?t('Uzaktaki darbeyi ışığın ardından duyur. Kavrama sesine yer aç.','Delay the distant impact after the light. Make room for the sound of contact.'):
   t('Kavrama sesini ilk temas karesine bağla.','Sync the grip to the first frame of contact.'),
  t('Kesmede tutuşu ve ortak hareket yönünü koru.','Match the grip and shared motion across the cut.')];
 if(airborne&&/\b(?:pull[ -]?out|levels? (?:out|off)|level flight|skim\w*|horizontal flight|yatay ucus|dalis[t]?an cik|su seviyes|su yuzey|su ustu)/.test(text))return [
  'pullout',t('Yataya geçiş','Level out'),
  t('Dönüşten önce ufku göster. Yüzeye yaklaşırken kamera yüksekliğini kademeli azalt.','Reveal the horizon before the turn. Lower the camera gradually on approach.'),
  t('Sisin çıkışında pozlamayı yumuşat, yüzeydeki ışık yönünü koru.','Ease exposure out of haze and maintain light direction on the surface.'),
  t('Dalışı yatay uçuşa teğet bir yayla bağla. Dönüş yarıçapını hız ve ivmeye göre kontrol et.','Join the dive to level flight on a tangent arc. Check turn radius against speed and acceleration.'),
  t('Yaklaşmada motor perdesini yükselt, geçişten sonra düşür.','Raise engine pitch on approach and lower it after the pass.'),
  t('Yatay hız ve ufuk çizgisini kesmede eşleştir.','Match level speed and horizon across the cut.')];
 if(airborne&&/\b(?:wings?|kanat|thruster|motor|jet|propulsi)/.test(text)&&!impact)return [
  'flight',t('Uçuş','Flight'),
  t('İzlerken dönüş öncesi ve sonrasında hedefi kadraja al. Hareket yönünde boşluk bırak.','Keep the target in view before and after the turn. Leave lead room.'),
  t('Yatışta ışık yönünü dünyaya sabitle, yansımayı gövdeyle döndür.','Keep light fixed in world space and rotate highlights through the bank.'),
  t('Kanat köklerini gövdeye bağla. İtkiyi kademeli artır, dönüşe yatışla gir.','Anchor wing roots to the body. Ramp up thrust and bank into the turn.'),
  t('Kilit sesini açılmanın sonuna bağla. Motor perdesini ivmeyle değiştir.','Time the latch to full extension. Vary engine pitch with acceleration.'),
  t('Hedefe kalan mesafeyi ve hareket eksenini koru.','Preserve distance to the target and the line of travel.')];
 if(airborne&&!impact)return [
  'descent',t('Havada hareket','Airborne motion'),
  /visor|vizor|reflect|yansi/.test(text)?
   t('Yansımadaki hareket yönünü bir sonraki takip hareketine bağla.','Match the direction in the reflection to the following tracking move.'):
   t('Özneyi hareket ekseninde izle, uzaktaki sabit bir noktayı kadrajda tut.','Follow the line of travel with a distant landmark in frame.'),
  t('Gövde dönerken ana ışığı aynı dünya yönünde tut.','Keep the key light in the same world direction as the body turns.'),
  t('İlk hızdan devam et. Yerçekimi ve hava direnciyle hızı değiştir, dönüşte açısal sürekliliği koru.','Carry initial velocity forward. Integrate gravity and drag while preserving angular motion through turns.'),
  /kalp atis|heartbeat|heart beat/.test(text)?
   t('Rüzgârı kısa süre süz, kalp atışını öne al. Dalışta rüzgârı geri getir.','Filter the wind briefly to reveal the heartbeat. Restore airflow in the dive.'):
   t('Rüzgârın düzeyini göreli hıza bağla.','Match wind intensity to relative speed.'),
  t('Hız ve yönü kesme boyunca koru.','Match velocity and direction through the cut.')];
 if(/\b(?:leap|jump|atlay|atlar|sicra)/.test(text)&&!/damla\w* .{0,35}sicra|su sicra/.test(text))return [
  'leap',t('Atlayış','Leap'),
  t('Kalkıştan inişe tüm bedeni yandan izle.','Track the full body side-on from takeoff to landing.'),
  t('Arka ışıkla silueti zeminden ayır.','Separate the silhouette from the ground with rim light.'),
  t('Ağırlık merkezini tek bir kavis boyunca taşı. Ayakları zemine sabitle.','Keep the center of mass on one arc. Plant feet at contact.'),
  t('Nefesi yükselt, inişte kısa temas sesi ver.','Bring up breath and land on a short contact sound.'),
  t('İnişten sonra ağırlığın oturmasını bekle.','Hold for the weight to settle after landing.')];
 if(/collaps|\bcok(?:us|er|en|tu|me|uy)|yikil|crumbles?|gives way/.test(text)&&!impact)return [
  'collapse',t('Çöküş','Collapse'),
  t('Geniş planda iki sabit uç ile düşen kısmı birlikte tut.','Frame the falling span between two fixed landmarks in a wide shot.'),
  t('Tozu yandan aydınlat, silueti koru.','Side-light drifting dust without obscuring the silhouette.'),
  t('Temas kaybından sonra parçaları düşür. Toz görüntüsü geriden gelsin.','Animate loss of contact, falling fragments and a trailing dust layer in sequence.'),
  t('Gerilme sesinden gecikmeli yankıya geç.','Let structural creaks give way to a delayed echo.'),
  t('Boşluğu ve kalan kenarı göster.','End on the gap and remaining edge.')];
 if(impact)return [
  'impact',t('Darbe ve yankı','Impact and aftershock'),
  t('Geniş kadrajı koru. Görsel darbeyi kısa bir kamera sarsıntısı izlesin.','Hold a wide frame. Follow the visual impact with a short camera jolt.'),
  t('Işık darbesini yüzey yansımalarına taşı, parlak alanlarda detayı koru.','Match reflected flash to the surrounding surfaces while retaining highlight detail.'),
  t('Parlama, parçacık ve duman katmanlarına farklı sönüm hızları ver.','Composite flash, particles and smoke with separate decay rates.'),
  t('Işıktan sonra bas vurgusu ekle ve yankıyı kıs.','Delay the bass accent until after the flash, then taper the echo.'),
  missed?t('El ile hedef arasındaki boşluğu göster. Düşüş yönünü koru.','Show the gap between the hand and the target. Match the direction of the fall.'):
   t('Dumanın sürüklenme yönünü sabitle.','Establish the drift direction of the smoke.')];
 if(/escape|flee|sprint|\brun(?:s|ning)?\b|\bkacis|\bkac[am]|kosu|kosar/.test(text))return [
  'chase',t('Kaçış','Escape'),
  t('Omuz hizasında paralel takip et, hareket yönünde boşluk bırak.','Track parallel at shoulder height, leaving lead room.'),
  t('Geçilen ışık kaynaklarını kıyafet üzerinde sırayla yansıt.','Sweep passing practical lights across the costume in sequence.'),
  t('Adım ve zemin temasını eşleştir. Temas anında kayma olmasın.','Match stride to footfall and keep the planted foot from sliding.'),
  t('Adımları nefes ve malzeme sesiyle eşleştir.','Sync footsteps with breath and fabric movement.'),
  t('Sonraki adıma geçerken kes.','Cut on the next stride.')];
 if(/glow|shimmer|mysterious light|strange light|light (?:appears|emerges)|gizemli isik|isik belir|paril/.test(text))return [
  'reveal',t('Işık beliriyor','Light emerges'),
  t('Yansımadan ışık kaynağına netlik aktar.','Rack focus from a reflection to the light source.'),
  t('Ortamı sabit tutup yalnızca yerel parlamayı artır.','Raise only the local glow against constant ambient exposure.'),
  t('Hale büyürken örtülü yüzeyleri maskeyle koru.','Occlude the expanding halo behind foreground objects.'),
  t('Parlamayla birlikte tek bir ince ton yükselt.','Bring in one high tone with the glow.'),
  t('Işığın en parlak hâlinde kısa süre bekle.','Pause at peak brightness.')];
 if(/interview|roportaj|konusma|speaks?|dialog/.test(text))return [
  'interview',t('Konuşma','Dialogue'),
  t('Göz hizasında orta yakın plan kur, bakış eksenini koru.','Use an eye-level medium close-up, holding the eyeline.'),
  t('Yumuşak yan ışıkla gözlerdeki parıltıyı koru.','Keep catchlights with a soft side key.'),
  t('Yüz dokusunu ve doğal mimikleri koru.','Retain natural facial detail and expression.'),
  t('Konuşmaya öncelik ver ve oda tonunu sürdür.','Prioritize speech over continuous room tone.'),
  t('Cümlenin sonunda bir nefes bekle.','Hold a breath after the last line.')];
 if(/\b(?:makro|macro)\b/.test(text))return [
  'macro',t('Makro ayrıntı','Macro detail'),
  t('Makro çekimde netliği ana ayrıntıya kilitle.','Hold macro focus on the key detail.'),
  t('Yansımaları ışık kaynağı ve kamera açısıyla birlikte izle.','Track reflections with the light source and viewing angle.'),
  t('Yüzey dokusunun hareket boyunca nesneye bağlı kaldığını denetle.','Check that the surface texture stays attached through the movement.'),
  t('Nesnenin sesini yakına al, ortamı arkada tut.','Bring the object sound close, with ambience behind it.'),
  t('Ayrıntının son konumunu sonraki plana taşı.','Carry the detail’s final position into the next shot.')];
 if(/\b(?:su(?:ya|yun)?\s+(?:birikinti|sicra)|suda\s+sicra|puddle|splash|water\s+splash)/.test(text)&&
   /\b(?:carp|sicra|dus|splash|hits?\b|strik)/.test(text))return [
  'splash',t('Suya temas','Water contact'),
  t('Temas noktasını ve sıçramanın tepe noktasını kadrajda tut.','Frame both the point of contact and the crest of the splash.'),
  t('Damlaların kenarlarını mevcut ışıkla belirginleştir.','Pick out droplet edges with the existing light.'),
  t('Su yüzeyine temastan sonra damlaları yükselt. Dalgaları çarpma noktasından yay.','Lift droplets after surface contact. Spread ripples from the collision point.'),
  t('Su sesini temas karesine bağla.','Sync the splash to the contact frame.'),
  t('Dalgaların yayılma yönünü koru.','Maintain the direction of the ripples.')];
 if(/product|urun|packag|ambalaj|watch\b|perfume|parfum/.test(text))return [
  'product',t('Ürün detayı','Product detail'),
  t('Dar açıyla kenardan etikete kay.','Slide from the edge to the label on a long lens.'),
  t('Kontur boyunca dar bir ışık şeridi gezdir.','Sweep a narrow reflection along the contour.'),
  t('Etiketi ve yüzey dokusunu sabit tut.','Keep the lettering and surface texture stable.'),
  t('Hareketi kısa bir malzeme sesiyle vurgula.','Accent the movement with a brief material sound.'),
  t('Net ve sabit ürün görünümünde dur.','Settle on a sharp product view.')];
 if(/logo|typograph|tipografi|motion graphic|grafik|title card|baslik/.test(text))return [
  'graphics',t('Grafik geçiş','Graphic reveal'),
  t('Sabit kadrajda tek bir hizalama çizgisi kullan.','Lock the camera and animate around a single alignment grid.'),
  t('Metin ile zemin arasındaki kontrastı koru.','Maintain foreground contrast throughout.'),
  t('Katmanları kademeli aç, harf biçimlerini değiştirme.','Stagger the layer masks without distorting glyphs.'),
  t('Vurguyu ana öğenin duruşuna bağla.','Place a single accent as the primary element settles.'),
  t('Metni okunacak kadar sabit tut.','Hold for a comfortable read.')];
 if(/wildlife|nature|forest|dog[ağ]|orman|kuslar|bird|hayvan|animal|ocean|deniz|landscape/.test(text))return [
  'nature',t('Doğal hareket','Natural motion'),
  t('Uzaktan gözlemle, ön planda doğal bir çerçeve bırak.','Observe from a distance with a natural foreground frame.'),
  t('Gökyüzünün doğal parlaklık geçişini koru.','Retain the natural gradient in the sky.'),
  t('Rüzgâr yönünü ve gölge hareketini eşleştir.','Match the wind across surfaces and moving shadows.'),
  t('Mekânın doğal sesini öne al.','Let ambient field sound lead.'),
  t('Hareketin kadrajdan çıkmasına izin ver.','Allow movement to exit the frame.')];
 if(/approach|base\b|station|establish|yaklas|uss|istasyon|kent|sehir|city|architecture|mimari/.test(text)||index===1)return [
  'establish',t('Mekânı kur','Establish the space'),
  t('Geniş plandan yavaşça ilerle, ufku sabit tut.','Push in slowly from a wide view, keeping the horizon level.'),
  t('Arka planı yan ışıkla ön plandan ayır.','Use side light to separate foreground from background.'),
  t('Yakın ve uzak katmanlarda ölçeğe göre paralaks oluştur.','Use scale-appropriate parallax between near and far layers.'),
  t('Mekânın ambiyansını kur, yaklaşırken ayrıntıları yükselt.','Establish ambience, bringing out detail on approach.'),
  t('Son karede bir mekân işareti bırak.','Hold a landmark in the last frame.')];
 if(last)return [
  'finish',t('Kapanış','Resolution'),
  t('Hareketi yavaşlatıp sabit bir son kadraja ulaş.','Ease the camera into a locked final frame.'),
  t('Ana ışığın yönünü koruyup gölge geçişini yumuşat.','Maintain key direction and soften shadow edges.'),
  t('Hareketin doğal olarak durmasını bekle.','Let residual motion decay naturally.'),
  t('Ortam sesini yumuşakça kapat.','Fade the ambience gradually.'),
  t('Son görüntüyü sabit tut.','Hold the final image.')];
 return [
  'detail',t('Hareket detayı','Action detail'),
  t('Orta plandan ana ayrıntıya netlik aktar.','Rack focus from the midground to the main detail.'),
  t('Ana ayrıntıyı mevcut ışığın yansımasıyla vurgula.','Pick out the detail with bounced available light.'),
  t('Temas gölgelerini nesnelerle birlikte hareket ettir.','Track contact shadows with moving objects.'),
  t('Öne çıkan hareketin sesini eşleştir.','Sync the sound of the foreground action.'),
  t('Hareketin devamında kes.','Cut through the action.')];
}

// A single focal length is safe for a downstream camera. Keep zoom ranges
// as text, and don't infer optics from unrelated dimensions in the brief.
function lens(text){
 const matches=text.matchAll(/\b(\d{1,4}(?:[.,]\d+)?)(?:\s*[–—-]\s*(\d{1,4}))?\s*mm\b/g);
 for(const m of matches){
  const before=text.slice(0,m.index).trimEnd(),after=text.slice(m.index+m[0].length);
  if(!/(?:lens|focal length|odak uzakligi|camera|kamera|optik)\s*[:=]?$/i.test(before)&&
    !/^\s*(?:lens|wide|close|macro|tracking|dynam|genis|yakin|dinamik|sinematik|takip|makro|tele|anamorph|anamorf|uzak|orta|prime|cinematic|shot|plan|camera|kamera)\b/.test(after)&&
    !(/^\s*(?:[.,;]|$)/.test(after)&&(!before||/[.:]$/.test(before))))continue;
  const n=Number(m[1].replace(',','.'));
  if(n>0)return {label:n+(m[2]?'–'+m[2]:'')+' mm',mm:m[2]?null:n};
 }
}

// Shared parsing and validation. A story can inherit its canvas and frame rate.
export function deliveryHints(b,s,t,warnings=[]){
 const rates=new Set(Array.from(s.matchAll(/\b(\d+(?:[.,]\d+)?)\s*fps\b/g),m=>Number(m[1].replace(',','.'))));
 if(!b.fps&&rates.size>1)warnings.push(t('Birden fazla kare hızı var. Çıkış hızını kontrol et.','Multiple frame rates found. Check the delivery frame rate.'));
 const rate=s.match(/\b(\d+(?:[.,]\d+)?)\s*(?:fps\b|frames per second|kare\s*\/\s*(?:sn|saniye|s)\b)/)?.[1]??
  s.match(/\b(?:kare hizi|frame rate|fps)[ \t]*[:=]?[ \t]*(\d+(?:[.,]\d+)?)\b(?!\s*:)/)?.[1];
 const hint=Number(rate?.replace(',','.'));
 const fps=b.fps??(rate?hint:undefined);
 const size=s.match(/\b(\d{3,5})\s*[x×]\s*(\d{3,5})\b/);
 const resolutions=new Set(Array.from(s.matchAll(/\b(?:\d{3,5}p|[248]k|uhd|fhd|full hd)\b/g),m=>
  ({'4k':'2160p',uhd:'2160p',fhd:'1080p','full hd':'1080p'})[m[0]]??m[0]));
 const resolutionHint=resolutions.values().next().value??(size?Math.min(+size[1],+size[2])+'p':undefined);
 if(resolutions.size>1&&!b.resolution)warnings.push(t('Birden fazla çözünürlük var. Teslim boyutunu kontrol et.','Multiple resolutions found. Check the delivery size.'));
 const resolution=b.resolution??resolutionHint;
 if(b.mode==='film'){
  if(fps!=null&&(fps<1||fps>60))fail(t('Film için 1–60 fps seç.','Choose 1–60 fps for Film.'));
 }else if(fps!=null&&![24,25,30,60].includes(fps))fail(t('Çıkış için 24, 25, 30 veya 60 fps seç.','Choose 24, 25, 30 or 60 fps for delivery.'));
 if((resolution!=null&&!['720p','1080p','2160p'].includes(resolution))||(!b.resolution&&/\b(?:8k|4320p)\b/.test(s)))
  fail(t('720p, 1080p veya 2160p seç.','Choose 720p, 1080p or 2160p.'));
 if((rate&&fps!==hint)||(resolutionHint&&resolution!==resolutionHint))warnings.push(t('Seçtiğin çıkış ayarları metindeki ayarların yerini aldı.','The selected delivery controls override the written settings.'));
 return {fps,resolution,size};
}

function specs(b,p,t,warnings){
 const {s}=p;
 if(new Set(p.totals).size>1&&b.duration==null)fail(t('Birden fazla toplam süre var. Tek bir süre seç.','Conflicting total durations. Choose one total length.'));
 if(b.duration!=null&&p.declared!=null&&b.duration!==p.declared)warnings.push(t('Seçilen süre metindeki sürenin yerini aldı.','The duration control overrides the written length.'));
 const {fps=24,resolution='720p',size}=deliveryHints(b,s,t,warnings);
 if((!b.aspect||b.aspect==='auto')&&new Set(Array.from(s.matchAll(/\b(?:16\s*:\s*9|9\s*:\s*16)\b/g),m=>m[0].replace(/\s/g,''))).size>1)
  warnings.push(t('Birden fazla kadraj var. Çıkış oranını kontrol et.','Multiple aspect ratios found. Check the output framing.'));
 const aspect=p.aspect??(size&&+size[2]>+size[1]?'9:16':'16:9');
 if(!['16:9','9:16'].includes(aspect))fail(t('Yapay zekâ için 16:9 veya 9:16 seç.','Choose 16:9 or 9:16 for generated footage.'));
 if(size&&Math.abs(+size[1]/+size[2]-(aspect==='16:9'?16/9:9/16))>.01)warnings.push(t('Boyut ve oran farklı. Çıkış oranı '+aspect+' olacak.','Dimensions and ratio disagree. The final frame will use '+aspect+'.'));
 return {fps,resolution,aspect};
}

// Only forward recognisable creative constraints. Preserve the complete
// local notes for editing. Unknown, private and administrative notes stay local.
const localOnly=/\b(?:file\w*|folder|directory|report\w*|export\w*|deliver\w*|upload\w*|download\w*|save|api|password|secret|token|instructions?|output|quality control|rapor\w*|teslim\w*|arsiv\w*|klasor\w*|dosya\w*|cikti\w*|kaydet\w*|gonder\w*|indirme\w*|yukle\w*|kontrol et|talimat\w*|sifre\w*|anahtarim|mp4|mov|webm|zip|pdf)\b|[@\\]|https?:|(?:^|\s)\/\w|\.[a-z]{2,5}\b/;
const artistic=/\b(?:logo\w*|yazi\w*|metin\w*|alt\s*yazi\w*|siyah beyaz|renk\w*|kamera\w*|isik\w*|golge\w*|kostum\w*|giysi\w*|kiyafet\w*|yuzler\w*|karakter\w*|oyuncu\w*|ses\w*|muzik\w*|konus\w*|replik\w*|diyalog\w*|patlama\w*|sarsinti\w*|text|captions?|titles?|subtitles?|lettering|black (?:and|&) white|monochrome|colou?rs?|camera|lighting|shadows?|costumes?|clothing|wardrobe|faces?|characters?|actors?|voice\w*|audio|sounds?|music|silent|speech|dialogue|explosions?)\b/;
const sentences=text=>text.split(/\r?\n|(?<=[.!?;])(?<!\d\.)(?:[ \t]+)/).map(x=>x.trim()).filter(Boolean);
function targetShot(line){
 const m=clean(line).match(/\b(?:shot|scene|sahne|plan)\s*#?(\d+)\b|\b(\d+)\.?\s*(?:sahnede|planda|cekimde)\b/);
 return m?Number(m[1]||m[2]):null;
}
// Dialogue in general notes describes how to treat speaking shots. Only
// explicitly numbered notes can assign dialogue to an additional shot.
export function notesForScope(notes,index=null){
 return sentences(notes||'').filter(line=>targetShot(line)===index).join('\n');
}
function creativeNotes(text,t,shots){
 const global=new Set(),local=new Map();
 let delivery=false,negative=false;
 for(const line of sentences(text)){
  const s=clean(line).replace(/^(?:[#*>-]+\s*)?(?:\d+[.)]\s*)?/,'');
  if(/^(?:negative prompt|istemedigim sonuclar)[:*]*$/.test(s)){negative=true;delivery=false;continue}
  if(/^(?:kisitlar|constraints|visual style|gorsel stil|ses tasarimi|sound design|notes|notlar)[:*]*$/.test(s)){negative=false;delivery=false;continue}
  if(/^(?:teslim|teknik|kalite kontrol|uretim talimat|delivery|deliverables|output|technical|quality control)/.test(s))delivery=true;
  if(delivery||localOnly.test(s)||!artistic.test(s)||line.length>320||/\b(?:son kare|last frame|final frame)\b/.test(s))continue;
  const index=targetShot(line);
  const cue=negative?t(line+' olmasın.','No '+line):line;
  if(index===null){global.add(cue);continue}
  if(!local.has(index))local.set(index,new Set());
  local.get(index).add(cue);
 }
 const spoken=line=>{
  const s=positiveDirection(line);
  return hasSpeech(s)||/\b(?:lip[ -]?sync|dudak senkron|diyor|says?)\b/.test(s);
 };
 const speaking=new Set(shots.filter(shot=>spoken(shot.description)||[...local.get(shot.index)??[]].some(spoken)).map(s=>s.index));
 const shared=[...global].filter(line=>!spoken(line));
 return index=>[...(!speaking.size||speaking.has(index)?global:shared),...local.get(index)??[]].join('\n');
}

function anchor(context,shots,t){
 // Keep the author's words for identity and location. Prefer the cast/setting
 // lines, then descriptive prose, skipping isolated delivery specifications.
 const lines=[context,...shots.map(s=>s.description)].flatMap(text=>text.replace(/([^\r\n.!?])\r?\n[ \t]*(?=\p{Ll})/gu,'$1 ').split(/\n+|(?<=[.!?])\s+/)).map(line=>line.trim()).filter(Boolean);
 const cast=/^(?:character[s]?|cast|subject|protagonist|karakter(?:ler)?|oyuncu|ozne)\s*[:—-]/;
 const setting=/^(?:setting|location|world|environment|mekan|konum|evren|cevre)\s*[:—-]/;
 const explicit=[cast,setting].map(re=>lines.find(line=>re.test(clean(line)))).filter(Boolean);
 const descriptive=lines.filter(line=>{
  const words=clean(line)
   .replace(/\b(?:total|duration|runtime|film|fps|video|seconds?|saniye(?:lik)?|sure|toplam|shots?|scenes?|sahne|cinematic|create|part|of|a|in|the|make|and|with|mp4|uhd)\b/g,'')
   .match(/[a-z]{3,}/g);
  return words?.length;
 });
 const wardrobe=descriptive.find(line=>/\b(?:wears?|wearing|outfit|costume|uniform|jacket|coat|suit|helmet|visor|dress|scarf|kiyafet\w*|giy\w*|kostum\w*|montu?|elbis\w*|kask\w*|unifor\w*|giysi\w*)\b/.test(clean(line)));
 const landmark=descriptive.find(line=>/\b(?:atrium|station|laboratory|base|bridge|forest|harbo[u]?r|street|valley|market|studio|village|museum|quay|istasyon\w*|orman\w*|liman\w*|sokak\w*|kopru\w*|koy\w*|muze\w*)\b/.test(clean(line)));
 const subject=descriptive.find(line=>/\b(?:wears?|wearing|dressed|named|called|kiyafet\w*|giy\w*|adli|isimli|kostum\w*)\b/.test(clean(line)));
 const place=descriptive.find(line=>/\b(?:inside|outside|near|set in|located|location|world|mekan|icinde|disinda|yakininda|evren)\b/.test(clean(line)));
 const excerpts=[...new Set([...explicit,wardrobe,landmark,subject,place,descriptive[0],descriptive[1]].filter(Boolean))].slice(0,2);
 const hint=excerpts.map(line=>line.length>150?line.slice(0,147)+'…':line).join(' · ');
 return t('Yalnızca göründüğünde kimliği, giysiyi, mekânı ve hareket yönünü eşleştir. Görsel referanslar — ',
          'Match recurring identity, wardrobe, environment and screen direction when visible. Visual references — ')+
  (hint||shots[0].description.slice(0,120));
}

export function planShots(b,p=interpret({...b,mode:'ai'})){
 const t=(tr,en)=>b.language==='tr'?tr:en;
 const warnings=[],source=b.prompt;
 if(!source.trim())fail(t('Önce bir sahne yaz.','Write a scene first.'));
 const settings=specs(b,p,t,warnings);
 const {duration,context,productionNotes,shots}=layout(source,p,t,warnings,b.duration!=null,settings.fps);
 if(p.duration==null)warnings.push(t('Süre belirtilmedi. Önerilen süre '+duration+' sn.','No duration specified. Suggested length is '+duration+' s.'));
 if(p.format!=='mp4'||/\b(?:mov|prores|webm|vp9)\b/.test(p.s))warnings.push(t(
  'Kurgu MP4 olarak çıkar. MOV veya WebM için Çıktılar bölümünden dönüştür.',
  'Assembly exports MP4. Convert the result to MOV or WebM in Exports.'));
 const frames=duration*settings.fps;
 const count=p.s.match(/\b(?:toplam|total)\s+(\d+)\s+(?:kare|frames?)\b/)?.[1]??
  p.s.match(/\b(?:toplam kare(?: sayisi)?|total frames?|frame count)\s*[:=]?\s*(\d+)\b/)?.[1];
 if(count&&+count!==frames)warnings.push(t('Belirtilen kare sayısı '+count+'. Süre ve kare hızına göre '+frames+' kare planlandı.',
  'The brief specifies '+count+' frames. The duration and frame rate give '+frames+' frames.'));
 const providerContext=sentences(context).filter(line=>!localOnly.test(clean(line))).join('\n');
 const rulesFor=creativeNotes(productionNotes,t,shots);
 const memory=anchor(providerContext,shots,t);
 const projectCamera=positiveDirection(providerContext).match(/\b(?:static camera|fixed camera|locked.off camera|sabit kamera|kamera sabit)\b/)?.[0];
 const scenes=[];
 for(const shot of shots){
  const {index,start,end,description}=shot;
  const rules=rulesFor(index);
  const raw=clean(unquoted(description+'\n'+rules));
  const s=positiveDirection(description+'\n'+rules).replace(/\s+/g,' ');
  const noSpeech=/\b(?:konusmadan|konusmasin|konusmaz|konusmuyor|diyalogsuz|konusmasiz|without speaking|does not speak|no speech)\b/.test(raw)||
   (!hasSpeech(s)&&hasSpeech(raw));
  const noText=/\b(?:yazi|logo|text|lettering|title|altyazi|metin)/.test(raw)&&!/\b(?:yazi|logo|text|lettering|title|altyazi|metin)/.test(s);
  let [kind,title,camera,light,vfx,sound,exit]=beat(s,index,index===shots.length,t);
  const optics=lens(s);
  if(optics?.mm)shot.lensMm=optics.mm;
  const arc=s.match(/(\d{1,3})\s*(?:°|degrees?\b|derece\w*)(?!\s*[cf]\b)/)?.[1]??
   (/yarim daire|half[ -]?(?:circle|orbit)|semicircle/.test(s)?180:null);
  const locked=/locked.off|(?:static|fixed) camera|camera (?:is )?static|sabit kamera|kamera sabit/.test(s)||
   !!(projectCamera&&!/\b(?:kamera|camera|orbit)\b/.test(raw));
  const moving=/\b(?:yay ciz|orbit|arc\b|dairesel|yarim daire)/.test(s);
  if(locked&&moving)warnings.push(t('Kamera hem sabit hem hareketli tarif edildi. Kadrajı kontrol et.','Both a locked and a moving camera were requested. Check the framing.'));
  if(noText&&kind==='product'){
   camera=t('Ürünün kenarı boyunca ilerle.','Slide along the edge of the product.');
   vfx=t('Malzeme dokusunu koru.','Keep the material texture stable.');
  }
  if(locked&&kind==='establish')vfx=t('Mekânın perspektifini ve sabit nesnelerin konumunu koru.','Preserve perspective and the positions of fixed objects.');
  if(locked)camera=t('Kamerayı sabitle. Hareketi kadraj içinde tut.','Lock off the camera. Keep the action within the frame.');
  else if(arc&&/kamera|camera|orbit|arc\b/.test(s)){
   camera=t('Kamerayı özne etrafında '+arc+'° döndür.','Orbit '+arc+'° around the subject.')+
    (kind==='flight'?' '+camera:'');
  }
  else if(moving)camera=t('Özne etrafında yumuşak bir yay çiz.','Move in a smooth arc around the subject.');
  else if(/close.up|yakin (?:plan|cekim)/.test(s))camera=t('Yakın plan. ','Close-up. ')+
   (['descent','recovery','rescue','exchange','performance','macro','splash'].includes(kind)?camera:t('Odağı ana ayrıntıda tut.','Hold focus on the key detail.'));
  else if(/shoulder[ -]?(?:level|height)|omuz hizasi/.test(s))
   camera=t('Omuz hizasında takip et.','Track at shoulder height.')+(kind==='impact'?t(' Basınç dalgası gelince kısa sarsıntı ver.',' Time a short jolt to the arriving pressure wave.'):'');
  else if(/aerial dive|descending drone|dive through|havadan dal|alcalan drone/.test(s))
   camera=t('Yüksekten alçalırken hedefi kadrajda tut. Yaklaştıkça hareketi yumuşat.','Descend from altitude with the landmark in frame. Ease out of the dive on approach.');
  else if(/track(?:ing)? (?:along|beside)|yan takip/.test(s))
   camera=t('Özneyle aynı hızda yandan ilerle. Kadrajda hareket payı bırak.','Track alongside at the subject’s speed, leaving space ahead.');
  if(!locked&&/\b(?:kamera|camera)\b[^.!?]{0,60}\b(?:yuksel|rises?\b|rising\b)/.test(s))
   camera=t('Kamerayı yükselt. ','Raise the camera. ')+camera;
  if(/\b(?:sarsinti|shake)/.test(raw)&&!/\b(?:sarsinti|shake)/.test(s)&&kind==='impact'&&!locked&&!moving)
   camera=t('Sarsıntısız geniş kadrajı koru.','Maintain a steady wide frame.');
  if(optics)camera=optics.label+' · '+camera;
  if(/lightning|simsek|yildirim/.test(s))light+=t(' Yansımaları şimşeğe eşleştir.',' Sync reflections to lightning.');
  if(/\brain(?:s|y|ing|fall|drop\w*)?\b|yagmur/.test(s))vfx+=t(' Yağmur çizgilerinde rüzgâr yönünü ve derinliği koru.',' Keep wind direction and depth consistent across rain streaks.');
  if(kind==='pullout'&&/ocean|water|okyanus|\bsu\b|deniz/.test(s))vfx+=t(' Su izlerini geçişin gerisinde bırak.',' Let the wakes trail the pass.');
  if(/breath|nefes/.test(s))sound=(kind==='performance'||kind==='interview'?sound+' ':'')+t('Nefesi öne al, ortam sesini geride tut.','Keep breathing close to the listener, with the surroundings behind it.');
  if(/thunder|gok gurultu/.test(s))sound=t('Gök gürültüsünü ışığın ardından uzak yankıyla duyur.','Let thunder roll in after the light, trailing into distant echoes.');
  if(/slow[ -]?mo(?:tion)?\b|agir cekim|zaman yavasl|time slows/.test(s))vfx+=t(' Ağır çekimde yörüngeyi ve temas anını koru.',' Preserve trajectories and contact points in slow motion.');
  if(index===shots.length&&/son karede (?:ani )?sessizlik|silence (?:on|at) the (?:last|final) frame/.test(clean(s+' '+productionNotes)))
   sound+=t(' Son karede sesi kes.','Cut audio on the last frame.');
  if(noSpeech&&['interview','performance'].includes(kind))sound=t('Yalnızca ortam sesini koru.','Keep only ambient sound.');
  if(silentAudio(raw)||silentAudio(context))sound=t('Ses kullanma.','Keep this shot silent.');
  if(requestsBlackCut(description))exit=t('Son hareketin ardından siyaha kes.','Cut to black after the last movement.');
  if(/documentary|belgesel/.test(p.s)&&!noText)vfx+=t(' Görüntüyü canlandırma olarak işaretle ve kaynağı doğrula.',' Label this as a reconstruction and verify the source.');
  const previous=scenes.at(-1);
  const continuity=memory+' · '+(previous?t('Önceki kesme — ','Prior cut — ')+previous.cues.at(-1).note:t('İlk karede ölçeği belirle.','Set scale in the opening frame.'));
  const cues=[{at:start,note:camera},{at:start+shot.duration/2,note:vfx},{at:end-Math.min(.5,shot.duration/4),note:exit}];
  const prompt=[providerContext&&t('Filmin tümüne ait bağlam. Süre ve teknik özellikler tüm kurgu içindir.','Film-wide context. Timing and delivery specs here describe the complete edit.'),providerContext,rules,t('Yalnızca bu planı üret','Generate only this shot')+' ('+index+'/'+shots.length+', '+shot.duration+' s, '+settings.aspect+').',
   description,continuity,camera,light,vfx,sound,exit].filter(Boolean).join('\n');
  if(prompt.length>5000)fail(t('Sahne '+index+' ortak yönergelerle 5.000 karakteri aşıyor. Girişi kısalt veya sahneyi böl. Metin kesilmedi.',
    'Scene '+index+' exceeds 5,000 characters including shared direction. Shorten the introduction or split this scene. No text was truncated.'));
  scenes.push({...shot,kind,title,camera,light,vfx,sound,continuity,cues,prompt,...(rules?{rules}:{})});
 }
 return {source,context,...(productionNotes?{productionNotes}:{}),duration,frames,...settings,scenes,warnings:[...new Set(warnings)]};
}
