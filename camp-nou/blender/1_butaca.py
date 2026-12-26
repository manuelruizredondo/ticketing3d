"""Butaca del estadio: se modela, se hornean su relieve y su oclusión, y se exporta.
   blender -b --factory-startup --python-exit-code 1 -P 1_butaca.py -- <trabajo> <assets>
Ejes de la app: x a lo ancho, y arriba, z hacia atrás. En Blender: (x, -z, y)."""
import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
OUT, ASSETS = sys.argv[sys.argv.index('--')+1:][:2]
os.makedirs(OUT, exist_ok=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene
W, D = .47, .395                   # ancho del plástico y fondo del asiento
HINGE = (.405, .135)               # eje del asiento abatible: altura y z
PLEGADO = 1.2                      # cuánto sube el asiento cuando no hay nadie
smooth = lambda a, b, v: (lambda t: t*t*(3-2*t))(min(1, max(0, (v-a)/(b-a))))

def sheet(name, f, us, vs):
    """Pieza maciza: f(u,v,cara) -> punto, con u y v de -1 a 1 y las dos caras cosidas por el canto."""
    if isinstance(us, int): us = [-1+2*i/us for i in range(us+1)]
    if isinstance(vs, int): vs = [-1+2*i/vs for i in range(vs+1)]
    nu, nv = len(us)-1, len(vs)-1
    V, F = [], []
    idx = {}
    def add(i, j, s):
        k = (i, j, s)
        if k not in idx:
            idx[k] = len(V); x, y, z = f(us[i], vs[j], s); V.append((x, -z, y))
        return idx[k]
    for i in range(nu):
        for j in range(nv):
            F.append([add(i, j, 0), add(i+1, j, 0), add(i+1, j+1, 0), add(i, j+1, 0)])
            F.append([add(i, j+1, 1), add(i+1, j+1, 1), add(i+1, j, 1), add(i, j, 1)])
    edge = [(i, 0) for i in range(nu)]+[(nu, j) for j in range(nv)]+[(i, nv) for i in range(nu, 0, -1)]+[(0, j) for j in range(nv, 0, -1)]
    for a, b in zip(edge, edge[1:]+edge[:1]): F.append([add(*b, 0), add(*a, 0), add(*a, 1), add(*b, 1)])
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.validate()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    return o
def bullnose(u, v, w, h, r):
    """Cuánto se retira la cara cerca del borde, para que el canto quede redondo."""
    d = min((1-abs(u))*w/2, (1-abs(v))*h/2)
    return 0 if d >= r else r-math.sqrt(max(0, r*r-(r-d)**2))
def dense(*inner):
    """Reparto para la versión ligera: más cortes cerca de los bordes, que es donde se curva."""
    half = [1, .985, .94]; return sorted({k*x for x in half for k in (-1, 1)} | set(inner))

def outline(u, v, w, h, r, power=1.0):
    """Reparte (u,v) dentro de un rectángulo de esquinas redondeadas."""
    x, y = u*w/2, v*h/2
    cx, cy = w/2-r, h/2-r
    ax, ay = max(0, abs(x)-cx), max(0, abs(y)-cy)
    m = max(ax, ay)
    if ax > 0 and ay > 0:
        l = math.hypot(ax, ay); ax, ay = ax*m/l, ay*m/l
        x, y = math.copysign(cx+ax, x), math.copysign(cy+ay, y)
    return x, y

# Medidas tomadas de las vistas de frente, de lado y desde arriba de la butaca real.
# --- respaldo: macizo y liso, con el borde de arriba en arco y cóncavo hacia la espalda ---
BH, THICK = .420, .046; BY = .445+BH/2
NOTCH = .577                                   # hasta aquí suben los brazos de metal
def lean(y): h = y-.445; return .146+.03*h+.34*h*h
def back(u, v, s):
    x, h = outline(u, v, W, BH, .030)
    t = h/(BH/2); a = x/(W/2); y = BY+h
    x *= 1-.040*(1-t)                          # se estrecha hacia abajo
    x -= math.copysign(min(abs(x), .0165*smooth(NOTCH+.0035, NOTCH-.0035, y)*smooth(.80, .96, abs(a))), x)
    y -= .030*a*a*smooth(-.1, 1, t)            # arco superior
    z = lean(y)+(.010+.030*smooth(-1, 1, t))*(1-a*a)
    r = bullnose(u, v, W, BH, .019)
    if s:                                      # la trasera lleva un rehundido trapezoidal
        inner = .74-.06*t
        z += THICK-r-.012*smooth(inner+.07, inner, abs(a))*smooth(-.86, -.76, t)*smooth(.76, .66, t)
    else: z += r
    return x, y, z
# --- asiento abierto: grueso, algo hundido en el centro y con el frente en curva ---
def pan(u, v, s):
    x, h = outline(u, v, .457, D, .030)
    t = h/(D/2); a = x/(.457/2)                # t=-1 delante, 1 detrás
    x *= 1-.030*(1+t)
    z = HINGE[1]-.040-D/2+h-.030*(1-a*a)*smooth(.2, -1, t)
    y = HINGE[0]+.028+.003*smooth(-.1, -1, t)-.020*(1-a*a)*math.cos(t*1.25)
    r = bullnose(u, v, .457, D, .019)
    if s: y -= .046-r+.007*smooth(-.5, -1, t)+.009*smooth(.80, .68, abs(a))*smooth(-.55, -.05, t)*smooth(.97, .80, t)
    else: y -= r
    return x, y, z

def rounded(name, pts, width, height, bevel=.006, seg=2):
    """Pieza de fundición: un perfil que recorre pts (x, y, z)."""
    P = [Vector((x, -z, y)) for x, y, z in pts]
    V, F = [], []
    for i, p in enumerate(P):
        d = (P[min(i+1, len(P)-1)]-P[max(i-1, 0)]).normalized()
        side = Vector((1, 0, 0)) if abs(d.x) < .9 else Vector((0, 1, 0)); side = (side-d*side.dot(d)).normalized(); up = d.cross(side)
        w = width[i] if isinstance(width, (list, tuple)) else width; h = height[i] if isinstance(height, (list, tuple)) else height
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V.append(p+side*a*w/2+up*b*h/2)
    n = len(P)
    for i in range(n-1):
        for k in range(4): F.append([i*4+k, i*4+(k+1) % 4, i*4+4+(k+1) % 4, i*4+4+k])
    F += [[3, 2, 1, 0], [n*4-4, n*4-3, n*4-2, n*4-1]]
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F)
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = .6
    return o
