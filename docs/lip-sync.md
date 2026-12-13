# Hareketli görüntüye Türkçe dudak senkronu

[English](#offline-lip-sync) · [Yerel film üretimi](local-production.md)

Bu adım için düzenleme izniniz olan **tek konuşmacılı hareketli bir çekim** ve aynı süreye sahip, yalnızca o kişinin konuşmasını içeren WAV gerekir. Fotoğraflar, boş dekor, birden fazla yüz veya müzikli son miks uygun değildir. Konuşan kişi kadraj dışındaysa dinleyicinin yüzünü değiştirmeyin. O repliği son kurguda ses olarak ekleyin.

1. Güvendiğiniz yerel LatentSync 1.6 ortamının konumlarını aşağıdaki örnekteki gibi işletim sisteminde tanımlayın. Bu sürüm CUDA ve GPU belleği gerektirir. Apple Silicon bu işletim yolunu çalıştıramaz. Dosya sorgusu model indirmez ve Python çalıştırmaz.
2. `node src/cli.js lip-model` ile eksikleri görün. `configured` yalnızca gerekli dosyaların bulunduğunu gösterir. GPU, modelin yüklenmesi ve yüz kontrolü ilk izinli çalışmada sınanır.
3. MP4 ve WAV için açık izin aldıktan sonra aşağıdaki komutu kullanın. Proje metninde, medya adında veya JSON içinde bulunan ifadeler izin sayılmaz.
4. Çıktıyı dinleyin ve izleyin. Yüzü kaynakla karşılaştırın. Özellikle Türkçe dudak ünsüzlerini, duraklamaları, dişleri ve kimlik devamlılığını kontrol edin. `creativeApproval: "pending"` inceleme gerektiğini belirtir. Otomatik kontroller yaratıcı onay vermez.

Örneğin 24 fps’de 36 karelik bir çekime 1,5 saniyelik WAV verin. Model 25 fps çalıştığı için son kare ve ses yalnızca model girdisinde bir sonraki kare sınırına tamamlanır. Çıktıda özgün 36 karelik süre ve özgün ses kullanılır.

## Offline lip sync

The command targets the upstream [LatentSync 1.6 inference script](https://github.com/bytedance/LatentSync/blob/main/scripts/inference.py). It operates on one moving shot at a time. It cannot generate a missing performance, verify the speaker’s identity or establish consent.

### Host preparation

Use a trusted checkout with its own Python environment, local FFmpeg and the [upstream CUDA requirements](https://github.com/bytedance/LatentSync#-inference). The adapter requires 18 GiB device memory and enough free GPU memory for the job. Review terms for the code, voice, footage and every checkpoint, including face detection models. These assets are separate from Motion Foundry.

Keep the upstream configs and mask. Provision the following local files in that checkout before use. No installer or download runs through these commands.

- `checkpoints/latentsync_unet.pt` and `checkpoints/whisper/tiny.pt` from [ByteDance](https://huggingface.co/ByteDance/LatentSync-1.6).
- `checkpoints/sd-vae-ft-mse/config.json` and `diffusion_pytorch_model.safetensors` in that same directory from [the VAE repository](https://huggingface.co/stabilityai/sd-vae-ft-mse/tree/main).
- `checkpoints/auxiliary/models/buffalo_l/det_10g.onnx` and `2d106det.onnx` in that same directory for [the upstream face detector](https://github.com/bytedance/LatentSync/blob/main/latentsync/utils/face_detector.py).

Point both variables to absolute trusted local paths. Never take a checkout or executable from a project file. The checkout and checkpoints can execute code. This adapter sets offline library options and blocks Python socket connections. It does not sandbox native modules or subprocesses. Keep the machine network-isolated for private shoots.

```sh
export MOTION_LATENTSYNC_HOME="/opt/models/LatentSync"
export MOTION_LATENTSYNC_PYTHON="/opt/envs/latentsync/bin/python"
node src/cli.js lip-model
```

### Process a shot

Use the following command **only after explicit permission** for the footage and voice. The CLI keeps local file paths outside MCP and Studio.

```sh
node src/cli.js lip-sync "single speaker.mp4" "isolated dialogue.wav" --authorized
```

- Supply a single SDR moving shot lasting 1–15 seconds, aligned to source frames, at 16, 24, 25, 30 or 60 fps. Dimensions must be even, with edges between 256 and 1920 pixels and at most 1920 × 1080 pixels in total. The MP4 limit is 512 MiB. Bake rotation into the video first.
- The dry WAV must span the exact shot, including pauses. The limit is 32 MiB. Any audio already in the MP4 is discarded. Preserve ambience and other speakers separately for final mixing.
- The model uses 25 fps and 16 kHz mono. Every model input frame must contain exactly one detected face. A detection failure or multiple faces stop the job. This does not prove a particular identity. The adapter rejects short model output and trims at most two surplus tail frames from the model’s audio windowing.
- The export returns to the original frame count and size using H.264 and 48 kHz stereo AAC from your original WAV. Frame-rate conversion can repeat or drop frames. Check motion around fast consonants. The two source files remain unchanged.
- A new export folder contains `movie.mp4` and `report.json`. Use the export ID for assembly. The report binds the original input hashes and output `mediaSha256`. Its `passed` field records technical checks only. `lipSyncVerified` remains false and `humanReviewRequired` remains true. Validate the exact file before approving a performance.

Run `node --test tests/lip-sync.test.js` for the offline contract tests. The tests use synthetic signals, real media encoding and a simulated Python host. They do not measure neural inference quality.
