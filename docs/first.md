# Your first Motion Foundry video

[Türkçe](first.tr.md) · [Download one file](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry.html) · [Download Studio ZIP](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry-v0.5.0.zip)

## Try it without installing Studio

Send a friend the **[Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry.html)** link. No account, terminal or extra software is required.

1. Open the downloaded file in a current desktop Chrome or Safari browser. If you extracted the ZIP, open the same editor in `START.html`.
2. Select Kepler or use a PNG, JPEG or WebP image you have permission to use. Change the title and motion. Pick a frame shape and a duration from 3 to 15 seconds, then play the preview.
3. Select **Create video**. Leave the tab in front until recording finishes. Select **Download video** to save an MP4 or WebM depending on browser support.
4. Before closing the tab, select **Save project** to keep an editable copy. The file includes your image. After installing Studio, choose **Stories → Open** to import it.

If recording is unavailable, try another current desktop browser or open your saved project in Studio. Follow the steps below for editing your own footage, directing a series, CAD or HyperFrames.

## 1. Run Studio locally

[Download Studio](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry-v0.5.0.zip) and extract the entire ZIP into a writable local folder outside cloud sync. Open `SETUP.html` for the offline instructions. Initial setup requires internet access. Install [Node.js 24 LTS](https://nodejs.org/en/download) with npm.

| System | Open a terminal in the folder containing `SETUP.html` |
| --- | --- |
| Mac | Open Terminal. Type `cd` followed by a space. Drag the folder from Finder into the terminal and press Return. |
| Windows | Open the folder in File Explorer. Type `cmd` in its address bar and press Enter. |
| Linux | Right-click inside the folder and choose the option to open a terminal. |

Run the same command for first setup and future launches.

```sh
node scripts/launch.mjs
```

The first run downloads dependencies and runs tests. Keep the terminal open. If your browser does not open, copy the exact address printed in the terminal. The port can differ from 4318. Click **EN** if shown. Use the arrows to choose Kepler or Yellowstone, then click the sample image.

**If you saw a macOS security warning**, dismiss it. This preview is distributed as source code without a signed Mac app. Opening `.command` files is unnecessary. Keep system protections enabled and run only trusted code. [Installation and recovery](setup.md)

## 2. Try two prompts with the same cast

On the home screen, select **Direct a scene → World or episode → Kepler**. Type the following into **Write or dictate your idea**. **Dictate** needs microphone permission. Your browser may process audio online. Check the transcript and quotation marks.

> Move Mira slowly to the right. 8 seconds, landscape with music. Title “Another signal”.

Choose **Preview plan → Open scene**. Play the timeline, then **Save**. Click the Motion Foundry logo to return home. Under **World or episode**, choose the saved **↳ Another signal** entry.

> Piko should rise. 6 seconds, landscape. Title “Skyward”.

Preview the plan again, open the scene and save. In **Episodes → Compare continuity**, compare the two entries. Look for **Same world verified** and the shared Kepler, Mira and Piko sources. Check the episode number, framing and visibility by eye.

Local directions move existing artwork. The editor cannot draw new subjects. Use **Create my world** to add your own cast. [Stories guide](stories.md)

## 3. Cut a shot and get your video

On the lower part of the home screen choose **Edit footage → Choose video** and open `examples/winter/plain.mp4`. Set In to 1 and Out to 5. Choose 1×, the **Doc** look, 16:9, 720 and MP4. Use **Export → Watch export** to check the four-second silent clip. [Editing your own footage](film.md)

For animation, choose a format in **Stories** and click **Export**. Try MP4 for viewing, WebM for the web or MOV ProRes for editing. Download from **Exports**. Files remain in the `exports/` folder. Once rendering finishes, save your work and press **Ctrl+C** in the terminal to stop.

<details>
<summary>Connect Google for optional paid video generation</summary>

Review [Google API eligibility](https://aistudio.google.com/docs/terms) for professional developers aged 18 or older in supported regions. Check [model access](https://aistudio.google.com/docs/omni) and [pricing](https://ai.google.dev/gemini-api/docs/pricing). Enter your [Google AI Studio](https://aistudio.google.com/apikey) key only at the hidden terminal prompt. Keep it out of project files, chats and the idea field.

Finish installation and stop Studio. Open a fresh terminal in the installation folder. The following commands set `MOTION_GEMINI_KEY` for this session and start Studio.

**Mac or Linux with Bash**

```sh
bash -c 'read -rsp "Google API key: " MOTION_GEMINI_KEY && export MOTION_GEMINI_KEY && exec node src/cli.js studio'
```

**Windows PowerShell**

```powershell
& {
    $env:MOTION_GEMINI_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Google API key' -AsSecureString)).Password
    try { node src/cli.js studio } finally { Remove-Item Env:MOTION_GEMINI_KEY -ErrorAction SilentlyContinue }
}
```

Choose **Generate with AI → Preview plan** and inspect the text and selected frames. Approve only material you have permission to send. Each approved request sends the text and up to six reference frames to Google and may incur charges. Studio requests a 3–15 second 720p MP4. Check generated footage for changes in identity and factual errors. If a request fails, check account activity before trying again. Stop Studio and close the terminal when finished.

</details>

[Cinematography](cinema.md) · [Handbook](handbook.md) · [Privacy and terms](legal/overview.md)
