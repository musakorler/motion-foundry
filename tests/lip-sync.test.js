import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {execFileSync} from 'node:child_process';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,rmSync,symlinkSync} from 'node:fs';
import {workspace} from '../src/projects.js';
import {tools,run} from '../src/runtime.js';
import {source} from '../src/assembly.js';
import {lipSyncStatus,checkLipSyncClip,renderLipSync} from '../src/lip-sync.js';

const home='MOTION_LATENTSYNC_HOME',python='MOTION_LATENTSYNC_PYTHON';
function lab(t){
 const root=mkdtempSync(join(tmpdir(),'Lip test (local) ')),ws=workspace(root);
 const old={...process.env};
 for(const key of [home,python]){
  delete process.env[key];
  t.after(()=>{if(old[key])process.env[key]=old[key];else delete process.env[key]});
 }
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 return {root,ws,shot:join(root,'shot with spaces.mp4'),wav:join(root,'ses kaydı.wav')};
}

async function clip(shot,video='testsrc2=s=480x270:r=24',duration=1){
 await run(tools().ffmpeg,['-v','error','-f','lavfi','-i',video,'-t',String(duration),'-c:v','libx264','-pix_fmt','yuv420p','-threads','1','-y',shot]);
}
async function audio(wav,duration=1,input='sine=frequency=480:sample_rate=48000'){
 await run(tools().ffmpeg,['-v','error','-f','lavfi','-i',input,'-t',String(duration),'-ar','48000','-y',wav]);
}

test('lip model inventory never executes a host command or accepts consent from media',async t=>{
 const {ws,shot,wav,root}=lab(t);
 const initial=lipSyncStatus();
 assert.equal(initial.configured,false);assert.equal(initial.inferenceVerified,false);
 assert.ok(initial.blocking.includes(home));assert.ok(initial.blocking.includes(python));
 process.env[home]='relative';process.env[python]='https://invalid.example/python';
 assert.deepEqual(lipSyncStatus(),initial);
 for(const consent of [false,undefined,{authorized:true},'--authorized']){
  await assert.rejects(renderLipSync(ws,shot,wav,consent),/explicit authorization/);
 }
 for(const file of ['https://invalid.example/shot.mp4','photo.png','video.m3u8']){
  await assert.rejects(checkLipSyncClip(file,wav),/local/);
 }
 writeFileSync(shot,'bad input');writeFileSync(wav,'bad audio');
 process.env[home]=root;
 assert.ok(lipSyncStatus().blocking.includes('checkpoints/latentsync_unet.pt'));
 await assert.rejects(renderLipSync(ws,shot,wav,true),/unavailable/);
 await assert.rejects(checkLipSyncClip(shot,wav),/SDR MP4/);
 if(process.platform!=='win32'){
  const link=join(root,'link.wav');symlinkSync(wav,link);
  await assert.rejects(checkLipSyncClip(shot,link),/linked/);
 }
 assert.deepEqual(readdirSync(ws.exports),[]);
});

test('dry dialogue must be audible and exactly match a moving MP4 timeline',async t=>{
 const {shot,wav}=lab(t);await clip(shot);await audio(wav);
 const check=await checkLipSyncClip(shot,wav);
 assert.deepEqual([check.width,check.height,check.duration,check.fps,check.frames],[480,270,1,24,24]);
 assert.match(check.dialogueHash,/^[0-9a-f]{64}$/);
 await clip(shot,'testsrc2=s=480x270:r=16');
 assert.equal((await checkLipSyncClip(shot,wav)).frames,16);
 for(const length of [.95,1.1]){
  await audio(wav,length);await assert.rejects(checkLipSyncClip(shot,wav),/duration/);
 }
 await audio(wav,1,'anullsrc=r=48000');await assert.rejects(checkLipSyncClip(shot,wav),/silent/);
 await clip(shot,'color=s=480x270:r=24');await assert.rejects(checkLipSyncClip(shot,wav),/moving/);
});

