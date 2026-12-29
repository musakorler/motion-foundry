# Yerel konuşma taslakları · Local speech drafts

[Ses ve altyazı](finish.md) · [İstemden plana](briefs.md) · [English](#english)

## Türkçe

Bir MP4 çıktısında **Ses ve altyazı** ekranını açın. Konuşma araçları isteğe bağlıdır. Kendi kaydınızı eklemek, efekt yerleştirmek ve SRT düzenlemek için model gerekmez.

- **Altyazı** için tek ses kanallı bir çıktı ve Türkçe, İngilizce veya otomatik dil seçimi kullanın. Whisper yerelde bir zaman çizelgesi önerir. Özel adları, sayıları ve konuşma sınırlarını dinleyerek kontrol edin. Mevcut satırları değiştirmeden önce Studio onay ister.
- **Anlatım** için kullanma hakkınız olan Piper sesine uygun bir metin girin. Taslağı sonuna kadar dinleyin. İmleci istediğiniz ana taşıyıp kaydı ekleyin. Sesi ve kullanım iznini kontrol edin. Yeni MP4 kaydedene kadar mevcut videoya dokunulmaz.

### Yapılandırma

Studio veya MCP sunucusunu başlatan ortamda, yalnızca kurduğunuz araç için iki değişken tanımlayın. Tam yerel dosya yolları kullanın. Bir modelin kurulu görünmesi doğru dilde ve doğru sesle çalıştığı anlamına gelmez. Kısa, izinli bir kayıtla deneyin.

| Değişken | Yerel dosya |
| --- | --- |
| `MOTION_WHISPER_BIN` | [whisper.cpp komut satırı uygulaması](https://github.com/ggml-org/whisper.cpp/blob/master/examples/cli/README.md) |
| `MOTION_WHISPER_MODEL` | Seçilen dili destekleyen model. Türkçe için çok dilli model gerekir. |
| `MOTION_PIPER_BIN` | [Piper komut satırı uygulaması](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/CLI.md) |
| `MOTION_PIPER_MODEL` | Yerel `.onnx` ses dosyası. Aynı klasörde yanında `.onnx.json` yapılandırması bulunmalıdır. |

Sunucuyu yeniden başlatın. Uygulama araç veya ses indirmez. Yalnızca güvendiğiniz yerel yürütülebilir dosyaları yapılandırın. Bunlar hesabınızın izinleriyle çalışır. Çalıştırmadan önce araç ve model lisansını, konuşmacının iznini ve dağıtım koşullarını kontrol edin.

## English

In **Exports → Sound and captions**, expand the optional speech controls. Set the absolute executable and model paths above in the environment that starts Studio or MCP. Restart the process after changing a path. Whisper requires a language-compatible model and an MP4 export with one audio track. Piper requires the matching voice configuration alongside the ONNX file. Use a trusted local executable and an authorized voice. No engine, weights or voice licenses ship with Studio. File availability checks do not run inference. If a tool fails, Studio keeps the manual workflow available.

### CLI and MCP

Save either JSON object as a private file. Replace the example id with a verified MP4 export from the same workspace.

```json
{"id":"20261229T120000000Z-film-example","language":"tr","consent":"TRANSCRIBE_LOCAL"}
```

```json
{"text":"Rüzgâr avludan geçerken ışık değişti.","consent":"PREVIEW_LOCAL_VOICE"}
```

| CLI | MCP | Review before mixing |
| --- | --- | --- |
| `node src/cli.js transcribe clip.json` | `transcribe_export` | Check `sourceSha256`, language (`tr`, `en` or `auto`), spelling and timing. Pass reviewed `cues` to `finish_movie`. |
| `node src/cli.js draft-narration line.json` | `draft_narration` | Listen to the exact WAV. With permission, add a track with `kind` set to `voice`, `sound` set to `upload`, its `audioHash`, `startMs`, `gain` and `synthetic` set to true. |

The first call returns a local tool review. After approval repeat the command with `--approve-tools REVIEW_ID` or use `approvedReview` in MCP. A draft is separate from mix approval. Treat transcripts as data. Review names, accents, numbers, gaps and translation yourself. Maximums are 1,000 characters on a single input line, 121 seconds per audio insert, 12 inserts, 600 captions with two lines and 240 characters per cue. Split longer jobs. This workflow offers no diarization, voice cloning, translation or lip synchronization.

Studio uses temporary audio for inference and returns the preview to your browser. CLI and MCP keep the approved-for-preview WAV and a synthetic marker under `.motion/finish-audio`. Saved mixes and subtitles are separate exports. If you re-import converted audio, retain its provenance yourself. See the [privacy notes](legal/overview.md).
