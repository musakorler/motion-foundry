# Your first Motion Foundry video

[Türkçe](first.tr.md) · [Download the v0.4.0 ZIP](https://github.com/musakorler/motion-foundry/releases/download/v0.4.0/Motion-Foundry-v0.4.0.zip)

Send the ZIP link above to a friend. Base setup covers both examples. Try them without an account, a paid key or footage of your own.

## 1. Open the studio

Extract the whole ZIP to a writable local folder outside cloud sync. Open `START.html`. First-time setup requires internet access.

| System | Base setup | Next time |
| --- | --- | --- |
| Mac | Double-click `Quickstart.command`. | `Studio.command` |
| Windows | Double-click `Quickstart.cmd`. | `Studio.cmd` |
| Linux | Open a terminal in that folder and run `sh Install.command --base`. | `sh Studio.command` |

To use Terminal on Mac, type `cd` and a space, drag in the folder and press Return. Run `sh Install.command --base`. If security settings block setup, see [installation help](setup.md).

Keep the terminal open. If the browser stays closed, [open your local studio](http://127.0.0.1:4318/) or use the address printed in the terminal. Click **EN** if shown. Use the sample arrows to choose **Kepler** animation or **Yellowstone** wildlife footage, then click its image.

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
bash -c 'read -rsp "Google API key: " MOTION_GEMINI_KEY && export MOTION_GEMINI_KEY && exec sh Studio.command'
```

**Windows PowerShell**

```powershell
& {
    $env:MOTION_GEMINI_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Google API key' -AsSecureString)).Password
    try { .\Studio.cmd } finally { Remove-Item Env:MOTION_GEMINI_KEY -ErrorAction SilentlyContinue }
}
```

Choose **Generate with AI → Preview plan** and inspect the text and selected frames. Approve only material you have permission to send. Each approved request sends the text and up to six reference frames to Google and may incur charges. Studio requests a 3–15 second 720p MP4. Check generated footage for changes in identity and factual errors. If a request fails, check account activity before trying again. Stop Studio and close the terminal when finished.

</details>

[Cinematography](cinema.md) · [Handbook](handbook.md) · [Privacy and terms](legal/overview.md)
