// CLI-only adapter for one authorized moving performance and one dry dialogue stem.
// Only host configuration can select the model checkout and Python environment.
import {randomUUID} from 'node:crypto';
import {copyFileSync,constants,lstatSync,mkdirSync,mkdtempSync,renameSync,rmSync,statfsSync,statSync,symlinkSync} from 'node:fs';
import {delimiter,dirname,isAbsolute,join,resolve} from 'node:path';
import {mp4,probe} from './assembly.js';
import {saveJson} from './projects.js';
import {checksum,inspect} from './quality.js';
import {acquire} from './render.js';
import {run,tools} from './runtime.js';
import {reviewShots} from './shot-review.js';

const engine='latentsync-1.6',MiB=2**20;
const files=[
 'scripts/inference.py','configs/unet/stage2_512.yaml','configs/scheduler_config.json',
 'latentsync/utils/mask.png','latentsync/utils/face_detector.py','latentsync/pipelines/lipsync_pipeline.py',
 'checkpoints/latentsync_unet.pt','checkpoints/whisper/tiny.pt',
 'checkpoints/sd-vae-ft-mse/config.json','checkpoints/sd-vae-ft-mse/diffusion_pytorch_model.safetensors',
 'checkpoints/auxiliary/models/buffalo_l/det_10g.onnx','checkpoints/auxiliary/models/buffalo_l/2d106det.onnx'
];
const local=p=>typeof p==='string'&&isAbsolute(p)&&!/^[/\\]{2}/.test(p);
function present(file){
 try{const s=statSync(file);return s.isFile()&&s.size>0}catch{return false}
}

// A status query never invokes Python, opens footage or triggers downloads.
export function lipSyncStatus(){
 const {MOTION_LATENTSYNC_HOME:home,MOTION_LATENTSYNC_PYTHON:python}=process.env;
 const {ffmpeg,ffprobe}=tools(),blocking=[];
 if(!local(home))blocking.push('MOTION_LATENTSYNC_HOME');
 else for(const name of files)if(!present(join(home,name)))blocking.push(name);
 if(!local(python)||!present(python))blocking.push('MOTION_LATENTSYNC_PYTHON');
 if(!ffmpeg||!ffprobe)blocking.push('FFmpeg / FFprobe');
 return {engine,configured:!blocking.length,blocking,requires:'CUDA, 18 GiB GPU memory, a single visible speaker and an isolated WAV',
  modelFps:25,hostPlatform:process.platform,cudaSupported:process.platform==='darwin'?false:null,
  hardwareVerified:false,inferenceVerified:false};
}

const opts={timeout:120000,windowsHide:true,maxBuffer:MiB};
const args=['-nostdin','-xerror','-loglevel','error','-threads','2'];
const wav=['-protocol_whitelist','file','-f','wav'];
function input(path,suffix,max){
 if(typeof path!=='string'||!path.toLowerCase().endsWith(suffix)||/^[/\\]{2}/.test(path)||(/^[a-z]+:/i.test(path)&&!isAbsolute(path)))
  throw Error('Choose a local '+suffix+' file.');
 const file=resolve(path),s=lstatSync(file,{throwIfNoEntry:false});
 if(!local(file)||!s?.isFile()||!s.size||s.size>max*MiB)throw Error('Missing, linked, empty or oversized '+suffix+' file.');
 return file;
}

async function material(video,voice,t){
 const {ffmpeg,ffprobe}=t;
 const {v,duration:seconds,fps}=await probe(ffprobe,video).catch(()=>{throw Error('Use one SDR MP4 video stream.')});
 const {width,height}=v,frames=Math.round(seconds*fps),duration=frames/fps;
 if(![16,24,25,30,60].includes(fps)||Math.abs(seconds-duration)>1e-6||duration<1||duration>15||
   width%2||height%2||Math.min(width,height)<256||Math.max(width,height)>1920||width*height>1920*1080)
  throw Error('Choose a 1–15 second frame-aligned shot with even 256–1920 px edges, up to 1080p, at 16/24/25/30/60 fps.');
 const [shot]=await reviewShots(video,[duration],t);
 if(shot.flatFrames||shot.meanChange<.15||shot.lowMotionSeconds>=duration-.1)
  throw Error('Use a moving performance without blank frames. A still or held shot cannot be lip synced.');
 const {stdout:raw}=await run(ffmpeg,[...args,...wav,'-i',voice,'-map','0:a:0','-t',String(duration+.25),
  '-ar','48000','-ac','1','-f','s16le','pipe:1'],{...opts,maxBuffer:2*MiB,encoding:'buffer'})
  .catch(()=>{throw Error('Cannot decode dialogue WAV.')});
 if(raw.length!==frames*(48000/fps)*2)throw Error('Match the dry WAV to the full shot duration, including pauses.');
 let energy=0;
 for(let i=0;i<raw.length;i+=2)energy+=raw.readInt16LE(i)**2;
 if(Math.sqrt(energy/(raw.length/2))<120)throw Error('Dialogue is silent or too quiet.');
 return {width,height,duration,fps,frames,sourceHash:await checksum(video),dialogueHash:await checksum(voice)};
}

