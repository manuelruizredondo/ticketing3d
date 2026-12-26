"""Ilumina el Palau con Cycles y hornea la luz: por vértice en la estructura y las butacas, y en una imagen en el suelo.
   blender -b --factory-startup --python-exit-code 1 -P 3_luz.py -- <trabajo> foto [nombre]|entorno|suelo|suelo-libre|suelo-hielo|hornea [k/n]"""
import bpy, sys, json, math
import numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--')+1:]; OUT, MODE = A[:2]; K, T = map(int, (A[-1] if '/' in A[-1] and len(A) > 2 else '0/1').split('/'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.use_auto_tile = False; sc.cycles.use_light_tree = True
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 5; sc.cycles.sample_clamp_indirect = 5
sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.6, .7, 1, 1); bg.inputs[1].default_value = .012
raw = np.memmap(OUT+'/palau.bin', 'u1', 'r'); parts = json.load(open(OUT+'/palau.json'))
g = lambda t, o, n: np.frombuffer(raw[o:o+n*4], t)
GAIN = {'glow': 4., 'led': .9, 'cartel': .5, 'pantalla': 1.1}; TINT = {'led': (.16, .11, .52, 1), 'cartel': (.1, .12, .3, 1), 'pantalla': (.35, .2, .6, 1)}
def material(kind):
    m = bpy.data.materials.new(kind or 'mate'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; o = nt.nodes.new('ShaderNodeOutputMaterial')
    if kind in GAIN:
        n = nt.nodes.new('ShaderNodeEmission'); n.inputs[1].default_value = GAIN[kind]
        if kind in TINT: n.inputs[0].default_value = TINT[kind]
        else: nt.links.new(a.outputs[0], n.inputs[0])
    elif kind == 'parquet' and MODE in ('foto', 'entorno'):
        n = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(a.outputs[0], n.inputs[0]); n.inputs['Roughness'].default_value = .16
    else: n = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(a.outputs[0], n.inputs[0])
    nt.links.new(n.outputs[0], o.inputs[0]); return m
mats = {}; objs = []
def mesh(name, P, X, C, kind):
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel())
    me.loops.add(len(X)); me.loops.foreach_set('vertex_index', X.astype('i4')); me.polygons.add(len(X)//3); me.polygons.foreach_set('loop_start', np.arange(0, len(X), 3, dtype='i4')); me.update(calc_edges=True)
    c = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype('f4').ravel())
    me.uv_layers.new(name='uv')
    b = me.color_attributes.new('luz', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = b
    if kind not in mats: mats[kind] = material(kind)
    me.materials.append(mats[kind]); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
for i, q in enumerate(parts):
    P = g('f4', q['p'], q['n']*3).reshape(-1, 3); C = np.clip(g('f4', q['c'], q['n']*3).reshape(-1, 3), 0, None if q['kind'] in GAIN else .85); X = g('u4', q['i'], q['t'])
    P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
    objs.append(mesh(f'{i}', P, X, C, q['kind']))
    if q['root'] == 'sondas' and MODE != 'hornea' or q['opacity'] < .5 or 'en' in q and (MODE if MODE.startswith('suelo') else 'suelo') not in q['en']: objs[-1].hide_render = True
def lamp(loc, aim, size, sy, power, color, spread=math.pi):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy; l.energy = power; l.color = color; l.spread = spread
    o = bpy.data.objects.new('l', l); p = Vector((loc[0], -loc[2], loc[1])); o.location = p
    o.rotation_euler = (Vector((aim[0], -aim[2], aim[1]))-p).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
COLD, SOFT = (1, .97, .92), (1, .95, .90)
# Proyectores de la pista desde las pasarelas, cruzados para que nadie juegue a contraluz.
for s in (-1, 1):
    for x in np.linspace(-20, 20, 11):
        lamp((x, 25.7, s*9.4), (x*.62, 0, -s*2.2), 1.1, .6, 54, COLD, 1.1)
        lamp((x*1.5, 25.7, s*20.8), (x*.55, 0, s*1.0), 1.1, .6, 40, COLD, .9)
    # Luz de sala, más floja, sobre las gradas.
    for x in np.linspace(-34, 34, 9): lamp((x, 26.4, s*14), (x*1.12, 4, s*30), 1.4, .6, 900, SOFT, 2.2)
    # Bañadores de las lonas.
    for x in np.linspace(-20, 22, 6): lamp((x, 26.4, s*37), (x, 23.6, s*44), 3, .3, 110, SOFT, 1.9)
for z in np.linspace(-14, 14, 5):
    lamp((-24, 26.4, z), (-42, 6, z*1.5), 1.4, .6, 1050, SOFT, 2.2)
    lamp((24, 26.4, z), (42, 6, z*1.6), 1.4, .6, 1050, SOFT, 2.2); lamp((46, 26.4, z*1.6), (61, 15, z*2.1), 1.4, .6, 900, SOFT, 2.3)
def camera(loc, aim, lens):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); loc = Vector((loc[0], -loc[2], loc[1])); o.location = loc
    o.rotation_euler = (Vector((aim[0], -aim[2], aim[1]))-loc).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.clip_end = 2000; sc.camera = o; return c
