# Your first Motion Foundry video

[Türkçe](first.tr.md) · [Download one file](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/Motion-Foundry.html) · [Download Studio ZIP](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/Motion-Foundry-v1.6.2.zip)

## In Codex or Claude Code

Use the [one-command setup](assistants.md) in a local coding session, then ask “Use Motion Foundry to create a six-second landscape Pavilion scene with moving shadows. Show me the MP4.” No browser panel is needed for this workflow.

## Try it without installing Studio

Send a friend the **[Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/Motion-Foundry.html)** link. No account, terminal or extra software is required.

1. Open the downloaded file in a current desktop Chrome or Safari browser. If you extracted the ZIP, open the same editor in `START.html`.
2. Try Light and Form, select another scene or use a PNG, JPEG or WebP image you have permission to use. Change the title and motion. Pick a frame shape and a duration from 3 to 15 seconds, then play the preview.
3. Select **Create video**. Leave the tab in front until recording finishes. Select **Download video** to save an MP4 or WebM depending on browser support.
4. Before closing the tab, select **Save project** to keep an editable copy. The file includes your image. After installing Studio, choose **Stories → Open** to import it.

Browser capture runs in real time and may drop frames under load. If Start detects a missing MP4 audio track when you requested music, it asks you to retry. Use Studio for exact frame counts. Play back the downloaded file to check sound and picture.

If recording is unavailable, try another current desktop browser or open your saved project in Studio. Follow the steps below for editing your own footage, directing a series, CAD or HyperFrames.

## 1. Run Studio locally

[Download Studio](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/Motion-Foundry-v1.6.2.zip) and extract the entire ZIP into a writable local folder outside cloud sync. Open `SETUP.html` for the offline instructions. Initial setup requires internet access. Install [Node.js 24 LTS](https://nodejs.org/en/download) with npm.

| System | Open a terminal in the folder containing `SETUP.html` |
| --- | --- |
| Mac | Open Terminal. Type `cd` followed by a space. Drag the folder from Finder into the terminal and press Return. |
| Windows | Open the folder in File Explorer. Type `cmd` in its address bar and press Enter. |
| Linux | Right-click inside the folder and choose the option to open a terminal. |

Run the same command for first setup and future launches.

```sh
node scripts/launch.mjs
```

The first run downloads dependencies and runs tests. Keep the terminal open. If your browser does not open, copy the exact address printed in the terminal. The port can differ from 4318. Click **EN** if shown. Use the arrows to choose Kepler or Yellowstone, then click the sample image.

**If you saw a macOS security warning**, dismiss it. This preview is distributed as source code without a signed Mac app. Opening `.command` files is unnecessary. Keep system protections enabled and run only trusted code. [Installation and recovery](setup.md)

## 2. Try two prompts with the same cast

On the home screen, select **Direct a scene → World or episode → Kepler**. Type the following into **Write or dictate your idea**. **Dictate** needs microphone permission. Your browser may process audio online. Check the transcript and quotation marks.

> Move Mira slowly to the right. 8 seconds, landscape with music. Title “Another signal”.

Choose **Preview plan → Open scene**. Play the timeline, then **Save**. Click the Motion Foundry logo to return home. Under **World or episode**, choose the saved **↳ Another signal** entry.

> Piko should rise. 6 seconds, landscape. Title “Skyward”.

Preview the plan again, open the scene and save. In **Episodes → Compare continuity**, compare the two entries. Look for **Same world verified** and the shared Kepler, Mira and Piko sources. Check the episode number, framing and visibility by eye.

Local directions move existing artwork. The editor cannot draw new subjects. Use **Create my world** to add your own cast. [Stories guide](stories.md)

## 3. Cut a shot and get your video

On the lower part of the home screen choose **Edit footage → Choose video** and open `examples/winter/plain.mp4`. Set In to 1 and Out to 5. Choose 1×, the **Doc** look, 16:9, 720 and MP4. Use **Export → Watch export** to check the four-second silent clip. [Editing your own footage](film.md)

For animation, choose a format in **Stories** and click **Export**. Try MP4 for viewing, WebM for the web or MOV ProRes for editing. Download from **Exports**. Files remain in the `exports/` folder. Once rendering finishes, save your work and press **Ctrl+C** in the terminal to stop.

## 4. Plan a film

Choose **Generate with AI** in Studio, enter this example and select **Preview plan**. Planning runs locally. The single-file Start editor also supports planning.

> 30-second film, 16:9, 4K, 24 FPS. 0–5s approach the observatory. 5–10s a blue light appears. 10–15s Mira hears a signal. 15–20s she runs to the telescope. 20–25s the dome opens. 25–30s the camera orbits 120°.

Review six shot timings, camera movements, effects and the text for each shot. These are production directions. Watch the finished footage to check the result.

In Start, choose **Plan a multi-shot film**. Use **Save plan** to download the script and edited prompts. In Studio, select **Generate with AI**, choose your world if needed, then **Open saved plan**. Read imported prompts and select the MP4 clips you want to reuse. The JSON contains the text of your project. It carries no credentials, images, billing approval or video files.

### Optional paid generation

1. In installed Studio, choose **Gemini Omni** or **Wan 2.6**. [Compare provider requirements, limits and pricing](providers.md). Google accepts selected reference frames. This Wan integration uses text only. Both models default to a 720p source. Wan also offers a 1080p source, which may cost more.
2. Enter the selected provider’s API key in the session key field. Keep it out of prompts, chats and project files. **Test access** requests model metadata without generating video. It cannot verify billing or quota.
3. Check permission to send the content, each shot’s text, any images and the number of paid requests. Generating all six shots in this example can incur six separate charges. Approve only if you want to start generation. After an error, check provider activity before resubmitting.
4. Assemble verified clips locally. Check the output report for duration, frame count and resolution. A 30-second edit at 24 FPS should contain 720 frames. Studio upscales 720p or 1080p cloud clips locally for 4K delivery. Review character and setting continuity and factual accuracy.


[Cinematography](cinema.md) · [Handbook](handbook.md) · [Privacy and terms](legal/overview.md)
