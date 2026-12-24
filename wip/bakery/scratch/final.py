"""Final pictures. For each: <name>.png with its shadow, and <name>-cut.png, the same thing alone (its exact outline)."""
import sys, math, time, os
sys.path.insert(0, '/srv/run3/scratch/bakery/blend')
import numpy as np, bpy
import scene as S, breads as B
from make import body, tray, on_top, RAW, DONE
from loaf import loaf

def turn(objs, deg, at):
    for o in objs:
        o.rotation_euler = (0, 0, math.radians(deg)); o.location = (at[0] * S.BU, at[1] * S.BU, 0)

def build(name):
    kind, state = name.split('-')[:2]
    v = int(name.split('-')[2]) if name.count('-') > 1 else 0
    k = 1.0 if state == 'baked' else 0.0
    rad = DONE if k else RAW
    if kind == 'loaf':
        g, z, m, a, z0, _ = loaf(k, step=.24)
        body('loaf', (g, z, m, a, z0), rad, (1.2, .16), D=22); return (340, 340), (22, -22), 1500 if not k else 1100
    if kind == 'baguette':
        body('baguette', B.baguette(k, along=90, step=.3, seed=[7, 21, 34][v]), rad, (1.2, .13), D=14); return (130, 640), (12, -12), 1700
    if kind == 'baguettes':
        for i, (dy, dx, r) in enumerate(((84, -6, 1.2), (0, 8, -.8), (-84, -3, .9))):
            turn(body(f'b{i}', B.baguette(k, along=0, step=.36, seed=[7, 21, 34][i]), rad, (1.2, .13), D=14), r, (dx, dy))
        return (640, 300), (12, -12), 1200
    if kind == 'croissant':
        body('croissant', B.croissant(k, step=.16, seed=[3, 14, 25][v]), rad, None, D=12, coat_rough=.18); return (236, 200), (16, -16), 700
    if kind == 'brioche':
        if not k:
            made = list(B.brioche(k, seed=[5, 12][v])); made[1] = made[1] * 1.04
            body('tin', B.tin(), rad, None, D=4)
            for mt in bpy.data.materials:
                if mt.name == 'tin': next(x for x in mt.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Metallic'].default_value = .92
            body('brioche', tuple(made), rad, None, D=8, lift=2, coat_rough=.14)
        else: body('brioche', B.brioche(k, seed=5), rad, None, D=10, coat_rough=.16)
        return (142, 142), (10, -10), 520
    if kind == 'tart':
        body('tart', B.tart(k, step=.24), rad, (1.1, .08), D=9, coat_rough=.16); return (310, 310), (12, -12), 1100
    if kind == 'focaccia':
        made = B.focaccia(k, step=.44, w=560, h=372)
        tray(602, 402); body('focaccia', made, rad, (1.4, .18), D=8, lift=2.2, coat_rough=.14)
        on_top((made[0], made[1] + 2.2, made[2], made[3], made[4])); return (650, 450), (10, -10), 1300

if __name__ == '__main__':
    n = int(os.environ.get('N', 56))
    for name in sys.argv[1:]:
        t = time.time(); S.reset()
        size, at, px = build(name)
        px = round(px * float(os.environ.get('K', 1)))
        S.camera(*size, at); S.light(rise=37, fill=.36); fl = S.floor(True)
        S.shoot(f'{os.environ.get("OUTD","f")}/{name}.png', px, n, view='Khronos PBR Neutral', look='None')
        fl.hide_render = True
        S.shoot(f'{os.environ.get("OUTD","f")}/{name}-cut.png', px, 6, view='Khronos PBR Neutral', look='None')
        print('DONE', name, round(time.time() - t), 's', flush=True)
