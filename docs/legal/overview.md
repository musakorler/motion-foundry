# Using Motion Foundry

**1.9.0 · 30 December 2026 · English summary**

The [public preview license](../../LICENSE.md) sets the permissions for the original software. The Turkish guides cover [usage](terms.tr.md), [data handling and deletion](privacy.tr.md) and [decisions before commercial sales](release.tr.md).

## Recordings and notebooks

Studio caches up to twelve uploaded mono WAV files in memory for 30 minutes after the last upload. A private temporary folder holds the selected recordings during a mix. A clean server shutdown removes them. A crash can leave files behind. CLI imports persist in `.motion/finish-audio`. Review copies of captions in MP4, SRT, WebVTT and the render report before sharing or deleting files.

A [GPU notebook](../cloud.md) includes the selected prompt and settings. Encoding is reversible. Review sensitive information, provider access, cost and retention before taking that file to another environment.

## Single-file Start editor

The local preview permissions also cover [the browser editor](../first.md). The standalone HTML and the ZIP’s START.html are identical. Editing, music and recording run in the browser, without a microphone, analytics or server. Project downloads contain your text and a processed copy of your image. Save before closing the tab and check your download folder and any synced copies before sharing or deleting. Storyboard planning in the single-file editor is local. Cloud video generation requires Studio. External links open only when selected. Browser encoding depends on platform support.

## What you can do

Individuals and organizations can download, install, run and customize Motion Foundry locally to design scenes and create their own videos. The local Studio workflow has no Motion Foundry account or payment step. Separate services and tools can have their own fees or restrictions.

