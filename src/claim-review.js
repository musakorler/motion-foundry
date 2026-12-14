// A local copy review, not a truth check. A URL, an approval flag and words
// such as "verified" in creative data never constitute supporting evidence.
import {clean} from './intent.js';

const reasons={
 environmental:['Çevresel fayda veya etki iddiası','Environmental impact or benefit'],
 certification:['Sertifika, sınıf veya derecelendirme iddiası','Certification, grade or rating'],
 metric:['Sayısal sonuç veya karşılaştırma','Quantified result or comparison'],
 guarantee:['Vaat veya garanti','Promise or guarantee'],
 validation:['Doğrulama veya kanıt iddiası','Claim of testing or validation'],
 ranking:['Üstünlük, ödül veya liderlik iddiası','Superiority, award or leadership']
};
const normalize=text=>clean(text.normalize('NFKC')).replace(/\p{Cf}/gu,'').replace(/[‐‑‒–—−-]+/g,' ').replace(/\s+/g,' ').trim();

// Read copy from standard or nested briefs, project layers, subtitles and
// dialogue. Never review file names, binary payloads, logs or camera metadata.
const copy=/^(?:prompt|idea|brief|description|goal|title|subtitles?|headline|detail|endcard|brand|tagline|slogan|cta|text|copy|captions?|label|message|claims?|lines?|script|voiceover|narration|dialogue|(?:spoken|on_?screen|input|script|caption)_?text|body|overlay|content|input|instructions|query)$/i;
const metadata=/^(?:negative|negativePrompt|memory|guidance|sources?|references?|evidence|review|report|qa|tools?|toolPlan|metadata|assets?|keys|history|presets|colors?|camera|environment|particles|sounds)$/i;
const chartTopic=/\b(?:karbon|emisyon|enerji|elektrik|tasarruf|atik|su tuketim|satis|gelir|ciro|memnuniyet|azaltim|verimlilik|buyume|carbon|emissions?|energy|savings?|reduction|revenue|sales|satisfaction|performance|efficiency|growth|waste|water use)\w*/;
function* copyFields(input){
 const seen=new WeakSet(),todo=[{data:input,path:'$',read:true}];
 while(todo.length){
  const {data,path,read}=todo.pop();
  if(typeof data==='string'){
   if(read)yield {text:data,path};
   continue;
  }
  if(!data||typeof data!=='object'||seen.has(data))continue;
  seen.add(data);
  if(Array.isArray(data)){
   for(let i=data.length-1;i>=0;i--)todo.push({data:data[i],path:path+'['+i+']',read});
   continue;
  }
  // Graphs can present claims with the number and label stored separately.
  if(Array.isArray(data.values)){
   const topic=[data.headline,data.title,data.detail].filter(s=>typeof s==='string').join(' ');
   for(const [i,item] of data.values.entries()){
    if(!Number.isFinite(item?.value)||typeof item.label!=='string')continue;
    const text=topic+' '+item.label+' '+item.value;
    if(chartTopic.test(normalize(text)))yield {text:text.trim(),path:path+'.values['+i+']',chart:true};
   }
  }
  for(const [key,value] of Object.entries(data).reverse()){
   if(metadata.test(key))continue;
   const visible=copy.test(key)||(key==='value'&&data.kind==='text');
   if(visible||value&&typeof value==='object')todo.push({data:value,path:path+'.'+key,read:visible});
  }
 }
}

