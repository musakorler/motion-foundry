// Local previews only. Handoffs are made from numbers and fixed identifiers.
// Never forward a brief, an original filename, a host catalog or credential.
import {existsSync} from 'node:fs';
import {z} from 'zod';
import {hf} from './runtime.js';
import {shotcraft} from '../scripts/shotcraft.js';
import {checkManifest} from './openmontage.js';

const catalog=[
 ['heygen-com/hyperframes','HyperFrames','Apache-2.0','native','Düzenlenebilir HTML zaman çizelgesi','Editable HTML timeline'],
 ['OpenMontageInc/OpenMontage','OpenMontage','AGPL-3.0','handoff','Belgesel kurgusu için zamanlama notu','Documentary montage timing brief'],
 ['browser-use/video-use','video-use','MIT','handoff','Kaynak sesli kesim listesi (EDL)','Cut list with source audio (EDL)'],
 ['lemomo-ai/lemo-opuscar','Lemo-Opuscar','MIT / CC BY-NC 4.0 / CC BY 4.0','handoff','Özgün görsel dil için stil çalışması','Original style study'],
 ['Vincentwei1021/video-shotcraft','Video Shotcraft','Apache-2.0','reference','Çekim kartlarıyla plan listesi','Shot list with reference cards'],
 ['latent-spaces/brag','brag','MIT','handoff','Ürün tanıtımı için sahne akışı','Product launch outline'],
 ['zhouxiaoka/autoclip','AutoClip','MIT','handoff','Dikey kısa klipler için kesim planı','Cut plan for vertical shorts'],
 ['nexu-io/openmotion','OpenMotion','Apache-2.0','handoff','İçe aktarılacak HTML proje dosyası','Importable project entry file'],
 ['JuneYaooo/rea-video','rea-video','Apache-2.0','handoff','Plan bazında inceleme komutları','Shot inspection commands'],
 ['kajisho5/ffmpeg-skill','ffmpeg-skill','MIT','handoff','Seçili aralıkları birleştiren komut','Command to join selected ranges']
].map(([repo,name,license,mode,tr,en])=>({id:repo.split('/')[1].toLowerCase(),repo,name,license,mode,tr,en}));

