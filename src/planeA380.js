import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { windowOutline } from './planeScene.js';

// ============================================================================
// Airbus A380-800, cubierta superior: 14 suites de First (filas 1-4) y 76
// butacas de Business al tresbolillo (filas 6-26, sin fila 13), con escaleras,
// duchas, cocinas y bar. Las cotas salen del plano de asientos de referencia:
// `pz` convierte sus píxeles a metros de escena (25,7 px por metro).
// ============================================================================

const pz = (px) => -1.6 + (px - 148.6) / 25.7;

const YC = 1.407; // eje de la cubierta: la ventanilla queda a la misma altura que en el resto de la flota
const R_IN = 3.2;
const R_OUT = 3.38;
const Y_TOP = YC + R_OUT;
const Y_BOTTOM = -3.65; // los dos pisos suman 8,4 m de alto
const WIN_Y = 1.18;
const WIN_EVERY = 0.55;
// tramo recto; los extremos de la cabina son semicírculos con centro en A y B
const Z_A = 1.7;
const Z_B = Z_A + WIN_EVERY * 93;
const L_NOSE = 9.1;
const L_TAIL = 15.2;
const Z_CUT_END = Z_B + R_IN + 0.35; // a partir de aquí la cola no se corta
const Z_CUT_FRONT = Z_A - R_IN - 0.35; // ni el morro por delante de aquí
const NOSE = Z_A - L_NOSE;
const TAIL = Z_B + L_TAIL;

export const A380_HULL = {
  rIn: R_IN, winZ0: Z_A, zEnd: Z_B + R_IN, nose: NOSE, tail: TAIL,
  wing: { c: 21.4, half: 7.6 },
};

// ---- asientos ----------------------------------------------------------------
const LETTER_X = {
  first: { A: -2.31, E: -0.73, F: 0.73, K: 2.31 },
  business: { A: -2.56, B: -2.15, D: -0.85, E: -0.43, F: 0.43, G: 0.85, J: 2.15, K: 2.56 },
};
// bloque en el que se sienta cada letra: lateral, pareja central, lateral
const SLOT = { A: 0, B: 0, D: 1, E: 1, F: 2, G: 2, J: 3, K: 3 };

export const A380_ROWS = (() => {
  const rows = [];
  const add = (num, zone, zc, zs, letters) => rows.push({
    num, zone, z: zc,
    seats: letters.split('').map((l) => ({
      letter: l, idx: SLOT[l], x: LETTER_X[zone][l],
      z: SLOT[l] === 0 || SLOT[l] === 3 ? zs : zc,
      kind: SLOT[l] === 0 || SLOT[l] === 3 ? 'ventanilla' : 'centro',
    })),
  });
  // en la suite la butaca va al fondo y deja delante sitio para la cama
  [289, 330.2, 371.6, 413.8].forEach((px, i) =>
    add(i + 1, 'first', pz(px) + 0.3, pz(px) + 0.3, i < 3 ? 'AEFK' : 'AK'));
  const nums = [6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26];
  nums.forEach((num, i) => {
    const px = i < 15 ? 556.4 + 30.07 * i : 1044.4 + 30.05 * (i - 15);
    const letters = num === 6 || num === 22 ? 'DG' : (i < 15 ? i % 2 : (i - 15) % 2) ? 'AEFK' : 'BDGJ';
    add(num, 'business', pz(px), pz(px + 3.3), letters);
  });
  return rows;
})();

// ---- planta: la comparten el minimapa, la figura técnica y las alas ----------
const WING_LE = [[1.5, 12.6], [3.54, 13.76], [4.55, 15.09], [36.5, 36.1], [38, 37.9], [38.35, 39.9]];
const WING_TE = [[1.5, 28.6], [3.5, 28.96], [11.1, 30.65], [20.95, 34.6], [33.4, 38.9], [38.35, 40.6]];
const STAB_LE = [[0.6, 56.4], [3.1, 58.1], [13.1, 65.4], [13.8, 66.5], [14.6, 69.9]];
const STAB_TE = [[0.6, 65.2], [14.6, 70.4]];
const ENGINES = [[13.95, 16.5, -3.15], [24.6, 23.2, -1.55]]; // x, z de la boca, y del eje

const lerpAt = (pts, x) => {
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1];
    const [x1, z1] = pts[i];
    if (x <= x1) return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// piezas de la silueta como listas de [x, z]; las laterales, en positivo
export const A380_PLAN = {
  wing: [...WING_LE.slice(1), ...[...WING_TE.slice(1)].reverse()],
  stab: [...STAB_LE.slice(1), ...[...STAB_TE].reverse()],
  engines: ENGINES.map(([x, z]) => [[x - 1.6, z], [x + 1.6, z], [x + 1.95, z + 2], [x + 1.8, z + 5.3], [x - 1.8, z + 5.3], [x - 1.95, z + 2]]),
};

// ---- secciones del casco ------------------------------------------------------
const Y_TIP = -1; // altura de la punta
const noseW = (t) => Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.15)));
const noseLow = (t) => Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.5)));
// perfil superior [distancia a la punta, altura sobre ella]: bulbo romo,
// quiebro bajo el parabrisas y frente que sube hasta el lomo
const NOSE_TOP = [
  [0, 0], [0.03, 0.34], [0.1, 0.6], [0.28, 0.96], [0.6, 1.32], [1.1, 1.66], [1.7, 1.95], [2.35, 2.21],
  [2.7, 2.44], [3.5, 3.13], [4.6, 4], [5.8, 4.74], [7, 5.26], [8.1, 5.59], [L_NOSE, Y_TOP - Y_TIP],
];
// interpolación monótona (Fritsch-Carlson): suave y sin ondas entre puntos
const monotone = (pts) => {
  const n = pts.length;
  const d = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0]));
  const m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0];
    const t = THREE.MathUtils.clamp((x - pts[i][0]) / h, 0, 1);
    return pts[i][1] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 +
      pts[i + 1][1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1);
  };
};
const noseRise = monotone(NOSE_TOP);
const tailS = (t) => 1 - 0.9 * Math.pow(t, 1.5);

// escala de la sección en z alrededor de la altura `y`: ancho, techo y panza
const sectionAt = (z) => {
  if (z < Z_A) {
    const t = Math.min(1, (Z_A - z) / L_NOSE);
    return { y: Y_TIP, w: noseW(t), up: noseRise((1 - t) * L_NOSE) / (Y_TOP - Y_TIP), down: noseLow(t) };
  }
  if (z > Z_B) {
    const s = tailS(Math.min(1, (z - Z_B) / L_TAIL));
    return { y: 2.9, w: s, up: s, down: s };
  }
  return { y: YC, w: 1, up: 1, down: 1 };
};
const halfWidth = (y) => {
  if (y >= YC) return Math.sqrt(Math.max(0, R_OUT * R_OUT - (y - YC) ** 2));
  const yw = -0.9;
  if (y >= yw) return R_OUT + 0.19 * THREE.MathUtils.smoothstep(YC - y, 0, YC - yw);
  return (R_OUT + 0.19) * Math.sqrt(Math.max(0, 1 - Math.pow((yw - y) / (yw - Y_BOTTOM), 2.1)));
};
const place = (s, x, y) => [x * s.w, s.y + (y - s.y) * (y >= s.y ? s.up : s.down)];

