# Seslendirme ve erişilebilir altyazı

[Studio’da seslendirme, efekt ve altyazı ekleyin · Sound and captions in Studio](finish.md)

Kendi sesinizi veya kullanma izni aldığınız bir kaydı seçin. [WAV dosyasını hazırlayın](dialogue.md) ve `dialogue.wav` dosyasını dinleyin. Çeviride anlamı, özel adları, sayıları, vurguları ve konuşma zamanını kaynakla karşılaştırın. Kullanıcının onayladığı sürümün `report.json` dosyasındaki `id` ve `wavHash` değerlerini aşağıdaki `mix.json` örneğine girin. `node src/cli.js mix-narration mix.json` komutuyla planı inceleyin. Onaydan sonra aynı komutu `--approve-tools REVIEW_ID` ekleyerek çalıştırın.

Dosyanın özeti değişirse miksaj durur. Özet eşleşmesi kaliteyi, çeviri doğruluğunu veya izni kanıtlamaz. Bunları ayrıca doğrulayın. Uygun kayıt yoksa konuşma eklemeyin. İsteğe bağlı [yerel konuşma araçları](speech.md) ile ses taslağı ve otomatik altyazı hazırlayabilirsiniz. Taslağı dinleyip onayladıktan sonra `finish_movie` ile ekleyin.

Önceki ses seviyesi 0,18 katsayısıyla azaltılır. Anlatım videoya sığmıyorsa başlangıcı değiştirin veya cümleyi kısaltın. Kaynak film ve WAV korunur. Telaffuzu, ses dengesini ve görüntüyle zamanlamayı ayrıca inceleyin.

## Çevrilmiş bir anlatımı nasıl değerlendiririm?

[Microsoft’un ses listesi](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support) ve [ses galerisi](https://speech.microsoft.com/portal/voicegallery) dış hizmetlerdir. Türkçe için `tr-TR-EmelNeural` ve `tr-TR-AhmetNeural` örneklerini karşılaştırabilirsiniz. Bir sesin listede bulunması çeviri veya performans onayı değildir. Kişisel metin yüklemeden önce izinleri, maliyeti ve veri işleme koşullarını inceleyin. Motion Foundry bu hizmete bağlanmaz.

Kısa bir denemede kaynak cümleyle çeviriyi birlikte dinleyin. Örneğin “Gölge saat üçte camdan çekiliyor” ifadesinde saatin ve hareketin yönünün korunduğunu, sesin doğal durduğunu ve cümlenin sahneye sığdığını doğrulayın. Doğrulayamıyorsanız yalnızca onaylanmış altyazı veya müzik kullanın.

## Chat and CLI reference

Use a verified local MP4 export of up to 20 minutes and 512 MiB with zero or one audio track. Each write first returns a tool review. After the user confirms, repeat that operation with its fresh `approvedReview` or append `--approve-tools REVIEW_ID` to the CLI command. Keep inputs in a private folder. IDs in the examples are placeholders.

| MCP | CLI after `node src/cli.js` | Result |
| --- | --- | --- |
| `mix_narration` | `mix-narration mix.json` | A new MP4 with the original picture and subtitle streams and 48 kHz stereo AAC |
| `measure_loudness` | `loudness VIDEO_ID` | Integrated LUFS, true peak in dBTP and loudness range in LU from the first audio stream |
| `export_captions` | `captions text.json` | UTF-8 SRT and WebVTT sidecars for supplied, reviewed cues |

### mix.json

Prepare an [authorized WAV](dialogue.md) and listen to the full exported recording. Verify the translation, usage rights and approval. Use the video ID and the exact dialogue export ID and wavHash from its report. If the recording changes, review it again. Choose `bedGain` from 0 to 1 to control original audio. The default is 0.18. The mix limits peaks before encoding. Listen and check the final metering. The measurements do not certify delivery compliance.

```json
{"id":"VIDEO_ID","dialogueId":"DIALOGUE_ID","wavHash":"SHA256_FROM_REPORT","startMs":250,"bedGain":0.18}
```

### text.json

Caption the final cut. Check cue timings by ear and include meaningful non-speech sounds. Intervals must be ordered, within the film and free of overlap. Supply up to 600 plain text cues. Each can have one or two lines and up to 240 characters total. For automatic drafts, [transcribe the recording locally](speech.md) and review the text and timestamps before exporting.

```json
{"id":"FINAL_VIDEO_ID","cues":[{"startMs":250,"endMs":2700,"text":"Light reaches the water."},{"startMs":2800,"endMs":4800,"text":"[Soft music]"}]}
```

See the [FFmpeg audio filters](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) and [W3C caption guidance](https://www.w3.org/WAI/media/av/captions/).
