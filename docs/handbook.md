# Motion Foundry user handbook

[Türkçe](handbook.tr.md) · [GitHub](https://github.com/musakorler/motion-foundry) · [Installation details](setup.md) · [ZWCAD and building models](cad.md)

Public preview. In this walkthrough you will animate a stack of layers, check a six-second vertical MP4 and use the same design for a daily series. You can make your first film without an AI account.

For your own characters, footage and locations, see the [Stories guide](stories.md). Stories has a separate timeline and locked worlds. The walkthrough below covers the profile editor.

## 1. Open Studio

1. On [GitHub](https://github.com/musakorler/motion-foundry), choose **Code → Download ZIP**. Extract the archive to a writable local folder outside cloud sync. Installation needs internet access. Allow about 4 GB of temporary space for the full toolkit plus room for your videos.
2. Follow the row for your system below. The base setup is enough for this exercise. Full setup adds Blender, Remotion, the Video Shotcraft reference library and local assistant configuration. Review the [Remotion terms](https://www.remotion.dev/license) and [component notices](notices.md) first.
3. Keep the terminal window open. If the browser does not open, copy the address printed in that window. The default is `http://127.0.0.1:4318/`. Avoid opening `index.html` directly. Select **EN** at the top if Studio opens in Turkish.
4. To quit, wait for any export to finish, save and press **Ctrl+C** in the terminal.

| System | First launch | Open again |
| --- | --- | --- |
| macOS | Open `Install.command`. Type `n` at the full toolkit prompt to choose the base setup. | `Studio.command` |
| Windows | Open `Install.cmd` for the full toolkit. For base setup run `Install.cmd -Base` in Command Prompt. | `Studio.cmd` |
| Linux | Run `sh Install.command --base` or `sh Install.command --full` in a terminal. | `sh Studio.command` |

**Using Terminal on a Mac.** Type `cd` followed by a space. Drag the extracted folder from Finder into Terminal, press Return, then run `sh Install.command --base`. If the system flags the download, check the source and your local policy. Keep system protections enabled.

## 2. Make your first animation

On the new [home screen](first.md), choose **Motion graphics** for the following exercise. For footage, see [Edit a video](film.md).

[View the Studio interface](studio.png). A profile stores the settings for a film. You can produce multiple takes from the same profile.

1. Choose `stack` from the top menu and press **+** to duplicate it. Set **Profile → Profile ID** to `atelier-01`. A new ID keeps the previous design available.
2. Choose **Design → Scene → Stack**. Under **Text**, enter “Atelier” for the brand, “Layers of a building” for the headline, “From floor to roof, one step at a time.” for the description and “Atelier · 01” for the closing line.
3. Set **Palette** to `#eee9de` for Canvas, `#222625` for Ink and `#007a65` for Accent. Under **Motion**, choose **Isometric**, **Smooth**, **45%** intensity and a seed of **74**.
4. In **Output**, set width to **720**, height to **1280**, length to **6** seconds, frame rate to **30** and engine to **Three.js**. Enable **Include soundtrack**. The preview is silent. Studio generates the music locally at export.
5. Play the **Preview**. With focus outside buttons and form fields, press Space to pause. Drag the timeline or use the arrow buttons to step through frames. Check the headline, the widest movement and the last frame.
6. Select **Save** to keep the settings. Use **⌘ + S** on Mac or **Ctrl + S** elsewhere. Then choose **Export MP4**. The export uses the current draft. Save separately to update the stored profile.
7. Open the completed take in **Exports**. Select **Download MP4** for a copy. Expect a 180-frame portrait video. The original stays in `exports/<export-id>/movie.mp4` inside the installation folder.

**Try a second angle.** Choose **Use this take**, switch the camera to **Overhead** and keep the other settings. Save under `atelier-02` and export again. Compare both MP4s on your phone. Which angle makes the layers easier to distinguish?

## 3. Design controls and limits

| Setting | Choices and limits |
| --- | --- |
| Scene | **Orbit** animates rings, **Stack** separates plates and **Wave** moves a field of shapes. |
| Camera and movement | Isometric, Front, Overhead or Dolly. Smooth, Kinetic or Minimal. Intensity ranges from 0 to 100%, stored as 0 to 1 in JSON. |
| Variation | Seed is a whole number from 1 to 999999. **Shuffle** selects another. Keep the seed and engine fixed when comparing changes. System fonts can differ between computers. |
| Frame | Choose 16:9, 9:16, 1:1, 4:5 or custom dimensions. Each side must be an even number from 320 to 3840. Maximum area is 8,294,400 pixels. A ratio preset resets the dimensions. |
| Timing | 3–120 whole seconds at 24, 25, 30 or 60 frames per second. |
| Text | Headline is required, up to 70 characters. Brand allows 32, description 110 and closing line 48. Keep text short on narrow screens. |
| Color | Use `#rrggbb`. Ink and Canvas need at least 4.5:1 contrast. |
| Profile ID | Up to 40 characters. Start with `a-z` and use lowercase Latin letters, digits and hyphens. Avoid reserved system names. |
| Creative memory | Up to 800 characters. Try “Keep the camera slow and the closing line to two words.” An assistant can read this note. Adjust the controls to change the film. |

**Designing your own scene.** The main editor starts from a family of shapes. Typing “add a building” in the text field will display those words. For new geometry, give the [developer guide](develop.md) to a coding assistant or edit a copy of a Blender scene. The [ZWCAD guide](cad.md) explains the separate drawing workflow and its limits.

| Engine | When to use it |
| --- | --- |
| Three.js | Start here to export the motion you preview in Studio. |
| HyperFrames | Edit the timeline and type in the exported `hyperframes/` folder. The background is a rendered video. Export the profile again for a camera change. |
| Remotion | Extend the scene using React. Requires additional setup. |
| Blender | Open `scene.blend` for editable objects and camera animation. Text and sound are added later. Lighting and geometry can differ from the preview. Test a short clip first. |

[Advanced engines](advanced.md) · [Scene development and editing](develop.md)

## 4. Work with a chat assistant

**ChatGPT, Claude or Gemini in a browser.** Choose **Profile → Download JSON**. This file contains your settings. Remove client details from a copy before sharing it with a provider. Set `memory` to `""` if needed. Attach the sanitized copy and use the [sample prompt](../examples/agent-prompt.md) or try this request.

> Keep the colors, dimensions and duration. Use a front view and minimal movement. Shorten the headline to three words. Set the ID to atelier-03. Return only a complete, valid profile JSON object with every field included.

Save the reply as plain text named `atelier-03.json`. Use **Profile → Import JSON**, inspect the preview, then choose **Save**. Supply one [complete profile](../templates/stack.json) under 64 KB. From an export folder, choose `project.json`. The `report.json` file contains additional information that the profile importer will reject.

**Local tools.** Full setup prepares project settings for Codex, Claude Code and Gemini CLI, preserving existing files. After base setup use `npm run connect -- codex`, `npm run connect -- claude` or `npm run connect -- gemini` as needed. For Claude Desktop, merge the output of `npm run connect` as explained in [assistant connections](assistants.md). Restart the client, check the project and permissions, then try “List Motion Foundry profiles.” Pasting a GitHub link into a chat does not install a plugin.

Studio stores your work in the local folder. Installation and optional tool downloads use the network. Prompts and tool results may reach your assistant provider. Keep the local server off the public internet and private project files out of GitHub.

## 5. Review, rate and revise

- **Check the file.** Studio decodes the video to check frame count, duration, dimensions, encoding, blank frames and movement. It also checks color contrast and, when enabled, audio level and timing. A failed check stops delivery. Open **Report JSON** and look at `qa.warnings` for long still segments.
- **Review the content.** Play the MP4 with sound on the intended screen. Check the opening and closing frames, reading time, cropping, facts, usage rights and resemblance to the last two films. Technical checks cannot approve editorial quality.
- **Rate the result.** Under **Exports → Rate this export**, select 1–5, write a specific note of up to 500 characters and choose **Save review**. This replaces any previous review for the same take. The series planner uses numeric ratings. Written feedback guides your assistant.
- **Revise.** Choose **Use this take**, make your edits, save under a new ID and export again. Each take has its own folder. Share the MP4. Reports and profiles can include creative memory.

## 6. Run a daily series at 09:00

Run commands in the folder containing `package.json`. Terminal examples assume your shell can find `node` and `npm`. See [installation options](setup.md) if needed.

**If your terminal cannot find npm**, the installer may have put Node.js inside this folder only. On Mac or Linux, if there is just one `node-v…` folder in `.motion/tools.nosync/`, run `./.motion/tools.nosync/node-v*/bin/node src/cli.js plan` from the project root. In Windows Command Prompt, the x64 installer path is `.motion\tools.nosync\node-v24.24.0-win-x64\node.exe src\cli.js plan`. Replace `plan` with `init-series`, `daily` or `schedule 09:00` as needed for the steps below. Start by creating the queue.

1. Save the `atelier-01` profile. Run `npm run mf -- init-series` to create a sample queue. If it already exists, back it up and edit the existing file.
2. Open `projects/series/queue.json` in a plain text editor. Save this example as UTF-8. The `profile` value must match your saved ID.

```json
{
  "profile": "atelier-01",
  "timezone": "Europe/Istanbul",
  "vary": ["camera", "motion"],
  "episodes": [
    {"title": "The floor", "subtitle": "Explore the horizontal layers.", "endcard": "Atelier · 01"},
    {"title": "The roof", "subtitle": "Take a closer look at the top layer.", "endcard": "Atelier · 02"}
  ]
}
```

3. Run `npm run mf -- plan` to read today's proposal without rendering. When the status is `ready`, use `npm run mf -- daily` to make the first video now. Skip this last command if you want the first video tomorrow morning.
4. In a separate terminal, run `npm run mf -- schedule 09:00`. The process checks the time every 20 seconds in the queue’s time zone. Keep that terminal open and your computer awake. Start the command again after a reboot. If you miss the time, use the `daily` command. Stop with **Ctrl+C**.
5. Check the result under **Exports** and rate it. Add new headlines and descriptions to replenish the queue. Publishing remains a separate manual step.

The first episode uses the profile’s visual settings. For later episodes the seed advances and at most one allowed setting changes. The example keeps the scene fixed. An empty `vary` list (`[]`) locks camera, movement and scene. Used headline and description pairs are skipped. The status `already-delivered` means this profile has a daily export for that date. The status `queue-empty` means no unused entry remains. Removing history affects these decisions. [Decision rules and scoring](series.md)

## 7. Terminal tasks and troubleshooting

| Task or symptom | Action |
| --- | --- |
| Verify the tools | Run `npm run doctor` to spot missing components, then `npm test`. The command `npm run smoke` renders a temporary video, checks it and removes it. |
| Find and render a profile | Run `npm run mf -- profiles`, check `npm run mf -- show atelier-01`, then keep a new MP4 with `npm run render -- atelier-01`. |
| Edit a HyperFrames take | Find its export ID with `npm run mf -- history`. Substitute it for `EXPORT_ID` in `npm run mf -- preview EXPORT_ID`. |
| Find camera ideas | With Video Shotcraft installed, search its reference material using `npm run mf -- shots camera`. Apply ideas to your design manually. |
| Blank browser or lost connection | Check that the server is running and use the address it printed. Choose a browser with WebGL 2. Reload when connected. |
| Missing engine or low memory | Try Three.js at 320 × 320, 3 seconds and 24 fps. Close other heavy tasks and check disk space. For extra engines follow [setup instructions](advanced.md) and reopen Studio. |
| Rejected profile | Check the headline, ID, even dimensions and contrast. Compare JSON fields with the [schema](../examples/project.schema.json) for missing or extra entries. |
| Request timed out | Check `npm run mf -- history` before retrying. One export runs per installation at a time. Remove an abandoned `.motion/render.lock` directory only after confirming that the process has stopped. |

## 8. Back up, update or uninstall

1. **Back up.** Wait for exports to finish, then stop the scheduler and Studio. Copy `projects/` (profiles and queue), `exports/` (videos, covers, reports, ratings and source files), `.motion/active.json` if present, `references/` and your code changes to a private location. On macOS use **⌘ + Shift + .** to show hidden files. Open a video and a profile from the backup.
2. **Update.** Install a fresh copy in a separate folder. Restore your data, checking for filename conflicts first. Leave old `node_modules`, tools, locks and assistant settings containing old paths behind. Reconnect assistants and update custom scheduler paths. Check history, a profile and a short render. Run only one scheduler.
3. **Uninstall.** Verify your backup. Stop any scheduled jobs you created. Remove only the `motion-foundry` entry and associated permissions from assistant settings. Removing the installation folder also deletes work stored inside it. Review downloaded copies, browser data, shared system tools and files sent to external services separately.

## Release documents

[Terms and data handling](legal/overview.md) · [Preview terms in Turkish](legal/terms.tr.md) · [Data guide in Turkish](legal/privacy.tr.md) · [Draft release checklist in Turkish](legal/release.tr.md) · [Third-party notices](notices.md)
