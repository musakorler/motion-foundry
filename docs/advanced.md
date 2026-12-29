# Blender and Remotion

Choose **Blender** when you want to open a real camera rig and keyframed meshes after the export. Choose **Remotion** to extend the Studio scene with React. Both adapters run locally and feed the same audio and quality checks as the standard engines.

## Installation

From the repository root, run `npm ci` once. Select one setup command based on the engines you need.

| Command | What it adds |
| --- | --- |
| `npm run setup -- --blender` | Blender 5.3.1 (4.5.18 LTS on Intel Macs) in the private tools folder, unless an installation is detected |
| `npm run setup -- --remotion` | Remotion 4, its bundler and renderer, and React in a separate dependency tree |
| `npm run setup -- --full` | Both engines and the base runtime |

Check the [Remotion license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md) before choosing Remotion or full setup. Commercial users outside the free tier may need a [Company License](https://www.remotion.dev/license). Setup does not buy a subscription, supply a license or register your company.

Run `npm run doctor`, then start or restart Studio with `npm start`. Select an engine, set a test project to 320 × 320, 24 fps, 3 seconds and export. Expect a 72-frame MP4. Open the finished clip and check both the opening and the end card before scaling up.

## Blender

The live browser preview shows the composition with a Three.js stand-in. Blender builds its own geometry and lights. Use a short Blender export to approve the surface finish, motion and framing.

| Style | Blender scene |
| --- | --- |
| Orbit | Five interlocking rings and orbiting satellites around an enamel sphere |
| Stack | Nine beveled plates with animated spacing and rotation |
| Wave | An array of 81 spheres moving through two intersecting waves |

The adapter starts Blender in [background mode](https://docs.blender.org/manual/en/4.5/advanced/command_line/arguments.html) with factory settings and a bundled Python script. Cycles renders a square transparent subject pass on the CPU. A local browser composites the project colors, typography and end card. FFmpeg encodes the result. CPU rendering at high resolution can take a long time.

Open `scene.blend` from the export folder to edit the subject, materials, lights, keyframes and camera. Text, background and sound are added separately, so they appear in the MP4 only. Keep edits to the scene in a separate copy. The next Studio export generates a new scene from project settings. For reusable changes, edit [sculpture.py](../engines/blender/sculpture.py) and re-export. Blender has its own [GPL licensing terms](https://www.blender.org/about/license/).

If the automatic download is unavailable on your platform, install [Blender](https://www.blender.org/download/lts/) and set `BLENDER_PATH` to its executable file. On macOS use the binary inside the app bundle, such as `/Applications/Blender.app/Contents/MacOS/Blender`. Restart Studio in the same environment.

## Remotion

[composition.jsx](../engines/remotion/composition.jsx) registers the `MotionFoundry` composition. It uses the shared Three.js scene and samples the time from the Remotion frame number. Change that component to add a React overlay or adapt the scene for a specific campaign. Custom React elements appear in the Remotion export. Studio continues to preview the shared Three.js scene.

The [adapter](../engines/remotion/index.js) follows the [Remotion rendering API](https://www.remotion.dev/docs/ssr-node). It bundles locally, selects the composition using the project settings, then encodes H.264 with a single rendering worker. It uses local Chrome and needs a working WebGL 2 context. If Chrome is missing, set `CHROME_PATH` to a Chrome or Chromium executable. On Linux check the [browser dependencies](https://www.remotion.dev/docs/miscellaneous/linux-dependencies).

Keep all Remotion packages at the same version. To restore their pinned dependency tree, run `npm ci --prefix engines/remotion`. Confirm the result with a short export.
