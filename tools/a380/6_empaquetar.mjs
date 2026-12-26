// Empaqueta en GLB (meshopt + cuantización). node 6_empaquetar.mjs <salida> <destino>
//   exterior, cabina, sistemas .glb  → versión ligera de todo el avión
//   detalle/<paquete>.glb            → geometría completa, por conjuntos y zonas
import fs from 'node:fs';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { services, lights } from './servicios.mjs';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const [dir, dest] = process.argv.slice(2);
fs.rmSync(`${dest}/detalle`, { recursive: true, force: true }); fs.mkdirSync(`${dest}/detalle`, { recursive: true });
const meta = JSON.parse(fs.readFileSync(`${dir}/bruto.json`));
const arte = JSON.parse(fs.readFileSync(`${dest}/arte.json`));
const N = meta.paleta.length;
const FILES = {
  exterior: /^(skin|cap|keel|exh|pylon|nose|wt|bt|rueda|aerial|trim|motor\.(gondola|fan|carcasa)|(wing|fin|tail).*\.(superficie|mandos))/,
  cabina: /^(main|upper|Mroof|Uroof|flight\.(todo|forro)|stairs|spiral|seat|pilot|bulk|hold|crew|CCroof|LD)/,
  sistemas: /./,
};
// qué se descarga junto cuando la cámara se acerca
const PACKS = [
  [/^seat\.cojin/, () => 'cojines'], [/^seat\.(\w)/, (m) => `butaca-${m[1]}`], [/^motor\.(gondola|fan|carcasa)/, () => 'motor'], [/^motor/, () => 'motor-dentro'],
  [/^(skin|cap|keel|aerial|exh)/, (m, z) => `piel-${z}`], [/^(wing.)\.(superficie|mandos)/, (m, z) => `${m[1]}-${z}`], [/^pylon/, () => 'motor'],
  [/^(fin|tail.)\.superficie/, () => 'cola'], [/^(nose|wt|bt|rueda)/, () => 'tren'], [/^trim/, (m, z) => `forro-${z}`],
  [/^(main|Mroof|LDpanels)/, (m, z) => `principal-${z}`], [/^(upper|Uroof)/, (m, z) => `superior-${z}`], [/^(stairs|spiral|bulk|CCroof)/, () => 'escaleras'],
  [/^(flight|pilot)/, () => 'mando'], [/^(crew|LDroof)/, () => 'descanso'], [/^hold/, (m, z) => `bodega-${z}`],
  [/^(wing.|fin|tail.)\.estructura/, (m, z) => `estructura-${m[1]}-${z}`], [/^(.)duct/, (m, z) => `aire-${m[1]}-${z}`], [/^(body.)/, (m, z) => `cuadernas-${m[1]}-${z}`], [/^(\w+)/, (m) => `equipo-${m[1]}`],
];
// juntas y remaches de la chapa: de lejos miden menos de un píxel y parpadean,
// así que van en una malla aparte que solo se muestra de cerca
const SEAMED = /^(skin|cap|keel|pylon|motor\.gondola|(wing|fin|tail).*\.(superficie|mandos))/;
const SEAM = /^(Skin joints|Skin lap|Flush fasteners|Marking • Placard grey|Airframe • Blue access panel|A380 • (Joint|Seam|Rivet).*)$/;
const SMALL = /^(cap|fin|tail)/, SMALLS = /^(Anodised titanium|Deep recess)$/; // en alas y cola, además, los herrajes sueltos
const id = (n) => { const i = meta.paleta.findIndex((p) => p.n === n); if (i < 0) throw new Error(n); return i; };
const LUZ = id('Cabin • Lightboxes');
const tileOf = meta.paleta.map((p, i) => (i === LUZ ? 'luz' : p.a && (arte.material.find(([k]) => p.n.includes(k)) || [])[1]));
const kind = meta.paleta.map((p, i) => (p.g ? 1 : tileOf[i] ? 3 : SEAM.test(p.n) ? 2 : 0));
const LAYERS = ['', '!cristal', '!junta', '!arte'];
// forros que taparían el interior: van aparte para poder quitarlos al elegir la parte
const LINING = [['flight', /pressure shell return|Crown header|Aft trim|Flat lockers/], ['pilot', /crown vault|shoulder lining|return and lockers/]];
const retag = (o) => { const l = LINING.find(([k, re]) => o.g === `${k}.todo` && re.test(o.n)); if (l) o.g = `${l[0]}.forro`; return o; };
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function write(path, groups, bits, get) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)); const buf = doc.createBuffer(); const scene = doc.createScene(); let tris = 0;
  for (const [name, parts] of Object.entries(groups)) {
    const g = name.split('@')[0]; const seamed = SEAMED.test(g);
    for (const layer of [0, 1, 2, 3]) {
      const P = [], Q = [], U = [], A = [], X = []; let n = 0;
      for (const [o, start, count] of parts) {
        const { p, q, m, x, s, u, tile: own } = get(o); const map = new Map();
        for (let t = start; t < start + count; t += 3) {
          const c = m[x[t]]; const layerOf = SMALL.test(g) && SMALLS.test(meta.paleta[c].n) ? 2 : kind[c];
          if ((layerOf === 2 && !seamed ? 0 : layerOf) !== layer) continue;
          let tile = null;
          if (layer === 3) { // la tarjeta va de pie o tumbada según el hueco
            const [a, b, d] = [x[t], x[t + 1], x[t + 2]].map((v) => [p[v * 3 + 1], p[v * 3 + 2]]); const w = Math.max(a[0], b[0], d[0]) - Math.min(a[0], b[0], d[0]), h = Math.max(a[1], b[1], d[1]) - Math.min(a[1], b[1], d[1]);
            tile = arte.tiles[tileOf[c] === 'luz' ? own[x[t]] : tileOf[c] === 'tarjeta' ? (w > h ? 'tarjetaA' : 'tarjetaV') : tileOf[c]];
          }
          for (let k = 0; k < 3; k++) {
            const v = x[t + k]; let i = map.get(v);
            if (i === undefined) {
              map.set(v, i = n++);
              // X hacia la cola, Y estribor, Z arriba → three.js: X cola, Y arriba, Z babor
              P.push(p[v * 3], p[v * 3 + 2], -p[v * 3 + 1]); Q.push(q[v * 3], q[v * 3 + 2], -q[v * 3 + 1]);
              U.push((m[v] + 0.5) / N, layer === 2 ? 1 : Math.min(1, Math.max(0, s[v])));
              if (tile) A.push(tile[0] + u[v * 2] * tile[2], 1 - tile[1] - u[v * 2 + 1] * tile[3]);
            }
            X.push(i);
          }
        }
      }
      if (!X.length) continue; tris += X.length / 3;
      const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
      const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(Q)))
        .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(U))).setIndices(acc('SCALAR', new Uint32Array(X)));
      if (A.length) prim.setAttribute('TEXCOORD_1', acc('VEC2', new Float32Array(A)));
      const k = name + LAYERS[layer];
      scene.addChild(doc.createNode(k).setExtras({ k }).setMesh(doc.createMesh(k).addPrimitive(prim)));
    }
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: bits, quantizeNormal: 8, quantizeTexcoord: 16 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(path, doc);
  return [tris, fs.statSync(path).size];
}
const reader = (name, shade) => {
  const fd = fs.openSync(`${dir}/${name}.bin`); const cache = new Map();
  const at = (f, T, o, n) => { const b = new ArrayBuffer(n * 4); fs.readSync(f, new Uint8Array(b), 0, n * 4, o); return new T(b); };
  return (o) => {
    if (!cache.has(o)) {
      if (cache.size > 40) cache.clear();
      cache.set(o, { p: at(fd, Float32Array, o.p, o.v * 3), q: at(fd, Float32Array, o.q, o.v * 3), m: at(fd, Uint32Array, o.m, o.v), x: at(fd, Uint32Array, o.x, o.i), u: o.u === undefined ? null : at(fd, Float32Array, o.u, o.v * 2), s: shade ? at(shade, Float32Array, o.a * 4, o.v) : at(fd, Float32Array, o.s, o.v) });
    }
    return cache.get(o);
  };
};
// panel de servicios nuevo y dibujo de los rótulos; `plazas` sale del original
const plazas = Object.fromEntries(meta.objetos.filter((o) => /Services/.test(o.n)).map((o) => [o.n, Math.round((o.i - 1266) / 3276)]));
const thin = (p, x) => new Uint32Array(MeshoptSimplifier.simplify(x, p, 3, 0, 0.003, ['ErrorAbsolute', 'Prune'])[0]);
const made = new Map(), models = {};
const dressed = (read, fino) => (o) => {
  if (o.data) return o.data;
  const panel = /Services/.test(o.n);
  if (!panel && !/lamps|entry & status/.test(o.n)) return read(o);
  if (made.has(o)) return made.get(o);
  let r = read(o);
  if (panel) { r = services(r, plazas[o.n], fino, id, models, thin); r.tile = Object.fromEntries([...r.m.keys()].filter((i) => r.m[i] === LUZ).map((i) => [i, 'avisos'])); }
  else { const l = lights(r, LUZ); if (l) r = { ...r, ...l }; }
  made.set(o, r); return r;
};
const count = (o, fino) => (/Services/.test(o.n) ? services({ p: [0, 0, 0], q: [], m: [], s: [] }, plazas[o.n], fino, id, models, thin).x.length : 0);
const resize = (o, fino) => { const n = count(o, fino); return n ? { ...o, z: [[o.z[0][0], 0, n]] } : o; };
// almohadas
const cushions = Object.entries(JSON.parse(fs.readFileSync(`${dir}/cojines.json`))).map(([g, c]) => ({ g, n: 'Almohada', c: { p: Float32Array.from(c.p), q: Float32Array.from(c.q), m: Uint32Array.from(c.m.map(id)), s: Float32Array.from(c.s), x: Uint32Array.from(c.x) } }));
const cushion = (err) => cushions.map(({ g, n, c }) => { const x = err ? new Uint32Array(MeshoptSimplifier.simplify(c.x, c.p, 3, 0, err, ['ErrorAbsolute'])[0]) : c.x; return { g, n, z: [[0, 0, x.length]], data: { ...c, x, u: null } }; });
const zoned = (g, z) => (/^(seat|motor|rueda)/.test(g) ? g : `${g}@${z}`);

