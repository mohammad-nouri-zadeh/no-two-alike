"""Breads as fine height fields: numpy shapes them, Cycles lights them. All sizes in millimetres."""
import os, sys, time, math
import numpy as np
from scipy import ndimage as ndi

BU = 0.01  # one millimetre in Blender units (1 unit = 10 cm)

def lin(h):
    h = h.lstrip('#')
    c = np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a + 1e-12), 0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)

def mix(a, b, t):
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    t = np.asarray(t, np.float32)
    if (a.ndim == 1 or b.ndim == 1 or a.ndim == 3) and t.ndim == 2:
        t = t[..., None]
    return a + (b - a) * t

class Grid:
    def __init__(self, w, h, step, seed=1):
        self.nx, self.ny, self.step = int(round(w / step)), int(round(h / step)), step
        self.x, self.y = np.meshgrid((np.arange(self.nx) - (self.nx - 1) / 2) * step, ((self.ny - 1) / 2 - np.arange(self.ny)) * step)
        self.x, self.y = self.x.astype(np.float32), self.y.astype(np.float32)
        self.seed = seed
        self.k = 0

    def noise(self, lo, hi, beta=1.6, seed=None, ax=1.0, ay=1.0, ang=0.0):
        """Soft random relief with wavelengths from lo to hi mm, mean 0 and deviation 1. ax, ay stretch it, ang turns it."""
        self.k += 1
        r = np.random.default_rng((self.seed * 1000 + self.k) if seed is None else seed)
        px, py = max(8, int(0.15 * self.nx)), max(8, int(0.15 * self.ny))
        nx, ny = ndi.next_fast_len(self.nx + px) if hasattr(ndi, 'next_fast_len') else self.nx + px, self.ny + py
        w = np.fft.rfft2(r.standard_normal((ny, nx)).astype(np.float32))
        fx, fy = np.fft.rfftfreq(nx, self.step)[None, :], np.fft.fftfreq(ny, self.step)[:, None]
        c, s = math.cos(ang), math.sin(ang)
        u, v = (fx * c + fy * s) * ax, (-fx * s + fy * c) * ay
        f = np.sqrt(u * u + v * v)
        amp = np.where((f > 1 / hi * .5) & (f < 1 / lo * 1.5), 1 / np.maximum(f, 1e-6) ** beta, 0)
        amp *= 1 / (1 + (1 / (np.maximum(f, 1e-9) * hi)) ** 6) * 1 / (1 + (f * lo) ** 6)
        out = np.fft.irfft2(w * amp, s=(ny, nx))[:self.ny, :self.nx].astype(np.float32)
        return (out - out.mean()) / (out.std() + 1e-9)

    def blur(self, a, mm):
        return ndi.gaussian_filter(a, mm / self.step)

    def slope(self, z):
        gy, gx = np.gradient(z, self.step)
        return np.hypot(gx, gy)

    def curve(self, z, mm):
        """Positive on ridges, negative in hollows."""
        return z - self.blur(z, mm)


def scatter(g, n, size, seed, where=None, stretch=1.0, fade=1.6):
    """n little specks as a coverage map: bran, seeds, flour lumps."""
    r = np.random.default_rng(seed)
    out = np.zeros((g.ny, g.nx), np.float32)
    done = 0
    tries = 0
    while done < n and tries < n * 30:
        tries += 1
        i, j = r.integers(0, g.ny), r.integers(0, g.nx)
        if where is not None and r.random() > where[i, j]:
            continue
        s = size * (0.45 + r.random() ** 2 * 1.3)
        a = r.random() * math.pi
        k = 1 + (stretch - 1) * r.random()
        rad = int(math.ceil(s * k * fade / g.step)) + 1
        i0, i1, j0, j1 = max(0, i - rad), min(g.ny, i + rad + 1), max(0, j - rad), min(g.nx, j + rad + 1)
        yy, xx = np.mgrid[i0:i1, j0:j1]
        dx, dy = (xx - j) * g.step, (yy - i) * g.step
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        d = np.sqrt((u / k) ** 2 + (v) ** 2) / s
        out[i0:i1, j0:j1] = np.maximum(out[i0:i1, j0:j1], np.clip((fade - d) / (fade - .6), 0, 1))
        done += 1
    return out
