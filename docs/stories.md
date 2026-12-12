# Keep a recurring cast and setting in Stories

[Türkçe](stories.tr.md) · [Setup](setup.md) · [Handbook](handbook.md) · [Data and privacy](legal/overview.md)

Choose **Stories ↗** in Studio. If the local server runs on its default port, [open the editor](http://127.0.0.1:4318/stories). In **Episodes**, play *İlk sinyal* and *Yakın temas*. Both use the Kepler observatory, Mira and Piko. Their framing, movement and timing differ.

![The Kepler sample in the Stories editor](stories.png)

## Make your first episode

1. Choose **+ New** to start a fresh timeline in an existing world or create a world. Name it. Record character details and setting rules in the notes for yourself and authorised assistants.
2. Add PNG, JPEG or WebP artwork you have permission to use. Assign each image a **Character**, **Setting** or **Object** role. Use one frame for a still image. For a walk cycle, arrange equal-width frames in a single horizontal strip. For example, a 2048 × 512 strip with four frames gives four 512 × 512 images. At 8 frames per second the cycle repeats every half second.
3. Use **Add asset** to place a setting and a character. Add text, rectangles or ellipses. Select layers in the timeline and use the arrows to change the stacking order. Settings fill their boxes and may crop at the edges.
4. At 0 seconds drag the character to the left. Move the playhead to 2 seconds and drag the character to the right. Press **Play** to see the movement. Under **Keyframes**, adjust scale, rotation and opacity. Choose **Smooth** for eased motion, **Linear** for constant speed or **Hold** for a sudden change.
5. For a cut, set the first setting's out time and the second setting's in time to the same second. Keep the character visible across both. Click the episode title to adjust dimensions, frame rate, audio and duration. Changing duration retimes the timeline proportionally.
6. Use **Save** to keep a revision and **MP4** to render. Watch the result. Check text, audio, cuts, character details and setting continuity before sharing. Export does not publish anything.

## Make the next episode

| Goal | Action |
| --- | --- |
| Keep the same cast | **Duplicate** creates a new episode ID pinned to the same world. |
| Revise an earlier cut | Open a saved revision in **Episodes**. Save the changes to keep both versions. |
| Add a new character | Click the locked world name in the second toolbar. Choose **+ New version** to extend the world and work in a separate episode. |
| Move to another computer | Use **Back up** for each revision you need. Use **Open** on the other installation to import the `.mfstory.json` file. Built-in drawings require matching artwork code. |

Save at least two revisions. Open **Episodes → Compare continuity**, choose a reference version and the next version. The report shows the shared asset IDs, removals and additions. It counts referenced sources, including layers that may be fully transparent, offscreen or hidden by another layer. Two different world hashes are flagged even if the character names match. Check each cut visually.

**Video layers.** Choose MP4 or WebM alongside the images. A clip starts at the layer's in point and loops without its source audio. Each world can hold up to three clips, up to 120 seconds, 12 MiB, 4,096 pixels per side and 8.3 megapixels per clip. The 16 MiB combined limit includes all images and clips. The browser and local Chrome must both support the codec. Full source clips with audio remain in world files and backups. The optional soundtrack is synthesized at export.

A SHA-256 digest binds source clips, images, names, notes, sprite settings and any built-in drawing code. Studio verifies the episode and world before rendering and again before delivery. If verification fails, restore matching files from a trusted backup. Keep the lock intact. This check preserves source identity. It cannot guarantee that new drawings look alike, that the plot is consistent or that different machines produce identical pixels.

**Keep backups private.** They include every world asset, even unused ones, and the notes. For video-only delivery, select the reviewed `movie.mp4` from `exports/`. Preserve `projects/worlds/` and `projects/stories/` together for a full local library backup.

## Limits and assistants

- Up to 24 assets per world. Each image is limited to 5 MiB, 16 megapixels and 8,192 pixels per side. Combined limits are 16 MiB and 48 megapixels. Horizontal strips support 1–32 frames at 1–30 fps.
- Each episode has 1–60 layers with 1–100 keyframes each. Choose 3–120 whole seconds at 24, 25, 30 or 60 fps. Each side is an even number from 320 to 3840, with a maximum of 8,294,400 pixels.
- This layered 2D editor animates artwork, text and shapes. It does not generate arbitrary footage from a prompt. The [daily queue](series.md) runs separately.
- A [local MCP client](assistants.md) can call `list_stories`, `read_world`, `read_story`, `save_story`, `compare_stories` and `render_story`. Reading a world omits image bytes and file paths. The assistant can see world notes, episode text and the local output path returned by a render.

Run these commands in the installation folder to save and render the first example and list revisions.

```sh
npm run mf -- story-demo 1
npm run mf -- stories
```

To render again, replace the placeholders in `npm run mf -- story-render ID REVISION` with the episode ID and full 64-character revision digest from the list.