// A host fixture exercises isolated Python invocation, fixed paths, face count,
// model clock, cleanup and muxing. No network, model weights, GPU or human media.
test('local model contract on a simulated host keeps original media, handles ambiguity and validates the export',async t=>{
 const {root,ws,shot,wav}=lab(t);
 let interpreter;
 try{interpreter=execFileSync(process.platform==='win32'?'python':'python3',['-I','-c','import sys; print(sys.executable)'],{encoding:'utf8'}).trim()}
 catch{return t.skip('An optional Python 3 interpreter is required for the host contract.')}
 const host=join(root,'trusted checkout');
 process.env[home]=host;process.env[python]=interpreter;
 function stub(name,text='fixture'){
  const path=join(host,name);
  mkdirSync(dirname(path),{recursive:true});writeFileSync(path,text);
 }
 for(const file of lipSyncStatus().blocking)stub(file);
 assert.equal(lipSyncStatus().configured,true);
 stub('temp/keep.txt','untouched');
 stub('torch.py',`
class cuda:
    total_memory = 22 * 2**30
    def is_available(): return True
    def get_device_properties(n): return cuda
`);
 stub('cv2.py',`
class VideoCapture:
    def __init__(self, filename):
        assert filename == 'shot.mp4'
        self.index = 0
        import wave
        with wave.open('speech.wav', 'rb') as w:
            assert w.getframerate() == 16000 and w.getnframes() % 640 == 0
            self.frames = w.getnframes() // 640
    def read(self):
        self.index += 1
        return (self.index <= self.frames, self.index)
    def release(self): pass
`);
 function faces(count){
  stub('latentsync/utils/face_detector.py',`
class FaceDetector:
    def __init__(self): self.app = self
    def get(self, frame): return [True] * ${count}
`);
 }
 stub('scripts/inference.py',`
import os, sys, shutil, subprocess
assert os.environ['HF_HUB_OFFLINE'] == '1'
assert os.environ['TRANSFORMERS_OFFLINE'] == '1'
assert 'MOTION_GEMINI_KEY' not in os.environ
assert os.path.isfile('stabilityai/sd-vae-ft-mse/config.json')
assert os.path.isfile('configs/unet/stage2_512.yaml')
assert os.path.isfile('checkpoints/whisper/tiny.pt')
def arg(key): return sys.argv[sys.argv.index('--'+key)+1]
assert arg('video_path') == 'shot.mp4' and arg('audio_path') == 'speech.wav'
assert arg('video_out_path') == 'synced.mp4' and arg('temp_dir') == 'output-temp'
assert arg('unet_config_path') == 'configs/unet/stage2_512.yaml'
assert arg('inference_ckpt_path') == 'checkpoints/latentsync_unet.pt'
assert '--enable_deepcache' in sys.argv
assert not os.path.exists('temp')
os.mkdir('temp')
subprocess.run([os.environ['IMAGEIO_FFMPEG_EXE'], '-v','error','-i','shot.mp4','-vf','hflip','-threads','1','-c:v','libx264','synced.mp4'], check=True)
`);
 await clip(shot);await audio(wav);
 const original=readFileSync(shot);
 // Exercise both sides of the model's disk guard on the simulated host.
 // Other paths and the real renderer still use the actual filesystem.
 const statfs=fs.statfsSync;
 let freeBlocks=524287;
 const disk=t.mock.method(fs,'statfsSync',(path,...args)=>
  path===ws.exports?{bavail:freeBlocks,bsize:4096}:statfs(path,...args));
 t.after(()=>{disk.mock.restore();syncBuiltinESMExports()});
 syncBuiltinESMExports();
 await assert.rejects(renderLipSync(ws,shot,wav,true),/Free at least 2 GiB/);
 assert.deepEqual(readdirSync(ws.state),[]);assert.deepEqual(readdirSync(ws.exports),[]);
 freeBlocks=524288; // Exactly 2 GiB should pass this one check.

 faces(2);await assert.rejects(renderLipSync(ws,shot,wav,true),/visible speaker/);
 assert.deepEqual(readdirSync(ws.state),[]);assert.deepEqual(readdirSync(ws.exports),[]);
 faces(1);
 const result=await renderLipSync(ws,shot,wav,true);
 assert.deepEqual([result.qa.frames,result.qa.fps,result.qa.duration],[24,24,1]);
 assert.equal(result.lipSyncVerified,false);assert.equal(result.humanReviewRequired,true);
 assert.equal(source(ws,result).synthetic,true);
 assert.equal(result.creativeApproval,'pending');assert.equal(result.mediaSha256,result.qa.hash);
 assert.deepEqual(readdirSync(dirname(result.movie)).sort(),['movie.mp4','report.json']);
 assert.deepEqual(readdirSync(ws.exports),[result.id]);
 assert.deepEqual(readdirSync(ws.state),[]);
 assert.equal(readFileSync(join(host,'temp/keep.txt'),'utf8'),'untouched');
 assert.deepEqual(readFileSync(shot),original);
 // A 36-frame line at 24 fps ends halfway through frame 38 at 25 fps.
 // The model gets 38 frames. The submitted edit must keep exactly 36.
 await clip(shot,undefined,1.5);await audio(wav,1.5);
 const fractional=await renderLipSync(ws,shot,wav,true);
 assert.deepEqual([fractional.qa.frames,fractional.qa.fps,fractional.qa.duration],[36,24,1.5]);
 assert.equal(fractional.lipSyncVerified,false);
});
