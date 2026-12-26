# Modela a la persona del público en cinco posturas y guarda la malla en src/persona.js.
#   Blender -b --factory-startup -P blender/6_gente.py -- src/persona.js [vista previa.png]
# Ejes de la web: X hacia un lado, Y arriba y la persona mira hacia -Z.
import bpy, bmesh, sys, math, json, base64, random
from array import array
from mathutils import Vector as V, noise
from mathutils.bvhtree import BVHTree
out, *rest = sys.argv[sys.argv.index('--') + 1:]
SHIRT, SKIN, HAIR, LEGS, LONG, SCARF, SLEEVE, SHOE = range(8)

def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def capsule(bm, a, b, ra, rb, flat=1.0, n=20):
    d = b - a; q = V((0, 0, 1)).rotation_difference(d.normalized() if d.length > 1e-6 else V((0, 0, 1)))
    rings = []
    for i in range(7): t = -math.pi / 2 + i * math.pi / 12; rings.append((ra * math.cos(t), ra * math.sin(t)))
    for i in range(7): t = i * math.pi / 12; rings.append((rb * math.cos(t), d.length + rb * math.sin(t)))
    prev = None
    for r, z in rings:
        r = max(r, 1e-4)
        loop = [bm.verts.new(a + q @ V((r * math.cos(k * math.tau / n), r * math.sin(k * math.tau / n), z))) for k in range(n)]
        if flat != 1:
            for v in loop: v.co.z = a.z + (b.z - a.z) * max(0, min(1, z / max(d.length, 1e-6))) + (v.co.z - (a.z + (b.z - a.z) * max(0, min(1, z / max(d.length, 1e-6))))) * flat
        if prev:
            for k in range(n): bm.faces.new((prev[k], prev[(k + 1) % n], loop[(k + 1) % n], loop[k]))
        else: bm.faces.new(loop[::-1])
        prev = loop
    bm.faces.new(prev)

def blob(bm, c, r, tilt=0):
    g = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    for v in g['verts']:
        p = V((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
        if tilt: p = V((p.x, p.y * math.cos(tilt) - p.z * math.sin(tilt), p.y * math.sin(tilt) + p.z * math.cos(tilt)))
        v.co = p + c

def part(build, voxel, smooth, faces, wrinkle=0, seed=0, cut=None):
    bm = bmesh.new(); build(bm)
    me = bpy.data.meshes.new('p'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    if wrinkle:
        # Pliegues: ondas estiradas que siguen la tela.
        for v in me.vertices:
            p = v.co; k = noise.noise(V((p.x * 9 + seed, p.y * 17 + p.z * 6, p.z * 9))) + .5 * noise.noise(V((p.x * 22, p.y * 34 + seed, p.z * 20)))
            v.co = p + v.normal * wrinkle * k
    if cut:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if cut(v.co)], context='VERTS'); bm.to_mesh(me); bm.free()
    o2 = bpy.data.objects.new('q', me); bpy.context.collection.objects.link(o2)
    total = sum(len(f.vertices) - 2 for f in me.polygons)
    if total > faces:
        m = o2.modifiers.new('d', 'DECIMATE'); m.ratio = faces / total; m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o2.evaluated_get(dg))
    for x in (o, o2): bpy.data.objects.remove(x)
    me.calc_loop_triangles()
    return [v.co.copy() for v in me.vertices], [v.normal.copy() for v in me.vertices], [tuple(t.vertices) for t in me.loop_triangles]

HANDS = {
    0: [(.262, .735, .055, .115, .625, -.215), (.255, .73, .06, .085, .64, -.235)],
    1: [(.250, .76, -.075, .030, .90, -.29), (.250, .76, -.075, .030, .90, -.29)],
    2: [(.290, 1.15, -.02, .235, 1.40, -.09), (.285, 1.16, -.03, .20, 1.42, -.06)],
    3: [(.262, 1.11, .035, .245, .87, -.055), (.262, 1.11, .035, .245, .87, -.055)],
    4: [(.285, 1.55, -.05, .225, 1.80, -.12), (.285, 1.56, -.04, .20, 1.82, -.10)]}

