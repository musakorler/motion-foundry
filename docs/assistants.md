# Connect an assistant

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

The server exposes list_shots, read_shot, list_profiles, get_profile, validate_project, save_profile, render_project, [render_massing](cad.md#assistant-input), recent_exports, rate_export, next_episode and render_episode. It provides no arbitrary shell or file-reading tool. If a long render times out, inspect recent_exports first.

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