// ligera
const light = JSON.parse(fs.readFileSync(`${dir}/ligero.json`)).map(retag).map((o) => resize(o, false)).concat(cushion(0.004));
const read = dressed(reader('ligero'), false);
const packs = Object.fromEntries(Object.keys(FILES).map((k) => [k, {}]));
for (const o of light) if (!/~detalle/.test(o.g)) for (const [z, a, n] of o.z) (packs[Object.keys(FILES).find((k) => FILES[k].test(o.g))][zoned(o.g, z)] ||= []).push([o, a, n]);
for (const [f, groups] of Object.entries(packs)) { const [t, b] = await write(`${dest}/${f}.glb`, groups, f === 'sistemas' ? 14 : 16, read); console.log(f, t, 'triángulos', (b / 1e6).toFixed(2), 'MB'); }

// completa
let full = JSON.parse(fs.readFileSync(`${dir}/detalle.json`)).map(retag);
let a = 0; for (const o of full) { o.a = a; a += o.v; }
full = full.map((o) => resize(o, true)).concat(cushion(0));
const readFull = dressed(reader('detalle', fs.openSync(`${dir}/ao.bin`)), true);
const bundles = {};
const floors = light.filter((o) => /~detalle/.test(o.g)).map((o) => ({ ...o, g: o.g.replace('~detalle', '') }));
for (const o of [...full.filter((o) => !/suelo/.test(o.g)), ...floors]) for (const [z, s, n] of o.z) {
  const [re, name] = PACKS.find(([r]) => r.test(o.g)); ((bundles[name(re.exec(o.g), z)] ||= {})[zoned(o.g, z)] ||= []).push([o, s, n]);
}
const detalle = {}; let T = 0, B = 0; const big = [];
for (const [name, groups] of Object.entries(bundles)) {
  const [t, b] = await write(`${dest}/detalle/${name}.glb`, groups, 16, (o) => (o.a === undefined && !o.data ? read(o) : readFull(o))); T += t; B += b; big.push([name, t, b]);
  detalle[name] = Object.keys(groups);
}
big.sort((p, q) => q[2] - p[2]); console.log(big.slice(0, 14).map(([n, t, b]) => `${n} ${(t / 1e3) | 0}k ${(b / 1e6).toFixed(1)}MB`).join('\n'));
console.log('detalle', big.length, 'archivos', T, 'triángulos', (B / 1e6).toFixed(1), 'MB');

