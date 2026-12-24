import sys, math, random
sys.path.insert(0, "/srv/run3/skill-b/scripts/blender")
sys.dont_write_bytecode = True
from studio import *
start(unit="dm")
en = surface("ceramic", "#e9ece8"); blue = surface("ceramic", "#1f3f9a")
R = 2.3
bowl = lathe("bowl", [(0, .06), (1.35, .06), (1.6, .12), (1.98, .75), (2.12, 1.05), (2.32, 1.08), (2.34, 1.02), (2.15, .98), (1.66, .02), (1.35, 0), (0, 0)], en, smooth=2)
rim = lathe("rim", [(2.25, 1.075), (2.31, 1.11), (2.37, 1.07), (2.37, 1.0), (2.31, .985), (2.26, 1.02)], blue, smooth=2)
rub = surface("rubber", "#1a1a1c", rough=.42)
pts = []
for i in range(14):
    a = i / 14 * 2 * math.pi
    r = 1.62 + .16 * math.sin(3 * a + .6)
    pts.append((r * math.cos(a) * 1.0 + .75, r * math.sin(a) * .92 + .55, .62 + .42 * max(0, math.cos(a - .7)) * 1.5))
tb = tube("tube", pts, .135, rub, closed=True)
hole = Vector((.75 - 1.0, .55 - 1.18, .72))
gl = bpy.data.materials.new("water"); gl.use_nodes = True
b = gl.node_tree.nodes["Principled BSDF"]; b.inputs["Transmission Weight"].default_value = 1; b.inputs["Roughness"].default_value = 0; b.inputs["IOR"].default_value = 1.33; b.inputs["Base Color"].default_value = (.86, .95, .96, 1)
nz = gl.node_tree.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.2; nz.inputs["Detail"].default_value = 1
bp = gl.node_tree.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .22; bp.inputs["Distance"].default_value = .25
gl.node_tree.links.new(nz.outputs[0], bp.inputs["Height"]); gl.node_tree.links.new(bp.outputs[0], b.inputs["Normal"])
w = lathe("water", [(0, .86), (2.05, .86)], gl, smooth=0); w.visible_shadow = False
air = bpy.data.materials.new("air"); air.use_nodes = True
a = air.node_tree.nodes["Principled BSDF"]; a.inputs["Transmission Weight"].default_value = 1; a.inputs["Roughness"].default_value = 0; a.inputs["IOR"].default_value = 1.25
random.seed(4)
def ball(p, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=24, ring_count=12); o = bpy.context.object; o.data.materials.append(m); o.data.shade_smooth()
for i in range(46):
    r = random.uniform(.018, .06); ang = random.random() * 6.28; d = random.random() ** .7 * .36
    ball((hole.x + math.cos(ang) * d, hole.y + math.sin(ang) * d, .865), r, air)
table(surface("wood", "#8a5a34", worn=.5), front=1.2)
light("window", turn=-60, rise=48, strength=1.25)
frame([bowl], turn=12, rise=58, lens=70, margin=.72, aspect=1440/900, shift=(-.16, .02))
still("basin.png", 960, 600, samples=int(sys.argv[1]) if len(sys.argv) > 1 else 40, transparent=False)
