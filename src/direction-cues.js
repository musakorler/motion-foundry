import {clean,unquoted} from './intent.js';

// Drop only named constraints. "No actors, with narration" still needs voice.
// Quoted text remains untouched in the brief but never selects a tool.
const tools=/cad|dwg|dxf|glb|gltf|bim|ifc|blender|three\.?js|remotion|hyperframes|gsap|comfyui|wan|vace|open[ -]?montage|ffmpeg|ffprobe/;
const tr=[
 /patlama\w*|parlama|duman|yagmur|simsek|gok gurultusu|cokus|agir cekim|kamera sarsintisi|sarsinti|sabit kamera|kamera sabit|makro|yakin (?:plan|cekim)|logo|yazi|metin|roportaj|konusma|konus/,
 /(?:(?:gercek|canli|konusan) )?(?:oyuncu(?:lar)?|insan(?:lar)?)/,
 /altyazi|muzik|seslendirme|konusma|diyalog|replik|dis ses|sesli anlatim|anlatici|dudak senkronu?/,
 /(?:gercek |stok |arsiv )?(?:cekim|goruntu|proje gorsel)\w*|harita|drone|fotogercekci|yapay zeka/,
 /ruzgar\w*|gun(?:es)? isigi\w*|(?:renkli )?(?:3[db]|uc boyutlu)(?: (?:model|animasyon))?/,tools
].map(x=>x.source).join('|');
const en=[
 /explosions?|blasts?|explosives?|flashes|flash|smoke|rain|lightning|thunder|collapse|slow motion|camera shake|shake|(?:static|fixed|locked[ -]off) camera|(?:a )?close[ -]?up|macro|logos?|text|interviews?|speech|speaking|talking|speak|talk/,
 /(?:live |real |human )?(?:actors?|actress(?:es)?|humans?|people)|talking heads?/,
 /captions?|subtitles?|music|voice[ -]?overs?|narration|narrators?|(?:spoken )?(?:speech|dialogue)|lip[ -]?sync/,
 /(?:stock |real |live |archival )?footage|live[ -]action|map|drone|wind|daylight|sunlight|3d|photo[ -]?real(?:istic)?/,tools
].map(x=>x.source).join('|');
const subjects=(choices,separator)=>{
 const term='(?:'+choices+')';
 return term+'(?:\\s*(?:'+separator+')\\s*'+term+'){0,6}';
};
const withoutTR=new RegExp('\\b(?:'+tr+')(?:siz|suz)\\b','g');
const omitTR=new RegExp('\\b'+subjects(tr,/,|\bve(?:ya)?\b|\bya da\b/.source)+
 /(?:['’]y?[iu])?\s+(?:olmasin|gorunmesin|gosterme|yerine|olmayacak|olmadan|olmaksizin|yok|istemiyor(?:um|uz)|(?:kullan|yap)ma(?:yin|dan|ksizin)?|ekleme(?:yin|den)?|gerekmesin|degil)\b/.source,'g');
const omitEN=new RegExp(/\b(?:no|not|without|avoid|instead of|rather than|never|do not|don['’]t)\s+(?:(?:use|using|show|include|add|make) )?(?:an? )?/.source+
 subjects(en,/,|\band\b|\bor\b/.source)+'\\b','g');

export function positiveDirection(text){
 return clean(unquoted(text))
  .replace(/\b(?:konusmadan|konusmasin|konusmaz|konusmuyor|patlamasin|patlamaz|patlamadan|sarsilmasin)\b/g,' ')
  .replace(/\b(?:camera (?:is |should be |must be )?(?:not|never) (?:static|locked|fixed)|(?:does not|doesn['’]t|never) (?:speak|talk))\b/g,' ')
  .replace(withoutTR,' ').replace(omitTR,' ').replace(omitEN,' ');
}
export function hasActor(s){
 return /\b(?:oyuncu(?:lar\w*|lu\w*|nun)?|insan(?:lar\w*)?|kadin(?:in|lar\w*)?|adam(?:in|lar\w*)?|erkek(?:ler\w*)?|konusan|talking head|actors?|actress(?:es)?|humans?|people|wom[ae]n|m[ae]n)\b(?!\s+(?:ses|olcek|voice|scale))/.test(s);
}
export function hasSpeech(s){
 return /\b(?:voice[ -]?overs?|narrat(?:ion|or|es?)|seslendir\w*|sesli anlatim\w*|dis ses\w*|(?:kadin|erkek) sesi\w*|anlatici\w*|konus(?:ma(?:li)?|ur|uyor|an)|diyalog\w*|dialogue|speaking|speaks?|replik\w*)\b/.test(s);
}
export function simulation(s){
 return /\b(?:(?:akiskan\w*|sivi|kumas|parcacik|kati cisim) (?:simulasyon|fizig|dinamik)|rigid[ -]bod|(?:fluid|cloth|particle) (?:simulat|physics|dynamics)|simulate (?:a )?(?:fluid|cloth|particles))/.test(s);
}