def person(pose):
    st = pose >= 3; up = .40 if st else 0
    hip = V((0, .52 + up, 0 if st else .045)); chest = V((0, .86 + up, .0 if st else .055)); neck = V((0, 1.02 + up, .005 if st else .05)); head = V((0, 1.185 + up, -.025 if st else .01))
    arms = []
    for i, s in enumerate((-1, 1)):
        ex, ey, ez, hx, hy, hz = HANDS[pose][i]; arms.append((s, V((s * .168, .955 + up, chest.z + .005)), V((s * ex, ey, ez)), V((s * hx, hy, hz))))
    def shirt(bm):
        blob(bm, hip + V((0, .03, 0)), (.158, .10, .118)); capsule(bm, hip + V((0, .03, 0)), chest, .132, .148, .78, 28)
        blob(bm, chest + V((0, .045, -.004)), (.168, .115, .112)); capsule(bm, V((-.145, .955 + up, chest.z + .004)), V((.145, .955 + up, chest.z + .004)), .058, .058)
        capsule(bm, neck + V((0, -.05, 0)), neck + V((0, .005, 0)), .085, .062)
        for s, a, e, h in arms: capsule(bm, a, a.lerp(e, .92), .060, .050)
    def sleeves(bm):
        for s, a, e, h in arms: capsule(bm, a.lerp(e, .9), e, .044, .043); capsule(bm, e, e.lerp(h, .86), .043, .030)
    def skin(bm):
        capsule(bm, neck + V((0, -.03, .0)), head + V((0, -.05, .012)), .054, .050)
        blob(bm, head + V((0, .022, .010)), (.073, .088, .090)); blob(bm, head + V((0, -.045, -.022)), (.056, .062, .062)); blob(bm, head + V((0, -.088, -.050)), (.026, .020, .022))
        blob(bm, head + V((0, -.012, -.090)), (.012, .022, .016)); blob(bm, head + V((0, .016, -.070)), (.050, .014, .018))
        for s in (-1, 1): blob(bm, head + V((s * .076, -.008, .012)), (.010, .027, .018))
    def hands(bm):
        for s, a, e, h in arms:
            d = (h - e).normalized(); capsule(bm, h - d * .035, h, .026, .028); blob(bm, h + d * .035, (.030, .040, .040) if abs(d.y) > .6 else (.034, .024, .046))
            capsule(bm, h + d * .055, h + d * .095, .021, .014, 1); capsule(bm, h + d * .01, h + d * .045 + V((-s * .026, .012, 0)), .012, .009)
    def hair(bm):
        blob(bm, head + V((0, .034, .016)), (.084, .094, .099)); blob(bm, head + V((0, -.022, .052)), (.068, .055, .055)); blob(bm, head + V((0, .092, -.045)), (.052, .026, .040))
    def hairline(p):
        y, z = p.y - head.y, p.z - head.z
        return y < .052 and z < -.030 or y < .004 and z < .012 or y < -.066
    def longhair(bm):
        capsule(bm, head + V((0, .02, .055)), head + V((0, -.21, .095)), .082, .060, .62, 24)
        for s in (-1, 1): capsule(bm, head + V((s * .072, .02, .012)), head + V((s * .078, -.16, .030)), .026, .020)
    def scarf(bm):
        n = 18
        for i in range(n):
            f = lambda t: neck + V((math.cos(t) * .082, .012 + .012 * math.sin(t * 2), math.sin(t) * .076 - .004))
            capsule(bm, f(i * math.tau / n), f((i + 1) * math.tau / n), .034, .034)
        z = chest.z - .128
        for s, L in ((-1, .30), (1, .24)): capsule(bm, neck + V((s * .035, -.02, -.085)), V((s * .062, neck.y - L, z)), .032, .040, .45)
    def legs(bm):
        blob(bm, hip + V((0, -.005, 0)), (.152, .088, .118))
        for s in (-1, 1):
            h = V((s * .078, .505 + up, -.01)); k = V((s * .095, .49, -.012)) if st else V((s * .112, .515, -.43)); f = V((s * .100, .10, .02)) if st else V((s * .118, .11, -.42))
            capsule(bm, h, k, .086, .060); capsule(bm, k, f, .060, .048)
    def shoes(bm):
        for s in (-1, 1):
            f = V((s * .100, .045, .03)) if st else V((s * .118, .045, -.41)); capsule(bm, f, f + V((s * .012, -.006, -.15)), .043, .036)
    parts = [(SHIRT, part(shirt, .013, 5, 560, .0075, 3.1 * pose)), (SLEEVE, part(sleeves, .009, 3, 190, .003, pose)), (SKIN, part(skin, .0075, 4, 560)), (SKIN, part(hands, .0065, 2, 230)),
             (HAIR, part(hair, .008, 3, 230, .004, 9, hairline)), (LONG, part(longhair, .010, 3, 170, .008, 5)), (SCARF, part(scarf, .010, 2, 260, .004, 7)), (LEGS, part(legs, .014, 4, 420, .006, 2 * pose)), (SHOE, part(shoes, .012, 2, 90))]
    # Oclusión: cuánto cielo ve cada vértice sin que lo tape el propio cuerpo.
    allv, allt = [], []
    for k, (p, n, t) in parts:
        if k in (LONG, SCARF): continue
        o = len(allv); allv += p; allt += [tuple(i + o for i in f) for f in t]
    tree = BVHTree.FromPolygons(allv, allt); rnd = random.Random(4)
    dirs = []
    for i in range(72):
        z = 1 - 2 * (i + .5) / 72; a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append(V((r * math.cos(a), z, r * math.sin(a))))
    P, N, C, I = [], [], [], []
    for k, (p, n, t) in parts:
        o = len(P)
        for a, b in zip(p, n):
            hit = tot = 0
            for d in dirs:
                w = d.dot(b) * (1.25 + d.y)
                if d.dot(b) <= .05: continue
                tot += w
                if tree.ray_cast(a + b * .006 + d * .004, d, .5)[0]: hit += w
            P.append(a); N.append(b); C.append((k, 1 - hit / max(tot, 1e-6)))
        I += [tuple(i + o for i in f) for f in t]
    return P, N, C, I

