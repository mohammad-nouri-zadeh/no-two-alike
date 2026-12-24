"""Chicco: the lamp, the letters and the set. 1 unit = 1 cm. x right, y away from the camera, z up."""
import sys, math, os, time
sys.path.insert(0, "/srv/run3/no-two-alike/scripts/blender")
import studio as st
from studio import *
import bpy, numpy as np
from mathutils import Vector, Matrix
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

FONTS = "/srv/run3/scratch/lamp/fonts/"
XH = 12.6            # x-height of the letters = height of the ball joint
JOINT = 12.6         # pivot height
LEVER = 6.6          # pivot to the middle of the glass
R = 4.8              # radius of the glass
PLAIN = True         # drawn noise in every surface makes a render three times slower

# ------------------------------------------------------------------ colours (sRGB hex)
FINISH = {
    "red":   dict(lamp="#a93a24", wall="#a23a26", table="#a23a26", letters="#b04430"),
    "green": dict(lamp="#234a2e", wall="#2f5c39", table="#2c5836", letters="#3a7048"),
    "alu":   dict(lamp=None,      wall="#8f9294", table="#8b8e90", letters=None),
}
WARM = (1.0, .70, .40)      # the lamp, as this camera sees 2700 K
DUSK = (.62, .78, 1.0)      # what is left of the day


def lin(h):
    return st._linear(h)


# ------------------------------------------------------------------ outlines
def fillet(pts, n=6):
    """[(r, z, radius)] -> dense profile with rounded corners"""
    out = []
    for i, (x, y, r) in enumerate(pts):
        p = Vector((x, y))
        if r <= 0 or i in (0, len(pts) - 1):
            out.append((x, y)); continue
        a, b = Vector(pts[i - 1][:2]), Vector(pts[i + 1][:2])
        da, db = (a - p), (b - p)
        ang = da.angle(db)
        cut = min(r / math.tan(ang / 2), da.length * .49, db.length * .49)
        rr = cut * math.tan(ang / 2)
        s, e = p + da.normalized() * cut, p + db.normalized() * cut
        c = p + (da.normalized() + db.normalized()).normalized() * (rr / math.sin(ang / 2))
        a0, a1 = math.atan2(s.y - c.y, s.x - c.x), math.atan2(e.y - c.y, e.x - c.x)
        d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        out += [(c.x + rr * math.cos(a0 + d * k / n), c.y + rr * math.sin(a0 + d * k / n)) for k in range(n + 1)]
    return out


def turned(name, pts, mat, steps=160):
    o = st.lathe(name, [(max(x, 0), y) for x, y in fillet(pts)], mat, steps=steps, smooth=0)
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(50))
    return o


# ------------------------------------------------------------------ surfaces
def paint(name, hexcol, rough=.42, bump=.0, var=.05):
    """Satin lacquer, the same tin for lamp, letters, table and wall."""
    if PLAIN:
        return st.material(name, hexcol, rough=rough)
    g = st._Shader(name)
    n = g.noise(120, 3)
    g.set(base_color=g.shade(hexcol, 1 - var + 2 * var * n), roughness=rough, specular_ior_level=.5)
    g.bump(g.noise(.9, 3), .012)
    if bump:
        g.bump(g.noise(60, 4, rough=.55, twist=.6), bump)
    g.mat["drawn"] = 1
    return g.mat


def flat(name, col, rough=.5, metal=0.):
    return st.material(name, col, rough=rough, metal=metal)


