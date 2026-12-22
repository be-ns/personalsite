# The darkroom: linear render in, film out. Bloom and red halation from the highlights, a per-channel
# film curve (so light runs red, orange, yellow, white as it gets hotter), a little grain, a crop.
# python grade.py in.exr out.png [exposure=0] [bloom=.10] [halo=.12] [grain=.018] [black=.012] [gamma=1] [vig=.25] [crop=x,y,w,h] [size=WxH]
import sys, numpy as np
import OpenEXR
from PIL import Image

def blur(img, s):
    # three box passes, separable: close enough to a gaussian, fast at any radius
    r = max(1, int(s * 0.95))
    k = 2 * r + 1
    for _ in range(3):
        for ax in (0, 1):
            p = np.pad(img, [(r + 1, r) if a == ax else (0, 0) for a in range(3)], mode='edge')
            c = np.cumsum(p, axis=ax, dtype=np.float64)
            hi = np.take(c, range(k, c.shape[ax]), axis=ax); lo = np.take(c, range(0, c.shape[ax] - k), axis=ax)
            img = ((hi - lo) / k).astype(np.float32)
    return img

def film(x):
    # toe and shoulder; mid grey stays put
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)

COAL = (13 / 255, 9 / 255, 8 / 255)      # the page's own black (theme.json, palette.coal), so a picture has no edge

def grade(src, exposure=0.0, bloom=.10, halo=.12, grain=.018, black=COAL, gamma=1.0, vig=.25, sat=1.0, tint=(1, 1, 1), seed=5):
    h, w = src.shape[:2]
    x = np.maximum(src[..., :3], 0) * (2 ** exposure) * np.array(tint, dtype=np.float32)
    s = w / 1600
    hot = np.minimum(np.maximum(x - 0.55, 0), 6)
    glow = sum(blur(hot, r * s) * g for r, g in ((4, .5), (14, .3), (48, .2)))
    x = x + glow * bloom * 6
    red = blur(np.repeat(hot.max(axis=2, keepdims=True), 3, axis=2), 26 * s) * np.array([1.0, 0.16, 0.05], dtype=np.float32)
    x = x + red * halo * 4
    if sat != 1:
        l = (x * np.array([.2126, .7152, .0722], dtype=np.float32)).sum(axis=2, keepdims=True)
        x = np.maximum(l + (x - l) * sat, 0)
    if vig:
        yy, xx = np.mgrid[0:h, 0:w]
        d = np.sqrt(((xx / w - .5) / .72) ** 2 + ((yy / h - .5) / .72) ** 2)
        x = x * (1 - vig * np.clip(d, 0, 1.2) ** 2.4)[..., None]
    y = film(x) ** (1 / 2.2 / gamma)
    b = np.array(black if isinstance(black, tuple) else (black,) * 3, dtype=np.float32)
    y = b + y * (1 - b)
    rng = np.random.default_rng(seed)
    n = rng.normal(0, 1, (h, w, 1)).astype(np.float32)
    n = 0.8 * n + 0.5 * blur(rng.normal(0, 1, (h, w, 1)).astype(np.float32), 1.0) * 2.0
    lum = y.mean(axis=2, keepdims=True)
    y = y + n * grain * (0.35 + 1.1 * np.sqrt(np.clip(lum, 0, 1)) * (1 - 0.6 * lum))
    return np.clip(y, 0, 1)

def load(path):
    ch = OpenEXR.File(path).channels()
    key = next(k for k in ('RGBA', 'RGB') if k in ch) if any(k in ch for k in ('RGBA', 'RGB')) else None
    if key: return np.asarray(ch[key].pixels)[..., :3].astype(np.float32)
    pick = lambda c: next(v.pixels for k, v in ch.items() if k.split('.')[-1] == c)
    return np.stack([pick(c) for c in 'RGB'], axis=-1).astype(np.float32)

if __name__ == '__main__':
    src, out = sys.argv[1:3]
    kw, crop, size = {}, None, None
    for a in sys.argv[3:]:
        k, v = a.split('=')
        if k == 'crop': crop = [int(n) for n in v.split(',')]
        elif k == 'size': size = tuple(int(n) for n in v.split('x'))
        elif k in ('tint', 'black') and ',' in v: kw[k] = tuple(float(n) for n in v.split(','))
        else: kw[k] = float(v)
    img = load(src)
    if crop: x, y, w, h = crop; img = img[y:y + h, x:x + w]
    im = Image.fromarray((grade(img, **kw) * 255 + .5).astype(np.uint8))
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(out)
    print('GRADED', out, im.size)
