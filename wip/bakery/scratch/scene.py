"""One light for every picture of the page: a window high on the left, seen from straight above."""
import os, sys, time, math
import numpy as np
import bpy
from mathutils import Vector
from field import BU

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    return s

def grid_mesh(name, g, z, mask, attrs, mat, at=(0, 0), step=1, flip=False):
    """The part of a height field where mask is true, as a mesh with the given values on its points."""
    zz, mm = z[::step, ::step], mask[::step, ::step]
    x, y = g.x[::step, ::step], g.y[::step, ::step]
    ny, nx = zz.shape
    ids = -np.ones((ny, nx), np.int64)
    use = mm.copy()
    ids[use] = np.arange(use.sum())
    q = use[:-1, :-1] & use[1:, :-1] & use[1:, 1:] & use[:-1, 1:]
    a, b, c, d = ids[:-1, :-1][q], ids[1:, :-1][q], ids[1:, 1:][q], ids[:-1, 1:][q]
    faces = np.stack([a, b, c, d] if not flip else [d, c, b, a], 1).astype(np.int32)
    co = np.stack([(x[use] + at[0]) * BU, (y[use] + at[1]) * BU, zz[use] * BU], 1).astype(np.float32)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel())
    me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.ravel())
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, faces.size, 4, dtype=np.int32))
    for k, v in attrs.items():
        v = v[::step, ::step]
        if v.ndim == 3:
            at_ = me.attributes.new(k, 'FLOAT_COLOR', 'POINT')
            rgba = np.ones((len(co), 4), np.float32); rgba[:, :3] = v[use]
            at_.data.foreach_set('color', rgba.ravel())
        else:
            at_ = me.attributes.new(k, 'FLOAT', 'POINT')
            at_.data.foreach_set('value', v[use].astype(np.float32))
    me.update(calc_edges=True)
    me.shade_smooth()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o

def skin(name, sss=0.0, radius=(4, 2, 1), coat=0.0, coat_rough=.25, bump=None, spec=.4, sheen=0.0):
    """Reads the colour, roughness and shine that numpy has written on the points."""
    m = bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes = True
    t = m.node_tree
    p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    def attr(n, out):
        a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = n
        return a.outputs[out]
    t.links.new(attr('col', 'Color'), p.inputs['Base Color'])
    t.links.new(attr('rough', 'Fac'), p.inputs['Roughness'])
    t.links.new(attr('coat', 'Fac'), p.inputs['Coat Weight'])
    p.inputs['Coat Roughness'].default_value = coat_rough
    p.inputs['Specular IOR Level'].default_value = spec
    p.inputs['Sheen Weight'].default_value = sheen
    if sss:
        t.links.new(attr('sss', 'Fac'), p.inputs['Subsurface Weight'])
        p.inputs['Subsurface Radius'].default_value = [r * BU for r in radius]
        p.inputs['Subsurface Scale'].default_value = 1.0
    if bump:  # (wavelength mm, height mm)
        n = t.nodes.new('ShaderNodeTexNoise'); c = t.nodes.new('ShaderNodeTexCoord')
        n.inputs['Scale'].default_value = 1 / (bump[0] * BU); n.inputs['Detail'].default_value = 3
        t.links.new(c.outputs['Object'], n.inputs['Vector'])
        b = t.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value = bump[1] * BU
        t.links.new(n.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
    return m

def plain(name, col, rough=.5, metal=0.0, coat=0.0):
    from field import lin
    m = bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*lin(col), 1); p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    return m

def light(turn=135, rise=42, power=4.2, soft=16, fill=.42, warm=(1, .955, .89), cool=(.80, .90, 1.0)):
    """turn: where the light comes from, 0 is right, 90 is the top of the picture."""
    s = bpy.context.scene
    sun = bpy.data.lights.new('window', 'SUN'); sun.energy = power; sun.angle = math.radians(soft); sun.color = warm
    o = bpy.data.objects.new('window', sun); s.collection.objects.link(o)
    a, e = math.radians(turn), math.radians(rise)
    d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('room'); s.world = w
    if not w.node_tree: w.use_nodes = True
    t = w.node_tree
    bg = next(n for n in t.nodes if n.type == 'BACKGROUND')
    # a room that is brighter on the window side, so that shiny things have something to show
    co = t.nodes.new('ShaderNodeTexCoord'); vm = t.nodes.new('ShaderNodeVectorMath'); vm.operation = 'DOT_PRODUCT'
    vm.inputs[1].default_value = d
    t.links.new(co.outputs['Generated'], vm.inputs[0])
    r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = -.2; r.inputs['From Max'].default_value = 1
    r.inputs['To Min'].default_value = fill * .55; r.inputs['To Max'].default_value = fill * 1.9
    r.interpolation_type = 'SMOOTHSTEP'
    t.links.new(vm.outputs['Value'], r.inputs['Value']); t.links.new(r.outputs[0], bg.inputs['Strength'])
    bg.inputs['Color'].default_value = (*cool, 1)
    return o

def camera(w, h, at=(0, 0)):
    """Straight down, without perspective, w x h millimetres."""
    s = bpy.context.scene
    c = bpy.data.cameras.new('above'); c.type = 'ORTHO'; c.ortho_scale = max(w, h) * BU
    c.clip_end = 100
    o = bpy.data.objects.new('above', c); s.collection.objects.link(o)
    o.location = (at[0] * BU, at[1] * BU, 30)
    s.camera = o
    s['mm'] = (w, h)
    return o

def floor(catcher=True, mat=None):
    me = bpy.data.meshes.new('floor'); k = 40
    me.from_pydata([(-k, -k, 0), (k, -k, 0), (k, k, 0), (-k, k, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('floor', me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    o.is_shadow_catcher = catcher
    return o

def shoot(path, px, samples=48, transparent=True, look='AgX - Medium High Contrast', exposure=0.0, view='AgX'):
    """px: pixels along the longer side. Saves a 16 bit PNG."""
    s = bpy.context.scene
    w, h = s['mm']
    k = px / max(w, h)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = round(w * k), round(h * k), 100
    c = s.cycles
    c.samples, c.use_denoising, c.use_adaptive_sampling, c.adaptive_threshold = samples, True, True, .015
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 6, 3, 3, 4
    c.caustics_reflective = c.caustics_refractive = False
    s.view_settings.view_transform = view
    try: s.view_settings.look = look
    except Exception as e: print('look', e)
    s.view_settings.exposure = exposure
    s.render.film_transparent = transparent
    f = s.render.image_settings
    f.file_format, f.color_mode, f.color_depth = 'PNG', 'RGBA' if transparent else 'RGB', '16'
    s.render.filepath = os.path.abspath(path)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    if os.environ.get('BOTH'):
        s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'
        bpy.data.images['Render Result'].save_render(os.path.abspath(path).replace('.png', '-n.png'), scene=s)
    print(f'{path} {s.render.resolution_x}x{s.render.resolution_y} {time.time() - t:.0f} s', flush=True)
