"""Every still life on the page. python3 stops.py <stop> <wide|tall> <width px> <samples> <out dir> [passes]"""
import sys, json; sys.path.insert(0, '/srv/run3/scratch/lamp/blend')
from chicco import *

UP = dict(chicco=16.5, sit=18.0, lean=22.5, this=20.5)        # height of the upper step on the tall sheet
DOWN = -24.0     # how far in front the lower step's lamp line lies
F = {'red': 'red', 'green': 'green', 'alu': 'alu'}

# text, lamps, and the piece of the world to show: x0 x1 z0 z1 in cm, in the plane of the (first) lamp
STOPS = {
    'chicco': dict(set='red', wide=dict(rows=['Ch*cco']), tall=dict(rows=['Ch*', 'cco']), lamps=[('red', 32)], tilts=[0, 22.5, 45, 67.5, 90]),
    'sit':    dict(set='red', wide=dict(rows=['S*t up']), tall=dict(rows=['S*t', 'up']), lamps=[('red', 0)]),
    'lean':   dict(set='green', wide=dict(rows=['Lean *n']), tall=dict(rows=['Lean', '*n']), lamps=[('green', 45)], lean=13),
    'lie':    dict(set='alu', wide=dict(rows=['L*e down']), lamps=[('alu', 90)]),
    'dim':    dict(set='alu', wide=dict(rows=['D*m']), tall=dict(rows=['D*m']), lamps=[('alu', 50)]),
    'this':   dict(set='red', wide=dict(rows=['Th*s *s *t']), tall=dict(rows=['Th*s', '*s *t']), lamps=[('red', 0), ('green', 45), ('alu', 90)]),
}


# the piece of the world each picture shows, in cm in the plane of the first lamp: x0 x1 z0 z1 (z from the first lamp's own table)
CAM = {
    ('chicco', 'wide'): (-29, 35, -9.5, 28.5), ('sit', 'wide'): (-22, 42, -9.5, 28.5), ('lean', 'wide'): (-48, 18, -9.5, 29.5),
    ('lie', 'wide'): (-32, 64, -16, 42), ('dim', 'wide'): (-32, 32, -9.5, 28.5), ('this', 'wide'): (-29, 63, -17, 36),
    ('chicco', 'tall'): (-21.2, 11.6, -26, 48), ('sit', 'tall'): (-15, 15.2, -26, 48), ('lean', 'tall'): (-2.4, 34.6, -26, 48),
    ('dim', 'tall'): (-13.4, 17.4, -36, 42), ('this', 'tall'): (-25.6, 20.6, -48, 56),
}


def letters_paint(fin):
    if fin == 'alu':
        return st.surface("brushed", "#c4c7ca", rough=.32, name="letters", marks=.2) if not PLAIN else flat("letters", "#c3c6c9", .52, 1.0)
    return paint('letters', FINISH[fin]['letters'], rough=.40)


def build(name, form, tilt=None):
    S = STOPS[name]; rows = S[form]['rows']; fin = S['set']
    start(unit="cm")
    lamps = [(f, (tilt if tilt is not None else t)) for f, t in S['lamps']]
    two = len(rows) == 2
    up = UP.get(name, 0.0)
    room(fin, steps=((up, -9.0), (0.0, DOWN - 9.0)) if two else ((0.0, -9.0),))
    mat = letters_paint(fin)
    meta, used, heads = dict(stop=name, form=form, set=fin, rows=[], lamps=[]), 0, []
    kw = dict(bevel=.15)
    if (name, form) == ('this', 'tall'): kw.update(half=3.5, space=3.2, tuck=2.9, lying=11.8)
    if S.get('lean'): kw['lean'] = S['lean']
    placed = []
    for i, r in enumerate(rows):
        n = r.count('*')
        at = (0, 0 if i == 0 else DOWN, up if (two and i == 0) else 0.0)
        L = line(r, lamps[used:used + n], fin, mat, at=at, **kw)
        placed.append((L, at, lamps[used:used + n])); used += n
    # rows share a left edge as the camera sees them: the lower step is nearer, so it looks a little larger
    cam = CAM[(name, form)]
    if two:
        near = 400 / (400 + DOWN)
        cx = (cam[0] + cam[1]) / 2
        a, b = placed[0][0], placed[1][0]
        at_screen = lambda u: cx + (u - cx) / near
        if name in ('chicco', 'sit'):
            dx = at_screen(a['x0']) - b['x0']
        elif name == 'lean':
            dx = at_screen(a['x1'] - .5) - b['x1']            # "in" sits under the end of "Lean"
        else:
            dx = cx - (b['x0'] + b['x1']) / 2
        for o in b['letters']: o.location.x += dx
        b['axes'] = [v + dx for v in b['axes']]; b['x0'] += dx; b['x1'] += dx
        b['spans'] = [(c, u + dx, v + dx) for c, u, v in b['spans']]
    k = 0
    for L, at, ls in placed:
        for ax, (f, t) in zip(L['axes'], ls):
            pos = (ax, at[1], at[2])
            parts = lamp_object(f, t, pos)
            b = bulb(t, at=pos, name=f"bulb{k}")
            heads.append((parts, b)); meta['lamps'].append(dict(finish=f, tilt=t, x=ax, y=at[1], z=at[2] + JOINT)); k += 1
        meta['rows'].append(dict(x0=L['x0'], x1=L['x1'], z=at[2], y=at[1], spans=L['spans']))
    dusk(1.0)
    return S, meta, heads


def only_lamp(k):
    """k: 'day' or the number of the lamp that is on."""
    s = bpy.context.scene
    bpy.data.objects["window"].hide_render = k != 'day'
    bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[1].default_value = .10 if k == 'day' else 0.0
    for o in bpy.data.objects:
        if o.name.startswith("bulb"): o.hide_render = o.name != f"bulb{k}"


def glass_on(heads, k):
    for i, (parts, b) in enumerate(heads):
        m = parts["glass"].data.materials[0]
        for n in m.node_tree.nodes:
            if n.type == "MATH":
                n.inputs[1].default_value, n.inputs[2].default_value = (-.45, 1.0) if i == k else (0, 0)
