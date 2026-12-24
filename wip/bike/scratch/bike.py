"""Bicycles built from their real measurements, in metres. x is forward, z is up, the chain side looks at -y (at us)."""
import sys, math, random
sys.dont_write_bytecode = True
sys.path.insert(0, "/srv/run3/skill-b/scripts/blender")
from studio import *
from studio import _add
import bmesh
V = Vector
cosd, sind = (lambda a: math.cos(math.radians(a))), (lambda a: math.sin(math.radians(a)))

THICK = 1.0

def rods(name, items, mat, sides=8):
    """many straight rods as one mesh: (from, to, radius) or (from, to, radius, radius at the end)"""
    v, f = [], []
    for it in items:
        a, b, r0 = V(it[0]), V(it[1]), it[2]; r1 = it[3] if len(it) > 3 else r0
        d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); n = len(v)
        for p, r in ((a, r0), (b, r1)):
            for i in range(sides):
                t = 2 * math.pi * i / sides; v.append(p + (u * math.cos(t) + w * math.sin(t)) * r)
        f += [(n + i, n + (i + 1) % sides, n + sides + (i + 1) % sides, n + sides + i) for i in range(sides)]
        f += [tuple(n + i for i in reversed(range(sides))), tuple(n + sides + i for i in range(sides))]
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f)
    for p in me.polygons: p.use_smooth = len(p.vertices) == 4
    return _add(name, me, mat)

def torus(name, R, r, mat, at, ry=None, major=160, minor=16):
    """a ring that stands in the x-z plane"""
    v, f = [], []; ry = ry or r
    for i in range(major):
        a = 2 * math.pi * i / major
        for j in range(minor):
            b = 2 * math.pi * j / minor; k = R + r * math.cos(b)
            v.append((at[0] + k * math.cos(a), at[1] + ry * math.sin(b), at[2] + k * math.sin(a)))
    for i in range(major):
        for j in range(minor):
            n = lambda i, j: (i % major) * minor + j % minor
            f.append((n(i, j), n(i, j + 1), n(i + 1, j + 1), n(i + 1, j)))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.shade_smooth()
    return _add(name, me, mat)

def disc(name, prof, mat, at, steps=64, smooth=1):
    o = lathe(name, prof, mat, steps=steps, smooth=smooth, axis="Y"); o.location = at; return o

def wheel(at, R, m, tag, tyre=.0175, wide=.09, spokes=36, valve=250, cross=3, turn=0):
    x, y, z = at; rimr = R - 2 * tyre; out = []
    out.append(torus(tag + "tyre", R - tyre, tyre, m["rubber"], at))
    for s in (-1, 1): out.append(torus(tag + f"wall{s}", R - tyre * 1.55, tyre * .52, m["wall"], (x, y + s * tyre * .62, z), minor=10))
    out.append(disc(tag + "rim", [(rimr - .013, -.007), (rimr - .010, -.0115), (rimr + .002, -.013), (rimr + .008, -.0125), (rimr + .008, -.0105), (rimr + .001, -.008), (rimr + .001, .008), (rimr + .008, .0105), (rimr + .008, .0125), (rimr + .002, .013), (rimr - .010, .0115), (rimr - .013, .007), (rimr - .0145, 0), (rimr - .013, -.007)], m["alu"], at, steps=128))
    h, fl = wide / 2, .0245
    out.append(disc(tag + "hub", [(.004, -h), (.009, -h + .001), (.009, -h + .014), (fl + .004, -h + .018), (fl + .004, -h + .022), (.014, -h + .028), (.0125, 0), (.014, h - .028), (fl + .004, h - .022), (fl + .004, h - .018), (.009, h - .014), (.009, h - .001), (.004, h)], m["alu"], at, steps=48))
    rod, nip = [], []
    half = spokes // 2; step = 360 / half
    for side in (-1, 1):
        for i in range(half):
            a0 = i * step + (step / 2 if side > 0 else 0) + turn; a1 = a0 + (-1 if i % 2 else 1) * step * cross
            p0 = V((x + fl * cosd(a0), y + side * (h - .020 + (.0016 if i % 2 else -.0016)), z + fl * sind(a0))); p1 = V((x + (rimr - .010) * cosd(a1), y + side * .003, z + (rimr - .010) * sind(a1)))
            d = (p1 - p0).normalized(); rod.append((p0, p1, .00105 * THICK)); nip.append((p1 - d * .014, p1 + d * .004, .0019 * THICK))
    out.append(rods(tag + "spokes", rod, m["steel"], 6)); out.append(rods(tag + "nipples", nip, m["brass"], 6))
    d = V((cosd(valve + turn), 0, sind(valve + turn))); c = V(at)
    out.append(rods(tag + "valve", [(c + d * (rimr), c + d * (rimr - .042), .0031), (c + d * (rimr - .030), c + d * (rimr - .044), .0044)], m["black"], 10))
    out.append(rods(tag + "nuts", [((x, y - h - .016, z), (x, y - h, z), .0085), ((x, y + h, z), (x, y + h + .016, z), .0085)], m["steel"], 6))
    return out

