"""The four loan bikes as shadows: white where they stop the light."""
import sys; sys.path.insert(0, "/srv/run3/scratch/bike/blend")
import bike as B
from bike import *
B.THICK = 1.7
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1200
start(unit="m")
g = bpy.data.materials.new("white"); t = g.node_tree; t.nodes.clear(); e = t.nodes.new("ShaderNodeEmission"); out = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(e.outputs[0], out.inputs[0])
class M(dict):
    def __missing__(self, k): return g
m = M()
row = [("olanda", dict(steer=-14, crank=58, childseat=True, rack=True, basket=False, turn=(7, 13), stand=True)),
       ("donna", dict(steer=10, crank=-38, basket=True, rack=True, turn=(3, 31), stand=True)),
       ("graziella", dict(steer=-9, crank=20, rack=True, turn=(11, 5), stand=True, spokes=28)),
       ("uomo", dict(steer=16, crank=-70, rack=True, crate=True, turn=(0, 17), stand=True))]
xs = [0, 1.66, 3.36, 4.86]
for (kind, o), x in zip(row, xs):
    objs, _ = bike(m, kind, **o); place(objs, Matrix.Translation((x, 0, 0)))
s = bpy.context.scene; s.world.node_tree or setattr(s.world, "use_nodes", True)
bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = (0, 0, 0, 1)
x0, x1, zt = -.46, 6.46, 1.30
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = x1 - x0; H = round(W * zt / (x1 - x0)); cam.location = ((x0 + x1) / 2, -20, zt / 2); cam.rotation_euler = (math.radians(90), 0, 0); cam.data.clip_end = 60
r = s.render; r.resolution_x, r.resolution_y = W, H; s.cycles.samples = 48; s.cycles.use_denoising = False; s.cycles.max_bounces = 0; s.view_settings.view_transform = "Standard"
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "BW"; r.filepath = "/srv/run3/scratch/bike/blend/row.png"; bpy.ops.render.render(write_still=True); print("row", W, H)
