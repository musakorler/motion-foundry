# Cinematic documentary field guide

[Türkçe](cinema.tr.md) · [Handbook](handbook.md) · [Episodes and worlds](stories.md) · [16 practical cards](../examples/cinema.json)

**Reviewed 13 December 2026.** Use the creative suggestions as starting points. Confirm current delivery specifications with the recipient and follow the project’s editorial policy. This guide offers no broadcast certification.

## Choose a workflow

| What you have | Start here | Check first |
| --- | --- | --- |
| One authorized recording | Add the SDR video in Film. Set in and out points and make a natural-looking copy. | Original sound, context of speech, composition |
| A new episode with recurring characters | Duplicate the approved episode in [Stories](stories.md). | World identifier, face, costume, artwork and location |
| An idea | Write the question, the source of the imagery and the change the viewer should see. | Claims that require evidence, permissions and missing shots |

## Try a shot plan

**Example brief**

> How does morning light enter a greenhouse? Use only my footage. Make an 18-second landscape observational documentary with a calm pace. Establish the location, follow the vent as it opens and end with the light on a leaf. Keep the natural ambience. Leave out any unmeasured energy savings.

These timings are creative choices for this exercise. [The National Film Board’s camera glossary](https://blog.nfb.ca/blog/2010/02/10/demystifying-camera-terms-how-to-tell-a-master-from-a-long-shot/) covers shot sizes.

| Time | Picture | Sound and review |
| --- | --- | --- |
| 0–4 s | Hold a wide view of the glass roof and direction of the light. | Listen to the location recording. Verify the date and location. |
| 4–11 s | Use a medium shot to follow the vent from first motion to a stop. | Match the mechanical sound to movement. Disclose any time compression. |
| 11–15 s | Follow the edge of the light on the leaf in close-up. | Retain room tone. Avoid implying that a shot from another day continues this event. |
| 15–18 s | Let the action settle. Show a place and date if relevant. | Ensure the last word is complete. |

For one continuous clip, select the relevant section in Film. To layer different shots, give each clip its own in and out times in Stories. Source clips loop silently there. For synchronized location sound, multiple dialogue tracks or audio bridges, prepare a sound edit with the original recordings in a multitrack editor. [Adobe’s split-edit guide](https://helpx.adobe.com/premiere/desktop/edit-projects/trim-clips/perform-j-cuts-and-l-cuts.html) explains changing sound and picture at different times.

## Camera, lighting and interviews

- **Camera.** For 24 fps capture, try a 1/48 s shutter or the nearby 1/50 s setting. At 25 fps, try 1/50 s. Test LEDs and monitors on location. These choices apply at capture. [Sony’s recording guide](https://www.sony.com/electronics/support/a-mount-body-dslr-a800-series/articles/00268256) explains blur and flicker.
- **Mood.** Start with a locked camera and soft side light for a quiet observation. To suggest curiosity, reveal a detail from behind a foreground shape. Log shadow direction and white balance across setups. [The ARRI Lighting Handbook](https://www.arri.com/resource/blob/83996/409091c612f371b0c68b41d9dcb636db/arri-lighting-handbook-english-data.pdf#page=12) covers key and fill light.
- **Interview.** Find one memory in a preliminary conversation. Ask one question, such as “What did you first notice that morning?” Leave room for silence. Retain context and record room tone. See the [NFB interview guide](https://blog.nfb.ca/blog/2010/02/05/interview-tips-for-documentary-filmmaking/) for preparation.

## Keep identity across different prompts

1. Save the approved reference frame, episode revision and world identifier. Record clothes, distinguishing marks, face proportions, prop positions and time of day in the world notes.
2. Try “Keep Mira on the left. Piko approaches the observatory.” For the second take keep the same references and change one instruction, such as “Start with a closer view of Mira.” Save both versions.
3. Use **Episodes → Compare continuity** for the source inventory. Check movement direction, reflections, character visibility and props changing hands around each cut.
4. For an external generator record approved references, model version, seed when supported and actual results. Runway’s [reference guide](https://help.runwayml.com/hc/en-us/articles/40042718905875-Creating-with-Gen-4-Image-References) and [motion prompt guide](https://help.runwayml.com/hc/en-us/articles/39789879462419-Gen-4-Video-Prompting-Guide) offer iteration techniques. Fresh generations can differ. Reuse approved media when an exact visual match is essential. Keep private assets out of external services unless sharing is authorized.

## Delivery checks

| Check | Action |
| --- | --- |
| Colour | [ITU-R BT.709](https://www.itu.int/rec/R-REC-BT.709/en) defines HD parameters. Confirm the source profile for SDR delivery. Apply a managed conversion to log, HDR or wide-gamut material when needed. Changing a tag alone does not transform the pixels. Inspect luma and saturation with [video scopes](https://helpx.adobe.com/premiere/desktop/correct-color/color-mode-fundamentals/working-with-video-scopes.html). |
| Sound | If the recipient requests [EBU R 128 v5](https://tech.ebu.ch/docs/r/r128.pdf), verify −23 LUFS integrated across the programme and a −1 dBTP ceiling in linear production. Distribution may require a different ceiling. Average decibels and sample peaks cannot substitute for these readings. |
| Web copy | [YouTube’s SDR upload guidance](https://support.google.com/youtube/answer/1722171?hl=en) supports an MP4 workflow with H.264, 48 kHz AAC-LC and the original frame rate. For 24/25/30 fps, the recommended video bitrates are 8 Mbps at 1080p and 35–45 Mbps at 2160p. Check the actual file separately. |
| Accessibility | [WCAG 2.2, 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) gives a 4.5:1 contrast criterion for ordinary text. Use it as a design check over moving images. Follow the [caption guidance](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html) to include speaker identification and meaningful sounds. |

Keep a log of shot provenance, date, permissions, alterations and reviewer. Clearly identify reconstructions or synthetic imagery on first appearance if a viewer could mistake them for genuine records. The [Archival Producers Alliance initiative](https://www.archivalproducersalliance.com/apa-genai-initiative) covers synthetic media in documentary work.

## Test trends with your own audience

- [YouTube, 27 October 2026](https://blog.youtube/culture-and-trends/the-evolution-of-web-series-on-youtube-microdramas/). Show one choice and its consequence in a vertical episode. Screen it for someone new to the series.
- [TikTok, 14 January 2026](https://newsroom.tiktok.com/introducing-tiktok-next-2026-our-trend-forecast-for-marketers-for-the-year-ahead?lang=en). Try a process film inspired by the platform forecast. Ask the viewer to explain what was done and why.
- [YouTube, 4 September 2025](https://blog.youtube/culture-and-trends/next-gen-creativity/). Compare a simple cut with one that layers more visual information. Ask viewers to recall the main point.

These are dated platform observations. Results will vary. Change one variable per experiment and record the version, date, audience and result.

**Review schedule.** The cards are an offline reference snapshot. Review trends monthly, technical links quarterly and recipient specifications before each delivery. Update both languages, source URLs and review date together when a recommendation changes. Keep the previous snapshot in version history for reproducibility.
