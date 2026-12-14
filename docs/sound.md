# Seslendirme ve erişilebilir altyazı

Studio’da **Ses kütüphanesi** sayfasını açın. Dört [örnek sesi](ready-voices.md) dinleyin, metninizi yazın ve **Seslendirmeyi hazırla** seçeneğine basın. Araçları ve metni kontrol edip onaylayın. WAV dosyasını dinleyip indirin. Seslendirmeyi videoya eklemek için önce Studio’da bir MP4 oluşturun. Kayıtlı çıktıyı seçin, başlangıç saniyesini girip yeni MP4’ü onaylayın. Metni değiştirirseniz sesi yeniden üretin.

Önceki ses seviyesi 0,18 katsayısıyla azaltılır. Anlatım videoya sığmıyorsa başlangıcı değiştirin veya cümleyi kısaltın. Kaynak film ve WAV korunur. Telaffuzu, ses dengesini ve görüntüyle zamanlamayı ayrıca inceleyin.

## Chat and CLI reference

Use a verified local MP4 export of up to 121 seconds and 512 MiB with zero or one audio track. Each write first returns a tool review. After the user confirms, repeat that operation with its fresh `approvedReview` or append `--approve-tools REVIEW_ID` to the CLI command. Keep inputs in a private folder. IDs in the examples are placeholders.

| MCP | CLI after `node src/cli.js` | Result |
| --- | --- | --- |
| `list_ready_voices` | `ready-voices` | Inspect the four synthetic presets |
| `render_ready_voice` | `ready-voice line.json` | New mono WAV and voice export ID |
| `mix_narration` | `mix-narration mix.json` | A new MP4 with the original picture stream and 48 kHz stereo AAC |
| `measure_loudness` | `loudness VIDEO_ID` | Integrated LUFS, true peak in dBTP and loudness range in LU from the first audio stream |
| `export_captions` | `captions text.json` | UTF-8 SRT and WebVTT sidecars for supplied, reviewed cues |

### line.json

```json
{"voice":"en-female","text":"Light reaches the water."}
```

### mix.json

Use the video ID and the ID of the rendered voice export. Choose `bedGain` from 0 to 1 to control original audio. The default is 0.18. The mix limits peaks before encoding. Listen and check the final metering. The measurements do not certify delivery compliance.

```json
{"id":"VIDEO_ID","voiceId":"VOICE_EXPORT_ID","startMs":250,"bedGain":0.18}
```

### text.json

Caption the final cut. Check cue timings by ear and include meaningful non-speech sounds. Intervals must be ordered, within the film and free of overlap. Use one plain text line per cue. No automatic transcription or translation is performed.

```json
{"id":"FINAL_VIDEO_ID","cues":[{"startMs":250,"endMs":2700,"text":"Light reaches the water."},{"startMs":2800,"endMs":4800,"text":"[Soft music]"}]}
```

See the [FFmpeg audio filters](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) and [W3C caption guidance](https://www.w3.org/WAI/media/av/captions/).
