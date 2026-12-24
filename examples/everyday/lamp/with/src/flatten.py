# even out the studio wall of the daylight renders to the page colour, keeping the contact shadow (run once, after rendering)
import glob, numpy as np
from PIL import Image
page = np.array([226, 220, 210], float)
for f in glob.glob("img/d-*.webp"):
    a = np.asarray(Image.open(f).convert("RGB"), float)
    col = lambda s: np.array([np.convolve(np.pad(np.median(a[:, s, c], 1), 30, "edge"), np.ones(61) / 61, "valid") for c in range(3)]).T
    l, r = col(slice(0, 40)), col(slice(-40, None))
    x = np.linspace(0, 1, a.shape[1])[None, :, None]
    bg = l[:, None, :] * (1 - x) + r[:, None, :] * x
    top = np.median(a[:40], 0)[None]                      # the wall is not a straight ramp across: take its shape from the top rows
    top_line = l[:1][:, None] * (1 - x) + r[:1][:, None] * x
    bg = bg * np.clip(top / np.maximum(top_line, 1), .9, 1.1)
    out = np.clip(a * page / np.maximum(bg, 1), 0, 255)
    Image.fromarray(out.astype(np.uint8)).save(f, quality=92)
