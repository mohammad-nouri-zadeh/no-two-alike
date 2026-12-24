import sys, math
sys.path.insert(0, "/srv/run3/skill-b/scripts/blender")
sys.dont_write_bytecode = True
from studio import *
start(unit="cm")
alu = surface("aluminium", "#c9ccce"); steel = surface("steel", "#b9bdc1"); red = surface("painted", "#b5372a", worn=.25); blk = surface("rubber", "#19191a"); br = surface("brass", "#b98d43")
R = 31.0
rim = lathe("rim", [(R - 1.5, -.55), (R - .9, -1.05), (R + .1, -1.12), (R + .75, -1.1), (R + .75, -.95), (R + .2, -.9), (R - .1, 0), (R + .2, .9), (R + .75, .95), (R + .75, 1.1), (R + .1, 1.12), (R - .9, 1.05), (R - 1.5, .55), (R - 1.62, 0), (R - 1.5, -.55)], alu, steps=360, smooth=1, axis="X")
hub = lathe("hub", [(.5, -5), (.9, -4.8), (.9, -3.2), (3, -3), (3, -2.7), (1.4, -2.3), (1.2, 0), (1.4, 2.3), (3, 2.7), (3, 3), (.9, 3.2), (.9, 4.8), (.5, 5)], alu, smooth=2, axis="X")
for side in (-1, 1):
    for i in range(18):
        h = math.radians(i * 20 + (10 if side > 0 else 0)); e = h + math.radians(-60 if i % 2 else 60)
        p0 = Vector((side * 2.85, 2.6 * math.cos(h), 2.6 * math.sin(h))); p1 = Vector((side * .1, (R - 1.6) * math.cos(e), (R - 1.6) * math.sin(e)))
        tube(f"s{side}{i}", [p0, p1], .09, steel)
        d = (p1 - p0).normalized(); tube(f"n{side}{i}", [p1 - d * 1.3, p1 + d * .1], .2, br)
top = 31
for s in (-1, 1):
    tube(f"arm{s}", [(s * 12, 0, -10), (s * 12, 0, 18), (s * 9, 0, 27), (s * 4.6, 0, top)], .9, red)
    lathe_o = lathe(f"pin{s}", [(0, 0), (.12, .15), (.28, .8), (.3, 3.2), (0, 3.2)], steel, axis="X"); lathe_o.location = (s * (1.28 if s > 0 else 1.75), 0, top); lathe_o.scale = (s, 1, 1)
wall(26, False, mat=surface("plaster", "#31474a"))
light("window", turn=-62, rise=28)
frame([rim], turn=14, rise=6, lens=85, margin=.42, aspect=1440/900, shift=(.17, -.62))
still("stand.png", 960, 600, samples=int(sys.argv[1]) if len(sys.argv) > 1 else 40, transparent=False)
