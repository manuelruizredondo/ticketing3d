"""Oclusión ambiental por vértice con Cycles. blender -b --factory-startup -P 3_ocluir.py -- <salida> [parte/total]
Se puede repartir en varios procesos; 4_empaquetar.mjs junta las partes."""
import bpy, sys, json, time, re, collections
import numpy as np
A = sys.argv[sys.argv.index('--')+1:]; D = A[0]
K, T = map(int, (A[1] if len(A) > 1 else '0/1').split('/'))
idx = json.load(open(D+'/reducido.json')); raw = np.memmap(D+'/reducido.bin', 'u1', 'r')
get = lambda t, o, n: np.frombuffer(raw[o:o+n*4].tobytes(), t)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene; s.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
s.cycles.device = 'GPU'; s.cycles.samples = 48; s.cycles.use_denoising = False
s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = 0.7
s.render.bake.target = 'VERTEX_COLORS'
sets = collections.defaultdict(list)
for i, o in enumerate(idx):
    g = o['g']; sets[g if g.startswith(('motor', 'seat', 'rueda')) else g.split('.')[0]].append(i)
ao = [None]*len(idx); t0 = time.time()
mat = bpy.data.materials.new('m')
# reparto equilibrado por número de vértices
load = [0]*T; mine = []
for key in sorted(sets, key=lambda k: -sum(idx[i]['v'] for i in sets[k])):
    j = load.index(min(load)); load[j] += sum(idx[i]['v'] for i in sets[key])+12000
    if j == K: mine.append(key)
for key in mine:
    ids = sets[key]
    P = np.concatenate([get('f4', idx[i]['p'], idx[i]['v']*3) for i in ids]); Q = np.concatenate([get('f4', idx[i]['q'], idx[i]['v']*3) for i in ids])
    X = []; b = 0
    for i in ids: X.append(get('u4', idx[i]['x'], idx[i]['i']).astype('i4')+b); b += idx[i]['v']
    X = np.concatenate(X); me = bpy.data.meshes.new(key)
    me.vertices.add(b); me.vertices.foreach_set('co', P); me.loops.add(len(X)); me.loops.foreach_set('vertex_index', X)
    me.polygons.add(len(X)//3); me.polygons.foreach_set('loop_start', np.arange(0, len(X), 3, dtype='i4')); me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.ones(len(X)//3, bool)); me.normals_split_custom_set_from_vertices(Q.reshape(-1, 3))
    me.uv_layers.new(name='uv'); me.materials.append(mat); c = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c
    if len(me.vertices) != b: raise SystemExit('vértices')
    o = bpy.data.objects.new(key, me); s.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.bake(type='AO')
    v = np.empty(b*4, 'f4'); me.color_attributes['ao'].data.foreach_get('color', v); v = v.reshape(-1, 4)[:, 0]
    k = 0
    for i in ids: ao[i] = v[k:k+idx[i]['v']]; k += idx[i]['v']
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    print('AO', key, b, round(float(v.mean()), 2), round(time.time()-t0, 1), flush=True)
np.concatenate([a if a is not None else np.zeros(o['v'], 'f4') for a, o in zip(ao, idx)]).clip(0, 1).astype('f4').tofile(f'{D}/ao{K}.bin')
