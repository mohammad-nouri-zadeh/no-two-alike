import sys
from flourlib import *
W, H = 1600, 1000
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# the bare front edge of the bench, and the bare place where the rye would be
RIGHT, FRONT = .908, .762
w1, w2 = noise(W, H, 60, 420, 1.7, 101), noise(W, H, 60, 380, 1.7, 102)
n1 = noise(W, H, 14, 60, 1.4, 103)
dx = (xx - RIGHT * W) + 13 * w2 + 3.0 * n1
dy = (yy - FRONT * H) + 12 * w1 + 3.0 * n1
# distance to the border of a rounded corner, not to two straight lines
r = 70
qx, qy = np.maximum(dx + r, 0), np.maximum(dy + r, 0)
d = np.where((qx > 0) & (qy > 0), np.hypot(qx, qy) - r, np.maximum(dx, dy))
D = 1.06 - smooth(-46, 30, d) ** 1.0 * 1.06
veil = noise(W, H, 40, 300, 1.6, 104)
D = D - .085 * smooth(.55, 2.2, veil) * (d < -30)
D = np.maximum(D, .05 * smooth(110, 0, d) + .012 + .02 * smooth(.6, 2.2, veil))
f, c = dust(D, 7, 1.0, relief=.8)
rgb = srgb(over(f, c, stone(W, H)))
im = Image.fromarray(to8(rgb)); im.save('r/ground.png')
im.save('r/ground.webp', quality=int(sys.argv[1]) if len(sys.argv) > 1 else 72, method=6)
import os; print(os.path.getsize('r/ground.webp') // 1024, 'KB')
im.crop((1000, 520, 1600, 920)).save('r/ground-crop.png')
