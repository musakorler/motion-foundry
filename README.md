# Motion Foundry

**A local motion studio for you and your creative assistant.** Compose in a browser, exchange a project as JSON or render through a local MCP client. No account or inference key is required for the built-in scenes.

[Başlangıç rehberi • Türkçe](docs/tr.md) · [Setup](docs/setup.md) · [Connect an assistant](docs/assistants.md) · [Series automation](docs/series.md) · [Engine notes](docs/advanced.md)

![Motion Foundry studio showing the Orbit composition](docs/studio.png)

## Start with your own direction

1. Download and extract this private repository to a writable, local folder. Keep your working copy outside a sync service that evicts files.
2. On macOS open **Install.command**. On Windows run **Install.cmd**. On Linux run `sh Install.command`. Full setup downloads the advanced toolkit. [Check Remotion's terms](https://www.remotion.dev/license) before using it commercially. Use `sh Install.command --base` or `Install.cmd -Base` for the smaller setup.
3. In the browser, select **+** to copy a profile. Edit type, colors and text under **Design**, camera and tempo under **Motion**, dimensions and timing under **Output**. Save creative preferences in **Profile**. Choose **TR** to switch to Turkish.
4. Drag the playhead or press Space. Export MP4, watch the result, rate it and leave a note. A past take can be loaded into the editor. Reopen the installed studio with **Studio.command**, **Studio.cmd** or **npm start**.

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

| Control | Included |
| --- | --- |
| Scene | Orbit • articulated rings, Stack • exploded layers, Wave • travelling field |
| Movement | Isometric, front, overhead or dolly camera. Smooth, kinetic or minimal motion, intensity and repeatable seed |
| Format | Portrait, square, landscape or custom even dimensions, 320–3840 per side and at most 8,294,400 pixels |
| Timing | 3–120 whole seconds at 24, 25, 30 or 60 fps |
| Sound | Local synthesized stereo score or silent export |
| Engines | Three.js live preview and render, editable HyperFrames composition, optional Remotion renderer and native Blender scene |
| Workflow | Profiles, notes, take history, feedback, series queue, technical QA and a portable project schema |

The visual editor has three original procedural scene families. For a completely new subject, a coding assistant can implement a new scene using the [extension guide](docs/develop.md). The app does not generate arbitrary footage from text. Brand identity currently uses text, palette and a built-in graphic mark. Preview is silent. Blender has a separate lighting and geometry pass.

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
| `projects/` | Private saved profiles and daily queue |
| `exports/<take>/` | MP4, cover, report and editable project data |
| `.motion/` | Machine-specific tools and runtime state |

Generated files and connection settings are ignored by Git. Keep backups of personal work. Video and audio are checked technically. Human review remains essential for storytelling and claims.

**Private review build 0.1.0.** All rights reserved for original code. No public redistribution license has been granted. Third-party tools retain their own terms. See [dependency notices](docs/notices.md).
