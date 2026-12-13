// Conservative guard for edited/imported prompts. The original preflight is
// also required in Studio. These text rules are not a performance guarantee.
export function needsPerformance(prompt){
 const text=prompt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
 return /@image\d|\b(?:actors?|actress|characters?|humans?|people|persons?|children|child|boy|girl|men|man|women|woman|father|daughter|gardener|astronaut|face|hug|hugs|embrace|dialogue|speech|speaks?|talking|voices?|says|lip[ -]?sync|reference image|same person)\b|\b(?:oyuncu|karakter|insan|cocuk|adam|kadin|erkek|baba|kiz|astronot|saril|kucakla|replik|konusur|diyalog|seslendir|dudak|gercek kisi|referans gorsel)/.test(text);
}
export function wanBlock({prompt,shot},check,hasReferences){
 if(hasReferences)return 'refs';
 if(!check||check.cast?.length||check.requires.some(r=>['actor','lipSync','dialogue','contact'].includes(r))||needsPerformance(prompt))return 'performance';
 if(shot.duration>5)return 'duration';
 if(!prompt||prompt.length>1200)return 'prompt';
 return '';
}
