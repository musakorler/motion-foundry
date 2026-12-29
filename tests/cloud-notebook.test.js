import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {cloudNotebook,notebookSchema} from '../src/cloud-notebook.js';
import {tools,run} from '../src/runtime.js';

const job={target:'colab',model:'wan-1.3b',language:'tr',seconds:1,aspect:'16:9',seed:2147483647,
 prompt:'Kuşlar. " ; \nraise Exception("UNTRUSTED_SOURCE")\n# %% print("şğü")'};

test('Notebook exports use a fixed model, UTF-8 data, explicit opt-ins and no local network',t=>{
 t.mock.method(globalThis,'fetch',()=>{throw Error('Network access')});
 for(const patch of [{target:'custom'},{language:'xx'},{model:'wan-2'},{aspect:'4:3'},{seconds:6},{seconds:1.1},
  {seed:-2},{seed:2147483648},{prompt:' '},{prompt:'a'.repeat(1501)},{token:'secret'}])
  assert.equal(notebookSchema.safeParse({...job,...patch}).success,false);
 for(const target of ['colab','kaggle','runpod','jupyter']){
  for(const model of ['wan-1.3b','wan-14b']){
   const input={...job,target,model,language:'en',seconds:5};
   const {filename,notebook,modelId,frames}=cloudNotebook(input);
   assert.match(filename,/^motion-foundry-[a-z]+-wan-[.\da-z]+\.ipynb$/);
   assert.equal(notebook.nbformat,4);
   assert.equal(frames,80);
   assert.equal(modelId,'Wan-AI/Wan2.1-T2V-'+(model==='wan-14b'?'14B':'1.3B')+'-Diffusers');
   const source=notebook.cells.flatMap(c=>c.source).join('');
   assert.ok(source.includes(Buffer.from(job.prompt).toString('base64')));
   assert.doesNotMatch(source,/UNTRUSTED_SOURCE|trust_remote_code|shell=True/);
   assert.equal(notebook.cells.filter(c=>c.cell_type==='code').length,5);
   assert.deepEqual(cloudNotebook(input).notebook,notebook);
  }
 }
});