def exr(path, w, h):
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.filepath = path
# Las dos aéreas usan la cámara calibrada de las imágenes del proyecto.
VISTAS = (('p1', (57, 18.2, 19), (-8, 1.5, -7), 21), ('p2', (-46, 18, -24), (10, 3, 8), 20), ('p3', (20, 4.2, -14.5), (44, 9, 12), 20), ('p4', (-34, 13.5, 0), (-54, 15, 14), 20), ('p5', (10, 13, 6), (24, 11, 40), 22), ('p6', (0, 9, 24), (2, 1, 0), 18),
    ('aerea', (-102.25, 213.38, -103.1), (-61.73, 132.13, -61.18), 47.58), ('opuesta', (107.91, 198.99, 100.19), (67.01, 118.2, 57.77), 47.91))
if MODE == 'foto':
    sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1000, 625
    for name, loc, aim, lens in VISTAS:
        if len(A) > 2 and A[2] != name: continue
        for o, q in zip(objs, parts):
            if q['root'] == 'cubierta': o.hide_render = name in ('aerea', 'opuesta')
        sc.cycles.samples = 48; sc.render.resolution_percentage = int(A[3]) if len(A) > 3 else 100; camera(loc, aim, lens); sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
elif MODE == 'entorno':
    # Lo que reflejan el parqué y las butacas: una foto en todas direcciones desde el centro.
    c = camera((0, 5, 0), (0, 5, -10), 20); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'
    for o, q in zip(objs, parts):
        if q['root'] == 'cubierta' and q['kind'] in ('pantalla', 'cartel', 'led'): o.hide_render = True   # el marcador se refleja aparte
    sc.cycles.samples = 256; sc.cycles.use_denoising = True; exr(OUT+'/entorno.exr', 1024, 512); bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(OUT+'/entorno.exr'); i.colorspace_settings.name = 'Non-Color'; v = np.array(i.pixels[:]).reshape(-1, 4)
    v[:, :3] = np.sqrt(np.clip(v[:, :3]/6, 0, 1)); v[:, 3] = 1
    j = bpy.data.images.new('e', 1024, 512); j.colorspace_settings.name = 'Non-Color'; j.pixels = v.ravel().tolist(); j.filepath_raw = OUT+'/entorno.png'; j.file_format = 'PNG'; j.save()
elif MODE.startswith('suelo'):
    W, H, LX, LZ = 1792, 960, 84, 45
    me = bpy.data.meshes.new('s'); y = .02
    me.from_pydata([(-LX/2, -LZ/2, y), (LX/2, -LZ/2, y), (LX/2, LZ/2, y), (-LX/2, LZ/2, y)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='uv')
    for l, uv in zip(me.uv_layers[0].data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = uv
    img = bpy.data.images.new('s', W, H, float_buffer=True); m = bpy.data.materials.new('s'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    b = nt.nodes.new('ShaderNodeBsdfDiffuse'); b.inputs[0].default_value = (.56, .5, .42, 1); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0], o.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; me.materials.append(m); s = bpy.data.objects.new('s', me); sc.collection.objects.link(s)
    bpy.ops.object.select_all(action='DESELECT'); s.select_set(True); bpy.context.view_layer.objects.active = s
    sc.cycles.samples = 400; sc.render.bake.target = 'IMAGE_TEXTURES'; sc.render.bake.margin = 0; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    v = np.array(img.pixels[:], 'f4').reshape(H, W, 4)[..., :3]; np.save(f'{OUT}/{MODE}.npy', v); print('SUELO', v.mean((0, 1)).round(3), v[H//2-100:H//2+100, W//2-100:W//2+100].mean((0, 1)).round(3), flush=True)
else:
    sc.cycles.samples = 192; sc.cycles.use_denoising = False; sc.render.bake.target = 'VERTEX_COLORS'
    todo = [i for i in range(len(objs)) if parts[i]['kind'] not in GAIN and parts[i]['kind'] not in ('suelo', 'parquet') and parts[i]['root'] != 'butacas' and parts[i]['opacity'] > .5]
    todo.sort(key=lambda i: -parts[i]['n'])
    for i in todo[K::T]:
        o = objs[i]; best = None
        for flip in ((False,) if parts[i]['root'] == 'sondas' else (False, True)):
            if flip: o.data.flip_normals()
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
            v = np.empty(len(o.data.vertices)*4, 'f4'); o.data.color_attributes['luz'].data.foreach_get('color', v); v = v.reshape(-1, 4)[:, :3].copy()
            best = v if best is None else np.where((v.sum(1) > best.sum(1))[:, None], v, best)
        np.save(f'{OUT}/luz{i}.npy', best); print('LUZ', i, len(best), best.mean(0).round(3), np.percentile(best, [5, 50, 95, 99]).round(3), flush=True)
