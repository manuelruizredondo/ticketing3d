"""Oclusión ambiental por vértice con Cycles. blender -b --factory-startup -P 3_ocluir.py -- <salida> [parte/total]
Se puede repartir en varios procesos; 4_ligero.mjs junta las partes. La cabina se calcula entera
y con los asientos puestos, para que suelo y paredes recojan su sombra."""
import bpy, sys, json, time, re, collections
import numpy as np
from mathutils import Matrix
A = sys.argv[sys.argv.index('--')+1:]; D = A[0]
K, T = map(int, (A[1] if len(A) > 1 else '0/1').split('/'))
idx = json.load(open(D+'/detalle.json')); raw = np.memmap(D+'/detalle.bin', 'u1', 'r')
inst = [i for i in json.load(open(D+'/bruto.json'))['instancias'] if i['mesh'].startswith('seat')]
get = lambda t, o, n: np.frombuffer(raw[o:o+n*4].tobytes(), t)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene; s.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
s.cycles.device = 'GPU'; s.cycles.samples = 48; s.cycles.use_denoising = False; s.cycles.use_auto_tile = False
s.world = bpy.data.worlds.new('w')
s.render.bake.target = 'VERTEX_COLORS'
CABIN = re.compile(r'(main|upper|[MU]roof|trim|LDpanels|stairs|spiral|bulk)')
def key(g): return g if g.startswith(('motor', 'seat', 'rueda')) else 'cabina' if CABIN.match(g) else g.split('.')[0]
sets = collections.defaultdict(list)
for i, o in enumerate(idx): sets[key(o['g'])].append(i)
SIN_NORMALES = ('cabina', 'crew', 'pilotrooms', 'flight')  # Blender 4.4 se cierra al fijarlas en estas mallas
ao = [None]*len(idx); t0 = time.time()
mat = bpy.data.materials.new('m')
def mesh(name, ids):
    P = np.concatenate([get('f4', idx[i]['p'], idx[i]['v']*3) for i in ids]); Q = np.concatenate([get('f4', idx[i]['q'], idx[i]['v']*3) for i in ids])
    X = []; b = 0
    for i in ids: X.append(get('u4', idx[i]['x'], idx[i]['i']).astype('i4')+b); b += idx[i]['v']
    X = np.concatenate(X); me = bpy.data.meshes.new(name)
    me.vertices.add(b); me.vertices.foreach_set('co', P); me.loops.add(len(X)); me.loops.foreach_set('vertex_index', X)
    me.polygons.add(len(X)//3); me.polygons.foreach_set('loop_start', np.arange(0, len(X), 3, dtype='i4')); me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.ones(len(X)//3, bool)); 
    if not CABIN.match(name) and name not in SIN_NORMALES: me.normals_split_custom_set_from_vertices(Q.reshape(-1, 3))  # en la cabina Blender falla con ellas
    me.uv_layers.new(name='uv'); me.materials.append(mat); c = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c
    if len(me.vertices) != b: raise SystemExit('vértices')
    return me
# reparto equilibrado por número de vértices
load = [0]*T; mine = []
for k in sorted(sets, key=lambda k: -sum(idx[i]['v'] for i in sets[k])):
    j = load.index(min(load)); load[j] += sum(idx[i]['v'] for i in sets[k])+12000
    if j == K: mine.append(k)
for k in mine:
    ids = sets[k]; extra = []
    # Cycles no hornea más de un millón de vértices por malla: se parte, con todas las partes en escena
    lots = [[]]; c = 0
    for i in ids:
        if c+idx[i]['v'] > 1000000 and lots[-1]: lots.append([]); c = 0
        lots[-1].append(i); c += idx[i]['v']
    s.world.light_settings.distance = 1.1 if k == 'cabina' else 0.7
    if k == 'cabina':
        seats = {}
        for i in inst:
            if i['mesh'] not in seats: seats[i['mesh']] = mesh(i['mesh'], sets[i['mesh']])
            o = bpy.data.objects.new('s', seats[i['mesh']]); m = i['m']; o.matrix_world = Matrix([m[r::4] for r in range(4)])
            s.collection.objects.link(o); extra.append(o)
    objs = [bpy.data.objects.new(k, mesh(k, lot)) for lot in lots]
    for o in objs: s.collection.objects.link(o)
    for lot, o in zip(lots, objs):
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.bake(type='AO')
        v = np.empty(len(o.data.vertices)*4, 'f4'); o.data.color_attributes['ao'].data.foreach_get('color', v); v = v.reshape(-1, 4)[:, 0]
        c = 0
        for i in lot: ao[i] = v[c:c+idx[i]['v']]; c += idx[i]['v']
        print('AO', k, len(v), round(float(v.mean()), 2), round(time.time()-t0, 1), flush=True)
    for x in objs+extra: bpy.data.objects.remove(x)
np.concatenate([a if a is not None else np.zeros(o['v'], 'f4') for a, o in zip(ao, idx)]).clip(0, 1).astype('f4').tofile(f'{D}/ao{K}.bin')
