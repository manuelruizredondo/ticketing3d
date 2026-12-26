"""Ilumina el estadio de noche con Cycles y hornea la luz en los vértices.
   blender -b --factory-startup --python-exit-code 1 -P 4_noche.py -- <trabajo> foto|entorno|hornea [k/n]"""
import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector
OUT, MODE = sys.argv[sys.argv.index('--')+1:][:2]; K, T = map(int, (sys.argv[-1] if '/' in sys.argv[-1] else '0/1').split('/'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.use_auto_tile = False; sc.cycles.use_light_tree = True
sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 4; sc.cycles.sample_clamp_indirect = 6
sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.10, .20, .52, 1); bg.inputs[1].default_value = .09   # cielo del anochecer
raw = np.memmap(OUT+'/estadio.bin', 'u1', 'r'); parts = json.load(open(OUT+'/estadio.json'))
g = lambda t, o, n: np.frombuffer(raw[o:o+n*4], t)
GAIN = {'glow': 5.5, 'ring': 13., 'led': .5}
def material(kind):
    m = bpy.data.materials.new(kind or 'mate'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; o = nt.nodes.new('ShaderNodeOutputMaterial')
    if kind in GAIN:
        n = nt.nodes.new('ShaderNodeEmission'); n.inputs[1].default_value = GAIN[kind]
        if kind == 'ring': n.inputs[0].default_value = (1, .90, 1, 1)
        elif kind == 'led': n.inputs[0].default_value = (.12, .14, .75, 1)
        else: nt.links.new(a.outputs[0], n.inputs[0])
    else: n = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(a.outputs[0], n.inputs[0])
    nt.links.new(n.outputs[0], o.inputs[0]); return m
mats = {}; objs = []
def mesh(name, P, X, C, kind):
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel())
    me.loops.add(len(X)); me.loops.foreach_set('vertex_index', X.astype('i4')); me.polygons.add(len(X)//3); me.polygons.foreach_set('loop_start', np.arange(0, len(X), 3, dtype='i4')); me.update(calc_edges=True)
    c = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype('f4').ravel())
    me.uv_layers.new(name='uv')                                        # Blender lo exige para hornear, aunque no se use
    b = me.color_attributes.new('luz', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = b
    if kind not in mats: mats[kind] = material(kind)
    me.materials.append(mats[kind]); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
for i, q in enumerate(parts):
    P = g('f4', q['p'], q['n']*3).reshape(-1, 3); C = np.clip(g('f4', q['c'], q['n']*3).reshape(-1, 3), 0, None if q['kind'] in GAIN else .85); X = g('u4', q['i'], q['t'])
    P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); kind = q['kind'] if q['kind'] in GAIN else ''
    objs.append(mesh(f'{i}', P, X, C, kind))
    if q['root'] == 'sondas' and MODE != 'hornea': objs[-1].hide_render = True
# --- luces que no se ven: baño violeta, baño rosado y proyectores del césped ---
def ring(name, a, b, y, dy, n, color, power, aim):
    """Corona de luces de área en una elipse de semiejes a y b."""
    for i in range(n):
        t = 2*math.pi*(i+.5)/n; x, z = a*math.sin(t), -b*math.cos(t)
        l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = 2*math.pi*(a+b)/2/n*.9; l.size_y = dy; l.color = color; l.energy = power
        o = bpy.data.objects.new(name, l); loc = Vector((x, -z, y)); o.location = loc; k = aim(x, z)
        o.rotation_euler = (Vector((k[0], -k[2], k[1]))-loc).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
VIOLET, PINK, DAY = (.42, .10, 1), (1, .20, .42), (1, .95, .88)
ring('violeta', 80, 61, 11.2, .5, 48, VIOLET, 240, lambda x, z: (x*.90, 3, z*.90))
ring('violeta-alta', 109, 90, 34.6, .5, 48, VIOLET, 420, lambda x, z: (x*.86, 14, z*.86))
ring('rosa', 58, 51, 53.4, 1.2, 40, PINK, 1500, lambda x, z: (x*2.2, 22, z*2.2))
ring('rosa-baja', 58, 51, 53.4, 1.2, 40, PINK, 700, lambda x, z: (x*1.45, 4, z*1.45))
ring('campo', 56, 49, 54.0, 1.0, 32, DAY, 2300, lambda x, z: (-x*.35, 0, -z*.35))
def camera(loc, aim, lens):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); loc = Vector((loc[0], -loc[2], loc[1])); o.location = loc
    o.rotation_euler = (Vector((aim[0], -aim[2], aim[1]))-loc).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.clip_end = 2000; sc.camera = o; return c
if MODE == 'foto':
    sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1100, 680
    for name, loc, aim, lens in (('n1', (64, 9.2, 28), (-20, 9, -52), 19), ('n2', (0, 26, 85), (0, 6, -30), 20), ('n3', (40, 9.6, -54.2), (90, 11.4, -30), 17)):
        camera(loc, aim, lens); sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
elif MODE == 'entorno':
    # Lo que reflejan las butacas: una foto en todas direcciones desde la primera grada.
    c = camera((0, 9.0, 57), (0, 9.0, 0), 20); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'
    sc.cycles.samples = 256; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1024, 512
    sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.filepath = OUT+'/entorno.exr'; bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(OUT+'/entorno.exr'); i.colorspace_settings.name = 'Non-Color'; v = np.array(i.pixels[:]).reshape(-1, 4)
    v[:, :3] = np.sqrt(np.clip(v[:, :3]/6, 0, 1)); v[:, 3] = 1          # misma codificación que noche.webp
    j = bpy.data.images.new('e', 1024, 512); j.colorspace_settings.name = 'Non-Color'; j.pixels = v.ravel().tolist(); j.filepath_raw = OUT+'/entorno.png'; j.file_format = 'PNG'; j.save()
else:
    sc.cycles.samples = 160; sc.cycles.use_denoising = False; sc.render.bake.target = 'VERTEX_COLORS'
    out = [None]*len(objs)
    todo = [i for i in range(len(objs)) if parts[i]['kind'] not in GAIN and parts[i]['root'] != 'butacas']
    todo.sort(key=lambda i: -parts[i]['n'])
    for i in todo[K::T]:
        o = objs[i]; best = None
        for flip in ((False,) if parts[i]['root'] == 'sondas' else (False, True)):   # las chapas se ven por las dos caras: cuenta la más iluminada
            if flip: o.data.flip_normals()
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
            v = np.empty(len(o.data.vertices)*4, 'f4'); o.data.color_attributes['luz'].data.foreach_get('color', v); v = v.reshape(-1, 4)[:, :3].copy()
            best = v if best is None else np.where((v.sum(1) > best.sum(1))[:, None], v, best)
        np.save(f'{OUT}/luz{i}.npy', best); print('LUZ', i, len(best), best.mean(0).round(3), np.percentile(best, [5, 50, 95, 99]).round(3), flush=True)
