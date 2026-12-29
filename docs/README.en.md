![Motion Foundry · A rendered frame from Solstice](motion-foundry.jpg)

# Motion Foundry

**[Download the latest source](https://github.com/musakorler/motion-foundry/archive/refs/heads/main.zip)** · The main branch includes FFmpeg 9.1, Blender 5.3.1 and support for Wan 2.2. [Setup](setup.md) · [Local models](local-production.md) · [GPU notebook](cloud.md)

**[Download Studio 1.8.0](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/Motion-Foundry-v1.8.0.zip)** · [Single HTML file](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/Motion-Foundry.html) · [Open in Colab](https://colab.research.google.com/github/musakorler/motion-foundry/blob/v1.8.0/examples/cloud-video.ipynb) · [Assistant setup](assistants.md) · [Türkçe](../README.md)

Cut footage, animate graphics and 3D scenes, and add your own narration. Motion Foundry runs on your computer. The standard editor works without an AI subscription.

**New in 1.8** · [Brief examples](briefs.md) · [Shot comparisons](shot-options.md) · [Local speech drafts](speech.md) · [CPU benchmark](benchmark.md) · [Scope and limits](quality.md)

[![Afterfall · A moving sphere framed by illuminated arches](afterfall.jpg)](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/Afterfall.mp4)

[Watch Afterfall · 4 s](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/Afterfall.mp4) · [Open its editable scene](../examples/afterfall.json) · [Camera, lighting and physics](cinematic.md#afterfall--kamera-malzeme-ve-hareket)

## Try your first edit

1. Extract the ZIP into a writable local folder and open `SETUP.html`. On Windows use `Install.cmd -Base`. With Node.js 22.19+ and npm, run `npm ci`, `npm run setup`, and `npm start` in the project folder.
2. In **Auto**, try “Trim my video to 4–7 seconds, then 0–2 seconds. Keep the original audio. Export 9:16 and 1:1.” Choose a clip at least seven seconds long. Review both crops and export.
3. In **Exports**, open **Sound and captions** for a verified MP4. Add a voice recording, a transition effect, or timed text. Save a new MP4 and review the mix and captions.

[First video](first.md) · [Handbook](handbook.md) · [Six projects](use-cases.md) · [Setup](setup.md)

## Choose a workflow

| Goal | Starting point |
| --- | --- |
| Edit footage | [Cuts and aspect ratios](film.md) · [Sound and captions](finish.md) · [Export to other tools](video-tools.md) |
| Animate a scene | [Promo graphics](promo.md) · [Camera](camera.md) · [Lighting](realism-scene.md) · [Blender](blender-pavilion.md) |
| Tell a story | [Reusable characters](stories.md) · [Voice cast](voice-cast.md) · [Performances](performance.md) |
| Use a GPU | [Local rendering](gpu.md) · [Cloud notebooks](cloud.md) · [Video providers](providers.md) |
| Connect an assistant | [Codex, Claude Code, Antigravity](assistants.md) · [MCP discovery](mcp-discovery.md) |

The browser edition records short scenes in real time. Install Studio for frame-checked exports. Notebook download happens locally. Review the prompt and any charges before uploading and running it. Provider access, GPU capacity and free allowances vary.

[Watch Solstice · 8 s](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/Solstice.mp4) · [Release 1.8.0](https://github.com/musakorler/motion-foundry/releases/tag/v1.8.0) · [Checksums](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/SHA256SUMS.txt) · [Local-use license](../LICENSE.md) · [Components](notices.md) · [Privacy](legal/overview.md) · [Development](develop.md)
