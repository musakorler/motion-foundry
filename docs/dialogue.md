# Yerel Türkçe diyalog ve ağız hareketi

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[English reference](#local-dialogue-reference) · [3B yapım](cinematic.md)

Yüz modelinde ağız hareketlerini denetleyebilen şekiller olmalı. Yazılım Türkçe konuşma için kayıttan yaklaşık ağız hareketleri çıkarır.

## İlk ses denemesi

1. Müzik ve ortam sesi içermeyen, izinli bir konuşma kaydını `selam.wav` olarak hazırlayın. Kaydı dinleyin. Metnini, telaffuzunu ve kullanım hakkını doğrulayın.
2. Aynı klasörde `ses.json` dosyasını oluşturun. Bu örnek 96 kare sürer. Kayıt üç saniyelik aralığa sığmalı.
3. `node src/cli.js dialogue ses.json` komutunu çalıştırın. Planı onayladıktan sonra komutu `--approve-tools REVIEW_ID` ile tekrar çalıştırın. `dialogue.wav` dosyasını dinleyin. [Miksajda](sound.md) bu kayda ait `wavHash` değerini kullanın.

```json
{
  "id": "selam",
  "fps": 24,
  "frames": 96,
  "lines": [
    {
      "actor": "deniz",
      "startFrame": 12,
      "endFrame": 84,
      "text": "Merhaba dünya!",
      "wav": "selam.wav"
    }
  ]
}
```

### Filme bağlama

Sahne JSON dosyasının en üst düzeyindeki `dialogue` alanına komutun döndürdüğü **tam çıktı kimliğini** yazın. Örnekteki `selam` proje adıdır. Çıktı kimliği tarih ve benzersiz bir ek içerir. Sahnedeki GLB parçasının `id` değeri `deniz`, kare hızı ve toplam kare sayısı ses projesiyle aynı olmalıdır. `node src/cli.js rig-check scene.json` ile modeli ve bağlantıları doğrulayın. Ardından `node src/cli.js cinema-render scene.json` ile tam sahneyi üretin.

**Kalite sınırı** — Metindeki Türkçe harfler ve sesin kısa aralıklarla ölçülen şiddeti, tahmini ağız şekillerine çevrilir. Örneğin “Merhaba” sözcüğündeki “m” için dudakların kapanmasına bakın. Başka bir karakter konuştuğunda dinleyenin ağzı kapalı kalmalı. Gerçek sesbirimlerinin başlangıçları ölçülmez. Doğal oyunculuk, kusursuz dudak eşleşmesi ve fotogerçekçilik garanti edilmez.

## Local dialogue reference

Run `node src/cli.js dialogue path/to/manifest.json` with an authorized WAV for every line. Review and approve the tools first. Check the actual performance and gain before use.

| Field | Meaning |
| --- | --- |
| `id`, `actor` | Lowercase ASCII identifier starting with a letter, then letters, digits or hyphens. Up to 40 characters. Match the actor to the GLB part ID. |
| `fps`, `frames` | 24, 25, 30 or 60 fps. Up to 120 seconds. Match the entire film. |
| `startFrame`, `endFrame` | Zero-based inclusive start, exclusive end. At least two frames per line. Separate actors may overlap. |
| `text` | Turkish transcript up to 300 characters. Spell out numbers. Use ordinary punctuation. Up to 64 lines, 4,000 characters, 12 actors and 240 combined seconds of slots. |
| `gain`, `pan` | Per-line peak-normalized gain 0.01–1, default 1. Equal-power pan −1 to 1, default center. |
| `wav`, `room` | CLI only. Bare filenames of regular WAV files in the manifest folder. No directories, links or URLs. Up to 64 MiB each and 256 MiB combined. Dry takes fold down to mono. The room bed starts at sample zero, may be shorter than the film and does not loop. |
| `roomGain` | Optional room gain between 0 and 1. Defaults to 0.15. Keep the bed below the dialogue. |

Each successful run creates a new export folder. It contains `dialogue.wav` (48 kHz stereo 16-bit PCM), `cues.json` (per-actor moving mouth weights) and `report.json` (sample offsets, effective voice settings, mix peak and hashes). The report omits the transcript. Keep the manifest, authorized audio sources and dialogue export together with the project. The film resolves a local dialogue export by ID and verifies its hashes.

The cue track uses frame-level RMS from each dry line before mixing. Quiet intervals are closed. Weighted Turkish spelling approximates articulation on voiced frames, so serious timing errors can occur in noisy, accented or very fast recordings. Split difficult sentences into shorter timed lines. Use an exact transcript. The default GLB targets start with `viseme_` followed by `PP`, `FF`, `DD`, `kk`, `CH`, `SS`, `nn`, `RR`, `aa`, `E`, `I`, `O` or `U`. Map different names in `part.actor.rig.visemes`. Silence has zero weight. Review pronunciation, lip closures, pauses, motion, levels and sync in the complete preview. Technical checks cannot certify a performance.