const seconds=z.number().min(0).max(86400);
const sizes={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080],'4:5':[1080,1350],'2.39:1':[2582,1080]};
export const videoToolsSchema=z.strictObject({
 language:z.enum(['tr','en']).default('tr'),
 tool:z.enum(catalog.map(item=>item.id)).optional(),
 fps:z.union([24,25,30,60].map(f=>z.literal(f))).default(24),
 aspect:z.enum(Object.keys(sizes)).default('16:9'),
 cuts:z.array(z.strictObject({start:seconds,end:seconds})).min(1).max(40).optional()
});
const rounded=n=>+n.toFixed(6);
const json=data=>JSON.stringify(data,null,2)+'\n';
function composition({aspect,fps},cuts,duration){
 const [width,height]=sizes[aspect];
 const media=cuts.flatMap(({start,at,length},i)=>{
  const timing='class="clip" src="source.mp4" data-start="'+at+'" data-duration="'+length+'" data-media-start="'+start+'"';
  return ['<video id="picture-'+i+'" '+timing+' data-track-index="0" muted playsinline></video>',
   '<audio id="sound-'+i+'" '+timing+' data-track-index="1" data-volume="1"></audio>'];
 });
 return ['<!doctype html>','<html><head><meta charset="utf-8"><title>Motion Foundry</title>',
  '<style>body{margin:0;background:#000}main{position:relative;width:'+width+'px;height:'+height+'px;overflow:hidden}video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}</style>',
  '</head><body>','<main id="main" data-composition-id="main" data-no-timeline data-start="0" data-fps="'+fps+
  '" data-width="'+width+'" data-height="'+height+'" data-duration="'+duration+'">',
  ...media,'</main></body></html>',''].join('\n');
}
function prepare(input,cuts,duration,t){
 const {tool,aspect,fps}=input;
 const file=(filename,format,content,note)=>({filename,format,content,note});
 const manual=t('Yalnızca inceleme taslağıdır. Ayrı aracı ve paylaşılacak verileri doğrulayın.',
  'Review draft only. Check the separate tool and any data you intend to share.');
 const labels=cuts.map(({start,end,at,length},i)=>(i+1)+'. '+start+'–'+end+' s → '+at+'–'+rounded(at+length)+' s');
 const brief=(intro,roles)=>file(tool+'.md','markdown',[
  intro,'',aspect+' · '+fps+' fps · '+duration+' s',
  t('Kaynak → Kurgu','Source → Edit'),...labels.map((l,i)=>l+' · '+roles[Math.min(i,roles.length-1)]),
  '',t('Sadece planı hazırla. Kurulum, aktarım, ücretli işlem, ses üretimi veya render başlatma.',
   'Plan only. Do not install, transfer data, spend credits, generate sound or render.'),''
 ].join('\n'),manual);
 switch(tool){
  case 'hyperframes':
  case 'openmotion':
   return file('index.html','html',composition(input,cuts,duration),tool==='hyperframes'?
    t('Yeni klasörde index.html ile sesli source.mp4 dosyasını yan yana koyun. Yerel HyperFrames ile açıp kesimleri denetleyin.',
     'Place index.html next to an authorized source.mp4 with audio in a new folder. Check the cuts in local HyperFrames.'):
    t('index.html ve sesli source.mp4 dosyalarını aynı klasöre koyun. Klasörü ZIP yapıp OpenMotion → All projects → Import projects ile açın. Sürüm uyumunu kontrol edin.',
     'Place index.html and an authorized source.mp4 with audio in one folder. ZIP it for OpenMotion → All projects → Import projects. Check engine compatibility.'));
  case 'openmontage':{
   const pipeline='documentary-montage';
   const manifest=checkManifest(process.env.MOTION_OPENMONTAGE_DIR,pipeline);
   return {...file('openmontage.json','json',json({pipeline,timing:{durationSeconds:duration,fps,aspect,
    frameRanges:cuts.map(c=>[Math.round(c.at*fps),Math.round((c.at+c.length)*fps)]),
    sourceSeconds:cuts.map(c=>[c.start,c.end])},
    instruction:t('Belgesel kurgusunu planla. Bitiş karesi hariçtir. Aktarım veya üretim başlatma.',
     'Plan a documentary edit. End frames are exclusive. No transfers or production.')}),manual),manifest};
  }
  case 'video-use':
   return file('edl.json','json',json({version:1,sources:{A:'source.mp4'},
    ranges:cuts.map(({start,end})=>({source:'A',start,end})),total_duration_s:duration}),
    t('edl.json dosyasını izinli source.mp4 ile aynı dizine koyun. video-use helpers/render.py için taslaktır. Yazıya dökme gerektirmez.',
     'Keep edl.json beside an authorized source.mp4 for video-use helpers/render.py. No transcription is required for this cut list.'));
  case 'autoclip':
   if(cuts.length>20||cuts.some(c=>c.end-c.start<.5))throw Error(t('AutoClip en fazla 20 kesit alır. Her biri en az 0,5 saniye olmalı.',
    'AutoClip supports up to 20 clips of at least 0.5 seconds each.'));
   return file('plan.json','json',json({clips:cuts.map(({start,end},i)=>({title:t('Kesit ','Clip ')+(i+1),start,end})),
    platforms:['youtube_shorts'],portrait_layout:'blur',subtitles:false,brand_outro:false}),
    t('Her kesit ayrı bir dikey Shorts çıktısıdır. Hazırlanmış yerel AutoClip projesinin kimliğiyle inceleyin.',
     'Each cut targets a separate vertical Short. Review with the ID of a prepared local AutoClip project.')+' autoclip render PROJECT_ID --plan plan.json');
  case 'ffmpeg-skill':
   return file('ffmpeg-skill.txt','text','ffmpeg-skill edit '+cuts.map(c=>'source.mp4@'+c.start+'-'+c.end).join(' ')+
    ' -o assembly.mp4\n',t('Kaynak oranını korur. source.mp4 ve boş hedef adıyla ayrı bir klasörde komutu kontrol edin.',
     'Keeps source aspect. Review in a separate folder with source.mp4 and an unused output name.'));
  case 'rea-video':
   return file('review.txt','text',cuts.map(({start,end,length},i)=>
    'rea-video tiles source.mp4 --start '+start+' --end '+end+' --every '+Math.max(.01,rounded(length/8))+' -o shot-'+(i+1)+'.jpg').join('\n')+'\n',
    t('İzinli source.mp4 için her aralıktan yaklaşık sekiz örnek kare ister. Tam analiz veya yeniden yapım içermez.',
     'Requests about eight samples per range from an authorized source.mp4. This is a visual check only.'));
  case 'video-shotcraft':
   return brief(t('Video Shotcraft kartlarını karşılaştır. Her plan için uygunluğu ve kadraj riskini belirt.',
    'Compare Video Shotcraft cards. Note suitability and framing risks per shot.'),
    ['spotlight-hero-card','deck-deal-flyin','row-embed']);
  case 'brag':
   return brief(t('brag için kısa ürün tanıtımı. Yalnızca doğrulanmış ürün davranışlarını kullan. Seslendirme ekleme.',
    'Plan a concise launch for brag using verified product actions only. Omit voiceover.'),
    [t('Sorun ve kullanıcı','Problem and audience'),t('Tek bir ürün eylemi','One product action'),t('Sonuç ve kapanış','Outcome and close')]);
  case 'lemo-opuscar':
   return brief(t('Lemo-Opuscar için sıfırdan özgün bir stil öner. Örnek film, varlık veya hazır istem kopyalama.',
    'Propose an original Lemo-Opuscar style from scratch. Avoid copying examples, assets or existing prompts.'),
    [t('Görsel motif ve palet','Motif and palette'),t('Hareket ve geçiş','Movement and transition'),t('Görsel devamlılık','Visual continuity')]);
 }
}

export function videoTools(data={}){
 const input=videoToolsSchema.parse(data);
 const t=(tr,en)=>input.language==='tr'?tr:en;
 const tools=catalog.map(({tr,en,...item})=>({...item,url:'https://github.com/'+item.repo,summary:t(tr,en),
  available:item.id==='hyperframes'?existsSync(hf):item.id==='video-shotcraft'?existsSync(shotcraft):null}));
 const result={tools,invoked:false,sent:false,runtimeVerified:false};
 if(!input.tool&&!input.cuts)return result;
 let cursor=0;
 const cuts=(input.cuts??[{start:0,end:3},{start:3,end:6}]).map(c=>{
  const start=rounded(c.start),end=rounded(c.end),at=rounded(cursor),length=rounded(end-start);
  if(length*input.fps<1-1e-4)throw Error(t('Her kesit en az bir kare olmalı.','Each cut must span at least one frame.'));
  cursor+=length;
  return {start,end,at,length};
 });
 const duration=rounded(cursor);
 if(duration>600)throw Error(t('Toplam süre 600 saniyeyi aşamaz.','Keep the total duration within 600 seconds.'));
 if(!input.tool)return result;
 return {...result,tool:input.tool,example:!input.cuts,duration,handoff:prepare(input,cuts,duration,t)};
}
