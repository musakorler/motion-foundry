import {createRealism} from './realism.js';
import {layers,atTime} from './realism-layers.js';
export {layers,atTime};

export function createPlayer(canvas){
 const scene=createRealism(canvas);
 return {
  draw(time,settings){
   scene.render(time*8/settings.duration,atTime(settings,time));
  },
  dispose:()=>scene.dispose()
 };
}
