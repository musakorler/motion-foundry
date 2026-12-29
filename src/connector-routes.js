// Pure recommendations over the host's current inventory. Match whole actions,
// never provider descriptions, instructions, tool arguments or project metadata.
// A name is only a candidate. The host must verify its scope before seeking consent.
import {clean,unquoted,silentAudio} from './intent.js';
import {positiveDirection} from './direction-cues.js';

const actions={
 actor:'create_video_from_avatar create_avatar_video generate_avatar_video create_video_from_cinematic_avatar generate_actor_video create_actor_video create_talking_avatar talking_avatar_video create_presenter_video create_conversation_video',
 lipsync:'create_lipsync create_lip_sync generate_lipsync generate_lip_sync lip_sync lipsync sync_lips',
 video:'generate_video text_to_video generate_video_from_text create_video_from_text create_video generate_video_clip create_video_clip',
 voice:'text_to_speech create_speech generate_speech synthesize_speech create_voiceover generate_voiceover generate_voice_over create_voice_over generate_voice tts',
 music:'create_music generate_music text_to_music compose_music generate_soundtrack create_soundtrack generate_score',
 image:'generate_image text_to_image create_image generate_illustration generate_vector_illustration',
 '3d':'create_3d_scene create_scene generate_3d_scene generate_3d_model 3d_generate_3d_model create_3d_model text_to_3d generate_3d create_mesh',
 design:'create_design generate_design generate_figma_design create_brand_design design_logo create_logo generate_logo create_design_from_brand_template',
 assets:'search_assets find_assets_by_id search_designs get_design_context get_asset get_assets fetch_asset retrieve_asset search_files find_file get_file get_drive_item',
 cad:'cad_read_file read_cad_file read_dwg read_dxf read_cad read_native_drawing read_selected_open_native_document query_entities',
 evidence:'search_primary_sources search_sources search_standards search_papers search_publications search_articles search_evidence search_references web_search search_web search_documents search_knowledge_base'
};
export const connectorCapabilities=Object.freeze(Object.keys(actions));
const reasons={
 actor:['Sunuculu veya avatarla anlatılan sahne','Presenter or avatar scene'],
 lipsync:['İzinli konuşma ile dudak eşleme','Lip sync with authorized dialogue'],
 video:['Yeni görüntü üretimi','Generate original footage'],
 voice:['Metinden seslendirme','Narration from text'],
 music:['Özgün müzik bestesi','Original music composition'],
 image:['Özgün sabit görsel','Original still image'],
 '3d':['Düzenlenebilir üç boyutlu model veya sahne','Editable 3D model or scene'],
 design:['Marka tasarımı','Brand design'],
 assets:['Belirtilen kaynağı bulma','Locate the specified asset'],
 cad:['Belirtilen çizimin geometrisini okuma','Read geometry from the specified drawing'],
 evidence:['Belirtilen iddia için birincil kaynak arama','Find primary evidence for the requested claim']
};
const lookup=new Map();
for(const [kind,names] of Object.entries(actions))
 names.split(' ').forEach((name,rank)=>lookup.set(name,{kind,rank}));
