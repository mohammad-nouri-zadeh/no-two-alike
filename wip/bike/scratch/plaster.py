# Trowelled lime plaster as a height field that repeats at its edges. Out: slopes + height (for the light), and colour.
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
N = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
out = sys.argv[2] if len(sys.argv) > 2 else 'plaster'
rng = np.random.default_rng(14)

fx = np.fft.fftfreq(N)[:, None]; fy = np.fft.rfftfreq(N)[None, :]
F = np.hypot(fx, fy)
def noise(lo, hi, slope=0.0, aniso=1.0, ang=0.0):
    """band limited noise, wavelengths lo..hi pixels, tileable, unit variance"""
    w = np.fft.rfft2(rng.standard_normal((N, N)))
    c, s = np.cos(ang), np.sin(ang)
    u = fx * c + fy * s; v = -fx * s + fy * c
    f = np.hypot(u * aniso, v / aniso) if aniso != 1 else F
    band = np.exp(-(lo * f) ** 2 * 1.2) * (1 - np.exp(-(hi * f) ** 2 * 1.2))
    with np.errstate(divide='ignore'):
        band = band * np.where(f > 0, f ** -slope, 0)
    h = np.fft.irfft2(w * band, (N, N))
    return (h - h.mean()) / h.std()

h = noise(160, 900, 1.2) * 3.2 + noise(60, 260, .8) * .9
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
wrap = lambda d: (d + N / 2) % N - N / 2
tone = np.zeros((N, N), np.float32)

# the trowel: overlapping passes, each leaves a flat that leans a little, drag lines, and a ridge at one edge
passes = int(210 * (N / 1024) ** 2)
for k in range(passes):
    cx, cy = rng.random(2) * N
    a = rng.normal(-.35, .55) + (np.pi if rng.random() < .5 else 0)
    L, W = rng.uniform(150, 330), rng.uniform(46, 96)
    bend = rng.normal(0, 1 / 900)
    dx, dy = wrap(xx - cx), wrap(yy - cy)
    u = dx * np.cos(a) + dy * np.sin(a); v = -dx * np.sin(a) + dy * np.cos(a)
    box = (np.abs(u) < L * .75) & (np.abs(v) < W * 1.6 + L * L * abs(bend) * .3)
    uu, vv = u[box], v[box] - bend * u[box] ** 2
    s = lambda e: 1 / (1 + np.exp(-e))
    m = s((L / 2 - np.abs(uu)) / 14) * s((W / 2 - vv) / 1.6) * s((W / 2 + vv) / 7)
    line = gaussian_filter(rng.standard_normal(512), 1.4); line = (line - line.mean()) / line.std()
    drag = np.interp((vv / W + .8) / 1.6 * 511, np.arange(512), line)
    old = h[box]
    base = (old * m).sum() / max(m.sum(), 1e-6)
    lean = rng.normal(0, .55) * vv / W + rng.normal(0, .35) * uu / L
    flat = old * .45 + base * .55 + lean + drag * .10
    ridge = np.exp(-((vv - W / 2) / 2.6) ** 2) * s((L / 2 - np.abs(uu)) / 14) * rng.uniform(.25, .9)
    keep = rng.uniform(.5, .95)
    h[box] = old * (1 - m * keep) + flat * m * keep + ridge
    tone[box] = tone[box] * (1 - m * .7) + rng.normal(0, 1) * m * .7

grain = noise(1.6, 5) * .17 + noise(4, 14) * .13
h += grain * (1 + .35 * noise(90, 400))
# pits
for k in range(int(420 * (N / 1024) ** 2)):
    cx, cy = rng.random(2) * N; r = rng.gamma(2.2, .8) + .8
    dx, dy = wrap(xx - cx), wrap(yy - cy); box = (np.abs(dx) < 5 * r) & (np.abs(dy) < 5 * r)
    h[box] -= np.exp(-(dx[box] ** 2 + dy[box] ** 2) / (r * r)) * min(1.6, .35 * r)
# hairline cracks
crack = np.zeros((N, N), np.float32)
for k in range(int(5 * (N / 1024) ** 2)):
    x, y = rng.random(2) * N; a = rng.random() * 6.283
    for i in range(int(rng.uniform(200, 620))):
        a += rng.normal(0, .16); x += np.cos(a); y += np.sin(a)
        crack[int(y) % N, int(x) % N] = 1
crack = gaussian_filter(crack, .8, mode='wrap'); crack /= max(crack.max(), 1e-6)
h -= crack * 1.1

gy, gx = np.gradient(np.pad(h, 2, mode='wrap')); gx, gy = gx[2:-2, 2:-2], gy[2:-2, 2:-2]
print('slope rms', gx.std(), gy.std(), 'height', h.std())
K = 127 / 1.0   # slope of 1 = full
lowh = gaussian_filter(h, 6, mode='wrap'); cav = np.clip((h - lowh) * 40 + 128, 0, 255)
rgb = np.stack([np.clip(gx * K + 128, 0, 255), np.clip(gy * K + 128, 0, 255), cav], -1).astype(np.uint8)
Image.fromarray(rgb).save(f'{out}-slope.png')
Image.fromarray(rgb).save(f'{out}-slope.webp', quality=88, method=6)

# colour as a multiplier around 1: old limewash is cloudy, worn on the high spots, dirty in the low ones
cloud = noise(120, 900, 1.0) * .030 + noise(24, 120, .4) * .012 + tone * .012 + np.clip(h - lowh, -1.2, 1.2) * .030 - crack * .16
cloud += noise(1.5, 4) * .010
np.save(f'{out}-cloud.npy', cloud.astype(np.float32))
np.save(f'{out}-h.npy', h.astype(np.float32))
