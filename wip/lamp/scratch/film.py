"""The same film curve as the shader on the page (AgX, as in three.js, plus a small look)."""
import numpy as np
A = np.array([[0.6274, 0.3293, 0.0433], [0.0691, 0.9195, 0.0113], [0.0164, 0.0880, 0.8956]])
B = np.array([[1.6605, -0.5876, -0.0728], [-0.1246, 1.1329, -0.0083], [-0.0182, -0.1006, 1.1187]])
I = np.array([[0.856627153315983, 0.0951212405381588, 0.0482516061458583], [0.137318972929847, 0.761241990602591, 0.101439036467562], [0.11189821299995, 0.0767994186031903, 0.811302368396859]])
O = np.array([[1.1271005818144368, -0.11060664309660323, -0.016493938717834573], [-0.1413297634984383, 1.157823702216272, -0.016493938717834257], [-0.14132976349843826, -0.11060664309660294, 1.2519364065950405]])
def film(c, exposure=0.0, contrast=1.15, sat=1.15):
    c = np.maximum(c, 0) * 2 ** exposure
    c = c @ A.T @ I.T
    c = np.clip((np.log2(np.maximum(c, 1e-10)) + 12.47393) / 16.5, 0, 1)
    x2 = c * c; x4 = x2 * x2
    c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232
    c = np.maximum(c, 0) ** contrast
    l = (c @ np.array([.2126, .7152, .0722]))[..., None]
    c = l + (c - l) * sat
    c = np.maximum(c @ O.T, 0) ** 2.2
    c = np.clip(c @ B.T, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def save(c, path, **kw):
    from PIL import Image
    a = film(c, **kw)
    a = np.clip(a * 255 + np.random.default_rng(1).random(a.shape[:2])[..., None], 0, 255.99).astype(np.uint8)
    Image.fromarray(a).save(path)
