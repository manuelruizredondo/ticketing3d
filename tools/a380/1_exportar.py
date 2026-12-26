"""Genera el A380 con el código MIT de A380 Atlas y lo vuelca por grupos.
Uso (desde una copia del repositorio a380-atlas, tras `python scripts/form.py`):
  blender -b --factory-startup --python-exit-code 1 -P 1_exportar.py -- <repo> <salida>
No se exporta ninguna textura, logotipo ni rótulo: solo geometría y colores."""
import sys, os, re, json, time
import numpy as np
REPO, OUT = sys.argv[sys.argv.index('--')+1:][:2]
REPO = os.path.abspath(REPO); OUT = os.path.abspath(OUT)
os.makedirs(OUT, exist_ok=True)
sys.path.insert(0, REPO+'/src'); os.chdir(REPO)

# Contornos de marca: se sustituyen por un triángulo sin área
real = np.load
def load(f, *a, **k):
    n = os.path.basename(str(f))
    if n.endswith('.npz') and not n.startswith('shell'):
        return {'v': np.array([[0, 0], [1e-7, 0], [0, 1e-7]], 'f'), 'f': np.array([[0, 1, 2]], 'i')}
    return real(f, *a, **k)
np.load = load

import bpy
from mathutils import Matrix
import studio, separation
bpy.ops.wm.read_factory_settings(use_empty=True)
import rig
rig.configure(bpy.context.scene, 1)
studio.paint()
# El relieve se agranda hasta su medida, así que un contorno sin área saldría como un triángulo enorme: no se crea
import cabinkit
cabinkit.relief_file = lambda key: ([], [], [])
PARTS = 'skin,wings,belly,tail,machinery,cockpit,aerials,seats,decks,lighting,stairs,galleys,lavatories,ceiling,vestibules,holds,equipment,auxiliary,airframe,centrebox,wells,accessories,tailstructure,pilotrooms,distribution'
for p in PARTS.split(','):
    t = time.monotonic(); __import__(p).build(); print('PARTE', p, round(time.monotonic()-t, 1), flush=True)
bpy.context.view_layer.update()

paths = {}
def walk(c, path):
    for o in c.objects: paths.setdefault(o.name, path)
    for k in c.children: walk(k, path+[k.name])
walk(bpy.context.scene.collection, [])

# ---- materiales → paleta ------------------------------------------------------
KEEP_IMG = re.compile(r'twill|First wool|jacquard|business wool|antimacassar|IFE|veneer|Wool|Lightboxes|Monitor|braid|loom|FD · (lcd|fcu)|Safety|Recline')
# materiales con dibujo propio: se exportan sus coordenadas y el dibujo se hace en 5_texturas.py
ART = re.compile(r'antimacassar|IFE|Safety|Recline|Cabin • Monitor|FD · lcd')
RECOLOR = {
    'Airframe • Deep navy': 'f2f4f6', 'Airframe • Blue access panel': 'e8ebee',
}
pal = []; pid = {}
def material(m):
    if m.name in pid: return pid[m.name]
    nodes = m.node_tree.nodes if m.use_nodes else []
    img = [n for n in nodes if n.type == 'TEX_IMAGE']
    i = -1
    if not img or KEEP_IMG.search(m.name):
        bs = nodes.get('Principled BSDF')
        c = list(studio.srgb(RECOLOR[m.name])) if m.name in RECOLOR else [min(1, max(0, v)) for v in m.diffuse_color[:3]]
        glass = any(n.type == 'BSDF_TRANSPARENT' for n in nodes)
        i = len(pal)
        pal.append(dict(n=m.name, c=[round(v, 4) for v in c], r=round(float(bs.inputs['Roughness'].default_value), 3),
            m=round(float(bs.inputs['Metallic'].default_value), 3),
            e=round(float(bs.inputs['Emission Strength'].default_value), 2), g=int(glass), a=int(bool(img) and bool(ART.search(m.name)))))
    pid[m.name] = i
    return i