clean(); res = []
for pose in range(5):
    P, N, C, I = person(pose); print('postura', pose, len(P), 'vértices', len(I), 'triángulos', flush=True)
    b = lambda t, x: base64.b64encode(array(t, x).tobytes()).decode()
    res.append(dict(p=b('h', [round(c * 15000) for v in P for c in v]), n=b('b', [max(-127, min(127, round(c * 127))) for v in N for c in v]),
                    c=b('B', [x for k, a in C for x in (k, round(a * 255))]), i=b('H', [i for f in I for i in f])))
    if rest and pose in (0, 1, 2, 3, 4):
        me = bpy.data.meshes.new('x'); me.from_pydata([(v.x + pose * .85, -v.z, v.y) for v in P], [], I); me.polygons.foreach_set('use_smooth', [True] * len(I))
        at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        col = {SHIRT: (.10, .16, .5), SKIN: (.62, .38, .26), HAIR: (.05, .03, .02), LEGS: (.05, .07, .14), LONG: (.12, .06, .03), SCARF: (.45, .02, .07), SLEEVE: (.10, .16, .5), SHOE: (.3, .3, .3)}
        at.data.foreach_set('color', [x for k, a in C for x in (*[q * a for q in col[k]], 1)])
        o = bpy.data.objects.new('x', me); bpy.context.collection.objects.link(o)
        mat = bpy.data.materials.new('m'); mat.use_nodes = True; nt = mat.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'
        nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8; me.materials.append(mat)
open(out, 'w').write('// Generado por blender/6_gente.py. No editar a mano.\nexport default ' + json.dumps(res) + '\n')
if rest:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.render.resolution_x, sc.render.resolution_y = 1500, 640
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.6, .65, .75, 1); sc.world = w
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 2.5; l.rotation_euler = (.7, .3, .4); sc.collection.objects.link(l)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 4.6; sc.collection.objects.link(cam); sc.camera = cam
    for name, pos in (('a', (3.8, 6, 2.2)), ('b', (.0, -6, 2.6))):
        cam.location = pos; cam.rotation_euler = (V((1.7, 0, .95)) - V(pos)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = rest[0].replace('.png', name + '.png'); bpy.ops.render.render(write_still=True)
