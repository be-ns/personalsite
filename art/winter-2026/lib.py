# Shared pieces for the winter plates: scene setup, materials, gabled houses, a macro camera.
# Blender (bpy) with Cycles on the CPU. Units: 1 = 10 feet unless a scene says otherwise.
import bpy, bmesh, math, os, random, sys, time
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')               # linear EXR renders; not in git
os.makedirs(OUT, exist_ok=True)


def reset(w, h, samples=64, seed=2, exr=False, noise=0.02):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device, c.samples, c.seed = 'CPU', samples, seed
    c.use_adaptive_sampling, c.adaptive_threshold = True, noise
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.glossy_bounces, c.transmission_bounces, c.diffuse_bounces = 10, 5, 10, 3
    c.caustics_reflective = c.caustics_refractive = True
    c.blur_glossy = 0.6
    c.sample_clamp_indirect = 8
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.view_settings.view_transform = 'Raw' if exr else 'AgX'
    s.render.image_settings.file_format = 'OPEN_EXR' if exr else 'PNG'
    if exr:
        s.render.image_settings.color_depth = '16'
    world = bpy.data.worlds.new('w')
    s.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    return s


def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']


def setv(bsdf, **kw):
    for k, v in kw.items():
        key = k.replace('_', ' ')
        for i in bsdf.inputs:
            if i.name.lower() == key.lower():
                i.default_value = v
                break
        else:
            raise KeyError(k)


def add_obj(name, mesh, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o = bpy.data.objects.new(name, mesh)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    bpy.context.scene.collection.objects.link(o)
    if mat is not None:
        if len(o.data.materials):
            o.data.materials[0] = mat
        else:
            o.data.materials.append(mat)
    return o


def mesh_from(verts, faces, name='m', smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return me


def box(x0, x1, y0, y1, z0, z1, name='box'):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh_from(v, f, name)


# A house: walls h high, a gable rh above them, the ridge along y or x.
def gable(x0, x1, y0, y1, z0, h, rh, ridge='y', name='house'):
    z1, z2 = z0 + h, z0 + h + rh
    if ridge == 'y':
        xm = (x0 + x1) / 2
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (xm, y0, z2), (x0, y0, z1),
             (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (xm, y1, z2), (x0, y1, z1)]
    else:
        ym = (y0 + y1) / 2
        v = [(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, ym, z2), (x0, y1, z1),
             (x1, y1, z0), (x1, y0, z0), (x1, y0, z1), (x1, ym, z2), (x1, y1, z1)]
    f = [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (1, 0, 5, 6), (2, 1, 6, 7), (3, 2, 7, 8), (4, 3, 8, 9), (0, 4, 9, 5)]
    return mesh_from(v, f, name)


def bevel(o, width=0.05, segments=2):
    m = o.modifiers.new('b', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = width, segments, 'ANGLE', math.radians(30)
    for p in o.data.polygons:
        p.use_smooth = False
    return o


def sphere_mesh(r=1.0, seg=32, rings=16, name='bead'):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def area(loc, target, power, color, sx, sy=None, spread=180):
    d = bpy.data.lights.new('a', 'AREA')
    d.energy, d.color = power, color
    d.shape, d.size, d.size_y = 'RECTANGLE', sx, sy or sx
    d.spread = math.radians(spread)
    o = bpy.data.objects.new('a', d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False                 # a lamp lights the set; it is never in the shot
    bpy.context.scene.collection.objects.link(o)
    return o


def spare(*objs):
    """Keep the panels off these objects (the floor): it stays black and mirrors only what stands on it."""
    c = bpy.data.collections.new('spared')
    for o in objs:
        c.objects.link(o)
    for x in c.collection_objects:
        x.light_linking.link_state = 'EXCLUDE'
    for o in bpy.context.scene.objects:
        if o.type == 'LIGHT' and o.data.type == 'AREA':
            o.light_linking.receiver_collection = c


def point(loc, power, color, r=0.2):
    d = bpy.data.lights.new('p', 'POINT')
    d.energy, d.color, d.shadow_soft_size = power, color, r
    o = bpy.data.objects.new('p', d)
    o.location = loc
    o.visible_camera = o.visible_glossy = False
    bpy.context.scene.collection.objects.link(o)
    return o


# A long-lens camera aimed at target from azimuth/elevation (degrees) and distance, focused on focus.
def camera(target, az, el, dist, lens=85, fstop=2.0, focus=None, roll=0, shift=(0, 0)):
    a, e = math.radians(az), math.radians(el)
    t = Vector(target)
    loc = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    d = bpy.data.cameras.new('c')
    d.lens, d.shift_x, d.shift_y = lens, shift[0], shift[1]
    d.clip_end = 5000
    o = bpy.data.objects.new('c', d)
    o.location = loc
    q = (t - loc).to_track_quat('-Z', 'Y')
    o.rotation_euler = q.to_euler()
    o.rotation_euler.rotate_axis('Z', math.radians(roll))
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    f = Vector(focus or target)
    fwd = q @ Vector((0, 0, -1))
    d.dof.use_dof = True
    d.dof.focus_distance = (f - loc).dot(fwd)
    d.dof.aperture_fstop = fstop
    d.dof.aperture_blades = 0
    return o


def render(path):
    s = bpy.context.scene
    s.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path, round(time.time() - t, 1), 's', flush=True)


def args(defaults):
    out = dict(defaults)
    for a in sys.argv[1:]:
        k, _, v = a.partition('=')
        if k in out:
            t = type(out[k])
            out[k] = (v in ('1', 'true')) if t is bool else t(v)
        else:
            raise SystemExit(f'unknown argument {k}')
    return out
