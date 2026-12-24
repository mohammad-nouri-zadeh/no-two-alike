"""A small Blender studio for making one real object for a page.

Setup (no Blender window needed):  pip install bpy     # needs the Python version bpy was built for
Or run inside an installed Blender: blender -b -P my_object.py

    import sys; sys.path.insert(0, "<skill>/scripts/blender")
    from studio import *

    start()
    clay = material("clay", "#b4552f", rough=0.65, bump=0.15)
    pot = lathe("pot", [(0, 0), (0.9, 0), (1.2, 0.8), (0.8, 1.6), (0.72, 1.6), (1.08, 0.8), (0, 0.12)], clay)
    light("window")
    frame([pot], turn=25, rise=12, lens=85, aspect=4/3)
    still("pot.webp", 1600, 1200)          # transparent, with a soft contact shadow
    glb("pot.glb")                          # same object for the browser

Render small first: 400 px and 16 samples takes seconds, 1600 px and 96 samples takes minutes on a normal
processor. still() prints the time, so multiply before you order twenty frames.

Units are metres in name only: keep the object between 0.5 and 5 units tall. Z is up.
Written and tested with bpy 5.3.
"""
import math
import os
import time

import bpy
from mathutils import Matrix, Vector


def start():
    """Empty scene. Call it first."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.use_denoising = True
    s.view_settings.view_transform = "AgX"
    s.world = bpy.data.worlds.new("world")
    return s


def _linear(hex_colour):
    h = hex_colour.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def material(name, colour, rough=0.5, metal=0.0, coat=0.0, glass=0.0, glow=0.0, bump=0.0, bump_scale=40.0, sheen=0.0):
    """Real surfaces are never one flat value: use bump, coat or a second material on worn parts."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, links = m.node_tree.nodes, m.node_tree.links
    p = next(x for x in n if x.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = _linear(colour)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Sheen Weight"].default_value = sheen
    p.inputs["Transmission Weight"].default_value = glass
    if glow:
        p.inputs["Emission Color"].default_value = _linear(colour)
        p.inputs["Emission Strength"].default_value = glow
    if bump:  # rendered stills only: glTF does not carry procedural nodes, so bake them for the browser
        t = n.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = bump_scale
        t.inputs["Detail"].default_value = 6
        b = n.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump
        b.inputs["Distance"].default_value = 0.02
        links.new(t.outputs[0], b.inputs["Height"])
        links.new(b.outputs[0], p.inputs["Normal"])
    return m


def _add(name, mesh_or_curve, mat):
    o = bpy.data.objects.new(name, mesh_or_curve)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        o.data.materials.append(mat)
    return o


def lathe(name, profile, mat, steps=96, smooth=3, axis="Z"):
    """Turned things (cups, knobs, bottles, wheels): profile is [(radius, height), ...] from bottom to top.
    Go up the outside and come back down the inside to give it a wall. smooth rounds the corners; 0 keeps them sharp.
    axis="X" or "Y" lays it down, for wheels, knobs on a front, rollers."""
    pts = [Vector((r, z)) for r, z in profile]
    for _ in range(smooth):  # corner cutting, end points stay
        cut = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            cut += [a.lerp(b, 0.2), a.lerp(b, 0.8)]
        pts = cut + [pts[-1]]
    verts, faces, rings = [], [], []
    for p in pts:
        if p.x < 1e-5:
            rings.append([len(verts)])
            verts.append((0, 0, p.y))
        else:
            rings.append(list(range(len(verts), len(verts) + steps)))
            verts += [(p.x * math.cos(2 * math.pi * i / steps), p.x * math.sin(2 * math.pi * i / steps), p.y) for i in range(steps)]
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            if len(a) == 1 and len(b) == 1:
                break
            if len(a) == 1:
                faces.append((a[0], b[j], b[i]))
            elif len(b) == 1:
                faces.append((a[i], a[j], b[0]))
            else:
                faces.append((a[i], a[j], b[j], b[i]))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if axis == "X":
        me.transform(Matrix.Rotation(math.radians(90), 4, "Y"))
    elif axis == "Y":
        me.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
    me.shade_smooth()
    return _tidy(_add(name, me, mat))


def block(name, size, mat, at=(0, 0, 0), bevel=0.03, turn=(0, 0, 0)):
    """A box with softened edges. A perfectly sharp edge catches no light and reads as fake. `at` is its centre."""
    x, y, z = (s / 2 for s in size)
    v = [(a * x, b * y, c * z) for c in (-1, 1) for b in (-1, 1) for a in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    o = _add(name, me, mat)
    o.location, o.rotation_euler = at, [math.radians(t) for t in turn]
    return soften(o, bevel)


def soften(o, width=0.02, segments=4):
    if width:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = width, segments, "ANGLE"
        w = o.modifiers.new("normals", "WEIGHTED_NORMAL")
        w.keep_sharp = True
        o.data.shade_smooth()
    return o


def tube(name, points, radius, mat, closed=False):
    """Cables, handles, wire, rails: a smooth pipe through the points. Keep bends wider than three times the
    radius, or the inside of the bend swells like a belly."""
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = "3D", radius, 8, 24, True
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(points) - 1)
    s.use_cyclic_u = closed
    for bp, p in zip(s.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    return _add(name, c, mat)


def _tidy(o):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def light(kind="window", strength=1.0, warm="#ffe9cf", cool="#dfe9ff"):
    """window: one big soft source from the side, for most things.
    edge: light behind and above, for dark and shiny things.
    noon: small hard sun, for outdoor and playful things.
    night: almost dark, for things that give light. Put a glowing material on the object, a lamp() inside or beside it,
           and use floor(False, colour) and wall(y, False, colour): a real room shows what the light does.
    Three equal lights all round make a catalogue picture with no mood, so there is no such option."""
    def area(name, at, size, power, colour):
        d = bpy.data.lights.new(name, "AREA")
        d.shape, d.size, d.energy, d.color = "DISK", size, power * strength, _linear(colour)[:3]
        o = bpy.data.objects.new(name, d)
        o.location = at
        o.rotation_euler = (Vector((0, 0, 0.8)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.collection.objects.link(o)
    bg = bpy.context.scene.world
    bg.use_nodes = True
    node = next(x for x in bg.node_tree.nodes if x.type == "BACKGROUND") if any(
        x.type == "BACKGROUND" for x in bg.node_tree.nodes) else None
    fill = {"window": 0.35, "edge": 0.06, "noon": 0.5, "night": 0.04}[kind]
    if node:
        node.inputs[0].default_value = _linear(cool)
        node.inputs[1].default_value = fill * strength
    if kind == "window":
        area("key", (-5, -2.5, 4.5), 4.0, 900, warm)
        area("kiss", (4, 3, 2.5), 2.0, 160, cool)
    elif kind == "edge":
        area("back", (2.5, 4.5, 4.5), 3.0, 1100, cool)
        area("strip", (-4.5, 0.5, 2.5), 1.2, 350, warm)
    elif kind == "noon":
        d = bpy.data.lights.new("sun", "SUN")
        d.energy, d.angle, d.color = 4.5 * strength, math.radians(1.2), _linear(warm)[:3]
        o = bpy.data.objects.new("sun", d)
        o.rotation_euler = (math.radians(48), 0, math.radians(-38))
        bpy.context.scene.collection.objects.link(o)


def lamp(at, power=60, colour="#ffd9a0", radius=0.1):
    """A small round light source, for bulbs, candles and screens. Glowing materials alone rarely light the room."""
    d = bpy.data.lights.new("lamp", "POINT")
    d.energy, d.shadow_soft_size, d.color = power, radius, _linear(colour)[:3]
    o = bpy.data.objects.new("lamp", d)
    o.location = at
    bpy.context.scene.collection.objects.link(o)
    return o


def floor(shadow_only=True, colour="#ffffff", rough=0.8):
    """shadow_only keeps just the contact shadow, so the picture sits on any page colour."""
    me = bpy.data.meshes.new("floor")
    me.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)])
    o = _add("floor", me, material("floor", colour, rough=rough))
    o.is_shadow_catcher = shadow_only
    return o


def wall(y=1.0, shadow_only=True, colour="#ffffff", rough=0.8):
    """An upright plane behind the object (larger y is further back), for things that lean or hang."""
    o = floor(shadow_only, colour, rough)
    o.name = "wall"
    o.rotation_euler, o.location = (math.radians(90), 0, 0), (0, y, 0)
    return o


def frame(objects, turn=30, rise=15, lens=85, margin=1.12, aspect=None, shift=(0, 0), flat=False):
    """Point a camera at the objects and fit them. margin under 1 crops in, which is often the better picture.
    shift moves the subject inside the frame, for example (0.2, 0) leaves room for words.
    flat=True gives a view without perspective, for side views and drawings to scale (use turn=0, rise=0)."""
    s = bpy.context.scene
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objects:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        pts += [e.matrix_world @ v.co for v in me.vertices]
        e.to_mesh_clear()
    lo = Vector(min(p[i] for p in pts) for i in range(3))
    hi = Vector(max(p[i] for p in pts) for i in range(3))
    mid = (lo + hi) / 2
    cam = s.camera
    if not cam:
        cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
        s.collection.objects.link(cam)
        s.camera = cam
    cam.data.lens = lens
    a, r = math.radians(turn), math.radians(rise)
    view = Vector((math.sin(a) * math.cos(r), -math.cos(a) * math.cos(r), math.sin(r)))
    cam.rotation_euler = (-view).to_track_quat("-Z", "Y").to_euler()
    q = cam.rotation_euler.to_matrix()
    right, up = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    asp = aspect or s.render.resolution_x / s.render.resolution_y
    half = (36 / 2) / lens
    hx, hy = (half, half / asp) if asp >= 1 else (half * asp, half)
    dist = 0
    for p in pts:  # nearest distance at which every point is inside the frame
        d = p - mid
        dist = max(dist, abs(d.dot(right)) * margin / hx + d.dot(view), abs(d.dot(up)) * margin / hy + d.dot(view))
    if flat:
        w = max(abs((p - mid).dot(right)) for p in pts) * 2 * margin
        h = max(abs((p - mid).dot(up)) for p in pts) * 2 * margin
        cam.data.type, cam.data.ortho_scale = "ORTHO", max(w, h * asp) if asp >= 1 else max(w / asp, h)
        dist = max((hi - lo).length * 2, 5)
    cam.location = mid + view * dist
    cam.data.shift_x, cam.data.shift_y = -shift[0], -shift[1]
    cam.data.clip_end = dist * 10 + 100
    return cam


def still(path, width=1600, height=1200, samples=96, transparent=True):
    """Call frame() again if you change the proportions, or pass aspect=width/height to it."""
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = width, height, 100
    s.cycles.samples = samples
    s.render.film_transparent = transparent
    if transparent and not bpy.data.objects.get("floor"):
        floor(True)
    ext = os.path.splitext(path)[1].lower()
    fmt = s.render.image_settings
    fmt.file_format = {".png": "PNG", ".webp": "WEBP", ".jpg": "JPEG", ".jpeg": "JPEG"}[ext]
    fmt.color_mode = "RGB" if ext in (".jpg", ".jpeg") or not transparent else "RGBA"
    fmt.quality = 86
    s.render.filepath = os.path.abspath(path)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    if transparent:
        _clear_haze(path)
    print("still", path, os.path.getsize(path) // 1024, "KB", round(time.time() - t), "s")


def _clear_haze(path, cut=0.05):
    """Shadow catchers leave a faint grey veil to the edge of the picture, which shows as a box on a coloured page."""
    try:
        from PIL import Image
    except ImportError:
        print("Pillow is missing (pip install pillow): check the edges of", path, "on a coloured background")
        return
    im = Image.open(path).convert("RGBA")
    low = round(255 * cut)
    a = im.getchannel("A").point(lambda v: 0 if v <= low else round((v - low) * 255 / (255 - low)))
    im.putalpha(a)
    im.save(path, **({"quality": 88} if path.lower().endswith(".webp") else {}))


def glb(path, objects=None):
    """One GLB with +Y up and modifiers applied. Then compress it:
    npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp"""
    keep = objects or [o for o in bpy.data.objects if o.type in ("MESH", "CURVE", "EMPTY") and o.name.split(".")[0] not in ("floor", "wall")]
    for o in bpy.data.objects:
        o.select_set(o in keep)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path), use_selection=True, export_apply=True, export_yup=True)
    print("glb", path, os.path.getsize(path) // 1024, "KB")
