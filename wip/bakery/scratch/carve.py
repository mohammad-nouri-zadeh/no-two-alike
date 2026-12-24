"""Things taken out of the flour: outlines, finger strokes, presses. Every sprite is stone with holes for the flour that stayed,
so it fits on any part of the floured ground."""
import sys, os, math
from flourlib import *

def carve(hole, seed, size=1.0, bank=9.0, ridge=.5, floor=None, dusting=.02):
    """hole: 0..1, 1 is where the flour is gone. floor: flour that stays inside, 0..1. Returns RGBA 0..1 in sRGB."""
    H, W = hole.shape
    soft = ndi.gaussian_filter(hole, 1.3 * size)
    near = ndi.gaussian_filter(hole, bank * size)
    wob = noise(W, H, 5 * size, 26 * size, 1.2, seed + 40)
    s2 = np.clip(soft + .10 * wob * smooth(.02, .35, soft) * smooth(1, .6, soft), 0, 1)
    D = 1 - smooth(.18, .86, s2)
    if floor is not None: D = np.maximum(D, floor)
    D = np.maximum(D, dusting)
    N = grains(W, H, seed, size); k = .11
    cover = smooth(-k, k, D * (1 + 2 * k) - k - N)
    # the flour that was pushed aside stands up round the hole; light comes from the top left
    h = near * (1 - soft) * 2.0 * ridge + (1 - soft) * 1.0
    h = ndi.gaussian_filter(h, 1.1 * size)
    gy, gx = np.gradient(h); sh = (gx + gy) * .71 * size
    sh = sh * 5.2 * smooth(.0, .03, near) + 0
    dark = np.clip(-sh, 0, 1) ; lite = np.clip(sh, 0, 1)
    # carved edges: the lower right wall catches the light, the upper left one is in shade
    a_l = np.where(sh < 0, np.clip(dark * .50, 0, .34), np.clip(lite * .62, 0, .50))
    c_l = np.where(sh[..., None] < 0, np.array([.05, .10, .085]), np.array([1, 1, .985]))
    a_s = 1 - cover
    col = srgb(stone(W, H, seed + 60))
    a = a_s + (1 - a_s) * a_l
    rgb = (col * a_s[..., None] + c_l * ((1 - a_s) * a_l)[..., None]) / np.maximum(a, 1e-4)[..., None]
    return np.dstack([rgb, a]).astype(np.float32)

def save(a, path, q=82):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); im.save(path, quality=q, alpha_quality=88, method=6)
    print(path, im.size, os.path.getsize(path) // 1024, 'KB'); return im

def stroke(W, H, pts, width, seed, n=900):
    """Distance across and position along a curve through pts, for every pixel. Returns (across/halfwidth, along 0..1, halfwidth)."""
    from scipy.interpolate import CubicSpline
    from scipy.spatial import cKDTree
    p = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]; t /= t[-1]
    q = CubicSpline(t, p)(np.linspace(0, 1, n))
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q[:, :2], axis=0), axis=1))]; L = seg[-1]
    yy, xx = np.mgrid[0:H, 0:W]
    dist, i = cKDTree(q[:, :2]).query(np.stack([xx.ravel(), yy.ravel()], 1))
    dist, i = dist.reshape(H, W), i.reshape(H, W)
    tan = np.gradient(q[:, :2], axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]
    dx, dy = xx - q[i, 0], yy - q[i, 1]
    side = np.sign(tan[i, 0] * dy - tan[i, 1] * dx) * dist
    return side.astype(np.float32), (seg[i] / L).astype(np.float32), q[i, 2].astype(np.float32), L

def streaks(side, along, hw, L, seed, rough=1.0):
    """Lines that a dry finger leaves: noise that is long along the stroke and fine across it."""
    r = np.random.default_rng(seed)
    tex = ndi.gaussian_filter(r.standard_normal((256, 512)), (1.5, 26), mode='wrap'); tex /= tex.std()
    u = np.clip((side / np.maximum(hw, 1) * .5 + .5) * 60 * rough, 0, 255); v = (along * L * .55) % 511
    return ndi.map_coordinates(tex, [u.ravel(), v.ravel()], order=1, mode='wrap').reshape(side.shape).astype(np.float32)

def tick(size, seed, white=False):
    """A tick drawn with one finger. White: a floury finger on bare stone."""
    W, H = size, round(size * .86); r = np.random.default_rng(seed); j = lambda a: r.normal() * a * size
    k = size / 100
    pts = [(13 * k + j(.012), 48 * k + j(.02), 7.2 * k), (24 * k, 60 * k + j(.01), 7.6 * k), (36.5 * k + j(.01), 71 * k + j(.01), 7.4 * k),
           (50 * k, 50 * k + j(.012), 7.0 * k), (66 * k + j(.01), 30 * k, 6.6 * k), (87 * k + j(.012), 12 * k + j(.02), 5.2 * k)]
    # two strokes that meet in the corner, so that the corner stays sharp
    a = stroke(W, H, [pts[0], pts[1], pts[2]], 7, seed); b = stroke(W, H, [pts[2], pts[3], pts[4], pts[5]], 7, seed + 1)
    out = np.zeros((H, W), np.float32); left = np.ones((H, W), np.float32)
    for (side, along, hw, L), last in ((a, False), (b, True)):
        st = streaks(side, along, hw, L, seed + 5 + last)
        edge = np.abs(side) / hw + .07 * st
        ins = smooth(1.12, .86, edge)
        dry = smooth(.55, 1.02, along) if last else np.zeros_like(along)
        keep = np.clip(.16 * smooth(.3, 1.6, st) + dry * smooth(-.5, .9, st + dry * .8) * .9, 0, 1)
        out = np.maximum(out, ins); left = np.where(ins > .02, np.minimum(left, np.where(ins > .5, keep, 1)), left)
    if white:
        sz = max(1, size / 190)
        body = out * (1 - np.where(left < 1, left, 0) * .95)
        D = body * .93
        N = grains(W, H, seed + 9, sz); c = smooth(-.12, .12, D * 1.24 - .12 - N)
        f = srgb(np.ones((H, W, 3), np.float32) * lin('#f3f2ec') * (1 + .05 * noise(W, H, 2 * sz, 8 * sz, .8, seed + 12))[..., None])
        return np.dstack([f, c]).astype(np.float32)
    return carve(out, seed, size=max(1, size / 260), bank=5 * size / 200, ridge=1.1, floor=np.where(left < 1, left, 0) * .92, dusting=.03)

if __name__ == '__main__':
    os.makedirs('s', exist_ok=True)
    for i in range(3): save(tick(260, 11 + i * 7), f's/tick-{i+1}.webp')
    for i in range(2): save(tick(150, 41 + i * 5, white=True), f's/aside-{i+1}.webp')
    # a press: a rounded shape wiped clean, cut into nine parts by the browser
    W, H, R, m = 420, 220, 34, 26
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    qx, qy = np.abs(xx - (W - 1) / 2) - (W / 2 - m - R), np.abs(yy - (H - 1) / 2) - (H / 2 - m - R)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - R
    save(carve(smooth(1, -1, d), 77, size=1.35, bank=7, ridge=.7, dusting=.0), 's/press.webp', 86)
