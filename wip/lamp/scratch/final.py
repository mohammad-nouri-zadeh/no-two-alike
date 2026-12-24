"""Renders every layer in scene-linear light. Skips what is there. python3 final.py wide|tall [stops]"""
import sys; sys.path.insert(0, '/srv/run3/scratch/lamp/blend')
from stops import *
OUT = '/srv/run3/scratch/lamp/final/'
form = sys.argv[1]
names = sys.argv[2].split(',') if len(sys.argv) > 2 else [n for n in STOPS if form in STOPS[n]]
K = dict(chicco=30, sit=30, lean=29, lie=24, dim=30, this=22) if form == 'wide' else dict(chicco=26, sit=27, lean=23.5, dim=26, this=20)
SPP = 40
DENSE = 52 if form == 'wide' else 40
log = lambda *a: print(*a, flush=True)


def shoot(name, reg, k, spp, stand=None, transparent=False):
    path = OUT + name + '.npz'
    if os.path.exists(path):
        return
    px = (round((reg[1] - reg[0]) * k), round((reg[3] - reg[2]) * k))
    old = bpy.context.scene.camera
    camera(*reg, *px, stand=stand)
    if old: bpy.data.objects.remove(old)
    setup(spp, 3)
    c = bpy.context.scene.cycles
    c.adaptive_threshold, c.adaptive_min_samples = .025, 10
    bpy.context.scene.render.film_transparent = transparent
    t = time.time(); a = linear()
    np.savez_compressed(path, a=a.astype(np.float16), reg=np.array(reg), k=k)
    log(f'{name} {px[0]}x{px[1]} {time.time() - t:.0f} s')


def show(kind, part=None):
    """kind 'plate': everything but the heads. 'cup' / 'glass': only that part of the first lamp."""
    for o in bpy.data.objects:
        if o.type not in ('MESH', 'CURVE'): continue
        o.is_holdout = False
        head = o.name.startswith(('cup', 'glass'))
        o.visible_camera = (not head) if kind == 'plate' else (True if kind == 'all' else False)
    if kind in ('cup', 'glass'):
        part[kind].visible_camera = True
        if kind == 'cup':
            part['glass'].visible_camera = True; part['glass'].is_holdout = True


for name in names:
    tilts = STOPS[name].get('tilts') or [None]
    reg = CAM[(name, form)]; stand = (reg[0] + reg[1]) / 2
    for i, tilt in enumerate(tilts):
        tag = f'{name}_{form}'
        want = [f'{tag}_lamp{i}', f'{tag}_cup{i}_day', f'{tag}_cup{i}_lamp']
        if i == 0: want += [f'{tag}_day', f'{tag}_glass']
        if name == 'this': want = [f'{tag}_{x}' for x in ('day', 'lamp0', 'lamp1', 'lamp2', 'cup0_day', 'cup1_day', 'cup2_day')]
        if all(os.path.exists(OUT + w + '.npz') for w in want): continue
        S, meta, heads = build(name, form, tilt)
        glass_on(heads, -1)
        if i == 0: json.dump(meta, open(OUT + f'{tag}.json', 'w'))
        two = len(S[form]['rows']) == 2
        if name == 'this':
            show('all')
            only_lamp('day'); shoot(f'{tag}_day', reg, K[name], SPP)
            for j in range(3):
                only_lamp(j); shoot(f'{tag}_lamp{j}', reg, K[name], SPP)
            only_lamp('day')
            for j, (parts, b) in enumerate(heads):
                L = meta['lamps'][j]; near = 400 / (400 + L['y'])
                cx, cz = stand + (L['x'] - stand) * near, 60 + (L['z'] - 60) * near
                h = 4.3 * near
                show('cup', parts); shoot(f'{tag}_cup{j}_day', (cx - h, cx + h, cz - h, cz + h), DENSE * .5, 12, stand, True)
            continue
        show('plate')
        if i == 0:
            only_lamp('day'); shoot(f'{tag}_day', reg, K[name], SPP)
        only_lamp(0); shoot(f'{tag}_lamp{i}', reg, K[name], SPP)
        parts = heads[0][0]; L = meta['lamps'][0]; near = 400 / (400 + L['y'])
        cx, cz = stand + (L['x'] - stand) * near, 60 + (L['z'] - 60) * near
        h = 4.3 * near
        show('cup', parts)
        only_lamp('day'); shoot(f'{tag}_cup{i}_day', (cx - h, cx + h, cz - h, cz + h), DENSE / near, 48, stand, True)
        only_lamp(0); shoot(f'{tag}_cup{i}_lamp', (cx - h, cx + h, cz - h, cz + h), DENSE / near, 48, stand, True)
        if i == 0:
            show('glass', parts); a = math.radians(L['tilt'])
            gx, gz, g = cx + LEVER * near * math.sin(a), cz + LEVER * near * math.cos(a), 5.0 * near
            only_lamp('day'); shoot(f'{tag}_glass', (gx - g, gx + g, gz - g, gz + g), DENSE / near, 48, stand, True)
log('finished', form)
