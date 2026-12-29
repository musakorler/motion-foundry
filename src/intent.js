// Shared by the installed director and the standalone browser editor.
export const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
// Mask instead of removing so the storyboard can map time codes back to source text.
export const unquoted=text=>text.replace(/["“][^"”\r\n]+["”]|‘[^’\r\n]+’|(?:^|(?<=\s))'[^'\r\n]+'/g,m=>' '.repeat(m.length));
const seconds=value=>value.replace(',','.').split(':').reduce((total,part)=>total*60+Number(part),0);
const time='(?:\\d{1,3}:){0,2}\\d{1,6}(?:[.,]\\d{1,5})?';
const unit="(?:saniye(?:lik|ye|yi)?|seconds?|secs?|sn(?:['’]?ye)?|s)\\b";
const dash='[-‐‑‒–—−]';
const range=new RegExp('(?<![0-9:])(?<![0-9][.,])('+time+')\\s*(?:'+unit+')?\\s*(?:'+dash+'|to\\b|ile\\b)\\s*('+time+')(?:\\s*('+unit+'|saniye(?:yi|leri)\\b))?(?![\\d:.,]\\d|[\\da-zA-Z]|\\s*'+dash+'\\s*\\d)','gi');
export function timeRanges(text){
 const matches=[];
 // Locale-independent /i misses the dotted I in SANİYE. Avoid NFD here:
 // indices must still refer to the original UTF-16 string, even after emoji.
 for(const m of unquoted(text).replace(/[İı]/g,'i').matchAll(range)){
  // Bare numbers only count as shot labels, never as e.g. "a 24–70 mm lens".
  if(!m[3]&&!m[1].includes(':')&&!m[2].includes(':')){
   const line=clean(text.slice(Math.max(m.index-60,text.lastIndexOf('\n',m.index)+1),m.index));
   if(!/^(?:\s*[-*#>\[(]*\s*(?:(?:shot|scene|sahne|plan)\s*#?\d+|\d+\.?)?\s*[,|:.\[(]*)\s*$/.test(line)||
     /^\s*(?:mm\b|cm\b|kg\b|fps\b|%|°|px\b|m\b|km\b|frames?\b|kare\b)/i.test(text.slice(m.index+m[0].length))||Number(m[1])>600)continue;
  }
  matches.push({at:m.index,until:m.index+m[0].length,start:seconds(m[1]),end:seconds(m[2])});
 }
 return matches;
}
// Normalise written durations only after masking quotes and time ranges.
// Do not change the original string or the indices used to cut a storyboard.
const units='(?:saniye(?:lik|ye|yi|den)?|dakika(?:lik|ya|yi)?|seconds?|minutes?|sn|dk|secs?|min)';
const numbers=new Map();
for(const words of ['sifir bir iki uc dort bes alti yedi sekiz dokuz','zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen']){
 words.split(' ').forEach((word,i)=>numbers.set(word,i));
}
for(const words of ['on yirmi otuz kirk elli altmis yetmis seksen doksan','ten twenty thirty forty fifty sixty seventy eighty ninety']){
 words.split(' ').forEach((word,i)=>numbers.set(word,(i+1)*10));
}
const tens=[...numbers].filter(([,n])=>n>=10&&n%10===0).map(([w])=>w).join('|');
const ones=[...numbers].filter(([,n])=>n>0&&n<10).map(([w])=>w).join('|');
const written=new RegExp('\\b((?:'+tens+')[ -]+(?:'+ones+')|'+[...numbers.keys()].join('|')+'|yarim|half a|half an|a)(?: (bucuk|and a half))?[ -]+(?='+units+'\\b)','g');
function durations(text){
 return text.replace(written,(_,word,half)=>{
  const n=word==='yarim'||word.startsWith('half ')?0.5:word==='a'?1:
   word.split(/[ -]+/).reduce((sum,w)=>sum+numbers.get(w),0);
  return (n+(half?0.5:0))+' ';
 }).replace(/\b(\d+)\s*(?:minutes?|min|dakika|dk)\s*(?:(?:and|ve)\s+)?(\d+)\s*(?:seconds?|secs?|saniye(?:lik|ye)?|sn|s)\b/g,
  (_,m,s)=>(Number(m)*60+Number(s))+' s');
}
const value='('+time+')\\s*(?:'+dash+'\\s*)?('+unit+'|minutes?\\b|min\\b|dakika(?:lik|ya|yi)?\\b|dk\\b)';
const total=new RegExp('(?<![0-9:.,])(?:\\b(?:total(?:\\s+(?:film|video))?\\s*(?:duration|length|runtime)?|(?:film|video)\\s+length|duration(?:\\s+of)?|runtime|toplam(?:\\s+(?:film|video))?\\s*(?:sure(?:si)?)?|sure(?:si)?)\\b\\s*[:=]?\\s*(?:(?:tam|exactly)\\s+)?('+time+')(?:\\s*('+unit+'|minutes?\\b|min\\b|dakika(?:lik|ya|yi)?\\b|dk\\b))?|'+value+'\\s+(?:in total|total|toplam|film\\b|video\\b|movie\\b|short\\b|sequence\\b|clip\\b|belgesel\\b))','g');
const toDuration=m=>seconds(m[1]??m[3])*(/^(?:min|dakika|dk)/.test(m[2]??m[4])?60:1);
// Frame shape must not follow a character's direction of travel or a count
// of frames. Prefer numeric display specs over any incidental prose.
function aspectHint(s){
 const ratio=s.match(/\b(16\s*:\s*9|9\s*:\s*16|4\s*:\s*5|1\s*:\s*1|2[.,]39(?:\s*:\s*1)?)\b/);
 if(ratio)return ratio[1].startsWith('2')?'2.39:1':ratio[1].replace(/\s/g,'');
 const size=s.match(/\b(\d{3,5})\s*[x×]\s*(\d{3,5})\b/);
 if(size)return Number(size[1])*5===Number(size[2])*4?'4:5':Number(size[1])>Number(size[2])?'16:9':Number(size[1])===Number(size[2])?'1:1':'9:16';
 if(/\b(?:reels?|shorts|portrait(?!\s+of\b)|vertical|dikey)\b(?!\s+(?:dive|drop|pan|flight|fall|move|motion|dalis|dus|hareket|ucus|gecis|kalkis|inis))/.test(s))return '9:16';
 if(/\b(?:landscape|horizontal|yatay)\b(?!\s+(?:dalis|hareket|ucus|gecis|pan|flight|motion))/.test(s))return '16:9';
 if(/\bsquare\b|(?:^|[,;·]\s*|\b(?:oran|format)\s*[:=]?\s*)kare\b(?=\s*(?:$|[,;·]|\b(?:video|film|animasyon|format|cikti|kadraj|goruntu)))/m.test(s))return '1:1';
 return null;
}
// Work on the unquoted, time-range-masked copy only. A rejection applies
// to the adjacent setting, never to the whole clause or to a later value.
const setting=[
 /\d{3,5}\s*[x×]\s*\d{3,5}/, /(?:16\s*:\s*9|9\s*:\s*16|4\s*:\s*5|1\s*:\s*1|2[.,]39(?:\s*:\s*1)?)/,
 /\d+(?:[.,]\d+)?[ \t-]*(?:fps|frames per second|kare\s*\/\s*(?:sn|saniye|s)|saniye(?:lik|ye|yi)?|seconds?|secs?|sn|s|minutes?|min|dakika(?:lik|ya|yi)?|dk)/,
 /(?:fps|kare hizi|frame rate)\s*[:=]?\s*\d+/, /(?:\d{3,4}p|[48]k|uhd|fhd|full hd|mov|webm|prores|mp4)/,
 /(?:dikey|yatay|vertical|horizontal|square|portrait|landscape|mute[d]?|sessiz|silent|no sound|no audio)/
].map(r=>r.source).join('|');
const rejectedSetting=new RegExp(
 '\\b(?:not|instead of|rather than|do not use|don[’\\x27]t use)\\s+(?:a |an )?(?:'+setting+')\\b'+
 '|\\b(?:'+setting+')\\s+(?:degil|yerine|olma(?:sin|yan|dan)|istemiyor(?:um|uz)|kullanma(?:yin)?)\\b','g');
const effectTerms=[
 /siyah[ -]beyaz|black[ -](?:and|&)[ -]white|noir|monochrome|warm|sicak|cool|soguk|golden hour|belgesel|documentary/,
 /(?:yumusak |acilis )?gecis|kararma|karartma|fade(?:s|[ -]?(?:in|out))?/,
 /ses(?:i)? dengele(?:me)?|normali[sz]e(?: (?:the )?audio)?|(?:audio )?normali[sz]ation|loudness/,
 /(?:\d+(?:[.,]\d+)?)\s*(?:[x×]|kat(?: hiz)?)|iki kat(?: hiz)?|yarim hiz|half speed|double speed|slow motion|agir cekim/
].map(r=>r.source).join('|');
const effectGroup='(?:'+effectTerms+')(?:\\s*(?:\\bve\\b|\\bveya\\b|\\band\\b|\\bor\\b)\\s*(?:'+effectTerms+')){0,5}';
const rejectedEffect=new RegExp(
  '\\b(?:no|not|never|without|avoid|instead of|rather than|do not|don[’\\x27]t)\\s+(?:(?:use|using|apply|applying|add|adding) )?(?:a |an )?'+effectGroup+'\\b'+
  '|\\b'+effectGroup+'\\s+(?:(?:ton|efekt|gecis)i?\\s+)?(?:olmasin|olmadan|yapma(?:yin)?|ekleme(?:yin)?|kullanma(?:yin)?|istemiyor(?:um|uz)|uygulama(?:yin)?|yok|degil|yerine)\\b','g');
const chosen=s=>durations(s).replace(rejectedSetting,' ').replace(rejectedEffect,' ').replace(/\b(?:do not|don['’]t|never)\s+mute\b/g,' ');

function parseSpeed(s,tr){
 // The x of a pixel size and the final digits of 12x must never trigger 2x.
 const choices=new Set();
 for(const m of s.matchAll(/(?<![\d.,a-z])(\d+(?:[.,]\d+)?)\s*(?:[x×](?!\s*\d|[a-z])|kat\b(?!li))/g))choices.add(Number(m[1].replace(',','.')));
 if(/\b(?:yarim hiz|half speed|slow motion|agir cekim)\b/.test(s))choices.add(.5);
 if(/\b(?:double speed|iki kat)\b/.test(s))choices.add(2);
 if(choices.size>1||[...choices].some(n=>![.5,1,1.5,2].includes(n)))
  throw Error(tr?'Tek bir hız seçin. 0,5×, 1×, 1,5× veya 2×.':'Choose one speed. 0.5×, 1×, 1.5× or 2×.');
 return choices.values().next().value??1;
}
export function wantsTranscript(s){
 if(/\b(?:transcription|speech recognition|desifre|asr|otomatik alt\s*yazi\w*)\s+(?:istemiyorum|olmasin|yapma)|\b(?:no|avoid|without|do not|don['’]t)\s+(?:transcri\w*|asr|auto\w* (?:captions?|subtitles?))\b/.test(s))return false;
 return /\b(?:transcrib\w*|transcription|desifre\w*|(?:sesi|konusma\w*) (?:yaziya|metne) (?:cevir\w*|dok\w*)|asr)\b/.test(s)||
  (/\b(?:auto(?:matic(?:ally)?)?|otomatik\w*|sesten|konusmadan)\b/.test(s)&&
   /\b(?:alt\s*yazi\w*|captions?|subtitles?)\b/.test(s));
}
export function wantsVoiceDraft(s){
 if(/\bmetni seslendirme(?:yin)?\b|\b(?:piper|tts|metinden ses\w*) (?:kullanma\w*|olmasin|istemiyorum)|\b(?:no|avoid|without|do not|don['’]t) (?:use )?(?:piper|tts|text[ -]to[ -]speech)\b/.test(s))return false;
 return /\b(?:tts|text[ -]to[ -]speech|metinden (?:ses\w*|konusma\w*)|metni seslendir\w*|piper (?:ile )?(?:ses\w*|voice\w*|narration))\b/.test(s);
}

const left=/\b(?:sola|left(?:ward)?|westward)\b/;
const right=/\b(?:saga|right(?:ward)?|eastward)\b/;
const up=/\b(?:yukari\w*|rise|rises|upward\w*|move(?:s)? up)\b/;
const down=/\b(?:asagi\w*|lower|downward\w*|move(?:s)? down)\b/;
const out=/\b(?:uzaklas\w*|zoom out|pull back|geri cek\w*)\b/;
const inward=/\b(?:yakin\w*|yaklas\w*|close[ -]up|push in|zoom in)\b/;
const prohibited=/\b(?:do not|don['’]t|should not|never|not|no|without|avoid)\s+(?:(?:go|move|travel|slide)\s+)?(?:to the )?(?:left|right|up|down|zoom in|zoom out|push in|pull back)\b|\b(?:yaklasma|uzaklasma|yakinlasma)(?:sin|yin)?\b|\b(?:saga|sola|yukari|asagi)(?: dogru)?\s+(?:(?:gitme|donme|ilerleme|hareket etme)(?:sin|yin)?|(?:kayma|olma)(?:sin|yin)?|degil|yerine)\b/g;
const hold=/\b(?:sabit kalsin|kipirdamasin|hareket etmesin|yerinde dursun|stay(?:s)? still|hold position|stand(?:s)? still|do not move|don['’]t move)\b/;
export function motionIntent(text,tr,blockers){
 const s=text.replace(prohibited,' ');
 const rejected=s!==text;
 const x=Number(right.test(s))-Number(left.test(s));
 const y=Number(down.test(s))-Number(up.test(s));
 const zoom=Number(inward.test(s))-Number(out.test(s));
 const stay=hold.test(s);
 const jump=/\b(?:zipla(?:sin|yarak|r|yor)?|sicra(?:sin|yarak|r|yor)?|jumps?|hops?)\b/.test(s);
 if((left.test(s)&&right.test(s))||(up.test(s)&&down.test(s))||(out.test(s)&&inward.test(s))||(stay&&(x||y||jump)))
  blockers?.add(tr?'Aynı özneye çelişen hareketler verildi. Tek yön seçin veya hareketleri zaman çizelgesinde sıralayın.':
   'A subject has conflicting moves. Pick one direction or sequence the moves on the timeline.');
 return {direction:x,vertical:y,zoom,jump,hold:stay||rejected&&!(x||y||zoom||jump)};
}

// A brief silence or a quiet gesture is a cue, not a request to mute the film.
export function silentAudio(text){
 return /\b(?:no (?:audio|sound)\b|without (?:audio|sound)\b|mute(?:d)?\b|sessize al|ses kullanma\b|sessiz\b|silent\b)(?!\s+(?:for|bir an|bir sure|moment|pause|beat|briefly|\d))/.test(chosen(clean(unquoted(text))));
}
export function interpret(b){
 const ranges=timeRanges(b.prompt);
 const masked=unquoted(b.prompt);
 let i=0;
 const s=chosen(clean(ranges.map(r=>{
  const head=masked.slice(i,r.at); i=r.until; return head;
 }).concat(masked.slice(i)).join(' ')));
 const from=/(?:\bfrom\b|\bbaslangic(?:ta)?\b)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:seconds?|secs?|saniye|sn\b|s\b)?|(\d+(?:[.,]\d+)?)\.?\s*(?:saniyeden|sn['’]?den|saniyede\b)/;
 const offset=s.match(from);
 const controls=s.replace(from,' ');
 const totals=[...controls.matchAll(total)].filter(m=>m[2]||m[4]||
  !/^\s*(?:frames?|shots?|scenes?|fps|kare|sahne|plan)\b/.test(controls.slice(m.index+m[0].length))).map(toDuration);
 const header=ranges.length?chosen(clean(masked.slice(0,ranges[0].at))).replace(from,' '):controls;
 const generic=header.match(new RegExp('(?<![0-9:])(?<![0-9][.,])'+value));
 if(['ai','promo'].includes(b.mode)&&b.duration==null&&new RegExp('(?:^|[\\s:=])[-−]'+value).test(header))
  throw Error(b.language==='tr'?'Süre pozitif olmalı.':'Duration must be positive.');
 // Film ranges refer to source material, including excerpts late in a long
 // recording. Other modes use absolute positions on the destination timeline.
 const sourceCuts=b.mode==='film'&&ranges.length>0;
 const timeline=ranges.length&&!sourceCuts?Math.max(...ranges.map(r=>r.end)):undefined;
 const declared=totals[0]??(generic?toDuration(generic):undefined);
 const duration=b.duration??declared??timeline;
 const cap={promo:120,story:120,film:600,ai:120}[b.mode];
 if(duration!=null&&(!Number.isFinite(duration)||duration<3||duration>cap))throw Error(b.language==='tr'?'Bu akış 3–'+cap+' saniyeyi destekler.':'This workflow supports 3–'+cap+' s.');
 const aspect=b.aspect&&b.aspect!=='auto'?b.aspect:aspectHint(s);
 const title=b.prompt.match(/["“]([^"”\r\n]{1,80})["”]/)?.[1]?.trim()||'';
 const format=b.format??(/webm|vp9/.test(s)?'webm':/prores|\bmov\b/.test(s)?'mov':'mp4');
 const look=/monochrome|noir|siyah[ -]beyaz|black[ -](?:and|&)[ -]white/.test(s)?'noir':/warm|sicak|golden hour/.test(s)?'warm':
  /cool|soguk/.test(s)?'cool':/belgesel|cinema|sinem|docum/.test(s)?'documentary':'natural';
 const {direction,zoom}=motionIntent(s,b.language==='tr');
 const pace=/hizli|fast|kinetik|energetic/.test(s)?'fast':/slow|yavas|sakin|calm|belgesel|docum/.test(s)?'slow':'normal';
 const muted=silentAudio(s)||(b.mode!=='ai'&&b.mode!=='film'&&/\b(?:muziksiz|no music)\b/.test(s));
 const sound=muted||b.mode==='film'&&/\b(?:muziksiz|no music)\b/.test(s)?false:/muzik|music|score/.test(s)?true:undefined;
 const speed=b.mode==='film'?parseSpeed(s,b.language==='tr'):1;
 const start=Number((offset?.[1]??offset?.[2]??'0').replace(',','.'));
 const fade=/\b(?:fade(?:s|in|out)?|kararma|karartma|acilis gecis|yumusak gecis)\b/.test(s);
 const normalized=/\b(?:normali[sz]e|(?:audio )?normali[sz]ation|ses dengele(?:me)?|sesi dengele|loudness)\b/.test(s);
 const cards=[look==='documentary'?'documentary':b.mode==='film'?'edit':b.mode==='story'?'continuity':'cinematography',
  aspect==='9:16'?'social':'cinematography',/roportaj|interview/.test(s)?'interview':b.mode==='story'?'motion':'color',
  /belgesel|docum/.test(s)||b.mode==='ai'?'ethics':'sound',/seri|bolum|episode/.test(s)?'series':'titles'];
 if(/alt.?yazi|caption|subtitle/.test(s))cards.push('accessibility');
 if(/isik|light|sunset|gun batimi/.test(s))cards.push('lighting');
 if(/renk|colou?r|grade/.test(s))cards.push('color');
 if(sound||normalized||/ses|audio/.test(s))cards.push('sound');
 if(/perde arkasi|behind the scenes/.test(s))cards.push('process');
 if(/yogun kurgu|fast cuts/.test(s))cards.push('density');
 if(b.mode!=='film'&&b.world!=='none')cards.push('continuity');
 return {aspect,duration,ranges,declared,totals,title,format,look,direction,zoom,pace,muted,sound,speed,start,fade,normalized,
  fit:/contain|sigdir|letterbox|kirma yok|no crop/.test(s)?'contain':'cover',cards:[...new Set(cards)],s};
}
