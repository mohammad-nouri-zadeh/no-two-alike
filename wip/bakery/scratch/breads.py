import sys, math
sys.path.insert(0, '/srv/run3/scratch/bakery/blend')
import numpy as np
from field import *
from loaf import loaf as _loaf, cut

def turned(g, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return g.x * c + g.y * s, -g.x * s + g.y * c

def baguette(baked=1.0, step=.4, seed=7, along=90, size=None):
    """along: 90 stands upright, 0 lies across."""
    k, HL = baked, 290
    w_, h_ = size or ((100, 2 * HL + 24) if along == 90 else (2 * HL + 24, 100))
    g = Grid(w_, h_, step, seed)
    s, d = turned(g, along)
    r = np.random.default_rng(seed)
    d = d - 3.5 * np.sin(s / HL * 2.2 + r.random() * 6) 
    t = np.clip(s / HL, -1, 1)
    W = 29 + 5.5 * k
    w = W * np.maximum(1 - np.abs(t) ** 4.2, 0) ** .52 * (1 - .22 * np.abs(t) ** 2.2) * (1 + .018 * np.sin(s / 31 + 1) * k)
    q = np.abs(d) / np.maximum(w, 1e-3)
    mask = (q < 1) & (np.abs(s) < HL)
    H, z0 = 34 + 14 * k, 9.0
    z = z0 + H * np.maximum(w / W, .0) ** .8 * np.clip(1 - np.minimum(q, 1) ** 2.1, 0, 1) ** .56
    n, L = 5, 66
    ins, along_ = np.full_like(z, -99), np.zeros_like(z)
    side = np.zeros_like(z)
    jag = g.noise(5, 30, 1.5) * (.2 + .7 * k)
    wid = np.zeros_like(z)
    for i in range(n):
        c0 = (i - (n - 1) / 2) * 101 + r.normal() * 4
        tilt = 13 + r.normal() * 1.2
        p0, p1 = np.array([c0 - L, -tilt]), np.array([c0 + L, tilt])
        m, LL = (p0 + p1) / 2, np.linalg.norm(p1 - p0) / 2
        u = (p1 - p0) / (2 * LL); v = np.array([-u[1], u[0]])
        ss, dd = (s - m[0]) * u[0] + (d - m[1]) * u[1], (s - m[0]) * v[0] + (d - m[1]) * v[1]
        tt = ss / LL
        dd = dd - 2.5 * (1 - tt * tt) * k
        ww = (2.0 + 9.2 * k) * np.maximum(1 - tt * tt, 0) ** .62 * (np.abs(tt) < 1)
        one = np.where(np.abs(tt) >= 1, -np.hypot(np.maximum(np.abs(tt) - 1, 0) * LL, dd), ww - np.abs(dd) + jag * smooth(1.2, 6, ww))
        better = one > ins
        ins = np.where(better, one, ins); along_ = np.where(better, ss, along_)
        side = np.where(better, dd / np.maximum(ww, 1e-3), side); wid = np.where(better, ww, wid)
    op = smooth(-.3, 1.3, ins)
    side = np.clip(side, -1.4, 1.4)
    torn = g.noise(2.6, 15, 1.4, ax=1, ay=.35, ang=math.radians(along + 8))
    fine = g.noise(1.2, 6, 1.1)
    if k > .5:
        # the ear stands up on one side of the cut; from the other side the inside climbs back to the crust
        ear = np.exp(-(np.maximum(-ins, 0) / 3.2) ** 2) * (side > 0) * smooth(1, 6, wid) * (1 - op)
        z = z - op * (1.2 + 5.6 * smooth(-.9, .95, side) - .65 * torn - .15 * fine) + 3.0 * ear
        blis = np.maximum(g.noise(1.8, 6, .8) - 1.0, 0)
        z = z + (1 - op) * (.38 * blis + .16 * g.noise(1.2, 9, 1.1) + .6 * g.noise(12, 60, 1.6))
        n1, n2 = g.noise(18, 110, 1.5), g.noise(2, 16, 1.0)
        heat = .47 + .14 * n1 + .05 * n2 + .48 * ear - .20 * smooth(.62, 1, q) - .08 * blis + .16 * np.abs(t) ** 4
        col = mix(mix(lin('#d79a49'), lin('#a55d20'), smooth(.12, .60, heat)), lin('#542811'), smooth(.60, 1.1, heat))
        b = .58 + .20 * torn + .07 * fine - .34 * smooth(.35, 1.0, side) + .05 * n1
        ocol = mix(mix(lin('#a5632a'), lin('#dba95c'), smooth(.02, .45, b)), lin('#f0d59c'), smooth(.50, 1.0, b))
        col = mix(col, ocol, op)
        fl = smooth(.35, 1.5, g.noise(1.2, 60, 1.2, ax=.35, ay=1, ang=math.radians(along)) + .3 * g.noise(.8, 3, .5)) * (1 - .85 * op) * smooth(1, .5, q)
        col = mix(col, lin('#efe4d0'), .34 * fl)
        rough, coat, sss = .46 + .2 * fl + .1 * op, .12 * (1 - op), .05 + 0 * z
    else:
        z = z - op * (3.6 * smooth(0, 2.0, ins)) + .5 * np.exp(-(np.maximum(-ins, 0) / 2) ** 2) * (1 - op) * smooth(.4, 1.5, wid)
        z = z + (1 - op) * (.10 * g.noise(2, 12, 1.2) + .75 * g.noise(25, 110, 1.6))
        n1 = g.noise(20, 100, 1.5)
        col = mix(lin('#ecdfc2'), lin('#dfcca2'), np.clip(.4 + .22 * n1, 0, 1))
        col = mix(col, lin('#d9c08c'), .75 * op)
        fl = smooth(-.2, 1.4, g.noise(1.4, 70, 1.3, ax=.3, ay=1, ang=math.radians(along)) + .35 * g.noise(.8, 3, .5)) * (1 - op)
        col = mix(col, lin('#f8f4ea'), .72 * fl)
        rough, coat, sss = .6 + .3 * fl, 0 * z, .38 * (1 - .7 * fl)
    return g, z, mask, dict(col=np.clip(col, 0, 1), rough=np.clip(rough, 0, 1), coat=np.clip(coat, 0, 1), sss=sss), z0

def croissant(baked=1.0, step=.2, seed=3):
    k = baked
    g = Grid(186, 150, step, seed)
    Rc, S = 71, 96 + 5 * k
    cy = -Rc + 24
    ph = np.arctan2(g.x, g.y - cy); rr = np.hypot(g.x, g.y - cy)
    s, d = ph * Rc, rr - Rc
    t = s / S
    at = np.abs(t)
    W = (25 + 5 * k) * np.maximum(1 - at ** 1.55, 0) ** .80 + 6.0 * np.sqrt(np.maximum(1 - t * t, 0))
    borders = np.array([0, .155, .345, .525, .69, .835, 1.001])
    e = d / np.maximum(W, 1e-3)
    lean = np.where(t > 0, .045, -.03) * e
    warp = at + .050 * e ** 2 - .02 + lean + .010 * g.noise(18, 60, 1.6)
    band = np.clip(np.searchsorted(borders, np.clip(warp, 0, 1.0), side='right') - 1, 0, 5)
    b0, b1 = borders[band], borders[band + 1]
    # the middle band runs over both sides
    u = np.clip((warp - b0) / (b1 - b0), 0, 1)
    u = np.where(band == 0, .5 + .5 * u, u)
    w2 = W * (1 + .055 * np.sin(math.pi * np.clip(u, 0, 1)) - .03)
    e2 = np.abs(d) / np.maximum(w2, 1e-3)
    mask = (e2 < 1) & (at < 1)
    H, z0 = 1.12 + .2 * k, 6.0
    z = z0 + H * w2 * np.sqrt(np.clip(1 - np.minimum(e2, 1) ** 2.3, 0, 1)) ** 1.05
    stepz = (1.5 + 2.3 * k) * (u ** .75 - .5) * np.clip(W / 26, 0, 1.15)
    z = z + stepz * np.sqrt(np.clip(1 - e2 ** 4, 0, 1))
    lam = g.noise(1.0, 5, 1.0, ax=1, ay=1)
    fib = np.sin((warp * S) * 2 * math.pi / 2.5 + 1.2 * g.noise(6, 40, 1.5))
    fib2 = g.noise(1.2, 30, 1.2)
    n1, n2 = g.noise(10, 60, 1.5), g.noise(1.5, 9, 1.0)
    edge_ = smooth(.70, .97, u)                       # the lip of each turn
    low = 1 - smooth(0, .30, u) * 1.0
    low = np.where(band == 0, 0, low)
    if k > .5:
        z = z + .16 * fib * low + .22 * n2 * .5 + .5 * n1
        heat = .50 + .13 * n1 + .05 * n2 + .34 * edge_ - .34 * low + .05 * fib * low + .16 * smooth(.75, .1, e2) - .20 * smooth(.7, 1, e2) + .10 * smooth(.75, 1, at)
        col = mix(mix(mix(lin('#efc981'), lin('#d38f38'), smooth(.05, .36, heat)), lin('#9c5016'), smooth(.36, .72, heat)), lin('#4f220b'), smooth(.74, 1.12, heat))
        rough, coat, sss = .40 + .12 * low, .34 * (1 - .6 * low), .07 + 0 * z
    else:
        z = z + .10 * n2 + .45 * n1
        v = .5 + .16 * n1 - .25 * low + .22 * edge_
        col = mix(lin('#e3bf78'), lin('#f0dba6'), smooth(.1, .9, v))
        rough, coat, sss = .42 + 0 * z, .38 + 0 * z, .42 + 0 * z
    return g, z, mask, dict(col=np.clip(col, 0, 1), rough=rough, coat=np.clip(coat, 0, 1), sss=sss), z0

def brioche(baked=1.0, step=.13, seed=5):
    k = baked
    g = Grid(112, 112, step, seed)
    th, r = np.arctan2(g.y, g.x), np.hypot(g.x, g.y)
    n = 14
    lobe = np.abs(np.cos(n * th / 2 + .3))
    R = 41 + 3.5 * k
    edge = R * (.945 + .070 * lobe ** .8)
    rho = r / edge
    mask = rho < 1
    z0 = 7.0
    body = z0 + (19 + 9 * k) * np.clip(1 - rho ** 3.0, 0, 1) ** .55
    body = body + (1.1 + .3 * k) * (lobe ** .9 - .6) * smooth(.35, .95, rho) * np.clip(1 - rho ** 8, 0, 1)
    hx, hy, hr = 1.6, 1.2, 17.2 + 2.2 * k
    hd = np.hypot(g.x - hx, (g.y - hy) * 1.03) * (1 + .02 * np.sin(3 * th))
    head = z0 + 14 + 7 * k + .98 * np.sqrt(np.maximum(hr ** 2 - hd ** 2, 0))
    groove = np.exp(-((hd - hr) / 3.0) ** 2)
    onhead = smooth(hr + .6, hr - .6, hd)
    z = np.maximum(body - 2.4 * groove, np.where(hd < hr, head, -99))
    n1, n2 = g.noise(8, 50, 1.5), g.noise(1.0, 7, 1.0)
    z = z + .30 * n1 + .05 * n2
    if k > .5:
        heat = .46 + .12 * n1 + .04 * n2 + onhead * (.42 * smooth(1.0, .15, hd / hr) + .02) - .30 * groove * (1 - .3 * onhead) + (1 - onhead) * (.10 * (lobe - .5) + .12 * smooth(.95, .5, rho) - .20 * smooth(.84, 1, rho))
        crackle = np.exp(-(np.abs(g.noise(3, 18, 1.3)) / .05) ** 1.3) * smooth(.4, 1.3, g.noise(8, 30)) * (1 - onhead * .5)
        col = mix(mix(mix(lin('#f0c877'), lin('#d18a31'), smooth(.02, .34, heat)), lin('#97480f'), smooth(.34, .70, heat)), lin('#4a1c07'), smooth(.72, 1.1, heat))
        col = mix(col, lin('#edc87f'), .45 * crackle)
        rough, coat, sss = .33 + 0 * z, .55 + 0 * z, .06 + 0 * z
    else:
        v = .5 + .14 * n1 - .22 * groove + .1 * onhead
        col = mix(lin('#e2bb62'), lin('#f1d992'), smooth(.1, .9, v))
        rough, coat, sss = .36 + 0 * z, .55 + 0 * z, .42 + 0 * z
    return g, z, mask, dict(col=np.clip(col, 0, 1), rough=rough, coat=np.clip(coat, 0, 1), sss=sss), z0

def tin(step=.13):
    """The fluted mould the raw brioche stands in."""
    g = Grid(116, 116, step, 9)
    th, r = np.arctan2(g.y, g.x), np.hypot(g.x, g.y)
    lobe = np.abs(np.cos(14 * th / 2 + .3))
    edge = 49.5 * (.945 + .070 * lobe ** .8)
    rho = r / edge
    mask = (rho < 1) & (rho > .80)
    z = 6 + 22 * smooth(.80, .975, rho) - 1.0 * smooth(.985, 1, rho)
    o = np.ones_like(z)
    return g, z, mask, dict(col=mix(lin('#b9b6ae'), lin('#8f8d87'), smooth(-1, 1, g.noise(6, 40))), rough=.32 * o, coat=0 * o, sss=0 * o), 5.0

def tart(baked=1.0, step=.3, seed=8):
    k = baked
    g = Grid(276, 276, step, seed)
    th, r = np.arctan2(g.y, g.x), np.hypot(g.x, g.y)
    n = 30
    lobe = np.abs(np.cos(n * th / 2))
    R = 129.0
    edge = R * (.968 + .042 * lobe ** .6)
    rho = r / edge
    mask = rho < 1
    z0 = 6.0
    n1, n2, n3 = g.noise(14, 90, 1.5), g.noise(1.6, 10, 1.0), g.noise(4, 24, 1.4)
    inner = 113.5 + 1.2 * np.sin(5 * th) + .5 * n3
    rim = smooth(inner - 1.2, inner + 2.2, r)
    zr = z0 + 19 * np.clip(1 - np.abs((r - (inner + edge) / 2 - 1) / ((edge - inner) / 2 + 1.5)) ** 2.4, 0, 1) ** .6 + 1.4 * (lobe - .5) * smooth(inner, edge, r)
    base = z0 + 5 + .6 * n3
    zz, shape, tip, sk, idx = base.copy(), np.zeros_like(r), np.zeros_like(r), np.zeros_like(r), np.zeros_like(r)
    rg = np.random.default_rng(seed)
    def ring(r0, r1, m, turn, bend, lift):
        nonlocal zz, shape, tip, sk, idx
        p = np.clip((r - r0) / (r1 - r0), -.2, 1.2)
        ph = (th / (2 * math.pi) * m + turn + bend * (p - .5) ** 2 * m / 20 - .16 * bend * p) % m
        i = np.floor(ph).astype(int) % m
        f = ph - np.floor(ph)
        jr, jz = rg.normal(0, 1, m), rg.normal(0, 1, m)
        out = 1 - .16 * (2 * f - 1.05) ** 2 + .022 * jr[i]
        inn = .10 * (2 * f - 1) ** 2
        ok = (p < out) & (p > inn - .06)
        prof = np.sqrt(np.clip(1 - ((p - .52) / .56) ** 2, 0, 1))
        h = z0 + 5.5 + lift + 5.6 * f ** .9 + 2.0 * prof + .5 * jz[i]
        h = h - 2.6 * smooth(.93, 1.0, f)
        zz = np.where(ok, h, zz); shape = np.where(ok, 1.0, shape)
        tip = np.where(ok, smooth(.78, .97, f), tip)
        sk = np.where(ok, smooth(out - .075, out - .02, p), sk)
        idx = np.where(ok, rg.random(m)[i], idx)
    ring(60, inner - 1.0, 26, .2, 1.0, 0)
    ring(22, 68, 15, .6, 1.0, 2.2)
    ring(-6, 27, 6, .1, 1.6, 4.2)
    z = np.where(rim > .5, np.maximum(zr, zz * (1 - rim)), zz)
    z = np.maximum(zr * rim, z * (1 - rim * .98))
    z = z + (.06 * n2 + .22 * n3) * (1 - .5 * rim)
    vein = g.noise(1.2, 22, 1.2, ax=1, ay=1)
    if k > .5:
        z = z + shape * (1 - rim) * (-.32 * g.noise(7, 26, 1.6))
        heat = .20 + .10 * n1 + .04 * n2 + .62 * tip ** 1.4 + .50 * sk + .30 * (idx - .5)
        fcol = mix(mix(mix(lin('#f2d187'), lin('#e2a743'), smooth(.02, .38, heat)), lin('#a85a1b'), smooth(.42, .80, heat)), lin('#552409'), smooth(.80, 1.1, heat))
        bcol = mix(lin('#c98232'), lin('#a55f20'), smooth(-1, 1, n3))
        ccol = mix(mix(lin('#e4b56b'), lin('#b97331'), smooth(-.9, .9, n1 + .5 * n2 + .6 * (lobe - .5))), lin('#6f3a14'), .55 * smooth(.6, 2.0, n1 + .4 * n2))
        coat = np.where(rim > .5, .08, .85); rough = np.where(rim > .5, .55, .30)
        sss = np.where(rim > .5, .05, .18)
    else:
        v = .5 + .10 * n1 + .16 * vein * .5 + .2 * (idx - .5)
        fcol = mix(lin('#e9d9a4'), lin('#f7efcf'), smooth(.1, .9, v))
        fcol = mix(fcol, lin('#b23a2b'), .92 * smooth(.35, .8, sk))
        bcol = mix(lin('#d9b878'), lin('#e6cc94'), smooth(-1, 1, n3))
        ccol = mix(lin('#e9d6a6'), lin('#f1e3bf'), smooth(-1, 1, n1 + .4 * n2))
        coat = np.where(rim > .5, 0, .30); rough = np.where(rim > .5, .62, .42)
        sss = np.where(rim > .5, .35, .40)
    col = mix(bcol, fcol, shape)
    col = mix(col, ccol, rim)
    return g, z.astype(np.float32), mask, dict(col=np.clip(col, 0, 1), rough=rough.astype(np.float32), coat=coat.astype(np.float32), sss=sss.astype(np.float32)), z0

def focaccia(baked=1.0, step=.6, seed=6, w=372, h=560):
    """A tray of it. Returns the dough; tray() gives the metal."""
    k = baked
    g = Grid(w, h, step, seed)
    n3 = g.noise(20, 80, 1.6)
    ins = np.minimum(w / 2 - np.abs(g.x), h / 2 - np.abs(g.y))
    cx, cy = np.maximum(np.abs(g.x) - (w / 2 - 34), 0), np.maximum(np.abs(g.y) - (h / 2 - 34), 0)
    corner = 34 - np.hypot(cx, cy)
    din = np.where((cx > 0) & (cy > 0), corner, ins) - 5 - 2.2 * n3 * (1.1 - .5 * k)
    mask = din > 0
    z0 = 3.0
    H = 17 + 11 * k
    z = z0 + H * np.clip(1 - (1 - np.clip(din / 26, 0, 1)) ** 2.2, 0, 1) ** .55
    r = np.random.default_rng(seed)
    dim = np.zeros_like(z)
    sp = 47
    rows, cols = int(h // sp), int(w // sp)
    for i in range(rows):
        for j in range(cols):
            px = (j - (cols - 1) / 2 + (.25 if i % 2 else -.25)) * sp + r.normal() * 5.0
            py = (i - (rows - 1) / 2) * sp * 1.02 + r.normal() * 5.0
            if abs(px) > w / 2 - 28 or abs(py) > h / 2 - 28: continue
            rad = 12.5 + r.normal() * 1.4
            a, el = r.random() * 3.1, 1.12 + r.random() * .25
            u = (g.x - px) * math.cos(a) + (g.y - py) * math.sin(a); v = -(g.x - px) * math.sin(a) + (g.y - py) * math.cos(a)
            dd = np.sqrt((u / el) ** 2 + v ** 2) / rad
            dim = np.maximum(dim, np.exp(-dd ** 3.0) * (.85 + .2 * r.random()))
    n1, n2 = g.noise(24, 130, 1.5), g.noise(2.2, 14, 1.1)
    bub = np.maximum(g.noise(7, 24, 1.0) - 1.1, 0)
    z = z - dim * (.72 * H) + (1.2 + 1.6 * k) * g.noise(20, 70, 1.8) * (1 - dim) + (.12 + .16 * k) * n2 * (1 - dim) + (1.0 + 1.5 * k) * g.blur(bub, 1.6) * (1 - dim)
    oil = smooth(.35, .8, dim)
    if k > .5:
        heat = .47 + .17 * n1 + .05 * n2 - .60 * dim + .15 * bub + .28 * (1 - smooth(0, 20, din))
        col = mix(mix(mix(lin('#f1dba3'), lin('#dfa850'), smooth(-.02, .30, heat)), lin('#b06a22'), smooth(.36, .72, heat)), lin('#6a3410'), smooth(.72, 1.1, heat))
        col = mix(col, lin('#d6b055'), .35 * oil)
        rough, coat, sss = .42 - .12 * oil, .30 + .6 * oil, .08 + 0 * z
    else:
        col = mix(lin('#e6d3a4'), lin('#f2e7c8'), np.clip(.5 + .2 * n1 + .1 * n2 - .3 * dim, 0, 1))
        col = mix(col, lin('#d6b95d'), .55 * oil)
        rough, coat, sss = .40 - .1 * oil, .42 + .5 * oil, .4 + 0 * z
    return g, z, mask, dict(col=np.clip(col, 0, 1), rough=rough, coat=np.clip(coat, 0, 1), sss=sss), z0