MARK = re.compile(r'^(TITLES|TYPE|REGISTRATION|STAR|Forward crane|Crane|Underwing)\b|Movement caution|legends|Registration and panel|markings', re.I)
def sub(path, name, code):
    p = ' / '.join(path)
    if path[0].startswith('Seats'): return 'asientos'
    if 'Galley' in p: return 'cocinas'
    if 'Washroom' in p and 'Lavatories' in p: return 'aseos'
    if 'Vestibules' in p or 'Stairs' in p: return 'tabiques'
    if code in ('main', 'upper'): return 'suelo'
    if 'Exits' in p: return 'puertas'
    if code[:4] in ('wing',):
        if 'Wing structure' in p or 'mechanisms' in p or 'Edge structure' in p or 'tank' in p: return 'estructura'
        return 'mandos' if 'Flight controls' in p or 'Track covers' in p else 'superficie'
    if code == 'fin' or code.startswith('tail'): return 'estructura' if path[0] == 'Tailplane structure' else 'superficie'
    if code == 'power': return 'apu' if ('PW980' in p or 'APU •' in p) else 'cola'
    if code == 'flight' and path[0].startswith('11'): return 'cuadernas'
    return 'todo'

ident = Matrix.Identity(4)
groups = {}; inst = []
def put(key, o, M): groups.setdefault(key, []).append((o, M))
engref = {k: bpy.data.objects[next(o.name for o in bpy.data.objects if o.name.startswith(f'E{k}  06 '))].matrix_world.copy() for k in range(1, 5)}
seatseen = {}
stats = dict(marcas=0, sinuso=0)
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    path = paths.get(o.name)
    if not path or path[0].startswith(('Studio', 'Views')): continue
    if MARK.search(o.name): stats['marcas'] += 1; continue
    if path[0].startswith('Seats'):
        m = re.match(r'LH (\w) • (\d+) • ([+-]\d)', o.data.name)
        if not m: stats['sinuso'] += 1; continue
        cls, w, side = m.groups(); extra = re.findall(r'• ([+-]?[\d.]+)$', o.data.name)[0]
        if cls == 'C': extra = str(int(float(extra)))
        else: extra = '0'
        key = f'seat.{cls}.{w}.{side}.{extra}'
        if key not in seatseen: seatseen[key] = o.data.name; put(key, o, ident)
        inst.append(dict(mesh=key, group='main' if 'Main' in path[0] else 'upper', id=o.name, m=[round(v, 4) for r in o.matrix_world.transposed() for v in r]))
        continue
    m = re.match(r'E(\d)  (\d\d)', o.name)
    chine = re.match(r'E(\d)  Inboard vortex', o.name)
    if (m or chine):
        k = int((m or chine).group(1)); n = m.group(2) if m else '02'
        if n == '05': continue
        part = 'gondola' if n in ('01', '02', '04', '18') else 'fan' if n in ('06', '07', '08') else 'carcasa' if n in ('03', '09', '10') else 'accesorios' if 'accessories' in path[-1] else 'nucleo'
        if k == 2: put('motor.'+part, o, engref[2].inverted() @ o.matrix_world)
        continue
    m = re.match(r'(NLG|WLG–[LR]|BLG–[LR]) (\d\d) ([LR])', o.name)
    if m and 'wheel' in path[-1]:
        gear, _, _ = m.groups(); kind = {'N': 'rueda.morro', 'W': 'rueda.ala', 'B': 'rueda.cuerpo'}[gear[0]]
        put('?'+kind+'?'+path[-1], o, o.matrix_world)
        continue
    code = separation.classify(dict(path=path, name=o.name))
    kind = sub(path, o.name, code)
    if 'Expansion joints between liners' in o.name: code, kind = 'trim'+o.name[1], 'todo' # ML, UR…: van con los paneles de su pared
    if 'Attachment clips' in o.name: code, kind = 'stairs', 'fijaciones'
    put(code+'.'+kind, o, o.matrix_world)

for part in ('gondola', 'fan', 'carcasa', 'accesorios', 'nucleo'):
    for k in range(1, 5):
        inst.append(dict(mesh='motor.'+part, group=('cowl' if part == 'gondola' else 'engine')+str(k), id=f'M{k}', m=[round(v, 5) for r in engref[k].transposed() for v in r]))
# ruedas: una de cada tipo como modelo y el resto por su matriz
model = {}
for key in [k for k in groups if k.startswith('?')]:
    _, kind, col = key.split('?'); items = groups.pop(key)
    items.sort(key=lambda t: t[0].name)
    ref = next(o for o, _ in items if 'yre' in o.name).matrix_world
    side = 'R' if ref.to_scale().x < 0 else 'L'
    if kind not in model:
        model[kind] = col
        for o, M in items: put(kind, o, ref.inverted() @ M)
    g = {'N': 'nose', 'W': 'wt', 'B': 'bt'}[col[0]] + ('' if col[0] == 'N' else col[4])
    inst.append(dict(mesh=kind, group=g, id=col, m=[round(v, 5) for r in ref.transposed() for v in r]))