# ------------------------------------------------------------------ the lamp
def lamp_object(finish, tilt, at=(0, 0, 0)):
    """Returns dict of objects. The head hangs on an empty at the pivot; tilt in degrees, clockwise as seen from the front."""
    col = FINISH[finish]["lamp"]
    body = st.surface("brushed", "#cfd1d3", rough=.30, name="raw aluminium", marks=.25) if col is None else paint("coat " + finish, col, rough=.36, var=.02)
    steel = st.surface("steel", "#cfd0d1", rough=.10, name="joint", marks=.2)
    o = {}
    # base: a turned slab 110 mm wide, standing on a slightly smaller foot
    o["base"] = turned("base", [(0, .16, 0), (5.05, .16, 0), (5.05, .0, 0), (5.15, .0, 0), (5.15, .20, .03), (5.5, .20, .06), (5.5, 2.38, .26), (.98, 2.38, .05), (.98, 2.26, .03), (.80, 2.26, .02), (0, 2.26, 0)], body)
    # stem, 12 mm rod, with a turned neck under the joint
    o["stem"] = turned("stem", [(.60, 2.0, 0), (.60, JOINT - 1.65, .05), (.74, JOINT - 1.50, .06), (.74, JOINT - .95, .10), (.50, JOINT - .90, 0)], body)
    o["ball"] = turned("joint ball", [(.0, JOINT - 1.05, 0)] + [(1.05 * math.sin(a), JOINT - 1.05 * math.cos(a), 0) for a in np.linspace(.08, math.pi - .08, 40)] + [(0, JOINT + 1.05, 0)], steel, 96)
    # head, modelled straight up with the pivot at the origin
    a_rim = math.radians(33)
    seat = 1.09
    inner = [(seat * math.sin(a), seat * math.cos(a), 0) for a in np.linspace(math.radians(58), math.radians(4), 10)]
    rim_r, rim_z = (R + .16) * math.sin(a_rim), LEVER - (R + .16) * math.cos(a_rim)
    cup_out = [(1.14, inner[0][1] - .02, .02), (1.20, .86, .06), (1.20, 1.18, .10), (1.62, 1.52, .5), (rim_r * .80, rim_z - .74, .8), (rim_r + .10, rim_z - .16, .10), (rim_r + .10, rim_z + .04, .04), (rim_r - .02, rim_z + .06, .02)]
    cup_in = [((R + .02) * math.sin(a), LEVER - (R + .02) * math.cos(a), 0) for a in np.linspace(a_rim, .02, 16)]
    prof = [(0, inner[-1][1], 0)] + inner[::-1] + cup_out + cup_in + [(0, LEVER - R - .02, 0)]
    o["cup"] = turned("cup", prof, body)
    glass = bpy.data.materials.new("opal")
    glass.use_nodes = True
    o["glass"] = turned("glass", [(0, LEVER - R, 0)] + [(R * math.sin(a), LEVER - R * math.cos(a), 0) for a in np.linspace(.03, math.pi - .03, 90)] + [(0, LEVER + R, 0)], glass, 192)
    opal(glass)
    o["glass"].visible_shadow = o["glass"].visible_diffuse = o["glass"].visible_glossy = False   # the bulb does that work
    piv = bpy.data.objects.new("pivot", None)
    bpy.context.scene.collection.objects.link(piv)
    piv.location = (0, 0, JOINT)
    piv.rotation_euler = (0, math.radians(tilt), 0)
    for k in ("cup", "glass"):
        o[k].parent = piv
    o["pivot"] = piv
    for k in ("base", "stem", "ball", "pivot"):
        o[k].location = Vector(o[k].location) + Vector(at)
    return o


def opal(mat, on=1.0, look=(1.0, .82, .58)):
    """What the eye sees of the glass. The room gets its light from bulb()."""
    t = mat.node_tree
    p = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (.86, .85, .82, 1)
    p.inputs["Roughness"].default_value = .22
    p.inputs["Coat Weight"].default_value = 1.0
    p.inputs["Coat Roughness"].default_value = .03
    p.inputs["Subsurface Weight"].default_value = .5
    p.inputs["Subsurface Scale"].default_value = .8
    lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .35
    m = t.nodes.new("ShaderNodeMath"); m.operation = "MULTIPLY_ADD"
    t.links.new(lw.outputs["Facing"], m.inputs[0]); m.inputs[1].default_value = -.45 * on; m.inputs[2].default_value = 1.0 * on
    t.links.new(m.outputs[0], p.inputs["Emission Strength"])
    p.inputs["Emission Color"].default_value = (*look, 1)


