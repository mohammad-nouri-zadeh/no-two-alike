import sys, math, bpy
sys.path.insert(0, "/srv/run3/skill-b/scripts/blender")
from studio import *
from mathutils import Vector

FIN = {"alu": None, "green": "#1f3d2c", "brick": "#76291a"}
JZ = 1.42  # ball joint height, dm

def build(finish, tilt, mode, aspect=1.43):
    start(unit="dm")
    alu = surface("brushed", "#cfd0d0", rough=.34, marks=.2, name="alu")
    body = alu if finish == "alu" else surface("painted", FIN[finish], rough=.28, marks=.2, name="body")
    foot = surface("rubber")
    lathe("foot", [(0,0),(.50,0),(.50,.03),(0,.03)], foot, smooth=0)
    lathe("base", [(0,.025),(.53,.025),(.55,.045),(.55,.235),(.53,.258),(.2,.262),(.17,.25),(0,.25)], body, smooth=2)
    lathe("collar", [(0,.25),(.11,.25),(.10,.30),(.06,.31),(0,.31)], alu, smooth=1)
    lathe("stem", [(0,.29),(.058,.29),(.058,JZ-.05),(0,JZ-.05)], alu, smooth=0, steps=64)
    head = bpy.data.objects.new("pivot", None); bpy.context.scene.collection.objects.link(head); head.location = (0,0,JZ)
    R = .45; C = .10 + R      # sphere centre above joint
    parts = [lathe("ball", [(0,-.095),(.07,-.065),(.095,0),(.07,.065),(0,.095)], alu, smooth=3)]
    a = math.radians(68)     # cup reaches this far up the glass from its bottom
    outer = [((R+.022)*math.sin(t), C-(R+.022)*math.cos(t)) for t in [a*i/16 for i in range(17)]]
    inner = [((R+.002)*math.sin(t), C-(R+.002)*math.cos(t)) for t in [a*i/16 for i in range(17)]][::-1]
    parts.append(lathe("cup", outer+inner, body, smooth=0))
    parts.append(lathe("neck", [(0,.06),(.085,.07),(.075,C-R),(0,C-R)], alu, smooth=1))
    glow = 26 if mode == "night" else 0
    glass = surface("opal", "#ffe2b4" if mode == "night" else "#f4f1ea", glow=glow or 0.0, marks=.15)
    g = [(R*math.sin(t), C-R*math.cos(t)) for t in [a*.98+(math.pi-a*.98)*i/40 for i in range(41)]]
    g[-1] = (0, C+R)
    parts.append(lathe("glass", g, glass, smooth=0, steps=160))
    for o in parts:
        o.parent = head
    head.rotation_euler = (0, math.radians(tilt), 0)

    s = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera = cam
    cam.data.lens = 85
    look = Vector((.3, 0, 1.72) if mode == 'night' else (.12, 0, 1.22)); r = math.radians(7); d = (6.2 if mode == 'night' else 3.3)*85/36
    cam.location = look + Vector((0, -math.cos(r), math.sin(r)))*d
    cam.rotation_euler = (look-cam.location).to_track_quat("-Z","Y").to_euler()

    if mode == "night":
        wall(1.1, False, mat=surface("plaster", "#b8aa98", rough=.9, name="wallm"))
        floor(False, mat=surface("wood", "#6e4a30", rough=.45))
        # cool fill so that the dark side still reads
        s.world.use_nodes = True
        bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")
        bg.inputs[0].default_value = (.35,.45,.7,1); bg.inputs[1].default_value = .025
        f = bpy.data.lights.new("fill", "AREA"); f.energy = 9; f.size = 2; f.color = (.6,.72,1)
        fo = bpy.data.objects.new("fill", f); s.collection.objects.link(fo); fo.location = (-5,-4,3)
        fo.rotation_euler = (Vector((0,0,1.5))-fo.location).to_track_quat("-Z","Y").to_euler()
        # the light leaves the open side of the glass: a soft cone along the head's axis
        L = bpy.data.lights.new("beam", "SPOT"); L.energy = 2100; L.color = (1,.66,.36)
        L.spot_size = math.radians(112); L.spot_blend = 1.0; L.shadow_soft_size = .3
        lo = bpy.data.objects.new("beam", L); s.collection.objects.link(lo); lo.parent = head
        lo.location = (0,0,C+R+.03); lo.rotation_euler = (math.radians(180),0,0)
    else:
        wall(1.6, False, mat=surface("plaster", "#e8e2d8", rough=.9, name="wallm"))
        floor(False, mat=surface("plaster", "#d9d0c2", rough=.8, name="floorm"))
        light("window")

def shot(path, finish, tilt, mode, w, h, samples):
    build(finish, tilt, mode)
    still(path, w, h, samples=samples, transparent=False)

if __name__ == "__main__":
    out = sys.argv[1]
    if sys.argv[2] == "night":
        for i in range(13):
            shot(f"{out}/n{i:02d}.webp", "brick", i*7.5, "night", 1200, 840, 28)
    else:
        for f in FIN:
            for t in (0, 45, 90):
                shot(f"{out}/d-{f}-{t}.webp", f, t, "day", 900, 900, 32)
