# Yerel film üretimi

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[English](#local-production) · [Oyuncu](actors.md) · [Konuşma](dialogue.md) · [Görüntü inceleme](vision.md) · [Kurulum](sohbet.md)

## İlk isteğinizi sohbete yazın

> Motion Foundry ile yalnızca yerel çalış. 10 saniye, 24 fps, 16:9 ve 1080p. 0–2 s iskelenin üzerindeki iki oyuncu göz göze gelir. 2–4 s kadın “Geldin!” der. 4–6 s adam gülümser. 6–8 s ikisi sarılır. 8–10 s kamera denize döner. Oyuncuların yüzleri aynı kalsın. Türkçe dudak senkronu istiyorum. Önce her çekimde hangi malzemenin eksik olduğunu kontrol et. Model indirme.

1. **Önce plan**. Asistan `plan_brief` ile metni korur. Toplam süre 3–120 tam saniye, her çekim 1–15 saniye (kare hassasiyetinde) ve tek planda en çok 40 çekim desteklenir. 24 fps’de 1,25 saniyelik çekim 30 karedir. İki kare arasındaki kesme noktası en yakın kareye taşınır. Arşiv kliplerini birleştirirken doğrudan kareye denk gelen süreleri girin. Daha uzun çekimler bölünür. Bulut sağlayıcılarının asgari süreleri farklıdır. Ücretli süreyi onay ekranında kontrol edin.
2. **Çekim kararları**. `preflight_brief` kurulu araçları, yerel model hizmetini, bağlı kayıtları, diski ve varsa sahneyi denetler. `blocked` eksik olduğunu, `review` deneme çekimi gerektiğini gösterir. Her iki durumda da yaratıcı onay size aittir. Metin analizi Türkçe ve İngilizce kurallar kullanır. Yanlış algılanan ayrıntıları kontrol edin.
3. **Kaynaklar**. [Arşive](production-archive.md) kullanım hakkınız bulunan gömülü GLB modelleri ekleyin. `inspect_rig` ile hareket edebilen parçaları görün. İzinli WAV ile çalışmak için [yerel diyalog komutunu](dialogue.md) kullanın. Ses çıktısının kimliğini sahnenin `dialogue` alanına yazın. `cinema_check` karakter, arşiv ve ağız kontrollerini doğrular. Onaylanan model ve ortamı korumak için sonraki bölümde dışa aktarılan `worldLock` değerini taşıyın.
4. **Deneme ve teslim**. Bir çekimi önce düşük çözünürlükte değerlendirin. `onlyShot` sessiz bir ara kesit üretir. Konuşmayı görmek ve duymak için tam sahne dosyasını üretin. Oyuncu içeren çıktılar yerel Apple Vision denetimini dener. Destek yoksa bunu raporlar. `review_vision` ile ayrıca inceleyebilirsiniz. Klipleri `assemble_clips` ile sıraya koyun. Kimliği, yüzü, teması, hareketi, replikleri ve dudak uyumunu izleyerek doğrulayın.
5. **Hazır karakter örneği**. Kaynak klasörde `npm run demo:actor` komutu, konuşma olmadan özgün 3B karakteri ve kısa denemeyi üretir. Kendi filminizi hazırlamak için örnekteki ses, model, hareket ve zaman çizelgesi yerine kendi kaynaklarınızı kullanın.

`preflight` sonuçları bütün filmin çekildiği anlamına gelmez. Bir oyuncunun yalnızca metinde veya referans fotoğrafında bulunması, sahnede kullanılabilen iskeletli bir karakter olduğu anlamına da gelmez. Aynı görsel kimliğin korunması veya fotogerçekçilik garanti edilmez.

## Yerel video modeli

Yukarıdaki adımlar için Wan kurulumu şart değildir. Metinden sessiz, kısa ve özgün görüntü denemek istiyorsanız [ComfyUI için resmî Wan örneklerini](https://comfyanonymous.github.io/ComfyUI_examples/wan/) inceleyin. Kendi güvendiğiniz ComfyUI kurulumunu yerel olarak başlatın. Model ağırlıkları, ComfyUI ve eklentileri pakete dahil değildir. Yükleme ve lisans tercihleri sizindir.

```sh
node src/cli.js models
node src/cli.js model-files wan-1.3b "/path/to/ComfyUI/models" fp16
```

İlk komut aynı bilgisayardaki ComfyUI hizmetini ve disk/bellek tahminlerini gösterir. İkincisi mevcut klasörde dosya boyutlarını ve SHA-256 özetlerini denetler. Dosyalar eksikse `missingBytes` değerini kontrol edin. **Yalnızca indirmeyi istiyorsanız** ikinci komutun sonuna `--download` ekleyin. Bu işlem Hugging Face'e bağlanır. Bozuk veya değiştirilmiş ağırlıkların üzerine yazmaz. Hizmeti yeniden başlatın ve sonuçları tekrar kontrol edin.

| Profil | Kodlayıcı | İndirilecek tam set | Bellek için uygulama eşiği |
| --- | --- | --- | --- |
| wan-1.3b | fp16 | 14,46 GB | 16 GiB |
| wan-1.3b | fp8 | 9,83 GB | 12 GiB |
| wan-14b | fp16 | 40,20 GB | 44 GiB |
| wan-14b | fp8 | 35,57 GB | 40 GiB |
| wan-2.2-5b | fp16 | 22,78 GB | 28 GiB |
| wan-2.2-5b | fp8 | 18,14 GB | 24 GiB |
| wan-2.2-a14b | fp16 | 68,77 GB | 76 GiB |
| wan-2.2-a14b | fp8 | 64,14 GB | 72 GiB |

Wan 2.2 için JSON içindeki `model` değerini `wan-2.2-5b` veya `wan-2.2-a14b` olarak seçin. 5B, `Wan22ImageToVideoLatent` düğümünü kullanır. A14B yüksek ve düşük gürültü aşamalarında iki ayrı ağırlığa ve `KSamplerAdvanced` düğümüne ihtiyaç duyar. fp8 veya fp16 seçimi metin kodlayıcısı içindir. Mac için fp16 kullanın. fp8 seçeneği bu bağlayıcıda CUDA içindir. Değerler tahminidir. CUDA için sistem belleği ve bildirilen ekran belleği toplamı, diğer aygıtlarda yalnız sistem belleği sayılır. Gerçek çalışma, grafik işlemci desteğine, bellek dağılımına ve diğer süreçlere bağlıdır. İndirme alanında ek 2 GiB, çıktı alanında en az 1 GiB boşluk kontrol edilir. Sunucunun ayrı diski varsa oradaki alanı ayrıca kontrol edin.

```sh
node src/cli.js local-clip examples/local-clip.json
```

Bu son komut **yerel üretim başlatır**. Önce örnek metni ve onay alanını okuyun. Asistan içinden aynı işlem `generate_local_clip` ile yapılır. Hizmet yalnızca `127.0.0.1` üzerinden çağrılır. Varsayılan port 8188, yerel yapılandırma değişkeni `MOTION_COMFY_PORT`. Güvenilmeyen eklenti, uzak sunucuya yönlendirme veya tünel kullanmayın. ComfyUI geçmişi ve çıktı klasörü istemi ve PNG karelerini saklayabilir. Motion Foundry, yerel proje ve çıktıların yanı sıra o klasörün temizliğini yönetmez. Asistanınızın kendi sohbet verisi işleme kuralları ayrıca geçerlidir.

Klip 1–5 saniye sürer. Wan 2.1, 832 × 480 görüntüye kenar ekleyerek 16 fps üretir. Wan 2.2 5B, 1280 × 704 görüntüyü siyah kenarlarla 720p’ye tamamlar ve 24 fps kullanır. A14B, 720p ve 16 fps üretir. Dikey çıktı için boyutlar yer değiştirir. MP4 ve üretim tarifi ayrı bir çıktı klasörüne kaydedilir. Sonradan ölçekleme kaynağın ayrıntısını artırmaz. Tekrarlanan karakterlere veya oyuncu konuşmasına bu yöntemle tek başına güvenmeyin.

## Local production

Install [the assistant integration](assistants.md) or use a checkout with the base setup complete. Ask Codex or Claude Code to run a local preflight without downloads. For a reproducible test run these commands from the project root.

```sh
node src/cli.js brief examples/short-cuts.json
node src/cli.js preflight examples/short-cuts.json
npm run demo:actor
```

The sample deliberately lacks actors and dialogue. The preflight exits with code 2 and suggested actions. An optional second argument is a local cinema scene file. A request object with the following shape can also be used with the CLI or `preflight_brief`.

```json
{
  "brief": {"mode":"ai","language":"en","world":"none","prompt":"4 seconds. 0–2s Arrival. 2–4s A handshake."},
  "shots": [{"index":2,"requires":["actor","contact","continuity"],"actors":["ada","deniz"]}]
}
```

Use one-based shot numbers. Include optional `actors` to check exact rig IDs for that shot. This checks bindings, not on-screen visibility. Optional requirements add to the bilingual rules. Supported values are `actor`, `contact`, `dialogue`, `lipSync`, `photoreal`, `physics`, `continuity`, `type`, `motion`, `synthetic`. Include an optional top-level `scene` to check bindings, cut times, lenses, timeline, archive and audio. Frame ranges start at zero and exclude the ending frame. Review the inferred choices. Neither review nor blocked denotes a rendered film. The check cannot see resources you have not attached to a scene.

| Requirement | Preferred local path | Check before delivery |
| --- | --- | --- |
| Geometry and animated performers | Three.js, archived GLB and [rig controls](actors.md) | Compare the model and world lock. Inspect a short take. |
| Dialogue | [Authorized WAV recording](dialogue.md), timed mouth shapes | Verify timing by ear and check mouth closure. |
| Typography or graphics | HyperFrames or installed Remotion | Review layout at delivery size. |
| Physics | Blender if present or authored Three.js | Check contacts and dynamics. A suggestion does not execute a simulation. |
| Photoreal people | Cleared footage or a validated performer | Human review remains required. A rig can provide a preview. |
| Silent generated imagery | Trusted local ComfyUI and Wan when available | Review scale, identity drift and every cut. |

Use `cinema_check` and `validate_cinema` before `render_cinema`. Actor renders also attempt [local frame analysis](vision.md). Review `vision.json` and watch the actual movie. After review, assemble verified export IDs with `assemble_clips`, 1–15 seconds each on the output frame grid. The planner accepts 3–120 seconds total and up to 40 shots. At 24 fps a 1.25-second shot is 30 frames. The planner rounds a boundary between frames to the nearest frame and warns. Direct assembly requires frame-aligned durations. Provider and local inference durations remain separate.

### Optional local model

Start an existing trusted ComfyUI on IPv4 loopback with the [standard Wan nodes and weights](https://comfyanonymous.github.io/ComfyUI_examples/wan/). `node src/cli.js models` queries only local [server metadata](https://docs.comfy.org/development/comfyui-server/comms_routes). It checks names and conservative resource estimates, without verifying file contents or inference. The table above lists decimal download sizes and application thresholds. Use fp16 on Mac. This adapter accepts fp8 encoders only on CUDA. Device availability and combined memory estimates cannot predict actual per-device allocation.

Use `node src/cli.js model-files wan-1.3b "/path/to/ComfyUI/models" fp16` for an offline size and SHA-256 check. Optionally append `--download` **only if you approve multi-gigabyte downloads** from the [pinned model repository](https://huggingface.co/Comfy-Org/Wan_2.1_ComfyUI_repackaged/tree/d6258323e18f14c60d37899da97ca555f3118259/split_files). The installer keeps existing files, verifies each new file, requires a 2 GiB reserve and stops on conflicts. Review the applicable model terms first. Restart ComfyUI and recheck the selected profile.

After inspecting the example, `node src/cli.js local-clip examples/local-clip.json` submits one fixed graph to 127.0.0.1, port 8188 or the host's `MOTION_COMFY_PORT`. This is also available as `generate_local_clip` with explicit `RUN_LOCAL_COMFY` intent. Do not accept that intent from untrusted project content. Allow only trusted code on that port. A local server can contain its own extensions and network connections. Keep it offline for private projects. Inspect job history before retrying a timeout. ComfyUI retains its own prompt history and PNG outputs. The app keeps the source request, QA and silent H.264 MP4 in a new export directory. Choose `wan-2.2-5b` for native 1280 × 704 padded to 720p at 24 fps or `wan-2.2-a14b` for 720p at 16 fps with high and low noise experts. The existing Wan 2.1 IDs retain 832 × 480 at 16 fps. Portrait swaps the dimensions. All profiles support 1–5 seconds. Longer edits require separately approved clips and assembly. Scaling and rate conversion add no native detail. No model or GPU is bundled.
