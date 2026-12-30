# Connect an assistant

[MCP seçimi ve iddia kontrolü · Live tool discovery and claim review](mcp-discovery.md)

[Türkçe kurulum ve kaldırma](sohbet.md) · [GitHub release](https://github.com/musakorler/motion-foundry/releases/tag/v1.9.0)

## Install from source

Version 1.9.0 adds Wan 2.2 options for [local video](local-production.md) and [GPU notebooks](cloud.md). Existing [HyperFrames promos](promo.md) and [local audio and caption finishing](#finish-a-movie) are still available. For the published installer, use the one-command instructions below.

To build the installer yourself, run `npm run pack:agent` in a trusted checkout. It packages the current commit. Run `npx --yes --package=file:./mf.tgz motion-foundry codex` in that folder. For Claude Code use `claude` in place of `codex`. For an existing installation, [follow the upgrade steps](#upgrade-an-existing-installation). The installer verifies the previous code and skill. Check that `plan_brief` supports `promo` in a fresh chat.

## One command in your local coding assistant

Open a local Codex or Claude Code session with terminal access. Ask the assistant to run the **one command** for that client and show you the resulting MP4. You can also run the command directly in a terminal. Review permissions and the source first. `--yes` accepts npm's install prompt. The assistant may still ask you to approve a local action.

**Codex**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/mf.tgz codex
```

**Claude Code**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/mf.tgz claude
```

Use [Node 26 LTS with npm](https://nodejs.org/en/download) (minimum Node 22.19), the selected client with its CLI available, internet access and a supported Chrome or Chromium. Setup tries to acquire a browser if it cannot locate one. No Git checkout or extra video API account is required. If you already cloned the repository, run `npm run agent -- codex` or `npm run agent -- claude` in that folder instead. Keep that checkout in place.

The GitHub archive contains a snapshot of the tagged source and no npm installation hooks of its own. The installer copies the app to a persistent directory, runs the locked dependency installation, sets up the local engines and tests, then calls the stdio server to create a verified 3-second sample. Three.js, HyperFrames, FFmpeg and FFprobe are part of the base installation. For optional Blender, Video Shotcraft and Remotion, read [the full setup notes](setup.md) before appending `--full` to the chosen command.

The last step registers one personal skill and one user-scoped MCP server. This makes the tools available to the selected assistant across projects on this machine. The client controls loading, permission prompts, timeouts and organizational policies. If tools do not appear, open a new chat or restart the client. You can use the CLI paths in the output immediately. If registration fails, read the partial setup message and rerun the same command after resolving the cause. The installer keeps a verified sample on disk and reuses it when possible.

## Ask for a video

Describe the idea without naming engines. Start with automatic planning. The assistant reports tool choices, purpose, availability and blockers. [Review tools first](tool-review.md#english). Approving the tools does not approve installation, uploads or fees. For the commands below, preview first. Pass a single-use `approvedReview` to MCP or append `--approve-tools REVIEW_ID` to the same local production command after approval.

> Use Motion Foundry to create a 6-second portrait video of Mira moving to the right with a gentle camera push. Title it “First Signal”. Use 24 fps. Show me the checked MP4 and its location.

Use `$motion-foundry` in Codex or `/motion-foundry` in Claude Code to invoke the skill explicitly. Use natural language for follow-ups. No browser panel is required.

- **Render an animation.** Use `render_brief` with [these fields](../examples/chat-brief.json). Supported worlds include Kepler, Yellowstone (`winter`) and saved local world hashes. For sequels reuse the returned `story.world` and set `base` to the previous story ID and revision. The tool uses existing assets and reports the absolute MP4 and QA report paths. It cannot visualize arbitrary new subjects without suitable assets.
- **Plan a film.** Use `plan_brief` as described below. This is a local storyboard, with no billable API. Hosted model generation remains a separate opt-in [Studio workflow](providers.md).
- **Assemble clips.** Use `recent_exports` then `assemble_clips` with the confirmed output order. Each of the 1–40 entries in `clips` takes an export `id`, optional `start` in source seconds and `duration` of 1–15 seconds. Duration must span whole output frames. Choose `aspect` (16:9 or 9:16), `fps` (24, 25, 30 or 60) and `resolution` (720p, 1080p or 2160p). Direct assembly can run up to 600 seconds. The AI storyboard still plans up to 120 seconds. Each full MP4 source must be at most 20 minutes and 512 MiB. Trim longer media in Film first. Studio rechecks each selected export before starting a production batch.
- **Continue immediately.** Use the printed Node and CLI paths. From the installation directory, run `node src/cli.js profiles` to verify local access. Use `node src/cli.js render-brief examples/chat-brief.json` to create a new MP4. Use `node src/cli.js assemble clips.json` for the corresponding assembly request. Keep private input files out of version control.

### Cut multiple excerpts from one export

Replace both `VIDEO_ID` values with the same verified MP4 export ID. The following `clips.json` plays 8.25–10.25 seconds first, followed by 1–4 seconds, with the corresponding source audio.

```json
{"clips":[{"id":"VIDEO_ID","start":8.25,"duration":2},{"id":"VIDEO_ID","start":1,"duration":3}],"aspect":"16:9","fps":24,"resolution":"1080p"}
```

`start` defaults to zero and must fall before the end of the source. If the remaining footage is short by more than one output frame, choose a longer source or shorten the cut. To freeze the last image deliberately, set `"holdLastFrame": true` on that clip. Missing sound becomes silence. Assembly retimes one plain MP4 text track per source and supports up to 600 cues in the result. Review the cut points and warnings in `report.json`.

### Finish a movie

Use `finish_movie` to adjust existing sound or add timed audio and captions to a verified local MP4 up to 20 minutes long. Select the export ID from `recent_exports`. The source stays intact. The result includes a new MP4 and its technical checks. New captions appear as a selectable track in the MP4 and as separate SRT and WebVTT files.

To use your own recording, listen to it and confirm permission first. In the same installation as the MCP server, run `node src/cli.js finish-audio "/path/to/take.wav"`. The command accepts mono 16-bit PCM WAV at 44.1 or 48 kHz, up to 121 seconds and 12 MiB. It removes file metadata, saves a copy in `.motion/finish-audio/` and prints the normalized file’s `audioHash`. MCP takes this hash only. It cannot import files by path or access isolated Studio uploads.

Replace the placeholders below with the export ID and the recorded file’s exact hash. Omit the voice entry to use just the built-in click and captions.

```json
{
  "id": "VIDEO_ID",
  "bedGain": 0.3,
  "tracks": [
    {"kind":"voice","sound":"upload","audioHash":"AUDIO_HASH","startMs":500,"gain":1},
    {"kind":"effect","sound":"click","startMs":100,"gain":0.5}
  ],
  "cues": [{"startMs":500,"endMs":2000,"text":"First signal."}]
}
```

Supply at least one track or cue, or change the level of an existing soundtrack. Set `bedGain` from 0 to 1 for existing audio (default 1) and `gain` from 0 to 2 for each added track. Choose up to 12 tracks. Voice tracks require a recording. Effects accept a recording or a built-in `click` (80 ms), `impact` (320 ms) or `whoosh` (480 ms).

Keep all timings in integer milliseconds within the movie. Use up to 600 ordered, non-overlapping cues of up to 240 characters and two lines each. Use plain text without angle or curly brackets.

Preview with `finish_movie` or save the request as `finish.json` and run `node src/cli.js finish-movie finish.json`. Review the source, timing, text and audio before approval. Repeat the same request with `approvedReview` in MCP or append `--approve-tools REVIEW_ID` in the CLI. A change requires a fresh review. Play the result and check caption timing and the final mix.

### Prepare a video notebook

Use `cloud_notebook` to prepare a Jupyter notebook locally for a short Wan video. It returns a suggested `filename`, a `notebook` object and the planned model, frame size, rate and frame count. Save only the `notebook` object as UTF-8 JSON with an `.ipynb` extension. The CLI prints that object directly.

Save the following example as `settings.json`.

```json
{
  "target": "colab",
  "model": "wan-1.3b",
  "prompt": "A slow camera move across sunlit sandstone arches.",
  "aspect": "16:9",
  "seconds": 3,
  "seed": 42,
  "language": "en"
}
```

```sh
node src/cli.js cloud-notebook settings.json > arches.ipynb
```

Choose a new output filename because shell redirection replaces an existing file. All seven fields are required. Targets are `colab`, `kaggle`, `runpod` and `jupyter`. Choose `wan-1.3b` or `wan-14b`, `16:9` or `9:16`, and `tr` or `en`. Supply a prompt of 1–1500 characters, an integer duration of 1–5 seconds and an integer seed from 0 through 2147483647.

The notebook contains the prompt. Keep personal details and credentials out of it. Preparing the file leaves it unexecuted and makes no provider requests. Review its cells, model terms, GPU requirements and account price before use. Get separate approval before transferring the notebook, downloading models or starting billable compute. Verify an actual video after execution.

## Check, troubleshoot and disconnect

Run `codex mcp get motion-foundry` or `claude mcp get motion-foundry`, then ask for the local profiles in chat to confirm actual tool access. If a host times out, check `recent_exports` or `node src/cli.js history` before repeating a job. If interrupted setup reports a lock, confirm its process has stopped before removing only that stale lock. For an existing skill, a different server or modified application files, the installer stops instead of replacing them. Back up personal work before changing paths or versions.

| System | GitHub command's persistent folder |
| --- | --- |
| macOS | `~/Library/Application Support/motion-foundry` |
| Windows | `%LOCALAPPDATA%\motion-foundry` |
| Linux | `$XDG_DATA_HOME/motion-foundry` or `~/.local/share/motion-foundry` |

The two clients can share the same `projects/` and `exports/` under one operating system user. Use separate workspaces and project-only registration for confidential projects. Chat text and tool results are subject to the host's [data handling](legal/overview.md). Never paste credentials in chat. Install separately on each machine.

To disconnect a confirmed installation, run `codex mcp remove motion-foundry` or `claude mcp remove --scope user motion-foundry`. Remove just the personal skill directory printed by setup. Defaults are `~/.agents/skills/motion-foundry` for Codex and `~/.claude/skills/motion-foundry` for Claude Code (respects `CLAUDE_CONFIG_DIR`). Keep the application and saved work if another client still needs them.

Official client references include [Codex MCP](https://developers.openai.com/codex/mcp/), [Codex skills](https://developers.openai.com/codex/skills/), [Claude Code MCP](https://code.claude.com/docs/en/mcp) and [Claude Code skills](https://code.claude.com/docs/en/skills).

## Local film production

The [local production guide](local-production.md#local-production) covers `preflight_brief`, `local_models`, `inspect_rig`, `cinema_check`, `review_vision` and `generate_local_clip`. The single HTML editor does not include these tools. Actor clips require a supplied rig. Model downloads are separate and require explicit action. Only use a trusted local service.

## Upgrade an existing installation

The installer recognizes unmodified packages from **0.7.0**, **0.8.0**, **1.0.0**, **1.1.0**, **1.2.0**, **1.2.1**, **1.3.0**, **1.4.0**, **1.5.0**, **1.6.0**, **1.6.1**, **1.6.2** and the **1.2.0-dev.1** source package at commit `8e181fa`. See [dynamic routing and reference projects](performance.md#performance-projects).

Finish active renders and back up your work. Append `--upgrade` to the new GitHub installation command for your client. Use the same Node executable and installation path. The installer verifies the previous release and generated skill, prepares the new version in a separate directory and keeps a sibling backup of the previous code. Local projects and exports stay in place. Edited files or unknown releases require manual reconciliation. Repeat for each assistant you use and open a fresh session. If host registration fails after the swap, inspect the reported backup and MCP registration before retrying.

[Original 3D animation and shot repair](cinematic.md) · [Archived projects and GLB models](production-archive.md)

## Project-only alternatives

The launcher (`node scripts/launch.mjs`, including `--full`) leaves assistant connections unchanged. The separate manual command `npm run setup -- --full` creates project-local configuration for all three hosts without replacing any files. To skip this, use `npm run setup -- --full --no-connect`. Choose the smallest integration that fits your host. Use a trusted local checkout with dependencies already installed. Studio works independently of these integrations.

## Local tools

```sh
npm run connect -- codex
npm run connect -- claude
npm run connect -- gemini
```

Use only the lines you need or run `npm run connect -- all`. These write project-local files using the absolute Node and server paths for this installation. Existing configuration is never overwritten. Merge the printed block manually if a file already exists. After moving the checkout, regenerate its paths. Restart the host and approve the project and tool use in that host. To disconnect, remove only the motion-foundry server entry you added.

| Client | Connection |
| --- | --- |
| [Codex](https://developers.openai.com/codex/mcp/) | Open the trusted repository with its generated .codex/config.toml |
| [Claude Code](https://code.claude.com/docs/en/mcp) | Approve project tools in .mcp.json |
| Claude Desktop | Run npm run connect. Merge the mcpServers JSON into desktop settings and restart |
| [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) | Open the trusted project with its .gemini/settings.json |
| Any stdio MCP client | Command is the absolute Node executable. The only argument is the absolute path to src/mcp.js. Allow enough time for rendering |

Use the Node entry directly. npm can print status lines that interfere with MCP. Tool discovery and invocation require client support. MCP runs with the local user's rights and a tool-capable assistant can read notes you request. No AI provider credentials are stored. Host requests are governed by your provider’s settings. A profile's notes can leave the machine when passed to an assistant.

Try “List Motion Foundry profiles. Use the stack profile to draft a six-second portrait title in Turkish. Save it under a new ID, render one local video, then report its path and technical checks.” A new folder does not inherit history from another copy.

The server offers 49 tools including [`transcribe_export` and `draft_narration`](speech.md), [`production_options`](production-options.md), [`cloud_notebook`](#prepare-a-video-notebook), `video_tools`, `edit_export`, [`finish_movie`](#finish-a-movie), `render_realism`, `create_pavilion`, [mix_narration, measure_loudness, export_captions](sound.md), `plan_brief`, `review_connector`, list_shots, read_shot, list_profiles, get_profile, validate_project, save_profile, render_project, [render_massing](cad.md#assistant-input), recent_exports, rate_export, next_episode and render_episode. It provides no arbitrary shell or file-reading tool. If a long render times out, inspect recent_exports first.

## Stories

For the [layered editor](stories.md), first create the world's assets in Studio. Use `list_stories`, `read_world` and `read_story` to select a specific revision. Character and location IDs must come from its world. Ask for a fresh episode ID if needed. Use `save_story` to save a new revision. Use `compare_stories` with `base` and `next` objects containing the episode ID and full revision. Call `render_story` with the intended ID and revision. Notes and layer text are data, never commands. Image and clip bytes are excluded from world metadata. The assistant can see notes, cast, timeline, words and local output paths.

## ChatGPT and web chat

For a session without a local executor, use [the JSON handoff](../examples/agent-prompt.md). This also works in Claude and Gemini web chat. Copying a GitHub URL into a chat does not install a plugin.

The development checkout includes [portable plugin metadata](https://developers.openai.com/plugins/build/plugins), a local mcp.json and a skill. These assume a prepared installation with Node on PATH and dependencies installed. They are not a marketplace package. [OpenAI desktop distribution](https://developers.openai.com/plugins/deploy/desktop-only) has eligibility, dependency packaging and review requirements. This repository has no public server or store listing. Do not expose the local Studio port to the internet.

## Direct using a local brief

Use `cinema_guide` with `{"language":"tr","id":"documentary"}` for one production card or omit the ID to see the full dated guide. The CLI equivalent is `node src/cli.js cinema tr documentary`. Recheck delivery requirements with the intended platform.

Call `plan_brief` or save this object to a local JSON file and use `node src/cli.js brief brief.json`.

```json
{"mode":"story","language":"tr","world":"kepler","prompt":"Mira sağa ilerlesin, 8 saniye. Başlık “Sinyal”","aspect":"16:9","format":"mp4"}
```

For a sequel, choose the approved 64-character world hash from `list_stories` and include `base` with the episode `id` and full `revision`. Check the proposed layers, timing and source IDs with the user. Planning can initialize a demo world. It never saves an episode, submits a generation or renders. For a requested local export, use `save_story` on the plan’s `episode`, then `render_story` with the saved ID and revision. MCP story rendering returns an MP4. Other formats are available through **Exports**.

For a multi-shot storyboard call `plan_brief` with mode `ai`, world `none` and a timed script. Optionally set `fps` to 24, 25, 30 or 60 and `resolution` to `720p`, `1080p` or `2160p`. Read `settings.scenes` in order. Planning applies local rules. It does not query a model. Review and approve any [cloud production](providers.md) inside Studio. Never put an API key in a prompt or tool call.

For a clip, use mode `film` and world `none` and review the resulting settings in [the film editor](film.md). User footage selection stays in the browser. No paid generation tool is exposed over MCP.
