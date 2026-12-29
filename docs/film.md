# Cut one video and deliver multiple aspect ratios

[Add sound and captions](finish.md) · [Create a clip with a GPU notebook](cloud.md)

[Türkçe](film.tr.md) · [Setup](setup.md) · [Documentary field guide](cinema.md) · [Stories](stories.md)

Start Studio, then open [Edit film](http://127.0.0.1:4318/film). For a custom port, append `/film` to your Studio address. If the language button reads **EN**, click it for English.

## Make your first cut

1. **Choose video** or drop a file you have permission to edit. For practice, open [the silent Yellowstone excerpt](../examples/winter/plain.mp4) from the installation folder. See [credits and usage](../examples/winter/README.md).
2. Drag the white playhead and press **I** to set the start and **O** to set the end. You can enter seconds directly under **In** and **Out**. Try 1 to 5 seconds, leave **Speed** at 1×, then **Play cut**. **Reset** restores the cut range only.
3. Choose **Aspect ratio → 16:9** and **Framing → Fit**. Try **Doc**. Enter “Yellowstone · Winter” as the opening title. Use **Show source** to compare framing, speed and colour. This comparison keeps your edit settings.
4. In **Delivery**, choose **MP4 · H.264** and **Size → 720**. The example should show about four seconds at 1280 × 720. Select **Export ↗** and keep the window open until verification finishes.
5. Review the encoded file with **Watch export ↗**. **Download file ↓** creates a browser copy. Recent deliveries are also listed in **Exports** on the [start page](http://127.0.0.1:4318/). Review MOV files in a compatible editing application.

## Assemble excerpts from one recording

**Edit list** and **Output ratios** stay folded for a single cut and one file. A plan containing multiple cuts or ratios opens the corresponding section automatically.

1. In the example clip, set **In** to 1 and **Out** to 2. Open **Edit list** and click **+ Add cut**. Repeat for 3–5 seconds.
2. Use ↑ and ↓ in the **Edit list** to change the order. **Play sequence** previews both cuts in list order. The total at 1× is three seconds. Browser seeking may cause a brief pause between cuts.
3. **Play cut** previews the current in and out points. When the list contains cuts, only the listed cuts export. Click a time range to copy it to the selection. To change it, add the revised selection, remove the old row with × and move the new row into place. Emptying the list restores single-selection export.

Use up to 12 cuts from one file, at least 0.25 seconds each and at most 600 source seconds in total. Original sound follows each cut when available. Speed applies to the full sequence. The title appears once and fades affect only the start and end of the sequence. If the planned cuts do not fit, choose the correct source or **Discard planned cuts** to start over.

**Open cut timings in Video tools ↗** (`#handoff`) opens the local `/video-tools` page in a new tab. Only numerical source in/out times and the selected primary ratio enter that tab’s `sessionStorage`. **Source** leaves out the ratio. Media, filenames, titles, speed, focus and extra ratios stay in the editor. Check the timings and ratio in the destination tool.

## Export landscape, portrait and square versions

Set **Aspect ratio** to 16:9. Open **Output ratios** and select 9:16 and 1:1. With **Size → 1080**, the three files measure 1920 × 1080, 1080 × 1920 and 1080 × 1080. The preview ratio stays selected. Choose another checked ratio from **Aspect ratio** to review its framing. Folding the section preserves all selections.

**Fill and crop** reveals **Horizontal focus** and **Vertical focus**. A value of 0% keeps the left or top edge, while 100% keeps the right or bottom edge. **Center** returns both values to 50%. Only the cropped axis changes. All outputs share the same focus and format. Export separately if a ratio needs a different focus. When processing finishes, download each file from its own link.

## Editing decisions

| Control | Result |
| --- | --- |
| Input | One MP4, WebM or MOV at a time, up to 512 MiB. Both the browser and local FFmpeg must decode the source. The [filename extension](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Containers) alone cannot establish compatibility. |
| Cut and speed | Choose 0.25–600 seconds of source. 0.5× doubles the duration. 1× keeps real time. 1.5× and 2× shorten the cut. Timing rounds to whole frames. Slow motion may repeat frames. |
| Framing | Source, 16:9, 9:16, 1:1, 4:5 or 2.39:1. **Fit** keeps all content and adds black bars if necessary. **Fill and crop** uses the selected focus. Use **Fit** if faces, wildlife or embedded captions are near an edge. |
| Size | **Source** uses the displayed short edge. 720, 1080 and 2160 are short-edge targets. For example, 9:16 at 1080 gives 1080 × 1920. Dimensions are rounded to even numbers and capped at 3840 on the long edge and 2160 on the short edge. Upscaling does not recover detail. |
| Frame rate | **Source** follows the input average within 1–60 fps. Choose a specific delivery rate when required. Resampling can repeat or drop frames. Choose long enough cuts to include a frame at both source and delivery rates. |
| Subtitles | The first plain mov_text, WebVTT or SubRip stream follows the cut order and speed. Film checks the embedded output against the retimed text and saves SRT and WebVTT copies. Check warnings for omitted tracks, unsupported formatting or timing. |
| Colour | **Natural** skips the creative grade. **Doc** gently increases contrast and reduces saturation. **Warm** and **Cool** shift colour balance. **Mono** increases contrast in black and white. Browser appearance is approximate. |
| Title and fades | The opening title takes up to 80 characters, in the lower left for up to four output seconds. Optional in and out fades affect both picture and existing sound for up to 0.4 s each. |
| Audio | The first audio stream is mixed to stereo at 48 kHz. **Mute** or 0% removes it. 100% applies unity gain. 200% doubles the amplitude and may clip. A silent source remains silent. |

For multiple visual layers, use [Stories](stories.md). Its short clips loop silently. Use **Edit film** to retain speech and original location sound.

## Choose a delivery

| Format | Picture and optional sound | Typical use |
| --- | --- | --- |
| MP4 | H.264 · AAC stereo | Review and web delivery. Check the [YouTube upload guidance](https://support.google.com/youtube/answer/1722171?hl=en) before publishing. |
| WebM | VP9 · Opus stereo | Compatible web players |
| MOV | ProRes 422 · 10-bit 4:2:2 · 24-bit PCM stereo | [Editing handoff](https://ffmpeg.org/ffmpeg-codecs.html#ProRes). Allow more storage. Transcoding an eight-bit original cannot add missing colour information. |

### Check the result

For a 1280 × 720 recording, **9:16 → Fill and crop** keeps roughly 404 × 720 source pixels before enlargement to 720 × 1280. Check the retained area and upscaling warning in the result. Requesting 4K at 60 fps in 16:9 produces 3840 × 2160 at 60 fps. Detail and motion are still limited by the original capture.

Plain subtitles can have up to 600 cues with two lines and 240 characters per cue, within 20 minutes. Each caption must fit a non-overlapping time interval. Check the sidecar files in the export folder and open the encoded movie with subtitle playback enabled.

The report records input and output hashes, measured frame rate, retained picture area and warnings. For an uploaded file, the synthetic origin is unknown (`synthetic: null`). Use the verified export ID for subsequent edits to preserve existing provenance.

### Professional review

- **Picture.** Use SDR footage. Convert flagged HDR or wide-gamut footage to an approved SDR version in a colour-managed workflow first. Inputs are limited to 8192 pixels per side and 36 megapixels total. By default, output uses a constant rate based on the source average, bounded to 1–60 fps. Inspect motion and lip sync with variable-rate material.
- **Sound.** When enabled, [FFmpeg loudnorm](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) targets −16 LUFS and −2 dBTP before final gain and fades. Finite measurements allow two passes. Check the measured integrated loudness and true peak of the actual output. Very short or silent clips may lack a measurement. [EBU R 128](https://tech.ebu.ch/publications/r128) recommends −23 LUFS average programme loudness. Follow the recipient's current delivery specification for final mixing and checks.
- **Editorial.** Watch the whole encoded file. Review factual accuracy, spoken context, opening and closing words, colour and permissions. Disclose speed changes in documentary work. Technical checks cannot establish editorial approval.

**Storage and privacy.** Preview runs in the browser. Export copies the selected file to the local Studio server. Normal completion removes that temporary copy and preserves your original. Each delivery has its own `exports/<id>/` folder. The file `movie.mp4`, `movie.webm` or `movie.mov` sits beside `report.json`, which contains the title, settings and technical measurements. Share just the reviewed delivery file. [Data handling](legal/overview.md)

## Re-edit a verified export

Choose an existing verified SDR MP4 ID from `recent_exports`. The source limit is 1200 seconds (20 minutes) and 512 MiB. For a longer original use **Edit film** in Studio. Replace the placeholder below with the real ID and save the JSON in a private folder. Call `edit_export` or `node src/cli.js edit-export edit.json`. Review the tools and use the returned review ID for that exact edit. See [tool review](tool-review.md).

```json
{
  "id": "REPLACE_WITH_VERIFIED_EXPORT_ID",
  "settings": {
    "cuts": [{"start": 5, "end": 7}, {"start": 0, "end": 1}],
    "aspect": "9:16", "aspects": ["9:16", "1:1"], "fit": "cover",
    "focusX": 0.4, "focusY": 0.5, "speed": 1, "size": "720", "fps": 30,
    "title": "", "look": "natural", "format": "mp4",
    "volume": 1, "fade": false, "normalize": false, "adaptive": true
  }
}
```

Replace `cuts` with top-level `start` and `end` inside settings for a single interval. Omit `aspects` for one file. Otherwise its first element must match `aspect`, with no duplicates. Omit `fps` to follow the source or set a number from 1 to 60. Omit `adaptive` to use the original encoding profile. Try the [optional CPU benchmark](benchmark.md) before changing the profile. [Device and cloud](production-options.md) explains the adaptive option.