# ---- volcado ------------------------------------------------------------------
index = []; off = 0
f = open(OUT+'/bruto.bin', 'wb')
def write(a):
    global off
    b = a.tobytes(); f.write(b); o = off; off += len(b); return o
total = 0
for key in sorted(groups):
    for o, M in groups[key]:
        me = o.data; me.calc_loop_triangles()
        nt = len(me.loop_triangles)
        if not nt: continue
        lt = np.empty(nt*3, 'i4'); me.loop_triangles.foreach_get('loops', lt)
        vi = np.empty(nt*3, 'i4'); me.loop_triangles.foreach_get('vertices', vi)
        mi = np.empty(nt, 'i4'); me.loop_triangles.foreach_get('material_index', mi)
        # el emblema retroiluminado de los mamparos no se exporta
        crane = [k for k, m in enumerate(me.materials) if m and 'crane' in m.name.lower()]
        if crane:
            keep = ~np.isin(mi, crane); lt = lt.reshape(-1, 3)[keep].ravel(); vi = vi.reshape(-1, 3)[keep].ravel(); mi = mi[keep]; nt = len(mi)
            if not nt: continue
        co = np.empty(len(me.vertices)*3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        cn = np.empty(len(me.loops)*3, 'f4'); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
        R = np.array(M); L = R[:3, :3]; NM = np.linalg.inv(L).T
        co = co@L.T+R[:3, 3]; cn = cn@NM.T; cn /= np.maximum(np.linalg.norm(cn, axis=1), 1e-9)[:, None]
        lut = np.array([material(m) if m else -1 for m in me.materials] or [-1], 'i4')
        mat = lut[np.clip(mi, 0, len(lut)-1)]
        tri = vi.reshape(-1, 3); p = co[tri]
        area = np.linalg.norm(np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]), axis=1)
        ok = (mat >= 0) & (area > 1e-9)
        if not ok.any(): continue
        loops = lt.reshape(-1, 3)[ok].ravel(); verts = tri[ok].ravel(); ms = np.repeat(mat[ok], 3)
        nq = np.round((cn[loops]+1)*100).astype('i8')
        # suelda por posición+normal+material (las posiciones repetidas también)
        uvs = np.zeros((len(loops), 2), 'f4'); art = np.array([p['a'] for p in pal], bool)[ms]
        if art.any() and me.uv_layers:
            uv = np.empty(len(me.loops)*2, 'f4'); me.uv_layers.active.data.foreach_get('uv', uv)
            uvs[art] = uv.reshape(-1, 2)[loops][art]
        pq = np.round((co[verts]-co.min(0))*20000).astype('i8')
        k1 = pq[:, 0]*(1 << 42)+pq[:, 1]*(1 << 21)+pq[:, 2]
        k2 = nq[:, 0]*(1 << 36)+nq[:, 1]*(1 << 28)+nq[:, 2]*(1 << 20)+ms
        uq = np.round(uvs*16384).astype('i8')
        k = np.empty(len(k1), dtype=[('a', 'i8'), ('b', 'i8'), ('c', 'i8')]); k['a'] = k1; k['b'] = k2; k['c'] = uq[:, 0]*(1 << 24)+uq[:, 1]
        _, first, inv = np.unique(k, return_index=True, return_inverse=True)
        if np.linalg.det(L) < 0: inv = inv.reshape(-1, 3)[:, ::-1].ravel()
        extra = dict(u=write(uvs[first])) if art.any() else {}
        index.append(dict(extra, g=key, n=o.name, v=len(first), i=len(inv),
            p=write(co[verts][first].astype('f4')), q=write(cn[loops][first].astype('f4')),
            m=write(ms[first].astype('u4')), x=write(inv.astype('u4'))))
        total += len(inv)//3
f.close()
seps = separation.define()
json.dump(dict(objetos=index, paleta=pal, instancias=inst, grupos=seps), open(OUT+'/bruto.json', 'w'), ensure_ascii=False)
print('TOTAL', len(index), 'objetos', total, 'triángulos', len(pal), 'materiales', stats, sorted(set(i['g'] for i in index)))