// Execute all emitted Python cells with local stubs for CUDA, packages and weights.
// The encoder and final decode run the bundled FFmpeg binary against RGB fixtures.
const python=String.raw`
import builtins, contextlib, json, subprocess, sys
from types import SimpleNamespace as Obj
payload = json.load(sys.stdin)
cells = {c['id']: compile(''.join(c['source']), c['id'], 'exec')
         for c in payload['result']['notebook']['cells'] if c['cell_type'] == 'code'}
events = []
class Generator:
    def __init__(self, device):
        assert device == 'cpu'
    def manual_seed(self, seed):
        assert seed == payload['job']['seed']
        return self
cuda = Obj(is_available=lambda: True, mem_get_info=lambda: (60*2**30, 80*2**30),
           get_device_name=lambda i: 'Fake CUDA', get_device_capability=lambda i: (8, 0))
sys.modules['torch'] = Obj(__version__='2.6.0+cu124', cuda=cuda, float32='f32', float16='f16', bfloat16='bf16',
                           inference_mode=contextlib.nullcontext, Generator=Generator)
sys.modules['imageio_ffmpeg'] = Obj(get_ffmpeg_exe=lambda: payload['ffmpeg'])
import shutil
shutil.disk_usage = lambda p: Obj(free=120*2**30)
class Image:
    def __init__(self, w, h, n):
        self.size = (w, h)
        self.n = n
    def convert(self, mode):
        assert mode == "RGB"
        return self
    def tobytes(self):
        return bytes((self.n * 2, self.n, 32)) * (self.size[0] * self.size[1])
class Pipeline:
    def __init__(self):
        self.scheduler = Obj(config={})
        self.vae = Obj(enable_tiling=lambda: None)
    @classmethod
    def from_pretrained(cls, model, **kwargs):
        assert model == payload['result']['modelId'] and kwargs['token'] is False
        assert kwargs['use_safetensors']
        events.append("load")
        return cls()
    def enable_model_cpu_offload(self):
        pass
    def tokenizer(self, text, **kwargs):
        assert text == payload['job']['prompt']
        return Obj(input_ids=[1])
    def __call__(self, **kwargs):
        assert kwargs['prompt'] == payload['job']['prompt']
        assert kwargs['num_frames'] == payload['result']['frames'] + 1
        assert kwargs['num_frames'] % 4 == 1
        if payload['job']['model'] == 'wan-2.2-a14b':
            assert kwargs['guidance_scale'] == 4 and kwargs['guidance_scale_2'] == 3
            assert kwargs['num_inference_steps'] == 40
        else:
            assert 'guidance_scale_2' not in kwargs and kwargs['num_inference_steps'] == 50
        events.append("render")
        return Obj(frames=[[Image(kwargs['width'], kwargs['height'], n) for n in range(kwargs['num_frames'])]])
sys.modules['diffusers'] = Obj(AutoencoderKLWan=Pipeline, WanPipeline=Pipeline,
                               UniPCMultistepScheduler=Obj(from_config=lambda c,flow_shift: flow_shift))
real_run = subprocess.run
def run(args, **kwargs):
    if args[0] == payload['ffmpeg']:
        return real_run(args, **kwargs)
    assert args[:4] == [sys.executable, '-m', 'pip', 'install']
    events.append('install')
subprocess.run = run
ns = {}
def blocked(name):
    before = events[:]
    builtins.input = lambda text: 'cancel'
    try:
        exec(cells[name], ns)
    except RuntimeError:
        assert events == before
    else:
        raise AssertionError(name)
sys.modules['torch'].__version__ = '2.5.1'
blocked('preflight')
sys.modules['torch'].__version__ = '2.6.0+cu124'
cuda.is_available = lambda: False
blocked('preflight')
cuda.is_available = lambda: True
exec(cells['preflight'], ns)
for cell, approval in [('install','INSTALL'), ('weights','DOWNLOAD'), ('generate','RENDER')]:
    blocked(cell)
    builtins.input = lambda text: approval
    exec(cells[cell], ns)
assert events == ['install', 'load', 'load', 'render']
exec(cells['export'], ns)
`;
const ready=spawnSync('python3',['--version'],{windowsHide:true,timeout:5000}).status===0;
test('Python notebook preflight, approvals, mocked inference and real MP4 verification',{skip:!ready},async t=>{
 const {ffmpeg,ffprobe}=tools();
 for(const [aspect,model] of [['16:9','wan-1.3b'],['9:16','wan-14b'],['9:16','wan-2.2-5b'],['16:9','wan-2.2-a14b']]){
  const cwd=mkdtempSync(join(tmpdir(),'MF notebook '));
  t.after(()=>rmSync(cwd,{recursive:true,force:true,maxRetries:3}));
  const request={...job,target:'jupyter',aspect,model};
  const result=cloudNotebook(request);
  const p=spawnSync('python3',['-I','-X','utf8','-c',python],{cwd,windowsHide:true,encoding:'utf8',timeout:60000,
   input:JSON.stringify({job:request,result,ffmpeg})});
  assert.equal(p.status,0,p.stderr||p.error?.message);
  const files=readdirSync(cwd);
  assert.equal(files.length,1);
  const {stdout}=await run(ffprobe,['-v','error','-count_frames','-show_streams','-of','json',join(cwd,files[0])]);
  const {streams}=JSON.parse(stdout);
  assert.equal(streams.length,1);
  const [v]=streams;
  assert.equal(v.codec_name,'h264');
  assert.equal(v.width,result.width);
  assert.equal(v.height,result.height);
  assert.equal(+v.duration,request.seconds);
  assert.equal(+v.nb_read_frames,result.frames);
 }
});

test('Wan 2.2 notebooks select the requested native size, frame rate and model without changing 2.1 defaults',()=>{
 for(const [model,name,native,fps] of [
  ['wan-2.2-5b','TI2V-5B',704,24],['wan-2.2-a14b','T2V-A14B',720,16]
 ]){
  for(const aspect of ['16:9','9:16']){
   const {notebook,modelId,frames,width,height}=cloudNotebook({...job,model,aspect,seconds:5});
   assert.equal(modelId,'Wan-AI/Wan2.2-'+name+'-Diffusers');
   assert.equal(frames,5*fps);
   assert.deepEqual([width,height],aspect==='16:9'?[1280,720]:[720,1280]);
   const config=notebook.cells.find(c=>c.id==='preflight').source.join('');
   const size=aspect==='16:9'?[1280,native]:[native,1280];
   assert.ok(config.includes('NATIVE = ('+size.join(', ')+')'));
   assert.ok(config.includes('FLOW_SHIFT = None'));
  }
 }
});
