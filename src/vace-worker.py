"""Offline reference-conditioned video synthesis. No input frame or video."""
import json
import os
import sys
from pathlib import Path


def offline(event, args):
    if event in ("socket.connect", "socket.getaddrinfo", "socket.sendto"):
        raise PermissionError("Local model requires offline operation")


def main():
    sys.addaudithook(offline)
    import torch
    from diffusers import AutoencoderKLWan, WanVACEPipeline
    from PIL import Image

    if not torch.cuda.is_available():
        raise SystemExit("MF_NO_CUDA")
    device = torch.cuda.get_device_properties(0)
    if sys.argv[2] == "--probe":
        print(json.dumps({"accelerator": device.name, "vramMiB": device.total_memory // 2**20,
                          "bf16": torch.cuda.is_bf16_supported()}))
        return

    root = Path(sys.argv[1])
    job = json.loads(Path("request.json").read_text(encoding="utf-8"))
    refs = []
    for i in range(job["refs"]):
        with Image.open(f"ref-{i}.png") as ref:
            refs.append(ref.convert("RGB"))

    vae = AutoencoderKLWan.from_pretrained(str(root / "vae"), local_files_only=True,
                                         use_safetensors=True, torch_dtype=torch.float32)
    dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    pipe = WanVACEPipeline.from_pretrained(str(root), vae=vae, torch_dtype=dtype,
                                         local_files_only=True, use_safetensors=True)
    pipe.enable_model_cpu_offload()
    pipe.vae.enable_tiling()
    pipe.set_progress_bar_config(disable=True)
    if len(pipe.tokenizer(job["prompt"], truncation=False).input_ids) > 512:
        raise SystemExit("MF_PROMPT_LENGTH")

    # Each shot starts from independent noise. VACE removes the reference
    # latents before decoding. The extra 4n+1 boundary is outside the cut.
    with torch.inference_mode():
        frames = pipe(prompt=job["prompt"], reference_images=refs, width=job["width"],
                      height=job["height"], num_frames=job["frames"] + 1,
                      negative_prompt="still image, frozen pose, duplicate people, malformed hands, text or watermark",
                      num_inference_steps=40, guidance_scale=5.0, output_type="pil",
                      generator=torch.Generator(device="cpu").manual_seed(job["seed"])).frames[0]
    if len(frames) != job["frames"] + 1:
        raise SystemExit("MF_BAD_FRAMES")
    for i, frame in enumerate(frames[:-1]):
        if frame.size != (job["width"], job["height"]):
            raise SystemExit("MF_BAD_FRAMES")
        frame.save(f"frame-{i}.png")


if __name__ == "__main__":
    if os.environ.get("HF_HUB_OFFLINE") != "1":
        raise SystemExit("Use the Motion Foundry offline runner.")
    main()
