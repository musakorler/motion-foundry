# Motion Foundry

**A local motion studio for you and your creative assistant.** Compose in a browser, exchange a project as JSON or render through a local MCP client. No account or inference key is required for the built-in scenes.

**[Download 0.4.0 ZIP](https://github.com/musakorler/motion-foundry/releases/download/v0.4.0/Motion-Foundry-v0.4.0.zip) · [İlk videonu yap](docs/first.tr.md) · [First video](docs/first.md) · [Türkçe kullanım kılavuzu](docs/handbook.tr.md) · [English handbook](docs/handbook.md) · [Public preview terms](docs/legal/overview.md)**

[Hızlı başlangıç](docs/tr.md) · [Setup](docs/setup.md) · [Connect an assistant](docs/assistants.md) · [Series automation](docs/series.md) · [Engine notes](docs/advanced.md)

![Motion Foundry welcome page in Turkish](docs/welcome.png)

## Your first five minutes

Open **START.html** from the extracted ZIP. Double-click **Quickstart.command** on Mac or **Quickstart.cmd** on Windows. On Linux use `sh Quickstart.command`. Base setup requires internet and opens the local studio.

- **Direct a scene** with a Turkish or English brief. Select a world or a saved cut, preview the plan, then adjust the layers. The parser applies supported edits to existing artwork. Reuse the same world version across prompts. Dictation is optional and your browser may process speech online.
- **Edit a video** with your own footage. [Trim, reframe, adjust speed, grade, mix audio and add a title](docs/film.md). Download MP4, WebM or ProRes MOV. **Exports** also converts prior renders and keeps the original.
- **Try a documentary** with the included [Yellowstone footage](examples/winter/README.md) from NPS / Neal Herbert. [Watch the 15-second example](https://github.com/musakorler/motion-foundry/releases/download/v0.4.0/Motion-Foundry-Yellowstone.mp4). Check the [field guide](docs/cinema.md) for dated camera, interview, sound, ethics and delivery notes.
- **Generate with AI** previews a prompt and up to six reference frames. Optional paid Gemini Omni requires [eligible access](https://aistudio.google.com/docs/terms), your own API key and confirmation per request. Synthetic results may differ between shots. Verify identity and facts. See [connection instructions](docs/first.md).

**Türkçe** · [İlk kurulum ve deneme](docs/first.tr.md) · [Kendi videonu düzenle](docs/film.tr.md) · [Belgesel çekim rehberi](docs/cinema.tr.md)

## Create a series with your own cast

**[Sahneler ve karakter devamlılığı](docs/stories.tr.md) · [Stories guide](docs/stories.md)**

Open **Stories ↗**. Start a new world with local illustrations, horizontal sprite strips and short MP4 or WebM clips. Stack characters, locations, shapes and type. Drag a layer on the canvas, move the playhead and drag again to animate. Set timing, easing, rotation, scale and opacity, then render a local MP4.

Try the two original Kepler episodes in **Episodes**. Duplicate an episode to keep its world. Each edit saves as a separate revision. When at least two revisions have been saved, **Episodes → Compare continuity** shows the exact sources shared, added and removed. The renderer checks the pinned source and episode hashes before and after rendering. This checks file identity. Review the plot, framing and appearance of new poses yourself.

The layered editor uses Canvas 2D with a local browser and FFmpeg. Clips loop silently. MP4 export can include a synthesized score. The existing daily profile queue runs separately. No prompt-to-video model is bundled.

## Start with your own direction

1. [Download and extract the repository](https://github.com/musakorler/motion-foundry/archive/refs/heads/main.zip) to a writable, local folder. Keep your working copy outside a sync service that evicts files.
2. On macOS open **Install.command**. On Windows run **Install.cmd**. On Linux run `sh Install.command`. Full setup downloads the advanced toolkit. [Check Remotion's terms](https://www.remotion.dev/license) before using it commercially. Use `sh Install.command --base` or `Install.cmd -Base` for the smaller setup.
3. In the browser, choose **Motion graphics**. Select **+** to copy a profile. Edit type, colors and text under **Design**, camera and tempo under **Motion**, dimensions and timing under **Output**. Save creative preferences in **Profile**. Choose **TR** to switch to Turkish.
4. Drag the playhead or press Space. Export MP4, watch the result, rate it and leave a note. A past motion profile can be loaded into the editor. For CAD, reopen the saved plan in the CAD view. Reopen the installed studio with **Studio.command**, **Studio.cmd** or **npm start**.

### Terminal setup

With Node.js 24 LTS and npm already installed, run these commands at the root of the extracted repository.

```sh
npm ci
npm run setup -- --full
npm test
npm start
```

Use `npm run setup` for the standard Three.js and HyperFrames installation. Test an actual MP4 with `npm run smoke`. For direct rendering use `npm run render -- stack` or `npm run render -- my-project.json`.

## What you can make

![Motion Foundry profile editor](docs/studio.png)

| Control | Included |
| --- | --- |
| Scene | Orbit • articulated rings, Stack • exploded layers, Wave • travelling field |
| Movement | Isometric, front, overhead or dolly camera. Smooth, kinetic or minimal motion, intensity and repeatable seed |
| Format | Portrait, square, landscape or custom even dimensions, 320–3840 per side and at most 8,294,400 pixels |
| Timing | 3–120 whole seconds at 24, 25, 30 or 60 fps |
| Sound | Local synthesized stereo score or silent export |
| Engines | Three.js live preview and render, editable HyperFrames composition, optional Remotion renderer and native Blender scene |
| Workflow | Profiles, notes, take history, feedback, series queue, technical QA and a portable project schema |

The profile editor starts with three procedural scene families. The separate Stories editor accepts your own artwork and footage. For a completely new subject, a coding assistant can implement a new scene using the [extension guide](docs/develop.md). The app does not generate arbitrary footage from text. Brand identity currently uses text, palette and a built-in graphic mark. Preview is silent. Blender has a separate lighting and geometry pass.

## Animate a building plan

Choose **CAD ↗** in Studio. Start with the synthetic L-shaped plan or open an authorised DXF. Check the scale, enter the storey count and floor height, then save a metric GLB model or a six-second MP4. The model repeats one exterior outline. The experimental **MFEXPORT** command for ZWCAD has been checked structurally and still needs a live ZWCAD test. Manual DXF export works separately. There is no automatic DWG-to-BIM conversion.

[CAD guide](docs/cad.md) · [ZWCAD ve bina modelleme](docs/cad.tr.md) · [Example drawing](examples/footprint.dxf) · [ZWCAD LISP source](adapters/zwcad/MFEXPORT.lsp)

![Building preview in the local Studio](docs/cad.png)

## Use with chat

- Full setup prepares project-level Codex, Claude Code and Gemini CLI configuration. With base setup use `npm run connect -- all`. You choose which clients trust the folder. Use `npm run connect` to print settings for manual configuration.
- In ChatGPT, Claude or Gemini with no local tool access, share a sanitized [sample profile](templates/orbit.json) and the [brief](examples/agent-prompt.md). Import the returned JSON in Studio. Your computer renders it.
- This checkout includes a local stdio server and a development plugin manifest. It does not silently install into chat accounts or connect to a public endpoint.

## A production library on your machine

| Path | Purpose |
| --- | --- |
| `templates/` | Reusable starter identities |
| `engines/` | Deterministic drawing, typography, 3D and rendering adapters |
| `examples/` | Assistant prompt, camera recipes, series queue and schema |
| `studio/` and `src/` | Browser, local API, MCP tools, CLI and quality checks |
| `projects/` | Private profiles, daily queue, locked worlds and story revisions |
| `exports/<take>/` | Video and report. Profile exports also include a cover and project data. |
| `.motion/` | Machine-specific tools and runtime state |

Generated files and connection settings are ignored by Git. Keep backups of personal work. Video and audio are checked technically. Human review remains essential for storytelling and claims.

## Public preview 0.4.0

Individuals and organizations can download, run and customize this software locally to make their own videos. See the [local-use license](LICENSE.md) for the scope. Redistribution, resale of the software and hosted service rights are outside this permission. Separate terms apply to third-party tools. No account or checkout is required for this preview.

[Usage and privacy](docs/legal/overview.md) · [Component notices](docs/notices.md) · [Reporting a problem](SECURITY.md)

[Kullanım koşulları](docs/legal/terms.tr.md) · [Gizlilik ve silme](docs/legal/privacy.tr.md) · [Ticari sürüm için açık kararlar](docs/legal/release.tr.md)