def bulb(tilt, power=2600.0, colour=WARM, forward=.6, at=(0, 0, 0), name="bulb"):
    """The light the glass gives: a sphere as large as the glass, stronger where the head points."""
    d = bpy.data.lights.new(name, "POINT")
    d.energy, d.shadow_soft_size, d.color = power, R * .98, colour
    b = bpy.data.objects.new(name, d)
    a = math.radians(tilt)
    axis = Vector((math.sin(a), 0, math.cos(a)))
    b.location = Vector(at) + Vector((0, 0, JOINT)) + axis * LEVER
    bpy.context.scene.collection.objects.link(b)
    b.visible_camera = False
    if forward:
        d.use_nodes = True
        t = d.node_tree
        em = next(n for n in t.nodes if n.type == "EMISSION")
        tc = t.nodes.new("ShaderNodeTexCoord")
        dot = t.nodes.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"
        dot.inputs[1].default_value = axis
        t.links.new(tc.outputs["Normal"], dot.inputs[0])
        mr = t.nodes.new("ShaderNodeMapRange"); mr.interpolation_type = "SMOOTHSTEP"
        for i, v in enumerate((-1.0, 1.0, 1 - forward, 1 + forward)):
            mr.inputs[i + 1].default_value = v
        t.links.new(dot.outputs["Value"], mr.inputs[0])
        t.links.new(mr.outputs[0], em.inputs["Strength"])
    return b


# ------------------------------------------------------------------ letters
_fonts = {}


def outline(ch, font, size, lean=0.0, n=14):
    f = _fonts.setdefault(font, TTFont(FONTS + font))
    gs, cm = f.getGlyphSet(), f.getBestCmap()
    pen = DecomposingRecordingPen(gs)
    g = gs[cm[ord(ch)]]
    g.draw(pen)
    k, rings, cur = size / 1000, [], []
    sh = math.tan(math.radians(lean))
    P = lambda p: (p[0] * k + p[1] * k * sh, p[1] * k)
    for op, a in pen.value:
        if op == "moveTo":
            cur = [P(a[0])]
        elif op == "lineTo":
            cur.append(P(a[0]))
        elif op == "qCurveTo":
            pts = [P(p) for p in a]
            on = []
            for i in range(len(pts) - 1):  # implied on-curve points
                on.append((pts[i], pts[i + 1] if i == len(pts) - 2 else tuple((u + v) / 2 for u, v in zip(pts[i], pts[i + 1]))))
            for c, e in on:
                s = cur[-1]
                for t in np.linspace(0, 1, n + 1)[1:]:
                    cur.append(tuple((1 - t) ** 2 * s[j] + 2 * t * (1 - t) * c[j] + t * t * e[j] for j in (0, 1)))
        elif op == "curveTo":
            s = cur[-1]; c1, c2, e = [P(p) for p in a]
            for t in np.linspace(0, 1, n + 1)[1:]:
                cur.append(tuple((1 - t) ** 3 * s[j] + 3 * t * (1 - t) ** 2 * c1[j] + 3 * t * t * (1 - t) * c2[j] + t ** 3 * e[j] for j in (0, 1)))
        elif op in ("closePath", "endPath"):
            clean = [cur[0]]
            for q in cur[1:]:
                if math.dist(q, clean[-1]) > 1e-4:
                    clean.append(q)
            if math.dist(clean[0], clean[-1]) < 1e-4:
                clean.pop()
            rings.append(clean)
    return rings, g.width * k


def letter(ch, x, mat, front=5.8, depth=4.6, font="Truculenta-L90-800.ttf", lean=0.0, size=None, bevel=.22, z=0.0, sink=.12):
    """Stands on the table with its left edge at x. Returns (object, right edge)."""
    size = size or XH / .565
    rings, _ = outline(ch, font, size, lean)
    xs = [p[0] for r in rings for p in r]; ys = [p[1] for r in rings for p in r]
    dx = x - min(xs)
    dz = z - min(ys) - sink if min(ys) < -.6 else z - sink   # descenders stand on their feet
    c = bpy.data.curves.new("letter " + ch, "CURVE")
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = "2D", "BOTH", depth / 2 - bevel, bevel, 3, -bevel
    for ring in rings:
        s = c.splines.new("POLY"); s.points.add(len(ring) - 1)
        s.points.foreach_set("co", [v for px, py in ring for v in (px, py, 0, 1)])
        s.use_cyclic_u = True
    o = st._add("letter " + ch, c, mat)
    o = st._solid(o)
    o.rotation_euler = (math.radians(90), 0, 0)
    o.location = (dx, front + depth / 2, dz)
    return o, x + max(xs) - min(xs)


