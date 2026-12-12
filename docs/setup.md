# Installation and recovery

Use a trusted copy on a writable local disk. Install inside the same folder in which you plan to work. A cloud provider can evict part of a Node dependency tree while the app runs. If this happens, copy the repository to a local folder outside that service, reinstall and recreate the client configuration there.

## Options

- **macOS or Linux** · Run `sh Install.command`. If Node or npm is missing, the script locates the platform build of Node.js 24.24.0, compares its SHA-256 with scripts/node.sha256 and extracts it locally. The installer uses curl, tar and shasum or sha256sum. Linux requires a graphical browser runtime and shared libraries. Linux ARM users should provide a Chromium installation and a compatible Blender binary.
- **Windows** · Run Install.cmd from the extracted directory. It calls scripts/install.ps1 without changing PowerShell policy. The portable Node fallback uses the x64 distribution. If local policy blocks scripts, install [Node.js](https://nodejs.org/en/download) and use npm.cmd in the terminal instructions. Native ARM64 Node users may need external FFmpeg and FFprobe paths.
- **Terminal** · With Node 24 LTS or compatible Node 22.19+ and npm, run `npm ci`, then `npm run setup -- --full`. Keep optional dependencies enabled. The base install is `npm run setup`. Each extra can be selected separately with --remotion, --blender or --shotcraft. The full installer downloads several tools and may require 4 GB of temporary space. High-resolution exports need additional free disk and RAM.
- **Unattended** · Use `sh Install.command --full --no-start` or `Install.cmd -NoStart`. Select --base or -Base for the smaller bundle. To open the local server without launching a browser, run `npm start -- --no-open` and open the exact printed URL. Set MOTION_PORT if port 4318 is busy.

Full setup writes ignored project-local client settings. Existing files are kept. Use --no-connect with the npm setup command to opt out. Search the shot library with `npm run mf -- shots camera` and open a guide with `npm run mf -- shot camera/depth-layer-moves`.

The installation looks for a local Chrome executable or downloads the browser selected by [HyperFrames](https://github.com/heygen-com/hyperframes/tree/main/packages/cli). Check for a working WebGL 2 context with `npm run doctor`. The Three.js encoder uses a software graphics context in an offline headless page. On older systems choose a small frame size first. Editing in the browser requires WebGL 2. Only the 127.0.0.1 interface is used by Studio. Quit using Ctrl+C.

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
| BLENDER_PATH | Existing Blender executable, preferably Blender 4.5 LTS |
| MOTION_SHOTCRAFT_ARCHIVE | Local tar.gz of the pinned Video Shotcraft revision. The same hash check applies |

If browser setup fails, launch Chrome once, verify your OS dependencies and set CHROME_PATH. If a hash check fails, stop and use a verified distribution. Never disable Gatekeeper. Existing system Blender is reused. Otherwise the installer verifies the official archive, mounts the macOS image read-only and checks signatures before and after copying. No administrator account is needed for the project’s own files.

If a process is interrupted, confirm it has stopped and check recent exports before removing an abandoned .motion/render.lock. A single checkout runs one export at a time. A new export never overwrites an old video. Separate checkouts have independent settings and histories. Back up projects, exports and .motion/active.json before removing a checkout. The software does not register background jobs or alter global chat-client configuration.
