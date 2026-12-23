# Renders to pictures the site can serve: grade, crop, fade, resize, save as AVIF with a JPEG fallback.
# python export.py [name ...]        with no names, every plate that has a render in out/, the portrait and the grain
import os, sys, json, functools, numpy as np
from PIL import Image
from grade import grade, load, COAL

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, os.environ.get('OUT', '../../images/winter-2026')))
RENDERS = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

# name: (render, grade options, crop as fractions x y w h or None, widths, avif quality)
PLATES = {
    'pins':       ('pins',      dict(), None, (1000, 2000), 58),
    'beads':      ('beads',     dict(), None, (1000, 2000), 58),
    'lot-lit':    ('lot-lit',   dict(), None, (1000, 2000), 55),
    'lot-empty':  ('lot-empty', dict(), None, None, 55),     # only ever shown faded
}
# The site shows these with their fades (SHOWN), so here they are only the JPEGs the share cards are drawn from.
# Two pages light their own picture as they're used, and need it plain.
for n in ('cone', 'poppy', 'matrix', 'balance', 'leaflet', 'candle', 'pencil', 'claw', 'two', 'cards', 'drop', 'straw', 'room', 'stairs', 'rows'):
    PLATES[n] = ('s-' + n, dict(), None, (480, 960) if n in ('poppy', 'pencil') else (), 56)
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

# The same plates as the pages show them, with the dark already in the file. CSS can lay a fade over a picture
# as the page is drawn, but then the browser blends every one again as it scrolls by, and a phone stutters
# (test/scroll.test.js). memorial-preferences.html still does it, in a frame no file fits.
# name: (plate, the part of it shown as fractions x y w h or None, the fade, widths)
# A fade says how much of the picture it takes from each edge, as (where it is still black, where it ends).
FOOT = dict(bottom=(0, .24))
OUT_BY = dict(two=dict(top=(0, .36), bottom=(0, .24)), claw=dict(top=(0, .24), bottom=(0, .24)))
PHONE, TOOL = (0, .1, 1, .8), (0, .19, 1, .62)      # an essay's 5:4 and a tool's band, from the middle of a square
SHOWN = {}
for n in ('cone', 'rows', 'two', 'cards', 'drop', 'straw', 'room', 'stairs'):      # the writing: a list, and its own page
    SHOWN[n + '-fade'] = (n, None, OUT_BY.get(n, FOOT), (288, 576, 960))
    SHOWN[n + '-fade-phone'] = (n, PHONE, OUT_BY.get(n, FOOT), (960,))
for n in ('poppy', 'matrix', 'balance', 'leaflet', 'candle', 'pencil', 'claw'):    # the tools, on the home page
    SHOWN[n + '-fade'] = (n, None, OUT_BY.get(n, FOOT), (288, 576, 960))
SHOWN.update({                                                                     # openers that fade in their own way
    'stairs-open':       ('stairs',    None, dict(bottom=(0, .12)), (960,)),
    'stairs-fade-phone': ('stairs',    PHONE, dict(bottom=(0, .12)), (960,)),
    'matrix-open':       ('matrix',    None, dict(bottom=(0, .12)), (960,)),
    'matrix-fade-phone': ('matrix',    TOOL, dict(bottom=(0, .12)), (960,)),
    'balance-open':      ('balance',   None, dict(bottom=(0, .16)), (960,)),
    'balance-fade-phone': ('balance',  TOOL, dict(bottom=(0, .16)), (960,)),
    'leaflet-open':      ('leaflet',   (.1154, .1385, .7692, .7692), dict(bottom=(.09, .34)), (960,)),
    'leaflet-fade-phone': ('leaflet',  TOOL, dict(bottom=(0, .16)), (960,)),
    'candle-open':       ('candle',    (0, 1 / 6, 1, 2 / 3), dict(bottom=(0, .30)), (960,)),
    'candle-fade-phone': ('candle',    (0, .114, 1, .62), dict(bottom=(0, .30)), (960,)),
    'candle-fade-large': ('candle',    (0, .15, 1, .7), dict(bottom=(0, .30)), (960,)),
    'candle-fade-tablet': ('candle',   (0, .165, 1, .45), dict(bottom=(0, .30)), (960,)),
    'pencil-open':       ('pencil',    None, dict(bottom=(0, .30)), (960,)),
    'cone-open':         ('cone',      (0, .069, 1, .862), FOOT, (960,)),
    'cone-open-wide':    ('cone',      (0, .143, 1, .714), FOOT, (960,)),            # and so on for a short, wide window
    'cone-open-tall':    ('cone',      (0, .026, 1, .948), FOOT, (960,)),            # and for a tall one
    'lot-lit-open':      ('lot-lit',   None, dict(left=(0, .623), bottom=(0, .30)), (1000, 2000)),
    'lot-lit-open-wide': ('lot-lit',   (0, .0295, 1, .941), dict(left=(0, .623), bottom=(0, .30)), (1000, 2000)),
    'lot-lit-fade-phone': ('lot-lit',  (.1444, 0, .78125, 1), dict(bottom=(.02, .40)), (1200,)),
    'lot-lit-fade-side': ('lot-lit',   (0, .23, 1, .54), dict(bottom=(.02, .40)), (1200,)),        # a small phone, sideways
    'lot-empty-open':    ('lot-empty', None, dict(left=(-.03, .595), bottom=(0, .30)), (800, 1600)),
    'lot-empty-open-wide': ('lot-empty', (0, .067, 1, .866), dict(left=(-.03, .595), bottom=(0, .30)), (800, 1600)),
    'lot-empty-fade-phone': ('lot-empty', (.0487, 0, .9026, 1), dict(bottom=(0, .36)), (1200,)),
    'lot-empty-fade-side': ('lot-empty', (0, .266, 1, .468), dict(bottom=(0, .36)), (1200,)),
    'lot-empty-fade-tablet': ('lot-empty', (.2936, 0, .4128, 1), dict(left=(-.06, .60), bottom=(0, .30)), (660,)),
})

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
        w = max((n for n in widths if n <= 1200), default=min(widths, default=960))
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

