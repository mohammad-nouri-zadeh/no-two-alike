"""Sifted flour from a density map: 1 is a full layer, 0 is bare stone. Grains decide where the layer breaks up."""
import numpy as np, sys
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, 'blend')
from field import lin, smooth, mix

FLOUR, STONE = '#e3e3dd', '#12302a'

def noise(W, H, lo, hi, beta=1.4, seed=0, ax=1, ay=1):
    """Seamless noise, mean 0, deviation 1."""
    r = np.random.default_rng(seed); w = np.fft.rfft2(r.standard_normal((H, W)))
    fx = np.fft.rfftfreq(W)[None] * ax; fy = np.fft.fftfreq(H)[:, None] * ay; f = np.hypot(fx, fy)
    a = 1 / np.maximum(f, 1e-6) ** beta / (1 + (1 / (np.maximum(f, 1e-9) * hi)) ** 6) / (1 + (f * lo) ** 6)
    o = np.fft.irfft2(w * a, s=(H, W)); return ((o - o.mean()) / o.std()).astype(np.float32)

def rank(n):
    """The same noise with every value from 0 to 1 equally often."""
    from scipy.special import ndtr
    return ndtr(n / n.std()).astype(np.float32)

def grains(W, H, seed, size=1.0):
    n = .80 * noise(W, H, 1.0 * size, 2.6 * size, .3, seed) + .48 * noise(W, H, 2.5 * size, 9 * size, .8, seed + 1) + .22 * noise(W, H, 8 * size, 34 * size, 1.0, seed + 2)
    return rank(n)

def stone(W, H, seed=50):
    b = np.ones((H, W, 3), np.float32) * lin(STONE)
    b = b * (1 + .13 * noise(W, H, 1.6, 7, .7, seed) + .10 * noise(W, H, 24, 240, 1.4, seed + 1))[..., None]
    fleck = smooth(2.35, 3.1, noise(W, H, 1.8, 4.5, .4, seed + 2))
    return np.clip(b + (fleck * .05)[..., None] * lin('#e3cf9b'), 0, 1)

def dust(D, seed=1, size=1.0, relief=1.0, light=(-.71, -.71), extra=None, soft=.11):
    """Returns the colour of the flour (linear) and how much of the stone it hides."""
    H, W = D.shape
    N = grains(W, H, seed, size)
    cover = smooth(-soft, soft, D * (1 + 2 * soft) - soft - N)
    lump = noise(W, H, 3 * size, 16 * size, 1.0, seed + 3); powder = noise(W, H, 1.0 * size, 5 * size, .6, seed + 4)
    slow = noise(W, H, 90 * size, 520 * size, 1.7, seed + 5)
    h = ndi.gaussian_filter(np.clip(D, 0, 1.2), 1.5 * size) * 3.4 + .10 * lump + .05 * powder
    if extra is not None: h = h + extra
    gy, gx = np.gradient(ndi.gaussian_filter(h, .7 * size))
    shade = 1 + relief * np.clip(-(gx * light[0] + gy * light[1]) * -1 * .26, -.30, .13)
    f = lin(FLOUR) * (shade * (1 + .016 * slow + .010 * powder + .008 * lump))[..., None]
    return np.clip(f, 0, 1), cover

def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)

def to8(a, rng=np.random.default_rng(0)):
    return np.clip(a * 255 + rng.random(a.shape[:2])[..., None] - .0, 0, 255.99).astype(np.uint8)

def over(f, c, b):
    return f * c[..., None] + b * (1 - c[..., None])
