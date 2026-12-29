import {clean,unquoted} from './intent.js';
import {positiveDirection,hasActor,hasSpeech,simulation} from './direction-cues.js';
import {notesForScope} from './storyboard.js';
import {slug} from './projects.js';
import {tools} from './runtime.js';
import {reviewClaims} from './claim-review.js';
import {planBrief,briefSchema} from './director.js';
import {compareBrief} from './conform.js';
import {preflightCinema,cinemaSchema} from './cinematic.js';
import {localModels} from './local-video.js';
import {profiles} from './wan-profiles.js';
import {shotOptions} from './shot-options.js';
import {wanBlock} from '../studio/wan-route.js';
import {openDialogue} from './dialogue.js';
import {visionStatus} from './vision.js';
import {z} from 'zod';

const need=z.enum(['actor','dialogue','lipSync','contact','physics','photoreal','continuity','type','motion','synthetic']);
export const preflightSchema=z.strictObject({
 brief:briefSchema.extend({mode:z.literal('ai'),world:z.literal('none')}),
 scene:cinemaSchema.optional(),
 // A director can specify requirements missed by the bilingual rules.
 shots:z.array(z.strictObject({index:z.int().min(1).max(40),requires:z.array(need).min(1).max(10),actors:z.array(slug).min(1).max(24).optional()})).max(40).optional()
});

