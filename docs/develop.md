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

Use references/ for local reference material. The application does not read or upload these files. With full setup the separate Video Shotcraft reference library is available under .motion/tools.nosync/video-shotcraft/references. Use the shot descriptions as ideas and adapt them to the project. The bundled four shot recipes live in examples/shot-library.json. Built-in scenes do not execute external instructions or import example media.

## Check the welcome and editing flows

After setup run `npm test`, `npm run smoke:home`, `npm run smoke:film`, `npm run smoke:stories` and `npm run smoke`. The home test opens a temporary, isolated loopback studio in Chromium. Film uses local audio and picture test signals. Provider tests inject a fake response, inspect a locally generated video and never spend credit. Passing these checks does not verify provider availability, microphone recognition, distribution signing or professional broadcast acceptance.

Review the dates and sources in `examples/cinema.json` before each release. Refresh both languages together, keep past versions in Git and follow the [review process](cinema.md). The guide warns users to recheck sources once the snapshot is over 31 days old.