// colores retocados tras compararlos con la referencia: paños gris claro, azul marino vivo, arce pálido…
const RETOQUE = {
  'Graphite • economy jacquard': '8c929d', 'Basalt • premium jacquard': '868d99', 'Silver fog • business wool': '989aa5', 'Aubergine • First wool': '867a81', 'Espresso nappa': '796b6e',
  'Atlantic blue • woven bolster': '33456f', 'Saffron headrest gussets': 'f7bd55', 'Moonstone • ABS': 'cfcbc4', 'Warm stone • privacy partition': 'cbbdb2', 'Birdseye maple': 'dcbf9e',
  'Champagne alloy': 'dfc7a0', 'Smoke sateen': 'b9bac3', 'Economy • antimacassar': '6b7280', 'Premium Economy • antimacassar': '6b7280', 'Cognac leather': 'a8643c', 'Light alloy • satin': 'bcc3cc', 'Baccara petals': 'c4202f', 'Olive foliage': '3f7a3c',
};
const linear = (h) => [0, 2, 4].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return +(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(4); });
for (const p of meta.paleta) {
  const k = p.n.startsWith('Cabin | ') && RETOQUE[p.n.slice(8)]; if (k) p.c = linear(k);
  if (p.n === 'Cabin • Fresh blue') p.e = 0.35; // la tecla de llamada, encendida
  if (p.n === 'Cabin • Lightboxes') p.e = 0.75;
  if (p.n === 'Cabin • Panel moulding joint') p.c = linear('aaa9a5'); // juntas de un píxel: con menos contraste no se ven a trazos
}

