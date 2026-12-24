"""Street level by night (and the next morning): blue rail, letterbox, number 14, pavement, a bike locked to the rail.
python3 rail.py out.png WIDTH SAMPLES night|dawn [wall] [x0 x1]"""
import sys; sys.path.insert(0, "/srv/run3/scratch/bike/blend")
from bike import *
from studio import _add
out, W, S, mode = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
solid = "wall" in sys.argv
X0, X1, Z0, Z1 = -2.75, 2.15, -.362, 1.85
if "crop" in sys.argv: X0, X1 = -.75, 1.65
start(unit="m")
s = bpy.context.scene
m = materials(frame="#efe3c4", worn=.10)
blue = surface("painted", "#1c49cf", rough=.32, worn=.22, name="rail")
iron = surface("steel", "#8d9196", name="iron"); enamel = surface("painted", "#ece4d0", rough=.3, worn=.18, name="enamel"); dark = surface("plastic", "#0c0b0b", rough=.6, name="slot")
ink = surface("plastic", "#1c1512", rough=.5, name="ink"); tile = surface("ceramic", "#f1ece0", rough=.12, name="tile"); paper = surface("paper", "#f7f3e8", name="note"); brass = m["brass"]
stone = surface("stone", "#8f8a82", rough=.75, name="pave"); kerb = surface("stone", "#a39d93", rough=.7, name="kerb")

# the rail: a tube on short arms
RY, RZ = -.235, .800
rail = tube("rail", [(-6, RY, RZ), (6, RY, RZ)], .0242, blue)
for x in (-3.05, -1.40, 1.90, 3.55):
    A_ = tube(f"arm{x}", [(x, RY, RZ), (x, RY + .10, RZ - .004), (x, .0, RZ - .010)], .0165, blue)
    disc(f"flange{x}", [(0, -.012), (.046, -.012), (.050, -.008), (.050, 0), (0, 0)], blue, (x, 0, RZ - .010), steps=40)
    rods(f"sleeve{x}", [((x - .030, RY, RZ), (x + .030, RY, RZ), .0285)], blue, 32)

# pavement slabs and kerb
D = 1.0
random.seed(8); x = -6.0
while x < 6:
    w = random.uniform(.62, .96)
    for y0, y1 in ((0, .52), (.525, D)):
        block(f"slab{x:.2f}{y0}", (w - .010, y1 - y0 - .006, .06), stone, (x + w / 2 + (.28 if y0 else 0), -(y0 + y1) / 2, -.03 - random.uniform(0, .0035)), bevel=.006)
    x += w
block("bed", (13, D, .05), dark, (0, -D / 2, -.045), bevel=0)
x = -6.0
while x < 6:
    w = random.uniform(1.0, 1.5); block(f"kerb{x:.2f}", (w - .008, .13, .20), kerb, (x + w / 2, -D - .068, -.10 + random.uniform(-.002, .002)), bevel=.014); x += w

if mode == "night":
    objs, _ = bike(m, "uomo", steer=9, crank=-32, turn=(4, 26))
    lean = math.radians(4.2)
    place(objs, Matrix.Translation((0, -.345, 0)) @ Matrix.Rotation(-lean, 4, "X"))
    # chain lock round the top tube and the rail, with a padlock
    cx = .545; yb = -.345 + .80 * math.tan(lean); zt = .803
    loop = [(cx - .004, yb - .030, zt + .012), (cx, yb + .01, zt + .050), (cx + .006, RY + .012, RZ + .044), (cx + .010, RY + .046, RZ + .002), (cx + .006, RY + .020, RZ - .052), (cx + .001, yb + .02, zt - .115), (cx - .006, yb - .026, zt - .098)]
    lk = tube("lock", loop, .0125, surface("cloth", "#23201d", name="sleeve"), closed=True)
    pl = block("padlock", (.046, .022, .040), brass, (cx - .006, yb - .034, zt - .142), bevel=.005); tube("shackle", [(cx - .020, yb - .034, zt - .124), (cx - .019, yb - .034, zt - .096), (cx - .006, yb - .034, zt - .084), (cx + .007, yb - .034, zt - .096), (cx + .008, yb - .034, zt - .124)], .0038, m["steel"])

# letterbox
bx, bz, bw, bh, bd = .40, 1.415, .275, .335, .098
block("box", (bw, bd, bh), enamel, (bx, -bd / 2, bz), bevel=.012)
hood = tube("hood", [(bx - bw / 2 - .008, -bd * .62, bz + bh / 2 + .002), (bx + bw / 2 + .008, -bd * .62, bz + bh / 2 + .002)], .0, enamel); bpy.data.objects.remove(hood)
prof = [(-.0, .0), (-.122, .0), (-.124, .008), (-.090, .026), (-.040, .036), (0, .038)]
v = [(x_, y_, bz + bh / 2 - .004 + z_) for x_ in (bx - bw / 2 - .012, bx + bw / 2 + .012) for y_, z_ in prof]; n = len(prof)
me = bpy.data.meshes.new("hood"); me.from_pydata(v, [], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)] + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(n - 1, 0, n, 2 * n - 1)]); soften(_add("hood", me, enamel), .003, 3)
sz = bz + .072
block("slot", (bw * .76, .004, .021), dark, (bx, -bd - .0004, sz), bevel=0)
fl = block("flap", (bw * .80, .0035, .042), iron, (bx, -bd - .019, sz + .020), bevel=.0012, turn=(-48, 0, 0))
block("door", (bw * .80, .004, .118), enamel, (bx, -bd - .0015, bz - .082), bevel=.0018)
disc("keyhole", [(0, -.007), (.0095, -.007), (.0105, -.005), (.0105, 0), (0, 0)], brass, (bx + .083, -bd - .003, bz - .078), steps=32); block("kh", (.0022, .003, .009), dark, (bx + .083, -bd - .0105, bz - .078), bevel=0)
font = bpy.data.fonts.load("/srv/run3/scratch/bike/dl-besley/Besley.ttf")
def text(t, size, at, mat, depth=.0008, bold=0.0):
    c = bpy.data.curves.new("t", "FONT"); c.body, c.font, c.size, c.align_x, c.align_y, c.extrude, c.offset = t, font, size, "CENTER", "CENTER", depth, bold
    o = _add("text", c, mat); o.location, o.rotation_euler = at, (math.radians(90), 0, 0); return o
