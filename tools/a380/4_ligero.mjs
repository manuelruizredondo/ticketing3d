// Versión ligera: es lo primero que se descarga y lo que se ve de lejos.
// Parte del detalle, zona a zona y sin mover los bordes, para que ambas encajen.
// node 4_ligero.mjs <salida> → ligero.bin / ligero.json
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';

// [error máximo en metros, tamaño mínimo de pieza suelta en metros]
const RULES = [
  [/^skin.*puertas/, 0.0035, 0.02], [/^skin/, 0.0022, 0.02], [/^(wing|cap).*(superficie|todo|mandos)/, 0.002, 0.02],
  [/^(fin|tail).*superficie/, 0.002, 0.02], [/^keel/, 0.002, 0.02], [/^trim/, 0.005, 0.03],
  [/^motor\.(gondola|carcasa)/, 0.002, 0.015], [/^motor\.fan/, 0.002, 0.01], [/^motor/, 0.0035, 0.018],
  [/^rueda/, 0.003, 0.015], [/^(nose|wt|bt)/, 0.003, 0.015],
  [/^seat/, 0.0045, 0.018],
  [/^flight\.cua/, 0.007, 0.04], [/^flight/, 0.003, 0.01], [/^(main|upper)/, 0.005, 0.03], [/roof/, 0.009, 0.05], [/^hold/, 0.009, 0.05],
  [/^(body|bulk)/, 0.009, 0.05], [/estructura/, 0.01, 0.05], [/^(av|cool|power|box|water)/, 0.007, 0.035], [/^(M|U)duct/, 0.009, 0.05], [/./, 0.005, 0.03],
];
// objetos muy finos que gastaban triángulos sin que se notara: [nombre, error, mínimo]
const FINE = [
  [/Field, seams|Hinge detailing|bonding joints|Pack outlets/, 0.006, 0.05], [/bonding strips/, 0.005, 0.03],
  [/stringers|Box ribs|Cone ribs|frames, HTP/i, 0.014, 0.08], [/harness|looms/i, 0.01, 0.05],
  [/Row markers|Cross-aisle lamps/, 0.004, 0.01], [/Blade aerials/, 0.006, 0.01],
];