def cylinder(name, x, y, z, r, length, seg=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=length, location=(x, -z, y), rotation=(0, math.pi/2, 0))
    o = bpy.context.object; o.name = name
    m = o.modifiers.new('b', 'BEVEL'); m.width = min(.004, r*.3); m.segments = 1; m.limit_method = 'ANGLE'
    return o
def plate(name, x, pts, width, thick, bevel=.003, seg=2):
    """Pletina con contorno redondeado en el plano del costado. pts: (y, z); width: ancho en cada punto."""
    left, right = [], []
    for i, (y, z) in enumerate(pts):
        a, b = pts[max(i-1, 0)], pts[min(i+1, len(pts)-1)]; l = math.hypot(b[0]-a[0], b[1]-a[1]); n = (-(b[1]-a[1])/l, (b[0]-a[0])/l)
        left.append((y+n[0]*width[i]/2, z+n[1]*width[i]/2)); right.append((y-n[0]*width[i]/2, z-n[1]*width[i]/2))
    ring = left+right[::-1]; n = len(ring); X = x if isinstance(x, (list, tuple)) else [x]*len(pts); X = X+X[::-1]
    V = [(X[i]+k*thick/2, -z, y) for k in (-1, 1) for i, (y, z) in enumerate(ring)]
    m = len(pts); F = [[i, i+1, 2*m-2-i, 2*m-1-i] for i in range(m-1)]+[[n+2*m-1-i, n+2*m-2-i, n+i+1, n+i] for i in range(m-1)]+[[(i+1) % n, i, n+i, n+(i+1) % n] for i in range(n)]
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.validate(); o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .7
    return o
def cap(y, z, w, up):
    """Remate semicircular de una pletina: puntos y anchos."""
    k = (0, .35, .65, .87, .97); return [((y+up[0]*w/2*c, z+up[1]*w/2*c), w*math.sqrt(1-c*c)) for c in k]
