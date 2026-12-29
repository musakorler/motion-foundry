"""Build a self-contained animated Blender scene, then render its alpha pass."""

import json
import math
import sys
from pathlib import Path

import bpy
import _cycles
from mathutils import Vector

options_path, staging_path = sys.argv[sys.argv.index("--") + 1:]
settings = json.loads(Path(options_path).read_text(encoding="utf-8"))
stage = Path(staging_path)
frames = settings["duration"] * settings["fps"]
phase = settings["seed"] * 2.39996323 % math.tau
mode = settings["style"]
intensity = settings["intensity"]
tempo = {"smooth": 0.86, "kinetic": 1.5, "minimal": 0.32}[settings["motion"]]
sin, cos, tau = math.sin, math.cos, math.tau

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 10
scene.cycles.max_bounces = 3
# Distribution builds may omit the CPU denoiser.
scene.cycles.use_denoising = getattr(_cycles, "with_openimagedenoise", True)
scene.render.use_persistent_data = True
scene.render.resolution_x = scene.render.resolution_y = settings["side"]
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.fps = settings["fps"]
scene.frame_start = 1
scene.frame_end = frames
scene.render.filepath = "//frames/object-"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.render.image_settings.compression = 10
scene.view_settings.view_transform = "AgX"
scene.world = bpy.data.worlds.new("Softbox")
scene.world.color = (0.21, 0.23, 0.28)


def color(name):
    channels = bytes.fromhex(settings[name][1:])
    return tuple((x / 255) ** 2.2 for x in channels)


def mix(a, b, factor):
    return tuple(x * (1 - factor) + y * factor for x, y in zip(a, b))


def material(label, rgb, metallic, roughness):
    mat = bpy.data.materials.new(label)
    mat.diffuse_color = (*rgb, 1)
    if mat.node_tree is None:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


accent = material("Enamel", color("accent"), 0.32, 0.21)
ink = material("Porcelain", color("ink"), 0.12, 0.25)
metal = material("Titanium", mix(color("background"), color("ink"), 0.42), 0.83, 0.22)
smoke = material("Lacquer", mix(color("background"), color("accent"), 0.1), 0.55, 0.31)


def link(obj):
    scene.collection.objects.link(obj)
    return obj


def aim(obj, xyz):
    obj.location = xyz
    obj.rotation_euler = (-Vector(xyz)).to_track_quat("-Z", "Y").to_euler()


def light(name, xyz, energy, size, tint):
    light_data = bpy.data.lights.new(name, "AREA")
    light_data.energy, light_data.size, light_data.color = energy, size, tint
    aim(link(bpy.data.objects.new(name, light_data)), xyz)


light("Key", (-4, -4, 6), 820, 5, (1, 0.96, 0.9))
light("Fill", (4, -2, 2), 330, 3.5, (0.78, 0.86, 1))
light("Rim", (0, 4, 3), 1080, 3, (0.95, 0.98, 1))
light("Bounce", (-1, 2, -4), 290, 4, mix(color("accent"), (1, 1, 1), 0.47))

cam = link(bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera")))
scene.camera = cam
angle = settings["camera"]
aim(cam, {
    "front": (0, -10, 0.65),
    "isometric": (6, -8, 6.6),
    "overhead": (0, -0.25, 10),
    "dolly": (4, -9, 4),
}[angle])
cam.data.type = "PERSP" if angle == "dolly" else "ORTHO"
cam.data.ortho_scale = 4.4
cam.data.lens = 74

hub = link(bpy.data.objects.new("Turntable", None))


def finish(name, mat, parent=hub):
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def orb(name, r, mat, parent=hub):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=r)
    return finish(name, mat, parent)


def sheet(index, mat):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = finish(f"Lamella {index:02}", mat)
    obj.scale = (2.19, 2.19, 0.11)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = obj.modifiers.new("Round edges", "BEVEL")
    bevel.width = 0.046
    bevel.segments = 4
    obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


pieces = []
if mode == "orbit":
    orb("Nucleus", 0.55, accent)
    for i, mat in enumerate([ink, metal, accent, ink, metal]):
        radius = 0.85 + 0.25 * i
        bpy.ops.mesh.primitive_torus_add(
            major_segments=128, minor_segments=16, major_radius=radius,
            minor_radius=0.035 if i != 2 else 0.065,
        )
        ring = finish(f"Orbit {i + 1}", mat)
        moon = orb(f"Satellite {i + 1}", 0.09 + 0.007 * i, accent if i % 2 else ink, ring)
        moon.location.x = radius
        pieces.append(ring)
elif mode == "stack":
    for i in range(9):
        pieces.append(sheet(i, [ink, smoke, metal, smoke, accent, smoke, metal, smoke, ink][i]))
else:
    for i in range(9):
        for j in range(9):
            mat = accent if (i + j) % 5 == 0 else (metal if i % 2 else ink)
            pieces.append(orb(f"Pulse {i + 1}.{j + 1}", 0.142, mat))


def key(obj, frame, **channels):
    for name, value in channels.items():
        setattr(obj, name, value)
        obj.keyframe_insert(data_path=name, frame=frame)


# Sample the analytic motion into real keys so scrubbing the .blend needs no script.
stride = max(1, settings["fps"] // 9)
for frame in sorted(set(range(1, frames + 1, stride)) | {frames}):
    t = (frame - 1) / frames
    seconds = (frame - 1) / settings["fps"]
    u = (seconds - 0.19 * sin(seconds * math.pi)) * tempo * intensity
    a = 0.28 + 0.72 * intensity
    key(hub, frame, rotation_euler=(0.12 * sin(u), 0.09 * cos(u), phase + u * a * 0.43))
    if angle == "dolly":
        distance = 11.8 - 1.85 * t * intensity
        yaw = 0.8 * (t - 0.5) * intensity
        aim(cam, (distance * sin(yaw), -distance * cos(yaw), 3.8))
        cam.keyframe_insert(data_path="location", frame=frame)
        cam.keyframe_insert(data_path="rotation_euler", frame=frame)
    for i, obj in enumerate(pieces):
        if mode == "orbit":
            key(obj, frame, rotation_euler=(
                0.32 + 0.37 * i + 0.28 * sin(u + i),
                0.53 * cos(i * 1.3 + u),
                i * 1.08 + u * (1 if i % 2 else -1) * (0.2 + a * 0.48),
            ))
        elif mode == "stack":
            gap = 0.18 + 0.095 * a * (1 - cos(u)) / 2
            key(obj, frame, location=(0, 0, (i - 4) * gap),
                rotation_euler=(0, 0, a * 0.69 * sin(u - i * 0.46)))
        else:
            x, y = (i // 9 - 4) * 0.32, (i % 9 - 4) * 0.32
            z = sin(x * 2.31 + y * 1.48 + phase - u) * 0.65 + 0.29 * cos(y * 3.41 + u)
            scale = 0.81 + z * 0.18 * a
            key(obj, frame, location=(x, y, z * a), scale=(scale,) * 3)

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(stage / "scene.blend"), compress=True, copy=True)
for frame in range(1, frames + 1):
    scene.frame_set(frame)
    scene.render.filepath = str(stage / f"{frame}.png")
    bpy.ops.render.render(write_still=True)
    print(f"\nMF_FRAME {frame}", flush=True)
