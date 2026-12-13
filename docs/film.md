# Edit and deliver a single video

[Türkçe](film.tr.md) · [Setup](setup.md) · [Documentary field guide](cinema.md) · [Stories](stories.md)

Start Studio, then open [Edit film](http://127.0.0.1:4318/film). For a custom port, append `/film` to your Studio address. If the language button reads **EN**, click it for English.

## Make your first cut

1. **Choose video** or drop a file you have permission to edit. For practice, open [the silent Yellowstone excerpt](../examples/winter/plain.mp4) from the installation folder. See [credits and usage](../examples/winter/README.md).
2. Drag the white playhead and press **I** to set the start and **O** to set the end. You can enter seconds directly under **In** and **Out**. Try 1 to 5 seconds, leave **Speed** at 1×, then **Play cut**. **Reset** restores the cut range only.
3. Choose **Aspect ratio → 16:9** and **Framing → Fit**. Try **Doc**. Enter “Yellowstone · Winter” as the opening title. Use **Show source** to compare framing, speed and colour. This comparison keeps your edit settings.
4. In **Delivery**, choose **MP4 · H.264** and **Size → 720**. The example should show about four seconds at 1280 × 720. Select **Export ↗** and keep the window open until verification finishes.
5. Review the encoded file with **Watch export ↗**. **Download file ↓** creates a browser copy. Recent deliveries are also listed in **Exports** on the [start page](http://127.0.0.1:4318/). Review MOV files in a compatible editing application.

## Editing decisions

| Control | Result |
| --- | --- |
| Input | One MP4, WebM or MOV at a time, up to 512 MiB. Both the browser and local FFmpeg must decode the source. The [filename extension](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Containers) alone cannot establish compatibility. |
| Cut and speed | Choose 0.25–600 seconds of source. 0.5× doubles the duration. 1× keeps real time. 1.5× and 2× shorten the cut. Timing rounds to whole frames. Slow motion may repeat frames. |
| Framing | Source, 16:9, 9:16, 1:1, 4:5 or 2.39:1. **Fit** keeps all content and adds black bars if necessary. **Fill and crop** centres the crop. Use **Fit** if faces, wildlife or embedded captions are near an edge. |
| Size | **Source** uses the displayed short edge. 720, 1080 and 2160 are short-edge targets. For example, 9:16 at 1080 gives 1080 × 1920. Dimensions are rounded to even numbers and capped at 3840 on the long edge and 2160 on the short edge. Upscaling does not recover detail. |
| Colour | **Natural** skips the creative grade. **Doc** gently increases contrast and reduces saturation. **Warm** and **Cool** shift colour balance. **Mono** increases contrast in black and white. Browser appearance is approximate. |
| Title and fades | The opening title takes up to 80 characters, in the lower left for up to four output seconds. Optional in and out fades affect both picture and existing sound for up to 0.4 s each. |
| Audio | The first audio stream is mixed to stereo at 48 kHz. **Mute** or 0% removes it. 100% applies unity gain. 200% doubles the amplitude and may clip. A silent source remains silent. |

For multiple visual layers, use [Stories](stories.md). Its short clips loop silently. Use Edit film when a single cut must retain speech or original location sound.

## Choose a delivery

| Format | Picture and optional sound | Typical use |
| --- | --- | --- |
| MP4 | H.264 · AAC stereo | Review and web delivery. Check the [YouTube upload guidance](https://support.google.com/youtube/answer/1722171?hl=en) before publishing. |
| WebM | VP9 · Opus stereo | Compatible web players |
| MOV | ProRes 422 · 10-bit 4:2:2 · 24-bit PCM stereo | [Editing handoff](https://ffmpeg.org/ffmpeg-codecs.html#ProRes). Allow more storage. Transcoding an eight-bit original cannot add missing colour information. |

### Professional review

- **Picture.** Use SDR footage. Convert flagged HDR or wide-gamut footage to an approved SDR version in a colour-managed workflow first. Inputs are limited to 8192 pixels per side and 36 megapixels total. Output uses a constant rate based on the source average, bounded to 1–60 fps. Inspect motion and lip sync with variable-rate material.
- **Sound.** When enabled, [FFmpeg loudnorm](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) targets −16 LUFS and −2 dBTP before final gain and fades. Finite measurements allow two passes. Check the measured integrated loudness and true peak of the actual output. Very short or silent clips may lack a measurement. [EBU R 128](https://tech.ebu.ch/publications/r128) recommends −23 LUFS average programme loudness. Follow the recipient's current delivery specification for final mixing and checks.
- **Editorial.** Watch the whole encoded file. Review factual accuracy, spoken context, opening and closing words, colour and permissions. Disclose speed changes in documentary work. Technical checks cannot establish editorial approval.

**Storage and privacy.** Preview runs in the browser. Export copies the selected file to the local Studio server. Normal completion removes that temporary copy and preserves your original. Each delivery has its own `exports/<id>/` folder. The file `movie.mp4`, `movie.webm` or `movie.mov` sits beside `report.json`, which contains the title, settings and technical measurements. Share just the reviewed delivery file. [Data handling](legal/overview.md)