def metal(fine):
    """Lo que no se mueve: brazos del respaldo, bisagras, eje y apoyo en el suelo."""
    seg = 3 if fine else 1; n = 40 if fine else 14; parts = []
    hy, hz = HINGE
    mid = lambda y: lean(y)+THICK/2-.004
    for k in (-1, 1):
        ys = [hy, .435, .47, .52, NOTCH-.022]; pts = [(hy-.004, hz+.010)]+[(y, mid(y)-(.009 if y < .45 else 0)) for y in ys[1:]]; w = [.056, .052, .043, .037, .034]
        top = cap(ys[-1]+.004, pts[-1][1], .034, (1, .12))[1:]; pts += [q for q, _ in top]; w += [q for _, q in top]
        xs = [k*(.2075+.011*(min(y, NOTCH)-hy)/.17) for y, _ in pts]
        parts.append(plate('brazo', xs, pts, w, .022, .0035, seg))
        parts.append(cylinder('bisagra', k*.219, hy, hz, .037, .030, n))
        parts.append(cylinder('tuerca', k*.235, hy, hz, .013, .008, 12 if fine else 6))
        for y in (.487, .545): parts.append(cylinder('tornillo', k*(.2075+.011*(y-hy)/.17+.011), y, mid(y), .0065, .006, 12 if fine else 5))
        parts.append(plate('soporte', k*.214, [(hy-.012, hz+.006), (.355, hz+.030), (.318, .195), (.292, .226)], [.046, .040, .042, .046], .016, .003, seg))
    parts.append(cylinder('eje', 0, hy, hz, .0105, .40, 16 if fine else 7))
    parts.append(rounded('viga', [(-.262, .292, .228), (.262, .292, .228)], .05, .045, .006, seg))
    parts.append(rounded('pata', [(0, .29, .232), (0, .15, .240), (0, .012, .240)], [.055, .05, .06], [.045, .042, .045], .006, seg))
    parts.append(rounded('placa', [(0, .010, .165), (0, .010, .325)], .15, .014, .004, seg))
    return parts
def movable(fine):
    """Las dos ménsulas que giran con el asiento."""
    seg = 3 if fine else 1; n = 32 if fine else 12; parts = []; hy, hz = HINGE
    for k in (-1, 1):
        parts.append(cylinder('casquillo', k*.187, hy, hz, .029, .032, n))
        parts.append(plate('mensula', k*.205, [(hy-.012, hz-.006), (hy-.020, hz-.045), (hy-.023, hz-.075), (hy-.024, hz-.112)], [.040, .036, .032, .030], .014, .003, seg))
    return parts
def join(objs, name):
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply()
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = name; return o
def shade(o, ang=40):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang)); return join([o], o.name)

high = [sheet('respaldo', back, 120, 120), sheet('asiento', pan, 120, 120), join(metal(True), 'metal'), join(movable(True), 'movil')]
cut = (NOTCH-BY)/(BH/2)
low = [sheet('respaldo_b', back, dense(-.8, -.55, -.28, 0, .28, .55, .8), dense(-.8, cut-.02, cut+.02, -.05, .3, .62, .82)),
       sheet('asiento_b', pan, dense(-.8, -.5, 0, .5, .8), dense(-.75, -.35, .1, .5, .8)), join(metal(False), 'metal_b'), join(movable(False), 'movil_b')]
high = [shade(o, 60) for o in high]; low = [shade(o, 55) for o in low]

# --- desplegado y horneado: relieve de la versión fina y oclusión de la butaca entera ---
for k, o in enumerate(low):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.012)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = o.data.uv_layers.active.data
    # el respaldo y el asiento se llevan medio atlas cada uno; el metal, una franja
    x0, y0, w, h = [(0, .30, .5, .70), (.5, .30, .5, .70), (0, 0, .74, .29), (.75, 0, .25, .29)][k]
    for d in uv: d.uv = (x0+d.uv[0]*w, y0+d.uv[1]*h)
