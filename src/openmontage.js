// Optional, read-only handoff for a separate OpenMontage session. No agent
// instructions or executable code are loaded from the configured checkout.
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {isAbsolute,join} from 'node:path';
import {clean,unquoted} from './intent.js';
import {positiveDirection} from './direction-cues.js';

// SHA-256 of upstream pipeline_defs/*.yaml with LF endings. See docs/openmontage.md.
const digests={
 "animation": "985310eba70ab689cb8cc16d46710ec715df7e5f44cd5484894333dabbee45ac",
 "cinematic": "18beff9012614f94bdd06bd416052ddd496ac53fc2a4999cb0dac7d1caca4725",
 "clip-factory": "17670821d1a3b288bed72c020f8b67aa7cae03d0d1323ad65a48d4e5a6bc40c9",
 "documentary-montage": "7323f6994a2059989dab4dd357b925d4e1e890a99fe511002a8f640ffd9a5b1d",
 "localization-dub": "369cdc896d6009aebedd19732f71894933a74540f5728ebaad3ab4b929814bfe",
 "podcast-repurpose": "1ec667bc804ae9696c636f388b302af825b9dbb63e5936e8a1399fbd5a953928",
 "screen-demo": "6862febd4e4a957d9c8ca08ec25c93195b3213e9033005857c398672dc5911ac"
};
const routes=[
 ['localization-dub',/\b(?:dublaj\w*|dub(?:bing|bed)?|yerellestir\w*|locali[sz](?:e|ation)|translated subtitles|altyazi\w* cevir\w*)\b/],
 ['podcast-repurpose',/\bpodcast\w*\b/],
 ['clip-factory',/\b(?:long (?:video|footage)|uzun (?:vide|kay)\w*|multi[ -]clip)\b.*\b(?:shorts?|clips?|klip\w*|reels?)\b/s],
 ['documentary-montage',/\b(?:belgesel\w*|documentary|archival montage)\b/],
 ['screen-demo',/\b(?:screen (?:capture|recording|demo)|ekran (?:kaydi\w*|kaydini|gosterimi)|screencast)\b/],
 ['cinematic',/\b(?:trailer|teaser|fragman\w*|cinematic|sinematik)\b/],
 ['animation',/\b(?:animasyon\w*|animat(?:ion|ed)|motion graphics?)\b/]
];
export function checkManifest(dir,pipeline){
 if(!dir)return 'not_configured';
 if(!isAbsolute(dir)||!Object.hasOwn(digests,pipeline)||/^[\\/]{2}/.test(dir))return 'unverified';
 try{
  const folder=join(dir,'pipeline_defs'),path=join(folder,pipeline+'.yaml');
  if(!lstatSync(dir).isDirectory()||!lstatSync(folder).isDirectory())return 'unverified';
  const stat=lstatSync(path);
  if(!stat.isFile()||stat.size>128*1024)return 'unverified';
  const bytes=readFileSync(path,'utf8').replaceAll('\r\n','\n');
  return createHash('sha256').update(bytes).digest('hex')===digests[pipeline]?'matched':'unverified';
 }catch{return 'unverified'}
}
export function montageProposal(brief,plan,proposal,dir=process.env.MOTION_OPENMONTAGE_DIR){
 if(proposal.connectors.localOnly||proposal.claims.blockers.length)return;
 const text=positiveDirection(brief.prompt),mentioned=/\bopen[ -]?montage\b/;
 const explicit=mentioned.test(text);
 if(!explicit&&mentioned.test(clean(unquoted(brief.prompt))))return;
 const pipeline=routes.find(([,pattern])=>pattern.test(text))?.[0];
 if(!pipeline||(!explicit&&(!['clip-factory','documentary-montage','podcast-repurpose','localization-dub'].includes(pipeline)||!dir)))return;
 const manifest=checkManifest(dir,pipeline);
 if(!explicit&&manifest!=='matched')return;
 const data=plan.settings??plan.project??plan.episode??{};
 // Allowlist only timing and delivery parameters. Never copy text, filenames,
 // project content, tool catalogs or IDs into the transferable preview.
 const shots=(data.scenes??data.promo?.scenes??[]).map(s=>[
  s.firstFrame??Math.round(s.start*data.fps),s.endFrameExclusive??Math.round(s.end*data.fps)]);
 const timing={durationSeconds:data.duration??brief.duration,fps:data.fps??brief.fps,
  ...(data.width?{width:data.width,height:data.height}:{aspect:data.aspect??brief.aspect,resolution:data.resolution??brief.resolution}),
  ...(shots.length?{frameRanges:shots}:{})};
 const tr=brief.language==='tr';
 const instruction=tr?
  'Yalnızca kurgu önerisi hazırla. Kare aralıklarının sonu hariçtir. Eksik konuyu ve izinli kaynakları sor. İndirme, veri aktarımı, ses üretimi, ücretli işlem ve render başlatma.':
  'Plan editing only. Frame ranges exclude the end. Ask for missing context and authorized sources. No downloads, transfers, speech synthesis, charges or rendering.';
 return {pipeline,manifest,runtimeVerified:false,invoked:false,requiresSeparateApproval:true,
  status:manifest==='matched'?'review_required':'setup_review_required',
  question:manifest!=='matched'?
   (tr?'Önce ayrı OpenMontage kurulumunu kontrol edelim mi?':'Review the separate OpenMontage setup first?'):tr?'OpenMontage için bu zamanlamayı paylaşmayı onaylıyor musunuz?':'Approve sharing this timing with OpenMontage?',
  preview:{pipeline,timing,instruction}};
}
