// Compare authoring data, not the rendered content. Visual interpretation still
// needs a person or an assistant with access to the frames and audio.
import {planBrief,briefSchema} from './director.js';
import {validateCinema} from './cinematic.js';

export function compareBrief(ws,input,original){
 const {film,world,frames,duration,width,height}=validateCinema(input);
 const facts={world,frames,duration,width,height,shots:film.shots.length,parts:film.parts.length};
 if(!original)return facts;
 const b=briefSchema.parse(original);
 if(b.mode!=='ai'||b.world!=='none')throw Error('Compare against a local planning brief with mode ai and world none.');
 const {settings:plan}=planBrief(ws,b);
 const issues=[];
 for(const key of ['fps','aspect','resolution','duration']){
  const actual=key==='duration'?duration:film[key];
  if(actual!==plan[key])issues.push({field:key,expected:plan[key],actual});
 }
 if(plan.scenes.length!==film.shots.length)issues.push({field:'shots',expected:plan.scenes.length,actual:film.shots.length});
 const review=plan.scenes.map((shot,i)=>{
  const actual=film.shots[i];
  if(actual&&shot.end!==actual.end)issues.push({shot:i+1,field:'end',expected:shot.end,actual:actual.end});
  if(shot.lensMm&&actual&&actual.lens!==shot.lensMm)issues.push({shot:i+1,field:'lens',expected:shot.lensMm,actual:actual.lens});
  return {index:i+1,first:shot.firstFrame,last:shot.endFrameExclusive-1,subject:actual?.subject,goal:actual?.goal,
   camera:shot.camera,sound:shot.sound,vfx:shot.vfx,continuity:shot.continuity};
 });
 return {...facts,settingsMatch:!issues.length,issues,review,productionNotes:plan.productionNotes,warnings:plan.warnings};
}
