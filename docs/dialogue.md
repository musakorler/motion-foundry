# Yerel Türkçe diyalog ve ağız hareketi

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[English reference](#local-dialogue-reference) · [3B yapım](cinematic.md)

Bir karaktere konuşma eklemek için önce hazır bir **yüz modeli** ve **ses** gerekir. Modelin ağız hareketlerini ayrı ayrı denetleyen şekil anahtarları (morph targets) olmalı. Kendi kaydınızı veya bu cihazda bulunan Türkçe bir sistem sesini kullanabilirsiniz. Motion Foundry burada bir oyuncu, yüz modeli veya ses klonu üretmez.

Sohbette şu isteği deneyin.

> Motion Foundry ile arşivdeki deniz karakterinin yüz kontrollerini ve bilgisayarımdaki Türkçe sesleri denetle. Yelda yüklüyse dört saniyelik, 24 kare/saniye sahnede on ikinci kareden itibaren sıcak bir tonla “Merhaba dünya!” dedirt. Önce sesi ve ağız hareketlerini yerelde üret. Önizlemede dudak kapanışını kontrol et. Model ya da ses eksikse dur ve eksiği bildir.

## İlk ses denemesi

1. Depo klasöründe `node src/cli.js voices` komutunu çalıştırın. Sonuç boşsa yerel bir kayıt kullanın. Program ek bir ses veya model indirmez.
2. Şu içeriği `ses.json` olarak kaydedin. `Yelda` yerine listede görünen tam `voice` değerini kullanın. Örnek dört saniye ve 96 karedir.
3. `node src/cli.js dialogue ses.json` komutunu çalıştırın. Üretilen `dialogue.wav` dosyasını dinleyin. Cümle sığmazsa süreyi uzatın veya metni kısaltın. Konuşma otomatik kesilmez.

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
      "voice": "Yelda",
      "emotion": "warm"
    }
  ]
}
```

### Kendi kaydınız

Kullanma izniniz olan, müzik ve ortam sesi içermeyen tek konuşmacı kaydını JSON dosyasının yanına koyun. Satırdaki `voice`, `emotion`, `wpm` ve `pitch` alanlarını kaldırıp `"wav": "deniz.wav"` ekleyin. Metin, kaydın tam dökümü olmalı. Kayıttaki sessizlik de süreye dahildir. Film boyunca duyulacak ortam sesi için en üst düzeye `"room": "oda.wav"` ve `"roomGain": 0.15` ekleyebilirsiniz. WAV dosyaları yalnızca yerel komut satırından okunur. Dosyaları sohbete yüklemeniz gerekmez.

### Filme bağlama

Sahne JSON dosyasının en üst düzeyindeki `dialogue` alanına komutun döndürdüğü **tam çıktı kimliğini** yazın. Örnekteki `selam` proje adıdır. Çıktı kimliği tarih ve benzersiz bir ek içerir. Sahnedeki GLB parçasının `id` değeri `deniz`, kare hızı ve toplam kare sayısı ses projesiyle aynı olmalıdır. `node src/cli.js rig-check scene.json` ile modeli ve bağlantıları doğrulayın. Ardından `node src/cli.js cinema-render scene.json` ile tam sahneyi üretin.

**Kalite sınırı** — Metindeki Türkçe harfler ve sesin kısa aralıklarla ölçülen şiddeti, tahmini ağız şekillerine çevrilir. Örneğin “Merhaba” sözcüğündeki “m” için dudakların kapanmasına bakın. Başka bir karakter konuştuğunda dinleyenin ağzı kapalı kalmalı. Gerçek sesbirimlerinin başlangıçları ölçülmez. Doğal oyunculuk, kusursuz dudak eşleşmesi ve fotogerçekçilik garanti edilmez.

## Local dialogue reference

Use `dialogue_voices` and `render_dialogue` in MCP. The CLI equivalents are `voices` and `dialogue path/to/manifest.json`. A local macOS `say` Turkish voice or `espeak-ng:tr` from an installed eSpeak NG on PATH must be selected explicitly for each synthesized line. An empty list still permits recorded speech through the CLI. No cloud fallback, auto-installation, voice cloning or speech recognition is performed. Chat providers may process text entered in their chat. Use the local CLI directly for sensitive scripts. Check rights for the selected voice and recordings before distribution.

| Field | Meaning |
| --- | --- |
| `id`, `actor` | Lowercase ASCII identifier starting with a letter, then letters, digits or hyphens. Up to 40 characters. Match the actor to the GLB part ID. |
| `fps`, `frames` | 24, 25, 30 or 60 fps. Up to 120 seconds. Match the entire film. |
| `startFrame`, `endFrame` | Zero-based inclusive start, exclusive end. At least two frames per line. Separate actors may overlap. Keep one synthesized voice per actor. |
| `text` | Turkish transcript up to 300 characters. Spell out numbers. Use ordinary punctuation. Up to 64 lines, 4,000 characters, 12 actors and 240 combined seconds of slots. |
| `voice` | Exact value from the local list. Supply either this or a CLI-only `wav` filename. |
| `emotion` | Optional guide presets `neutral`, `warm`, `calm`, `sad`, `urgent`, `angry`. They adjust pace and pitch only. |
| `wpm`, `pitch` | Optional overrides for synthesized voices. Integer speed from 100 to 230 words per minute, pitch from −3 to +3 semitones. |
| `gain`, `pan` | Per-line peak-normalized gain 0.01–1, default 1. Equal-power pan −1 to 1, default center. |
| `wav`, `room` | CLI only. Bare filenames of regular WAV files in the manifest folder. No directories, links or URLs. Up to 64 MiB each and 256 MiB combined. Dry takes fold down to mono. The room bed starts at sample zero, may be shorter than the film and does not loop. |
| `roomGain` | Optional room gain between 0 and 1. Defaults to 0.15. Keep the bed below the dialogue. |

Each successful run creates a new export folder. It contains `dialogue.wav` (48 kHz stereo 16-bit PCM), `cues.json` (per-actor moving mouth weights) and `report.json` (sample offsets, effective voice settings, mix peak and hashes). The report omits the transcript. Keep the manifest, authorized audio sources and dialogue export together with the project. The film resolves a local dialogue export by ID and verifies its hashes.

The cue track uses frame-level RMS from each dry line before mixing. Quiet intervals are closed. Weighted Turkish spelling approximates articulation on voiced frames, so serious timing errors can occur in noisy, accented or very fast recordings. Split difficult sentences into shorter timed lines. Use an exact transcript. The default GLB targets start with `viseme_` followed by `PP`, `FF`, `DD`, `kk`, `CH`, `SS`, `nn`, `RR`, `aa`, `E`, `I`, `O` or `U`. Map different names in `part.actor.rig.visemes`. Silence has zero weight. Review pronunciation, lip closures, pauses, motion, levels and sync in the complete preview. Technical checks cannot certify a performance.