text("LETTERE", .0335, (bx, -bd - .0006, bz + .013), ink, bold=.0007)
# the note, folded once, with the key on a string
nt = block("notepaper", (.092, .0012, .078), paper, (bx - .018, -bd - .020, sz - .012), bevel=0, turn=(-24, 6, 3)); block("notefold", (.092, .0012, .050), paper, (bx - .020, -bd - .0275, sz - .029), bevel=0, turn=(-12, 7, 3))
kx, kz = bx - .050, sz - .150
tube("string", [(bx - .030, -bd - .030, sz - .040), (bx - .040, -bd - .034, sz - .070), (kx + .004, -bd - .022, kz + .040), (kx, -bd - .013, kz + .013)], .0011, surface("cloth", "#c9b68c", name="string"))
hole = [(0, .013, .0045)]
key = plate("key", [(.013 * math.cos(a), .012 + .013 * math.sin(a)) for a in np.linspace(-1.15, math.pi + 1.15, 22)] + [(-.0042, -.004), (-.0042, -.040), (0, -.045), (.0042, -.040), (.0042, -.034), (.0095, -.032), (.0095, -.027), (.0042, -.025), (.0042, -.021), (.0085, -.019), (.0085, -.013), (.0042, -.011), (.0042, -.004)], .0022, brass, holes=[(0, .014, .0050)], at=(kx, -bd - .012, kz), turn=(90, 7, 0), bevel=.0004)
# number 14
tx, tz = .735, 1.495
block("tile", (.150, .012, .150), tile, (tx, -.006, tz), bevel=.004)
fr_ = [(tx + a * .066, -.0124, tz + b * .066) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; rods("tileline", [(fr_[i], fr_[(i + 1) % 4], .0011) for i in range(4)], ink, 6)
text("14", .098, (tx, -.0125, tz - .002), ink, bold=.0022)

# the wall
pl_ = surface("plaster", "#b85238", name="wall")
me = bpy.data.meshes.new("wall"); me.from_pydata([(-9, 0, -.0), (9, 0, -.0), (9, 0, 7), (-9, 0, 7)], [], [(0, 1, 2, 3)]); wl = _add("wall", me, pl_); wl.is_shadow_catcher = not solid

# camera: level, eight metres away, so the wall keeps its scale
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam
CD, CZ = 8.0, 1.40; cam.location = ((X0 + X1) / 2, -CD, CZ); cam.rotation_euler = (math.radians(90), 0, 0)
w, h = X1 - X0, Z1 - Z0; H = round(W * h / w); cam.data.sensor_fit = "HORIZONTAL"; cam.data.sensor_width = 36; cam.data.lens = 36 * CD / w; cam.data.shift_y = ((Z0 + Z1) / 2 - CZ) / w

# light
bgw = s.world; bgw.node_tree or setattr(bgw, "use_nodes", True); bg = next(n for n in bgw.node_tree.nodes if n.type == "BACKGROUND")
def lamp_(kind, at, to, power, colour, **k):
    d = bpy.data.lights.new("l", kind); d.energy, d.color = power, colour
    for a, b in k.items(): setattr(d, a, b)
    o = bpy.data.objects.new("l", d); s.collection.objects.link(o); o.location = at; o.rotation_euler = (V(to) - V(at)).to_track_quat("-Z", "Y").to_euler(); return o
if mode == "night":
    bg.inputs[0].default_value = (.045, .070, .150, 1); bg.inputs[1].default_value = .42
    lamp_("SPOT", (-1.75, -3.3, 2.95), (-.05, 0, 1.0), 620, (1.0, .66, .34), spot_size=math.radians(74), spot_blend=.95, shadow_soft_size=.045)
    lamp_("AREA", (3.6, -2.5, 2.0), (.6, -.3, .6), 9, (.45, .60, 1.0), size=1.6)
else:
    bg.inputs[0].default_value = (.62, .66, .78, 1); bg.inputs[1].default_value = .62
    d = V((1.5, -1, .55)); lamp_("SUN", d * 4, (0, 0, 0), 4.6, (1.0, .82, .60), angle=math.radians(.9))
a = __import__("studio")._render(W, H, S, not solid, float(next((q[4:] for q in sys.argv if q.startswith("exp=")), 0)))
if not solid: a = a
np.save(out + ".npy", a) if W > 1500 else None
from PIL import Image
if not solid:   # look at it on the wall's colour
    base = np.array([.55, .22, .15]) * (.55 if mode == "night" else 1.2); k = a[..., 3:4]; a = np.concatenate([a[..., :3] * k + base * (1 - k), np.ones_like(k)], -1) if "flat" in sys.argv else a
Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(out); print("done", out, W, H)
