"""Separa las superficies que coinciden: dos caras a la misma altura parpadean al mover la cámara.
Primero las planas y después las curvas. También pasa el remate de las repisas a su pared.
python3 1b_capas.py <salida> [ver] — modifica bruto.bin y bruto.json; con «ver» solo enumera las planas."""
import json, re, sys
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

# ---- superficies curvas o inclinadas -------------------------------------------
# Se reparten puntos por los triángulos y se busca, junto a cada uno, otra
# superficie paralela y pegada. Un parche son las caras que comparten vértice.
if not VER:
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    from scipy.spatial import cKDTree
    PASO = .022
    spaces = defaultdict(list)
    for i, o in enumerate(idx): spaces[o['g'] if o['g'].startswith(('seat', 'motor', 'rueda')) else re.sub(r'[LR]?\..*', '', o['g']) if o['g'].startswith(('wing', 'fin', 'tail')) else ''].append(i)
    def curvas(objs):
        T, Q, I, PA, area, own = [], [], [], [], [], []; k = 0
        for i in objs:
            o = idx[i]; p = np.array(view('f4', o['p'], o['v']*3)).reshape(-1, 3).astype('f8'); x = np.array(view('u4', o['x'], o['i'])).reshape(-1, 3).astype('i8')
            n, L = connected_components(coo_matrix((np.ones(len(x)*2, 'i1'), (np.r_[x[:, 0], x[:, 1]], np.r_[x[:, 1], x[:, 2]])), (o['v'],)*2), directed=False)
            t = p[x]; c = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); A = np.linalg.norm(c, axis=1)/2; lab = L[x[:, 0]]
            area.append(np.bincount(lab, A, n)); own.append(np.stack([np.full(n, i), np.arange(n)], 1)); ok = A > 3e-6
            q = np.array(view('f4', o['q'], o['v']*3)).reshape(-1, 3)[x[:, 0]]; c = c/np.maximum(2*A, 1e-12)[:, None]; c *= np.where((c*q).sum(1) < 0, -1, 1)[:, None]
            T.append(t[ok]); Q.append(c[ok]); PA.append(lab[ok]+k); I.append(A[ok]); k += n
        T, Q, PA, A = map(np.concatenate, (T, Q, PA, I)); area = np.concatenate(area); own = np.concatenate(own)
        n = np.clip(np.ceil(A/PASO**2), 1, 4000).astype(int); r = np.repeat(np.arange(len(T)), n); j = np.arange(len(r))-np.repeat(np.cumsum(n)-n, n)
        u, v = (.5+j*.7548776662) % 1, (.5+j*.5698402910) % 1; f = u+v > 1; u, v = np.where(f, 1-u, u), np.where(f, 1-v, v); one = n[r] == 1; u[one] = v[one] = 1/3
        S = T[r, 0]+u[:, None]*(T[r, 1]-T[r, 0])+v[:, None]*(T[r, 2]-T[r, 0])
        tree = cKDTree(S, balanced_tree=False, compact_nodes=False); hits = defaultdict(float); above = defaultdict(list)
        for a in range(0, len(S), 400000):
            s = S[a:a+400000]; rs = r[a:a+400000]; _, nb = tree.query(s, k=20, distance_upper_bound=PASO*1.8, workers=-1)
            for c in range(20):
                h = np.where(nb[:, c] < len(S))[0]; b = r[nb[h, c]]; e = rs[h]
                m = (PA[b] != PA[e]) & ((Q[b]*Q[e]).sum(1) > .995); h, b, e = h[m], b[m], e[m]
                d = ((s[h]-T[b, 0])*Q[b]).sum(1); m = np.abs(d) < CERCA; h, b, e, d = h[m], b[m], e[m], d[m]
                # ¿cae dentro del otro triángulo?
                w = s[h]; side = np.stack([(np.cross(T[b, (q+1) % 3]-T[b, q], w-T[b, q])*Q[b]).sum(1) for q in range(3)], 1); m = (side > 1e-9).all(1) | (side < -1e-9).all(1)
                for x, y, z, g in zip(PA[e[m]].tolist(), PA[b[m]].tolist(), d[m].tolist(), (A[e[m]]/n[e[m]]).tolist()): hits[(x, y)] += g; above[(x, y)].append(z)
        over = defaultdict(dict)
        for (x, y), g in hits.items():
            if max(g, hits.get((y, x), 0)) < 4e-5: continue
            lo, hi = (x, y) if (area[x], -x) < (area[y], -y) else (y, x)
            z = above.get((lo, hi)) or [-v for v in above[(hi, lo)]]; over[lo][hi] = float(np.mean(z))
        nivel = {}
        for d in sorted(over, key=lambda d: (-area[d], d)):
            nivel[d] = -1 if all(z > 3e-5 for z in over[d].values()) else 1+max(max(0, nivel.get(k, 0)) for k in over[d])
        byobj = defaultdict(list)
        for d, l in nivel.items(): byobj[own[d, 0]].append((own[d, 1], l))
        for i, l in byobj.items():
            o = idx[i]; x = np.array(view('u4', o['x'], o['i'])).reshape(-1, 3); _, L = connected_components(coo_matrix((np.ones(len(x)*2, 'i1'), (np.r_[x[:, 0], x[:, 1]], np.r_[x[:, 1], x[:, 2]])), (o['v'],)*2), directed=False)
            move = np.zeros(L.max()+1, 'f4')
            for c, n_ in l: move[c] = n_
            p = view('f4', o['p'], o['v']*3); p -= (np.array(view('f4', o['q'], o['v']*3)).reshape(-1, 3)*(move[L]*HUECO)[:, None]).ravel().astype('f4')
        return len(S), len(nivel), sum(hits.values())
    for sp, objs in sorted(spaces.items()):
        for vuelta in range(3):
            a, b, c = curvas(objs); print(sp or 'avión', 'vuelta', vuelta+1, a, 'puntos', b, 'parches', round(c, 3), 'm²', flush=True)
            if b < 5: break
    raw.flush()

# ---- repisas ---------------------------------------------------------------------
# El remate de arriba está en el objeto de los zócalos, que es parte del suelo: al
# quitar la pared para elegir asiento se quedaba flotando a lo largo de la cabina.
if not VER:
    extra = []; end = len(raw)
    for o in list(idx):
        m = re.match(r'([MU])([LR]) • Lower air returns & sills', o['n'])
        if not m or not o['g'].endswith('.suelo'): continue
        z = np.array(view('f4', o['p'], o['v']*3)).reshape(-1, 3)[:, 2]; x = np.array(view('u4', o['x'], o['i'])).reshape(-1, 3)
        up = z[x].min(1) > z.min()+.9
        if not up.any(): continue
        a, b = x[up].ravel().astype('u4'), x[~up].ravel().astype('u4')
        idx.append(dict(o, g='trim'+m[2]+'.todo', n=o['n']+' (remate)', i=len(a), x=end)); extra.append(a.tobytes()); end += a.nbytes
        view('u4', o['x'], len(b))[:] = b; o['i'] = len(b); print('remate', o['n'], len(a)//3, 'triángulos')
    raw.flush()
    with open(D+'/bruto.bin', 'ab') as f: f.write(b''.join(extra))
    json.dump(meta, open(D+'/bruto.json', 'w'), ensure_ascii=False)