def cut(img, part):
    H, W = img.shape[:2]; x, y, w, h = part
    return img[int(y * H):int((y + h) * H), int(x * W):int((x + w) * W)]

@functools.lru_cache(2)
def film(name):
    src, opts, crop, _, _ = PLATES[name]
    path = os.path.join(RENDERS, src + '.exr')
    if not os.path.exists(path): return print('no render yet:', name)
    img = load(path)
    if crop: img = cut(img, crop)
    look = dict(opts)
    if 'pool' in look: img = pooled(img, *look.pop('pool'))
    return grade(img, grain=.007, **look)

def plate(name):
    img = film(name)
    if img is not None and PLATES[name][3] is not None: save(to_img(img), name, *PLATES[name][3:])

# A picture goes out the way a coal does: yellow, orange, red, then black. Its light is multiplied by these on
# the way, so it never passes through gray, and it stops at the page's black. memorial-preferences.html has the
# same ramp in CSS.
THEME = json.load(open(os.path.join(HERE, '../../theme.json')))
rgb = lambda ink: np.array([int(ink[i:i + 2], 16) / 255 for i in (1, 3, 5)])
hot = lambda name: rgb(THEME['palette'][name]['$value'])
RAMP = ((0, 0 * hot('filament')), (.16, .09 * hot('filament')), (.4, .42 * hot('filament')), (.7, .84 * hot('ember')))

def cooling(at, black, end):
    t = (at - black) / (end - black)
    light = np.stack([np.interp(t, [p for p, _ in RAMP], [c[i] for _, c in RAMP]) for i in range(3)], -1)
    return 1 - np.interp(t, (.7, 1), (1, 0))[:, None] * (1 - light)      # the last step only lets the picture through

def faded(img, fade):
    H, W = img.shape[:2]
    down, across = (np.arange(H) + .5) / H, (np.arange(W) + .5) / W
    for edge, reach in fade.items():
        m = cooling({'top': down, 'bottom': 1 - down, 'left': across}[edge], *reach)
        img = img * (m[None, :] if edge == 'left' else m[:, None])
    return np.maximum(img, np.array(COAL))

def shown(name):
    src, part, fade, widths = SHOWN[name]
    img = film(src)
    if img is None: return
    # A browser old enough to need the JPEG gets the square one at every size.
    save(to_img(faded(cut(img, part) if part else img, fade)), name, widths, PLATES[src][4], jpeg=name.endswith('-fade') or name.startswith('lot-') and name.endswith('-open'))

