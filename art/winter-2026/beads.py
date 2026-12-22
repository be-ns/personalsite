# Plate 3: the profit, in glass. One bead is $10,000 of profit at sale. Each row is the plan with one thing
# changed, from the case study's model (rows.json). The lit rows are profits; the dark row is a loss.
import json, math, os, random
from lib import *
from bpy_extras.object_utils import world_to_camera_view

A = args({'w': 960, 'h': 600, 'spp': 24, 'noise': 0.06, 'out': 'beads', 'az': -15.0, 'el': 36.0, 'dist': 128.0, 'lens': 85.0, 'fstop': 0.13, 'tx': 23.4, 'ty': 6.6, 'dust': 2600})
s = reset(A['w'], A['h'], A['spp'], exr=True, noise=A['noise'])
R = random.Random(4)
ROWS = json.load(open(os.path.join(HERE, 'rows.json')))          # [[name, dollars], ...] nearest row first
RB, STEP, GAP = 0.5, 1.03, 2.5


def core(name, a, b_, strength):
    m, nt, b = material(name)
    setv(b, Base_Color=(0.4, 0.06, 0.02, 1), Roughness=0.4)
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*a, 1), (*b_, 1)
    nt.links.new(lw.outputs['Facing'], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = strength
    return m

glass, _, gb = material('glass'); setv(gb, Base_Color=(1.0, 0.52, 0.34, 1), Roughness=0.02, Transmission_Weight=1.0, IOR=1.5)
dark, _, dbs = material('dark'); setv(dbs, Base_Color=(0.035, 0.012, 0.009, 1), Roughness=0.10, Coat_Weight=1.0)
hot = core('hot', (1.0, 0.42, 0.11), (1.0, 0.12, 0.02), 3.4)
ember = core('ember', (1.0, 0.12, 0.018), (1.0, 0.05, 0.008), 1.7)
fl, nt, fb = material('floor'); setv(fb, Base_Color=(0.010, 0.006, 0.005, 1), Roughness=0.20, Coat_Weight=0.5)
floor = add_obj('floor', box(-300, 300, -300, 300, -1, 0), fl)
toner, nt, tb = material('toner'); setv(tb, Base_Color=(0.95, 0.16, 0.03, 1), Roughness=0.7, Emission_Color=(1.0, 0.10, 0.015, 1), Emission_Strength=0.35)

# one mesh per material: a shared mesh carries only one
ball = {m: sphere_mesh(RB, 64, 32) for m in ('lit', 'dark')}
seed = {m: sphere_mesh(RB * 0.46, 24, 12) for m in ('hot', 'ember')}
ends = {}
for j, (name, v) in enumerate(ROWS):
    n, y = round(abs(v) / 10000), j * GAP
    for k in range(n):
        x = k * STEP
        c = (x + R.gauss(0, 0.006), y + R.gauss(0, 0.02), RB)
        add_obj('b', ball['lit' if v > 0 else 'dark'], glass if v > 0 else dark, c)
        if v > 0: add_obj('c', seed['hot' if j == 0 else 'ember'], hot if j == 0 else ember, c)
    ends[name] = ((-1.4, y, RB), ((n - 1) * STEP + 1.4, y, RB), n)
    # toner, drifted along the row and past its end
    grain = sphere_mesh(1.0, 5, 3)
    for _ in range(A['dust'] // len(ROWS)):
        x = R.uniform(-3, 50) ; dy = R.gauss(0, 0.16)
        if x < (n - 0.4) * STEP: dy = math.copysign(0.40 + abs(R.gauss(0, 0.16)), dy)
        r = abs(R.gauss(0.018, 0.012)) + 0.007
        add_obj('d', grain, toner, (x, y + dy, r * 0.7), scale=(r, r, r))

area((-14, 24, 8), (14, 6, 0), 5200, (1.0, 0.18, 0.04), 14, 1.0, spread=70)
area((44, 26, 9), (24, 6, 0), 6400, (1.0, 0.075, 0.016), 18, 1.2, spread=70)
area((20, -16, 22), (20, 6, 0), 700, (1.0, 0.36, 0.14), 3, 3, spread=60)
spare(floor)
cam = camera((A['tx'], A['ty'], 0), A['az'], A['el'], A['dist'], lens=A['lens'], fstop=A['fstop'], focus=(14, 2, 0.5))
bpy.context.view_layer.update()
at = lambda p: [round(c, 4) for c in (lambda q: (q.x, 1 - q.y))(world_to_camera_view(s, cam, Vector(p)))]
json.dump({k: {'start': at(a), 'end': at(b), 'n': n} for k, (a, b, n) in ends.items()}, open(f"{OUT}/{A['out']}.json", 'w'))
render(f"{OUT}/{A['out']}.exr")
