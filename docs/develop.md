# Extend the renderer

Start with [the JSON Schema](../examples/project.schema.json) and [starter profile](../templates/orbit.json). The authoritative validators live in src/projects.js. Use even dimensions with an area up to 8,294,400 pixels. Choose ink and background with a contrast of at least 4.5 to 1. User data must stay in JSON. Never execute an expression, URL or script from a profile.

## One more scene

1. Implement a deterministic builder in engines/visual/sculptures.js using its existing constructor pattern. Share geometry across meshes, animate absolute time, dispose of all materials on replacement and use the supplied camera framing. Do not use remote textures or wall-clock time.
2. Add the style name to the field enum and the editor options. Update studio/index.html and studio/app.js, translations and a template. Mirror the shape in engines/blender/sculpture.py or disable that combination explicitly. Existing HyperFrames and Remotion adapters consume the shared scene.
3. Update examples/project.schema.json using `node src/cli.js schema`. Check the bound on file and display names, long Turkish copy, narrow portrait layout, still holds, frame zero, the largest move and the last frame.
4. Test repeatability by seeking from the last frame back to the first. Run all applicable engines and inspect decoded frames. Check the transition and real audio on a phone.

## Outputs and editing

The Three.js engine renders frames to a local encoder. The HyperFrames adapter renders a background-only plate with Three.js, then adds a timeline-driven type layer and optional audio. Use `npm run mf -- history` then `npm run mf -- preview EXPORT_ID` to open an exported HyperFrames project. Edit the text values in hyperframes/assets/config.js or adjust the composition and review it again. To change the camera or geometry re-export the original project, because the plate is a video. Keep a copy of manual edits.

The default audio is synthesized locally. The production pipeline normalizes and encodes stereo audio from the original score with FFmpeg. The saved HyperFrames source uses its original score. A manual render can differ in loudness. Fonts use the OS sans-serif stack, so typography can differ slightly across machines.

## Quality boundaries

Use references/ for local reference material. The application does not read or upload these files. With full setup the separate Video Shotcraft reference library is available under .motion/tools.nosync/video-shotcraft-<revision>/references. Use the shot descriptions as ideas and adapt them to the project. The bundled four shot recipes live in examples/shot-library.json. Built-in scenes do not execute external instructions or import example media.

## Check the welcome and editing flows

After setup run `npm test`, `npm run smoke:home`, `npm run smoke:film`, `npm run smoke:stories` and `npm run smoke`. The home test opens a temporary, isolated loopback studio in Chromium. Film uses local audio and picture test signals. Provider tests inject a fake response, inspect a locally generated video and never spend credit. Passing these checks does not verify provider availability, microphone recognition, distribution signing or professional broadcast acceptance.

Review the dates and sources in `examples/cinema.json` before each release. Refresh both languages together, keep past versions in Git and follow the [review process](cinema.md). The guide warns users to recheck sources once the snapshot is over 31 days old.

## Build and verify the standalone HTML

The source is in `portable/`. The browser entry uses the same artwork, timeline renderer, bilingual direction parser and base episode as Studio. `npm run build:portable` bundles the editor into `START.html` using esbuild. Commit that file along with the source. Run `node scripts/build-portable.mjs --check` to detect drift. Keep the file self-contained and the script hash in its content security policy current. The standalone editor uses neither npm nor a remote API at runtime.

Run `npm run smoke:portable` after setup. Tests use a standalone offline page, TR/EN, different viewport widths, playback, recording, a still image, saved projects, reopening and import into Studio. The recorder tests also decode the resulting files. Browser capture runs in real time and has no frame-exact guarantee.

For a local test of saved edits, run `node tests/revision-smoke.js`. The synthetic project is rendered in separate processes before and after a revision, on repeat and in a different aspect ratio. This checks timing, decoded frames and audio on this machine. It cannot judge composition or approve a voice.

After changes to shot planning, run `npm run build:portable`, `npm test`, `npm run smoke:home`, `npm run smoke:production` and `npm run smoke:portable`. Browser production tests use temporary workspaces, intercepted responses and generated video fixtures. No credentials are needed. Require an explicit opt-in for each paid batch and never retry a generation automatically.

To build the one-command installer, commit the source first. Run `npm run pack:agent -- /absolute/path/mf.tgz`. The outer package declares one executable and no dependencies. The inner app is generated from the same Git commit with export exclusions. Verify the source tree, check that package-lock.json files are present and run the command in a clean local user profile. Check it again from an unrelated folder. Never test against a developer's live assistant settings. Use `npm run smoke:chat` to exercise an isolated stdio server, the CLI and local MP4 assembly.

For a release, use `git archive` to create the ZIP from a verified commit. Copy the same commit’s START.html to the Motion-Foundry.html release asset. Confirm that the released HTML, ZIP entry and source are byte-identical, then repeat the smoke test against the downloaded HTML. The ZIP excludes legacy Mac shell launchers. Keep release names and links consistent in README, SETUP, both first-use guides and the browser editor.
