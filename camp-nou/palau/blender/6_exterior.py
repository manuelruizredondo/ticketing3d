"""Ilumina el exterior del Palau con Cycles y hornea la luz: por vértice en los edificios y en dos imágenes en el suelo.
   blender -b --factory-startup --python-exit-code 1 -P 6_exterior.py -- <trabajo> foto|hornea dia|noche"""
import bpy, sys, json, math
import numpy as np
from mathutils import Vector
OUT, MODE, HOUR = sys.argv[sys.argv.index('--')+1:][:3]; DAY = HOUR == 'dia'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.use_auto_tile = False; sc.cycles.use_light_tree = True
sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 3; sc.cycles.sample_clamp_indirect = 5
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.50, .68, 1, 1) if DAY else (.12, .17, .42, 1); bg.inputs[1].default_value = .62 if DAY else .30
J = json.load(open(OUT+'/exterior.json')); parts = J['parts']; raw = np.memmap(OUT+'/exterior.bin', 'u1', 'r')
g = lambda t, o, n: np.frombuffer(raw[o:o+n*4], t)
up = lambda x, y, z: Vector((x, -z, y))
EMIT = {'led': ((1, .93, .97), 9), 'linea': ((1, .85, 1), 2.5), 'vidrio': ((1, .72, .42), .55), 'panel': ((.45, .62, 1), .16)} if not DAY else {}
def material(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial')
    if kind in EMIT: n = nt.nodes.new('ShaderNodeEmission'); c, k = EMIT[kind]; n.inputs[0].default_value = (*c, 1); n.inputs[1].default_value = k
    else: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; n = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(a.outputs[0], n.inputs[0])
    nt.links.new(n.outputs[0], o.inputs[0]); return m
mats = {}
def mesh(name, P, X, C, kind):
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel())
    me.loops.add(len(X)); me.loops.foreach_set('vertex_index', X.astype('i4')); me.polygons.add(len(X)//3); me.polygons.foreach_set('loop_start', np.arange(0, len(X), 3, dtype='i4')); me.update(calc_edges=True)
    c = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype('f4').ravel())
    me.uv_layers.new(name='uv')
    me.color_attributes.active_color = me.color_attributes.new('luz', 'FLOAT_COLOR', 'POINT')
    if kind not in mats: mats[kind] = material(kind)
    me.materials.append(mats[kind]); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
objs = []
for i, q in enumerate(parts):
    P = g('f4', q['p'], q['n']*3).reshape(-1, 3); C = np.clip(g('f4', q['c'], q['n']*3).reshape(-1, 3), 0, .85)
    objs.append(mesh(str(i), np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1), g('u4', q['i'], q['t']), C, q['kind']))