// Split quoted copy from surrounding requests so "Display ‘30% saved’?" is
// checked. A direction to omit that very phrase should not create a claim.
const quote=/"([^"\n]+)"|“([^”\n]+)”|‘([^’\n]+)’|«([^»\n]+)»|(?<!\w)'([^'\n]+)'(?!\w)/g;
const omitBefore=/\b(?:avoid|omit|remove|without|do not|don['’]t|never|no)(?: (?:say|saying|include|including|show|showing|write|use|make|claim|claiming|display|mention|promise|the|a|claim that|that|claims?|such as|phrase|words?)){0,5}[: ,]*$/;
const omitAfter=/^(?:(?:ifade|soylem|iddia|vaat|soz|metin|gibi|yazi)\w*\s+){0,4}(?:yazma|kullanma|ekleme|gosterme|soyleme|deme|iddia etme|verme|olmasin|istemiyor|kacin|sil\b|cikar\b)/;
const subjectAfter=/^(?:danismanli|hakkinda|konulu|kavram|egitim|nedir|ne demek|consulting|consultancy|explained|training|process)/;
function* fragments(input){
 const text=input.replace(/(?:https?:\/\/|www\.)[^\s"“”«»]+/gi,' ');
 const remainder=text.replace(quote,(full,...args)=>{
  const position=args.at(-2),start=normalize(text.slice(Math.max(0,position-100),position));
  const end=normalize(text.slice(position+full.length,position+full.length+100));
  if(omitBefore.test(start)||omitAfter.test(end))return ' ';
  return '\n'+full.slice(1,-1)+(subjectAfter.test(end)?' ':'\n');
 });
 for(const fragment of remainder.split(/(?<!\d)\.|\.(?!\d)|[!;\n]|(?<=\?)|,\s+|\s+(?:ama|fakat|ancak|but|instead)\s+/iu)){
  const line=fragment.trim();
  if(!line||line.endsWith('?'))continue;
  const s=normalize(line);
  if(/^(?:please )?(?:do not|don['’]t|avoid|never|omit|without) (?:use|mention|include|promise|show|claim|suggest|say|display|state|make|guarantee|write|advertise|claiming|saying|making|any)\b/.test(s))continue;
  if(/^(?:no|without|avoid) (?:[^,]{0,60} )?(?:claims?|percentages?|guarantees?|statements?|promises?)$/.test(s))continue;
  if(/\b(?:kullanma|yazma|ekleme|soyleme|gosterme|iddia etme|vaat etme|deme|verme|bulunma|iddia\w* (?:olmasin|yok|istemiyorum))(?:yin|yiniz|dan|den)?$/.test(s))continue;
  yield line;
 }
}

const standard=/\b(?:leed|breeam|edge|well|sites|yes ?tr|dgnb|gresb|epd|fsc|pefc|iso \d{4,5})\b/;
const grade=/\b(?:platinum|gold|silver|bronze|altin|gumus|platin|excellent|outstanding|advanced|certified|certification achieved|sertifikali|sertifikasi(?:ni)? (?:al|kazan|sahib|mevcut|var)|belgeli|belgesi(?:ni)? (?:al|kazan|mevcut|var)|derecesi|puan\w*|seviye\w*|onayli|kazand|aldik|achieved|awarded|earned|attained|gresb (?:score |skoru )?\d{1,3}\b)/;
const certified=/\b(?:sertifikali\w*|akredite\w*|sertifikalandirildi\w*|sertifikaya sahib\w*|sertifika(?:sini)? (?:aldi|kazan|elde et|almi)\w*|certified|accredited|(?:achieved|received|earned) (?:a )?certification|[a-g]\+* enerji sinifi|energy class [a-g])\b/;
const rating=/\b(?:[1-5](?:[,.]\d+)?\s*(?:stars?\b|yildiz\w*|★)|\d+(?:[,.]\d+)?\s*\/\s*(?:5|10|100)\b|\d+(?:[.,]\d+)?\s*(?:puan\w*|out of (?:5|10|100))\b)|★{2,}/;
const green=[
 /\b(?:net ?(?:zero|sifir)|zero (?:carbon|emissions?|waste|impact|pollution)|sifir (?:karbon|atik|emisyon|salim|cevre|kirlilik)|(?:carbon|co2|climate|emissions?|plastic|pollution|waste) (?:free|neutral|positive|negative)|(?:karbon|iklim|co2) (?:notr|pozitif|negatif)|karbonsuz|emisyonsuz|atiksiz|plastiksiz|plastik icermez)\w*/,
 /\b(?:(?:eco|environmentally|environment|planet|climate|earth|nature) ?friendly|(?:cevre|doga|iklim|gezegen|dunya) dostu|cevreci|cevreye (?:duyarli|zarar vermez|zararsiz)|greenest|(?:gezegeni|dogayi|dunyayi) (?:koru|kurtar)|sav(?:e[sd]?|ing) the (?:planet|world|earth))\w*/,
 /\b(?:geri donusturul\w*|biyobozunur|yenilenebilir (?:kaynak|enerji) (?:kullan|ile uret)|recycl(?:ed|able)|biodegradable|compostable|made (?:from|with) renewable|powered by renewable|enerji verimli\b|energy efficient\b|low carbon|dusuk karbonlu)\w*/,
 /\b(?:surdurulebilir|daha yesil|yesil) (?:urun|marka|uretim|cozum|ambalaj|malzeme|bina|proje|yapi|tasarim|gelecek)\w*|\b(?:sustainable|greener|green) (?:products?|packaging|materials?|solutions?|buildings?|construction|manufacturing|future)\b/,
 /\b(?:we are sustainable|we are green|surdurulebiliriz|surdurulebilirdir|tamamen surdurulebilir|fully sustainable|daha yesil bir gelecek|daha surdurulebilir|no (?:waste|emissions?|carbon)|uses? (?:only )?renewable energy)\b|^(?:surdurulebilir|sustainable)$/
];
const resource=/\b(?:enerji|elektrik|su\b|suyu|yakit|atik|cevre|karbon|co2|emisyon|sera gazi|salim|energy|electricity|water|fuel|waste|carbon|emissions?|environmental impact|footprint)\w*/;
const benefit=/\b(?:azalt(?:ir|ti|an|iyor|iyoruz|tik|il)|azaldi|dusur(?:ur|du|en|uyor)|sifira indir|sifirlad|daha dusuk|daha az|tasarruf\w* (?:sagl|ed|et)|korur|onler)\w*|\b(?:saves?|saved|cuts?|reduces?|reduced|lowers?|less|fewer|lower|avoided|eliminates?|offsets?)\b/;
const guarantees=/\b(?:garanti(?:si|li|dir|miz| ediyor\w*| ver\w*)?|kesin sonuc|hatasiz|risksiz|riski ortadan kaldir\w*|asla bozulmaz|guarantee[ds]?|guaranteeing|risk free|failsafe|never fails?|always works?|money back|zero risk|no risk|no side effects)\b/;
const validation=/\b(?:kanitlan(?:di|mis)\w*|ispatlan(?:di|mis)\w*|dogrulan(?:di|mis)\w*|onaylan(?:di|mis)\w*|(?:bagimsiz|bilimsel|uzman|klinik)\w* (?:olarak |tarafindan )?(?:test|dogrula|onay|kanit)\w*|proven|verified|validated|scientifically backed|clinically tested|independently tested|officially approved|approved by)\b/;
const ranking=/\b(?:en (?:iyi|hizli|guvenilir|ucuz|basarili|buyuk|guclu|verimli|dusuk|yuksek|yenilikci|cevreci|temiz|cok tercih edilen)\w*|(?:dunyanin|turkiye['’]?nin|sektorun|alaninda) (?:ilk|tek|lider|birinci)\w*|(?:dunya|pazar|sektor) lider\w*|lideriz|ilk ve tek|bir numara\w*|odullu|world['’]?s (?:first|only|leading)|best(?: selling)?|fastest|largest|cheapest|safest|most (?:trusted|efficient|popular|reliable)|market leader|industry leading|number one|award winning|top rated|unrivalled|unmatched)\b|#\s*1\b/;
// NFKC maps m² to m2. Match numbers together with a unit, not unit names alone.
const buildingMetric=/\b\d+(?:[.,]\d+)?\s*(?:(?:lux|lx|ppm|°\s*c|dba)\b|db\s*\(\s*a\s*\)|w\s*\/\s*(?:m2\s*[·⋅.*×]?\s*k\b|\(\s*m2\s*[·⋅.*×]?\s*k\s*\)))/;
// Spoken measurements can be written out. Require a measured outcome so
// camera turns ("yirmi derece dön") and educational examples stay usable.
const measuredTemperature=s=>/\b(?:olctuk|olculdu|kaydedildi|measured|recorded)\b/.test(s)&&
 /\b(?:sifir|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on|yirmi|otuz|kirk|elli|altmis|yetmis|seksen|doksan|yuz|\d+)\s+derece\b/.test(s)&&
 /\b(?:sicakli\w*|ortam|oda|hava|iceri\w*|santigrat|celsius)\b/.test(s);
const unit=/\b\d[\d.,]*(?:k|m| million| milyon|['’]?[dt][ea]n fazla)?\s*\+?\s*(?:kwh|mwh|gwh|kg|tons?|tonnes?|tco2|kgco2|co2e?|liters?|litres?|litre|m2|m3|metrekare|yil\w* deneyim|years? (?:of )?experience|(?:happy |satisfied )?(?:customers?|clients?|users?|projects?|countries|awards?|sales|installations?|downloads?|reviews?|views?)|(?:mutlu |basarili )?(?:musteri|proje|ulke|kullanici|odul|satis|indirme|izlenme)\w*|adet sat\w*|(?:x|times?|kat) (?:faster|better|more|less|daha|hizli|verimli|tasarruf))\b/;
const percentage=/(?:%\s*\d|\d\s*%|\d\s*(?:per ?cent|yuzde)\b|\byuzde\s+(?:\d+|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on|yirmi|otuz|kirk|elli|altmis|yetmis|seksen|doksan|yuz)\b)/;
// A production control has no place in a marketing comparison.
const control=/\b(?:opacity|scale|zoom|gain|volume|speed|brightness|transparency|slow motion|saturation|crop|opasite|opakli[kg]|saydamlik|seffaflik|ses seviyesi|muzi[kg]|kontrast|parlaklik|agir cekim|yakinlas|uzaklas|kucult|buyut|doygunluk|kadraj)\w*/;
const topic=/\b(?:nedir|nasil|hakkinda|konulu|kavram\w*|sureci\w*|kriterleri\w*|gereklilik\w*|danismanli\w*|egitim\w*|rehber\w*|anlat\w*|acikla\w*|what is|how (?:can|to|does|do)|consulting|consultancy|advisory|advice|requirements|process|guide|tutorial|explained|explain|introduction to|overview of)\b/;
const service=/\b(?:yesil bina (?:hizmet\w*|sertifikasyon\w*|sertifikasi|sertifikalari)|green building (?:services?|certifications?))\b/;
const quality=/\b(?:en iyi|best|en yuksek) (?:video|film|animasyon|kalite|goruntu|cozunurluk|quality|resolution|animation|shot|render|possible|sekilde|results? possible)\w*/g;
const verifiedSource=/\b(?:verified (?:sources?|references?|data)|dogrulanmis (?:bilgi|veri|kaynak)\w*)\b/g;

function classify(line,chart){
 // Frame and shot counters such as “Generate only this shot (1/5, 2 s)”
 // are added to model prompts by the storyboard compiler.
 const s=normalize(line).replace(/\b(?:plani uret|shot|scene|take|frame|cekim|sahne|plan|kare) \(?(?:#\s*\d+|\d+\s*\/\s*\d+)\b|#\s*\d+ (?=shot\b|scene\b|sahne\b|plan\b)/g,' ');
 const education=(topic.test(s)||service.test(s))&&!/\b(?:our|we|biz|urunumu\w*|binami\w*|projemi\w*|aldik|kazandik|saglar\w*|sagladik|achieved|earned|saves?|reduces?)\b/.test(s);
 const kinds=[];
 if(rating.test(s)||(!education&&(certified.test(s)||standard.test(s)&&grade.test(s))))kinds.push('certification');
 if((!education&&green.some(pattern=>pattern.test(s)))||resource.test(s)&&benefit.test(s))kinds.push('environmental');
 if(guarantees.test(s))kinds.push('guarantee');
 if(validation.test(s.replace(verifiedSource,' ')))kinds.push('validation');
 if(ranking.test(s.replace(quality,' ')))kinds.push('ranking');
 if(chart||unit.test(s)||buildingMetric.test(s)||measuredTemperature(s)||percentage.test(s)&&(!control.test(s)||resource.test(s)||benefit.test(s)||/\b(?:discount|sales|tasarruf|memnuniyet|verimlilik|satisfaction|indirim|savings?)\b/.test(s)))kinds.push('metric');
 return kinds;
}

export function reviewClaims(input,language='tr'){
 const tr=language!=='en',findings=[],seen=new Set();
 for(const {text,path,chart} of copyFields(input)){
  for(const line of fragments(text)){
   for(const kind of classify(line,chart)){
    const key=kind+'\n'+normalize(line);
    if(seen.has(key))continue;
    seen.add(key);
    findings.push({kind,text:line,path,reason:reasons[kind][tr?0:1]});
   }
  }
 }
 if(!findings.length)return {status:'clear',findings,blockers:[]};
 const sample=findings[0].text.slice(0,120);
 const blockers=[tr?
  '“'+sample+'” için doğrulanabilir kaynak, kapsam, dönem ve karşılaştırma bazını paylaşın. Kanıt yoksa iddiayı çıkarın veya yalnızca hizmeti tarafsız biçimde tanıtın.':
  'Provide a verifiable source, scope, period and comparison baseline for “'+sample+'”. Otherwise remove the claim or describe only the service in neutral language.'];
 return {status:'needs_evidence',findings,blockers};
}
