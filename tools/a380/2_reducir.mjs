// Reduce la geometría bruta con meshoptimizer, repartida en hilos.
// node 2_reducir.mjs <salida> → reducido.bin / reducido.json
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';

// [error máximo en metros, tamaño mínimo de pieza suelta en metros]
const RULES = [
  [/^skin.*puertas/, 0.0035, 0.02], [/^skin/, 0.0022, 0.02], [/^(wing|cap).*(superficie|todo|mandos)/, 0.003, 0.02],
  [/^(fin|tail).*superficie/, 0.003, 0.02], [/^keel/, 0.003, 0.02], [/^trim/, 0.006, 0.03],
  [/^motor\.(gondola|carcasa)/, 0.003, 0.02], [/^motor\.fan/, 0.0025, 0.012], [/^motor/, 0.0035, 0.018],
  [/^rueda/, 0.004, 0.015], [/^(nose|wt|bt)/, 0.0035, 0.015],
  [/^seat\.F/, 0.004, 0.015], [/^seat\.C/, 0.0045, 0.018], [/^seat/, 0.0045, 0.018],
  [/^flight\.cua/, 0.007, 0.04], [/^flight/, 0.003, 0.01], [/^(main|upper)/, 0.005, 0.03], [/roof/, 0.009, 0.05], [/^hold/, 0.008, 0.05],
  [/^(body|bulk)/, 0.008, 0.05], [/estructura/, 0.009, 0.05], [/^(av|cool|power|box|water)/, 0.006, 0.035], [/^(M|U)duct/, 0.008, 0.05], [/./, 0.005, 0.03],
];
// objetos muy finos que gastaban triángulos sin que se notara: [nombre, error, mínimo]
const FINE = [
  [/Field, seams|Hinge detailing|bonding joints|Pack outlets/, 0.006, 0.05], [/bonding strips/, 0.005, 0.03],
  [/stringers|Box ribs|Cone ribs|frames, HTP/i, 0.014, 0.08], [/harness|looms/i, 0.009, 0.05],
  [/Row markers|Cross-aisle lamps/, 0.004, 0.01], [/Blade aerials/, 0.006, 0.01],
];
const LOWS = [[/^seat/, 0.02, 0.07]]; // asientos vistos de lejos

if (isMainThread) {
  const dir = process.argv[2];
  const meta = JSON.parse(fs.readFileSync(`${dir}/bruto.json`));
  const jobs = meta.objetos.flatMap((o) => {
    const f = !o.g.startsWith('motor') && FINE.find(([re]) => re.test(o.n));
    const r = f || RULES.find(([re]) => re.test(o.g));
    const l = LOWS.find(([re]) => re.test(o.g));
    return [{ ...o, err: r[1], min: r[2] }, ...(l ? [{ ...o, g: `${o.g}~lejos`, err: l[1], min: l[2] }] : [])];
  }).sort((a, b) => b.i - a.i);
  const out = []; let next = 0, live = 8;
  for (let k = 0; k < live; k++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { dir } });
    w.on('message', (r) => {
      if (r) out.push(r);
      if (next < jobs.length) w.postMessage(jobs[next++]); else { w.terminate(); if (!--live) finish(); }
    });
    w.on('error', (e) => { console.error(e); process.exit(1); });
  }
  const finish = () => {
    out.sort((a, b) => (a.g < b.g ? -1 : a.g > b.g ? 1 : a.n < b.n ? -1 : 1));
    const fd = fs.openSync(`${dir}/reducido.bin`, 'w'); let off = 0; const idx = [];
    const put = (a) => { fs.writeSync(fd, new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); const o = off; off += a.byteLength; return o; };
    const sum = {};
    for (const r of out) {
      idx.push({ g: r.g, n: r.n, v: r.m.length, i: r.x.length, p: put(r.p), q: put(r.q), m: put(r.m), x: put(r.x) });
      const s = (sum[r.g] ||= [0, 0]); s[0] += r.was / 3; s[1] += r.x.length / 3;
    }
    fs.closeSync(fd); fs.writeFileSync(`${dir}/reducido.json`, JSON.stringify(idx));
    const t = Object.entries(sum).sort((a, b) => b[1][1] - a[1][1]);
    for (const [k, [a, b]] of t) console.log(k.padEnd(24), String(a).padStart(9), String(b).padStart(8));
    console.log('TOTAL', t.reduce((s, [, v]) => s + v[1], 0));
  };
} else {
  await S.ready; S.useExperimentalFeatures = true;
  const fd = fs.openSync(`${workerData.dir}/bruto.bin`, 'r');
  const get = (T, off, n) => { const b = Buffer.alloc(n * 4); fs.readSync(fd, b, 0, n * 4, off); return new T(b.buffer, b.byteOffset, n); };
  parentPort.on('message', (o) => {
    const p = get(Float32Array, o.p, o.v * 3), q = get(Float32Array, o.q, o.v * 3), m = get(Uint32Array, o.m, o.v), x = get(Uint32Array, o.x, o.i);
    let idx = S.simplifyPrune ? S.simplifyPrune(x, p, 3, o.min) : x;
    if (idx.length) [idx] = S.simplifyWithAttributes(idx, p, 3, q, 3, [0.002 / o.err * 0.5, 0.002 / o.err * 0.5, 0.002 / o.err * 0.5], null, 0, o.err,
      ['ErrorAbsolute', 'Prune', ...(/^(body|bulk|av|cool|power|box|water|wb|bb|.duct)|estructura|cuadernas|motor.(nucleo|accesorios)/.test(o.g) ? ['Permissive'] : [])]);
    if (!idx.length) return parentPort.postMessage(null);
    idx = new Uint32Array(idx);
    const [remap, n] = S.compactMesh(idx);
    const P = new Float32Array(n * 3), Q = new Float32Array(n * 3), M = new Uint32Array(n);
    remap.forEach((r, i) => { if (r !== 0xffffffff) { P.set(p.subarray(i * 3, i * 3 + 3), r * 3); Q.set(q.subarray(i * 3, i * 3 + 3), r * 3); M[r] = m[i]; } });
    parentPort.postMessage({ g: o.g, n: o.n, was: o.i, p: P, q: Q, m: M, x: idx });
  });
  parentPort.postMessage(null);
}
