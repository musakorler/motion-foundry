import {clean,unquoted} from './intent.js';

// Drop only named constraints. "No actors, with narration" still needs voice.
// Quoted text remains untouched in the brief but never selects a tool.
const tools=/cad|dwg|dxf|glb|gltf|bim|ifc|blender|three\.?js|remotion|hyperframes|gsap|comfyui|wan|vace|piper|espeak(?:[ -]ng)?|ffmpeg|ffprobe/;
const tr=[
 /(?:(?:gercek|canli|konusan) )?(?:oyuncu(?:lar)?|insan(?:lar)?)/,
 /altyazi|muzik|seslendirme|konusma|diyalog|replik|dis ses|sesli anlatim|anlatici|dudak senkronu?/,
 /(?:gercek |stok |arsiv )?(?:cekim|goruntu|proje gorsel)\w*|harita|drone|fotogercekci|yapay zeka/,
 /ruzgar\w*|gun(?:es)? isigi\w*|(?:renkli )?(?:3[db]|uc boyutlu)(?: (?:model|animasyon))?/,tools
].map(x=>x.source).join('|');
const en=[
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
 /(?:['’]y?[iu])?\s+(?:olmasin|olmayacak|olmadan|olmaksizin|yok|istemiyor(?:um|uz)|(?:kullan|yap)ma(?:yin|dan|ksizin)?|ekleme(?:yin|den)?|gerekmesin|degil)\b/.source,'g');
const omitEN=new RegExp(/\b(?:no|not|without|avoid|do not use|don['’]t use)\s+(?:using )?(?:an? )?/.source+
 subjects(en,/,|\band\b|\bor\b/.source)+'\\b','g');

export function positiveDirection(text){
 return clean(unquoted(text)).replace(withoutTR,' ').replace(omitTR,' ').replace(omitEN,' ');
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
