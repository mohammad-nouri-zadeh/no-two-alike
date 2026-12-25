"""From render to page: the shadow takes the colour of the stone, the thing alone keeps its exact outline, and its place in the frame is noted."""
import sys, os, json, glob
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
OUT = '/srv/run3/pushed/bakery/page/img'
os.makedirs(OUT, exist_ok=True)
SHADOW = np.array([10, 32, 27]) / 255
def rd(p): return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
def grade(rgb):
    """One last pass for every picture: a little contrast, the stone's green in the shadows, warm light in the highlights."""
    g = rgb @ np.array([.2126, .7152, .0722], np.float32)
    s = rgb * rgb * (3 - 2 * rgb); rgb = rgb + (s - rgb) * .16
    t = np.clip(1 - g * 2.2, 0, 1)[..., None] ** 1.5 * .22
    rgb = rgb * (1 - t) + (np.array([.045, .125, .105]) + rgb * .35) * t
    h = np.clip(g * 1.7 - .8, 0, 1)[..., None] * .10
    return np.clip(rgb * (1 - h) + np.array([1.0, .965, .90]) * h * np.maximum(rgb, .9), 0, 1)
def save(a, name, w=None, q=84):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    if w and w < im.width: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    p = f'{OUT}/{name}.webp'; im.save(p, quality=q, alpha_quality=92, method=6)
    return im.size, os.path.getsize(p) // 1024
def parts(name):
    from sprites import src
    full, cut = rd(src(name) + '.png'), rd(src(name) + '-cut.png')
    a = cut[..., 3]
    solid = a > .5
    # colour under the soft rim comes from inside, so that no dark or light fringe is left
    i = ndi.distance_transform_edt(~(a > .97), return_distances=False, return_indices=True)
    rgb = np.where((a > .97)[..., None], full[..., :3], full[..., :3][i[0], i[1]])
    rgb = grade(rgb)
    sh = np.clip(full[..., 3], 0, 1) * (1 - a)
    fade = 1.0
    H, W = a.shape; yy, xx = np.mgrid[0:H, 0:W]
    e = np.minimum(np.minimum(xx, W - 1 - xx) / (W * .05), np.minimum(yy, H - 1 - yy) / (H * .05)).clip(0, 1)
    sh = np.clip((sh - .022) / .978, 0, 1) * e * .92      # no veil that ends in a straight line
    alpha = a + (1 - a) * sh
    col = (rgb * a[..., None] + SHADOW * (sh * (1 - a))[..., None]) / np.maximum(alpha, 1e-4)[..., None]
    lay = np.dstack([col, alpha]); alone = np.dstack([rgb, a])
    return lay, alone
def box(a):
    ys, xs = np.where(a > .5); H, W = a.shape
    return [round(float(v), 4) for v in (xs.min() / W, ys.min() / H, (xs.max() + 1 - xs.min()) / W, (ys.max() + 1 - ys.min()) / H)]
if __name__ == '__main__':
    info = json.load(open('box.json')) if os.path.exists('box.json') else {}
    for name in (sys.argv[1:] or sorted({os.path.basename(p)[:-8] for p in glob.glob('d/*-cut.png')})):
        lay, alone = parts(name)
        info[name] = dict(box=box(alone[..., 3]), ratio=round(lay.shape[1] / lay.shape[0], 4), px=lay.shape[1])
        print(name, info[name], save(lay, name))
        if '-baked' in name: print('   alone', save(alone, name + '-in', w=560, q=82))
    json.dump(info, open('box.json', 'w'), indent=1)
    css = '/* where each thing lies in its picture, so that sizes are the sizes of the bread and not of its shadow */\n'
    for n, i in info.items():
        x, y, w, h = i['box']; c = n[:-6] if n.endswith('-baked') else n
        css += f".pic.{c}{{--r:{w / h * i['ratio']:.4f};--iw:{100 / w:.2f}%;--il:{-100 * x / w:.2f}%;--it:{-100 * y / h:.2f}%;--x:{x};--w:{w}}}\n"
    open('pics.css', 'w').write(css)