if (isMainThread) {
  const dir = process.argv[2];
  const meta = JSON.parse(fs.readFileSync(`${dir}/detalle.json`));
  const shades = fs.readdirSync(dir).filter((f) => /^ao\d+\.bin$/.test(f)).map((f) => { const b = fs.readFileSync(`${dir}/${f}`); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); });
  const ao = new Float32Array(new SharedArrayBuffer(shades[0].length * 4));
  for (const s of shades) for (let i = 0; i < ao.length; i++) ao[i] += s[i];
  fs.writeFileSync(`${dir}/ao.bin`, Buffer.from(ao.buffer));
  let a = 0;
  const jobs = meta.flatMap((o) => {
    const f = !o.g.startsWith('motor') && FINE.find(([re]) => re.test(o.n));
    const r = f || RULES.find(([re]) => re.test(o.g));
    const j = { ...o, a, err: r[1], min: r[2] }; a += o.v;
    if (/suelo/.test(o.g)) return [j, { ...j, g: `${o.g}~detalle`, err: 0.0004 }]; // el suelo se subdividió para el sombreado: se quita lo que no aporta
    return /^seat/.test(o.g) ? [j, { ...j, g: `${o.g}~lejos`, err: 0.02, min: 0.07 }] : [j]; // asientos vistos de lejos
  }).sort((p, q) => q.i - p.i);
  const out = []; let next = 0, live = 9;
  for (let k = 0; k < live; k++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { dir, ao: ao.buffer } });
    w.on('message', (r) => {
      if (r) out.push(r);
      if (next < jobs.length) w.postMessage(jobs[next++]); else { w.terminate(); if (!--live) finish(); }
    });
    w.on('error', (e) => { console.error(e); process.exit(1); });
  }
  const finish = () => {
    out.sort((a, b) => (a.g < b.g ? -1 : a.g > b.g ? 1 : a.n < b.n ? -1 : 1));
    const fd = fs.openSync(`${dir}/ligero.bin`, 'w'); let off = 0; const idx = []; const sum = {};
    const put = (a) => { fs.writeSync(fd, new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); const o = off; off += a.byteLength; return o; };
    for (const r of out) {
      idx.push({ g: r.g, n: r.n, v: r.m.length, i: r.x.length, z: r.z, p: put(r.p), q: put(r.q), m: put(r.m), s: put(r.s), x: put(r.x), ...(r.u ? { u: put(r.u) } : {}) });
      const s = (sum[r.g.replace(/\.[+-]?\d.*?(~|$)/, '$1')] ||= [0, 0]); s[0] += r.was / 3; s[1] += r.x.length / 3;
    }
    fs.closeSync(fd); fs.writeFileSync(`${dir}/ligero.json`, JSON.stringify(idx));
    const t = Object.entries(sum).sort((a, b) => b[1][1] - a[1][1]);
    for (const [k, [a, b]] of t.slice(0, 24)) console.log(k.padEnd(24), String(a).padStart(9), String(b).padStart(8));
    console.log('TOTAL', t.reduce((s, [, v]) => s + v[1], 0));
  };
} else {
  await S.ready; S.useExperimentalFeatures = true;
  const fd = fs.openSync(`${workerData.dir}/detalle.bin`, 'r');
  const get = (T, off, n) => { const b = new ArrayBuffer(n * 4); fs.readSync(fd, new Uint8Array(b), 0, n * 4, off); return new T(b); };
  parentPort.on('message', (o) => {
    const p = get(Float32Array, o.p, o.v * 3), q = get(Float32Array, o.q, o.v * 3), m = get(Uint32Array, o.m, o.v), x = get(Uint32Array, o.x, o.i), u = o.u === undefined ? null : get(Float32Array, o.u, o.v * 2);
    const s = new Float32Array(new Float32Array(workerData.ao, o.a * 4, o.v));
    // vértices en la frontera entre dos zonas: quietos
    let lock = null;
    if (o.z.length > 1) {
      const seen = new Map(); lock = new Uint8Array(o.v); const key = (v) => `${p[v * 3]},${p[v * 3 + 1]},${p[v * 3 + 2]}`; const border = new Set();
      for (const [z, a, n] of o.z) for (let i = a; i < a + n; i++) { const k = key(x[i]); const was = seen.get(k); if (was === undefined) seen.set(k, z); else if (was !== z) border.add(k); }
      if (border.size) for (let v = 0; v < o.v; v++) if (border.has(key(v))) lock[v] = 1;
    }
    const K = u ? 6 : 4; const attr = new Float32Array(o.v * K);
    for (let i = 0; i < o.v; i++) { attr.set(q.subarray(i * 3, i * 3 + 3), i * K); attr[i * K + 3] = s[i]; if (u) { attr[i * K + 4] = u[i * 2]; attr[i * K + 5] = u[i * 2 + 1]; } }
    const fine = /~detalle/.test(o.g); const w = fine ? 0.05 : 0.001 / o.err; const shade = fine ? 0.01 : (/suelo/.test(o.g) ? 0.0015 : 0.0005) / o.err;
    const z = [], X = []; let off = 0;
    for (const [k, a, n] of o.z) {
      let idx = x.slice(a, a + n);
      if (!lock && !fine) idx = S.simplifyPrune(idx, p, 3, o.min);
      if (idx.length) [idx] = S.simplifyWithAttributes(idx, p, 3, attr, K, [w, w, w, shade, ...(u ? [0.3, 0.3] : [])], lock, 0, o.err,
        ['ErrorAbsolute', ...(fine ? [] : ['Prune']), ...(/^(body|bulk|av|cool|power|box|water|wb|bb|.duct)|estructura|cuadernas|motor.(nucleo|accesorios)/.test(o.g) ? ['Permissive'] : [])]);
      if (idx.length) { X.push(idx); z.push([k, off, idx.length]); off += idx.length; }
    }
    if (!off) return parentPort.postMessage(null);
    const all = new Uint32Array(off); off = 0; for (const i of X) { all.set(i, off); off += i.length; }
    const [remap, nv] = S.compactMesh(all);
    const take = (A, k, T) => { const r = new T(nv * k); remap.forEach((to, i) => { if (to !== 0xffffffff) for (let c = 0; c < k; c++) r[to * k + c] = A[i * k + c]; }); return r; };
    parentPort.postMessage({ g: o.g, n: o.n, was: o.i, z, p: take(p, 3, Float32Array), q: take(q, 3, Float32Array), m: take(m, 1, Uint32Array), s: take(s, 1, Float32Array), x: all, ...(u ? { u: take(u, 2, Float32Array) } : {}) });
  });
  parentPort.postMessage(null);
}
