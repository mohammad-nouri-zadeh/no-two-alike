"""make.py <bread> <raw|baked> <pixels> <out.png> [grid step] [samples] [seed] : one bread, straight from above, on nothing but its shadow."""
import sys, math, time
sys.path.insert(0, '/srv/run3/scratch/bakery/blend')
import numpy as np
from scipy import ndimage as ndi
import bpy, bmesh
import scene as S
import breads as B
from field import *

def body(name, made, sss_r, bump, at=(0, 0), lift=0.0, coat_rough=.2, D=16):
    g, z, mask, attrs, z0 = made
    m = S.skin(name, sss=1, radius=sss_r, bump=bump, coat_rough=coat_rough)
    o = S.grid_mesh(name, g, z + lift, mask, attrs, m, at)
    dist = ndi.distance_transform_edt(mask) * g.step
    under = z0 * (1 - np.sqrt(np.clip(1 - (1 - np.clip(dist / D, 0, 1)) ** 2, 0, 1))) + .05
    u = S.grid_mesh(name + ' under', g, under + lift, mask, attrs, m, at, step=2, flip=True)
    return [o, u]

def tray(w=402, h=602, step=.8):
    g = Grid(w + 8, h + 8, step, 2)
    R = 40
    cx, cy = np.maximum(np.abs(g.x) - (w / 2 - R), 0), np.maximum(np.abs(g.y) - (h / 2 - R), 0)
    din = np.where((cx > 0) & (cy > 0), R - np.hypot(cx, cy), np.minimum(w / 2 - np.abs(g.x), h / 2 - np.abs(g.y)))
    mask = din > 0
    roll = 27 + 2.2 * np.sqrt(np.clip(1 - ((din - 4) / 4) ** 2, 0, 1))
    wall = 2 + 25 * smooth(19, 8, din)
    z = np.where(din < 8, roll, wall)
    n = g.noise(10, 80, 1.4); f = g.noise(1.2, 9, 1.0)
    col = mix(lin('#23292e'), lin('#3a4249'), np.clip(.4 + .25 * n + .1 * f, 0, 1))
    col = mix(col, lin('#5d5348'), .35 * smooth(.6, 1.8, n))
    m = S.plain('tray', '#30373c', .38, .75)
    t = m.node_tree; p = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED')
    a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'col'; t.links.new(a.outputs['Color'], p.inputs['Base Color'])
    return S.grid_mesh('tray', g, z, mask, dict(col=col), m)

def on_top(made, seed=5):
    """Rosemary and coarse salt on the focaccia."""
    g, z, mask, _, _ = made
    r = np.random.default_rng(seed)
    def height(x, y):
        i, j = int((g.ny - 1) / 2 - y / g.step), int(x / g.step + (g.nx - 1) / 2)
        return z[i, j] if 0 <= i < g.ny and 0 <= j < g.nx and mask[i, j] else None
    leaf = S.plain('rosemary', '#3f5230', .55); leaf2 = S.plain('rosemary dry', '#5d6636', .6)
    salt = S.plain('salt', '#fbfaf6', .25, coat=.4)
    def add(mesh, mat, name):
        me = bpy.data.meshes.new(name); mesh.to_mesh(me); mesh.free(); me.shade_smooth(); me.materials.append(mat)
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
    from mathutils import Matrix, Euler
    for mat, count in ((leaf, 30), (leaf2, 14)):
        bm = bmesh.new()
        for _ in range(count):
            x0, y0 = (r.random() - .5) * g.nx * g.step * .86, (r.random() - .5) * g.ny * g.step * .9
            a0 = r.random() * 6.3
            for _k in range(r.integers(2, 6)):
                x, y, a = x0 + r.normal() * 9, y0 + r.normal() * 9, a0 + r.normal() * .7
                h = height(x, y)
                if h is None: continue
                L = 9 + r.random() * 7
                M = Matrix.Translation((x * S.BU, y * S.BU, (h + 1.3) * S.BU)) @ Euler((r.normal() * .12, r.normal() * .14, a)).to_matrix().to_4x4() @ Matrix.Diagonal((L * S.BU, 1.5 * S.BU, 1.0 * S.BU, 1))
                bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1, matrix=M)
        add(bm, mat, 'needles')
    bm = bmesh.new()
    for _ in range(420):
        x, y = (r.random() - .5) * g.nx * g.step * .94, (r.random() - .5) * g.ny * g.step * .96
        h = height(x, y)
        if h is None: continue
        s_ = (.9 + r.random() ** 2 * 2.0)
        M = Matrix.Translation((x * S.BU, y * S.BU, (h + s_ * .35) * S.BU)) @ Euler(tuple(r.random(3) * 6)).to_matrix().to_4x4() @ Matrix.Diagonal((s_ * S.BU * 1.2, s_ * S.BU, s_ * S.BU * .8, 1))
        bmesh.ops.create_cube(bm, size=1.4, matrix=M)
    o = add(bm, salt, 'salt'); 
    for p in o.data.polygons: p.use_smooth = False

RAW, DONE = (5, 3, 1.6), (2.2, 1.2, .5)
if __name__ == '__main__':
    bread, state, px, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
    k = 1.0 if state == 'baked' else 0.0
    step = float(sys.argv[5]) if len(sys.argv) > 5 and float(sys.argv[5]) > 0 else None
    n = int(sys.argv[6]) if len(sys.argv) > 6 else 32
    seed = int(sys.argv[7]) if len(sys.argv) > 7 else None
    o = {} if step is None else dict(step=step)
    if seed: o['seed'] = seed
    t = time.time()
    S.reset()
    rad = DONE if k > .5 else RAW
    if bread == 'loaf':
        from loaf import loaf
        g, z, mask, at, z0, rho = loaf(k, **{**dict(step=.5), **o})
        body('loaf', (g, z, mask, at, z0), rad, (1.2, .20), D=22); S.camera(340, 340, (22, -22))
    elif bread.startswith('baguette'):
        up = 0 if bread.endswith('-h') else 90
        body('baguette', B.baguette(k, along=up, **o), rad, (1.2, .16), D=14)
        S.camera(130, 640, (12, -12)) if up else S.camera(640, 130, (12, -12))
    elif bread == 'croissant':
        body('croissant', B.croissant(k, **o), rad, None, D=12, coat_rough=.18); S.camera(236, 200, (16, -16))
    elif bread == 'brioche':
        if k < .5:
            made = list(B.brioche(k, **o)); tg = B.tin()
            body('tin', tg, rad, None, D=4)
            for m in bpy.data.materials:
                if m.name == 'tin':
                    p = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); p.inputs['Metallic'].default_value = .92
            made[1] = made[1] * 1.04
            body('brioche', tuple(made), rad, None, D=8, lift=2, coat_rough=.14)
        else: body('brioche', B.brioche(k, **o), rad, None, D=10, coat_rough=.16)
        S.camera(142, 142, (10, -10))
    elif bread == 'tart':
        body('tart', B.tart(k, **o), rad, (1.1, .10), D=9, coat_rough=.16); S.camera(310, 310, (12, -12))
    elif bread == 'focaccia':
        made = B.focaccia(k, **o)
        tray(); body('focaccia', made, rad, (1.4, .22), D=8, lift=2.2, coat_rough=.14); on_top((made[0], made[1] + 2.2, made[2], made[3], made[4]))
        S.camera(450, 650, (10, -10))
    S.light(rise=37, fill=.36); S.floor(True)
    print(bread, state, 'built', round(time.time() - t, 1), flush=True)
    S.shoot(out, px, n, view='Khronos PBR Neutral', look='None')
