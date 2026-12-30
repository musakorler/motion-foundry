# Dependencies and distribution

Motion Foundry is a public preview under a [local-use license](../LICENSE.md). This page records technical sources. Third-party rights and commercial licensing must be reviewed for each intended use. See [usage and privacy](legal/overview.md).

- [Three.js](https://github.com/mrdoob/three/blob/dev/LICENSE), [esbuild](https://github.com/evanw/esbuild/blob/main/LICENSE.md), [Puppeteer](https://github.com/puppeteer/puppeteer/blob/main/LICENSE), [Zod](https://github.com/colinhacks/zod/blob/main/LICENSE), [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk) and [HyperFrames](https://github.com/heygen-com/hyperframes) are installed by npm. See both lockfiles and package license files for exact versions, integrity hashes and notices.
- Local HyperFrames projects reference the pinned [GSAP package](https://www.npmjs.com/package/gsap) directly. Review [GSAP's license](https://gsap.com/community/standard-license/) before commercial distribution of editable projects or development tools.
- [Remotion license](https://www.remotion.dev/license) applies separately. Setup downloads packages. It neither purchases a license nor confirms commercial eligibility.
- [FFmpeg legal information](https://ffmpeg.org/legal.html) explains why build options matter. The optional [@mkpkg FFmpeg packages](https://www.npmjs.com/package/@mkpkg/ffmpeg-linux-x64) supply FFmpeg and FFprobe 9.1 together. The platform packages declare GPL-3.0-or-later. See the installed bin/SOURCES.json for build provenance. Review the specific builds before redistributing binaries. This source repository does not vendor executables.
- [Blender](https://www.blender.org/about/license/) is invoked as a separate executable. [Official release archives and checksums](https://download.blender.org/release/) supply the installer. The Node fallback verifies hashes from [Node.js](https://nodejs.org/dist/v26.15.1/SHASUMS256.txt).
- [Video Shotcraft](https://github.com/Vincentwei1021/video-shotcraft/tree/7c8f06b6720833a48809f2201d8085b78fa4a486) is a separate reference library. The full installer verifies a pinned GitHub archive and extracts the upstream notices, guides and reference folder into the private tools directory. It does not enable third-party agent commands, import third-party audio or publish content.
- [ZWCAD](https://www.zwsoft.com/product/zwcad) is a separate product of ZWSOFT. This project includes its own experimental LISP exporter. No CAD software, third-party SDK, endorsement or certified compatibility is included.
- [Git](https://git-scm.com/downloads) is used for version control. A ZIP checkout can run without Git. Coding clients and their account subscriptions are separate.

## Optional services in 1.9.0

- [Seedance via fal](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video/api) handles explicitly approved reference video requests. See [privacy](legal/overview.md) and [usage](performance.md).
- Separate local environments may use [Wan VACE](https://huggingface.co/Wan-AI/Wan2.1-VACE-1.3B-diffusers), [Diffusers](https://github.com/huggingface/diffusers), [LatentSync](https://github.com/bytedance/LatentSync) and individually licensed checkpoints. The release includes adapters. Check each tool, model and voice license for your intended use before installing them.

- [Browser speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) may process microphone audio on a remote server. Use keyboard input to avoid this step.
- [Google Gemini Omni](https://aistudio.google.com/docs/omni) is an optional paid API requiring a separately configured key and explicit batch approval. Review the [terms](https://aistudio.google.com/docs/terms), [pricing](https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash) and [data flow](legal/overview.md) before sending prompts or images.
- [Wan 2.6 through fal](https://fal.ai/models/wan/v2.6/text-to-video/api) is an optional paid text-to-video service. Review [terms](https://fal.ai/legal/terms-of-service), [pricing](https://fal.ai/models/wan/v2.6/text-to-video) and [provider settings](providers.md) before authorizing a batch.
- Türkçe açıklamalar için [kullanım koşullarına](legal/terms.tr.md) ve [dikte, video düzenleme ve ücretli üretimde veri akışına](legal/privacy.tr.md) bakın.

## Yellowstone footage · Yellowstone görüntüleri

**NPS / Neal Herbert · Yellowstone National Park, Swan Lake Flats · 2014**

The US National Park Service marks each of these three sources as public domain. The software license is separate. The demo uses trimmed, silent H.264 excerpts and adds titles and optional synthesized music. These separate shots do not establish the same animal or continuous action. No endorsement is implied.

ABD Ulusal Park Servisi, aşağıdaki üç kaydın her birini kamu malı olarak işaretliyor. Yazılım lisansı ayrı kapsamda. Örnekte kısaltılmış sessiz görüntülere başlıklar ve isteğe bağlı müzik eklenir. Planlar aynı hayvanı veya kesintisiz bir olayı belgelemiyor. Kurumun ürünü desteklediği anlamı çıkarılmamalı.

- [plain.mp4 · NPS](https://www.nps.gov/media/video/view.htm?id=14E3D80F-155D-451F-676BF3AD738C2247)
- [forage.mp4 · NPS](https://www.nps.gov/media/video/view.htm?id=133BECA7-155D-451F-67202E8948C60B4E)
- [snow.mp4 · NPS](https://www.nps.gov/media/video/view.htm?id=15B086E7-155D-451F-67B4E1A5887873A4)
- [Source cuts and edits · Kaynaklar ve kurgu](../examples/winter/README.md)

## Optional local inputs

Motion Foundry does not redistribute [ComfyUI](https://github.com/Comfy-Org/ComfyUI), [Wan 2.1](https://huggingface.co/Comfy-Org/Wan-2.1) or [Wan 2.2](https://huggingface.co/Comfy-Org/Wan-2.2) weights or Apple frameworks. Review the components you choose before installation and distribution. [Model metadata and local storage](local-production.md#local-production).

## Optional external tools

- [Antigravity CLI](antigravity.md) is an optional external client. The installer does not distribute the Google application or provide a Google account.

[OpenMontage](https://github.com/OpenMontageInc/OpenMontage) is a separate AGPL-3.0 project. Motion Foundry includes a [timing preview](openmontage.md) and checksums only. Review the upstream license, dependencies and provider terms before use.