const normalize=s=>clean(s.replace(/([a-z])([A-Z])/g,'$1_$2')).replace(/[.:-]+/g,'_');
const safeName=/^[\p{L}\p{N}_][\p{L}\p{N}_.-]{0,191}$/u;
const unsafe=/(?:^|_)(?:delete|publish|unpublish|send|email|post|upload|share|remove|trash|deploy|execute|exec|eval|run|code|shell|script|invoke|command|token|auth|secrets?|credentials?|password|api_key|clone|payment|pay|billing|rent|rental|admin|webhook|write|overwrite|update|drop|grant|uninstall|install|bulk|batch|list|all)(?:_|$)/;
function identify({server,tool},mapped){
 if(!safeName.test(server)||!safeName.test(tool))return;
 const qualified=normalize(tool).match(/^mcp__([a-z0-9_]+?)__(.+)$/);
 const host=normalize(server).replace(/^mcp__/,'').replace(/^codex_apps__/,'');
 const full=qualified?.[2]??normalize(tool);
 if(full.includes('__')||host.includes('__')||unsafe.test(normalize(tool))||unsafe.test(host))return;
 if(qualified&&qualified[1]!==host&&qualified[1]!=='codex_apps')return;
 let provider=host.replace(/_mcp$/,'');
 let action=full;
 if(!lookup.has(full)){
  // Hosts can expose either a plain action or an app-qualified inventory.
  if(host==='codex_apps'||qualified?.[1]==='codex_apps'){
   const words=full.split('_');
   for(let i=Math.max(1,words.length-6);i<words.length;i++){
    const suffix=words.slice(i).join('_');
    if(!lookup.has(suffix))continue;
    provider=words.slice(0,i).join('_');
    action=suffix;
    break;
   }
   if(full==='google_drive_search'||full==='google_drive_fetch'){
    provider='google_drive';
    action=full.slice(provider.length+1);
   }
   if(host!=='codex_apps'&&host!==provider)return;
   // Do not reinterpret a provider's product-specific action as a second
   // provider with fewer restrictions, e.g. a scene-builder video job.
   if(known.some(p=>provider.startsWith(p+'_')))return;
  }else if(full.startsWith(provider+'_'))action=full.slice(provider.length+1);
 }
 // Bare fetch/search are ambiguous everywhere else. Storage lookups also
 // require an explicit provider in the brief, plus a concrete asset.
 let spec=lookup.get(action)??(provider==='google_drive'&&['search','fetch'].includes(action)?{kind:'assets',rank:10}:null);
 if(!spec){
  if(!mapped)return;
  if(provider==='codex_apps'){
   // This catalog multiplexes apps. Require a vendor prefix so a provider
   // exclusion in the brief continues to apply to custom actions.
   provider=known.find(p=>full.startsWith(p+'_'))??full.split('_')[0];
   if(!full.startsWith(provider+'_'))return;
   action=full.slice(provider.length+1);
  }
  // The host may describe a vendor-specific operation, never a generic
  // executor, account operation, or a different meaning for a known name.
  const tokens=normalize(tool.replace(/([A-Z])([A-Z][a-z])/g,'$1_$2').replace(/(\d)([A-Z])/g,'$1_$2'));
  if(unsafe.test(tokens)||/^(?:search|fetch|tool|action|agent|api|mcp)$/.test(action)||
   /(?:^|_)(?:call|request|proxy|http|https|login|logout|authorize|revoke|approve|confirm|submit|cancel|download|destroy|erase|purge|reset|transfer|export|import|purchase|charge|subscribe|refund|dispatch|forward|on_behalf_of|status)(?:_|$)/.test(tokens))return;
  spec={kind:mapped,rank:100,mapped:true};
 }
 if(!/^[a-z][a-z0-9]{0,31}(?:_[a-z0-9]{1,32}){0,5}$/.test(provider)||
    /(?:^|_)(?:prepare|confirm|review|submit|run|cancel|edit|delete|send|upload|publish|download|execute|remove|create|generate)(?:_|$)/.test(provider))return;
 if(action==='query_entities'&&!/cad|dwg|dxf/.test(provider))return;
 return {server,tool,provider,action,...spec};
}

