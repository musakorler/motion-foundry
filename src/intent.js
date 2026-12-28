// Shared by the installed director and the standalone browser editor.
export const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
// Mask instead of removing so the storyboard can map time codes back to source text.
export const unquoted=text=>text.replace(/["“][^"”\r\n]+["”]|‘[^’\r\n]+’|(?:^|(?<=\s))'[^'\r\n]+'/g,m=>' '.repeat(m.length));
const seconds=value=>value.replace(',','.').split(':').reduce((total,part)=>total*60+Number(part),0);
const time='(?:\\d{1,3}:){0,2}\\d{1,6}(?:[.,]\\d{1,5})?';
const unit='(?:saniye(?:lik)?|seconds?|secs?|sn|s)\\b';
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
const value='('+time+')\\s*(?:'+dash+'\\s*)?('+unit+'|minutes?\\b|min\\b|dakika(?:lik)?\\b|dk\\b)';
const total=new RegExp('(?<![0-9:.,])(?:\\b(?:total(?:\\s+(?:film|video))?\\s*(?:duration|length|runtime)?|(?:film|video)\\s+length|duration(?:\\s+of)?|runtime|toplam(?:\\s+(?:film|video))?\\s*(?:sure(?:si)?)?|sure(?:si)?)\\b\\s*[:=]?\\s*(?:(?:tam|exactly)\\s+)?('+time+')(?:\\s*('+unit+'|minutes?\\b|min\\b|dakika(?:lik)?\\b|dk\\b))?|'+value+'\\s+(?:in total|total|toplam|film\\b|video\\b|movie\\b|short\\b|sequence\\b|clip\\b|belgesel\\b))','g');
const toDuration=m=>seconds(m[1]??m[3])*(/^(?:min|dakika|dk)/.test(m[2]??m[4])?60:1);
// Frame shape must not follow a character's direction of travel or a count
// of frames. Prefer numeric display specs over any incidental prose.
function aspectHint(s){
 const ratio=s.match(/\b(16\s*:\s*9|9\s*:\s*16|4\s*:\s*5|1\s*:\s*1|2[.,]39(?:\s*:\s*1)?)\b/);
 if(ratio)return ratio[1].startsWith('2')?'2.39:1':ratio[1].replace(/\s/g,'');
 const size=s.match(/\b(\d{3,5})\s*[x×]\s*(\d{3,5})\b/);
 if(size)return Number(size[1])>Number(size[2])?'16:9':Number(size[1])===Number(size[2])?'1:1':'9:16';
 if(/\b(?:reels?|shorts|portrait(?!\s+of\b)|vertical|dikey)\b(?!\s+(?:dive|drop|pan|flight|fall|move|motion|dalis|dus|hareket|ucus|gecis|kalkis|inis))/.test(s))return '9:16';
 if(/\b(?:landscape|horizontal|yatay)\b(?!\s+(?:dalis|hareket|ucus|gecis|pan|flight|motion))/.test(s))return '16:9';
 if(/\bsquare\b|(?:^|[,;·]\s*|\b(?:oran|format)\s*[:=]?\s*)kare\b(?=\s*(?:$|[,;·]|\b(?:video|film|animasyon|format|cikti|kadraj|goruntu)))/m.test(s))return '1:1';
 return null;
}
// Work on the unquoted, time-range-masked copy only. A rejection applies
// to the adjacent setting, never to the whole clause or to a later value.
const setting=[
 /\d{3,5}\s*[x×]\s*\d{3,5}/, /(?:16\s*:\s*9|9\s*:\s*16|4\s*:\s*5|1\s*:\s*1|2[.,]39(?:\s*:\s*1)?)/,
 /\d+(?:[.,]\d+)?[ \t-]*(?:fps|frames per second|kare\s*\/\s*(?:sn|saniye|s)|saniye(?:lik)?|seconds?|secs?|sn|s|minutes?|min|dakika(?:lik)?|dk)/,
 /(?:fps|kare hizi|frame rate)\s*[:=]?\s*\d+/, /(?:\d{3,4}p|[48]k|uhd|fhd|full hd|mov|webm|prores|mp4)/,
 /(?:dikey|yatay|vertical|horizontal|square|portrait|landscape|mute[d]?|sessiz|silent|no sound|no audio)/
].map(r=>r.source).join('|');
const rejectedSetting=new RegExp(
 '\\b(?:not|instead of|rather than|do not use|don[’\\x27]t use)\\s+(?:a |an )?(?:'+setting+')\\b'+
 '|\\b(?:'+setting+')\\s+(?:degil|yerine|olma(?:sin|yan|dan)|istemiyor(?:um|uz)|kullanma(?:yin)?)\\b','g');
const chosen=s=>s.replace(rejectedSetting,' ').replace(/\b(?:do not|don['’]t|never)\s+mute\b/g,' ');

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
 const look=/monochrome|noir|siyah beyaz/.test(s)?'noir':/warm|sicak|golden hour/.test(s)?'warm':
  /cool|soguk/.test(s)?'cool':/belgesel|cinema|sinem|docum/.test(s)?'documentary':'natural';
 const direction=/sola|to the left|move left|westward/.test(s)?-1:/saga|to the right|move right|eastward/.test(s)?1:0;
 const zoom=/uzaklas|zoom out|pull back|geri cek/.test(s)?-1:/yakin|yaklas|close.up|push in|zoom in/.test(s)?1:0;
 const pace=/hizli|fast|kinetik|energetic/.test(s)?'fast':/slow|yavas|sakin|calm|belgesel|docum/.test(s)?'slow':'normal';
 const muted=silentAudio(s)||(b.mode!=='ai'&&b.mode!=='film'&&/\b(?:muziksiz|no music)\b/.test(s));
 const sound=muted||b.mode==='film'&&/\b(?:muziksiz|no music)\b/.test(s)?false:/muzik|music|score/.test(s)?true:undefined;
 const speed=/0[.,]5x|yarim hiz|half speed|slow motion|agir cekim/.test(s)?.5:/2x|double speed|iki kat hiz/.test(s)?2:/1[.,]5x/.test(s)?1.5:1;
 const start=Number((offset?.[1]??offset?.[2]??'0').replace(',','.'));
 const fade=/fade|karar|acilis gecis|yumusak gecis/.test(s);
 const normalized=/normalize|ses(i)? dengele|loudness/.test(s);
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
