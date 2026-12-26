"""Separa las superficies que coinciden: dos caras a la misma altura parpadean al mover la cámara.
python3 1b_capas.py <salida> [ver] — modifica bruto.bin; con «ver» solo las enumera."""
import json, sys
from collections import defaultdict
import numpy as np
D = sys.argv[1]; VER = 'ver' in sys.argv
CERCA, HUECO, CELDA = .0004, .0015, .03
meta = json.load(open(D+'/bruto.json')); idx = meta['objetos']; pal = meta['paleta']
raw = np.memmap(D+'/bruto.bin', 'u1', 'r' if VER else 'r+')
def view(t, o, n): return raw[o:o+n*4].view(t)

# caras alineadas con un eje, agrupadas en parches: mismo objeto, mismo plano y vértices compartidos
planes = defaultdict(list); patches = []
for i, o in enumerate(idx):
    p = np.array(view('f4', o['p'], o['v']*3)).reshape(-1, 3).astype('f8'); x = np.array(view('u4', o['x'], o['i'])).reshape(-1, 3)
    q = np.array(view('f4', o['q'], o['v']*3)).reshape(-1, 3); m = np.array(view('u4', o['m'], o['v']))
    t = p[x]; n = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); A = np.linalg.norm(n, axis=1)/2; ax = np.abs(n).argmax(1)
    r = np.arange(len(x)); ok = (A > 1e-4) & (np.abs(n[r, ax]) > 1.9998*A) # más de 1 cm²
    if not ok.any(): continue
    x, t, A, ax = x[ok], t[ok], A[ok], ax[ok]; r = np.arange(len(x))
    s = np.sign(q[x[:, 0], ax]).astype(int); z = t[r, 0, ax]
    # el objeto suelda por posición, normal y material, así que compartir vértice basta
    parent = {}
    def find(a):
        while parent.setdefault(a, a) != a: parent[a] = parent[parent[a]]; a = parent[a]
        return a
    for a, b, c in x.tolist(): parent[find(a)] = find(b); parent[find(c)] = find(b)
    G = defaultdict(list)
    for k in range(len(x)): G[(find(int(x[k, 0])), int(ax[k]), int(s[k]), round(z[k]/2e-5))].append(k)
    space = o['g'] if o['g'].startswith(('seat', 'motor', 'rueda')) else ''
    for (_, a, sg, _), ks in G.items():
        area = A[ks].sum()
        if area < 1e-3: continue
        d = len(patches); patches.append(dict(o=i, m=int(m[x[ks[0], 0]]), a=a, s=sg, z=float(z[ks[0]]), t=np.delete(t[ks], a, 2), v=np.unique(x[ks]), area=float(area)))
        b = int(np.floor(z[ks[0]]/CERCA))
        planes[(space, a, sg, b)].append(d)
def raster(P):
    if 'c' in P: return P['c']
    out = set()
    for q in P['t']:
        lo = np.floor(q.min(0)/CELDA).astype(int); hi = np.ceil(q.max(0)/CELDA).astype(int)
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]+1), np.arange(lo[1], hi[1]+1)); c = np.stack([X.ravel(), Y.ravel()], 1); w = c*CELDA+.0071
        e = np.stack([(q[(k+1) % 3, 0]-q[k, 0])*(w[:, 1]-q[k, 1])-(q[(k+1) % 3, 1]-q[k, 1])*(w[:, 0]-q[k, 0]) for k in range(3)], 1)
        out.update(map(tuple, c[(e > 1e-9).all(1) | (e < -1e-9).all(1)].tolist()))
    P['c'] = out; return out
pairs = []
for (sp, a, sg, b), l in planes.items():
    near = l+planes.get((sp, a, sg, b+1), []); lo = [patches[d]['t'].min((0, 1)) for d in near]; hi = [patches[d]['t'].max((0, 1)) for d in near]
    if len(near) < 2: continue
    lo = np.array(lo); hi = np.array(hi)
    for i in range(len(l)):
        for j in np.where(((lo[i] < hi-.003) & (hi[i] > lo+.003)).all(1))[0]:
            if j <= i: continue
            P, Q = patches[near[i]], patches[near[j]]
            if abs(P['z']-Q['z']) > CERCA: continue
            c = len(raster(P) & raster(Q))*CELDA**2
            if c > .0025: pairs.append((c, near[i], near[j]))
pairs.sort(reverse=True)
print(len(patches), 'parches', len(pairs), 'pares', round(sum(p[0] for p in pairs), 1), 'm²')
if VER:
    R = defaultdict(lambda: [0, 0, 0])
    for c, i, j in pairs:
        P, Q = patches[i], patches[j]
        if P['area'] < Q['area']: P, Q = Q, P
        k = (idx[P['o']]['g'], idx[P['o']]['n'][:44], pal[P['m']]['n'][:26], idx[Q['o']]['g'], idx[Q['o']]['n'][:44], pal[Q['m']]['n'][:26], 'xyz'[P['a']], P['s'])
        R[k][0] += c; R[k][1] += 1; R[k][2] = (Q['z']-P['z'])*P['s']*1000
    for k, r in sorted(R.items(), key=lambda t: -t[1][0])[:70]: print(f"{r[0]:.2f} m² ×{r[1]} {r[2]:+.2f}mm {k[6]}{k[7]:+d} | {k[0]} «{k[1]}» {k[2]} ↔ {k[3] if k[3]!=k[0] else '='} «{k[4] if k[4]!=k[1] else '='}» {k[5]}")
else:
    # la mayor se queda; la otra se hunde 1,5 mm (o sobresale, si ya asomaba). Varias capas, varios escalones
    over = defaultdict(list)
    for _, i, j in pairs:
        if (patches[i]['area'], -i) < (patches[j]['area'], -j): i, j = j, i
        over[j].append(i)
    nivel = {}
    for d in sorted(over, key=lambda d: (-patches[d]['area'], d)):
        P = patches[d]; out = all((P['z']-patches[k]['z'])*P['s'] > 3e-5 for k in over[d])
        nivel[d] = -1 if out else 1+max(max(0, nivel.get(k, 0)) for k in over[d])
        o = idx[P['o']]; v = view('f4', o['p'], o['v']*3); v[P['v']*3+P['a']] -= np.float32(P['s']*nivel[d]*HUECO)
    raw.flush(); print('separados', len(nivel), 'parches')
