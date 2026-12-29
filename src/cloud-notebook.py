# %% preflight
import base64
from pathlib import Path
import shutil
import subprocess
import sys

def message(tr, en):
    return tr if TR else en

def approve(tr, en, word):
    if input(message(tr, en) + " [" + word + "] ").strip() != word:
        raise RuntimeError(message("İşlem iptal edildi.", "Action cancelled."))

ready = installed = loaded = rendered = False
if sys.version_info < (3, 11):
    raise RuntimeError(message("Python 3.11 veya üstünü seçin.", "Select Python 3.11 or newer."))
import torch

if tuple(int(v) for v in torch.__version__.split(".")[:2]) < (2, 6):
    raise RuntimeError(message("CUDA destekli PyTorch 2.6+ seçin.", "Select CUDA PyTorch 2.6 or newer."))
if not torch.cuda.is_available():
    raise RuntimeError(message("CUDA destekli bir GPU seçin.", "Select a CUDA GPU."))
free, total = torch.cuda.mem_get_info()
free_gpu = free / 2**30
print(torch.cuda.get_device_name(0), f"{free_gpu:.1f} / {total / 2**30:.1f} GiB")
base = {"kaggle": Path("/kaggle/temp"), "runpod": Path("/workspace")}.get(TARGET, Path.home())
if not base.is_dir():
    base = Path.home()
cache = base / ".cache" / "motion-foundry"
out_dir = Path("/kaggle/working") if TARGET == "kaggle" else Path.cwd()
disk = shutil.disk_usage(base).free / 2**30
print(message("Boş disk alanı", "Free disk"), f"{disk:.1f} GiB")
if free_gpu < MIN_FREE_GPU or disk < MIN_DISK:
    raise RuntimeError(message("Önerilen boş GPU belleği ve disk", "Recommended free VRAM and disk")
                       + f" {MIN_FREE_GPU} GiB / {MIN_DISK} GiB")
dtype = torch.bfloat16 if torch.cuda.get_device_capability(0)[0] >= 8 else torch.float16
prompt = base64.b64decode(PROMPT_B64, validate=True).decode("utf-8")
print(MODEL, SIZE, FRAMES, "frames", dtype)
print(message("İstem", "Prompt"), repr(prompt))
ready = True

# %% install
installed = loaded = rendered = False
if not ready:
    raise RuntimeError(message("Önce donanımı kontrol edin.", "Run preflight first."))
approve("Oturuma Python paketleri kurulsun mu?", "Install Python packages in this kernel?", "INSTALL")
packages = [
    "diffusers==0.44.0", "transformers==5.27.1", "accelerate==1.16.0",
    "safetensors==0.8.0", "sentencepiece==0.2.3", "ftfy==6.3.1", "imageio-ffmpeg==0.8.2"
]
subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check", *packages], check=True)
installed = True

# %% weights
loaded = rendered = False
if not installed:
    raise RuntimeError(message("Kurulum hücresini çalıştırın.", "Run the installation cell."))
approve("Hugging Face model dosyaları indirilsin mi?", "Download model weights from Hugging Face?", "DOWNLOAD")
import imageio_ffmpeg
from diffusers import AutoencoderKLWan, WanPipeline, UniPCMultistepScheduler

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
options = dict(cache_dir=str(cache), use_safetensors=True, token=False)
vae = AutoencoderKLWan.from_pretrained(MODEL, subfolder="vae", torch_dtype=torch.float32, **options)
pipe = WanPipeline.from_pretrained(MODEL, vae=vae, torch_dtype=dtype, **options)
# Wan 2.2 carries its scheduler and expert boundary in the model configuration.
if FLOW_SHIFT is not None:
    pipe.scheduler = UniPCMultistepScheduler.from_config(pipe.scheduler.config, flow_shift=FLOW_SHIFT)
pipe.vae.enable_tiling()
pipe.enable_model_cpu_offload()
if len(pipe.tokenizer(prompt, truncation=False).input_ids) > 512:
    raise ValueError(message("İstemi 512 belirtece kısaltın.", "Shorten your prompt to 512 tokens."))
loaded = True

# %% generate
rendered = False
if not loaded:
    raise RuntimeError(message("Önce modeli yükleyin.", "Load the model first."))
approve("GPU kullanılsın mı? Ücret oluşabilir.", "Start GPU inference? Charges may apply.", "RENDER")
# Wan needs 4n + 1 samples. The extra endpoint is excluded from the final cut.
with torch.inference_mode():
    images = pipe(
        prompt=prompt, width=NATIVE[0], height=NATIVE[1], num_frames=FRAMES + 1,
        negative_prompt="static frame, flicker, blurred motion, watermark, distorted shapes",
        guidance_scale=4.0 if DUAL_EXPERT else 5.0, num_inference_steps=40 if DUAL_EXPERT else 50,
        **({"guidance_scale_2": 3.0} if DUAL_EXPERT else {}), output_type="pil",
        generator=torch.Generator(device="cpu").manual_seed(SEED)
    ).frames[0]
if len(images) != FRAMES + 1 or any(frame.size != NATIVE for frame in images):
    raise RuntimeError(message("Eksik veya hatalı kareler.", "Missing or invalid frames."))
rendered = True

# %% export
if not rendered:
    raise RuntimeError(message("Önce kareleri üretin.", "Generate frames first."))
from uuid import uuid4

width, height = SIZE
movie = out_dir / f"motion-foundry-{SEED}-{uuid4().hex[:8]}.mp4"
if PAD_FRAME:
    vf = f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1"
else:
    vf = f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},setsar=1"
cmd = [ffmpeg, "-v", "error", "-nostdin", "-n", "-f", "rawvideo", "-pixel_format", "rgb24",
       "-video_size", f"{NATIVE[0]}x{NATIVE[1]}", "-framerate", str(FPS), "-i", "pipe:0",
       "-vf", vf, "-an", "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p",
       "-movflags", "+faststart", str(movie)]
with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
    for frame in images[:FRAMES]:
        encoder.stdin.write(frame.convert("RGB").tobytes())
if encoder.returncode:
    raise RuntimeError(message("MP4 kodlanamadı.", "MP4 encoding failed."))
decoded = subprocess.run([ffmpeg, "-v", "error", "-xerror", "-i", str(movie), "-map", "0:v:0",
                          "-f", "framemd5", "pipe:1"], check=True, stdout=subprocess.PIPE).stdout
if sum(1 for line in decoded.splitlines() if line and not line.startswith(b"#")) != FRAMES:
    raise RuntimeError(message("MP4 kare sayısı hatalı.", "Incorrect MP4 frame count."))
print(movie, FRAMES, "frames", FRAMES / FPS, "s")
print(message("MP4 dosyasını indirin ve oturumu durdurun.", "Download the MP4 and stop the runtime."))
if TARGET == "colab":
    from google.colab import files
    files.download(str(movie))
