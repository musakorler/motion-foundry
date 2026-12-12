# Using the Motion Foundry public preview

**13 December 2026 · English summary**

The [public preview license](../../LICENSE.md) sets the permissions for the original software. The Turkish guides cover [usage](terms.tr.md), [data handling and deletion](privacy.tr.md) and [decisions before commercial sales](release.tr.md).

## What you can do

Individuals and organizations can download, install, run and customize Motion Foundry locally to design scenes and create their own videos. The local Studio workflow has no Motion Foundry account or payment step. Separate services and tools can have their own fees or restrictions.

The preview grants no additional permission to redistribute, repackage, sublicense or resell the software, including modified versions, or offer it to others as a hosted service. Viewing and forking rights under [GitHub's terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users) remain intact. Commercial licensing beyond this scope is undecided.

You retain your existing rights in your material. Check permissions for assets, engines and intended distribution before publishing a video or delivering editable files. Review the [component notices](../notices.md), including [Remotion's licensing](https://www.remotion.dev/license). Installing an engine does not purchase a license.

## Before sharing a video or model

1. Confirm authority to convert the drawing, use the assets, share material with an assistant and publish the result. These may be separate permissions. Work on a copy with only the necessary building outline. Remove names, addresses, signatures, confidential details and unnecessary location data.
2. Treat a footprint extruded into a building mass as an illustration. Verify units, scale, orientation and heights with the project team. Do not rely on this model for construction, quantities, engineering calculations, energy performance, permitting or certification.
3. Avoid impersonation, misleading claims and unauthorized disclosures. Label illustrative models and hypothetical results. Verify factual claims at the source. Watch the full video with sound, check the cover and obtain publication approval even for scheduled renders. Technical checks cannot establish accuracy, permissions or audience response.

## Where data goes

Studio listens on your computer at `127.0.0.1:4318` by default. Use a trusted account and keep the local server off public networks.

| Action | Data involved |
| --- | --- |
| Save a profile or plan a series | `projects/<id>.json` includes brand text, settings and creative memory. Saving the same ID replaces that profile. `projects/series/queue.json` may contain source links. |
| Render and review | `exports/<take>/` contains the MP4, cover, project and report files with the full profile, and optional ratings and notes. Share only reviewed files. |
| Use [Stories](../stories.md) | Your local Studio server stores selected artwork, original clips including audio and metadata, names and notes in `projects/worlds/`. Revisions live in `projects/stories/` and renders in `exports/`. A `.mfstory.json` backup includes all assets, even unused ones. Removing a world prevents re-rendering dependent episodes. Review all copies before removal. Assistant queries can expose metadata, notes and text but omit raw media bytes. |
| Use CAD in the browser | The `/cad` page reads the selected DXF and builds the GLB in the browser. MP4 rendering sends the centered outline, floor count and height settings to the local server. The normalized model remains in `exports/<take>/model.mfplan.json`. Dimensions and shape may identify a building. |
| Use chat or an MCP client | Uploaded files and pasted text reach the chosen provider. An assistant can access profile memory, planning data, recent export paths and feedback, save changes and start renders. CAD points passed through MCP are visible to the client. The client may forward inputs and results to a remote model. |
| Install or enable tools | GitHub, npm and other download servers receive connection information. See [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Full setup normally creates project-local assistant settings containing local paths. To skip this step after installing dependencies, run `npm run setup -- --full --no-connect`. Existing connections remain in place. |

Studio keeps its language preference in browser storage under `mf.lang`. Downloaded profile JSON includes creative memory. Local state, tools and temporary render files use `.motion/`. Sync clients, backups, terminals, assistants and public issue reports may create additional copies. Keep secrets out of profiles and use synthetic examples for bug reports.

## Removing a project

Stop any scheduled job, wait for renders to finish and close Studio. Preserve records you need to keep. Remove the relevant profile, queue entry, exports, CAD files and downloaded copies. Profile and output records have no automatic expiry. Removing past exports may affect repeat detection. Clear local site data if needed. Disable unused assistant connections without disturbing other tools. Manage backups, cloud sync, Git history and chat records separately.

This summary describes the preview's technical behavior. A formal controller notice, verified private contact, commercial terms, support commitments and any applicable sales or refund processes remain open decisions. Direct personal data requests privately to the responsible organization. Avoid posting identifying information on GitHub.