scene.render.engine = 'CYCLES'; scene.cycles.samples = 96; scene.cycles.use_denoising = False
scene.world = scene.world or bpy.data.worlds.new('w')
S = 1024
def image(name):
    i = bpy.data.images.new(name, S, S, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; return i
nrm, occ = image('n'), image('o')
mat = bpy.data.materials.new('b'); mat.use_nodes = True; nt = mat.node_tree
tex = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tex
for o in low: o.data.materials.clear(); o.data.materials.append(mat)
flat = bpy.data.materials.new('f')
for o in high: o.data.materials.clear(); o.data.materials.append(flat)
def fold(o, a):
    """Gira el asiento alrededor de la bisagra."""
    p = Vector((0, -HINGE[1], HINGE[0]))
    o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation(-p)
for o in low:                      # la versión ligera recibe el horneado, pero no hace sombra
    for k in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(o, 'visible_'+k, False)
scene.render.bake.use_selected_to_active = True; scene.render.bake.cage_extrusion = .012; scene.render.bake.max_ray_distance = .03
first = True
for kind, img in (('NORMAL', nrm), ('AO', occ)):
    tex.image = img
    scene.render.bake.margin = 6
    for k in range(4):
        for j, o in enumerate(high): o.hide_render = kind == 'NORMAL' and j != k
        for j, o in enumerate(low): o.hide_render = j != k
        bpy.ops.object.select_all(action='DESELECT'); high[k].select_set(True); low[k].select_set(True); bpy.context.view_layer.objects.active = low[k]
        scene.render.bake.use_clear = first; first = False
        bpy.ops.object.bake(type=kind)
    first = True
a = np.array(nrm.pixels[:]).reshape(S, S, 4); b = np.array(occ.pixels[:]).reshape(S, S, 4)
# grano fino del plástico inyectado, mezclado en el relieve
rng = np.random.default_rng(4); g = rng.standard_normal((S, S))
f = np.fft.fftfreq(S); fx, fy = np.meshgrid(f, f); r = np.hypot(fx, fy)
g = np.fft.ifft2(np.fft.fft2(g)*np.exp(-((r-.16)/.07)**2)).real; g /= g.std()
gx, gy = np.roll(g, -1, 1)-np.roll(g, 1, 1), np.roll(g, -1, 0)-np.roll(g, 1, 0)
plastic = np.zeros((S, S)); plastic[int(S*.30):] = 1
n = a[..., :3]*2-1; n[..., 0] -= gx*.018*plastic; n[..., 1] -= gy*.018*plastic
n /= np.maximum(np.linalg.norm(n, axis=2), 1e-6)[..., None]
out = np.ones((S, S, 4)); out[..., 0] = n[..., 0]*.5+.5; out[..., 1] = n[..., 1]*.5+.5; out[..., 2] = np.clip(b[..., 0], 0, 1)
img = image('butaca'); img.pixels = out.ravel().tolist()
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGB'
img.filepath_raw = OUT+'/butaca.png'; img.file_format = 'PNG'; img.save()

# --- versión lejana: la misma forma con pocos triángulos y el asiento plegado ---
def mesh_data(o, M=None):
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles)*3
    lt = np.empty(n, 'i4'); me.loop_triangles.foreach_get('loops', lt); vi = np.empty(n, 'i4'); me.loop_triangles.foreach_get('vertices', vi)
    co = np.empty(len(me.vertices)*3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]
    cn = np.empty(len(me.loops)*3, 'f4'); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)[lt]
    uv = np.zeros((n, 2), 'f4')
    if me.uv_layers:
        t = np.empty(len(me.loops)*2, 'f4'); me.uv_layers.active.data.foreach_get('uv', t); uv = t.reshape(-1, 2)[lt]
    key = np.concatenate([np.round(co*20000), np.round(cn*200), np.round(uv*8192)], 1).astype('i4')
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    sw = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    return dict(p=np.round(sw(co[first]), 4).ravel().tolist(), n=np.round(sw(cn[first]), 3).ravel().tolist(), u=np.round(uv[first], 4).ravel().tolist(), i=inv.ravel().tolist())
mid = [sheet('respaldo_m', back, [-1, -.93, 0, .93, 1], [-1, -.93, 0, .93, 1]), sheet('asiento_m', pan, [-1, -.9, .9, 1], [-1, -.9, .9, 1])]
mid = [shade(o, 70) for o in mid]
for o in mid: o.data.materials.clear()
res = dict(bisagra=HINGE, plegado=PLEGADO, respaldo=mesh_data(low[0]), asiento=mesh_data(low[1]), metal=mesh_data(low[2]), movil=mesh_data(low[3]), lejos=dict(respaldo=mesh_data(mid[0]), asiento=mesh_data(mid[1])))
# superficies en las que se apoyan los números: rayos desde delante y desde detrás
def surface(o, y0, y1, nx, ny, w, front=True):
    bm = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); out = []; d = 1 if front else -1
    for j in range(ny):
        for i in range(nx):
            hit = bm.ray_cast(Vector((-w/2+w*i/(nx-1), d, y0+(y1-y0)*j/(ny-1))), Vector((0, -d, 0)))[0]
            out.append(round(-hit.y, 4))
    return out
