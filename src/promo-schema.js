// Only data crosses the API. No HTML, network location or executable extension.
import {z} from 'zod';
const copy=n=>z.string().trim().max(n).regex(/^[^\u0000-\u001f\u007f]*$/);
const color=z.string().regex(/^#[\da-f]{6}$/i);
const clip=z.string().regex(/^[a-f0-9]{64}$/);
const values=z.array(z.strictObject({label:copy(30).min(1),value:z.number().finite()})).min(2).max(5);
const kind=z.enum(['type','wind','daylight','wind3d','daylight3d','flow','bars','footage','close']);
const pose=z.strictObject({
 zoom:z.int().min(75).max(175).describe('Zoom percent. 100 is the reference view.'),
 x:z.int().min(-25).max(25).optional().describe('Pan right in percent of the drawing width.'),
 y:z.int().min(-25).max(25).optional().describe('Pan down in percent of the drawing height.'),
 orbit:z.int().min(-30).max(30).optional().describe('3D only. Azimuth offset in degrees.')
});
const cameraMove=z.strictObject({
 from:pose,to:pose,easing:z.enum(['linear','smooth','ease-in','ease-out'])
}).describe('First and last frame of a type, flow, wind or daylight drawing, including 3D architecture. Text stays fixed.');
const environment=z.strictObject({
 shadowMap:z.boolean().optional(),hdri:z.boolean().optional(),atmosphere:z.boolean().optional(),
 bloom:z.boolean().optional(),grading:z.boolean().optional()
}).describe('Optional wind3d/daylight3d lighting and finish. Shadows are on by default, other effects are off.');
const words={headline:copy(70).min(1),detail:copy(110).default(''),values:values.optional(),
 cameraMove:cameraMove.optional(),environment:environment.optional()};
export const promoOptions=z.strictObject({
 depth:z.enum(['auto','flat','three']).describe('Choose inferred wind and daylight views. Explicit point kinds are preserved. Use wind/daylight for 2D or wind3d/daylight3d for 3D.').optional(),
 title:copy(70).min(1).optional(),brand:copy(32).optional(),subtitle:copy(110).optional(),endcard:copy(48).optional(),
 background:color.optional(),ink:color.optional(),accent:color.optional(),audio:z.boolean().optional(),
 motion:z.enum(['minimal','smooth','kinetic']).optional(),
 footage:clip.optional(),sourceAudio:z.boolean().optional(),values:values.optional(),
 points:z.array(z.strictObject({...words,kind:kind.optional()})).min(1).max(24).optional()
});
export const promoTrack=z.strictObject({
 language:z.enum(['tr','en']),footage:clip.optional(),sourceAudio:z.boolean().optional(),
 scenes:z.array(z.strictObject({...words,kind,start:z.number().min(0),end:z.number().positive()})).min(1).max(24)
});
export function validateSource(v,p){
 if(v.duration+1e-6<p.duration||v.width*p.height!==v.height*p.width||v.width<p.width||v.height<p.height)
  throw Error(p.promo.language==='tr'?'Kaynak video süreyi, oranı ve çözünürlüğü kırpma veya büyütme olmadan karşılamalı.':'Source must cover duration, aspect ratio and size without cropping or upscaling.');
 if(p.promo.sourceAudio&&!v.audio)throw Error(p.promo.language==='tr'?'Kaynakta ses yok.':'The selected video has no sound.');
}
export function promoIssue(p){
 if(!p.promo)return;
 if(p.engine!=='hyperframes')return 'A promo timeline requires HyperFrames.';
 const {scenes,footage,sourceAudio}=p.promo;
 if(sourceAudio&&(!footage||!p.audio))return 'Source sound requires a video and enabled audio.';
 if(footage&&!scenes.some(s=>s.kind==='footage'))return 'Missing footage scene.';
 let frame=0;
 for(const s of scenes){
  const a=s.start*p.fps,b=s.end*p.fps;
  if(Math.abs(a-frame)>1e-6||Math.abs(b-Math.round(b))>1e-6||b-a<p.fps-1e-6)
   return 'Scenes must be contiguous, frame-aligned and at least one second long.';
  if((s.kind==='bars')!==!!s.values)return 'Only chart scenes take values. Supply two to five labeled values.';
  if(s.environment&&!s.kind.endsWith('3d'))return 'Environment controls require a 3D wind or daylight scene.';
  if(s.cameraMove){
   if(['bars','footage','close'].includes(s.kind))return 'Camera moves require a drawing or an architectural model.';
   if(!s.kind.endsWith('3d')&&[s.cameraMove.from,s.cameraMove.to].some(p=>p.orbit!==undefined))
    return 'Orbit is only available on a 3D wind or daylight scene.';
  }
  if(s.kind==='footage'&&!footage)return 'A verified footage ID is required.';
  if((s.end-s.start)*26+1e-6<s.headline.length+s.detail.length)return 'Allow more reading time for the text.';
  frame=Math.round(b);
 }
 if(frame!==p.duration*p.fps)return 'Promo scenes must cover the complete duration.';
}