def cover(view, widths, box, fade=None, plain=()):
    # The cover is two pictures: the neighborhood with the lot dark, and the same place with the lot lit, laid
    # over it, so the page can switch it on. box is where the light reaches; past it the two are the same, and
    # the lit one's edge is feathered so they meet without a seam. The share card adds the light alone instead.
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
    if not fade: base = np.maximum(base, np.array(COAL))
    save(to_img(base), f'cover-{view}', plain or widths, 56)
    if fade: save(to_img(faded(base, fade)), f'cover-{view}-fade', widths, 56)
    lit = np.clip(np.maximum(base[y0:y1, x0:x1] + lamp, np.array(COAL)), 0, 1)
    soft = np.clip(np.minimum.reduce([xx + .5, w - xx - .5, yy + .5, h - yy - .5]) / (.03 * w), 0, 1)
    lit = to_img(np.dstack([lit, soft * soft * (3 - 2 * soft)]))
    small = tuple(round(n * (x1 - x0) / W) for n in widths)
    save(lit, f'cover-{view}-lit', small, 56, jpeg=False)
    f = f'cover-{view}-lit.webp'; lit.save(os.path.join(OUT, f), quality=80, method=6)      # a JPEG can't be clear at the edge
    print(f'{f:28s} {os.path.getsize(os.path.join(OUT, f)) / 1024:7.1f} KB  {lit.width}x{lit.height}')
    if view == 'wide':
        f = 'cover-wide-lamp.jpg'; to_img(lamp).save(os.path.join(OUT, f), quality=80, optimize=True, progressive=True)
    print('box %', [round(100 * v, 3) for v in (x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H)])

def grain(edition, side=192):
    # The film grain (theme.json, texture.grain), printed as a small tile: light specks and dark ones, already as
    # faint as that edition wants them. A sharp screen stretches it, so a speck is the same size on every one. The
    # browser can make the same grain itself (--texture-grain, which the share cards use), but it makes it again
    # for every strip of page it paints.
    look = THEME['texture']['grain']['$value']; faint = THEME['editions'][edition]['grain-opacity']['$value']
    noise = np.random.default_rng(7).normal(.5, .122, (2, side, side))
    light = np.clip((noise[0] - .5 - look['lightThreshold']) * look['lightGain'], 0, 1)
    dark = np.clip((.5 - noise[1] - look['threshold']) * look['gain'], 0, 1)
    if THEME['editions'][edition]['grain-blend']['$value'] == 'multiply': light, dark = light * 0, dark * .88   # on paper a light speck does nothing
    steps, top = 8, 22                           # eight strengths of each are plenty, and keep the file small
    level = lambda a: np.clip(np.round(a * faint * 255 / top * steps), 0, steps).astype(int)
    l, d = level(light * (1 - dark * .5)), level(dark * (1 - light))
    index = np.where(l >= d, l, d + steps).astype(np.uint8)
    im = Image.fromarray(index, 'P')
    ink = lambda name: tuple(int(look[name][i:i + 2], 16) for i in (1, 3, 5))
    im.putpalette([v for c in [ink('light')] * (steps + 1) + [ink('dark')] * steps for v in c])
    alpha = [round(top / steps * k) for k in (*range(steps + 1), *range(1, steps + 1))]
    f = f'grain-{edition}.png'; im.save(os.path.join(OUT, f), transparency=bytes(alpha), optimize=True)
    print(f'{f:28s} {os.path.getsize(os.path.join(OUT, f)) / 1024:7.1f} KB  {side}x{side}')

def portrait():
    # The one photograph, printed by firelight (theme.json, texture.photo): color pulled well back, then shadows
    # near coal, warm highlights and a brown between.
    img = np.asarray(Image.open(os.path.join(HERE, '../../images/ben@2x.jpg')).convert('RGB'), dtype=np.float32) / 255
    look = THEME['texture']['photo']['$value']
    k, luma = look['saturation'], np.array([.213, .715, .072], dtype=np.float32)
    img = np.clip(k * img + (1 - k) * (img @ luma)[..., None], 0, 1)
    tones = np.array([rgb(look['shadows']), (.5, .4, .34), rgb(look['highlights'])])
    save(to_img(np.stack([np.interp(img[..., i], (0, .5, 1), tones[:, i]) for i in range(3)], -1)), 'ben', (420, 560), 62)

if __name__ == '__main__':
    want = sys.argv[1:] or ['cover-wide', 'cover-tall', 'portrait', 'grain', *PLATES]
    for n in want:
        if n == 'cover-wide': cover('wide', (1600, 2400), (.56, .30, .90, .74), fade=dict(bottom=(0, .22)), plain=(1600,))
        elif n == 'cover-tall': cover('tall', (800, 1200), (.20, .24, .84, .62))
        elif n == 'portrait': portrait()
        elif n == 'grain': grain('night'); grain('day')
        elif n in SHOWN: shown(n)
        else:
            plate(n)
            for f in [f for f in SHOWN if SHOWN[f][0] == n]: shown(f)
