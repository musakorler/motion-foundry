"""Build an editable coastal pavilion with a native Cycles timeline.

Run in a fresh Blender background process with -- settings.json outputDir.
The optional previewFrame is one-based. No linked libraries or scripts are
needed when subsequently opening the saved scene.
"""

import json
import math
from pathlib import Path
from random import Random
import sys

import bpy
import _cycles
from mathutils import Vector


config, destination = sys.argv[sys.argv.index("--") + 1:]
settings = json.loads(Path(config).read_text(encoding="utf-8"))
stage = Path(destination)
stage.mkdir(parents=True, exist_ok=True)
blend = stage / "scene.blend"
preview = stage / "preview.png"


def option(name, default, low, high):
    value = settings.get(name, default)
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f"Invalid {name}")
    return value


width = option("width", 1920, 320, 3840)
height = option("height", 1080, 320, 3840)
fps = option("fps", 24, 1, 60)
duration = option("duration", 8, 1, 120)
frames = fps * duration
sample = option("previewFrame", 0, 0, frames)
rng = Random(option("seed", 42, 1, 999999))
if width * height > 8294400 or frames < 2:
    raise ValueError("Unsupported image or timeline size")
if blend.exists() or (sample and preview.exists()):
    raise FileExistsError("Use a fresh pavilion output directory")
if not bpy.app.background:
    raise RuntimeError("Use an isolated background process")

sin, cos, pi = math.sin, math.cos, math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Quiet tide | Pavilion"
scene.render.engine = "CYCLES"
scene.cycles.samples = option("samples", 32, 1, 512)
# Distribution builds may omit the CPU denoiser.
scene.cycles.use_denoising = getattr(_cycles, "with_openimagedenoise", True)
scene.cycles.max_bounces = 5
scene.cycles.sample_clamp_indirect = 4
scene.render.resolution_x = width
scene.render.resolution_y = height
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.filepath = "//frames/pavilion-"
scene.render.fps = fps
scene.frame_start, scene.frame_end = 1, frames
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = -1.6


def group(label):
    collection = bpy.data.collections.new(label)
    scene.collection.children.link(collection)
    return collection


architecture = group("01 | Limestone gallery")
detail = group("02 | Joinery and screens")
shore = group("03 | Shoreline")
sea = group("04 | Tidal surface")
rig = group("05 | Sun and camera")


def link(collection, name, data, xyz):
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    obj.location = xyz
    return obj


def node(tree, kind, x, y):
    item = tree.nodes.new(kind)
    item.location = (x, y)
    return item


def material(name, color, roughness=.55, metal=0):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    mat.diffuse_color = (*color, 1)
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metal
    return mat


def surface(name, dark, light, scale, relief, roughness=.68):
    mat = material(name, light, roughness)
    tree = mat.node_tree
    coords = node(tree, "ShaderNodeTexCoord", -900, 80)
    noise = node(tree, "ShaderNodeTexNoise", -680, 80)
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 5
    tree.links.new(coords.outputs["Object"], noise.inputs["Vector"])
    ramp = node(tree, "ShaderNodeValToRGB", -450, 180)
    ramp.color_ramp.elements[0].color = (*dark, 1)
    ramp.color_ramp.elements[1].color = (*light, 1)
    tree.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    shader = tree.nodes["Principled BSDF"]
    tree.links.new(ramp.outputs[0], shader.inputs["Base Color"])
    bump = node(tree, "ShaderNodeBump", -400, -100)
    bump.inputs["Distance"].default_value = relief
    bump.inputs["Strength"].default_value = .35
    tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    return mat


stone = surface("Warm board-cast concrete", (.31, .23, .155), (.76, .67, .53), 5, .012)
paving = surface("Honed limestone", (.22, .17, .12), (.66, .52, .38), 2.5, .009, .37)
basalt = surface("Tidal basalt", (.018, .024, .025), (.15, .148, .14), 4, .04)
cedar = surface("Oiled cedar", (.07, .023, .01), (.43, .16, .045), 8, .007)
brass = material("Brushed bronze", (.44, .20, .072), .34, .82)
green = surface("Cypress", (.008, .019, .014), (.093, .128, .058), 5, .22)


