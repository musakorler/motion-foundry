// Produce a portable ipynb entirely in memory. No execution or provider client here.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {assertClaims} from './claim-guard.js';
import {profiles,wanSize} from './wan-profiles.js';

export const notebookSchema=z.strictObject({
 target:z.enum(['colab','kaggle','runpod','jupyter']),
 model:z.enum(Object.keys(profiles)),
 prompt:z.string().trim().min(1).max(1500).refine(s=>!/\p{Cs}/u.test(s),'Use valid Unicode.'),
 aspect:z.enum(['16:9','9:16']),seconds:z.int().min(1).max(5),seed:z.int().min(0).max(2147483647),
 language:z.enum(['tr','en'])
});

const targets={
 colab:['Google Colab','https://colab.research.google.com/',
  'GPU çalışma zamanı seçin. Son hücre indirmeyi başlatır. Gerekirse Dosyalar panelini kullanın.',
  'Choose a GPU runtime. The last cell starts a download. The Files panel is a fallback.'],
 kaggle:['Kaggle','https://www.kaggle.com/docs/notebooks',
  'GPU ve internet erişimini açın. MP4 dosyasını /kaggle/working klasöründen indirin. Defteri gizli tutun.',
  'Enable a GPU and internet access. Download the MP4 from /kaggle/working. Keep this notebook private.'],
 runpod:['Runpod','https://docs.runpod.io/pods/connect-to-a-pod',
  'PyTorch ve JupyterLab kurulu GPU Pod kullanın. MP4 dosyasını dosya panelinden indirin. Pod ve depolama ücretlerini kontrol edin.',
  'Use a GPU Pod with PyTorch and JupyterLab. Download the MP4 in the file browser. Check Pod and storage charges.'],
 jupyter:['JupyterLab','https://jupyterlab.readthedocs.io/en/stable/user/files.html',
  'CUDA destekli PyTorch çekirdeği seçin. MP4 dosyasını dosya panelinde sağ tıklayıp indirin.',
  'Select a CUDA PyTorch kernel. Right-click the MP4 in the file browser to download it.']
};
const lines=text=>text.trim().split('\n').map(s=>s+'\n');
const markdown=(id,text)=>({id,cell_type:'markdown',metadata:{},source:lines(text)});
const code=(id,text)=>({id,cell_type:'code',execution_count:null,metadata:{},outputs:[],source:lines(text)});

export function cloudNotebook(input){
 const data=notebookSchema.parse(input);
 const {target,model,language,aspect,prompt,seed,seconds}=data;
 assertClaims({prompt},language);
 const tr=language==='tr',profile=profiles[model];
 const {id:modelId,shift,gpu,disk}=profile.notebook;
 const {native:[nativeW,nativeH],output:[width,height],fps}=wanSize(model,aspect,true);
 const frames=seconds*fps;
 const [host,url,turkish,english]=targets[target];
 const info='# Motion Foundry · '+modelId.split('/')[1]+'\n\n'+width+' × '+height+' · '+seconds+' s · '+fps+' fps · '+aspect+
  '\n\n['+host+']('+url+') · '+(tr?turkish:english)+'\n\n'+
  (tr?'Temiz, internet erişimli bir Python 3.11+ ve CUDA PyTorch 2.6+ oturumu kullanın. Hücreleri sırayla çalıştırın. Önce GPU ve boş disk alanını inceleyin. Bu kontroller bellek garantisi vermez.':
   'Use a fresh online Python 3.11+ kernel with CUDA PyTorch 2.6+. Run the cells in order. Inspect the GPU and free disk first. These checks cannot guarantee enough memory.')+
  '\n\n'+(tr?'**Gizlilik ve ücret**  Defteri yüklediğinizde istem de sunucuya gider. Base64 şifreleme sağlamaz. Gizli içerik kullanmayın. GPU oturumu ve depolama ücretli olabilir. Paket kurulumu, model indirme ve üretim ayrı onay ister. İndirme sonrası oturumu durdurun.':
   '**Privacy and cost**  Uploading this notebook shares the prompt with the host. Base64 is reversible. Keep private data out. Compute and storage may cost money. Installation, weight downloads and inference each need approval. Stop the runtime after downloading.')+
  (model==='wan-1.3b'?'\n\n'+(tr?'Modelin '+nativeW+' × '+nativeH+' çıktısı oran korunarak merkezden kırpılır.':'The '+nativeW+' × '+nativeH+' source is scaled proportionally and center-cropped.'):'')+
  (model==='wan-2.2-5b'?'\n\n'+(tr?'Doğal '+nativeW+' × '+nativeH+' görüntü siyah kenarlarla tamamlanır.':'The native '+nativeW+' × '+nativeH+' image is padded with black borders.'):'')+
  '\n\n['+(tr?'Model ve lisans':'Model and license')+'](https://huggingface.co/'+modelId+') · [Diffusers Wan](https://huggingface.co/docs/diffusers/en/api/pipelines/wan) · [Wan'+profile.series+'](https://github.com/Wan-Video/Wan'+profile.series+')';
 const template=readFileSync(join(import.meta.dirname,'cloud-notebook.py'),'utf8').replace(/\r\n/g,'\n');
 // Only enum values and bounded integers enter Python literals. Prompt bytes are never executable.
 const config=[
  'TARGET = "'+target+'"','TR = '+(tr?'True':'False'),'MODEL = "'+modelId+'"',
  'PROMPT_B64 = "'+Buffer.from(prompt,'utf8').toString('base64')+'"',
  'NATIVE = ('+nativeW+', '+nativeH+')','SIZE = ('+width+', '+height+')',
  'FPS, FRAMES, SEED = '+fps+', '+frames+', '+seed,'FLOW_SHIFT = '+(shift??'None'),
  'DUAL_EXPERT = '+(profile.lowNoise?'True':'False'),
  'PAD_FRAME = '+(model==='wan-2.2-5b'?'True':'False'),
  'MIN_FREE_GPU, MIN_DISK = '+gpu+', '+disk
 ].join('\n');
 const cells=[markdown('intro',info)];
 for(const part of template.trim().split(/^# %% /m).slice(1)){
  const [id,...body]=part.split('\n');
  cells.push(code(id,(id==='preflight'?config+'\n\n':'')+body.join('\n')));
 }
 const notebook={nbformat:4,nbformat_minor:5,metadata:{
  kernelspec:{display_name:'Python 3',language:'python',name:'python3'},language_info:{name:'python'}
 },cells};
 return {filename:'motion-foundry-'+target+'-'+model+'.ipynb',notebook,modelId,width,height,fps,frames,seconds,target};
}
