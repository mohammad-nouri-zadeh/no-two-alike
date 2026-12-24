"""The last pass: makes renders and photos from different places look as if one person made them.

Setup:  pip install pillow numpy

    python treat.py grade *.webp --to pictures --shadows "#16302c" --lights "#ffe7c2" --contrast 0.2 --grain 0.3
    python treat.py grade photo.jpg --to pictures --like render.webp          # borrow the colours of another picture
    python treat.py print *.webp --to pictures --inks "#1d3f73" --paper "#efe8d8" --screen dots --size 7
    python treat.py print cup.webp --to pictures --inks "#1d3f73,#f0533a" --screen grain --shift 2 --paper none

grade   shadows and lights are tinted with your two colours, contrast -1 to 1, colour 0 (grey) to 1 (as it is) and more,
        grain 0 to 1. --amount 0 to 1 says how strongly a tint or --like works.
print   one, two or three inks on paper. Every colour of the picture is mixed from your inks, so choose inks that are far apart:
        a dark one for the drawing and a bright one for the warmth.
        --screen  dots (newspaper), lines (engraving: they swell in the dark), grain (stone, risograph), pixels (old screen)
        --size    distance between dots or lines, in pixels of the picture. Look at it at the size it has on the page
        --shift   how far the second ink lies beside the first, in pixels
        --paper none  leaves the paper out, so that the ground of the page shows through
Both keep transparent parts transparent. Treat every picture of a page with the same settings.
Make the picture first at the size at which it is shown: a screen of dots that a browser scales gets stripes.
"""
import argparse
import itertools
from pathlib import Path

import numpy as np
from PIL import Image


def colour(text):
    h = text.strip().lstrip("#")
    if len(h) != 6:
        raise SystemExit(f'"{text}" is not a colour. Write it like #1d3f73.')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


def grey(a):
    return a @ np.array([.2126, .7152, .0722], dtype=np.float32)


def speckle(h, w, width, rng):
    """Soft noise, as wide as the grain that you want."""
    n, r = rng.normal(0, 1, (h, w)).astype(np.float32), max(1, round(width * 2.5))
    k = np.exp(-(np.arange(-r, r + 1) / width) ** 2 / 2)
    for axis in (0, 1):
        n = sum(np.roll(n, i, axis) * v for i, v in zip(range(-r, r + 1), k))
    return (n / n.std()).astype(np.float32)


def grade(rgb, o, rng):
    if o.like:
        other = np.asarray(Image.open(o.like).convert("RGBA").resize((400, 400)), dtype=np.float32) / 255
        other = other[other[..., 3] > .5][:, :3]
        mine = rgb.reshape(-1, 3)
        moved = (rgb - mine.mean(0)) / (mine.std(0) + 1e-4) * other.std(0) + other.mean(0)
        rgb = rgb + (np.clip(moved, 0, 1) - rgb) * o.amount
    g = grey(rgb)[..., None]
    rgb = g + (rgb - g) * o.colour
    s = np.clip(rgb, 0, 1)
    rgb = s + (s * s * (3 - 2 * s) - s) * o.contrast
    g = np.clip(grey(rgb), 0, 1)[..., None]
    for tint, share in ((o.shadows, (1 - g) ** 2), (o.lights, g ** 2)):
        if tint:
            c = colour(tint)
            level = c / max(float(grey(c)), .02) * g  # the tint at the brightness that is there
            veil = c * (.35 if tint is o.shadows else 0)  # shadows also lift a little towards their colour, like film
            rgb = rgb + (np.clip(level + veil * (1 - g), 0, 1) - rgb) * share * .55 * o.amount
    if o.grain:
        rgb = rgb + speckle(*g.shape[:2], .6, rng)[..., None] * o.grain * .09 * (.35 + 2.6 * g * (1 - g))
    return np.clip(rgb, 0, 1)


def coverage(rgb, inks, paper):
    """How much of each ink a colour needs: tries all mixtures on a small colour cube, then looks each pixel up."""
    steps = np.linspace(0, 1, {1: 65, 2: 17}.get(len(inks), 9), dtype=np.float32)
    mixes = np.array(list(itertools.product(steps, repeat=len(inks))), dtype=np.float32)
    seen = np.ones((len(mixes), 3), dtype=np.float32) * paper
    for i, ink in enumerate(inks):
        seen = seen * (1 - mixes[:, i:i + 1]) + seen * ink * mixes[:, i:i + 1]
    dark = np.prod(np.array(inks), 0) * paper
    n = 21
    cube = np.stack(np.meshgrid(*[np.linspace(0, 1, n, dtype=np.float32)] * 3, indexing="ij"), -1).reshape(-1, 3)
    want = dark + (paper - dark) * cube  # white becomes paper and black becomes all inks on top of each other
    weight = np.array([.55, .85, .4], dtype=np.float32)
    best = np.empty((len(cube), len(inks)), dtype=np.float32)
    for i in range(0, len(cube), 500):
        d = (((want[i:i + 500, None] - seen[None]) * weight) ** 2).sum(-1)
        best[i:i + 500] = mixes[d.argmin(1)]
    at = np.clip(rgb * (n - 1) + .5, 0, n - 1).astype(int)
    return best[at[..., 0] * n * n + at[..., 1] * n + at[..., 2]]


