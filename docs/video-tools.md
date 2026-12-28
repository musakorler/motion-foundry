# Video araçları

Studio’da **Video araçları** sayfasını açın veya **Video düzenle** ekranında **Kesit sürelerini video araçlarında aç** seçeneğini kullanın. Yeni sekmeye yalnızca kaynak kesitleri ve varsa seçtiğiniz oran geçer. **Örnek süreler** görüyorsanız kendi sürelerinizi girin. Giriş ve çıkışları kaynak videonun saniyesi olarak yazın. Aynı görüntüyü tekrar kullanabilir ve kesitleri yukarı veya aşağı taşıyabilirsiniz.

Bir araç seçin. Önizlemenin altındaki kullanım notunu okuyun. **Dosyayı indir** ile yalnızca görünen metni kaydedersiniz. Hız, renk, başlık, ses düzeyi ve kadraj ayarları bu dosyaya eklenmez. Zamanların videoya uyduğunu kontrol edin. Dışarıda kullanılacak her dosya için izinleri, lisansı ve olası ücretleri ayrıca değerlendirin.

## On araçta ne hazırlanır?

| Araç ve kaynak | Önizleme veya teslim | Depodaki lisans |
| --- | --- | --- |
| [HyperFrames](https://github.com/heygen-com/hyperframes) | Yerel zaman çizelgesi için `index.html`. Aynı klasöre izinli, sesli bir MP4 kopyasını `source.mp4` olarak koyun. HyperFrames ile açıp iki kesit arasındaki görüntü ve sesi kontrol edin. | [Apache-2.0](https://github.com/heygen-com/hyperframes/blob/HEAD/LICENSE) |
| [OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | [Belgesel kurgu notu](openmontage.md) kaynak saniyelerini ve çıktıdaki kare aralıklarını içerir. Bir sohbet önizlemesidir. | [AGPL-3.0](https://github.com/OpenMontageInc/OpenMontage/blob/HEAD/LICENSE) |
| [video-use](https://github.com/browser-use/video-use) | `edl.json` dosyasını izinli `source.mp4` kopyasıyla aynı klasöre koyun. [Render yardımcısı](https://github.com/browser-use/video-use/blob/HEAD/helpers/render.py) göreli dosya adını bu klasörde arar. Sıra ve kaynak saniyeleri korunur. | [MIT](https://github.com/browser-use/video-use/blob/HEAD/LICENSE) |
| [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) | Özgün stil çalışması için süreli taslak. Hazır istem, örnek film, müzik veya görsel içermez. | [Koda MIT, belgelere ve görsel istemlerine CC BY-NC 4.0, belirtilen örnek katkılarına CC BY 4.0](https://github.com/lemomo-ai/lemo-opuscar/blob/HEAD/LICENSE). Üçüncü tarafların koşulları ayrıca geçerli. |
| [Video Shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | Kart adları içeren çekim listesi. Yerel kartlar varsa `node src/cli.js shots` ile arayabilirsiniz. | [Apache-2.0](https://github.com/Vincentwei1021/video-shotcraft/blob/HEAD/LICENSE). Ses ve Remotion koşullarını ayrıca inceleyin. |
| [brag](https://github.com/latent-spaces/brag) | Projenizi tanıtan bir video için ürün eylemi, sorun ve sonuç başlıklarını sürelerle eşleyen not. | [MIT](https://github.com/latent-spaces/brag/blob/HEAD/LICENSE) |
| [AutoClip](https://github.com/zhouxiaoka/autoclip) | [Yerel plan](https://github.com/zhouxiaoka/autoclip/blob/HEAD/backend/services/zero_key_pipeline.py) her aralığı ayrı bir dikey Shorts klibine dönüştürmek üzere hazırlanır. En fazla 20 kesit ve her biri en az 0,5 saniye. Hazır proje kimliğine ihtiyaç duyar. | [MIT](https://github.com/zhouxiaoka/autoclip/blob/HEAD/LICENSE) |
| [OpenMotion](https://github.com/nexu-io/openmotion) | `index.html` ve izinli, sesli `source.mp4` kopyasını tek klasöre koyun. ZIP olarak sıkıştırıp [All projects → Import projects](https://github.com/nexu-io/openmotion/blob/HEAD/docs/project-archives.md#import-from-hyperframes) ile içe aktarın. Sabitlenen HyperFrames sürümü değişebilir. | [Apache-2.0](https://github.com/nexu-io/openmotion/blob/HEAD/LICENSE) |
| [rea-video](https://github.com/JuneYaooo/rea-video) | [tiles komutları](https://github.com/JuneYaooo/rea-video/blob/HEAD/skills/rea-video/SKILL.md) her aralık için örnek kareler ister. Görsel inceleme için `review.txt` hazırlanır. | [Apache-2.0](https://github.com/JuneYaooo/rea-video/blob/HEAD/LICENSE) |
| [ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) | Kaynak oranını koruyarak seçili aralıkları birleştirmek için `edit` komutu. Hedef adının boşta olduğunu doğrulayın. | [MIT](https://github.com/kajisho5/ffmpeg-skill/blob/HEAD/LICENSE). FFmpeg ve kodek koşulları ayrıdır. |

HyperFrames, Studio’nun mevcut yerel motorlarından biridir. Video Shotcraft isteğe bağlı kart kitaplığıdır. Diğer araçlar için dosya veya inceleme notu hazırlanır. **Harici araç** ifadesi, kurulum durumunun bilinmediğini gösterir. **Yerel bileşen bulundu** ifadesi yalnızca ilgili dosyanın ya da klasörün bulunduğunu gösterir. Sayfa hiçbir aracı çalıştırmaz, paket kurmaz, kaynak medyayı okumaz ve üçüncü taraflara veri göndermez. GitHub bağlantıları kullanıcı tarafından açılır.

## CLI and MCP

List the catalog with `node src/cli.js video-tools` or the read-only MCP tool `video_tools` with `{}`. Save the example below as `cuts.json` in a private working folder and use `node src/cli.js video-tools cuts.json`. MCP takes the same object.

```json
{"language":"en","tool":"video-use","aspect":"16:9","fps":24,"cuts":[{"start":6.25,"end":8},{"start":1,"end":2.25}]}
```

Use `handoff.content` as the file body and `handoff.filename` as its name. This edit lasts 3 seconds. All timing inputs refer to a single source. The end is exclusive. Time values may be fractional, with up to six decimals. Use 1–40 ranges of at least one frame each, source times from 0 to 86,400 seconds and at most 600 seconds in total. With no cuts, the preview uses two sample ranges and returns `example: true`. Only applicable formats carry aspect or frame rate. The preview does not verify source duration.

The catalog does not install software or call any of the external projects. It checks the presence of the local HyperFrames component and the optional Shotcraft reference folder. For OpenMontage, an optional [manifest check](openmontage.md) only identifies a known file. No runtime compatibility or external upload is implied. Check your chosen version, dependencies, content rights and data handling before using a downloaded file anywhere else.

Run `node --test tests/video-tools.test.js` and `node tests/video-tools-smoke.js` to check the local API, CLI, MCP, Film handoff, preview and download in Chromium.
