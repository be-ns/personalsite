# Plate 1, the cover: a neighborhood on a wafer. Narrow lots in rows like memory cells, streets as
# traces, copper roofs in the dark, and one lot switched on: the case study's five homes at their
# own dimensions (feet / 10) on a 50 by 175 foot lot. The wafer's edge catches the light and
# leaves black beyond it for the type.
import math, random
from lib import *

A = args({'w': 960, 'h': 600, 'spp': 40, 'lit': True, 'out': 'block', 'view': 'wide', 'noise': 0.03,
          'az': 0.0, 'el': 0.0, 'dist': 0.0, 'fstop': 0.0, 'key': 1.0, 'hot': 1.0, 'rim': 1.0, 'fill': 1.0,
          'rw': 150.0, 'edge': 50.0, 'turn': 0.0, 'tx': 0.0, 'ty': 0.0, 'seed': 11, 'homes': 1.0, 'empty': False, 'near': 0.0})
s = reset(A['w'], A['h'], A['spp'], exr=True, noise=A['noise'])
R = random.Random(A['seed'])

LOT_W, LOT_D, ST, AV = 5.0, 17.5, 6.6, 8.0
LOTS = 10
BX, BY = LOTS * LOT_W + AV, 2 * LOT_D + ST
RW = A['rw']                             # the wafer's radius
HL = 6                                   # the lit lot: block 0, 0, its seventh lot on the near street
C = (HL * LOT_W + LOT_W / 2, LOT_D / 2, 0.8)
VIEW_AZ = {'wide': -34, 'tall': -34}[A['view']] if not A['az'] else A['az']
# The wafer's centre lies beyond the lit lot, so its near edge runs through the frame: `edge` units in
# front of the lot, `turn` degrees to the right of straight ahead.
_a = math.radians(-VIEW_AZ + (A['turn'] or {'wide': 46, 'tall': 6}[A['view']]))
WC = (C[0] + math.sin(_a) * (RW - A['edge']), C[1] + math.cos(_a) * (RW - A['edge']))

inside = lambda x, y, m=0: math.hypot(x - WC[0], y - WC[1]) < RW - m