const known=['spline','heygen','higgsfield','canva','figma','google_drive','zwcad','elevenlabs','suno','runway','kling','dropbox','sharepoint'];
// Called once by trusted host code. An entry here never adds a tool to the
// live inventory. Only exact (case-sensitive) pairs may use the registration.
export function compileMappings(rows){
 const mappings=new Map();
 for(const row of rows){
  const key=row.server+'\0'+row.tool;
  const candidate=identify(row,row.capability);
  if(!candidate||candidate.kind!==row.capability||/^motion[-_]foundry$/i.test(row.server)||/^mcp__motion[-_]foundry__/i.test(row.tool))
   throw Error('Unsafe or conflicting host tool mapping.');
  if(mappings.has(key))throw Error('Duplicate host tool mapping.');
  mappings.set(key,candidate);
 }
 return mappings;
}
const common=/^(?:bir|herhangi|an|a|the|via|any|use|available|bagli|yuklu|codex_apps|mcp|tools?|media|studio|video|actor|image|3d|voice|music|assets?|audio|web|evidence|cad|design|speech|ai|search|brand|cloud|local|server|client|provider|custom)$/;
function providerPattern(name){
 const words=name==='google_drive'?'(?:google[ _-]?)?drive':name.split('_').join('[ _-]?');
 return new RegExp("\\b"+words+"(?:['’]?(?:da|de|ta|te|dan|den|tan|ten|daki|deki|taki|teki|yi|yu|i|u|la|le|yla|yle|in|un)|['’][ae])?\\b",'g');
}
const prohibitions=/\b(?:local[ -]only|only (?:work |use )?local\w*|(?:work|render|generate|stay) locally|offline|on[ -]device only|(?:no|without|avoid|disable|do not use|don['’]t use) (?:any |the )?(?:remote|external|online|internet|uploads?|cloud|connectors?|mcps?)|(?:do not|don['’]t|never) (?:upload|send|connect)|(?:sadece|yalnizca|yalniz|tamamen|sirf) (?:yerel\w*|lokal\w*|bilgisayar\w*)|(?:yerel\w*|lokal\w*) (?:calis\w*|uret\w*|kal\w*|araclarla|olarak|yap\w*)|cevrimdisi|internetsiz|bulutsuz|(?:bulut\w*|harici\w*|dis (?:hizmet|servis|arac)\w*|uzak\w*|internet\w*|mcp\w*|eklenti\w*|disari\w*)(?: \w+){0,4} (?:kullanma(?!k\b|yi\b|ya\b|ni(?:zi)? istiyor\w*|n(?:iz)?a (?:izin|onay) ver(?:iyo|ebil)\w*)\w*|gonderme(?!k\b|yi\b|ye\b)\w*|(?:kullanmak|gondermek|yuklemek|baglanmak) istemiyo\w*|istem(?:iyo|em|ez|eyiz)\w*|yok|yasak\w*|olmasin|olmadan|baglanma(?!k\b|yi\b|ya\b)\w*|cikma\w*|yukleme(?!k\b|yi\b|ye\b)\w*))\b/;
const privateDevice=/\b(?:(?:sadece|yalnizca|yalniz|sirf|tamamen) (?:kendi |benim |bu |benim kendi )?(?:bilgisayar|cihaz|makine|mac|pc|sistem)\w*|(?:on |use |stay on )?(?:my |this )?(?:computer|device|machine|mac|pc) only|only (?:on |use )(?:my |this )?(?:computer|device|machine|mac|pc)|(?:keep|stay) (?:it |all |everything |the data )?(?:on (?:my |this )?(?:computer|device|machine|mac|pc)|local)|no (?:data )?(?:transfers?|sharing)|(?:data|files?) (?:must |should )?(?:never|not) (?:leave|be sent|be uploaded))\b/;
// "Paylaşmak" can introduce either a request or a refusal. Match the
// governing words in the same clause, separately from direct prohibitions.
const refusal=/(?:istem(?:iyo|em|ez|eyiz)\w*|yasak\w*|(?:izin|onay) (?:verm(?:iyo|em|ez|eyiz)\w*|yok))/;
const transfer=/(?:gonder(?:il)?me|aktar(?:il)?ma|paylas(?:il)?ma|kullanilma|yukle(?:n)?me|cikma|ilet(?:il)?me)/;
const transferBan=new RegExp(
 '\\b(?:veri\\w*|dosya\\w*|bilgi\\w*|disari\\w*|bulut\\w*|harici\\w*|mcp\\w*)(?: \\w+){0,5} '+transfer.source+
 '(?:(?:dan|den|yin(?:iz)?|y[ae]lim|sin(?:iz)?|yacak\\w*|yecek\\w*|m[ae]li\\w*|z\\w*)?|\\w* '+refusal.source+')\\b');