def mesh(collection, label, verts, faces, mat, xyz=(0, 0, 0), bevel=0, smooth=False):
    data = bpy.data.meshes.new(label)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    data.update()
    if smooth:
        for poly in data.polygons:
            poly.use_smooth = True
    obj = link(collection, label, data, xyz)
    if bevel:
        rounding = obj.modifiers.new("Edge chamfer", "BEVEL")
        rounding.width = bevel
        rounding.segments = 3
        rounding.harden_normals = True
    return obj


def box(label, xyz, size, mat, bevel=.018, collection=architecture):
    x, y, z = (v / 2 for v in size)
    verts = [(a, b, c) for c in (-z, z) for a, b in ((-x, -y), (x, -y), (x, y), (-x, y))]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i+1)%4, (i+1)%4+4, i+4) for i in range(4)]
    return mesh(collection, label, verts, faces, mat, xyz, bevel)


def repeat(obj, amount, offset):
    mod = obj.modifiers.new("Module spacing", "ARRAY")
    mod.use_relative_offset = False
    mod.use_constant_offset = True
    mod.constant_offset_displace = offset
    mod.count = amount


# Vaults are extruded from a continuous arch profile. Repeated bays and piers
# remain editable through their Array modifiers, with no destructive booleans.
def arcade(y):
    radius, spring, top, depth = 1.5, 3.18, 5.2, .44
    steps = 64
    verts, faces = [], []
    for i in range(steps + 1):
        angle = pi * i / steps
        x, bottom = -radius * cos(angle), spring + radius * sin(angle)
        verts.extend([(x, -depth, bottom), (x, depth, bottom), (x, depth, top), (x, -depth, top)])
        if i:
            a = 4 * (i-1)
            for j in range(4):
                b, c = a + j, a + (j+1)%4
                faces.append((b, c, c+4, b+4))
    a = steps * 4
    faces.extend([(3, 2, 1, 0), (a, a+1, a+2, a+3)])
    arch = mesh(architecture, "Vault", verts, faces, stone, (-7.2, y, 0), .014)
    repeat(arch, 5, (3.6, 0, 0))
    pier = box("Pier", (-9, y, 3), (.6, depth*2, 4.4), stone, .018)
    repeat(pier, 6, (3.6, 0, 0))
    for z in (1.1, 5.11):
        band = box("Bronze inlay", (-9, y, z), (.608, depth*2+.008, .028), brass, .004, detail)
        repeat(band, 6, (3.6, 0, 0))


arcade(-1.7)
arcade(1.7)
box("Breakwater", (0, 0, .14), (19.8, 6.1, .64), basalt)
box("Gallery deck", (0, 0, .63), (20.6, 6.6, .34), paving, .028)
box("Cornice shadow line", (0, 0, 5.26), (18.52, 4.16, .12), brass)
box("Cantilevered canopy", (0, 0, 5.42), (19.48, 5.18, .20), stone, .028)
repeat(box("Cedar soffit", (-9.15, 0, 5.135), (.085, 2.48, .12), cedar, .008, detail), 123, (.15, 0, 0))
repeat(box("Sun screen", (8.87, -1.13, 3), (.19, .054, 4.4), cedar, .008, detail), 16, (0, .15, 0))
for i in range(5):
    box("Landing", (5.6, -3.5-.41*i, .23-.086*i), (6.4, .41, .804-.172*i), paving)
for x in (-7.2, 3.6):
    for dx in (-.92, .92):
        box("Bench support", (x+dx, -.15, .99), (.18, .56, .38), stone, .012, detail)
    repeat(box("Bench slat", (x, -.4, 1.22), (2.6, .074, .08), cedar, .009, detail), 6, (0, .104, 0))
box("Garden wall", (12, 1, .32), (5.5, 6.4, 1.25), stone)
box("Garden bed", (12, 1, .97), (5.15, 6, .085), basalt)