// acabados: 1 paño, 2 moqueta, 3 cuero, 4 madera, 5 plástico y pintura de cabina, 6 metal cepillado, 8 arce de First, con la veta tumbada
const FINISH = [[/Birdseye/, 8], [/jacquard|wool$|First wool|woven bolster|jersey|fleece|FD · wool|Upholstery cord|Heather$/i, 1], [/• Wool •|carpet/i, 2], [/leather|nappa|elastomer|FD · leather/i, 3], [/maple|ash veneer|Golden oak|pear veneer|Birdseye/i, 4],
  [/antimacassar|ticking|sateen|webbing|Webbing|curtain|linen|cotton|percale|napery|restraints|felt|Tarpaulin|thread/i, 7], [/Brushed|Brightwork|Bead blasted|Spun|alloy|nickel|retainers|extruded/i, 6], [/^(Cabin|LD|Lav|Galley|FD)\b/, 5]];
// matriz por columnas en los ejes de three.js
const conv = (m) => { const C = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]; const at = (r, c) => m[c * 4 + r]; const R = [];
  const Ci = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) { let s = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += C[r][i] * at(i, j) * Ci[j][c]; R.push(+s.toFixed(5)); }
  R.push(+m[12].toFixed(4), +m[14].toFixed(4), +(-m[13]).toFixed(4)); return R; };
fs.writeFileSync(`${dest}/a380.json`, JSON.stringify({
  paleta: meta.paleta.map((p) => [...p.c, p.r, p.m, p.e, (FINISH.find(([re]) => re.test(p.n)) || [0, 0])[1]]),
  instancias: meta.instancias.map((i) => [i.mesh, i.group, i.id, conv(i.m)]), detalle,
}));
fs.writeFileSync(`${dir}/paleta.txt`, meta.paleta.map((p, i) => [i, p.n, p.c, p.r, p.m, p.e, (FINISH.find(([re]) => re.test(p.n)) || [0, 0])[1]].join(' | ')).join('\n'));
console.log('json', fs.statSync(`${dest}/a380.json`).size);
