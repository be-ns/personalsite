# Renders to pictures the site can serve: grade, crop, resize, save as AVIF with a JPEG fallback.
# python export.py [name ...]        with no names, every plate that has a render in out/
import os, sys, json, numpy as np
from PIL import Image
from grade import grade, load

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, os.environ.get('OUT', '../../images/winter-2026')))
RENDERS = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

# name: (render, grade options, crop as fractions x y w h or None, widths, avif quality)
PLATES = {
    'pins':       ('pins',      dict(), None, (1000, 2000), 58),
    'beads':      ('beads',     dict(), None, (1000, 2000), 58),
    'lot-lit':    ('lot-lit',   dict(), None, (1000, 2000), 55),
    'lot-empty':  ('lot-empty', dict(), None, (800, 1600), 55),
}
for n in ('cone', 'poppy', 'matrix', 'balance', 'leaflet', 'candle', 'pencil', 'claw', 'two', 'cards', 'drop', 'straw', 'room', 'stairs', 'rows'):
    PLATES[n] = ('s-' + n, dict(), None, (480, 960), 56)
# These run past their frame, so each is lit as one pool of light that dies before the edge, or it would sit
# in Night as a hard box: cx cy rx ry in fractions of the frame, and its tilt.
POOLS = {
    'pencil': (.505, .49, .53, .49, -28),
    'drop':   (.49, .56, .52, .46, 0),
    'rows':   (.48, .49, .52, .52, 0),
    'room':   (.55, .55, .50, .455, 0),
    'stairs': (.44, .58, .57, .60, 0),
}
for n, pool in POOLS.items(): PLATES[n][1].update(pool=pool, exposure=.3)

def to_img(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))

def save(im, stem, widths, q, jpeg=True):
    rows = []
    for w in widths:
        h = round(im.height * w / im.width)
        r = im if w == im.width else im.resize((w, h), Image.LANCZOS)
        f = f'{stem}-{w}.avif'
        r.save(os.path.join(OUT, f), quality=q, speed=4)
        rows.append((f, os.path.getsize(os.path.join(OUT, f)), r.size))
    if jpeg:
        w = widths[0] if len(widths) == 1 else widths[-1] if widths[-1] <= 1200 else widths[0]
        h = round(im.height * w / im.width)
        f = f'{stem}.jpg'
        im.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, f), quality=80, optimize=True, progressive=True)
        rows.append((f, os.path.getsize(os.path.join(OUT, f)), (w, h)))
    for f, n, s in rows: print(f'{f:28s} {n / 1024:7.1f} KB  {s[0]}x{s[1]}')

def pooled(img, cx, cy, rx, ry, tilt):
    # Before the grade, so the light goes red and then out, as it does everywhere else.
    H, W = img.shape[:2]
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    dx, dy = (x + .5) / W - cx, (y + .5) / H - cy
    c, s = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))
    t = np.clip(1 - np.hypot((dx * c + dy * s) / rx, (dy * c - dx * s) / ry), 0, 1)
    return img * (t * t * (3 - 2 * t))[..., None]

def plate(name):
    src, opts, crop, widths, q = PLATES[name]
    path = os.path.join(RENDERS, src + '.exr')
    if not os.path.exists(path): return print('no render yet:', name)
    img = load(path)
    if crop:
        H, W = img.shape[:2]; x, y, w, h = crop
        img = img[int(y * H):int((y + h) * H), int(x * W):int((x + w) * W)]
    look = dict(opts)
    if 'pool' in look: img = pooled(img, *look.pop('pool'))
    save(to_img(grade(img, grain=.007, **look)), name, widths, q)

def cover(view, widths, box):
    # The cover is two pictures: the neighborhood with the lot dark, and the light alone, added over it
    # (mix-blend-mode: plus-lighter), so the page can switch it on. box is where the light reaches.
    paths = [os.path.join(RENDERS, f'cover-{view}{s}.exr') for s in ('-dark', '')]
    if not all(os.path.exists(p) for p in paths): return print('no render yet: cover', view)
    dark, lit = (grade(load(p), grain=0) for p in paths)
    H, W = dark.shape[:2]
    x0, y0, x1, y1 = (int(box[0] * W), int(box[1] * H), int(box[2] * W), int(box[3] * H))
    lamp = np.maximum(lit - dark, 0)[y0:y1, x0:x1]
    lamp = np.maximum(lamp - .012, 0) * (1 / .988)
    h, w = lamp.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.minimum.reduce([xx / w, 1 - xx / w, yy / h, 1 - yy / h]) / .16
    lamp *= (np.clip(edge, 0, 1) ** 2 * (3 - 2 * np.clip(edge, 0, 1)))[..., None]
    rng = np.random.default_rng(3)
    base = dark + rng.normal(0, .0045, (H, W, 1)).astype(np.float32)
    save(to_img(base), f'cover-{view}', widths, 56)
    save(to_img(lamp), f'cover-{view}-lamp', tuple(round(n * (x1 - x0) / W) for n in widths), 60)
    whole = dark.copy(); whole[y0:y1, x0:x1] += lamp
    im = to_img(whole); im.save(os.path.join(RENDERS, f'cover-{view}-whole.png'))
    print('box %', [round(100 * v, 3) for v in (x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H)])

if __name__ == '__main__':
    want = sys.argv[1:] or ['cover-wide', 'cover-tall', *PLATES]
    for n in want:
        if n == 'cover-wide': cover('wide', (1600, 2400), (.56, .30, .90, .74))
        elif n == 'cover-tall': cover('tall', (800, 1200), (.20, .24, .84, .62))
        else: plate(n)
