// Empaqueta en GLB (meshopt + cuantización). node 4_empaquetar.mjs <salida> <destino>
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const [dir, dest] = process.argv.slice(2);
fs.mkdirSync(dest, { recursive: true });
const idx = JSON.parse(fs.readFileSync(`${dir}/reducido.json`));
const meta = JSON.parse(fs.readFileSync(`${dir}/bruto.json`));
const raw = fs.readFileSync(`${dir}/reducido.bin`);
// cada proceso de sombreado deja a cero lo que no le tocó
const shades = fs.readdirSync(dir).filter((f) => /^ao\d+\.bin$/.test(f)).map((f) => new Float32Array(fs.readFileSync(`${dir}/${f}`).buffer.slice(0)));
const ao = Buffer.from(shades.reduce((a, b) => a.map((v, i) => v + b[i])).buffer);
const get = (b, T, o, n) => new T(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * 4));
const FILES = {
  exterior: /^(skin|cap|keel|exh|pylon|nose|wt|bt|rueda|aerial|trim|motor\.(gondola|fan|carcasa)|(wing|fin|tail).*\.(superficie|mandos))/,
  cabina: /^(main|upper|Mroof|Uroof|flight\.(todo|forro)|stairs|spiral|seat|pilot|bulk|hold|crew|CCroof|LD)/,
  sistemas: /./,
};
const N = meta.paleta.length;
const packs = Object.fromEntries(Object.keys(FILES).map((k) => [k, {}]));
// juntas y remaches de la chapa: de lejos miden menos de un píxel y parpadean,
// así que van en una malla aparte que solo se muestra de cerca
const SEAMED = /^(skin|cap|keel|pylon|motor\.gondola|(wing|fin|tail).*\.(superficie|mandos))/;
const SEAM = /^(Skin joints|Skin lap|Flush fasteners|Marking • Placard grey|Airframe • Blue access panel|A380 • (Joint|Seam|Rivet).*)$/;
// en alas y cola, además, los herrajes sueltos
const SMALL = /^(cap|fin|tail)/, SMALLS = /^(Anodised titanium|Deep recess)$/;
const kind = meta.paleta.map((p) => (p.g ? 1 : SEAM.test(p.n) ? 2 : 0));
// forros que taparían el interior: van aparte para poder quitarlos al elegir la parte
const LINING = [['flight', /pressure shell return|Crown header|Aft trim|Flat lockers/], ['pilot', /crown vault|shoulder lining|return and lockers/]];
let a = 0;
for (const o of idx) {
  const lined = LINING.find(([k, re]) => o.g === `${k}.todo` && re.test(o.n));
  if (lined) o.g = `${lined[0]}.forro`;
  o.ao = a; a += o.v * 4;
  const f = Object.keys(FILES).find((k) => FILES[k].test(o.g));
  (packs[f][o.g] ||= []).push(o);
}
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const [file, groups] of Object.entries(packs)) {
  const doc = new Document(); const buf = doc.createBuffer(); const scene = doc.createScene();
  let tris = 0;
  for (const [g, objs] of Object.entries(groups)) {
    const seamed = SEAMED.test(g);
    for (const layer of [0, 1, 2]) {
      const P = [], Q = [], U = [], X = []; let n = 0;
      for (const o of objs) {
        const p = get(raw, Float32Array, o.p, o.v * 3), q = get(raw, Float32Array, o.q, o.v * 3), m = get(raw, Uint32Array, o.m, o.v), x = get(raw, Uint32Array, o.x, o.i), s = get(ao, Float32Array, o.ao, o.v);
        const map = new Int32Array(o.v).fill(-1);
        for (let t = 0; t < x.length; t += 3) {
          const own = SMALL.test(g) && SMALLS.test(meta.paleta[m[x[t]]].n) ? 2 : kind[m[x[t]]];
          if ((own === 2 && !seamed ? 0 : own) !== layer) continue;
          for (let k = 0; k < 3; k++) {
            const v = x[t + k];
            if (map[v] < 0) {
              map[v] = n++;
              // X hacia la cola, Y estribor, Z arriba → three.js: X cola, Y arriba, Z babor
              P.push(p[v * 3], p[v * 3 + 2], -p[v * 3 + 1]); Q.push(q[v * 3], q[v * 3 + 2], -q[v * 3 + 1]);
              U.push((m[v] + 0.5) / N, layer === 2 ? 1 : Math.min(1, Math.max(0, s[v])));
            }
            X.push(map[v]);
          }
        }
      }
      if (!X.length) continue; tris += X.length / 3;
      const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
      const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(Q)))
        .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(U))).setIndices(acc('SCALAR', new Uint32Array(X)));
      const name = g + ['', '!cristal', '!junta'][layer];
      scene.addChild(doc.createNode(name).setExtras({ k: name }).setMesh(doc.createMesh(name).addPrimitive(prim)));
    }
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: file === 'sistemas' ? 14 : 16, quantizeNormal: 8, quantizeTexcoord: 16 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(`${dest}/${file}.glb`, doc);
  console.log(file, tris, 'triángulos', (fs.statSync(`${dest}/${file}.glb`).size / 1e6).toFixed(2), 'MB');
}
// matriz por columnas en los ejes de three.js
const conv = (m) => { const C = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]; const at = (r, c) => m[c * 4 + r]; const R = [];
  const Ci = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) { let s = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += C[r][i] * at(i, j) * Ci[j][c]; R.push(+s.toFixed(5)); }
  R.push(+m[12].toFixed(4), +m[14].toFixed(4), +(-m[13]).toFixed(4)); return R; };
fs.writeFileSync(`${dest}/a380.json`, JSON.stringify({
  paleta: meta.paleta.map((p) => [...p.c, p.r, p.m, p.e]),
  instancias: meta.instancias.map((i) => [i.mesh, i.group, i.id, conv(i.m)]),
}));
fs.writeFileSync(`${dir}/paleta.txt`, meta.paleta.map((p, i) => [i, p.n, p.c, p.r, p.m, p.e].join(' | ')).join('\n'));
console.log('json', fs.statSync(`${dest}/a380.json`).size);