def word(left, right, mat, gap_left=3.9, gap_right=3.9, space=4.4, tight=.75, **kw):
    """Letters before and after the lamp, which stands at x = 0 and is the i."""
    out, spans = [], []
    x = gap_right
    for ch in right:
        if ch == " ":
            x += space - tight; continue
        o, e = letter(ch, x, mat, **kw); out.append(o); spans.append((ch, x, e)); x = e + tight
    x = -gap_left
    for ch in reversed(left):
        if ch == " ":
            x -= space - tight; continue
        rings, _ = outline(ch, kw.get("font", "Truculenta-L90-800.ttf"), kw.get("size") or XH / .565, kw.get("lean", 0.0))
        w = max(p[0] for r in rings for p in r) - min(p[0] for r in rings for p in r)
        o, e = letter(ch, x - w, mat, **kw); out.append(o); spans.append((ch, x - w, x)); x = x - w - tight
    return out, sorted(spans, key=lambda s: s[1])


# ------------------------------------------------------------------ the room
def quad(name, pts, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(pts, [], [tuple(range(len(pts)))])
    o = st._add(name, me, mat, True)
    return o


def level(finish, front, back, z=0.0, table_rough=.29):
    """One step of the table: its top at height z, from its front edge to the back."""
    f = FINISH[finish]
    if finish == "alu":
        tab = st.surface("brushed", "#b9bcbf", rough=.34, name="table", marks=.3)
    else:
        tab = paint("table", f["table"], rough=table_rough, var=.03)
    top = st.block("table", (400, back - front, 200), tab, (0, (back + front) / 2, z - 100), bevel=.35)
    top["place"] = 1
    top["grain"] = [1.0, 0.0, 0.0]
    return top


def room(finish, front=-9.0, back=17.0, steps=((0.0, -9.0),), table_rough=.29):
    """steps: [(height, front edge)], the highest first."""
    f = FINISH[finish]
    top = [level(finish, y, back + 40, z, table_rough) for z, y in steps][0]
    w = quad("wall", [(-300, back, -10), (300, back, -10), (300, back, 300), (-300, back, 300)], paint("wall", f["wall"], rough=.75, bump=.25, var=.05))
    return top, w


def line(text, lamps, finish, mat, at=(0, 0, 0), space=4.0, tight=.75, half=3.9, lying=12.2, tuck=3.4, first=0, **kw):
    """Sets a line of letters on the table. Each * is a lamp: lamps = [(finish, tilt), ...].
    The axis of lamp number `first` stands at x = 0 of `at`; without a lamp the line starts at x = 0.
    Returns letters, lamp axes and the extent."""
    size = kw.get("size") or XH / .565
    font = kw.get("font", "Truculenta-L90-800.ttf")
    x, prev, places, axes = 0.0, None, [], []
    for ch in text:
        if ch == " ":
            prev = " "; x += space; continue
        if ch == "*":
            tilt = lamps[len(axes)][1]
            gap = 0 if prev is None else (tuck if prev == " " else half)
            x += gap; axes.append(x); x += lying if tilt > 70 else half; prev = "*"; continue
        rings, _ = outline(ch, font, size, kw.get("lean", 0.0))
        w = max(p[0] for r in rings for p in r) - min(p[0] for r in rings for p in r)
        if prev not in (None, " ", "*"):
            x += tight
        places.append((ch, x)); x += w; prev = ch
    zero = axes[first] if axes else 0.0
    out, spans = [], []
    for ch, u in places:
        o, e = letter(ch, at[0] + u - zero, mat, front=at[1] + 5.8, z=at[2], **kw)
        out.append(o); spans.append((ch, float(at[0] + u - zero), float(e)))
    ends = [s[1] for s in spans] + [at[0] + a - zero - 5.5 for a in axes]
    stop = [s[2] for s in spans] + [at[0] + a - zero + (11.4 if lamps[i][1] > 70 else 5.5) for i, a in enumerate(axes)]
    return dict(letters=out, spans=spans, axes=[float(at[0] + a - zero) for a in axes], x0=float(min(ends)), x1=float(max(stop)))


def dusk(power=1.0, colour=DUSK, fill=.10):
    """What is left of the day: one large soft window, high on the left in front, and a little of everything."""
    d = bpy.data.lights.new("window", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", 120, 90, 60000 * power, colour
    o = bpy.data.objects.new("window", d)
    o.location = (-150, -150, 130)
    o.rotation_euler = (Vector((0, 5, 8)) - Vector(o.location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    w = bpy.context.scene.world
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (*colour, 1); bg.inputs[1].default_value = fill * power
    return o


# ------------------------------------------------------------------ camera: level, long lens, moved with shift so that uprights stay upright
def camera(x0, x1, z0, z1, width, height, dist=400.0, high=60.0, plane=0.0, stand=None):
    """Shows x0..x1 by z0..z1 (cm) in the plane y=plane. stand: where the camera stands in x, for a crop of another picture."""
    s = bpy.context.scene
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    s.collection.objects.link(cam); s.camera = cam
    w, h = x1 - x0, z1 - z0
    stand = (x0 + x1) / 2 if stand is None else stand
    cam.location = (stand, plane - dist, high)
    cam.rotation_euler = (math.radians(90), 0, 0)
    d = cam.data
    d.sensor_fit = "HORIZONTAL"; d.sensor_width = 36
    d.lens = 36 * dist / w
    d.shift_x = ((x0 + x1) / 2 - stand) / w
    d.shift_y = ((z0 + z1) / 2 - high) / w
    d.clip_start, d.clip_end = 1, 5000
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = width, height, 100
    return cam


def setup(samples=64, bounces=5):
    s, c = bpy.context.scene, bpy.context.scene.cycles
    st._grain()
    c.samples, c.use_denoising = samples, True
    c.use_adaptive_sampling, c.adaptive_threshold = True, .02
    c.caustics_reflective = c.caustics_refractive = False
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 8, bounces, 3, 4
    c.sample_clamp_indirect = 8
    s.render.film_transparent = False


def quick(path, exposure=0.0, look="AgX - Medium High Contrast", transform="AgX"):
    s = bpy.context.scene
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = transform, look, exposure
    f = s.render.image_settings
    f.file_format, f.color_mode, f.color_depth = "PNG", "RGB", "8"
    s.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True)
    print(f"{path} {time.time() - t:.0f} s", flush=True)


# ------------------------------------------------------------------ linear light out, and the same film as in the browser
def linear():
    """Renders and returns float32 (h, w, 3 or 4), first row on top, scene-linear."""
    s = bpy.context.scene
    f = s.render.image_settings
    alpha = s.render.film_transparent
    f.file_format, f.color_mode, f.color_depth, f.exr_codec = "OPEN_EXR", "RGBA" if alpha else "RGB", "16", "ZIP"
    p = os.path.join(bpy.app.tempdir, f"lin-{os.getpid()}.exr")
    s.render.filepath = p
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p)
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im); os.remove(p)
    a = a.reshape(h, w, 4)[::-1].copy()
    return a if alpha else a[..., :3]


def only(which):
    """'lamp' or 'day': which light is on."""
    b = bpy.data.objects.get("bulb"); w = bpy.data.objects.get("window")
    b.hide_render = which == "day"
    w.hide_render = which == "lamp"
    bg = next(n for n in bpy.context.scene.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.mute = which == "lamp"
    if which == "lamp":
        if "fill" not in bpy.context.scene: bpy.context.scene["fill"] = bg.inputs[1].default_value
        bg.inputs[1].default_value = 0.0
    elif "fill" in bpy.context.scene:
        bg.inputs[1].default_value = bpy.context.scene["fill"]
        bg.mute = False
