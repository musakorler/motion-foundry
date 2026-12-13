// Shared by the installed director and the standalone browser editor.
export const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
export function interpret(b){
 const raw=b.prompt.toLowerCase();
 const s=clean(raw.replace(/["“][^"”]+["”]/g,''));
 const from=/(?:\bfrom\b|\bbaslangic(?:ta)?\b)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:seconds?|secs?|saniye|sn\b|s\b)?|(\d+(?:[.,]\d+)?)\.?\s*(?:saniyeden|sn['’]?den|saniyede\b)/;
 const offset=s.match(from);
 const num=s.replace(from,' ').match(/(?:^|[^0-9.,])(\d{1,4})\s*(?:saniye(?!den)|sn\b|s\b|sec)/);
 const duration=b.duration??(num?Number(num[1]):undefined);
 const cap={story:120,film:600,ai:15}[b.mode];
 if(duration!=null&&(duration<3||duration>cap))throw Error(b.language==='tr'?'Bu akış 3–'+cap+' saniyeyi destekler.':'This workflow supports 3–'+cap+' s.');
 const aspect=b.aspect!=='auto'?b.aspect:/9:16|portrait|dikey|reel|shorts/.test(s)?'9:16':/1:1|\bkare\b|square/.test(s)?'1:1':/4:5/.test(s)?'4:5':/2[.,]39/.test(s)?'2.39:1':/16:9|yatay|landscape/.test(s)?'16:9':null;
 const title=b.prompt.match(/["“]([^"”\r\n]{1,80})["”]/)?.[1]?.trim()||'';
 const format=b.format??(/webm|vp9/.test(s)?'webm':/prores|\bmov\b/.test(s)?'mov':'mp4');
 const look=/monochrome|noir|siyah beyaz/.test(s)?'noir':/warm|sicak|golden hour/.test(s)?'warm':
  /cool|soguk/.test(s)?'cool':/belgesel|cinema|sinem|docum/.test(s)?'documentary':'natural';
 const direction=/sola|to the left|move left|westward/.test(s)?-1:/saga|to the right|move right|eastward/.test(s)?1:0;
 const zoom=/uzaklas|zoom out|pull back|geri cek/.test(s)?-1:/yakin|yaklas|close.up|push in|zoom in/.test(s)?1:0;
 const pace=/hizli|fast|kinetik|energetic/.test(s)?'fast':/slow|yavas|sakin|calm|belgesel|docum/.test(s)?'slow':'normal';
 const muted=/sessiz|muziksiz|silent|no music|mute/.test(s);
 const sound=muted?false:/muzik|music|score/.test(s)?true:undefined;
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
 return {aspect,duration,title,format,look,direction,zoom,pace,muted,sound,speed,start,fade,normalized,
  fit:/contain|sigdir|letterbox|kirma yok|no crop/.test(s)?'contain':'cover',cards:[...new Set(cards)],s};
}