def guard(name, at, R, a0, a1, m, wide=.024, deep=.012, steps=90):
    """mudguard: a strip with a rounded section along an arc"""
    v, f = [], []; sec = [(-wide, -deep), (-wide * .96, -deep * .35), (-wide * .7, deep * .35), (-wide * .35, deep * .8), (0, deep), (wide * .35, deep * .8), (wide * .7, deep * .35), (wide * .96, -deep * .35), (wide, -deep)]
    for i in range(steps + 1):
        a = a0 + (a1 - a0) * i / steps
        for y, r in sec: v.append((at[0] + (R + r) * cosd(a), at[1] + y, at[2] + (R + r) * sind(a)))
    n = len(sec); f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(steps) for j in range(n - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.shade_smooth(); o = _add(name, me, m)
    k = o.modifiers.new("thick", "SOLIDIFY"); k.thickness = .0012; return o

def saddle(at, mat, m, long=.265, wide=.205, springs=True, tilt=2):
    nu, nv, v, f = 30, 17, [], []
    for i in range(nu + 1):
        u = i / nu; x = -long * .52 + long * u
        w = wide / 2 * (1 - .80 * (1 / (1 + math.exp(-(u - .42) * 13)))) * (min(1, (u / .10)) ** .5 if u < .1 else 1) * (max(0, 1 - ((u - .93) / .07) ** 2) ** .5 if u > .93 else 1)
        w = max(w, .002); top = .010 * math.cos((u - .05) * 6.0) - .004 * u
        for j in range(nv):
            q = -1 + 2 * j / (nv - 1); y = w * math.sin(q * 1.45) / math.sin(1.45); drop = .046 * (abs(q) ** 3.6) * (1 - .25 * u) + .010 * max(0, .12 - u) / .12
            v.append((at[0] + x, at[1] + y, at[2] + top - drop))
    f = [(i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, (i + 1) * nv + j) for i in range(nu) for j in range(nv - 1)]
    me = bpy.data.meshes.new("saddle"); me.from_pydata(v, [], f); me.shade_smooth(); o = _add("saddle", me, mat)
    k = o.modifiers.new("thick", "SOLIDIFY"); k.thickness = .005; k = o.modifiers.new("sub", "SUBSURF"); k.levels = k.render_levels = 1
    out = [o]; x, y, z = at
    for s in (-1, 1):
        out.append(tube(f"srail{s}", [(x + .115, y + s * .006, z - .022), (x + .05, y + s * .020, z - .052), (x - .04, y + s * .022, z - .052), (x - .095, y + s * .055, z - .075 if springs else z - .04)], .0036, m["steel"]))
        if springs:
            turns, n = 4.2, 70
            out.append(tube(f"spring{s}", [(x - .100 + .0155 * math.cos(turns * 6.283 * i / n), y + s * .062 + .0155 * math.sin(turns * 6.283 * i / n), z - .078 + .060 * i / n) for i in range(n + 1)], .0026, m["steel"]))
    out.append(block("sclamp", (.034, .040, .026), m["steel"], (x - .005, y, z - .054), bevel=.004)); return out

def chain(p, q, r1, r2, mat, y):
    """links along the two straight runs and round both rings"""
    c1, c2 = V((p[0], 0, p[2])), V((q[0], 0, q[2])); d = (c2 - c1); L = d.length; base = math.atan2(d.z, d.x); k = math.acos((r1 - r2) / L)
    pts = []
    up, dn = base - k, base + k
    ring = lambda c, r, a, b, n: [V((c.x + r * math.cos(a + (b - a) * i / n), y, c.z + r * math.sin(a + (b - a) * i / n))) for i in range(n + 1)]
    pts += ring(c1, r1, dn - 2 * math.pi, up, 24); pts += ring(c2, r2, up, dn, 12)[0:]; pts.append(pts[0])
    seg = [0]
    for a, b in zip(pts, pts[1:]): seg.append(seg[-1] + (b - a).length)
    n = round(seg[-1] / .0127); n += n % 2; v, f, j = [], [], 0
    def at(s):
        i = max(0, min(len(seg) - 2, next((i for i, x in enumerate(seg) if x > s), len(seg) - 1) - 1)); return pts[i].lerp(pts[i + 1], (s - seg[i]) / max(seg[i + 1] - seg[i], 1e-9))
    items = []
    for i in range(n):
        a, b = at(seg[-1] * i / n), at(seg[-1] * ((i + 1) / n) if i + 1 < n else 0.0); o = .0035 if i % 2 else .0022
        e = (b - a).normalized() * .0022
        for s in (-1, 1): items.append((a - e + V((0, s * o, 0)), b + e + V((0, s * o, 0)), .0036))
    return rods("chain", items, mat, 5)

def materials(frame="#efe6cf", worn=.12, gum=True, leather="#6d3c20"):
    return dict(frame=surface("painted", frame, worn=worn, name="frame"), rubber=surface("rubber", "#161617"), wall=surface("rubber", "#9c8461" if gum else "#1b1b1c", name="wall"),
        alu=surface("aluminium", "#d2d4d6"), steel=surface("steel", "#c3c7ca"), brass=surface("brass", "#b98d43"), black=surface("plastic", "#141415"), leather=surface("leather", leather), chain=surface("steel", "#7d7a74", rough=.38, name="chainsteel"),
        red=surface("plastic", "#a3120c", rough=.2, name="red"), glass=surface("plastic", "#f3efe2", rough=.08, name="lens"), wicker=surface("wood", "#a77b45", name="wicker"))

def bike(m, kind="uomo", steer=0, crank=-24, basket=False, rack=True, crate=False, childseat=False, stand=False, guards=True, chaincase=True, low=False, lamp_on=False, spokes=36, levers=True, turn=(0, 40), thick=1.0):
    """kind: uomo (diamond), donna (two low tubes), olanda (one swan neck), graziella (small wheels). Returns (all objects, front objects)."""
    small = kind == "graziella"; R = .262 if small else .346; ty = .022 if small else .0175
    P = lambda x, z, y=0: V((x, y, z))
    rear, bb = P(0, R), P(.40 if small else .4458, .285)
    sa, ha = (70 if small else 71), (70 if small else 69); s = V((-cosd(sa), 0, sind(sa))); h = V((-cosd(ha), 0, sind(ha)))
    front = P(.985 if small else 1.085, R); rake = .045 if small else .058
    axis = front - V((sind(ha), 0, cosd(ha))) * rake
    crown = axis + h * (.315 if small else .402); hb, ht = crown + h * .012, crown + h * ((.13 if small else .178))
    st = bb + s * (.30 if small else .53 if kind == "uomo" else .50); seat = bb + s * (.665 if small else .668)
    A, F = [], []                                        # everything, and what turns with the handlebar
    fr = m["frame"]; tb = lambda n, pts, r: A.append(tube(n, pts, r, fr))
    # frame
    if kind == "uomo":
        tb("top", [bb + s * .505, ht - h * .030], .0140); tb("down", [bb, hb + h * .030], .0155)
    elif kind == "donna":
        tb("down", [bb, bb.lerp(hb + h * .025, .5) + V((.01, 0, -.012)), hb + h * .025], .0155)
        tb("low", [bb + s * .150, (bb + s * .150).lerp(ht - h * .045, .5) + V((.012, 0, -.030)), ht - h * .045], .0125)
    elif kind == "olanda":
        tb("swan", [bb, bb + V((.115, 0, .028)), bb + V((.235, 0, .110)), bb + V((.322, 0, .240)), bb + V((.372, 0, .390)), ht - h * .040], .0172)
        tb("swan2", [bb + s * .20, bb + s * .20 + V((.10, 0, -.035)), bb + V((.200, 0, .118))], .0085)
    else:
        tb("beam", [bb + s * .02 + V((-.02, 0, .02)), bb + V((.16, 0, .115)), bb + V((.32, 0, .235)), hb + h * .06], .0215)
        A.append(disc("hinge", [(0, -.030), (.024, -.030), (.026, -.026), (.026, .026), (.024, .030), (0, .030)], fr, bb + V((.20, 0, .148)), steps=32))
    tb("seattube", [bb - s * .0, st + s * .008], .0145); tb("head", [hb, ht], .0185)
    for y in (-1, 1):
        dy = V((0, y * .058, 0)); by = V((0, y * .028, 0)); sy = V((0, y * .014, 0))
        tb(f"cs{y}", [bb + by, bb.lerp(rear, .3) + V((0, y * .036, 0)), rear + dy + V((.02, 0, 0))], .0085)
        tb(f"ss{y}", [bb + s * (.27 if small else .49) + sy, (bb + s * .4).lerp(rear, .5) + V((0, y * .045, 0)) if not small else (bb + s * .22).lerp(rear, .5) + V((0, y * .045, 0)), rear + dy + V((.004, 0, .018))], .0072)
        A.append(plate(f"drop{y}", [(-.016, -.014), (.028, -.012), (.030, .010), (.010, .030), (-.012, .024)], .005, fr, corner=.005, at=(rear.x, rear.y + y * .058 + .0025, rear.z), turn=(90, 0, 0)))
    A.append(rods("shell", [(bb + V((0, -.036, 0)), bb + V((0, .036, 0)), .0205)], fr, 24))
    lug = [(st - s * .05, st + s * .004, .0168), (ht - h * .046, ht, .0208), (hb, hb + h * .042, .0208)]
    A.append(rods("lugs", lug, fr, 24)); A.append(rods("collar", [(st + s * .002, st + s * .016, .0172)], m["steel"], 24))
    # seat
    A.append(rods("post", [(st, seat, .0128)], m["steel"], 20)); A += saddle(seat + V((.012, 0, .058)), m["leather"], m, springs=not small)
    # wheels
    A += wheel(rear, R, m, "r", ty, .118, spokes, turn=turn[0], valve=232); F += wheel(front, R, m, "f", ty, .098, spokes, turn=turn[1], valve=200)
    # fork
    for y in (-1, 1):
        o = V((0, y * .046, 0)); L_ = (crown - axis).length; F.append(tube(f"blade{y}", [crown + o * .9, crown - h * L_ * .32 + o, crown - h * L_ * .58 + o * 1.02 + V((.003, 0, 0)), crown - h * L_ * .80 + o * 1.05 + V((.017, 0, .002)), crown - h * L_ * .93 + o * 1.07 + V((.038, 0, .004)), front + V((0, y * .050, .002))], [.0120, .0114, .0106, .0094, .0084, .0078], fr))
    F.append(block("crown", (.036, .108, .030), fr, crown + h * .002, bevel=.009, turn=(0, 90 - ha - 90 + 90, 0)))
    F.append(rods("cups", [(hb - h * .014, hb + h * .001, .0225), (ht, ht + h * .016, .0225), (ht + h * .016, ht + h * .026, .0170)], m["steel"], 28))
    up = ht + h * (.27 if small else .105); F.append(rods("stem", [(ht, up, .0112)], m["steel"], 20))
    bar = up + V((.030, 0, .008)); F.append(tube("ext", [up - h * .012, up + V((.012, 0, .003)), bar], .0125, m["steel"]))
    # handlebar: swept back
    sw = 1.0 if kind != "olanda" else 1.25; path = lambda y: [bar + V((x * (1 if x > 0 else sw), y * q, z)) for x, q, z in ((.004, .05, .004), (.012, .12, .022), (-.022, .205, .040), (-.105, .258, .040), (-.215, .272, .030))]
    F.append(tube("bar", [p for p in reversed(path(-1))] + [bar] + path(1), .0111, m["steel"]))
    for y in (-1, 1):
        p = path(y); g0, g1 = p[3].lerp(p[4], .02), p[4] + (p[4] - p[3]).normalized() * .006
        F.append(tube(f"grip{y}", [g0, g0.lerp(g1, .3), g0.lerp(g1, .7), g1], [.0148, .0158, .0156, .0150], m["leather"]))
        if levers:
            c = p[3].lerp(p[2], .18); e = p[4] + V((.012, -y * .006, -.036)); F.append(tube(f"lever{y}", [c + V((.004, 0, -.012)), c + V((-.030, 0, -.030)), c.lerp(e, .6) + V((0, 0, -.012)), e], [.0050, .0056, .0050, .0046], m["steel"])); F.append(block(f"clamp{y}", (.020, .026, .030), m["steel"], c + V((.003, 0, -.004)), bevel=.004))
    if levers:
        c = path(-1)[3].lerp(path(-1)[2], .18); d = path(1)[3].lerp(path(1)[2], .18)
        F.append(tube("cable1", [c + V((.008, 0, -.010)), c + V((.095, .04, .006)), bar + V((.082, -.035, -.045)), crown + V((.040, -.012, .115)), crown + V((.030, 0, .032))], .0026, m["black"]))
        A.append(tube("cable2", [d + V((.008, 0, -.010)), d + V((.080, -.05, .004)), bar + V((.052, .040, -.075)), ht + V((-.02, .024, -.060)), (ht.lerp(st, .5) + V((0, .017, .004))) if kind == "uomo" else bb.lerp(hb, .5) + V((0, .02, 0)), st + V((.010, .022, -.030)) if kind == "uomo" else bb + s * .12 + V((0, .02, 0))], .0026, m["black"]))
    F.append(disc("bell", [(0, .0), (.022, .001), (.024, .006), (.019, .017), (.008, .024), (0, .025)], m["steel"], bar + V((.004, -.085, .030)), steps=40, smooth=2)); F[-1].rotation_euler = (math.radians(90), 0, 0)
    # chainwheel, cranks, pedals
    r1, r2, cy = .0895 if not small else .083, .0364, -.046
    holes = [(.055 * cosd(a), .055 * sind(a), .0165) for a in range(crank, 360 + crank, 72)]
    A.append(plate("chainwheel", [((r1 + (.0030 if i % 2 else -.0030)) * math.cos(math.pi * i / 44), (r1 + (.0030 if i % 2 else -.0030)) * math.sin(math.pi * i / 44)) for i in range(88)], .0032, m["steel"], holes=holes, at=(bb.x, cy + .0016, bb.z), turn=(90, 0, 0), bevel=.0004))
    A.append(disc("sprocket", [(.012, -.002), (r2, -.0015), (r2, .0015), (.012, .002)], m["chain"], (rear.x, cy, rear.z), steps=36, smooth=0))
    A.append(chain(bb, rear, r1, r2, m["chain"], cy)); A.append(rods("spindle", [(bb + V((0, -.075, 0)), bb + V((0, .075, 0)), .0085), (bb + V((0, -.080, 0)), bb + V((0, -.058, 0)), .0150), (bb + V((0, .058, 0)), bb + V((0, .080, 0)), .0150)], m["steel"], 24))
    for y, a in ((-1, crank), (1, crank + 180)):
        d = V((cosd(a), 0, sind(a))); e = bb + d * .170 + V((0, y * .082, 0)); A.append(tube(f"crank{y}", [bb + V((0, y * .070, 0)), bb + d * .085 + V((0, y * .074, 0)), e], [.0108, .0088, .0098], m["steel"]))
        q = e + V((0, y * .056, 0)); A.append(rods(f"pspin{y}", [(e, q + V((0, y * .046, 0)), .0050)], m["steel"], 10))
        for k in (-1, 1): A.append(block(f"pad{y}{k}", (.024, .088, .021), m["black"], q + V((k * .027, 0, 0)), bevel=.005))
        A.append(rods(f"cage{y}", [(q + V((-.040, k * .045, 0)), q + V((.040, k * .045, 0)), .0032) for k in (-1, 1)], m["steel"], 8))
    if chaincase:
        n = (rear - bb).normalized(); u = V((-n.z, 0, n.x)) * -1; k = [(bb - n * .070 + u * .118), (bb - n * .100 + u * .06), (bb - n * .098 + u * -.004), (bb + n * .06 + u * .040), (rear - n * .05 + u * .030), (rear + n * .030 + u * .040), (rear + n * .020 + u * .062), (bb + n * .20 + u * .100), (bb + n * .04 + u * .122)]
        A.append(plate("chaincase", [(p.x, p.z) for p in k], .0024, fr, corner=.035, at=(0, cy - .0095, 0), turn=(90, 0, 0), bevel=.0006))
    # mudguards and their stays
    if guards:
        gR = R + .018; A.append(guard("rguard", rear, gR, 28, 205, fr)); F.append(guard("fguard", front, gR, 42, 208, fr))
        for c, a, L in ((rear, 158, A), (rear, 186, A), (front, 176, F)):
            L.append(rods(f"stay{a}", [(c + V((0, y * .060, 0)), c + V((gR * cosd(a), y * .024, gR * sind(a))), .0019) for y in (-1, 1)], m["steel"], 6))
        A.append(disc("tail", [(0, 0), (.020, .0), (.022, .006), (.020, .020), (0, .024)], m["red"], rear + V((gR * cosd(166) - .010, 0, gR * sind(166) + .006)), steps=32)); A[-1].rotation_euler = (0, 0, math.radians(90))
        F.append(rods("flap", [(front + V((gR * cosd(206), 0, gR * sind(206))), front + V((gR * cosd(217), 0, gR * sind(217))), .010, .017)], m["black"], 12))
    # headlamp
    lp = crown + V((.062, 0, .050)); body = lathe("lampbody", [(0, -.052), (.012, -.050), (.027, -.026), (.034, .000), (.036, .010), (.033, .012)], m["steel"], steps=48, axis="X"); body.location = lp; F.append(body)
    lens = lathe("lens", [(0, .018), (.020, .015), (.033, .008)], m["glass"], steps=48, axis="X"); lens.location = lp; F.append(lens); F.append(rods("lampholder", [(crown + V((.012, 0, .012)), lp + V((-.012, 0, -.030)), .0048), (lp + V((-.012, 0, -.030)), lp + V((-.010, 0, -.010)), .0048)], m["steel"], 8))
    rz = 2 * R + (.075 if small else .050)
    if rack:
        rx0, rx1 = .205 if not small else .16, -.215; it = []
        for y in (-.055, .055): it += [((rx0, y, rz), (rx1, y, rz), .0044)]
        it += [((rx1, -.055, rz), (rx1, .055, rz), .0044)] + [((x, -.055, rz), (x, .055, rz), .0034) for x in (.12, .03, -.06, -.15)] + [((rx0 - .10 * 0, 0, rz), (rx1, 0, rz), .0030)]
        for y in (-1, 1): it += [((-.10, y * .055, rz), (rear.x, y * .064, rear.z + .012), .0040), ((.04, y * .055, rz), (rear.x + .004, y * .064, rear.z + .014), .0036)]
        it += [((rx0, y, rz), tuple(bb + s * (.42 if not small else .25) + V((-.01, y * .3, 0))), .0036) for y in (-.05, .05)]
        A.append(rods("rack", it, m["steel"], 8)); A.append(tube("clip", [(rx0 - .03, 0, rz + .008), (.06, 0, rz + .016), (-.13, 0, rz + .010)], .0030, m["steel"]))
    if stand:
        A.append(tube("stand", [bb + V((-.035, .03, -.018)), bb + V((-.075, .075, -.13)), V((bb.x - .125, .135, .006))], .0066, m["steel"]))
    if crate:
        z0, z1 = rz + .008, rz + .215; it = []
        for k in range(4):
            z = z0 + .028 + k * .054
            for y in (-.145, .145): A.append(block(f"slat{k}{y}", (.40, .009, .042), m["wicker"], (-.02, y, z)))
            for x in (-.22, .18): A.append(block(f"end{k}{x}", (.009, .29, .042), m["wicker"], (x, 0, z)))
        A.append(block("crateb", (.40, .29, .010), m["wicker"], (-.02, 0, z0)))
        for x in (-.21, .17):
            for y in (-.135, .135): A.append(block(f"cp{x}{y}", (.018, .018, .22), m["wicker"], (x, y, (z0 + z1) / 2)))
    if childseat:
        q = V((-.02, 0, rz + .02)); A.append(tube("cseat", [q + V((.10, 0, .02)), q + V((-.05, 0, .01)), q + V((-.125, 0, .10)), q + V((-.165, 0, .34))], [.018, .022, .022, .016], m["black"])); 
        A.append(rods("carms", [(q + V((-.11, y * .13, .17)), q + V((.10, y * .13, .17)), .011) for y in (-1, 1)] + [(q + V((.10, -.13, .17)), q + V((.10, .13, .17)), .011)] + [(q + V((-.02, y * .13, .17)), q + V((.06, y * .13, -.20)), .014) for y in (-1, 1)], m["black"], 10))
        A.append(block("cback", (.030, .26, .30), m["black"], q + V((-.155, 0, .235)), bevel=.013, turn=(0, -9, 0)))
    if basket:
        c = bar + V((.170, 0, -.085)); it = []; w0, w1, d0, d1, hh = .115, .160, .085, .125, .215
        ring = lambda t: [(-(d0 + (d1 - d0) * t), -(w0 + (w1 - w0) * t)), (d0 + (d1 - d0) * t, -(w0 + (w1 - w0) * t)), (d0 + (d1 - d0) * t, w0 + (w1 - w0) * t), (-(d0 + (d1 - d0) * t), w0 + (w1 - w0) * t)]
        for t in (0, .14, .28, .42, .56, .70, .84, 1):
            r = ring(t); it += [(c + V((r[i][0], r[i][1], (t - .5) * hh)), c + V((r[(i + 1) % 4][0], r[(i + 1) % 4][1], (t - .5) * hh)), .0052 if t in (0, 1) else .0021) for i in range(4)]
        a, b = ring(0), ring(1)
        for i in range(4):
            for k in range(9 if i % 2 == 0 else 11):
                q = k / (8 if i % 2 == 0 else 10); j = (i + 1) % 4; it.append((c + V((mix_(a[i][0], a[j][0], q), mix_(a[i][1], a[j][1], q), -.5 * hh)), c + V((mix_(b[i][0], b[j][0], q), mix_(b[i][1], b[j][1], q), .5 * hh)), .0021))
        F.append(rods("basket", it, m["steel"], 6)); F.append(rods("bstay", [(c + V((-.05, y * .1, -.5 * hh)), front + V((0, y * .058, .01)), .0026) for y in (-1, 1)], m["steel"], 6))
    if steer:
        e = bpy.data.objects.new("steer", None); bpy.context.scene.collection.objects.link(e)
        bpy.context.view_layer.update()
        T = Matrix.Translation(ht) @ Matrix.Rotation(math.radians(steer), 4, h) @ Matrix.Translation(-ht)
        for o in F: o.matrix_world = T @ o.matrix_world
        bpy.data.objects.remove(e)
    return A + F, F

def mix_(a, b, t): return a + (b - a) * t

def place(objs, M):
    bpy.context.view_layer.update()
    for o in objs: o.matrix_world = M @ o.matrix_world