The preview grants no additional permission to redistribute, repackage, sublicense or resell the software, including modified versions, or offer it to others as a hosted service. Viewing and forking rights under [GitHub's terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users) remain intact. Commercial licensing beyond this scope is undecided.

You retain your existing rights in your material. Check permissions for assets, engines and intended distribution before publishing a video or delivering editable files. Review the [component notices](../notices.md), including [Remotion's licensing](https://www.remotion.dev/license). Installing an engine does not purchase a license.

## Choose how to create

Type your idea and use **Direct a scene** or **Edit a video** to keep production on your computer. **Preview plan** sends your text to the local server for rule-based interpretation. It can initialize a demo world. It makes no paid generation request.

- **Dictate** asks before starting [browser speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition). Your browser may send microphone audio to a remote speech service even when AI generation is disabled. Studio adds the transcript to your text field without recording its own audio file. Operating system dictation has separate settings.
- **Generate with AI** first prepares a local storyboard. See the [provider guide](../providers.md). Paid generation requires your own key for the selected provider. Check [Google’s terms](https://aistudio.google.com/docs/terms) for Gemini Omni, including eligibility for developers aged 18 or older working for professional or business purposes, regions and restrictions on apps likely to be accessed by minors. For Wan 2.6, check [fal’s terms](https://fal.ai/legal/terms-of-service), including age of majority and eligibility for end users.
- **Test access** sends the model identifier and selected credential to Google or fal for a metadata check. It excludes the storyboard and images. A successful check cannot verify billing, quota or permission to generate video. Use the local session key field on a trusted computer or set `MOTION_GEMINI_KEY` or `MOTION_FAL_KEY` at launch. A key entered in the browser travels to the local server for the selected request. Avoid saving it in your browser, project, prompt or issue. Close the tab and stop Studio to end your session. Remove any environment key before relaunching.
- Inspect each shot, shared directions, selected reference frames, number of **paid requests** and total requested seconds before approving the batch. Confirm your right to share the material. Each new shot sends its text and video settings to the selected provider and may incur a separate fee. Check [Google rates](https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash) or [fal rates](https://fal.ai/models/wan/v2.6/text-to-video). Studio submits shots in sequence without automatic retries. Check account usage before resubmitting after any failure. Local assembly uses previously verified clips without a new generation request.
- **Google** receives up to six selected PNG references per shot, which can include the first frame of a video. Up to six images may be preselected in a world. The same selection applies to every new shot. The source clip and its audio stay local. To opt out of [interaction storage](https://aistudio.google.com/docs/interactions-overview#data-storage-retention), Studio requests inline output with `store: false`. Google’s other logging and retention practices may still apply.
- **Seedance 2.0 via fal** receives your reviewed prompt, settings, and selected PNG images. The performance command includes the complete original brief and visual directions. Keep unrelated or sensitive content out. A cloud draft stays local until paid approval. The CLI stores a short-lived approval digest and expiry in `.motion`. Private exports can contain your entire source text and names. See [the provider guide](../providers.md).
- **Wan 2.6 via fal** receives text and settings without reference images. Studio rounds Wan requests up to 5, 10 or 15 seconds. Extra seconds may be billable even when trimmed locally. Check the selected source resolution before approving. Wan defaults to 720p in Studio. Requesting 1080p may change the price. Local upscaling for 4K delivery makes no new provider request. Studio asks fal to omit input and output payloads from request history and expire generated media after one hour. The result is fetched from fal’s CDN. These preferences do not govern all logs, third-party processing or storage. Read [fal retention controls](https://docs.fal.ai/model-apis/model-endpoints/storage) and [privacy policy](https://fal.ai/legal/privacy-policy).
- Local episodes can reuse the same source files. Generated footage can change faces, clothing, architecture and facts even with references. Compare episodes, identify synthetic material and never use it as documentary evidence.

## Before sharing a video or model

1. Confirm authority to convert the drawing, use the assets, share material with an assistant and publish the result. These may be separate permissions. Work on a copy with only the necessary building outline. Remove names, addresses, signatures, confidential details and unnecessary location data.
2. Treat a footprint extruded into a building mass as an illustration. Verify units, scale, orientation and heights with the project team. Do not rely on this model for construction, quantities, engineering calculations, energy performance, permitting or certification.
3. Avoid impersonation, misleading claims and unauthorized disclosures. Label illustrative models and hypothetical results. Verify factual claims at the source. Watch the full video with sound, check the cover and obtain publication approval even for scheduled renders. Technical checks cannot establish accuracy, permissions or audience response.

## Where data goes

Studio listens on your computer at `127.0.0.1:4318` by default. If it is busy, the launcher picks a free local port. Use the address it prints. Use a trusted account and keep the local server off public networks.

| Action | Data involved |
| --- | --- |
| Save a profile or plan a series | `projects/<id>.json` includes brand text, settings and creative memory. Saving the same ID replaces that profile. `projects/series/queue.json` may contain source links. |
| Open a scene plan | Opening the editor from a plan saves an episode. Its name can use the quoted title or up to the first 70 characters of the prompt. Also inspect text layers and backups. |
| Edit a video or convert a delivery | Edit settings and title pass through browser session storage as `mf.filmPlan`, removed on read. On export the full selected video is copied to the local server under `.motion/clip-*`, even for a short trim. Processing uses `.motion/finish-*`. The original remains in place. Each delivery creates its own folder under `exports/` with an MP4, MOV or WebM and `report.json` containing settings, title and technical results. |
| Generate a clip with Gemini Omni or Wan | Staging uses `.motion/omni-*` or `.motion/wan-*`. A successful export contains an MP4 and `report.json` with delivery ID, model, synthetic flag, technical results and SHA-256 hashes of the prompt, references and video. The report omits raw prompt text, images and keys. Hashes can link identical inputs. The video itself may identify people or places. |
| Assemble verified clips | Local staging uses `exports/.assembly-*`. The new video and report contain the edit and technical details. The report lists source export IDs, hashes and shot settings. The source deliveries remain on disk. |
| Render motion graphics and review | `exports/<take>/` contains the MP4, cover, project and report files with the full profile, and optional ratings and notes. Share only reviewed files. |
| Use [Stories](../stories.md) | Your local Studio server stores selected artwork, original clips including audio and metadata, names and notes in `projects/worlds/`. Revisions live in `projects/stories/` and renders in `exports/`. A `.mfstory.json` backup includes all assets, even unused ones. Removing a world prevents re-rendering dependent episodes. Review all copies before removal. Assistant queries can expose metadata, notes and text but omit raw media bytes. |
| Use CAD in the browser | The `/cad` page reads the selected DXF and builds the GLB in the browser. MP4 rendering sends the centered outline, floor count and height settings to the local server. The normalized model remains in `exports/<take>/model.mfplan.json`. Dimensions and shape may identify a building. |
| Use chat or an MCP client | Uploaded files and pasted text reach the chosen provider. An assistant can access profile memory, planning data, recent export paths and feedback, save changes and start renders. CAD points passed through MCP are visible to the client. The client may forward inputs and results to a remote model. |
| Install or enable tools | GitHub, npm and other download servers receive connection information. See [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Full setup normally creates project-local assistant settings containing local paths. To skip this step after installing dependencies, run `npm run setup -- --full --no-connect`. Existing connections remain in place. |

The optional [assistant installer](../assistants.md) writes a personal skill and user-scoped local MCP entry for the selected host, prepares a persistent working directory and keeps a short verification sample. Local projects in that assistant can share this installation. Multiple assistants connected by the same OS user can access the same media history. Keep different clients’ confidential work in separate workspaces. See the guide for locations and removal. This installation does not authenticate a chat account or activate cloud video services.

Studio keeps its language preference in browser storage under `mf.lang`. Downloaded profile JSON includes creative memory. Local state, tools and temporary render files use `.motion/`. Video editing and generation normally clean temporary copies on completion. Check for leftovers after an interruption. Sync clients, backups, terminals, assistants and public issue reports may create additional copies. Keep secrets out of profiles and use synthetic examples for bug reports.

## Removing a project

Stop any scheduled job, wait for renders to finish and close Studio. Preserve records you need to keep. Remove the relevant profile, queue entry, episode and world revisions, exports, temporary files, CAD files and downloaded copies. Profile and output records have no automatic expiry. Removing past exports may affect repeat detection. Clear local site data if needed. Disable unused assistant connections without disturbing other tools. Manage backups, cloud sync, Git history, provider logs and chat records separately.

This summary describes the preview's technical behavior. A formal controller notice, verified private contact, commercial terms, support commitments and any applicable sales or refund processes remain open decisions. Direct personal data requests privately to the responsible organization. Avoid posting identifying information on GitHub.

## Optional local production tools

Local preflight reads service and node metadata from ComfyUI on IPv4 loopback without sending the brief. A requested local generation sends a prompt to the configured local instance, where output PNGs and history may persist. Trust and review that instance and its extensions. The optional CLI download contacts Hugging Face for selected weights. Review their terms before use. Speech, rig data and render reports stay in local exports. Actor renders attempt local Apple Vision sampling on supported Macs. Samples are temporary. Reports retain measurements. Use only authorized assets. [Storage and limitations](../local-production.md#local-production).

## Voice files and chat hosts

[Optional speech tools](../speech.md) run host-configured executables on local temporary copies of your audio or script. Trust and review those binaries independently. Studio returns a preview to the browser. CLI and MCP retain WAV drafts and synthetic markers in `.motion/finish-audio`. Saved mixes and captions remain under exports.

There is no bundled speech synthesis. Use authorized recordings only. The WAV file contains the spoken words, and caption files contain readable text. Review `exports`, downloads, backups and assistant history separately. The host may retain prompts and tool results under its own policies. [Antigravity setup](../antigravity.md) is optional and changes user-scoped settings. See [MCP review](../mcp-discovery.md).