// A spoken line can wrap after the speaker or precede the speech verb.
// Ignore the contents of quoted titles and dialogue when inferring action.
function cues(text){
 const raw=clean(text),direction=unquoted(raw),s=positiveDirection(text);
 const line=/(?:\b(?:ses|nefes|konus|soyl|bagir|fisilda|replik|dedi|says?\b|asks?\b|calls?\b|shouts?\b|whispers?\b|voice)[^.!?“"]{0,80}|^[ \t]*(?!(?:title|baslik|yazi|text|logo|caption)\b)[a-z]{2,30}[ \t]*:)\s*[“"][^"”\r\n]{1,250}["”]/m.test(raw)
  ||/[“"][^"”\r\n]{1,250}["”][,\s]*(?:der|diyor|dedi|diye|says?|said|whispers?|asks?)\b/.test(raw);
 const spoken=hasSpeech(s)||/\bspoken\b/.test(s);
 const noSpeech=!spoken&&(hasSpeech(direction)||/\b(?:diyalogsuz|konusmasiz|konusmadan|konusmasin|konusmaz|konusmuyor|(?:without|no) (?:spoken )?speech)\b/.test(direction));
 const dialogue=!noSpeech&&(line||spoken);
 const sync=/\b(?:dudak[^.!?\n]{0,50}senkron|lip[ -]?syn)/;
 const noSync=noSpeech||(sync.test(direction)&&!sync.test(s));
 const lipSync=!noSync&&sync.test(s);
 const actor=hasActor(s)||/\b(?:baba|kiz|astronot|astronaut|face\b|eyes?\b|yuzune|yuzunde|gozleri|gulums|dudag|dudak|saril|hugs?\b|elinde)/.test(s);
 const contact=/\b(?:saril|kucakla|dokun|yakal|kavr|sirtin|temas|elinde|grip|embrac|hug\b|grasp|contact|hands?\b|touch|catch)/.test(s);
 const physics=simulation(s)||/\b(?:patla|agirlik|fizik|ivme|yercekimi|dus(?:er|use|uyor|meye|tu\b)|carp(?:iyor|ar\b|ti\b|isma)|ucus|sicra|physics|gravity|explosi|collision|fall(?:s\b|ing)|splash|flight)/.test(s);
 const photoreal=/foto ?gercek|gercek oyuncu|photo[ -]?real|live[ -]action/.test(s);
 const continuity=/\b(?:ayni (?:model|karakter|yuz|kisi|kal)|same (?:cast|actor|face|character)|continuity|tutarlilik|kimlig|devamlili)/.test(s);
 const type=/\b(?:typography|tipografi|baslik kart|title card|kinetic type|logo anim)/.test(s);
 const motion=/\b(?:motion graphics?|infographic|motion grafik|infografik)/.test(s);
 const synthetic=/\b(?:text.to.video|t2v|yapay zeka ile|ai.generated|generate footage|gercekci goruntu)/.test(s);
 const geometry=/\b(?:(?:3[db]|uc boyutlu|three[- ]dimensional) (?:model|geometr|anim)|three\.js|blender|webgl)/.test(s);
 return {noSpeech,noSync,geometry,simulation:simulation(s),flags:{actor,contact,physics,dialogue,lipSync,photoreal,continuity,type,motion,synthetic}};
}
const fixes={
 'cast-mismatch':['Çekim için gereken oyuncu kimliklerini bağla.','Bind the required actor IDs for this shot.'],
 'actor-rig-or-footage':['Doğrulanmış oyuncu modeli veya izinli çekim ekle.','Supply a verified actor rig or cleared footage.'],
 'performance-tracks':['Oyuncuya hareket veya ifade ekle.','Animate the actor.'],
 'photoreal-performance-unverified':['Gerçekçi oyunculuğu deneme çekiminde doğrula.','Verify the performance on a filmed test.'],
 'photoreal-look-unverified':['Işık ve malzemeleri deneme karesinde incele.','Review materials and lighting in a test frame.'],
 'timed-dialogue':['Replikleri kare aralıklarına bağla.','Time the lines to frames.'],
 'voice-or-recording':['Kullanım izni olan bir WAV kaydını dinleyip onaylayın.','Listen to and approve an authorized WAV recording.'],
 'mouth-track':['Ağız şekillerini konuşan karaktere bağla.','Bind mouth shapes to the speaker.'],
 'unlocked-continuity':['Sahnede onaylı evreni sabitle.','Pin the approved world.'],
 'local-video-or-footage':['Yerel video modelini hazırla veya çekim ekle.','Prepare the local video model or add footage.'],
 'scene-mismatch':['Sahnenin ayarlarını metinle eşleştir.','Match the scene settings to the brief.'],
 'unverified-assets':['Sahne dosyalarını ve arşiv kimliğini denetle.','Verify the scene files and archive ID.'],
 codecs:['FFmpeg ve FFprobe kurulumunu doğrula.','Check FFmpeg and FFprobe.'],
 disk:['Daha fazla boş alan gerekli.','Make more disk space available.']
};
const positive=obj=>Object.keys(obj).filter(k=>obj[k]);
const unique=a=>[...new Set(a)];
export function routeShots(plan,env,extra=[]){
 const common=cues(plan.context+'\n'+notesForScope(plan.productionNotes)),shared=common.flags;
 if(extra.some(s=>s.index>plan.scenes.length))throw Error('Requirement refers to a missing shot.');
 const inferred=plan.scenes.map(s=>cues(s.description+'\n'+notesForScope(s.rules,s.index)));
 const lines=inferred.some(({flags})=>flags.dialogue||flags.lipSync)||
  extra.some(e=>e.requires.includes('dialogue')||e.requires.includes('lipSync'));
 const actors=env.scene?.actors??[];
 return plan.scenes.map((s,i)=>{
  const {flags,noSpeech,noSync}=inferred[i];
  const geometry=common.geometry||inferred[i].geometry,simulate=common.simulation||inferred[i].simulation;
  const instructions=extra.filter(e=>e.index===s.index);
  const cast=unique(instructions.flatMap(e=>e.actors??[]));
  const missingActors=cast.filter(id=>!actors.some(a=>a.id===id));
  const required=new Set([...positive(flags),...instructions.flatMap(e=>e.requires)]);
  if(simulate)required.add('physics');
  if(cast.length)required.add('actor');
  for(const key of ['photoreal','continuity','synthetic'])if(shared[key])required.add(key);
  if(!lines&&!noSpeech&&shared.dialogue)required.add('dialogue');
  if(shared.actor&&!flags.type&&!flags.motion&&!/empty (room|landscape)|insansiz|bos mekan/.test(clean(s.description)))required.add('actor');
  if(shared.lipSync&&!noSync&&(!lines||required.has('dialogue')))required.add('lipSync');
  if(required.has('lipSync')){required.add('actor');required.add('dialogue')}
  const actor=required.has('actor'),photo=required.has('photoreal'),speech=required.has('dialogue');
  const start=s.firstFrame??Math.round(s.start*plan.fps),end=s.endFrameExclusive??Math.round(s.end*plan.fps);
  const checks=[],blocking=[],next=[];
  let engine='three';
  if(simulate&&!actor)engine='blender';
  else if(!geometry&&(photo||required.has('synthetic')))engine='wan';
  else if(actor)engine='rig';
  else if(required.has('type'))engine='hyperframes';
  else if(required.has('motion'))engine=env.engines.remotion?'remotion':'hyperframes';
  else if(required.has('physics')&&env.engines.blender)engine='blender';
  if(photo&&geometry){blocking.push('photoreal-look-unverified');next.push('review-lighting-materials')}
  if(actor){
   const handInsert=required.has('contact')&&!speech&&/\b(?:makro|macro|insert)\b/.test(clean(s.description))&&
    !/\b(?:yuz(?:u|de)|dudak|goz|face\b|eyes?\b)/.test(clean(s.description));
   if(!handInsert)checks.push('faces','poses');
   if(missingActors.length)blocking.push('cast-mismatch');
   if(!actors.length)blocking.push('actor-rig-or-footage');
   else if(!actors.filter(a=>!cast.length||cast.includes(a.id)).some(a=>a.gestures||a.clip||a.expressions||a.gazeKeys||a.visemeKeys))blocking.push('performance-tracks');
   if(photo)blocking.push('photoreal-performance-unverified');
   next.push('inspect_rig','cinema_check');
  }
  if(required.has('contact'))checks.push('hands','contact');
  if(required.has('physics'))next.push('shot-review');
  if(speech){
   const takes=env.takes.filter(t=>t.startFrame<end&&t.endFrame>start&&(!cast.length||cast.includes(t.actor)));
   if(!takes.length)blocking.push('timed-dialogue');
   if(!env.voices.length&&!takes.length)blocking.push('voice-or-recording');
   if(required.has('lipSync')&&(!takes.length||!takes.every(t=>actors.some(a=>a.id===t.actor&&a.visemeKeys))))blocking.push('mouth-track');
   next.push('review-recording','voice-cast');
  }
  if(required.has('continuity')&&!env.worldLocked)blocking.push('unlocked-continuity');
  if(engine==='wan'){
   if(!env.video.selected&&!actor)blocking.push('local-video-or-footage');
   if(s.duration>5)next.push('split-into-1-to-5s-clips');
   if(!actor&&plan.fps!==(profiles[env.video.selected]?.fps??16))next.push('review-native-size-and-rate');
   if(env.video.selected&&s.prompt&&!wanBlock({prompt:s.prompt,shot:s},{cast,requires:[...required]},false))next.push('generate_local_clip');
  }else if(!env.engines[engine==='rig'?'three':engine])blocking.push('missing-'+engine);
  if(env.mismatch)blocking.push('scene-mismatch');
  if(env.sceneError)blocking.push('unverified-assets');
  if(!env.video.hardware.codecs)blocking.push('codecs');
  if(env.video.hardware.freeDiskMiB<env.renderMiB)blocking.push('disk');
  if(checks.length)next.push(env.vision.available?'review_vision':'manual-frame-review');
  if(engine==='wan'&&actor)engine=actors.length?'rig-preview':'actor-footage';
  return {index:s.index,firstFrame:start,endFrameExclusive:end,kind:s.kind,engine,requires:[...required],
   cast,missingActors,checks,blocking:unique(blocking),next:unique(next),humanReviewRequired:true};
 });
}

export async function assess(ws,brief,plan,scene,overrides){
 const video=await localModels(ws),speakers=[];
 const env={video,voices:speakers,vision:visionStatus(),engines:tools().engines,takes:[],
  renderMiB:Math.ceil((250e6+parseInt(plan.resolution,10)**2*16/9*plan.fps*plan.duration*.12)/1048576)};
 if(scene){
  try{
   env.mismatch=!compareBrief(ws,scene,brief).settingsMatch;
   env.scene=await preflightCinema(ws,scene);
   env.worldLocked=!!scene.worldLock;
   if(env.scene.dialogue)env.takes=(await openDialogue(ws,env.scene.dialogue)).report.takes;
  }catch(error){env.sceneError=error.message.slice(0,300)}
 }
 const shots=routeShots(plan,env,overrides),blocking=unique(shots.flatMap(s=>s.blocking));
 const tr=brief.language==='tr';
 const claims=reviewClaims([brief,scene],brief.language);
 if(claims.blockers.length)blocking.push('needs-evidence');
 const status=blocking.length?'blocked':'review';
 const actions=Object.fromEntries(blocking.map(key=>[key,fixes[key]?.[tr?0:1]??
  (tr?'Motoru denetle · ':'Check engine · ')+key.replace('missing-','')]));
 if(claims.blockers.length)actions['needs-evidence']=claims.blockers[0];
 return {status,actions,claims,summary:blocking.length?
  (tr?'Yerel üretim için eksikler var. Çekimlere göre gerekenleri kontrol et.':'Local production has gaps. Check the requirements for each shot.'):
  (tr?'Ön kontrol tamamlandı. Önce kısa bir deneme çekimini incele.':'Preflight complete. Review a short test shot first.'),
  fps:plan.fps,frames:plan.fps*plan.duration,blocking,shots,shotOptions:shotOptions(brief,plan,shots,video),assets:env.scene??null,sceneError:env.sceneError,
  video,engines:env.engines,voices:speakers,vision:env.vision,estimatedCinemaMiB:env.renderMiB,
  rules:'tr-en-1',humanReviewRequired:true,rendered:false};
}
export async function preflightBrief(ws,request){
 const {brief,scene,shots}=preflightSchema.parse(request);
 return assess(ws,brief,planBrief(ws,brief).settings,scene,shots);
}
export async function checkedPlan(ws,brief){
 const result=planBrief(ws,brief);
 if(result.mode==='ai')result.preflight=await assess(ws,{...brief,mode:'ai',world:brief.world??'none'},result.settings);
 return result;
}
