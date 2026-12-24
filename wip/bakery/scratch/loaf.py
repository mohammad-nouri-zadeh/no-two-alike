import sys, math
sys.path.insert(0, '/srv/run3/scratch/bakery/blend')
import numpy as np
from field import *
from scipy import ndimage as ndi

def cut(g, p0, p1, bend, W, power=.8):
    """A score from p0 to p1. Returns the position along it (-1..1), the signed distance across and its half width there."""
    p0, p1 = np.array(p0, float), np.array(p1, float)
    m, L = (p0 + p1) / 2, np.linalg.norm(p1 - p0) / 2
    u = (p1 - p0) / (2 * L); v = np.array([-u[1], u[0]])
    s = (g.x - m[0]) * u[0] + (g.y - m[1]) * u[1]
    d = (g.x - m[0]) * v[0] + (g.y - m[1]) * v[1]
    t = s / L
    d = d - bend * (1 - t * t)
    w = W * np.maximum(1 - t * t, 0) ** power * (np.abs(t) < 1)
    return t.astype(np.float32), d.astype(np.float32), w.astype(np.float32), s.astype(np.float32)

def loaf(baked=1.0, step=.3, seed=4, R=112):
    """Country loaf: round, rings of flour from its cane basket, a cross cut into it."""
    g = Grid(2 * R + 50, 2 * R + 50, step, seed)
    th = np.arctan2(g.y, g.x)
    r = np.hypot(g.x, g.y)
    k = baked
    wob = .016 * np.sin(2 * th + .7) + .012 * np.sin(3 * th + 2.1) + .006 * np.sin(5 * th + 1)
    edge = R * (1 + wob) * (1 + .035 * k)
    rho = r / edge
    mask = rho < 1
    q = np.clip(1 - rho ** 2.15, 0, 1)
    H, z0 = 60 + 34 * k, 11.0
    z = z0 + H * q ** (.60 - .03 * k)
    # scores: a cross, a little crooked, as a hand makes it
    a = math.radians(24)
    c, s = math.cos(a), math.sin(a)
    L1, L2 = R * .80, R * .74
    W = 4.0 + 13.5 * k
    cuts = [cut(g, (-L1 * c, -L1 * s), (L1 * c, L1 * s), 7, W, .75), cut(g, (L2 * s + 3, -L2 * c), (-L2 * s + 3, L2 * c), -6, W * .92, .75)]
    jag = g.noise(4, 30, 1.5) * (.35 + .9 * k)
    def depth_in(c, L):
        t_, d_, w_, _ = c
        beyond = np.hypot(np.maximum(np.abs(t_) - 1, 0) * L, d_)
        return np.where(np.abs(t_) >= 1, -beyond, w_ - np.abs(d_) + jag * smooth(2, 9 if k > .5 else 5, w_))
    i0, i1 = depth_in(cuts[0], L1), depth_in(cuts[1], L2)
    inside = np.maximum(i0, i1)
    open_ = smooth(-.3, 1.6, inside)
    which = i1 > i0
    # the torn inside: threads that run across the cut
    f1 = g.noise(3.4, 22, 1.5, ax=1, ay=.30, ang=a)
    f2 = g.noise(3.4, 22, 1.5, ax=1, ay=.30, ang=a + math.pi / 2)
    blend = smooth(-4, 4, i1 - i0)
    torn = f1 * (1 - blend) + f2 * blend
    torn2 = g.noise(1.4, 7, 1.2)
    flap = np.exp(-(np.maximum(-inside, 0) / (2.5 + 3 * k)) ** 2) * (inside <= .8)
    if k > .5:
        depth = 9.0 * (1 - .80 * smooth(0, 15, inside))
        z = z - open_ * (depth - .95 * torn - .18 * torn2) + flap * smooth(2, 9, np.maximum(cuts[0][2], cuts[1][2])) * (2.6 + .7 * g.noise(6, 30))
    else:
        z = z - open_ * (5.5 * smooth(0, 3.2, inside) + .15 * torn) + flap * .9
    # rings of the basket
    wave = g.noise(18, 90, 1.5)
    ring = np.cos(2 * math.pi * (r + 1.1 * wave) / 10.4)
    rope = np.cos(th * np.maximum(np.round(r / 10.4), 1) * 10.4 / 1.35 / 3.0 + 2.2 * np.sin(np.round(r / 10.4) * 1.7))
    grit = g.noise(.8, 4, .6)
    patch = g.noise(12, 60, 1.4)
    skin_ = (1 - open_)
    fl = smooth(-.15, .95, ring + .26 * rope + .42 * grit * (.5 + .5 * k) + .42 * patch - .15 * k)
    fl *= smooth(.05, .16, rho) * (1 - smooth(.86, .985, rho + .02 * patch)) * skin_ * (1 - .75 * flap * k)
    z = z + (0.34 + .1 * k) * ring * skin_ * smooth(.08, .2, rho) * (1 - smooth(.85, .95, rho)) + .35 * fl
    # crust
    if k > .5:
        blis = np.maximum(g.noise(2.2, 7, .8) - .9, 0) * smooth(-.3, 1.1, g.noise(20, 80))
        crack = g.noise(5, 40, 1.2)
        crack = np.exp(-(np.abs(crack) / .045) ** 1.2) * smooth(.1, .9, g.noise(15, 70))
        z = z + skin_ * (.55 * blis + .30 * g.noise(1.2, 8, 1.1) + .9 * g.noise(12, 50, 1.6) - .55 * crack)
    else:
        blis = crack = np.zeros_like(z)
        z = z + skin_ * (.16 * g.noise(2, 14, 1.3) + .7 * g.noise(25, 90, 1.6))
    # colour
    n1, n2 = g.noise(14, 90, 1.5), g.noise(2, 16, 1.0)
    if k > .5:
        heat = .56 + .15 * n1 + .055 * n2 + .20 * smooth(.35, .95, 1 - rho) - .16 * smooth(.72, 1, rho) + .3 * flap - .10 * blis
        col = mix(mix(lin('#c98a3c'), lin('#8d4a18'), smooth(.10, .58, heat)), lin('#3a1a0a'), smooth(.56, 1.10, heat))
        bread = .52 + .24 * torn + .07 * torn2 - .34 * (1 - smooth(0, 8, inside))
        ocol = mix(mix(lin('#8f5220'), lin('#cf9546'), smooth(.02, .45, bread)), lin('#ecca8c'), smooth(.50, 1.0, bread))
        col = mix(col, ocol, open_)
        col = mix(col, lin('#3c1a0b'), .5 * crack * skin_)
        col = mix(col, lin('#efe6d6'), np.clip(fl * .86 + .05 * skin_ * smooth(.4, 1.6, grit), 0, 1))
        rough = .52 + .33 * fl + .12 * open_
        coat = .10 * skin_ * (1 - fl)
        sss = .06 + 0 * z
    else:
        bran = scatter(g, 2600, .55, 11, stretch=2.4)
        col = mix(lin('#e2d2ae'), lin('#d0ba8f'), np.clip(.4 + .16 * n1 + .08 * n2, 0, 1))
        col = mix(col, lin('#9a7245'), .55 * bran)
        col = mix(col, mix(lin('#d8bd86'), lin('#e9d6a8'), smooth(-1, 1, torn)), open_)
        col = mix(col, lin('#f6f1e6'), np.clip(fl * .93, 0, 1))
        col = mix(col, lin('#f3ecdd'), .16 * skin_ * smooth(-.5, 1.5, grit + patch))
        rough = .62 + .3 * fl
        coat = 0 * z
        sss = .38 * (1 - .8 * fl)
    return g, z, mask, dict(col=np.clip(col, 0, 1), rough=np.clip(rough, 0, 1), coat=coat, sss=sss), z0, rho

