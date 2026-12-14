# Hazır sesler · Offline voices

Türkçe veya İngilizce bir cümleyi dört sentetik sesten biriyle dinleyebilirsiniz. Örnek WAV dosyaları repoda yer alır. Kendi metninizi okumak için standart kurulumu bir kez tamamlayın. Sonrasında ses üretimi bilgisayarda çalışır. API anahtarı, mikrofon veya ek ses modeli gerekmez.

| Dil · Language | Ses · Preset | Örnek · Sample | Duyacağınız metin · Transcript |
| --- | --- | --- | --- |
| Türkçe | `tr-female` | [Kadın sesi · WAV](../examples/voices/tr-female.wav) | Sabah oldu. Perdeler açılıyor. |
| Türkçe | `tr-male` | [Erkek sesi · WAV](../examples/voices/tr-male.wav) | Sabah oldu. Perdeler açılıyor. |
| English (US) | `en-female` | [Female voice · WAV](../examples/voices/en-female.wav) | It’s morning. The curtains open. |
| English (US) | `en-male` | [Male voice · WAV](../examples/voices/en-male.wav) | It’s morning. The curtains open. |

Bu seslerin belirgin bir sentetik tınısı vardır. Kurgu, zamanlama ve animasyon denemelerinde kullanabilirsiniz. Gerçek oyuncu performansı gereken sahnelerde izinli stüdyo kaydı kullanın. Yayından önce özel adları, sayıları, vurguları ve müzikle dengeyi dinleyin.

## Sohbette kullanın

> “Gün ağarırken vapurlar yola çıktı.” cümlesini Türkçe kadın sesiyle oku. Yalnızca yerel araçlarla çalış. Önce ses örneğini göster.

- Studio’da üst menüden ses sayfasını açarak örnekleri karşılaştırın. Sonraki bölümlerde aynı sesi kullanmak için ses kodunu saklayın.
- Sohbette `list_ready_voices` örneklerin yollarını ve metinlerini listeler. İstediğiniz ses ve metni onayladığınızda `render_ready_voice` yeni bir WAV oluşturur. Telaffuzu kontrol edin. Bir filmle birleştirmek için [ses ve altyazı kılavuzuna](sound.md) bakın.
- Bir defada en fazla 500 karakter düz metin kullanın. Uzun metinleri cümle sonunda bölün. Bu adımın süresi 120 saniyeyle sınırlı. Metindeki çevresel ve sayısal iddialar üretimden önce taranır. İşaretlenen metinleri gözden geçirin.

## Use your own words

Compare the samples from the Studio voice page or ask your assistant for a local English or Turkish narration. Each preset uses a synthetic timbre for guide tracks. Use the same ID across episodes. These voices do not clone performers, translate scripts or create lip sync.

In a checkout with dependencies installed, save the following as `line.json` in a private working directory. Use one line of plain text up to 500 characters. Spell out numbers and initials if the pronunciation matters.

```json
{"voice":"en-male","text":"Across the water, the ferry lights flicker."}
```

Run these commands from the repository and adapt the file path to your own working directory.

```sh
node src/cli.js ready-voices
node src/cli.js ready-voice /path/to/line.json
```

Check the review and approve the exact voice and script before running the next command. Replace `REVIEW_ID` with the returned ID.

```sh
node src/cli.js ready-voice /path/to/line.json --approve-tools REVIEW_ID
```

Listen to the new `exports/voice-…/voice.wav` before mixing it. Output is mono PCM, 16 bit, 22,050 Hz. A report records the preset, duration and SHA-256 of the audio. The voice renderer does not store a copy of the script in that report. The audio itself contains the words. Keep private inputs and exports out of Git and check your chat client's own data policy before sharing scripts.

## Implementation and licenses

The four examples use the original sentences in the table above. The local renderer supplies text over standard input to a separate [command-line program](../scripts/espeak-voice.mjs) and receives WAV data on standard output. The program is available under [GPL-3.0-or-later](../scripts/espeak-COPYING). Its source includes the language variants, pace, pitch and volume. The deterministic mode makes it possible to regenerate the samples in [the voice test](../tests/ready-voices.test.js).

During installation npm fetches [Ian Armour’s eSpeak NG WebAssembly package, version 1.0.2](https://www.npmjs.com/package/espeak-ng/v/1.0.2) under GPL-3.0-or-later. See the [pinned distribution source and build notes](https://github.com/ianmarmour/espeak-ng.js/tree/eec88dbcc1482b1a03a76cf9d2025a0acde8982e), [upstream synthesizer](https://github.com/espeak-ng/espeak-ng), [voice definitions](https://github.com/espeak-ng/espeak-ng/blob/master/docs/voices.md) and [npm integrity record](../package-lock.json). This repository does not bundle the compiled engine. The renderer checks the installed JavaScript and WebAssembly file hashes and stops if either is missing or changed.

The example audio contains synthetic speech, with no third-party recording or cloned speaker. Review the rights to the script, recordings and final media separately. See [component notices](notices.md) and [section 2 of the GPL](https://github.com/espeak-ng/espeak-ng/blob/master/COPYING).