up = high[1].copy(); up.data = high[1].data.copy(); scene.collection.objects.link(up); fold(up, PLEGADO); up = join([up], 'plegado')
bpy.ops.object.select_all(action='DESELECT'); up.select_set(True); bpy.context.view_layer.objects.active = up; bpy.ops.object.transform_apply()
res['numero'] = dict(plegado=surface(up, .77, .55, 9, 5, .292), abierto=surface(high[0], .82, .60, 9, 5, .292))
res['placa'] = [surface(high[0], .775, .809, 2, 2, .08, f) for f in (True, False)]
bpy.data.objects.remove(up)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/butaca.js'), 'w').write('// Generado por blender/1_butaca.py\nexport default '+json.dumps(res, separators=(',', ':'))+'\n')
print({k: len(v['i'])//3 for k, v in res.items() if isinstance(v, dict) and 'i' in v}, {k: len(v['i'])//3 for k, v in res['lejos'].items()}, res['placa'])

# --- foto de comprobación ---
if '--foto' in sys.argv:
    red = bpy.data.materials.new('r'); red.use_nodes = True; p = red.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (.62, .01, .02, 1); p.inputs['Roughness'].default_value = .34
    grey = bpy.data.materials.new('g'); grey.use_nodes = True; p = grey.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (.5, .5, .5, 1); p.inputs['Metallic'].default_value = .4; p.inputs['Roughness'].default_value = .4
    for o in low+mid: o.hide_render = True
    for i, a in enumerate((0, PLEGADO, PLEGADO, 0)):
        for k, o in enumerate(high):
            c = o.copy(); c.data = o.data.copy(); scene.collection.objects.link(c); c.hide_render = False
            c.data.materials.clear(); c.data.materials.append(grey if k >= 2 else red)
            if k in (1, 3): fold(c, a)
            c.matrix_world = Matrix.Translation((.515*i, 0, 0)) @ (Matrix.Translation((0, 0, 0)) if i < 3 else Matrix.Identity(4)) @ c.matrix_world
    for o in high: o.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=8); bpy.ops.object.light_add(type='AREA', location=(1.2, 1.6, 2.6), rotation=(-.5, .2, 0)); bpy.context.object.data.energy = 60; bpy.context.object.data.size = 1.5
    for name, loc, aim in (('frente', (1.9, 1.7, 1.45), (.75, 0, .5)), ('detras', (-.3, -1.6, 1.2), (.7, 0, .5))):
        bpy.ops.object.camera_add(location=loc); c = bpy.context.object; c.rotation_euler = (Vector(aim)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 38
        scene.camera = c; scene.render.resolution_x, scene.render.resolution_y = 1100, 760; scene.cycles.samples = 48; scene.cycles.use_denoising = True
        scene.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
    # las mismas tres vistas de la referencia
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and abs(o.matrix_world.translation.x) > .2: o.hide_render = True
        if o.type == 'MESH' and o.name.startswith('Plane'): o.hide_render = True
    for k, o in enumerate(high):
        c = o.copy(); c.data = o.data.copy(); scene.collection.objects.link(c); c.hide_render = False; c.location = (0, 0, 0); c.data.materials.clear(); c.data.materials.append(grey if k >= 2 else red); c.location.x = 50
    scene.world.use_nodes = True; scene.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); scene.world.node_tree.nodes['Background'].inputs[1].default_value = .45
    bpy.ops.object.light_add(type='AREA', location=(50.4, 1.5, 2.2), rotation=(-.6, .2, 0)); bpy.context.object.data.energy = 9
    for name, loc, rot in (('v1', (50, 3, .62), (math.pi/2, 0, math.pi)), ('v2', (53, .06, .62), (math.pi/2, 0, math.pi/2)), ('v3', (50, .05, 3), (0, 0, math.pi))):
        bpy.ops.object.camera_add(location=loc, rotation=rot); c = bpy.context.object; c.data.type = 'ORTHO'; c.data.ortho_scale = .62
        scene.camera = c; scene.render.resolution_x = scene.render.resolution_y = 640; scene.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