# ---- materials ----
m, nt, b = material('slab')
setv(b, Metallic=1.0, Roughness=0.33, Anisotropic=0.45)
tc = nt.nodes.new('ShaderNodeTexCoord')
w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type, w.bands_direction = 'BANDS', 'Y'
w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value = 1.55, 0
nt.links.new(tc.outputs['Object'], w.inputs['Vector'])
fac = w.outputs[1]
mix = nt.nodes.new('ShaderNodeValToRGB')
mix.color_ramp.elements[0].position, mix.color_ramp.elements[1].position = 0.32, 0.68
mix.color_ramp.elements[0].color, mix.color_ramp.elements[1].color = (0.085, 0.016, 0.007, 1), (0.52, 0.125, 0.040, 1)
nt.links.new(fac, mix.inputs[0])
oi = nt.nodes.new('ShaderNodeObjectInfo')
hs = nt.nodes.new('ShaderNodeHueSaturation')
mv = nt.nodes.new('ShaderNodeMapRange'); mv.inputs['To Min'].default_value, mv.inputs['To Max'].default_value = 0.30, 1.35
mh = nt.nodes.new('ShaderNodeMapRange'); mh.inputs['To Min'].default_value, mh.inputs['To Max'].default_value = 0.475, 0.515
nt.links.new(oi.outputs['Random'], mv.inputs['Value']); nt.links.new(oi.outputs['Random'], mh.inputs['Value'])
nt.links.new(mv.outputs[0], hs.inputs['Value']); nt.links.new(mh.outputs[0], hs.inputs['Hue'])
nt.links.new(mix.outputs[0], hs.inputs['Color']); nt.links.new(hs.outputs[0], b.inputs['Base Color'])
bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.35, 0.05
nt.links.new(fac, bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
slab = m

roof, _, rb = material('roof'); setv(rb, Base_Color=(0.50, 0.125, 0.042, 1), Metallic=1.0, Roughness=0.30)
disc, _, db = material('disc'); setv(db, Base_Color=(0.030, 0.012, 0.009, 1), Metallic=1.0, Roughness=0.20)
gold, _, gb = material('gold'); setv(gb, Base_Color=(1.0, 0.46, 0.14, 1), Metallic=1.0, Roughness=0.26)
glass, _, lb = material('glass'); setv(lb, Base_Color=(1.0, 0.66, 0.46, 1), Roughness=0.02, Transmission_Weight=1.0, IOR=1.5)

def glow(name, strength, core, edge, blend):
    m, nt, b = material(name)
    setv(b, Base_Color=(0.45, 0.10, 0.03, 1), Roughness=0.38)
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = blend
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*core, 1), (*edge, 1)
    nt.links.new(lw.outputs['Facing'], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = strength * A['homes']
    return m
wall = glow('wall', 2.7, (1.0, 0.44, 0.10), (1.0, 0.20, 0.03), 0.30)
lid = glow('lid', 0.85, (1.0, 0.34, 0.06), (0.9, 0.08, 0.012), 0.45)
seam = glow('seam', 4.6, (1.0, 0.62, 0.22), (1.0, 0.50, 0.14), 0.30)

# ---- the wafer ----
def disc_mesh(r, z0, z1, seg=720):
    ring = [(WC[0] + r * math.cos(2 * math.pi * k / seg), WC[1] + r * math.sin(2 * math.pi * k / seg)) for k in range(seg)]
    v = [(x, y, z1) for x, y in ring] + [(x, y, z0) for x, y in ring]
    f = [tuple(range(seg)), tuple(range(2 * seg - 1, seg - 1, -1))] + [(k, seg + k, seg + (k + 1) % seg, (k + 1) % seg) for k in range(seg)]
    return mesh_from(v, f, 'disc')
o = add_obj('wafer', disc_mesh(RW, -2.4, -0.02), disc)
bevel(o, 0.9, 5)

slab_mesh = box(0.06, LOT_W - 0.06, 0.06, LOT_D - 0.06, 0, 0.14, 'slab')
beadm = sphere_mesh(1.0, 28, 14)

def house_on(x, y, flip):
    w, d, f = R.uniform(2.6, 3.7), R.uniform(3.4, 6.2), R.uniform(1.5, 2.4)
    x0 = x + (LOT_W - w) / 2 + R.uniform(-0.3, 0.3)
    y0 = y + f if not flip else y + LOT_D - f - d
    bevel(add_obj('h', gable(x0, x0 + w, y0, y0 + d, 0.14, R.choice([1.0, 1.0, 1.1, 1.8]), R.uniform(0.5, 0.9), R.choice(['x', 'y', 'y'])), roof), 0.06)
    if R.random() < 0.55:
        gw, gd = R.uniform(1.5, 2.1), R.uniform(1.8, 2.4)
        gx = x + R.choice([0.5, LOT_W - gw - 0.5])
        gy = y + LOT_D - gd - R.uniform(0.6, 2.4) if not flip else y + R.uniform(0.6, 2.4)
        bevel(add_obj('g', gable(gx, gx + gw, gy, gy + gd, 0.14, 0.9, 0.45, 'y'), roof), 0.05)
    if R.random() < 0.34:
        r = R.uniform(0.40, 0.72)
        by = y + LOT_D * (R.uniform(0.45, 0.72) if not flip else R.uniform(0.28, 0.55))
        add_obj('t', beadm, glass, (x + R.uniform(1.0, LOT_W - 1.0), by, 0.14 + r), scale=(r, r, r))

def trace(x0, x1, y0, y1, z=0.07, step=6.0):
    """A gold line, cut to what lies on the wafer."""
    horiz = abs(x1 - x0) > abs(y1 - y0)
    a, b_ = (x0, x1) if horiz else (y0, y1)
    run = None; k = a
    while k <= b_ + 1e-6:
        px, py = (k, y0) if horiz else (x0, k)
        ok = inside(px, py, 3.0)
        if ok and run is None: run = k
        if (not ok or k + step > b_) and run is not None:
            end = k if ok else k - step
            if end > run:
                add_obj('tr', box(run, end, y0, y1, 0, z) if horiz else box(x0, x1, run, end, 0, z), gold)
            run = None
        k += step

n = int(RW // min(BX, BY)) + 3
for i in range(-n, n + 1):
    for j in range(-n, n + 1):
        ox, oy = i * BX, j * BY
        for k in range(LOTS):
            for flip in (0, 1):
                x, y = ox + k * LOT_W, oy + flip * LOT_D
                if not all(inside(px, py, 4.0) for px in (x, x + LOT_W) for py in (y, y + LOT_D)):
                    continue
                add_obj('slab', slab_mesh, slab, (x, y, 0))
                if (i, j, k, flip) != (0, 0, HL, 0):
                    house_on(x, y, flip)
span = (n + 1) * max(BX, BY)
for j in range(-n, n + 1):               # streets: a curb each side, a bus down the middle
    y = j * BY - ST / 2
    for off in (-ST / 2 + 0.42, ST / 2 - 0.42):
        trace(-span, span, y + off - 0.05, y + off + 0.05)
    for off in (-0.55, 0, 0.55):
        trace(-span, span, y + off - 0.035, y + off + 0.035, 0.05)
for i in range(-n, n + 1):
    x = i * BX - AV / 2
    for off in (-AV / 2 + 0.42, AV / 2 - 0.42):
        trace(x + off - 0.05, x + off + 0.05, -span, span)
    for off in (-1.1, -0.55, 0, 0.55, 1.1):
        trace(x + off - 0.035, x + off + 0.035, -span, span, 0.05)
    for j in range(-n, n + 1):           # pads where the streets cross
        cx, cy = x, j * BY - ST / 2
        if inside(cx, cy, 6):
            for dx in (-1.5, 1.5):
                for dy in (-1.2, 1.2):
                    add_obj('pad', box(cx + dx - 0.36, cx + dx + 0.36, cy + dy - 0.36, cy + dy + 0.36, 0, 0.12), gold)

# ---- the lit lot ----
LX, LY = HL * LOT_W, 0.0
HOMES = [(5, 37, 20, 54, 10, 6), (5, 29, 54, 96, 9, 5), (5, 37, 96, 136, 10, 6), (4, 22, 143, 171, 18, 6), (28, 46, 143, 171, 18, 6)]
G = 0.07                                 # a dark joint between homes under the one long roof
if A['empty']:                           # the 404: a lot with its corners lit and nothing on it
    for (x0, x1, y0, y1) in [(0.1, LOT_W - 0.1, 0.1, 0.22), (0.1, LOT_W - 0.1, LOT_D - 0.22, LOT_D - 0.1), (0.1, 0.22, 0.1, LOT_D - 0.1), (LOT_W - 0.22, LOT_W - 0.1, 0.1, LOT_D - 0.1)]:
        add_obj('edge', box(LX + x0, LX + x1, LY + y0, LY + y1, 0.14, 0.26), seam)
for (x0, x1, y0, y1, h, rh) in ([] if A['empty'] else HOMES):
    a = (LX + x0 / 10, LX + x1 / 10, LY + y0 / 10 + G, LY + y1 / 10 - G)
    if not A['lit']:
        bevel(add_obj('home', gable(*a, 0.14, h / 10, rh / 10, 'y'), roof), 0.05)
        continue
    o = add_obj('home', gable(*a, 0.14, h / 10, rh / 10, 'y'), wall)
    o.data.materials.append(lid)
    for f in o.data.polygons:                # the two roof planes are metal, not lamp
        if f.normal.z > 0.3: f.material_index = 1
    bevel(o, 0.05)
    xm, z2 = (a[0] + a[1]) / 2, 0.14 + (h + rh) / 10
    add_obj('ridge', box(xm - 0.045, xm + 0.045, a[2], a[3], z2 - 0.05, z2 + 0.03), seam)
    for ex in (a[0], a[1]):                  # light leaks under the eaves
        add_obj('eave', box(ex - 0.05, ex + 0.05, a[2], a[3], 0.14 + h / 10 - 0.05, 0.14 + h / 10 + 0.04), seam)
if A['lit'] and not A['empty']:
    for (x, y, z, p) in [(2.1, 3.7, 3.4, 60), (1.7, 7.5, 3.2, 50), (2.1, 11.6, 3.4, 60), (1.3, 15.7, 4.4, 55), (3.7, 15.7, 4.4, 55), (4.6, 7.5, 0.9, 40)]:
        point((LX + x, LY + y, z), p * A['hot'], (1.0, 0.30, 0.07), 0.7)

# ---- light: one long low source raking across the lines, one deep red from behind, a rim on the edge ----
fx, fy = math.sin(math.radians(-VIEW_AZ)), math.cos(math.radians(-VIEW_AZ))     # away from the camera
rx, ry = fy, -fx                                                               # to the camera's right
P = lambda f, r, z: (C[0] + fx * f + rx * r, C[1] + fy * f + ry * r, z)
area(P(230, 150, 40), P(46, 26, 0), 120000 * A['key'], (1.0, 0.085, 0.018), 70, 5, spread=40)
area(P(300, -120, 60), P(60, -30, 0), 80000 * A['key'], (1.0, 0.060, 0.012), 130, 8, spread=55)
area(P(-150, -190, 40), P(-30, -40, 0), 9000 * A['fill'], (1.0, 0.10, 0.03), 120, 30, spread=80)
area(P(-20, -260, 22), P(-20, -70, -1), 60000 * A['rim'], (1.0, 0.10, 0.022), 60, 6, spread=50)

if A['near']:
    area(P(-190, 30, 16), P(-A['edge'], 0, -1), 30000 * A['near'], (1.0, 0.10, 0.022), 150, 6, spread=50)

V = {
    'wide': dict(target=P(6 + A['ty'], -26 + A['tx'], 0), az=VIEW_AZ, el=33, dist=330, lens=85, fstop=0.075, focus=C),
    'tall': dict(target=P(-14 + A['ty'], -2 + A['tx'], 0), az=VIEW_AZ, el=38, dist=330, lens=85, fstop=0.075, focus=C),
}[A['view']]
for k in ('el', 'dist', 'fstop'):
    if A[k]: V[k] = A[k]
camera(**V)
print('objects', len(bpy.data.objects), flush=True)
render(f"{OUT}/{A['out']}.exr")
