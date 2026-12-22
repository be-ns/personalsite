# The small plates: one object per tool and per piece of writing, macro, on black, in the cover's light.
# python specimens.py only=cone,two w=900 h=900 spp=48
import math, random
from lib import *

A = args({'only': 'all', 'w': 900, 'h': 900, 'spp': 48, 'noise': 0.03, 'tag': '', 'exp': 1.0})

BONE = (0.86, 0.80, 0.72)
EMBER = (1.0, 0.20, 0.045)
DEEP = (1.0, 0.075, 0.016)
WARM = (1.0, 0.42, 0.16)


def plain(name, color, rough=0.5, metal=0.0, **kw):
    m, nt, b = material(name)
    setv(b, Base_Color=(*color, 1), Roughness=rough, Metallic=metal, **kw)
    return m


def glow(name, core, edge, strength, blend=0.35, base=(0.4, 0.08, 0.02)):
    m, nt, b = material(name)
    setv(b, Base_Color=(*base, 1), Roughness=0.4)
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = blend
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*core, 1), (*edge, 1)
    nt.links.new(lw.outputs['Facing'], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = strength
    return m


def clear(name='clear', color=(1.0, 0.60, 0.42), rough=0.02):
    return plain(name, color, rough, Transmission_Weight=1.0, IOR=1.5)


HOT = lambda s=3.0: glow('hot', (1.0, 0.46, 0.12), (1.0, 0.12, 0.02), s)


def floor(rough=0.18, color=(0.010, 0.006, 0.005), z=0.0):
    m = plain('floor', color, rough, Coat_Weight=0.4)
    return add_obj('floor', box(-300, 300, -300, 300, z - 1, z), m)


def lights(key=1.0, rim=1.0, fill=1.0, s=1.0, c=(0, 0, 1)):
    """Long and low from the left, deep red from behind, a breath of warm from the front."""
    P = lambda x, y, z: (c[0] + x * s, c[1] + y * s, c[2] + z * s)
    k = s * s
    area(P(-9, 3, 4.0), P(0, 0, 0), 620 * key * k, EMBER, 5 * s, 0.7 * s, spread=90)
    area(P(7, 9, 3.4), P(0, 0, 0.2), 760 * rim * k, DEEP, 8 * s, 1.0 * s, spread=90)
    area(P(2, -11, 7), P(0, 0, 0.2), 70 * fill * k, WARM, 2 * s, 2 * s)


def lathe(profile, seg=96, name='lathe'):
    """Spin (radius, z) pairs round the z axis."""
    v, f = [], []
    for r, z in profile:
        for k in range(seg):
            a = 2 * math.pi * k / seg
            v.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(len(profile) - 1):
        for k in range(seg):
            f.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    f.append(tuple(range(seg - 1, -1, -1)))
    f.append(tuple((len(profile) - 1) * seg + k for k in range(seg)))
    return mesh_from(v, f, name, smooth=True)


def tube(points, radii, mat, res=10, name='tube'):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = 1.0, res, True
    sp = cu.splines.new('NURBS'); sp.points.add(len(points) - 1)
    for p, co, r in zip(sp.points, points, radii):
        p.co, p.radius = (*co, 1), r
    sp.use_endpoint_u, sp.order_u, sp.resolution_u = True, 4, 16
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    cu.materials.append(mat)
    return o


def sheet(fn, nu, nv, mat, thick=0.0, name='sheet', smooth=True):
    """A surface from fn(u, v) with u, v in 0..1."""
    v = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    o = add_obj(name, mesh_from(v, f, name, smooth=smooth), mat)
    if thick:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; md.offset = 0
    return o


def paper(name='paper', color=(0.78, 0.13, 0.05), through=0.35):
    """Paper: light passes through it."""
    m, nt, b = material(name)
    setv(b, Base_Color=(*color, 1), Roughness=0.75)
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value = (*color, 1)
    mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = through
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 8
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.12, 0.02
    nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m


# ---------------------------------------------------------------- writing ----

def cone():
    """Serotiny: a closed pine cone with the fire already in it."""
    lights(key=0.7, rim=1.1, fill=0.5, s=1.15, c=(0, 0, 1.9))
    bark, nt, b = material('bark')
    setv(b, Base_Color=(0.060, 0.022, 0.012, 1), Roughness=0.46)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 8
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.55, 0.04
    nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Object'], sx.inputs[0]); nt.links.new(sx.outputs['Y'], rp.inputs[0])
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[0].color = 0.30, (1.0, 0.36, 0.07, 1)
    rp.color_ramp.elements[1].position, rp.color_ramp.elements[1].color = 0.66, (0, 0, 0, 1)
    e = rp.color_ramp.elements.new(0.46); e.color = (0.80, 0.085, 0.012, 1)
    nt.links.new(rp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 3.4
    prof = lambda t: 1.18 * math.sin(math.pi * (0.10 + 0.86 * t) ** 0.80) ** 0.72    # an ovoid, fat below the middle
    N, H = 150, 3.7
    core = lathe([(max(0.02, prof(t) * 0.80), 0.12 + H * t) for t in [i / 40 for i in range(41)]])
    add_obj('fire', core, glow('fire', (1.0, 0.34, 0.06), (1.0, 0.16, 0.02), 7.5, 0.5))
    R = random.Random(3)
    def scale_mesh(open_):
        # a shield with a ridge and a small prickle, tilted out by open_
        rows, cols = 10, 10
        v, f = [], []
        for side in (1, 0):
            for j in range(rows + 1):
                q = j / rows
                w = math.sin(math.pi * (0.16 + 0.80 * q)) ** 0.55 * 0.5
                for i in range(cols + 1):
                    p = 2 * i / cols - 1
                    x = p * w
                    y = q * 1.0
                    z = (0.16 * (1 - p * p) * math.sin(math.pi * q) ** 0.7 + 0.13 * math.exp(-((q - 0.74) / 0.12) ** 2 - (p / 0.30) ** 2)) if side else -0.06 * (1 - p * p)
                    v.append((x, y, z + 0.10 * q * q))
        n = (rows + 1) * (cols + 1)
        for s_ in (0, 1):
            for j in range(rows):
                for i in range(cols):
                    a = s_ * n + j * (cols + 1) + i
                    q_ = (a, a + 1, a + cols + 2, a + cols + 1)
                    f.append(q_ if s_ == 0 else q_[::-1])
        rim = [i for i in range(cols + 1)] + [j * (cols + 1) + cols for j in range(1, rows + 1)] + [rows * (cols + 1) + i for i in range(cols - 1, -1, -1)] + [j * (cols + 1) for j in range(rows - 1, 0, -1)]
        for a, b_ in zip(rim, rim[1:] + rim[:1]):
            f.append((b_, a, a + n, b_ + n))
        return mesh_from(v, f, 'scale', smooth=True)
    me = scale_mesh(0)
    ga = math.radians(137.50776)
    for k in range(N):
        t = (k + 0.5) / N
        z = 0.10 + H * t
        r = prof(t)
        s_ = 0.34 + 0.66 * (r / 1.18)
        a = k * ga
        out = Vector((math.cos(a), math.sin(a), 0))
        slope = (prof(min(1, t + .02)) - prof(max(0, t - .02))) / (0.04 * H)
        up = Vector((out.x * slope, out.y * slope, 1)).normalized()
        nrm = (out - up * out.dot(up)).normalized()
        lift = 0.26 + 0.50 * R.random() ** 1.6 * (1 - 0.7 * abs(t - 0.5))            # some scales have opened
        yv = (up * math.cos(lift) + nrm * math.sin(lift)).normalized()
        zv = (nrm * math.cos(lift) - up * math.sin(lift)).normalized()
        xv = yv.cross(zv)
        o = add_obj('scale', me, bark)
        from mathutils import Matrix
        base = out * (r * 0.80) + Vector((0, 0, z - 0.30 * s_))
        M = Matrix((xv, yv, zv)).transposed().to_4x4()
        o.matrix_world = Matrix.Translation(base) @ M @ Matrix.Diagonal((0.80 * s_, 0.98 * s_, 1.0 * s_, 1))
    floor(0.24)
    camera((0, 0, 1.95), 18, 13, 26, lens=130, fstop=1.6, focus=(0.2, -1.0, 2.2))


def two():
    """Nobody Claps: the two most durable things, asleep down the hall."""
    floor(0.20)
    sh = clear('sh', (1.0, 0.70, 0.55))
    for x, y, r, p in ((-0.80, 0.0, 0.74, 1.0), (0.66, -0.34, 0.50, 1.15)):
        add_obj('g', sphere_mesh(r, 96, 48), sh, (x, y, r))
        add_obj('c', sphere_mesh(r * 0.30, 48, 24), glow('c', (1.0, 0.36, 0.08), (1.0, 0.10, 0.015), 3.2 * p, 0.55), (x, y, r * 0.92))
        point((x, y - 0.1, r * 1.0), 9 * r * p, (1.0, 0.24, 0.05), 0.2)
    # the hall: a tall slot of red light a long way back
    area((3.4, 15, 3.0), (0, 0, 0.4), 420, DEEP, 1.1, 6, spread=90)
    add_obj('door', box(2.55, 2.75, 16, 16.2, 0, 5.2), glow('door', (1.0, 0.070, 0.014), (1.0, 0.05, 0.01), 1.6))
    camera((0, 0, 0.95), 0, 7, 19, lens=120, fstop=0.9, focus=(-0.1, -0.5, 0.7))


def cards():
    """On Building Things Worth Losing: a house of cards."""
    lights(key=1.1, rim=1.4, fill=0.5, s=1.3, c=(0, 0, 1.6))
    floor(0.16)
    pa, pb = paper('pa', (0.80, 0.15, 0.055), 0.30), paper('pb', (0.70, 0.60, 0.52), 0.22)
    W, L, T = 1.24, 1.9, 0.018
    def card(c, tilt, mat, flat=False):
        o = add_obj('card', box(-W / 2, W / 2, -T / 2, T / 2, -L / 2, L / 2) if not flat else box(-W / 2, W / 2, -L / 2, L / 2, -T / 2, T / 2), mat, c)
        if not flat: o.rotation_euler = (0, 0, 0)
        return o
    lean = math.radians(17)
    dz, dx = L / 2 * math.cos(lean), L / 2 * math.sin(lean)
    def pair(cx, z, m1, m2):
        for sgn, m in ((-1, m1), (1, m2)):
            o = add_obj('card', box(-T / 2, T / 2, -W / 2, W / 2, -L / 2, L / 2), m, (cx + sgn * dx, 0, z + dz))
            o.rotation_euler = (0, -sgn * lean, 0)
    step = 4 * dx * 1.02
    for k in (-1, 0, 1): pair(k * step, 0.0, pa, pb if k == 0 else pa)
    z1 = 2 * dz + T
    for k in (-0.5, 0.5):
        add_obj('flat', box(-L / 2, L / 2, -W / 2, W / 2, -T / 2, T / 2), pa, (k * step, 0, z1))
        pair(k * step, z1 + T, pa, pa)
    z2 = 2 * z1 + T * 1.5
    add_obj('flat', box(-L / 2, L / 2, -W / 2, W / 2, -T / 2, T / 2), pb, (0, 0, z2))
    pair(0, z2 + T, pa, pa)
    point((0, 0, 0.7), 60, (1.0, 0.30, 0.07), 0.25)
    point((0, 0, 2.5), 34, (1.0, 0.24, 0.05), 0.25)
    camera((0, 0, 2.7), 24, 9, 30, lens=105, fstop=1.6, focus=(0.2, -0.6, 2.2))


def drop():
    """milk: one drop, and the rings from the last."""
    m, nt, b = material('milk')
    setv(b, Base_Color=(0.93, 0.88, 0.82, 1), Roughness=0.16, Coat_Weight=0.7, Subsurface_Weight=0.5, Subsurface_Scale=0.12)
    def surf(u, v):
        x, y = math.copysign(abs(u - 0.5) ** 1.35, u - 0.5) * 40, math.copysign(abs(v - 0.5) ** 1.35, v - 0.5) * 40
        r = math.hypot(x, y)
        z = 0.30 * math.cos(3.5 * r) * math.exp(-0.42 * r) * (1 - math.exp(-6 * r * r) * 0.4)
        return (x, y, z)
    sheet(surf, 520, 520, m)
    add_obj('drop', sphere_mesh(0.27, 64, 32), m, (0, 0, 1.52), scale=(1, 1, 1.05))
    tube([(0, 0, 0.18), (0, 0, 0.42), (0, 0, 0.70), (0, 0, 0.86)], [0.30, 0.13, 0.12, 0.15], m)
    add_obj('bud', sphere_mesh(0.17, 48, 24), m, (0, 0, 0.86))
    area((-5.2, 2.6, 1.7), (0, 0, 0.3), 95, EMBER, 2.4, 0.3, spread=70)
    area((4.4, 5.4, 1.9), (0, 0, 0.2), 120, DEEP, 3.4, 0.4, spread=70)
    area((0.6, -5, 5), (0, 0, 0.6), 9, WARM, 1, 1, spread=60)
    camera((0, 0.1, 0.30), 0, 24, 19, lens=100, fstop=0.8, focus=(0, -0.2, 0.9))


def straw():
    """hot pig summer: straw goes up fast."""
    floor(0.3)
    lights(key=0.8, rim=1.0, fill=0.5, s=1.2, c=(0, 0, 1.4))
    R = random.Random(8)
    ms = [plain(f's{i}', c, 0.42) for i, c in enumerate([(0.62, 0.30, 0.10), (0.75, 0.42, 0.16), (0.50, 0.20, 0.07), (0.82, 0.55, 0.26)])]
    n = 260
    for k in range(n):
        a = 2 * math.pi * k / n + R.gauss(0, 0.02)
        if abs((a - math.radians(262) + math.pi) % (2 * math.pi) - math.pi) < 0.20 and R.random() < 0.93: continue     # the door
        r0 = 1.42 + R.gauss(0, 0.05)
        h = 2.7 + R.gauss(0, 0.16)
        tw = a + R.gauss(0.35, 0.10)
        p0 = Vector((r0 * math.cos(a), r0 * math.sin(a), 0))
        p1 = Vector((-0.24 * math.cos(tw), -0.24 * math.sin(tw), h))
        p2 = p0.lerp(p1, 1.10 + R.random() * 0.10)
        mid = p0.lerp(p2, 0.5) + Vector((R.gauss(0, .03), R.gauss(0, .03), R.gauss(0, .03)))
        rr = R.uniform(0.020, 0.036)
        tube([p0, p0.lerp(mid, .6), mid.lerp(p2, .4), p2], [rr, rr, rr * .9, rr * .7], R.choice(ms), res=3)
    for k in range(150):                    # loose straw on the ground
        a, d = R.uniform(0, 2 * math.pi), 1.5 + abs(R.gauss(0, 0.9))
        c, t, L = Vector((d * math.cos(a), d * math.sin(a), 0.03)), R.uniform(0, math.pi), R.uniform(0.25, 0.7)
        q = Vector((math.cos(t), math.sin(t), R.uniform(-.02, .10))) * L
        tube([c - q, c, c + q * .5, c + q], [0.02] * 4, R.choice(ms), res=2)
    point((0, 0, 0.75), 620, (1.0, 0.32, 0.06), 0.3)
    point((0, 0, 1.5), 260, (1.0, 0.22, 0.04), 0.2)
    camera((0, 0, 1.35), 0, 10, 24, lens=118, fstop=1.6, focus=(0, -1.2, 1.2))


def room():
    """the room love needs to breathe: an empty room and an open door."""
    wall = plain('wall', (0.16, 0.055, 0.035), 0.85)
    fl = plain('fl', (0.10, 0.032, 0.020), 0.30)      # satin: a clear coat would mirror the lamp as a hard square
    W, D, H, dw, dh, dx = 6.0, 9.0, 4.2, 1.25, 2.9, 0.9
    add_obj('f', box(-W, W, -12, D + 14, -0.2, 0), fl)
    add_obj('c', box(-W, W, -12, D, H, H + 0.2), wall)
    add_obj('l', box(-W - 0.2, -W, -12, D, 0, H), wall)
    add_obj('r', box(W, W + 0.2, -12, D, 0, H), wall)
    add_obj('b1', box(-W, dx - dw / 2, D, D + 0.22, 0, H), wall)
    add_obj('b2', box(dx + dw / 2, W, D, D + 0.22, 0, H), wall)
    add_obj('b3', box(dx - dw / 2, dx + dw / 2, D, D + 0.22, dh, H), wall)
    add_obj('beyond', box(-8, 10, D + 9, D + 9.2, -1, 9), glow('beyond', (1.0, 0.14, 0.022), (1.0, 0.12, 0.02), 1.15))
    area((dx, D + 4.2, 3.0), (dx - 0.4, 0, 0), 120, (1.0, 0.22, 0.05), 1.6, 3.0, spread=70)
    # the door itself, swung into the room
    o = add_obj('door', box(0, dw, -0.05, 0.05, 0, dh), plain('dr', (0.20, 0.05, 0.03), 0.5), (dx - dw / 2, D - 0.02, 0.01))
    o.rotation_euler = (0, 0, math.radians(-118))
    add_obj('knob', sphere_mesh(0.06, 24, 12), plain('kn', (1, .5, .2), .2, 1.0), (dx - dw / 2 + math.cos(math.radians(-118)) * 1.1, D + math.sin(math.radians(-118)) * 1.1 - 0.12, 1.3))
    area((-5, -2, 3.6), (0, 8, 1), 90, DEEP, 3, 2)
    camera((0.45, D, 1.35), -7, 3.0, 17, lens=74, fstop=4, focus=(dx, D, 1.5))


def stairs():
    """come down: a stair in the dark, and one light already at the foot of it."""
    st = plain('st', (0.17, 0.045, 0.028), 0.42, Coat_Weight=0.25)
    n, tr, ri, w = 11, 1.05, 0.62, 2.7
    for k in range(n):
        bevel(add_obj('s', box(-w, w, k * tr, (n + 2) * tr, k * ri, (k + 1) * ri), st), 0.03)
    floor(0.16)
    add_obj('b', sphere_mesh(0.34, 64, 32), clear('cl', (1.0, 0.7, 0.55)), (0.75, -0.95, 0.34))
    add_obj('bc', sphere_mesh(0.17, 48, 24), glow('bc', (1.0, 0.46, 0.13), (1.0, 0.16, 0.03), 8.0), (0.75, -0.95, 0.34))
    point((0.75, -0.95, 0.45), 120, (1.0, 0.30, 0.07), 0.2)
    area((-9, 9, 13), (0, 5, 3), 1500, DEEP, 7, 0.8, spread=70)
    area((8, -2, 9), (0, 5, 3), 260, EMBER, 4, 0.5, spread=60)
    camera((0, 3.0, 2.3), 33, 21, 30, lens=88, fstop=1.4, focus=(0.6, -0.8, 0.5))


def rows():
    """Where I'm from: a field in the Central Valley, the sun almost down."""
    m, nt, b = material('soil')
    setv(b, Base_Color=(0.085, 0.030, 0.017, 1), Roughness=0.8)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5; nz.inputs['Detail'].default_value = 12
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.9, 0.10
    nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    R = random.Random(5)
    ph = [R.uniform(0, 6.28) for _ in range(8)]
    def surf(u, v):
        x, y = (u - 0.5) * 60, v * v * 190 - 4
        ridge = abs(math.sin(math.pi * x / 1.5)) ** 0.7
        z = 0.44 * ridge + 0.05 * math.sin(y * 1.9 + ph[int(abs(x) / 1.5) % 8]) + 0.03 * math.sin(x * 3 + y * 2.3)
        return (x, y, z)
    sheet(surf, 520, 420, m)
    # sprouts along the ridges, near the camera
    leaf = plain('leaf', (0.42, 0.13, 0.04), 0.45)
    lm = mesh_from([(0, 0, 0), (0.05, 0, 0.10), (0, 0, 0.24), (-0.05, 0, 0.10)], [(0, 1, 2, 3)], 'leaf')
    for i in range(-14, 15):
        y = 0.4
        while y < 34:
            for _ in range(3):
                add_obj('lf', lm, leaf, (i * 1.5 + 0.75 + R.gauss(0, .03), y + R.gauss(0, .03), 0.42), rot=(R.gauss(0, .5), R.gauss(0, .5), R.uniform(0, 3.1)), scale=(1.5, 1.5, 1.2 + R.random()))
            y += 0.62 + R.gauss(0, 0.05)
    sun = lathe([(0.01, -0.01), (7.6, -0.01), (7.6, 0.01), (0.01, 0.01)], 128)
    o = add_obj('sun', sun, glow('sun', (1.0, 0.17, 0.028), (1.0, 0.17, 0.028), 1.7), (9, 210, 7.0)); o.rotation_euler = (math.radians(90), 0, 0)
    area((14, 120, 7), (0, 10, 0), 62000, (1.0, 0.15, 0.028), 16, 5, spread=60)
    area((-30, 30, 4), (0, 8, 0), 900, DEEP, 20, 2, spread=80)
    camera((3.2, 40, 1.9), -3, 2.6, 44, lens=52, fstop=1.0, focus=(1.5, 6, 0.6))


# ------------------------------------------------------------------ tools ----

def poppy():
    """Native Plant Finder: a California poppy, lit from behind."""
    pet, nt, b = material('petal')
    setv(b, Base_Color=(1.0, 0.25, 0.03, 1), Roughness=0.5)
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value = (1.0, 0.27, 0.03, 1)
    mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = 0.62
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3; nz.inputs['Detail'].default_value = 5
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.2, 0.05
    nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
    top = 2.0
    R = random.Random(6)
    for k in range(4):
        a0 = k * math.pi / 2 + (0.18 if k % 2 else 0)
        lift = 0.0 if k % 2 else 0.05
        s1, s2 = R.uniform(0, 6), R.uniform(0, 6)
        def fn(u, v, a0=a0, lift=lift, s1=s1, s2=s2):
            p = 2 * u - 1
            half = 0.98 * (0.10 + 0.90 * math.sin(min(1, v * 1.02) * math.pi / 2) ** 0.8)      # a fan
            ang = a0 + p * half
            L = 1.75 * (v ** 0.95) * (1 - 0.10 * p * p) + 0.035 * v ** 6 * math.sin(9 * p + s1)
            rad = 0.10 + L * 0.93
            z = top + lift + 1.18 * v ** 1.5 * (1 - 0.18 * p * p) - 0.18 * v ** 5 + 0.045 * v ** 3 * math.sin(16 * p + s2)
            return (rad * math.cos(ang), rad * math.sin(ang), z)
        sheet(fn, 60, 60, pet, name='petal')
    hot = glow('st', (1.0, 0.50, 0.14), (1.0, 0.24, 0.04), 2.2)
    for k in range(46):
        a, sp, h = R.uniform(0, 6.28), R.uniform(0.04, 0.34), R.uniform(0.45, 0.85)
        p0 = Vector((0.06 * math.cos(a), 0.06 * math.sin(a), top + 0.02))
        p1 = p0 + Vector((sp * math.cos(a), sp * math.sin(a), h))
        tube([p0, p0.lerp(p1, .4) + Vector((0, 0, .05)), p0.lerp(p1, .8), p1], [0.012, 0.012, 0.026, 0.02], hot, res=3)
    stem = plain('stem', (0.12, 0.035, 0.02), 0.4)
    tube([(0, 0, top), (0.02, 0.02, top - 0.5), (0.25, 0.1, top - 1.6), (0.1, 0.2, -1.8)], [0.10, 0.055, 0.05, 0.05], stem)
    area((2.2, 6.5, 5.0), (0, 0, top + 0.6), 900, (1.0, 0.36, 0.09), 2.6, 2.6, spread=100)
    area((-7, 2, 3.2), (0, 0, top + 0.5), 260, EMBER, 4, 0.8)
    area((3, -8, 7), (0, 0, top + 0.6), 60, WARM, 2, 2)
    camera((0.05, 0, top + 0.42), 14, 27, 20, lens=120, fstop=1.1, focus=(0, -0.7, top + 0.8))


def matrix():
    """Life Strategy Matrix: the page's own example result, eight areas on the grid, the one to invest in lit."""
    ex = [('health', 6, 2), ('work', 5, 5), ('family', 6, 5), ('spirituality', 3, 3), ('creativity', 2, 5), ('relationships', 4, 4), ('financial', 5, 2), ('rest', 3, 2)]
    plate = plain('plate', (0.30, 0.050, 0.020), 0.32, 1.0, Anisotropic=0.4)
    G, S = 0.045, 3.0
    for i in (0, 1):
        for j in (0, 1):
            x0, y0 = -S + i * S + (G if i else 0), -S + j * S + (G if j else 0)
            bevel(add_obj('q', box(x0, x0 + S - G, y0, y0 + S - G, 0, 0.22), plate), 0.05, 3)
    line = glow('ln', (1.0, 0.13, 0.02), (1.0, 0.10, 0.02), 1.3)
    add_obj('gx', box(-S, S, -G * 0.3, G * 1.0, 0, 0.10), line); add_obj('gy', box(-G * 0.3, G * 1.0, -S, S, 0, 0.10), line)
    gl, hot = clear(), HOT(4.2)
    for name, imp, sat in ex:
        x, y = (imp - 3.5) / 2.5 * 2.35, (sat - 3.5) / 2.5 * 2.35
        first = name == 'health'
        add_obj(name, sphere_mesh(0.36, 64, 32), hot if first else gl, (x, y, 0.58))
        if first: point((x, y, 1.05), 70, (1.0, 0.32, 0.08), 0.3)
    floor(0.2, z=-0.02)
    area((-9, 6, 4.0), (0, 0, 0), 900, EMBER, 6, 0.7, spread=80)
    area((8, 9, 4), (0, 0, 0), 700, DEEP, 8, 1.0, spread=80)
    area((1, -8, 9), (0, 0, 0), 60, WARM, 2, 2)
    camera((0, 0.1, 0.1), 32, 38, 30, lens=106, fstop=1.4, focus=(0.6, -1.2, 0.5))


def balance():
    """Decision Assist: two choices on a beam, and the beam has an opinion."""
    lights(key=1.5, rim=1.5, fill=1.6, s=1.1, c=(0, 0, 1.2))
    floor(0.16)
    cop = plain('cop', (0.62, 0.16, 0.06), 0.34, 1.0)
    bevel(add_obj('f', gable(-0.55, 0.55, -0.55, 0.55, 0, 0.35, 0.95, 'y'), cop), 0.03, 3)
    from mathutils import Matrix
    tilt = math.radians(-9)
    M = Matrix.Translation((0, 0, 1.33)) @ Matrix.Rotation(-tilt, 4, 'Y')
    def on(o): o.matrix_world = M @ Matrix.Translation(o.location)
    b = bevel(add_obj('beam', box(-2.7, 2.7, -0.34, 0.34, 0, 0.11), cop), 0.025, 3); on(b)
    for k, x in enumerate((-2.05, )):
        o = add_obj('ball', sphere_mesh(0.52, 80, 40), plain('stone', (0.62, 0.50, 0.42), 0.55), (x, 0, 0.11 + 0.52)); on(o)
    hot = HOT(1.7)
    for k in range(3):
        o = bevel(add_obj('disc', lathe([(0.55, 0), (0.55, 0.25)], 96), hot, (2.0, 0, 0.12 + k * 0.29)), 0.03, 3); on(o)
    p = M @ Vector((2.0, 0, 1.4)); point(tuple(p), 60, (1.0, 0.3, 0.08), 0.3)
    camera((0, 0, 1.25), 16, 9, 26, lens=112, fstop=1.3, focus=(0.8, -0.5, 1.2))


def leaflet():
    """Memorial Pamphlet Creator: one folded sheet, standing."""
    floor(0.15)
    lights(key=0.8, rim=1.5, fill=0.9, s=1.2, c=(0, 0, 1.5))
    pp = paper('pp', (0.80, 0.70, 0.60), 0.42)
    H, W = 3.1, 2.2
    def leaf(sgn):
        def fn(u, v):
            curl = 0.10 * math.sin(math.pi * u) * sgn
            a = math.radians(90 + sgn * 63)
            r = u * W
            x, y = -math.cos(a) * r, -math.sin(a) * r
            nx, ny = math.sin(a), -math.cos(a)
            return (x + nx * curl, y + ny * curl, v * H)
        return fn
    for sgn in (-1, 1): sheet(leaf(sgn), 40, 40, pp, thick=0.012, name='leaf')
    ink = plain('ink', (0.10, 0.02, 0.012), 0.7)
    # set lines on the right leaf: a name, a rule, a few lines
    a = math.radians(90 + 63)
    def bar(u0, u1, v, t):
        def fn(u, w):
            r = (u0 + (u1 - u0) * u) * W
            curl = 0.10 * math.sin(math.pi * r / W) + 0.012
            x, y = -math.cos(a) * r, -math.sin(a) * r
            return (x + math.sin(a) * curl, y - math.cos(a) * curl, (v + t * (w - .5)) * H)
        sheet(fn, 20, 2, ink)
    bar(0.22, 0.80, 0.74, 0.030)
    bar(0.36, 0.66, 0.665, 0.012)
    for k, w in enumerate((0.72, 0.78, 0.70, 0.76, 0.58)): bar(0.22, w + 0.04, 0.55 - k * 0.062, 0.010)
    point((-1.1, -2.2, 0.5), 46, (1.0, 0.33, 0.09), 0.3)
    area((-1.5, 6, 3.2), (0, 0, 1.6), 420, (1.0, 0.13, 0.025), 5, 2)
    camera((0, -0.5, 1.50), 9, 10, 26, lens=112, fstop=1.4, focus=(0, -0.6, 1.6))


def candle():
    """Service of Life Builder: a candle."""
    floor(0.15)
    wax, nt, b = material('wax')
    setv(b, Base_Color=(0.88, 0.50, 0.34, 1), Roughness=0.38, Subsurface_Weight=1.0, Subsurface_Scale=0.9, Coat_Weight=0.2)
    for i in b.inputs:
        if i.name == 'Subsurface Radius': i.default_value = (1.0, 0.16, 0.03)
    R = 0.92; H = 2.05
    prof = [(0.02, 0), (R * 0.98, 0), (R, 0.04), (R, H - 0.10), (R * 0.985, H - 0.02), (R * 0.93, H), (R * 0.84, H - 0.05), (R * 0.62, H - 0.20), (R * 0.30, H - 0.26), (0.02, H - 0.27)]
    add_obj('wax', lathe(prof, 128), wax)
    tube([(0, 0, H - 0.35), (0.01, 0, H - 0.05), (0.03, 0, H + 0.12), (0.05, 0, H + 0.22)], [0.030, 0.028, 0.024, 0.014], plain('wick', (0.02, 0.01, 0.01), 0.9))
    fl = lathe([(0.012 + 0.165 * math.sin(math.pi * t ** 0.62) ** 1.05 * (1 - 0.35 * t), t * 0.92) for t in [i / 40 for i in range(41)]], 64)
    add_obj('flame', fl, glow('flame', (1.0, 0.56, 0.18), (1.0, 0.26, 0.05), 9.0, 0.55), (0.045, 0, H + 0.10))
    point((0.04, 0, H + 0.45), 170, (1.0, 0.40, 0.12), 0.16)
    area((-8, 6, 3), (0, 0, 1), 260, DEEP, 5, 0.8)
    area((7, 7, 3), (0, 0, 1), 220, DEEP, 5, 0.8)
    camera((0, 0, 1.55), 0, 13, 22, lens=112, fstop=1.2, focus=(0, -0.8, 1.9))


def pencil():
    """Memorial Preferences Worksheet: ruled lines and a pencil."""
    pg = plain('pg', (0.62, 0.52, 0.44), 0.85)
    add_obj('page', box(-9, 9, -7, 12, -0.05, 0), pg)
    ln = plain('rl', (0.30, 0.03, 0.012), 0.8)
    for k in range(16): add_obj('l', box(-9, 9, -5 + k * 1.0, -4.965 + k * 1.0, 0, 0.004), ln)
    ax = Vector((0.80, 0.56, 0.215)).normalized()
    tip = Vector((-1.15, -0.98, 0.02))
    q = ax.to_track_quat('Z', 'Y')
    def seg_mesh(prof, n, tw=0):
        v, f = [], []
        for r, z in prof:
            for k in range(n):
                a = 2 * math.pi * k / n + tw
                v.append((r * math.cos(a), r * math.sin(a), z))
        for i in range(len(prof) - 1):
            for k in range(n): f.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
        return mesh_from(v, f, 'p')
    def put(me, m, sm=False):
        o = add_obj('p', me, m); o.location = tip; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q
        if sm:
            for p in me.polygons: p.use_smooth = True
        return o
    put(seg_mesh([(0.012, 0), (0.085, 0.42)], 48), plain('lead', (0.02, 0.018, 0.018), 0.3, 0.6), True)
    put(seg_mesh([(0.085, 0.42), (0.40, 1.95)], 48), plain('wood', (0.72, 0.42, 0.22), 0.6), True)
    bevel(put(seg_mesh([(0.42, 1.86), (0.44, 2.0), (0.44, 14)], 6), plain('lac', (0.72, 0.045, 0.014), 0.16, Coat_Weight=1.0)), 0.03, 3)
    hot = glow('wr', (1.0, 0.20, 0.03), (1.0, 0.16, 0.03), 2.4)
    pts = [(-4.6 + 0.115 * k, -0.965 + 0.20 * math.sin(k * 1.15) * (1 if k % 7 else 0.2) + 0.05 * math.sin(k * .37), 0.012) for k in range(31)]
    tube(pts, [0.026] * len(pts), hot, res=3)
    area((-9, 5, 2.4), (-1, 0, 0), 250, EMBER, 5, 0.5, spread=60)
    area((8, 9, 3.4), (0, 0, 0), 300, DEEP, 8, 0.8, spread=80)
    camera((-0.7, -0.3, 0.35), -14, 27, 20, lens=112, fstop=0.9, focus=(-1.1, -1.0, 0.1))


def claw():
    """AbiertoClaw: an open claw closing on the day's best free model."""
    floor(0.16)
    lights(key=1.2, rim=1.3, fill=0.7, s=1.1, c=(0, 0, 1.6))
    steel = plain('steel', (0.55, 0.12, 0.05), 0.40, 1.0)
    for k in range(3):
        a = k * 2 * math.pi / 3 + math.radians(62)
        c, s_ = math.cos(a), math.sin(a)
        pts = [(0.10, 3.85), (1.00, 3.86), (1.86, 3.20), (2.02, 2.15), (1.78, 1.20), (1.12, 0.50)]
        tube([(r * c, r * s_, z) for r, z in pts], [0.26, 0.34, 0.34, 0.29, 0.18, 0.012], steel, res=12)
        add_obj('joint', sphere_mesh(0.36, 48, 24), steel, (1.60 * c, 1.60 * s_, 3.24))
    add_obj('hub', lathe([(0.40, 3.50), (0.52, 3.58), (0.52, 4.0), (0.36, 4.1), (0.20, 4.1), (0.20, 6.5)], 64), steel)
    add_obj('m', sphere_mesh(0.62, 80, 40), clear('cl', (1.0, 0.7, 0.5)), (0, 0, 1.72))
    add_obj('mc', sphere_mesh(0.30, 48, 24), glow('mc', (1.0, 0.46, 0.13), (1.0, 0.16, 0.03), 7.0), (0, 0, 1.72))
    point((0, 0, 1.72), 70, (1.0, 0.3, 0.07), 0.3)
    camera((0, 0, 2.25), 6, 7, 27, lens=116, fstop=1.3, focus=(0, -0.9, 1.8))


ALL = [cone, two, cards, drop, straw, room, stairs, rows, poppy, matrix, balance, leaflet, candle, pencil, claw]
names = [f.__name__ for f in ALL] if A['only'] == 'all' else A['only'].split(',')
for f in ALL:
    if f.__name__ in names:
        reset(A['w'], A['h'], A['spp'], exr=True, noise=A['noise'])
        f()
        fl = bpy.data.objects.get('floor')
        if fl: spare(fl)
        render(f"{OUT}/s-{f.__name__}{A['tag']}.exr")