// Preflight the exact source pair independently of any Python installation.
export async function checkLipSyncClip(shot,dry){
 return material(input(shot,'.mp4',512),input(dry,'.wav',32),tools());
}

// Upstream shells out to FFmpeg and deletes ./temp. Give it only fixed ASCII
// basenames in an empty job folder. Never start it in the model or user's folder.
const worker=String.raw`
import os, runpy, sys

def offline(event, args):
    if event in ('socket.connect', 'socket.getaddrinfo', 'socket.sendto'):
        raise PermissionError('Offline lip sync')

sys.addaudithook(offline)
home = sys.argv.pop(1)
sys.path.insert(0, home)
import torch
if not torch.cuda.is_available() or torch.cuda.get_device_properties(0).total_memory < 18 * 2**30:
    raise SystemExit('MF_LIP_CUDA')

# The upstream detector chooses the largest face. Refuse ambiguous frames
# before inference instead of silently animating the wrong person.
import cv2
from latentsync.utils.face_detector import FaceDetector
def single_speaker():
    detector = FaceDetector()
    source = cv2.VideoCapture('shot.mp4')
    count = 0
    while True:
        ok, frame = source.read()
        if not ok:
            break
        if len(detector.app.get(frame)) != 1:
            raise SystemExit('MF_LIP_FACES')
        count += 1
    source.release()
    if count != int(sys.argv.pop(1)):
        raise SystemExit('MF_LIP_DECODE')

single_speaker()
runpy.run_path(os.path.join(home, 'scripts', 'inference.py'), run_name='__main__')
`;
async function infer(dir,ffmpeg,frames){
 const {MOTION_LATENTSYNC_HOME:home,MOTION_LATENTSYNC_PYTHON:python}=process.env;
 const link=(src,dst)=>symlinkSync(join(home,src),join(dir,dst),process.platform==='win32'?'junction':'dir');
 for(const name of ['latentsync','checkpoints','configs'])link(name,name);
 mkdirSync(join(dir,'stabilityai'));
 link('checkpoints/sd-vae-ft-mse','stabilityai/sd-vae-ft-mse');
 const env={HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1',HF_HUB_DISABLE_TELEMETRY:'1',
  DO_NOT_TRACK:'1',IMAGEIO_FFMPEG_EXE:ffmpeg,PATH:[dirname(ffmpeg),dirname(python),process.env.PATH].filter(Boolean).join(delimiter)};
 for(const name of ['HOME','USERPROFILE','SYSTEMROOT','TEMP','TMP','CUDA_VISIBLE_DEVICES','LD_LIBRARY_PATH'])
  if(process.env[name])env[name]=process.env[name];
 try{
  await run(python,['-I','-B','-c',worker,home,String(frames),
   '--unet_config_path','configs/unet/stage2_512.yaml','--inference_ckpt_path','checkpoints/latentsync_unet.pt',
   '--inference_steps','20','--guidance_scale','1.5','--seed','1247','--enable_deepcache',
   '--video_path','shot.mp4','--audio_path','speech.wav','--video_out_path','synced.mp4','--temp_dir','output-temp'],
   {cwd:dir,env,windowsHide:true,timeout:30*60*1000,maxBuffer:8*MiB});
 }catch(e){
  if(e.stderr?.includes('MF_LIP_CUDA'))throw Error('LatentSync 1.6 requires CUDA and 18 GiB of GPU memory.');
  if(e.stderr?.includes('MF_LIP_FACES'))throw Error('Use one visible speaker throughout. A frame had zero or several faces.');
  if(e.stderr?.includes('MF_LIP_DECODE'))throw Error('Could not check each input frame for a single speaker.');
  throw Error('Offline LatentSync inference failed. Check local Python packages, model weights, GPU and visible face.');
 }
}
export async function renderLipSync(ws,shot,dry,authorized){
 if(authorized!==true)throw Error('Lip sync requires explicit authorization for this footage and voice. Use --authorized only with permission.');
 const video=input(shot,'.mp4',512),voice=input(dry,'.wav',32);
 const status=lipSyncStatus();
 if(!status.configured)throw Error('LatentSync 1.6 unavailable. Check lip-model. Missing '+status.blocking.join(', '));
 if(!lstatSync(ws.exports).isDirectory())throw Error('Invalid exports folder.');
 const disk=statfsSync(ws.exports);
 if(disk.bavail*disk.bsize<2*1024*MiB)throw Error('Free at least 2 GiB for lip sync.');
 const release=acquire(ws);
 let dir;
 try{
  dir=mkdtempSync(join(ws.exports,'.lip-sync-'));
  const t=tools(),{ffprobe,ffmpeg}=t,movie=join(dir,'source.mp4'),audio=join(dir,'source.wav');
  copyFileSync(video,movie,constants.COPYFILE_EXCL);copyFileSync(voice,audio,constants.COPYFILE_EXCL);
  const info=await material(movie,audio,t),{width,height,duration,fps}=info;
  const encode=['-map_metadata','-1','-map_chapters','-1','-pix_fmt','yuv420p','-c:v','libx264','-crf','15','-threads','2'];
  // Cover the full cut at 25 fps. Pad only the fraction of a model frame
  // beyond the edit, then restore the original frame count and dry track.
  const modelFrames=Math.ceil(info.frames*25/fps);
  const modelSamples=modelFrames*(16000/25);
  await run(ffmpeg,[...args,...mp4,'-noautorotate','-i',movie,'-map','0:v:0','-an',
   '-vf','setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=3,fps=25,trim=end_frame='+modelFrames,...encode,join(dir,'shot.mp4')],opts);
  await run(ffmpeg,[...args,...wav,'-i',audio,'-map','0:a:0','-map_metadata','-1','-af','aresample=16000,apad=pad_len=640,atrim=end_sample='+modelSamples,'-c:a','pcm_s16le','-ar','16000','-ac','1',join(dir,'speech.wav')],opts);
  await infer(dir,ffmpeg,modelFrames);
  const synced=input(join(dir,'synced.mp4'),'.mp4',512);
  if(await checksum(synced)===await checksum(join(dir,'shot.mp4')))throw Error('Model returned an unchanged copy of the source.');
  const result=await probe(ffprobe,synced,true);
  // The upstream Whisper chunker can emit up to two surplus end frames.
  const surplus=Number(result.v.nb_read_frames)-modelFrames;
  if(result.v.width!==width||result.v.height!==height||result.fps!==25||![0,1,2].includes(surplus))
   throw Error('Model output does not match the shot geometry or clock.');
  const output=join(dir,'export'),file=join(output,'movie.mp4');
  mkdirSync(output);
  await run(ffmpeg,[...args,...mp4,'-i',synced,...wav,'-i',audio,'-map','0:v:0','-map','1:a:0',
   '-vf','trim=end_frame='+modelFrames+',setpts=PTS-STARTPTS,fps='+fps+',trim=end_frame='+info.frames,...encode,
   '-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-movflags','+faststart',file],opts);
  const qa=await inspect(file,{width,height,fps,duration,audio:true,background:'#000000',ink:'#ffffff'},t);
  delete qa.contrast;
  const review='Review identity, mouth movement, timing and consent before use. Technical validation cannot verify lip sync.';
  qa.review=review;
  const id=new Date().toISOString().replace(/[-:.]/g,'')+'-lip-sync-'+randomUUID().slice(0,8),dest=join(ws.exports,id);
  // passed refers only to decodability and timing, as required by assembly.source.
  const reviewState={lipSyncVerified:false,humanReviewRequired:true,creativeApproval:'pending',mediaSha256:qa.hash};
  saveJson(join(output,'report.json'),{id,engine,passed:true,synthetic:true,...reviewState,
   source:info,modelFps:25,trimmedModelFrames:surplus,qa});
  renameSync(output,dest);
  return {id,engine,movie:join(dest,'movie.mp4'),qa,review,...reviewState};
 }finally{try{if(dir)rmSync(dir,{recursive:true,force:true})}finally{release()}}
}