def screened(a, kind, size, angle, rng):
    """Coverage 0 to 1 -> ink or no ink, with soft edges."""
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "pixels":
        s = max(1, round(size / 2))
        b = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
        small = np.asarray(Image.fromarray(a).resize((max(1, w // s), max(1, h // s)), Image.BOX), dtype=np.float32)
        yy, xx = np.mgrid[0:small.shape[0], 0:small.shape[1]]
        on = (small > b[yy % 4, xx % 4]).astype(np.float32)
        return np.asarray(Image.fromarray(on).resize((w, h), Image.NEAREST), dtype=np.float32)
    if kind == "grain":
        n = speckle(h, w, max(.4, size / 9), rng)
        mark = np.interp(n, np.quantile(n, np.linspace(0, 1, 65)), np.linspace(0, 1, 65)).astype(np.float32)
        return np.clip((a * 1.04 - .02 - mark) * 5 + .5, 0, 1)
    c, s = np.cos(np.radians(angle)), np.sin(np.radians(angle))
    u, v = (x * c + y * s) / size, (y * c - x * s) / size
    if kind == "lines":
        t = np.abs((v + .05 * np.sin(u * .55)) % 1 - .5) * 2
        return np.clip((a - t) * size / 2 + .5, 0, 1) * (a > .015)
    t = .5 - (np.cos(2 * np.pi * u) + np.cos(2 * np.pi * v)) / 4
    return np.clip((a - t) * size * .55 + .5, 0, 1) * (a > .015)


def printed(rgb, alpha, o, rng):
    inks = [colour(c) for c in o.inks.split(",")]
    none = o.paper == "none"
    paper = np.ones(3, dtype=np.float32) if none else colour(o.paper)
    g = grey(rgb)[alpha > .5]
    low, high = np.quantile(g, (.01, .985)) if g.size else (0, 1)
    rgb = np.clip((rgb - low) / max(high - low, .05), 0, 1)
    rgb = 1 - (1 - rgb) * alpha[..., None]
    rgb = np.clip(rgb + (rgb * rgb * (3 - 2 * rgb) - rgb) * o.contrast, 0, 1)
    cover = coverage(rgb, inks, paper)
    out, clear = np.ones_like(rgb) * paper, np.ones(alpha.shape, dtype=np.float32)
    for i, ink in enumerate(inks):
        ink_on = screened(cover[..., i], o.screen, o.size, (45, 75, 15)[i % 3] if len(inks) > 1 or o.screen == "dots" else 20, rng)
        if i and o.shift:
            ink_on = np.roll(ink_on, (round(o.shift * i * .6), round(o.shift * i)), (0, 1))
        out, clear = out * (1 - ink_on[..., None] * (1 - ink)), clear * (1 - ink_on)
    if not none:
        return out, alpha if alpha.min() < .99 and o.cut else np.ones_like(alpha)
    a = 1 - clear
    return np.where(a[..., None] > .004, (out - clear[..., None]) / np.maximum(a, .004)[..., None], inks[0]).clip(0, 1), a


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("how", choices=("grade", "print"))
    p.add_argument("pictures", nargs="+")
    p.add_argument("--to", required=True, help="folder for the results, not the one with the originals")
    p.add_argument("--type", default="webp", choices=("webp", "png", "jpg"))
    p.add_argument("--quality", type=int, default=86)
    p.add_argument("--contrast", type=float, default=0.15)
    p.add_argument("--seed", type=int, default=7)
    p.add_argument("--shadows")
    p.add_argument("--lights")
    p.add_argument("--like")
    p.add_argument("--amount", type=float, default=0.7)
    p.add_argument("--colour", "--color", type=float, default=1.0)
    p.add_argument("--grain", type=float, default=0.25)
    p.add_argument("--inks", default="#1c1c1c")
    p.add_argument("--paper", default="#f4f1ea")
    p.add_argument("--screen", default="dots", choices=("dots", "lines", "grain", "pixels"))
    p.add_argument("--size", type=float, default=6)
    p.add_argument("--shift", type=float, default=0)
    p.add_argument("--cut", action="store_true", help="print: keep the outline of a cut-out instead of a full sheet of paper")
    o = p.parse_args()
    to = Path(o.to)
    to.mkdir(parents=True, exist_ok=True)
    for name in map(Path, o.pictures):
        if to.resolve() == name.resolve().parent and name.suffix == "." + o.type:
            raise SystemExit("--to is the folder of the originals. Keep them: choose another folder.")
        im = np.asarray(Image.open(name).convert("RGBA"), dtype=np.float32) / 255
        rgb, alpha, rng = im[..., :3], im[..., 3], np.random.default_rng(o.seed)
        rgb, a = (grade(rgb, o, rng), alpha) if o.how == "grade" else printed(rgb, alpha, o, rng)
        whole = np.concatenate([rgb, a[..., None]], -1)
        if o.how == "print":
            whole = np.round(whole * 15) / 15  # fewer steps on the edges: half the file
        result = Image.fromarray((whole * 255 + .5).astype(np.uint8), "RGBA")
        if a.min() > .995 or o.type == "jpg":
            result = result.convert("RGB")
        file = to / f"{name.stem}.{o.type}"
        flat = o.how == "print" and o.type == "webp"  # few colours and sharp edges are smaller and cleaner without loss
        result.save(file, **({"lossless": True, "quality": 60} if flat else {"optimize": True} if o.type == "png" else {"quality": o.quality}))
        print(f"{file}  {result.width}x{result.height}  {file.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
