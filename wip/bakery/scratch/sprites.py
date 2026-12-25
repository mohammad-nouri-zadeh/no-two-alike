import sys, json, os, flourlib
from flourlib import *
from carve import carve, tick, save
O = '/srv/run3/pushed/bakery/page/img/'; os.makedirs(O, exist_ok=True)
def src(n): return f'f/{n}' if os.path.exists(f'f/{n}-cut.png') and os.path.getsize(f'f/{n}-cut.png') > 1000 else f'd/{n}'
def only_gaps():
    for k, raws in dict(loaf='loaf-raw', baguettes='baguettes-raw', croissant='croissant-raw-0', focaccia='focaccia-raw', brioche='brioche-raw-0', tart='tart-raw').items():
        a = [Image.open(src(n) + '-cut.png').convert('RGBA').getchannel('A') for n in (raws, k + '-baked')]
        w = 720 if k == 'tart' else 600; h = round(w * a[1].height / a[1].width)
        m = np.max([np.asarray(i.resize((w, h), Image.LANCZOS)) for i in a], 0).astype(np.float32) / 255
        save(carve(np.clip(ndi.gaussian_filter(m, 2.2) * 3.2, 0, 1), 5, size=1.7, bank=6, ridge=.6, dusting=.012), O + k + '-gap.webp')
if __name__ == '__main__':
    only_gaps()
    if len(sys.argv) > 1: sys.exit()
    s = open('ground.py').read().replace('W, H = 1600, 1000', 'W, H = 2000, 1250').replace('RIGHT, FRONT = .908, .762', 'RIGHT, FRONT = .945, .762').replace("dust(D, 7, 1.0, relief=.8)", "dust(D, 7, 1.25, relief=.8)")
    exec(compile(s, 'ground', 'exec'), {'__name__': 'g'}); Image.open('r/ground.png').save(O + 'bench.webp', quality=74, method=6)
    f, c = dust(np.full((900, 900), 1.1, np.float32), 9, 1.25, relief=.8); Image.fromarray(to8(srgb(f))).save(O + 'flour.webp', quality=70, method=6)
    Image.fromarray(to8(srgb(stone(600, 600)))).save(O + 'stone.webp', quality=66, method=6)
    W, H = 1800, 150; yy = np.mgrid[0:H, 0:W][0].astype(np.float32)
    D = 1.08 * (1 - smooth(14, 104, yy + 20 * noise(W, 1024, 90, 420, 1.7, 5)[:H] + 5 * noise(W, 1024, 16, 60, 1.3, 6)[:H]))
    f, c = dust(D, 13, 1.3, relief=.7); save(np.dstack([srgb(f), np.where(yy < 6, 1, c)]).astype(np.float32), O + 'edge.webp')
    W, H = 1500, 300; xx = np.mgrid[0:H, 0:W][1].astype(np.float32); yy = np.mgrid[0:H, 0:W][0]
    D = 1 - smooth(-24, 24, xx - 750 + (yy - 150) * .10 + 5 * noise(W, H, 14, 80, 1.3, 8)); N = grains(W, H, 3, 1.6)
    a = smooth(-.12, .12, D * 1.24 - .12 - N); save(np.dstack([np.ones((H, W, 3)), a]).astype(np.float32), O + 'grow.webp', 60)
    for i in range(3): save(tick(260, 11 + i * 7), O + f'tick-{i+1}.webp')
    for i in range(2): save(tick(150, 41 + i * 5, white=True), O + f'aside-{i+1}.webp')
    W, H, R, m = 420, 220, 34, 26; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    qx, qy = np.abs(xx - (W - 1) / 2) - (W / 2 - m - R), np.abs(yy - (H - 1) / 2) - (H / 2 - m - R)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - R
    save(carve(smooth(1, -1, d), 77, size=1.35, bank=7, ridge=.7, dusting=0), O + 'press.webp', 86)
    flourlib.STONE = '#c23a16'; save(carve(smooth(1, -1, d), 77, size=1.35, bank=7, ridge=.7, dusting=0), O + 'press-hot.webp', 86)