def cypress(x, y, height):
    rings, sides = 45, 32
    verts, faces = [], []
    for j in range(rings+1):
        t = j / rings
        spread = height*.077 * (sin(pi * t**.64) ** .48 + .035)
        for i in range(sides):
            a = 2*pi*i/sides
            r = spread * rng.uniform(.78, 1.17)
            verts.append((r*cos(a), r*sin(a), height * (.08 + .92*t + rng.uniform(-.012, .012))))
            if j:
                b, c = (j-1)*sides + i, (j-1)*sides + (i+1)%sides
                faces.append((b, c, c+sides, b+sides))
    mesh(shore, "Italian cypress", verts, faces, green, (x, y, 1), smooth=True)
    box("Trunk", (x, y, 1.5), (.18, .18, 1), cedar, .075, shore)


for xyz in [(10.25, -.32, 5.4), (11.28, 1.2, 6.9), (12.2, -.7, 4.2),
            (12.98, .85, 5.85), (13.8, 2, 4.7)]:
    cypress(*xyz)

# Seeded overlapping headlands, with a progressively stronger haze tint.
def island(x, y, span, height, color):
    mat = material("Marine haze", color)
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Emission Color"].default_value = (*color, 1)
    shader.inputs["Emission Strength"].default_value = 1
    n = 220
    verts, faces = [], []
    for i in range(n + 1):
        u = i / n
        h = height * (sin(pi*u)**.8) * (.77+.12*sin(13*u)+.085*sin(41*u)+.04*sin(94*u)+rng.uniform(-.025, .025))
        for depth, level in [(0, -1), (.09, .58*h), (.22, h), (.29, h*.66)]:
            verts.append(((u-.5)*span, span*(depth+.009*sin(25*u)), level))
        if i:
            for j in range(3):
                a = (i-1)*4+j
                faces.append((a, a+4, a+5, a+1))
    mesh(shore, "Headland", verts, faces, mat, (x, y, 0), smooth=True)


island(-312, 153, 365, 23, (.52, .43, .39))
island(26, 162, 288, 26, (.39, .37, .36))
island(38, 78, 164, 12, (.16, .21, .21))
island(-155, 58, 197, 9, (.22, .24, .23))

# Displace a near-field grid with two travelling waves. Two shape keys per
# direction store the sine and cosine basis, and the animation lives in curves.
water = material("Lagoon | Wind ripples", (.008, .071, .073), .062)
tree = water.node_tree
shader = tree.nodes["Principled BSDF"]
shader.inputs["IOR"].default_value = 1.333
coord = node(tree, "ShaderNodeTexCoord", -1000, 100)
stretch = node(tree, "ShaderNodeVectorMath", -790, 100)
stretch.operation = "MULTIPLY"
stretch.inputs[1].default_value = (1.6, 6, 1)
tree.links.new(coord.outputs["Object"], stretch.inputs[0])
noise = node(tree, "ShaderNodeTexNoise", -570, 100)
noise.noise_dimensions = "4D"
noise.inputs["Scale"].default_value = 1.3
noise.inputs["Detail"].default_value = 2.3
tree.links.new(stretch.outputs[0], noise.inputs["Vector"])
bump = node(tree, "ShaderNodeBump", -320, 100)
bump.inputs["Distance"].default_value = .018
bump.inputs["Strength"].default_value = .38
tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
tree.links.new(bump.outputs[0], shader.inputs["Normal"])
for frame in (1, frames):
    noise.inputs["W"].default_value = (frame-1)/fps * .24
    noise.inputs["W"].keyframe_insert("default_value", frame=frame)
nx, ny = 176, 224
verts = [(44*(i/nx-.5), 44*(j/ny-.5)-8, 0) for j in range(ny+1) for i in range(nx+1)]
faces = []
for j in range(ny):
    for i in range(nx):
        a = j * (nx+1) + i
        faces.append((a, a+1, a+nx+2, a+nx+1))
