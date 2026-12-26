// Geometría completa, troceada por zonas de unos 12 m para poder descargarla por partes.
// Solo se quitan triángulos coplanares: el error máximo es de 0,2 mm (0,5 mm en lo que no se ve de cerca).
// node 2_detalle.mjs <salida> → detalle.bin / detalle.json
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';

const HIDDEN = /^(body|av|cool|power|box|water|wb|bb|[MU]duct|hold|crew)|estructura|cuadernas/;
const FLOOR = /^(main|upper)\.suelo/; // se subdivide para que recoja la sombra de los asientos
const CARPET = /Carpet and structural floor/; // el de la cabina de mando, por lo mismo
const ZONE = 12;

if (isMainThread) {
  const dir = process.argv[2];
  const meta = JSON.parse(fs.readFileSync(`${dir}/bruto.json`));
  const size = fs.statSync(`${dir}/bruto.bin`).size;
  const sab = new SharedArrayBuffer(size); const all = new Uint8Array(sab);
  { const fd = fs.openSync(`${dir}/bruto.bin`); let o = 0; const B = 1 << 28; while (o < size) o += fs.readSync(fd, all, o, Math.min(B, size - o), o); fs.closeSync(fd); }
  // caja de cada grupo y eje por el que se trocea
  const box = {};
  for (const o of meta.objetos) {
    const p = new Float32Array(sab, o.p, o.v * 3); const b = (box[o.g] ||= [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]);
    for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < b[k]) b[k] = p[i]; if (p[i] > b[k + 3]) b[k + 3] = p[i]; }
  }
  const cut = {};
  for (const [g, b] of Object.entries(box)) {
    const s = [0, 1, 2].map((k) => b[k + 3] - b[k]); const ax = s.indexOf(Math.max(...s));
    const n = /^(seat|motor|rueda)/.test(g) ? 1 : Math.max(1, Math.round(s[ax] / ZONE));
    cut[g] = { ax, n, a: b[ax], w: s[ax] / n };
  }
  const jobs = meta.objetos.map((o) => ({ ...o, cut: cut[o.g] })).sort((a, b) => b.i - a.i);
  const out = []; let next = 0, live = 9;
  for (let k = 0; k < live; k++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { sab } });
    w.on('message', (r) => {
      if (r) out.push(r);
      if (next < jobs.length) w.postMessage(jobs[next++]); else { w.terminate(); if (!--live) finish(); }
    });
    w.on('error', (e) => { console.error(e); process.exit(1); });
  }
  const finish = () => {
    out.sort((a, b) => (a.g < b.g ? -1 : a.g > b.g ? 1 : a.n < b.n ? -1 : 1));
    const fd = fs.openSync(`${dir}/detalle.bin`, 'w'); let off = 0; const idx = [];
    const put = (a) => { fs.writeSync(fd, new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); const o = off; off += a.byteLength; return o; };
    let was = 0, now = 0, nv = 0;
    for (const r of out) {
      was += r.was / 3; now += r.x.length / 3; nv += r.m.length;
      idx.push({ g: r.g, n: r.n, v: r.m.length, i: r.x.length, z: r.z, p: put(r.p), q: put(r.q), m: put(r.m), x: put(r.x), ...(r.u ? { u: put(r.u) } : {}) });
    }
    fs.closeSync(fd); fs.writeFileSync(`${dir}/detalle.json`, JSON.stringify(idx));
    console.log('triángulos', was, '→', now, 'vértices', nv);
  };
} else {
  await S.ready;
  const { sab } = workerData;
  // parte las aristas largas por la mitad; la decisión depende solo de la arista, así que no abre grietas
  function split(a, L) {
    for (let pass = 0; pass < 7; pass++) {
      const { p, q, m, x } = a; const mid = new Map(); const P = [], Q = [], M = [], X = []; let n = m.length;
      const half = (i, j) => {
        const d = Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]); if (d <= L) return -1;
        const k = i < j ? i * 16777216 + j : j * 16777216 + i; let v = mid.get(k);
        if (v === undefined) {
          v = n++; mid.set(k, v);
          const nn = [0, 1, 2].map((c) => q[i * 3 + c] + q[j * 3 + c]); const l = Math.hypot(...nn) || 1;
          for (let c = 0; c < 3; c++) { P.push((p[i * 3 + c] + p[j * 3 + c]) / 2); Q.push(nn[c] / l); }
          M.push(m[i]);
        }
        return v;
      };
      let any = false;
      for (let t = 0; t < x.length; t += 3) {
        let [i, j, k] = [x[t], x[t + 1], x[t + 2]]; let [u, v, w] = [half(i, j), half(j, k), half(k, i)];
        const c = (u >= 0) + (v >= 0) + (w >= 0);
        if (!c) { X.push(i, j, k); continue; }
        any = true;
        if (c === 3) { X.push(i, u, w, u, j, v, w, v, k, u, v, w); continue; }
        if (c === 1) { while (u < 0) [i, j, k, u, v, w] = [j, k, i, v, w, u]; X.push(i, u, k, u, j, k); continue; }
        while (w >= 0) [i, j, k, u, v, w] = [j, k, i, v, w, u];
        X.push(i, u, k, u, v, k, u, j, v);
      }
      if (!any) break;
      const cat = (A, B, T) => { const r = new T(A.length + B.length); r.set(A); r.set(B, A.length); return r; };
      a = { p: cat(p, P, Float32Array), q: cat(q, Q, Float32Array), m: cat(m, M, Uint32Array), x: new Uint32Array(X) };
    }
    return a;
  }
  parentPort.on('message', (o) => {
    let p = new Float32Array(sab.slice(o.p, o.p + o.v * 12)), q = new Float32Array(sab.slice(o.q, o.q + o.v * 12)), m = new Uint32Array(sab.slice(o.m, o.m + o.v * 4)), x = new Uint32Array(sab.slice(o.x, o.x + o.i * 4));
    const u = o.u === undefined ? null : new Float32Array(sab.slice(o.u, o.u + o.v * 8));
    if ((FLOOR.test(o.g) || CARPET.test(o.n)) && !u) ({ p, q, m, x } = split({ p, q, m, x }, 0.22));
    else if (!u) { const w = 0.05; const err = HIDDEN.test(o.g) ? 0.0005 : 0.0002; [x] = S.simplifyWithAttributes(x, p, 3, q, 3, [w, w, w], null, 0, err, ['ErrorAbsolute']); x = new Uint32Array(x); }
    if (!x.length) return parentPort.postMessage(null);
    // zonas: lo pequeño va entero, lo largo se reparte triángulo a triángulo
    const { ax, n, a, w } = o.cut; const at = (v) => Math.min(n - 1, Math.max(0, Math.floor((v - a) / w)));
    let lo = 9e9, hi = -9e9; for (const v of x) { const c = p[v * 3 + ax]; if (c < lo) lo = c; if (c > hi) hi = c; }
    const bins = Array.from({ length: n }, () => []);
    if (hi - lo < 6) bins[at((lo + hi) / 2)] = x;
    else for (let t = 0; t < x.length; t += 3) bins[at((p[x[t] * 3 + ax] + p[x[t + 1] * 3 + ax] + p[x[t + 2] * 3 + ax]) / 3)].push(x[t], x[t + 1], x[t + 2]);
    const z = []; const X = new Uint32Array(x.length); let s = 0;
    bins.forEach((b, i) => { if (b.length) { X.set(b, s); z.push([i, s, b.length]); s += b.length; } });
    const [remap, nv] = S.compactMesh(X);
    const take = (A, k, T) => { const r = new T(nv * k); remap.forEach((to, i) => { if (to !== 0xffffffff) for (let c = 0; c < k; c++) r[to * k + c] = A[i * k + c]; }); return r; };
    parentPort.postMessage({ g: o.g, n: o.n, was: o.i, z, p: take(p, 3, Float32Array), q: take(q, 3, Float32Array), m: take(m, 1, Uint32Array), x: X, ...(u ? { u: take(u, 2, Float32Array) } : {}) });
  });
  parentPort.postMessage(null);
}
