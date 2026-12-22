# Plate 2: the price decides. One pin for every $50,000 of purchase price, $1.10M to $2.30M, standing in
# a copper rule. A pin's height is the deal's profit at sale at that price, from the case study's own model
# (pins.json). White-hot: both of the verdict's tests pass. Red: a profit, but not enough. Dark, hanging: a loss.
import json, math, os
from lib import *
from bpy_extras.object_utils import world_to_camera_view

A = args({'w': 960, 'h': 640, 'spp': 24, 'noise': 0.06, 'out': 'pins', 'az': -30.0, 'el': 6.0, 'dist': 42.0, 'lens': 92.0, 'fstop': 0.22, 'tx': 0.45, 'tz': 1.0, 'focus': 1.45})
s = reset(A['w'], A['h'], A['spp'], exr=True, noise=A['noise'])
ROWS = json.load(open(os.path.join(HERE, 'pins.json')))
X = lambda p: (p - 1.70e6) / 1e5 * 0.92
Z = lambda v: v / 2.05e5
WORKS = 1493613


def em(name, core, edge, strength, blend=0.4):
    m, nt, b = material(name)
    setv(b, Base_Color=(0.4, 0.06, 0.02, 1), Roughness=0.3)
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = blend
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*core, 1), (*edge, 1)
    nt.links.new(lw.outputs['Facing'], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = strength
    return m

hot = em('hot', (1.0, 0.44, 0.12), (1.0, 0.13, 0.02), 3.6)
warm = em('warm', (1.0, 0.075, 0.012), (0.85, 0.02, 0.004), 1.15)
cold, _, cb = material('cold'); setv(cb, Base_Color=(0.30, 0.055, 0.024, 1), Metallic=1.0, Roughness=0.30)


def pin(x, h, mat, r=0.062):
    """A spindle from the rule out to h (down, if h is negative), with a small round head."""
    seg, rings = 32, 40
    v, f = [], []
    for i in range(rings + 1):
        t = i / rings
        rad = r * (0.55 + 0.45 * math.sin(math.pi * min(1, 0.15 + 0.85 * t)))  if t < 0.94 else r * 0.62 * max(0.05, 1 - (t - 0.94) / 0.06)
        for k in range(seg):
            a = 2 * math.pi * k / seg
            v.append((x + rad * math.cos(a), rad * math.sin(a), h * t))
    for i in range(rings):
        for k in range(seg):
            q = (i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k)
            f.append(q if h > 0 else q[::-1])
    o = add_obj('pin', mesh_from(v, f, 'pin', smooth=True), mat)
    add_obj('head', sphere_mesh(r * 1.75, 32, 16), mat, (x, 0, h))
    return o


for q in ROWS:
    pin(X(q['price']), Z(q['profit']), hot if q['price'] <= WORKS else warm if q['profit'] > 0 else cold)

# the rule: a copper bar, ticked every $50,000, longer every $500,000
bar, nt, bb = material('bar'); setv(bb, Base_Color=(0.46, 0.085, 0.030, 1), Metallic=1.0, Roughness=0.34, Anisotropic=0.5)
bevel(add_obj('bar', box(X(1.02e6), X(2.38e6), -0.42, 0.42, -0.16, 0.0), bar), 0.03, 3)
tick = em('tick', (1.0, 0.13, 0.022), (0.9, 0.06, 0.01), 1.4)
for k in range(int(1.05e6), int(2.36e6), 50000):
    add_obj('tick', box(X(k) - 0.012, X(k) + 0.012, -0.424, -0.18 if k % 500000 else 0.10, 0.0, 0.004), tick)

area((-9, -4, 8), (0, 0, 0), 900, (1.0, 0.16, 0.035), 6, 0.6, spread=70)
area((9, 9, 5), (2, 0, 0), 1500, (1.0, 0.075, 0.016), 9, 0.8, spread=80)
area((10, -7, -3), (4, 0, -1), 420, (1.0, 0.11, 0.024), 7, 0.6, spread=80)

cam = camera((A['tx'], 0, A['tz']), A['az'], A['el'], A['dist'], lens=A['lens'], fstop=A['fstop'], focus=(X(A['focus'] * 1e6), 0, 1))
bpy.context.view_layer.update()
at = lambda x, z: [round(c, 4) for c in (lambda q: (q.x, 1 - q.y))(world_to_camera_view(s, cam, Vector((x, 0, z))))]
json.dump({q['price']: {'foot': at(X(q['price']), 0), 'head': at(X(q['price']), Z(q['profit']))} for q in ROWS}, open(f"{OUT}/{A['out']}.json", 'w'))
render(f"{OUT}/{A['out']}.exr")