def light(kind, loc, aim, power, color, **k):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = color
    for a, b in k.items(): setattr(l, a, b)
    o = bpy.data.objects.new('l', l); o.location = up(*loc); o.rotation_euler = (up(*aim)-up(*loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
if DAY: light('SUN', (75, 62, -34), (0, 0, 0), 3.4, (1, .90, .76), angle=.012)
else:
    D = J['deck']
    # Bañadores al pie del anillo inferior y proyectores hacia la piel.
    for x, z, a, b in J['wall']: light('AREA', (x, D+.15, z), (x-a*1.5, D+9, z-b*1.5), 900, (1, .88, .78), size=2.6, spread=1.9)
    for i, (x, z, a, b) in enumerate(J['skin']): light('SPOT', (x, D+.4, z), (x-a*11, D+17, z-b*11), 9000, (1, .78, .86) if x > -5 else (.72, .74, 1), spot_size=1.5, spot_blend=1, shadow_soft_size=.5)
    for x, y, z, h in J['lamps']: light('SPOT', (x, y+h, z), (x, 0, z), 2300 if h > 7 else 700, (1, .74, .46), spot_size=2.6, spot_blend=.6, shadow_soft_size=.3)
    A = J['annex']
    for x in np.linspace(A['x0']+8, A['x1']-8, 7):
        for z, s in ((A['z0']-7, 1), (A['z1']+7, -1)): light('SPOT', (x, D+.3, z), (x, D+13, z+s*7), 2600, (.5, .64, 1), spot_size=1.9, spot_blend=1, shadow_soft_size=.5)
if MODE == 'foto':
    sc.cycles.samples = 64; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1100, 640
    for n, (loc, aim, lens) in enumerate((((106, 70, -138), (8, 16, 0), 26), ((150, 46, -40), (10, 16, 4), 26))):
        c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = up(*loc); o.rotation_euler = (up(*aim)-up(*loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.clip_end = 3000; sc.camera = o
        sc.render.filepath = f'{OUT}/ext-{HOUR}-{n}.png'; bpy.ops.render.render(write_still=True)
    sys.exit()
def bake(o, **k):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, **k)
sc.cycles.samples = 160; sc.render.bake.target = 'VERTEX_COLORS'
for i, q in enumerate(parts):
    if q['kind'] not in ('metal', 'mate', 'cubierta', 'letra', 'panel', 'ciudad') or q['kind'] in EMIT or q['root'] == 'sueltos': continue
    o = objs[i]; best = None
    for flip in (False, True):
        if flip: o.data.flip_normals()
        bake(o); v = np.empty(q['n']*4, 'f4'); o.data.color_attributes['luz'].data.foreach_get('color', v); v = v.reshape(-1, 4)[:, :3].copy()
        best = v if best is None else np.where((v.sum(1) > best.sum(1))[:, None], v, best)
    np.save(f'{OUT}/ext-{HOUR}-{i}.npy', best); print('LUZ', i, q['root'], q['kind'], best.mean(0).round(3), np.percentile(best, [5, 50, 95, 99]).round(3), flush=True)
# Suelo: la losa de la plaza y, aparte, la calle; se juntan en una imagen vista desde arriba.
def ground(o, box, w, h, samples, margin):
    x0, z0, sx, sz = box; me = o.data; uv = me.uv_layers.get('uv') or me.uv_layers.new(name='uv'); co = np.empty(len(me.vertices)*3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vi = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', vi); uv.data.foreach_set('uv', np.stack([(co[vi, 0]-x0)/sx, (-co[vi, 1]-z0)/sz], 1).astype('f4').ravel())
    img = bpy.data.images.new('s', w, h, float_buffer=True); img.pixels.foreach_set(np.full(w*h*4, -1, 'f4'))
    m = bpy.data.materials.new('s'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); b = nt.nodes.new('ShaderNodeBsdfDiffuse'); b.inputs[0].default_value = (.5, .48, .45, 1); t = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0], t.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; me.materials.clear(); me.materials.append(m)
    sc.cycles.samples = samples; sc.render.bake.target = 'IMAGE_TEXTURES'; sc.render.bake.margin = margin; sc.render.bake.use_clear = False; bake(o)
    v = np.empty(w*h*4, 'f4'); img.pixels.foreach_get(v); return v.reshape(h, w, 4)[..., :3]
x0, z0, sx, sz = J['far']; y = J['street']-.015
for o, q in zip(objs, parts):
    if q['kind'] in ('calle', 'marca'): o.hide_render = True
P = np.array([(x0, -z0, y), (x0, -z0-sz, y), (x0+sx, -z0-sz, y), (x0+sx, -z0, y)]); road = mesh('calle', P, np.array([0, 1, 2, 0, 2, 3]), np.full((4, 3), .4), 'mate')
slab = objs[next(i for i, q in enumerate(parts) if q['kind'] == 'suelo')]
W, H = 2048, 1768; S = ground(road, J['near'], W, H, 150, 0); D = ground(slab, J['near'], W, H, 150, 3)
np.save(f'{OUT}/ext-{HOUR}-cerca.npy', np.where(D[..., :1] >= 0, D, S)); np.save(f'{OUT}/ext-{HOUR}-lejos.npy', ground(road, J['far'], 1024, 1024, 220, 0)); print('SUELO', S.mean((0, 1)), D[D[..., 0] >= 0].mean(0), flush=True)
