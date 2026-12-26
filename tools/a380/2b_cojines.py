"""Almohadas sueltas de Economy y Premium, para poder ponerlas solo en algunos asientos.
blender -b --factory-startup --python-exit-code 1 -P 2b_cojines.py -- <repo> <salida> → cojines.json"""
import sys, os, json, math, random
REPO, OUT = [os.path.abspath(p) for p in sys.argv[sys.argv.index('--')+1:][:2]]
sys.path.insert(0, REPO+'/src'); os.chdir(REPO)
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
import studio; studio.paint()
import seats; seats.finishes()
idx = json.load(open(OUT+'/detalle.json')); raw = np.memmap(OUT+'/detalle.bin', 'u1', 'r')
get = lambda t, o, n: np.frombuffer(raw[o:o+n*4].tobytes(), t)
random.seed(4); rays = []
while len(rays) < 96:
    v = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1)))
    if v.length > .01: rays.append(v.normalized())
out = {}
for k, ref in (('Y', 'seat.Y.507.+1.0'), ('W', 'seat.W.568.+1.0')):
    P = []; F = []
    for o in idx:
        if o['g'] != ref: continue
        b = len(P); P += get('f4', o['p'], o['v']*3).reshape(-1, 3).tolist(); F += (get('u4', o['x'], o['i']).reshape(-1, 3).astype(int)+b).tolist()
    for variant in (1, 2):
        g = seats.Parts(); seats.cushion(g, k, variant % 2); me = g.mesh('c'); me.calc_loop_triangles()
        co = [list(v.co) for v in me.vertices]; tree = BVHTree.FromPolygons(P+co, F+[[i+len(P) for i in t.vertices] for t in me.loop_triangles])
        seen = {}; p = []; q = []; m = []; x = []; s = []
        for t in me.loop_triangles:
            name = me.materials[t.material_index].name
            for vi in t.vertices:
                if (vi, name) not in seen:
                    n = me.vertices[vi].normal; c = me.vertices[vi].co; seen[vi, name] = len(m); m.append(name); p += [round(a, 5) for a in c]; q += [round(a, 3) for a in n]
                    d = [r if r.dot(n) > 0 else -r for r in rays]; w = sum(r.dot(n) for r in d)
                    s.append(round(sum(r.dot(n) for r in d if tree.ray_cast(c+n*.0015, r, .7)[0] is None)/w, 3))
                x.append(seen[vi, name])
        out[f'seat.cojin.{k}.{variant}'] = dict(p=p, q=q, m=m, x=x, s=s); print(k, variant, len(x)//3, sum(s)/len(s), sorted(set(m)))
json.dump(out, open(OUT+'/cojines.json', 'w'))
