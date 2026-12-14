# From a CAD plan to a building mass

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[Türkçe](cad.tr.md) · [Handbook](handbook.md) · [Synthetic DXF](../examples/footprint.dxf) · [Experimental ZWCAD command](../adapters/zwcad/MFEXPORT.lsp)

Open **CAD ↗** in Studio. The sample is a 20 × 14 m L shape with an 8 × 6 m recess. Its footprint is 232 m². Four 3.2 m storeys make a 12.8 m building. Press **Play** or scrub the timeline to inspect the model. Try five storeys and check that the total becomes 16 m. **Load example** resets the sample.

![CAD preview of the included synthetic plan in the Turkish interface](cad.png)

## Bring your own outline

Use a private copy of a drawing that you have permission to convert. Keep drawings, coordinates, models and customer data out of public repositories, issue reports and unapproved chat services.

1. Verify scale against a known dimension. In model space, prepare one closed, straight-edged lightweight polyline with 3–512 distinct vertices, zero width, thickness and elevation, oriented along world +Z. Set its closed flag without repeating the first vertex. Use a single exterior without holes.
2. **Optional ZWCAD route.** On a [LISP-capable installation](https://www.zwsoft.com/product/zwcad), review and load `adapters/zwcad/MFEXPORT.lsp` through `APPLOAD`. Run `MFEXPORT` on the Model tab and select that outline directly. Choose a new local DXF filename. The command is designed to write coordinates and units on layer `MF-OUTLINE` without editing the drawing. It requires INSUNITS 2, 4, 5 or 6. The exported DXF retains original XY coordinates. Keep it private. Only structure and record layout have been tested for the LISP command. Operation inside ZWCAD is unverified.
3. **Manual route.** Export an ASCII DXF with just the footprint on its own layer. The reader supports text DXF up to 8 MiB, with a limit of 300,000 tag pairs. DWG, blocks, XREFs, arcs, proxies, paper space, intersecting lines, multiple shapes and holes are outside this workflow.
4. **Choose file** and match **DXF layer**. Leave **Drawing unit** on INSUNITS. If the header lacks a unit, select mm, cm, m or ft explicitly. Conflicting units are rejected. Supply 1–80 storeys and a floor-to-floor height of 1–10 metres. New DXFs start with both fields empty.
5. Check X and Y extents, footprint area and total height against the project. The same outline is repeated at each level. Materials are illustrative. No construction details, walls, openings, roof, structure or services are inferred. This is a massing study. Do not rely on it for BIM, quantities, engineering, energy calculations or permitting.

## Use the results

- **Get GLB** downloads an assembled model in metres with separate levels. In Blender, choose **File → Import → glTF 2.0**. CAD X and Y become glTF X and −Z. Up is +Y. The footprint is centred around its extents. The grid, fine lines and animated gaps only appear in the preview and video.
- **Render MP4** produces a silent 6-second 1280 × 720, 24 fps study and a download link after technical checks. Look in `exports/<take>/` for the movie, cover, report and `model.mfplan.json`. Use **Choose file** to reopen that plan on the CAD page. The main profile editor handles regular motion scenes separately.
- The browser parses the DXF and builds the GLB. Video rendering sends only centred XY, metre units and floor parameters to the local server. The saved outline can still identify a building. See [data handling](legal/overview.md).

## Terminal

```sh
npm run mf -- cad examples/footprint.dxf 4 3.2
```

Arguments are the DXF path, storeys, height in metres and optional layer and unit. Reopen a saved plan using `npm run mf -- cad "model.mfplan.json"` with the actual path.

## Assistant input

The local MCP tool `render_massing` accepts a single ordered exterior ring. The last edge closes implicitly. Use only authorised vertices, explicit units and height information. Do not infer a shape from a bounding box. Unknown measurements require confirmation. The client can share inputs with its model provider. Prefer the local browser for confidential work.

```json
{
  "points": [[0,0],[20,0],[20,8],[12,8],[12,14],[0,14]],
  "units": "m",
  "floors": 4,
  "floorHeight": 3.2
}
```

This example recreates the included synthetic plan. The tool accepts data, with no direct access to a DWG path, live ZWCAD session or drawing-edit command.