waves = mesh(sea, "Animated swell", verts, faces, water, smooth=True)
waves.shape_key_add(name="Calm")
for name, kx, ky, amplitude, speed in (("Tide", .41, 2.2, .022, 1.5), ("Wake", -1.38, 3.7, .011, 2.35)):
    for func, weight in ((sin, cos), (cos, sin)):
        key = waves.shape_key_add(name=name+" | "+func.__name__)
        key.slider_min = -1
        for point, (x, y, _) in zip(key.data, verts):
            fade = max(0, min(1, (22-abs(x))/4, (22-abs(y+8))/4))
            point.co.z = fade * amplitude * func(x*kx + y*ky)
        for frame in [*range(1, frames, max(1, fps//4)), frames]:
            key.value = weight(speed * (frame-1)/fps)
            key.keyframe_insert("value", frame=frame)
box("Beyond the cove", (0, 0, -.095), (2200, 2200, .1), water, 0, sea)


# Nishita computes the sky and solar disc together, so both are also present
# in reflections. Keep the entire lighting setup internal to the blend.
scene.world = bpy.data.worlds.new("Amber hour")
if scene.world.node_tree is None:
    scene.world.use_nodes = True
world = scene.world.node_tree
sky = node(world, "ShaderNodeTexSky", -340, 80)
sky.sky_type = "SINGLE_SCATTERING" if bpy.app.version >= (5, 0, 0) else "NISHITA"
sky.sun_elevation = math.radians(4)
sky.sun_rotation = math.radians(-45)
sky.sun_size = math.radians(1.25)
if hasattr(sky, "aerosol_density"):
    sky.aerosol_density = 3.2
else:
    sky.dust_density = 3.2
world.links.new(sky.outputs[0], world.nodes["Background"].inputs[0])

target = link(rig, "Focus | Colonnade", None, (.7, 0, 2.46))
target.empty_display_type = "SPHERE"
target.empty_display_size = .17
camera = link(rig, "Camera | Slow approach", bpy.data.cameras.new("Pavilion lens"), (0, 0, 0))
scene.camera = camera
camera.data.lens = 28
camera.data.clip_end = 2000
camera.data.passepartout_alpha = 1
camera.data.sensor_fit = "HORIZONTAL"
aim = camera.constraints.new("TRACK_TO")
aim.target, aim.track_axis, aim.up_axis = target, "TRACK_NEGATIVE_Z", "UP_Y"
for frame, xyz in ((1, (14, -24, 2.1)), (frames, (6, -21.8, 1.44))):
    camera.location = xyz
    camera.keyframe_insert("location", frame=frame)

# Blender 5 stores compositing in an explicit node group. Keep the older
# scene-owned tree for 4.5 LTS, including the Intel Mac installer.
if hasattr(scene, "compositing_node_group"):
    compositor = bpy.data.node_groups.new("Pavilion glow", "CompositorNodeTree")
    scene.compositing_node_group = compositor
    compositor.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    layers = node(compositor, "CompositorNodeRLayers", -190, 80)
    composite = node(compositor, "NodeGroupOutput", 400, 80)
else:
    scene.use_nodes = True
    compositor = scene.node_tree
    layers = compositor.nodes["Render Layers"]
    composite = compositor.nodes["Composite"]
    layers.location, composite.location = (-190, 80), (400, 80)
glow = node(compositor, "CompositorNodeGlare", 100, 80)
if glow.inputs.get("Type") is not None:
    glow.inputs["Type"].default_value = "Fog Glow"
    glow.inputs["Quality"].default_value = "High"
else:
    glow.glare_type = "FOG_GLOW"
    glow.quality = "HIGH"
if glow.inputs.get("Strength") is not None:
    glow.inputs["Threshold"].default_value = 3
    glow.inputs["Strength"].default_value = .025
else:
    glow.threshold = 3
    glow.mix = -.975
compositor.links.new(layers.outputs["Image"], glow.inputs["Image"])
compositor.links.new(glow.outputs["Image"], composite.inputs["Image"])

for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
        area.spaces.active.shading.color_type = "MATERIAL"
        area.spaces.active.overlay.show_overlays = False
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(blend.absolute()), copy=True, compress=True)
if sample:
    scene.frame_set(sample)
    scene.render.filepath = str(preview.absolute())
    bpy.ops.render.render(write_still=True)
