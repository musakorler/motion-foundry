# Installation and recovery

## Choose a starting point

- **Codex or Claude Code.** [Install from the local assistant](assistants.md). Use this path for chat-based rendering across projects. [Türkçe](sohbet.md)
- **A first video.** Download [Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/Motion-Foundry.html) and open it in current desktop Chrome or Safari. The same editor is included as `START.html` in the ZIP. It runs locally without installation. Choose **Create video → Download video** to save a 3–15 second MP4 or WebM, depending on the browser. Use **Save project** to keep an editable copy for Studio.
- **The local Studio.** [Download the ZIP](https://github.com/musakorler/motion-foundry/releases/download/v1.8.0/Motion-Foundry-v1.8.0.zip). Extract the entire package to a trusted, writable folder on a local disk outside cloud sync. Use `SETUP.html` in that folder to read the installation steps offline. Initial setup requires internet.

## Windows

On Windows x64, extract the complete ZIP to a trusted, permanent local folder. Open Command Prompt there. Use `Install.cmd -Base` for Studio or `Install.cmd -Agent claude` or `Install.cmd -Agent codex` for one assistant. Keep the folder in place. An existing managed npx installation has a [separate upgrade path](assistants.md).

If compatible x64 Node.js and npm are missing, the launcher downloads a private Node archive from nodejs.org, compares its SHA-256 with `scripts/node.sha256` before extraction and keeps the runtime under `.motion`. It leaves the system PATH unchanged. The base installation uses a locked dependency tree and runs the tests. Use `Install.cmd -Base -NoStart` for a setup check without opening Studio.

To select the private runtime on first use even with system Node installed, run `set MOTION_PRIVATE_NODE=1` in that Command Prompt before setup. Future runs in that folder reuse the private copy.

If npx reports `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, the failure can occur before Motion Foundry starts. Download the release ZIP through a trusted connection and verify it against the published checksums. Windows setup uses supported Node system certificates for its child processes. Ask your administrator to check the certificate chain if the error persists. Keep TLS verification enabled.

## Start Studio on Mac, Windows or Linux

Install [Node.js 26 LTS](https://nodejs.org/en/download) with npm. Open a new terminal inside the extracted folder containing `SETUP.html` and `package.json`. On Windows, type `cmd` in the folder’s address bar in File Explorer. On Mac, type `cd` followed by a space in Terminal, drag the extracted folder into the window and press Return. On Linux, open a terminal in the folder.

Run this command on first use and every time you want to open Studio.

```sh
node scripts/launch.mjs
```

The launcher installs dependencies, sets up base tools, runs tests and opens your browser. Later launches reuse completed setup when possible. Keep the terminal open. Use the **exact URL printed there**. If 4318 is occupied, Studio can use another free loopback port. An explicit `MOTION_PORT` stays fixed and can fail when busy. Different folders keep separate project histories. To stop, wait for any export to finish, save and press **Ctrl+C**.

**Mac download warning.** The release ships as source code without a signed, notarized Mac app. If a `.command` file triggers a warning, dismiss it and keep [macOS protections](https://support.apple.com/en-us/102445) enabled. Check that the release came from the [project repository](https://github.com/musakorler/motion-foundry/releases/tag/v1.8.0). Only run software you trust. Neither route above requires opening a `.command` file.

## Installation options

| Command | Result |
| --- | --- |
| `node scripts/launch.mjs --full` | Adds Blender, Remotion and Video Shotcraft. Allow about 4 GB of temporary space plus room for exports. [Review component notices](notices.md). Configure assistants separately with [the connection guide](assistants.md). |
| `node scripts/launch.mjs --no-start` | Prepare the base tools without starting the server. |
| `node scripts/launch.mjs --no-open` | Start the server without opening the browser. Open the printed URL yourself. |

On Linux, Chrome needs its system libraries and the browser interface requires a graphical desktop. Linux ARM users should supply compatible Chromium and Blender binaries. The lockfile provides FFmpeg and FFprobe 9.1 together for x64 and ARM64 on Linux, macOS and Windows. Other architectures need compatible system tools including a build with libx264.

**Manual npm setup.** Developers can use Node 26 LTS or compatible Node 22.19+ and npm. Run `npm ci`, `npm run setup`, `npm test`, then `npm start`. Keep optional dependencies enabled. The project selects explicit media tool paths first, then local platform binaries, then system tools. Check the selected versions with `npm run doctor`. Studio uses Puppeteer Core 26 independently of the 25.x version required by HyperFrames. For individual extras, use `npm run setup -- --remotion`, `npm run setup -- --blender` or `npm run setup -- --shotcraft`.

**Manual full setup.** The separate command `npm run setup -- --full` also configures local assistant clients. The generated settings stay in the project and are ignored by Git. Existing files are kept. To skip client settings use `npm run setup -- --full --no-connect`. Search the shot library with `npm run mf -- shots camera` and open a guide with `npm run mf -- shot camera/depth-layer-moves`.

The installation looks for a local Chrome executable or downloads the browser selected by [HyperFrames](https://github.com/heygen-com/hyperframes/tree/main/packages/cli). Check for a working WebGL 2 context with `npm run doctor`. The Three.js encoder uses a software graphics context in an offline headless page. On older systems choose a small frame size first. The Studio 3D preview requires WebGL 2. Only the 127.0.0.1 interface is used by Studio. Quit using Ctrl+C.

## Verify the result

```sh
npm run doctor
npm test
npm run smoke
npm run smoke -- hyperframes
npm run smoke -- remotion
npm run smoke -- blender
```

Each smoke test creates a temporary three-second, 24 fps export, checks its decoded frames and discards it. Use npm run render to keep a take. Remotion and Blender require the corresponding setup options. Prefer testing the engines one by one on a small computer. The diagnostic checks initial readiness. The render test confirms an end-to-end export.

| Setting | Purpose |
| --- | --- |
| CHROME_PATH | Absolute path to Chrome or Chromium executable |
| HYPERFRAMES_FFMPEG_PATH, HYPERFRAMES_FFPROBE_PATH | Override the platform packages with current trusted executables |
| BLENDER_PATH | Existing Blender executable. The private installer uses 5.3.1, or 4.5.18 LTS on Intel Macs. |
| MOTION_SHOTCRAFT_ARCHIVE | Local tar.gz of the pinned Video Shotcraft revision. The same hash check applies |

If browser setup fails, launch Chrome once, verify your OS dependencies and set CHROME_PATH. If a hash check fails, stop and use a verified distribution. Never disable Gatekeeper. Existing system Blender is reused. Otherwise the installer verifies the official archive, mounts the macOS image read-only and checks signatures before and after copying. No administrator account is needed for the project’s own files.

If setup stopped unexpectedly, confirm that the process recorded in `.motion/launch.lock` has exited before removing a stale setup lock and rerunning the launcher. If an export stops unexpectedly, open Recent exports. Studio offers recovery only when it can verify that the recorded process has exited. Review the list and confirm to archive the abandoned lock. Recovery never starts a new render or retries a cloud request. A single checkout runs one export at a time. A new export never overwrites an old video. Separate checkouts have independent settings and histories. Back up projects, exports and .motion/active.json before removing a checkout. The software does not register background jobs or alter global chat-client configuration.