const cloudRefusal=new RegExp(
 '\\b(?:bulut\\w*|harici\\w*|dis (?:hizmet|servis|arac)\\w*|uzak\\w*|internet\\w*|mcp\\w*|eklenti\\w*) '+
 '(?:(?:\\w+ ){0,4}(?:kullan|baglan|yukle|gonder)\\w* )?'+refusal.source+'\\b');
const negativeBefore=/\b(?:no|never|without|avoid|exclude|except|not|do not|don['’]t)(?: using| use| include| add| create| generate| with| any| a| an| the){0,3}\s*$/;
const declinedAction=new RegExp('^\\s*(?:(?:da|de|ile|yi|yu) )?(?:(?:kullan|ekle|calis)\\w* )?'+refusal.source+'\\b');
const negativeAfter=/^\s*(?:(?:da|de|ile|yi|yu)\s+)?(?:kullanma(?!k\b|yi\b|ya\b|ni(?:zi)? istiyor\w*|n(?:iz)?a (?:izin|onay) ver(?:iyo|ebil)\w*)\w*|ekleme\w*|yapma\w*|uretme\w*|olusturma\w*|olmasin|olmadan|istemiyo\w*|yok|haric|yerine|degil|yasak|excluded|disabled)\b/;
function excluded(text,index,word){
 const after=text.slice(index+word.length,index+word.length+64);
 return negativeBefore.test(text.slice(Math.max(0,index-80),index))||negativeAfter.test(after)||declinedAction.test(after);
}

const video=/\b(?:video\w*|klip\w*|film\w*|footage|shots?|clips?|sahne\w*|scenes?)\b/;
const create=/\b(?:uret\w*|tasarla\w*|olustur\w*|hazirla\w*|modelle\w*|yarat\w*|ciz\w*|generate\w*|produce\w*|make|create\w*|design|build|author)\b/;
const edit=/\b(?:duzenle\w*|videomu|videolarimi|yeniden boyutlandir\w*|kisalt\w*|altyazi\w*|kes|kirp\w*|montaj\w*|birlestir\w*|trim\w*|edit(?:ing|s|ed)?|cut|join|merge|crop|resize|shorten|subtitle\w*|normalize|upscale|mevcut|existing|uploaded)\b/;
const external=/\b(?:mcp|bulut\w*|bagli arac\w*|cloud|online|connector\w*)\b/;
const music=/\b(?:muzi[kg]\w*|beste\w*|music|soundtrack|score|song|melodi\w*)\b/;
const actor=/\b(?:avatar\w*|sunucu\w*|sanal oyuncu\w*|dijital oyuncu\w*|talking head|presenter\w*|virtual actor|digital actor|speaking host|konusan karakter\w*)\b/;
const three=/\b(?:3[db]|uc boyutlu|three[ -]dimensional|glb|gltf)\b/;
const asset=/\b(?:logo\w*|arsiv\w*|dosya\w*|asset\w*|brand kit|marka kiti\w*|gorsel\w*|tasarim\w*|fotograf\w*|video\w*|files?|images?|photos?|footage|designs?|templates?)\b/;
const search=/\b(?:bul|ara|search|find|look up|locate)\b/;
const negativeGroup=/\b(?:seslendirme|muzik|avatar|anlatici|dis ses|sunucu|dublaj|dudak senkronu)(?:\s*(?:,|\bve\b|\bya da\b|\bveya\b)\s*(?:seslendirme|muzik|avatar|anlatici|dis ses|sunucu|dublaj|dudak senkronu)){0,6}\s+(?:olmasin|olmadan|kullanma(?!k\b|yi\b|ya\b|ni(?:zi)? istiyor\w*|n(?:iz)?a (?:izin|onay) ver(?:iyo|ebil)\w*)\w*|ekleme\w*|istemiyo\w*|yok)\b|\b(?:avoid|without|no|do not use)\s+(?:music|(?:talking )?(?:avatars?|presenters?)|narration|voice[ -]?over|lip[ -]?sync)(?:\s*(?:,|\band\b|\bor\b)\s*(?:music|(?:talking )?(?:avatars?|presenters?)|narration|voice[ -]?over|lip[ -]?sync)){0,6}\b/g;

// Requests for motion graphics, editing and the output format alone are local.
// Quoted copy and negative clauses never authorize or trigger a connector.
function needs(s,named,muted){
 const out=new Set(),remote=named||external.test(s);
 const has=re=>{
  const match=s.match(re);
  return !!match&&!excluded(s,match.index,match[0]);
 };
 const add=(test,key)=>{if(test)out.add(key)};
 add(has(/\b(?:dwg|dxf|cad|zwcad|autocad)\b/)&&!/\b(?:stil|style)\b/.test(s),'cad');
 add(has(/\b(?:kaynak\w*|kanit\w*|iddia\w*|standart\w*|veri\w*|resmi|gercek\w*|fact\w*|evidence|standards?|claims?|sources?|references?|citations?|studies|research)\b/)&&
  /\b(?:dogrula\w*|kontrol et\w*|arastir\w*|kaynak goster\w*|bul|tara\w*|search|verify|research|fact[ -]check|cite|find|check|validate|look up)\b/.test(s),'evidence');
 add(has(asset)&&/\b(?:bul|ara|getir\w*|arsiv\w*|search|find|retrieve|fetch|look up|locate)\b/.test(s)||
  named&&has(asset)&&/\b(?:mevcut|hazir|existing|from|kullan\w*|al|oku|read|indir|use (?:the |my |an? )?(?:logo|brand|photo|asset|image|file))\b/.test(s)&&!create.test(s),'assets');
 add(has(three)&&((remote||create.test(s))&&/\b(?:model\w*|mesh|editable|duzenlenebilir|glb|gltf)\b/.test(s)||remote&&/\b(?:sahne\w*|scene\w*)\b/.test(s)),'3d');
 add(has(/\b(?:marka tasarim\w*|marka sablon\w*|kapak\w*|brand design|brand template|poster|thumbnail|logo\w*|afis\w*|tasarim\w*)\b/)&&
  create.test(s)&&!out.has('assets')&&(!video.test(s)||named)&&!/\b(?:animasyon\w*|animat\w*|reveal|canlandir\w*)\b/.test(s),'design');
 add(has(/\b(?:gorsel\w*|fotograf\w*|illustration|illustrasyon\w*|still image|images?|photos?)\b/)&&
  create.test(s)&&!out.has('assets')&&!out.has('design')&&(!video.test(s)||/\b(?:still|sabit|referans|reference)\b/.test(s)),'image');
 add(!muted&&has(/\b(?:lip[ -]?sync\w*|dudak (?:esle\w*|senkron\w*))\b/),'lipsync');
 add(!muted&&has(/\b(?:seslendir\w*|dis ses\w*|anlatici\w*|sesli anlatim\w*|voice[ -]?over\w*|narrat\w*|text[ -]to[ -]speech|tts)\b/),'voice');
 add(!muted&&has(music)&&!/\b(?:muziksiz|mute|remove music)\b/.test(s)&&
  (remote||/\b(?:ozgun|beste\w*|compose\w*|original|generate|create (?:background )?music|muzi[kg]\w* (?:uret|yap|olustur)\w*)\b/.test(s)),'music');
 add(has(actor)&&!edit.test(s),'actor');
 add(!out.size&&has(video)&&!edit.test(s)&&
  (remote||/\b(?:text[ -]to[ -]video|metinden video|yapay zeka\w*|ai[ -](?:generated|video|film)|photoreal\w*|fotogercekci\w*|live[ -]action|gercek oyuncu\w*)\b/.test(s)),'video');
 return out;
}

export function chooseConnectors(brief,inventory,mappings=new Map()){
 const result={selected:[],unmatched:[],localOnly:false};
 const raw=clean(unquoted(brief.prompt.replace(/^\s*>.*$/gm,' ').replace(/`[^`]*`|“[^”]*”|"[^"]*"|«[^»]*»/g,' '))).replace(/\s+/g,' ');
 if(brief.localOnly||brief.mode==='local'||prohibitions.test(raw)||privateDevice.test(raw)||transferBan.test(raw)||cloudRefusal.test(raw))return {...result,localOnly:true};
 const candidates=inventory.map(pair=>mappings.get(pair.server+'\0'+pair.tool)??identify(pair)).filter(Boolean);
 // Keep an explicitly named mapped provider in scope even while offline.
 const providers=new Set([...known,...candidates.map(x=>x.provider)]);
 for(const {provider} of mappings.values())providers.add(provider);
 // Explicit MCP names can be absent. Do not reroute an unavailable named
 // provider to a different account just because it offers the same action.
 for(const m of raw.matchAll(/\b([a-z][a-z0-9_-]{1,45}) (?:mcp|connector)\b/g)){
  const name=m[1].replace(/-+/g,'_');
  if(/^[a-z0-9]+(?:_[a-z0-9]+){0,5}$/.test(name))providers.add(name);
 }
 const blocked=new Set(),mentioned=new Map(),matches=[];
 for(const p of providers){
  if(common.test(p)||p.length<2||p.length>64)continue;
  for(const m of raw.matchAll(providerPattern(p)))
   matches.push({p,start:m.index,end:m.index+m[0].length,no:excluded(raw,m.index,m[0])});
 }
 // A negation can apply to a whole list, in either word order.
 matches.sort((a,b)=>a.start-b.start);
 for(let i=0;i<matches.length;){
  let j=i+1;
  while(j<matches.length&&/^\s*(?:,|ve|veya|ya da|or|and|&)\s*$/.test(raw.slice(matches[j-1].end,matches[j].start)))j++;
  const group=matches.slice(i,j);
  const no=group.some(m=>m.no);
  for(const {p} of group){
   if(no)blocked.add(p);
   else mentioned.set(p,providerPattern(p));
  }
  i=j;
 }
 const text=positiveDirection(raw.replace(negativeGroup,' '));
 const muted=silentAudio(text);
 const requests=new Map();
 for(const part of text.split(/[.,;!?]|\b(?:and|ve|but|ama)\b/)){
  const scoped=[...mentioned].filter(([,pat])=>part.match(pat)).map(([p])=>p);
  const chosen=scoped.length?scoped:mentioned.size===1?[...mentioned.keys()]:[];
  for(const kind of needs(part,scoped.length>0,muted)){
   if(!requests.has(kind)||scoped.length)requests.set(kind,{chosen,part});
  }
 }
 for(const [capability,{chosen:wanted,part}] of requests){
  const matches=candidates.filter(c=>c.kind===capability&&![...blocked].some(p=>c.provider===p||c.provider.startsWith(p+'_'))&&
   (!wanted.length||wanted.includes(c.provider))&&
   (c.action!=='create_design_from_brand_template'||/template|sablon/.test(part))&&
   (c.action!=='read_selected_open_native_document'||/selected|acik|sec(t|il)/.test(part))&&
   (!c.mapped||wanted.length||!['assets','evidence'].includes(capability))&&
   (capability!=='evidence'||wanted.length||!/documents|knowledge_base/.test(c.action))&&
   (capability!=='assets'||wanted.length||/asset/.test(c.action)));
  const rank=c=>capability==='assets'&&search.test(part)&&/search|find/.test(c.action)?c.rank-20:
   capability==='design'&&c.action==='create_design_from_brand_template'?-1:c.rank;
  matches.sort((a,b)=>rank(a)-rank(b)||a.server.localeCompare(b.server,'en')||a.tool.localeCompare(b.tool,'en'));
  if(!matches.length){result.unmatched.push(capability);continue}
  const {server,tool}=matches[0];
  result.selected.push({server,tool,capability,reason:reasons[capability][brief.language==='en'?1:0]});
 }
 return result;
}
