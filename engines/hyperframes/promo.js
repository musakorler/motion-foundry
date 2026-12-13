import {join} from 'node:path';
import {run} from '../../src/runtime.js';
import {stageProductionMovie} from '../../src/production-archive.js';
import {validateSource} from '../../src/promo-schema.js';

export async function preparePromoTrack(ws,dir,p,ffmpeg,sound){
 if(!p.promo.footage)return;
 const input=join(dir,'input.mp4'),plate=join(dir,'footage.mp4');
 const v=await stageProductionMovie(ws,p.promo.footage,input);
 validateSource(v,p);
 const source=['-v','error','-nostdin','-protocol_whitelist','file','-f','mov','-enable_drefs','0','-use_absolute_path','0','-i',input,'-t',String(p.duration)];
 await run(ffmpeg,[...source,'-map','0:v:0','-an','-vf','fps='+p.fps+',scale='+p.width+':'+p.height+':flags=lanczos,setsar=1',
  '-pix_fmt','yuv420p','-c:v','libx264','-crf','14','-preset','fast',plate],{timeout:600000});
 if(p.promo.sourceAudio)await run(ffmpeg,[...source,'-map','0:a:0','-vn','-ar','48000','-ac','2','-c:a','pcm_s24le',sound],{timeout:240000});
 return plate;
}
