// Conservative guard for edited/imported prompts. The original preflight is
// also required in Studio. These text rules are not a performance guarantee.
export function needsPerformance(prompt){
 const text=prompt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i')
  .replace(/\b(?:insan|oyuncu|karakter)(?:siz|suz)\b/g,' ')
  .replace(/\b(?:insan|oyuncu|karakter)(?:lar)?\s+(?:olmadan|olmasin|yok|gorunmesin)\b/g,' ')
  .replace(/\b(?:no|without|avoid) (?:any )?(?:people|humans?|actors?|characters?|persons?)(?:\s+(?:or|and) (?:people|humans?|actors?|characters?|persons?))*\b/g,' ');
 return /@image\d|\b(?:actors?|actress|characters?|humans?|people|persons?|children|child|boy|girl|men|man|women|woman|father|daughter|gardener|astronaut|face|hug|hugs|embrace|dialogue|speech|speaks?|talking|voices?|says|lip[ -]?sync|reference image|same person)\b|\b(?:oyuncu|karakter|insan|cocuk|adam|kadin|erkek|baba|kiz|astronot|saril|kucakla|replik|konusur|diyalog|seslendir|dudak|gercek kisi|referans gorsel)/.test(text);
}
export function wanBlock({prompt,shot},check,hasReferences){
 if(hasReferences)return 'refs';
 if(!check||check.cast?.length||check.requires.some(r=>['actor','lipSync','dialogue','contact'].includes(r))||needsPerformance(prompt))return 'performance';
 if(shot.duration>5)return 'duration';
 if(!prompt||prompt.length>1200)return 'prompt';
 return '';
}

// Interior cuts on whole seconds. Round the requested runtime up first
// so a 9.96-second handoff gets 5 + 4.96 seconds, never 4 + 5.96.
export function wanCuts(seconds){
 const runtime=Math.ceil(seconds),count=Math.ceil(runtime/5);
 return Array.from({length:count+1},(_,i)=>i===count?seconds:Math.floor(runtime*i/count));
}