// media sección, de la panza al techo
const HALF = (() => {
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const y = -0.9 - (-0.9 - Y_BOTTOM) * Math.cos((i / 18) * Math.PI * 0.5);
    pts.push([halfWidth(y), y]);
  }
  for (let i = 1; i <= 8; i++) {
    const y = -0.9 + ((YC + 0.9) * i) / 8;
    pts.push([halfWidth(y), y]);
  }
  for (let i = 1; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 0.5;
    pts.push([R_OUT * Math.cos(a), YC + R_OUT * Math.sin(a)]);
  }
  return pts;
})();
const LINER = (() => {
  const a0 = Math.asin((-0.05 - YC) / R_IN);
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = a0 + ((Math.PI * 0.5 - a0) * i) / 36;
    pts.push([R_IN * Math.cos(a), YC + R_IN * Math.sin(a)]);
  }
  return pts;
})();

// piel entre secciones. La u sigue el arco medido desde la ventanilla, con la
// misma escala que las texturas del resto de la flota (perímetro de 15,08 m)
const skin = (half, zs) => {
  const arc = [0];
  for (let i = 1; i < half.length; i++) {
    arc.push(arc[i - 1] + Math.hypot(half[i][0] - half[i - 1][0], half[i][1] - half[i - 1][1]));
  }
  let win = 0;
  for (let i = 1; i < half.length; i++) {
    const [, y0] = half[i - 1];
    const [, y1] = half[i];
    if (y0 <= WIN_Y && y1 > WIN_Y) win = arc[i - 1] + ((arc[i] - arc[i - 1]) * (WIN_Y - y0)) / (y1 - y0);
  }
  const ring = half.map(([x, y], i) => [x, y, THREE.MathUtils.clamp(244 / 1024 + (arc[i] - win) / 15.08, 0.176, 0.3)]);
  const full = [...ring, ...ring.slice(0, -1).reverse().map(([x, y, u]) => [-x, y, u])];
  const n = full.length;
  const pos = [];
  const uv = [];
  const idx = [];
  zs.forEach((z, k) => {
    const s = sectionAt(z);
    for (const [x, y, u] of full) {
      const [px, py] = place(s, x, y);
      pos.push(px, py, z);
      uv.push(u, (z - zs[0]) / (zs[zs.length - 1] - zs[0]));
    }
    if (!k) return;
    for (let i = 0; i < n - 1; i++) {
      const a = (k - 1) * n + i;
      const b = k * n + i;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

const steps = (a, b, n, ease = (t) => t) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * ease(i / n));

A380_PLAN.hull = [...steps(NOSE, Z_A, 24, (k) => k * k), ...steps(Z_B, TAIL, 12)]
  .map((z) => [sectionAt(z).w * halfWidth(-0.9), z]);

// rejilla nu × nv con la superficie que devuelva fn(u, v)
const grid = (nu, nv, fn) => {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      pos.push(...fn(i / nu, j / nv));
      uv.push(i / nu, j / nv);
      if (!i || !j) continue;
      const a = (i - 1) * (nv + 1) + j - 1;
      const b = a + nv + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// perfil simétrico de ala, 0 en ambos bordes y ±0,5 en el grueso máximo
const foil = (c) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);

// sube deprisa en la raíz y luego se tiende
const wingY = (x) => -2.8 + 0.11 * (x - 3.5) + 0.0009 * (x - 3.5) ** 2 + 0.75 * (1 - Math.exp((3.5 - x) / 5));
// raíz gruesa que se afina hacia la punta
const wingThick = (x) => (lerpAt(WING_TE, x) - lerpAt(WING_LE, x)) * (0.128 - 0.001 * x) + 0.04;
const wingTop = (x, z) => {
  const le = lerpAt(WING_LE, x);
  const c = THREE.MathUtils.clamp((z - le) / (lerpAt(WING_TE, x) - le), 0, 1);
  return wingY(x) + foil(c) * wingThick(x);
};

// ala o plano de cola cerrado: el perfil rodea la cuerda de fuga a ataque y vuelta
const aero = (span, le, te, yAt, thick) => grid(span.length - 1, 32, (u, v) => {
  const x = span[Math.round(u * (span.length - 1))];
  const a = v * Math.PI * 2;
  const c = 0.5 + 0.5 * Math.cos(a);
  const z = le(x) + (te(x) - le(x)) * c;
  return [x, yAt(x) - Math.sign(Math.sin(a)) * foil(c) * thick(x), z];
});

// ---- materiales propios --------------------------------------------------------
export function a380Materials({ mkStd, srgb, clip, winAlpha }) {
  const paint = (hex, opts = {}) => new THREE.MeshPhysicalMaterial({
    color: srgb(hex), roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.5, ...opts,
  });
  const cut = { clippingPlanes: clip, clipShadows: true };
  const PEARL = 0xa9aaa9;
  // cono del motor: negro con la espiral amarilla
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#0b0c0e';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#d8c21c';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(0, 66);
  g.lineTo(256, 122);
  g.stroke();
  const swirl = new THREE.CanvasTexture(cv);
  swirl.encoding = THREE.sRGBEncoding;
  const lv = document.createElement('canvas');
  lv.width = 512;
  lv.height = 64;
  const lg = lv.getContext('2d');
  lg.fillStyle = '#2c3036';
  lg.font = 'italic 700 50px Helvetica, Arial, sans-serif';
  lg.textBaseline = 'middle';
  lg.fillText('AIRBUS A380', 60, 34);
  const label = new THREE.CanvasTexture(lv);
  label.encoding = THREE.sRGBEncoding;
  label.anisotropy = 8;
  return {
    label: mkStd({ map: label, transparent: true, roughness: 0.6, depthWrite: false, side: THREE.BackSide }),
    // la rejilla de estos parches mira hacia dentro: así no tapan la vista desde la cabina
    door: paint(0x9a9da0, { ...cut, side: THREE.BackSide }),
    peep: mkStd({ color: srgb(0x0e131b), roughness: 0.1, metalness: 0.3, side: THREE.BackSide, ...cut }),
    mark: mkStd({ color: srgb(0xb3262a), roughness: 0.6, side: THREE.BackSide, ...cut }),
    stop: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.BackSide, ...cut }),
    shell: paint(PEARL, { ...cut, alphaMap: winAlpha, alphaTest: 0.5 }),
    nose: paint(PEARL, cut),
    tail: paint(PEARL),
    fin: paint(0x9fa1a3),
    wing: paint(0x696e75, { roughness: 0.42, clearcoat: 0.5 }),
    flap: paint(0x83878d, { roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide }),
    lip: mkStd({ color: srgb(0xb9bcc0), roughness: 0.32, metalness: 0.35, envMapIntensity: 0.6, side: THREE.DoubleSide }),
    blade: mkStd({ color: srgb(0x565b63), roughness: 0.38, metalness: 0.6, envMapIntensity: 0.6, side: THREE.DoubleSide }),
    swirl: mkStd({ map: swirl, roughness: 0.4 }),
    core: mkStd({ color: srgb(0x333b4d), roughness: 0.4, metalness: 0.5, envMapIntensity: 0.6, side: THREE.DoubleSide }),
    plug: mkStd({ color: srgb(0x776b5e), roughness: 0.4, metalness: 0.7, envMapIntensity: 0.7 }),
    seam: mkStd({ color: srgb(0x8a8d90), roughness: 0.7 }),
    handle: mkStd({ color: srgb(0x6f7377), roughness: 0.7, side: THREE.BackSide, ...cut }),
    red: mkStd({ color: srgb(0xb3262a), roughness: 0.6 }),
    line: mkStd({ color: srgb(0x5d636b), roughness: 0.8, side: THREE.DoubleSide }),
    doorCut: mkStd({ color: srgb(0x5d636b), roughness: 0.8, ...cut }),
    cap: mkStd({ color: srgb(0xc4c8ce), roughness: 0.75, side: THREE.DoubleSide }),
    wall: mkStd({ color: srgb(0xe9e3d9), roughness: 0.9, side: THREE.BackSide, ...cut }),
    pane: mkStd({ color: srgb(0x0e131b), roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide }),
    cockpit: mkStd({ color: srgb(0x2d3b4e), roughness: 0.08, metalness: 0.5, envMapIntensity: 0.9, side: THREE.DoubleSide }),
    tile: mkStd({ color: srgb(0xcfc8bc), roughness: 0.6 }),
    pit: mkStd({ color: srgb(0x1c1d24), roughness: 1, side: THREE.BackSide }),
  };
}

// ---- montaje -------------------------------------------------------------------
export function buildA380({ t, group, cutY }) {
  const { mats, unitPlane, unitBox } = t;
  const A = mats.a380;
  const keep = (g) => { t.disposables.push(g); return g; };
  const mesh = (geo, mat, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // piezas pequeñas agrupadas por material: una sola llamada de dibujo cada una
  const bins = new Map();
  const put = (mat, geo, x = 0, y = 0, z = 0, ry = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    if (!bins.has(mat)) bins.set(mat, []);
    bins.get(mat).push(g);
  };
  const box = (mat, sx, sy, sz, x, y, z, ry) => put(mat, new THREE.BoxGeometry(sx, sy, sz), x, y, z, ry);
  const soft = (mat, sx, sy, sz, x, y, z, r = 0.025, ry = 0) =>
    put(mat, new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(r, sx / 2.01, sy / 2.01, sz / 2.01)), x, y, z, ry);

  // ---- casco ----
  const tube = [Z_A, (Z_A + Z_B) / 2, Z_B];
  const windows = (Z_B - Z_A) / WIN_EVERY;
  t.winAlpha.repeat.set(1, windows);
  t.linerTex.repeat.set(1, windows);
  mesh(keep(skin(LINER, tube)), mats.liner, false);
  const shell = mesh(keep(skin(HALF, tube)), A.shell);
  shell.customDepthMaterial = t.winDepth; // el sol entra por las ventanillas
  // morro y cola: una sola piel cada uno, repartida entre la parte que se abre
  // con la maqueta y la que no
  const halves = (zs, from, k, to, matA, matB) => {
    const geo = keep(skin(HALF, zs));
    const all = geo.index.array;
    const row = all.length / (zs.length - 1);
    [[from, k, matA], [k, to, matB]].forEach(([a, b, mat]) => {
      const part = keep(new THREE.BufferGeometry());
      for (const name of ['position', 'normal', 'uv']) part.setAttribute(name, geo.getAttribute(name));
      part.setIndex(new THREE.BufferAttribute(all.slice(a * row, b * row), 1));
      mesh(part, mat);
    });
  };
  // un anillo de más, sin dibujar, para que las normales casen con el tramo recto
  halves([...steps(NOSE + 0.0005, Z_CUT_FRONT, 56, (k) => k * k), ...steps(Z_CUT_FRONT, Z_A, 14).slice(1), Z_A + 0.5], 0, 56, 70, A.tail, A.nose);
  halves([Z_B - 0.5, ...steps(Z_B, Z_CUT_END, 8), ...steps(Z_CUT_END, TAIL, 26).slice(1)], 1, 9, 35, A.nose, A.tail);

  // caras del corte donde el morro y la cola conservan su techo
  const face = (z) => {
    const s = sectionAt(z);
    const pts = HALF.map(([x, y]) => place(s, x, y));
    const all = [...pts, ...pts.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    return keep(new THREE.ShapeGeometry(new THREE.Shape(all.map(([x, y]) => new THREE.Vector2(x, y)))));
  };
  mesh(face(Z_CUT_END), A.cap).position.z = Z_CUT_END;
  mesh(face(Z_CUT_FRONT), A.cap).position.z = Z_CUT_FRONT;
  mesh(face(TAIL), mats.fan).position.z = TAIL;

  // extremos redondeados de la cabina: el perfil del forro en revolución
  const lathe = LINER.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.001), y));
  const endWall = keep(new THREE.LatheGeometry(lathe, 40, -Math.PI / 2, Math.PI));
  mesh(endWall, A.wall, false).position.z = Z_B;
  const front = mesh(endWall, A.wall, false);
  front.rotation.y = Math.PI;
  front.position.z = Z_A;

  // tapa del corte: la silueta del casco a esa altura menos la cabina
  const outline = [];
  for (const z of [...steps(Z_CUT_FRONT, Z_A, 24), ...steps(Z_B, Z_CUT_END, 8)]) {
    const s = sectionAt(z);
    const k = cutY >= s.y ? s.up : s.down;
    const y = s.y + (cutY - s.y) / Math.max(k, 0.001);
    if (y < Y_TOP - 0.002) outline.push([halfWidth(y) * s.w, z]);
  }
  outline.unshift([0, Z_CUT_FRONT]);
  outline.push([0, Z_CUT_END]);
  const capShape = new THREE.Shape([
    ...outline.map(([x, z]) => new THREE.Vector2(x, z)),
    ...outline.slice(1, -1).reverse().map(([x, z]) => new THREE.Vector2(-x, z)),
  ]);
  const rCut = Math.sqrt(R_IN * R_IN - (cutY - YC) ** 2);
  const stadium = (r, Cls) => {
    const p = new Cls();
    p.absarc(0, Z_B, r, 0, Math.PI, false);
    p.absarc(0, Z_A, r, Math.PI, Math.PI * 2, false);
    p.closePath();
    return p;
  };
  capShape.holes.push(stadium(rCut, THREE.Path));
  const capGeo = keep(new THREE.ShapeGeometry(capShape, 40));
  capGeo.rotateX(Math.PI / 2);
  const cap = mesh(capGeo, A.cap, false);
  cap.position.y = cutY - 0.004;
  cap.visible = t.cutPlane.constant < cutY + 0.05;
  t.rims = [cap];

  const onSkin = (sx, z, y, off = 0.012) => {
    const at = (zz, yy) => {
      const q = sectionAt(zz);
      const [px, py] = place(q, 1, q.y + (yy - q.y) / (yy >= q.y ? q.up : q.down));
      return new THREE.Vector3(px * halfWidth(q.y + (py - q.y) / (py >= q.y ? q.up : q.down)), py, zz);
    };
    const p = at(z, y);
    const n = at(z, y + 0.02).sub(p).cross(at(z + 0.02, y).sub(p)).normalize();
    if (n.x < 0) n.negate();
    p.addScaledVector(n, off);
    p.x *= sx;
    n.x *= sx;
    return { p, n };
  };
  // proyecta un punto de la vista frontal (x, y) sobre la piel del morro
  const onNose = (x, y, off = 0.012) => {
    let lo = NOSE;
    let hi = Z_A;
    for (let i = 0; i < 30; i++) {
      const z = (lo + hi) / 2;
      const q = sectionAt(z);
      const k = y >= q.y ? q.up : q.down;
      const y1 = q.y + (y - q.y) / Math.max(k, 1e-4);
      const inside = y1 < Y_TOP && y1 > Y_BOTTOM && Math.abs(x) <= halfWidth(y1) * q.w;
      if (inside) hi = z;
      else lo = z;
    }
    return [x, y + off, hi - off];
  };
  // parabrisas: dos lunas frontales y dos laterales inclinadas por banda
  const panes = [
    [[0.06, 1.96], [0.98, 1.92], [1.16, 1.38], [0.06, 1.3]],
    [[1.13, 1.88], [1.44, 1.8], [1.94, 1.06], [1.4, 1.2]],
    [[1.57, 1.75], [1.8, 1.67], [2.36, 0.92], [2.09, 1.01]],
  ];
  for (const s of [-1, 1]) {
    for (const [tl, tr, br, bl] of panes) {
      mesh(keep(grid(14, 14, (u, v) => {
        const at = (k) => (tl[k] * (1 - u) + tr[k] * u) * (1 - v) + (bl[k] * (1 - u) + br[k] * u) * v;
        return onNose(s * at(0), at(1));
      })), A.cockpit, false);
    }
    // sondas del morro
    for (const [x, y, mat] of [[2.75, 0.35, A.pane], [2.9, -0.35, A.red], [2.85, -0.8, A.pane]]) {
      const [px, py, z] = onNose(s * x, y);
      mesh(keep(new THREE.SphereGeometry(0.07, 12, 8)), mat, false).position.set(px, py, z);
    }
  }
  // contorno de una sección: juntas de chapa del casco
  const hoop = (z, mat) => {
    const q = sectionAt(z);
    const pts = HALF.map(([x, y]) => place(q, x * 1.001, y));
    const loop = [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector3(x, y, z));
    mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 140, 0.012, 4, true)), mat, false);
  };
  hoop(NOSE + 1.55, A.seam);
  hoop(NOSE + 5.2, A.seam);
  hoop(Z_CUT_END + 5.5, A.seam);
  // antenas del lomo
  for (const z of [6, 17, 30, 44]) {
    const blade = mesh(unitBox, A.nose, false);
    blade.scale.set(0.05, 0.42, 0.4);
    blade.position.set(0, Y_TOP + 0.14, z);
    blade.rotation.x = -0.5;
  }

  // ---- ventanillas ----
  const dummy = new THREE.Object3D();
  const instances = (geo, mat, n, set) => {
    const inst = new THREE.InstancedMesh(geo, mat, n * 2);
    for (let i = 0; i < n * 2; i++) {
      set(i < n ? -1 : 1, Z_A + ((i % n) + 0.5) * WIN_EVERY);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.frustumCulled = false;
    group.add(inst);
    t.disposables.push(inst);
    return inst;
  };
  const wr = Math.sqrt(R_IN * R_IN - (WIN_Y - YC) ** 2);
  t.frameParts.forEach((geo) => {
    instances(geo, mats.frame, Math.round(windows), (sx, z) => {
      dummy.position.set(sx * (wr - 0.012), WIN_Y, z);
      dummy.lookAt(0, YC, z);
    }).receiveShadow = true;
  });
  // puertas: [altura, centros]; las de arriba, con las jambas entre dos ventanillas
  const doors = [
    [-1.45, [-1.5, 8, 21.4, 34.6, 48.4]],
    [0.78, [3, 33, 85].map((n) => Z_A + n * WIN_EVERY)],
  ];
  // cubierta principal: solo se ve por fuera
  const deck = steps(-0.35, Z_B + 1.2, Math.round((Z_B + 1.55) / WIN_EVERY))
    .filter((z) => doors[0][1].every((d) => Math.abs(z - d) > 0.85));
  const deckWin = new THREE.InstancedMesh(
    keep(new THREE.ShapeGeometry(new THREE.Shape(windowOutline(0.125, 0.18)))), A.pane, deck.length * 2
  );
  deck.forEach((z, i) => [-1, 1].forEach((sx, j) => {
    const { p, n } = onSkin(sx, z, -1.25, 0.02);
    dummy.position.copy(p);
    dummy.lookAt(n.add(p));
    dummy.updateMatrix();
    deckWin.setMatrixAt(i * 2 + j, dummy.matrix);
  }));
  deckWin.frustumCulled = false;
  group.add(deckWin);
  t.disposables.push(deckWin);

  // hoja, contorno, mirilla y marcas de cada puerta
  const patch = (sx, z0, y0, w, h, off, mat, r = 0) => mesh(keep(grid(8, 12, (u, v) => {
    // esquinas redondeadas: la hoja se estrecha arriba y abajo
    const dy = Math.max(0, Math.abs(v - 0.5) * h - (h / 2 - r));
    const ww = w - 2 * (r - Math.sqrt(Math.max(0, r * r - dy * dy)));
    return onSkin(sx, z0 + sx * (0.5 - u) * ww, y0 + (v - 0.5) * h, off).p.toArray();
  })), mat, false);
  for (const [y0, zs] of doors) {
    for (const z0 of zs) {
      for (const sx of [-1, 1]) {
        const ring = windowOutline(0.55, 1.0, 7, 40).map((p) => onSkin(sx, z0 + p.x, y0 + p.y).p);
        const curve = new THREE.CatmullRomCurve3(ring, true);
        mesh(keep(new THREE.TubeGeometry(curve, 80, 0.02, 4, true)), y0 > 0 ? A.doorCut : A.line, false).receiveShadow = false;
        patch(sx, z0, y0, 1.08, 1.96, 0.012, A.door, 0.2);
        patch(sx, z0 + 0.22, y0 + 0.3, 0.17, 0.26, 0.024, A.peep, 0.08);
        patch(sx, z0 - 0.02, y0 + 0.62, 0.2, 0.06, 0.024, A.mark);
        patch(sx, z0 - 0.2, y0 + 0.24, 0.24, 0.2, 0.024, A.handle);
        patch(sx, z0 - 0.02, y0 + 0.02, 0.12, 0.3, 0.024, A.handle);
      }
    }
  }
  // rótulo del modelo, tras la primera puerta
  for (const sx of [-1, 1]) patch(sx, 3.6, -1.95, 2.6, 0.325, 0.02, A.label);
  // la luz que entra por un costado no sale por las ventanillas del otro
  for (const sx of [-1, 1]) {
    const stop = mesh(unitPlane, A.stop);
    stop.scale.set(Z_B - Z_A, 0.7, 1);
    stop.rotation.y = (sx * Math.PI) / 2;
    stop.position.set(sx * (R_OUT + 0.03), WIN_Y, (Z_A + Z_B) / 2);
    stop.receiveShadow = false;
  }
  const mid = (Z_A + Z_B) / 2;
  const len = Z_B - Z_A;
  for (const sx of [-1, 1]) {
    const tint = mesh(unitPlane, mats.winTint, false);
    tint.scale.set(len, 0.56, 1);
    tint.rotation.y = (sx * Math.PI) / 2;
    tint.position.set(sx * (R_OUT - 0.08), WIN_Y, mid);
    const glass = mesh(unitPlane, mats.glass, false);
    glass.scale.set(len, 0.56, 1);
    glass.rotation.y = (sx * -Math.PI) / 2;
    glass.position.set(sx * (wr + 0.06), WIN_Y, mid); // dentro del hueco, tras el marco
    const ao = mesh(unitPlane, mats.aoWall, false);
    ao.scale.set(len, 0.5, 1);
    ao.rotation.y = (sx * -Math.PI) / 2;
    ao.position.set(sx * 2.85, 0.26, mid);
    // maleteros y luz de techo, visibles solo desde dentro
    const bin = mesh(unitPlane, mats.bin, false);
    bin.scale.set(1, len, 1);
    bin.rotation.x = Math.PI / 2;
    bin.position.set(sx * 2.25, 2.16, mid);
    const strip = mesh(unitBox, mats.lightStrip, false);
    strip.scale.set(0.07, 0.03, len - 1);
    strip.position.set(sx * 1.5, 2.62, mid);
    // señales de salida junto a las puertas
    for (const z of [12.9, 46.4]) {
      const sign = mesh(unitPlane, mats.exit, false);
      sign.scale.set(0.42, 0.16, 1);
      sign.rotation.y = (sx * -Math.PI) / 2;
      sign.position.set(sx * (R_IN - 0.16), 2.02, z);
    }
  }

  // ---- suelo con los huecos de las dos escaleras ----
  const stairs = [[pz(222), pz(257), 0.36, 0.64, 6], [pz(1363), pz(1388), 0.3, 0.52, 5]];
  const floorShape = stadium(2.9, THREE.Shape);
  for (const [z0, z1, w0, w1] of stairs) {
    floorShape.holes.push(new THREE.Path([
      new THREE.Vector2(-w0, z0), new THREE.Vector2(-w1, z1), new THREE.Vector2(w1, z1), new THREE.Vector2(w0, z0),
    ]));
  }
  const floorGeo = keep(new THREE.ShapeGeometry(floorShape, 40));
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.scale(1, 1, -1); // mira hacia arriba y conserva el sentido del morro
  {
    const pos = floorGeo.getAttribute('position');
    const uv = floorGeo.getAttribute('uv');
    const nor = floorGeo.getAttribute('normal');
    const ix = floorGeo.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / 4, pos.getZ(i) / 56);
      nor.setXYZ(i, 0, 1, 0);
    }
  }
  mats.floor.map.repeat.set(4, 56);
  mesh(floorGeo, mats.floor, false);
  for (const [z0, z1, w0, w1, n] of stairs) {
    box(A.pit, w1 * 2.2, 1.4, z1 - z0 + 0.3, 0, -0.75, (z0 + z1) / 2); // caja del hueco, vista por dentro
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const d = (z1 - z0) / n;
      const w = (w0 + (w1 - w0) * k) * 2;
      box(mats.wood, w, 0.05, d, 0, -0.1 - (n - 1 - i) * 0.17, z0 + d * (i + 0.5));
      box(mats.gold, w, 0.012, 0.02, 0, -0.07 - (n - 1 - i) * 0.17, z0 + d * (i + 1) - 0.01);
    }
    for (const s of [-1, 1]) {
      const run = Math.hypot(w1 - w0, z1 - z0);
      const ry = Math.atan2(s * (w1 - w0), z1 - z0);
      const x = (s * (w0 + w1)) / 2 + s * 0.05;
      box(mats.shellWhite, 0.05, 0.6, run, x, 0.3, (z0 + z1) / 2, ry);
      box(mats.gold, 0.065, 0.03, run, x, 0.62, (z0 + z1) / 2, ry);
    }
  }

  // ---- suites de First ----
  for (const row of A380_ROWS) {
    if (row.zone !== 'first') continue;
    for (const seat of row.seats) {
      const sx = Math.sign(seat.x);
      const side = seat.kind === 'ventanilla';
      const zc = seat.z - 0.3;
      const wall = sx * (side ? 1.83 : 1.17); // panel de pasillo
      const far = sx * (side ? 2.86 : 0.03);
      const xm = (wall + far) / 2;
      const w = Math.abs(far - wall);
      // puerta corredera y fijo trasero, con el hueco de entrada entre ambos
      for (const [z0, z1] of [[0.08, 0.8], [-0.8, -0.42]]) {
        const d = z1 - z0;
        const z = zc + (z0 + z1) / 2;
        soft(mats.wood, 0.045, 1.3, d, wall, 0.66, z, 0.015);
        soft(mats.seatShell, 0.07, 0.05, d + 0.01, wall, 1.33, z);
        soft(mats.gold, 0.058, 0.02, d, wall, 1.29, z, 0.006);
        soft(mats.gold, 0.058, 0.025, d, wall, 0.04, z, 0.006);
        for (const f of [-1, 1]) {
          for (const [geo, mat, off] of [[t.shutter.frame, mats.gold, 0.002], [t.shutter.pane, mats.pleats, 0.005]]) {
            const g = geo.clone();
            if (d < 0.5) g.scale(0.72, 1, 1);
            put(mat, g, wall + f * (0.0235 + off), 0.82, z, (f * Math.PI) / 2);
          }
        }
      }
      soft(mats.seatShell, w, 1.28, 0.05, xm, 0.64, zc + 0.79);
      soft(mats.gold, w, 0.02, 0.06, xm, 1.29, zc + 0.79, 0.006);
      soft(mats.wood, w, 1.1, 0.04, xm, 0.55, zc - 0.775, 0.015);
      soft(mats.gold, w, 0.02, 0.055, xm, 1.105, zc - 0.775, 0.006);
      soft(mats.screen, 0.62, 0.36, 0.02, seat.x, 0.86, zc - 0.745, 0.008);
      soft(mats.plain.one, 0.62, 0.4, 0.34, seat.x, 0.22, zc - 0.56, 0.05); // escabel
      // aparador con bandeja y minibar
      const cx = sx * (side ? 2.84 : 0.165);
      const cw = side ? 0.2 : 0.25;
      soft(mats.wood, cw, 0.56, 1.5, cx, 0.29, zc, 0.02);
      soft(mats.gold, 0.016, 0.02, 1.5, cx + (side ? -sx : sx) * (cw / 2), 0.56, zc, 0.006);
      soft(mats.screen, cw * 0.8, 0.02, 0.28, cx, 0.578, zc - 0.1, 0.008);
      for (let i = 0; i < 3; i++) soft(i % 2 ? mats.shellWhite : mats.gold, 0.05, 0.1, 0.05, cx, 0.62, zc - 0.5 + i * 0.08, 0.02);
      if (!side && sx > 0) soft(mats.seatShell, 0.04, 1.05, 1.56, 0, 0.53, zc);
      box(mats.glow, 0.012, 0.02, 0.3, wall - (side ? -sx : sx) * 0.03, 0.09, zc + 0.4);
    }
  }

  // ---- consolas de Business: mesa junto a la butaca y pantalla para la de atrás ----
  for (const row of A380_ROWS) {
    if (row.zone !== 'business') continue;
    for (const seat of row.seats) {
      const sx = Math.sign(seat.x);
      const ax = Math.abs(seat.x);
      const [c, w] = { B: [2.7, 0.36], J: [2.7, 0.36], A: [2.03, 0.34], K: [2.03, 0.34], D: [0.29, 0.38], G: [0.29, 0.38], E: [0.98, 0.34], F: [0.98, 0.34] }[seat.letter];
      const x = sx * c;
      const { z } = seat;
      soft(mats.shellWhite, w, 0.58, 1.02, x, 0.3, z - 0.02, 0.05);
      soft(mats.wood, w * 0.94, 0.025, 0.98, x, 0.6, z - 0.02, 0.012);
      soft(mats.gold, w * 0.96, 0.01, 1.0, x, 0.585, z - 0.02, 0.004);
      soft(mats.shellWhite, w, 0.62, 0.07, x, 0.88, z + 0.47, 0.03);
      soft(mats.screen, w * 0.88, 0.25, 0.02, x, 0.97, z + 0.505, 0.008);
      soft(mats.fan, w * 0.8, 0.3, 0.02, x, 0.3, z + 0.485, 0.008); // hueco para los pies
      soft(mats.steel, 0.05, 0.14, 0.05, x, 0.68, z - 0.38, 0.02);
      // costado envolvente en el lado contrario a la mesa
      const out = c < ax ? 1 : -1;
      const sxs = sx * (ax + out * 0.355);
      if (Math.abs(sxs) < 2.86) {
        soft(mats.shellWhite, 0.035, 0.62, 0.56, sxs, 0.93, z + 0.16, 0.016);
        soft(mats.armrest, 0.045, 0.025, 0.57, sxs, 1.25, z + 0.16, 0.01);
      }
    }
  }

  // ---- servicios ----
  const H = 1.64;
  const room = (x0, x1, z0, z1, kind) => {
    const xm = (x0 + x1) / 2;
    const zm = (z0 + z1) / 2;
    const w = x1 - x0;
    const d = z1 - z0;
    const out = Math.sign(xm) || 1;
    const back = xm ? out * Math.max(Math.abs(x0), Math.abs(x1)) : x1;
    if (kind === 'store') {
      soft(mats.shellWhite, w, 1.2, d, xm, 0.6, zm, 0.06);
      soft(mats.bulkhead, w * 0.96, 0.02, d * 0.96, xm, 1.205, zm, 0.008);
      return;
    }
    // cerramiento sin techo: la maqueta deja ver el interior
    for (const z of [z0 + 0.02, z1 - 0.02]) box(mats.bulkhead, w, H, 0.04, xm, H / 2, z);
    for (const x of [x0 + 0.02, x1 - 0.02]) {
      if (xm && x === back - out * 0.02) continue; // pegado al costado basta el forro
      box(mats.bulkhead, 0.04, H, d, x, H / 2, zm);
    }
    if (kind === 'galley') {
      for (const s of xm ? [out] : [-1, 1]) {
        const x = xm ? back - s * 0.32 : s * (w / 2 - 0.32);
        soft(mats.steel, 0.55, 1.0, d - 0.12, x, 0.5, zm, 0.02);
        soft(mats.shellWhite, 0.58, 0.03, d - 0.1, x, 1.01, zm, 0.01);
        const n = Math.max(2, Math.round((d - 0.12) / 0.34));
        for (let i = 0; i < n; i++) {
          const z = z0 + 0.06 + ((d - 0.12) * (i + 0.5)) / n;
          box(mats.gold, 0.02, 0.02, 0.18, x - s * 0.285, 0.84, z);
          soft(i % 3 ? mats.steel : mats.screen, 0.26, 0.2, 0.22, x + s * 0.1, 1.12, z, 0.02);
        }
      }
      return;
    }
    box(A.tile, w - 0.06, 0.02, d - 0.06, xm, 0.012, zm);
    soft(mats.linen, 0.38, 0.4, 0.46, xm + (xm ? out * 0.1 : -w * 0.25), 0.2, z1 - 0.32, 0.12);
    soft(mats.wood, xm ? 0.34 : 0.7, 0.72, 0.5, xm ? back - out * 0.24 : w * 0.25, 0.36, z0 + 0.32, 0.02);
    soft(mats.linen, 0.26, 0.05, 0.34, xm ? back - out * 0.24 : w * 0.25, 0.74, z0 + 0.32, 0.024);
    if (kind === 'spa') soft(mats.glass, 0.4, 1.4, 0.03, xm - out * 0.1, 0.75, zm + 0.1, 0.01);
  };
  // delante: mamparo, duchas de First, armario, aseos y cocina
  box(mats.wood, 5.0, H, 0.06, 0, H / 2, pz(199));
  for (const x of [-0.93, 0.93]) box(mats.bulkhead, 0.04, H, 1.6, x, H / 2, pz(199) - 0.85);
  for (const s of [-1, 1]) {
    const at = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    room(...at(1.92, 2.84), pz(226), pz(260), 'spa');
    room(...at(1.38, 2.84), pz(438), pz(474), 'lav');
    room(...at(1.38, 2.84), pz(1272), pz(1300), 'lav');
    room(...at(1.38, 2.84), pz(1302.5), pz(1329), 'galley');
    room(...at(1.42, 2.8), pz(1414), pz(1517), 'store');
  }
  room(-1.05, 1.05, pz(398), pz(432), 'store');
  room(-1.05, 1.05, pz(438), pz(516), 'galley');
  room(-1.05, 1.05, pz(995), pz(1021.5), 'store');
  room(-1.05, 1.05, pz(1273), pz(1300), 'lav');
  room(-1.05, 1.05, pz(1302.5), pz(1329), 'galley');
  room(1.38, 2.8, pz(1332), pz(1360), 'store');
  room(-1.2, 1.2, pz(1398), pz(1568), 'store');
  box(mats.wood, 5.0, H, 0.06, 0, H / 2, pz(1583));
  for (const x of [-0.93, 0.93]) box(mats.bulkhead, 0.04, H, 1.6, x, H / 2, pz(1583) + 0.85);

  // ---- bar: barra en herradura, sofás junto a las ventanillas y banco ----
  const zBar = pz(1194);
  const horseshoe = (ro, ri, h, y) => {
    const sh = new THREE.Shape();
    sh.moveTo(ro, 0);
    sh.lineTo(ro, 0.55);
    sh.absarc(0, 0.55, ro, 0, Math.PI, false);
    sh.lineTo(-ro, 0);
    sh.lineTo(-ri, 0);
    sh.lineTo(-ri, 0.55);
    sh.absarc(0, 0.55, ri, Math.PI, 0, true);
    sh.lineTo(ri, 0);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 28 });
    g.rotateX(Math.PI / 2);
    g.translate(0, y + h, zBar);
    return g;
  };
  put(mats.wood, horseshoe(0.84, 0.52, 1.0, 0));
  put(mats.gold, horseshoe(0.86, 0.5, 0.03, 0.98));
  put(mats.shellWhite, horseshoe(0.93, 0.46, 0.05, 1.01));
  put(mats.gold, horseshoe(0.86, 0.5, 0.025, 0.08));
  soft(mats.wood, 1.9, 1.5, 0.3, 0, 0.75, zBar - 0.2, 0.03);
  soft(mats.gold, 1.92, 0.025, 0.32, 0, 1.5, zBar - 0.2, 0.008);
  for (let i = 0; i < 11; i++) {
    put(i % 3 ? mats.gold : mats.steel, new THREE.CylinderGeometry(0.03, 0.035, 0.2, 10), -0.75 + i * 0.15, 1.61, zBar - 0.2);
  }
  for (const a of [0.25, 0.9, 1.57, 2.24, 2.89]) {
    const x = Math.cos(a) * 1.22;
    const z = zBar + 0.55 + Math.sin(a) * 1.22;
    put(mats.gold, new THREE.CylinderGeometry(0.025, 0.14, 0.66, 14), x, 0.33, z);
    put(mats.plain.plus, new THREE.CylinderGeometry(0.17, 0.16, 0.08, 20), x, 0.7, z);
  }
  for (const s of [-1, 1]) {
    soft(mats.wood, 0.16, 0.62, pz(1253) - pz(1183), s * 2.87, 0.31, pz(1218), 0.03);
    [-1, 0, 1].forEach((i) => {
      const z = pz(1218) + i * 0.86;
      const ry = s * i * 0.12;
      const x = s * (2.48 - Math.abs(i) * 0.05);
      soft(mats.quilt.plus, 0.56, 0.24, 0.83, x, 0.32, z, 0.07, ry);
      soft(mats.quilt.plus, 0.16, 0.5, 0.83, x + s * 0.24, 0.62, z, 0.06, ry);
      soft(mats.shellWhite, 0.54, 0.2, 0.8, x, 0.12, z, 0.03, ry);
    });
  }
  soft(mats.quilt.plus, 1.86, 0.24, 0.42, 0, 0.33, pz(1262), 0.07);
  soft(mats.shellWhite, 1.82, 0.22, 0.4, 0, 0.12, pz(1262), 0.03);
  soft(mats.quilt.plus, 1.86, 0.5, 0.12, 0, 0.62, pz(1269), 0.05);

  for (const [mat, geos] of bins) {
    const merged = keep(BufferGeometryUtils.mergeBufferGeometries(geos, false));
    geos.forEach((g) => g.dispose());
    mesh(merged, mat, !mat.transparent);
  }

  // ---- alas, motores y cola ----
  const spanX = [1.5, 3.5, 4.55, 6, 8, 11.1, 14, 17.5, 20.95, 24.5, 28, 31, 33.4, 35, 36.5, 37.3, 38, 38.35];
  const le = (x) => lerpAt(WING_LE, x);
  const te = (x) => lerpAt(WING_TE, x);
  const wingGeo = keep(aero(spanX, le, te, wingY, wingThick));
  // chapas más claras sobre el extradós: slats y flaps, como en el plano
  const onWing = (x0, x1, z0, z1, n = 26) => keep(grid(n, 6, (u, v) => {
    const x = x0 + (x1 - x0) * u;
    const z = z0(x) + (z1(x) - z0(x)) * v;
    return [x, wingTop(x, z) + 0.03, z];
  }));
  const flapFront = [[4.07, 26.77], [10.9, 28.2], [33.4, 38.1]];
  const slatBack = [[4.15, 16.6], [20.15, 27.05], [36.3, 36.8]];
  const slat = onWing(4.15, 36.2, (x) => le(x) + 0.12, (x) => lerpAt(slatBack, x));
  const flapZ = (x) => lerpAt(flapFront, x);
  const flap = onWing(4.07, 33.4, flapZ, (x) => te(x) - 0.04);
  const joints = [10.9, 20.95, 27].map((x) => onWing(x, x + 0.06, (q) => flapZ(q) - 0.01, (q) => te(q) - 0.02, 1));
  joints.forEach((g) => g.translate(0, 0.012, 0));
  // juntas del cajón central y de los alerones
  const wingLine = (pts) => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([x, z]) => new THREE.Vector3(x, wingTop(x, z) + 0.035, z)), false, 'catmullrom', 0.01
    );
    return keep(new THREE.TubeGeometry(curve, 60, 0.03, 4));
  };
  const spanLine = (z, x0, x1) => wingLine(steps(x0, x1, 24).map((x) => [x, z(x)]));
  const seams = [
    spanLine((x) => lerpAt(slatBack, x) + 0.05, 4.2, 36.2),
    spanLine((x) => flapZ(x) - 0.75, 4.2, 33.2),
    wingLine([[33.4, 37.2], [33.4, 38.8]]),
    wingLine([[36.2, le(36.2) + 0.2], [36.2, te(36.2) - 0.1]]),
  ];

  // carenados de los flaps: canoas que asoman tras el ala, con la punta roja
  const canoe = (len, r, k0, k1) => {
    const pts = steps(k0, k1, 18).map((k) => new THREE.Vector2(
      Math.max(0.002, r * Math.pow(Math.sin(Math.PI * Math.pow(k, 0.62)), 0.75)), k * len
    ));
    const g = new THREE.LatheGeometry(pts, 18);
    g.rotateX(Math.PI / 2);
    g.scale(0.72, 1.15, 1);
    return keep(g);
  };
  const pod = canoe(6.4, 0.5, 0, 0.93);
  const podTip = canoe(6.4, 0.5, 0.93, 1);

  // aletas en flecha de la punta del ala
  const fenceShape = new THREE.Shape([[-1.1, 0], [0.75, 1.3], [1.2, 1.3], [0.95, 0], [1.15, -1.15], [0.75, -1.15]]
    .map(([z, y]) => new THREE.Vector2(-z, y)));
  const fenceGeo = keep(new THREE.ExtrudeGeometry(fenceShape, {
    depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1,
  }));
  fenceGeo.rotateY(Math.PI / 2);

  // motor: góndola, labio, álabes, cono con espiral, tobera y punta caliente
  const turned = (pts, n = 48) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
    g.rotateX(Math.PI / 2);
    return keep(g);
  };
  const cowl = monotone([[0, 0], [0.3, 0.1], [0.9, 0.21], [1.8, 0.27], [2.8, 0.271]]);
  const nac = turned([
    ...steps(0.12, 2.6, 14).map((y) => [1.68 + cowl(y), y]),
    [1.94, 3.1], [1.86, 3.7], [1.73, 4.3], [1.58, 4.8], [1.5, 4.8], [1.55, 4.2],
  ]);
  const lip = turned([[1.44, 1.05], [1.46, 0.6], [1.48, 0.2], [1.53, 0.05], [1.6, 0], [1.67, 0.03], [1.722, 0.12]]);
  const core = turned([[1.42, 4], [1.28, 4.8], [1.02, 5.7], [0.86, 6.15], [0.8, 6.15], [0.8, 5.4]]);
  const plug = turned([[0.62, 5.2], [0.6, 5.9], [0.38, 6.7], [0.002, 7.5]], 32);
  const spinner = turned(steps(0, 1, 12).map((k) => [Math.max(0.002, 0.43 * Math.sqrt(k)), k * 0.62]), 32);
  const disc = keep(new THREE.CircleGeometry(1.46, 40));
  disc.rotateY(Math.PI);
  const blades = [];
  for (let i = 0; i < 24; i++) {
    blades.push(grid(8, 3, (u, v) => {
      const r = 0.36 + 1.07 * u;
      const a = (i / 24) * Math.PI * 2 + 0.34 * Math.sin(u * Math.PI) - 0.1 * u + (v - 0.5) * (0.3 - 0.12 * u);
      return [Math.cos(a) * r, Math.sin(a) * r, (v - 0.5) * (0.5 - 0.24 * u)];
    }));
  }
  const fanBlades = keep(BufferGeometryUtils.mergeBufferGeometries(blades, false));
  blades.forEach((g) => g.dispose());

  const stabX = [0.6, 2, 3.1, 6, 9, 11.5, 13.1, 13.8, 14.3, 14.6];
  const stabGeo = keep(aero(
    stabX, (x) => lerpAt(STAB_LE, x), (x) => lerpAt(STAB_TE, x), (x) => 1.5 + 0.09 * x,
    (x) => (lerpAt(STAB_TE, x) - lerpAt(STAB_LE, x)) * 0.09 + 0.03
  ));

  for (const sx of [-1, 1]) {
    // el lado izquierdo es el derecho reflejado
    const side = new THREE.Group();
    side.scale.x = sx;
    group.add(side);
    const add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      side.add(m);
      return m;
    };
    add(wingGeo, A.wing);
    add(slat, A.flap).castShadow = false;
    add(flap, A.flap).castShadow = false;
    for (const g of [...joints, ...seams]) add(g, A.line).castShadow = false;
    for (const [x, k] of [[8.9, 1.12], [12.6, 1.08], [16.6, 1], [20.7, 0.9], [24.6, 0.8]]) {
      for (const [geo, mat] of [[pod, A.wing], [podTip, A.red]]) {
        const m = add(geo, mat, x, wingY(x) - 0.42 * k - wingThick(x) * 0.12, te(x) - 4.7 * k);
        m.scale.setScalar(k);
        m.rotation.x = 0.05;
      }
    }
    add(fenceGeo, A.fin, 38.28, wingY(38.3), 40);
    for (const [x, z, y] of ENGINES) {
      for (const [geo, mat, dz] of [
        [nac, A.tail, 0], [lip, A.lip, 0], [core, A.core, 0], [plug, A.plug, 0],
        [fanBlades, A.blade, 0.92], [disc, A.pane, 1.2], [spinner, A.swirl, 0.42],
      ]) add(geo, mat, x, y, z + dz);
      // soporte: sale del lomo de la góndola, pasa bajo el ala y acaba en punta
      const zl = le(x);
      const under = (zz) => wingY(x) - foil(THREE.MathUtils.clamp((zz - zl) / (te(x) - zl), 0, 1)) * wingThick(x) * 0.5;
      const z0 = z + 0.7;
      const z1 = zl + 6;
      const pylon = keep(grid(36, 20, (u, v) => {
        const zz = z0 + (z1 - z0) * u;
        const a = v * Math.PI * 2;
        const rise = THREE.MathUtils.clamp((zz - z0) / (zl + 0.3 - z0), 0, 1);
        const top = zz < zl + 0.3
          ? THREE.MathUtils.lerp(y + 1.72, wingY(x) + 0.02, Math.sin((rise * Math.PI) / 2))
          : under(zz) + 0.08;
        const drop = THREE.MathUtils.smoothstep(zz, z + 4, z1);
        const low = Math.min(top - 0.02, THREE.MathUtils.lerp(y + 1.35, under(z1), drop));
        const box = (n) => Math.sign(n) * Math.pow(Math.abs(n), 0.55);
        return [-foil(u) * 0.62 * box(Math.cos(a)), (top + low) / 2 + ((top - low) / 2) * box(Math.sin(a)), zz];
      }));
      add(pylon, A.flap, x);
    }
    add(stabGeo, A.tail);
  }

  // deriva: alta y en flecha, con el arranque curvo sobre el lomo y punta redonda
  const FIN_Y = 3.2;
  const FIN_H = 14.4;
  const finLe = (u) => 55 + 11.6 * u - 4.2 * (1 - u) ** 12 + 1.5 * Math.max(0, (u - 0.93) / 0.07) ** 2;
  const finTe = (u) => 66.6 + 5 * u;
  const finThick = (u) => (finTe(u) - finLe(u)) * 0.085 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.95) / 0.05) ** 2));
  mesh(keep(grid(48, 32, (u, v) => {
    const a = v * Math.PI * 2;
    const c = 0.5 + 0.5 * Math.cos(a);
    return [Math.sign(Math.sin(a)) * foil(c) * finThick(u), FIN_Y + FIN_H * u, finLe(u) + (finTe(u) - finLe(u)) * c];
  })), A.fin);
  // junta del timón
  for (const s of [-1, 1]) {
    const pts = steps(0.12, 0.93, 12).map((u) => {
      const c = 0.7;
      return new THREE.Vector3(s * (foil(c) * finThick(u) + 0.01), FIN_Y + FIN_H * u, finLe(u) + (finTe(u) - finLe(u)) * c);
    });
    mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 4)), A.line, false);
  }
  // escape del grupo auxiliar
  const apu = mesh(keep(new THREE.CylinderGeometry(0.26, 0.3, 0.7, 24)), A.core);
  apu.rotation.x = Math.PI / 2;
  apu.position.set(0, 2.85, TAIL + 0.3);
  // carenado del encastre: la panza se ensancha y se aplana entre las alas
  const along = (pts) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
    return curve.getSpacedPoints(24);
  };
  const Y_FAIR = -1.72;
  const hullSide = along(steps(0, 1, 14).map((k) => {
    const y = Y_FAIR + (Y_BOTTOM - Y_FAIR) * Math.sin((k * Math.PI) / 2);
    return [k === 1 ? 0 : halfWidth(y), y];
  }));
  const fairSide = along([
    [halfWidth(Y_FAIR), Y_FAIR], [3.78, -2.15], [3.92, -2.75], [3.72, -3.45], [3, -3.93], [1.6, -4.08], [0, -4.1],
  ]);
  mesh(keep(grid(72, 48, (u, v) => {
    const z = 7.6 + 34 * u;
    const j = Math.round(Math.abs(v - 0.5) * 48);
    const e = THREE.MathUtils.smoothstep(z, 7.6, 14.5) * (1 - THREE.MathUtils.smoothstep(z, 31, 41.6));
    const h = hullSide[24 - j];
    const f = fairSide[24 - j];
    const side = v < 0.5 ? 1 : -1;
    const k = 0.993 + 0.007 * Math.min(1, e * 6); // los extremos nacen bajo la piel
    return [side * (h.x + (f.x - h.x) * e) * k, (h.y + (f.y - h.y) * e) * k, z];
  })), A.tail);
}
