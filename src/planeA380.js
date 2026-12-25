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
const noseW = (t) => Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.7)));
const noseTop = (t) => Math.pow(Math.max(0, 1 - Math.pow(t, 1.5)), 1.05);
const noseLow = (t) => Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.2)));
const tailS = (t) => 1 - 0.9 * Math.pow(t, 1.5);

// escala de la sección en z alrededor de la altura `y`: ancho, techo y panza
const sectionAt = (z) => {
  if (z < Z_A) {
    const t = Math.min(1, (Z_A - z) / L_NOSE);
    return { y: -1.35, w: noseW(t), up: noseTop(t), down: noseLow(t) };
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

const wingY = (x) => -2.1 + 0.09 * (x - 3.5) + 0.0018 * (x - 3.5) ** 2;
const wingThick = (x) => (lerpAt(WING_TE, x) - lerpAt(WING_LE, x)) * 0.1 + 0.04;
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
    color: srgb(hex), roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.22, envMapIntensity: 0.45, ...opts,
  });
  const cut = { clippingPlanes: clip, clipShadows: true };
  return {
    shell: paint(0xc6cad0, { ...cut, alphaMap: winAlpha, alphaTest: 0.5 }),
    nose: paint(0xc6cad0, cut),
    tail: paint(0xc6cad0),
    fin: paint(0xa3aab4),
    wing: paint(0x989fa9, { roughness: 0.42 }),
    flap: paint(0xcdd1d7, { roughness: 0.45, side: THREE.DoubleSide }),
    line: mkStd({ color: srgb(0x7d8591), roughness: 0.8, side: THREE.DoubleSide }),
    doorCut: mkStd({ color: srgb(0x7d8591), roughness: 0.8, ...cut }),
    cap: mkStd({ color: srgb(0xc4c8ce), roughness: 0.75, side: THREE.DoubleSide }),
    wall: mkStd({ color: srgb(0xe9e3d9), roughness: 0.9, side: THREE.BackSide, ...cut }),
    pane: mkStd({ color: srgb(0x0e131b), roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide }),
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
  mesh(keep(skin(HALF, steps(NOSE + 0.001, Z_A, 40, (k) => k * k))), A.nose);
  mesh(keep(skin(HALF, steps(Z_B, Z_CUT_END, 8))), A.nose);
  mesh(keep(skin(HALF, steps(Z_CUT_END, TAIL, 26))), A.tail);

  // cara del corte donde la cola conserva su techo
  const face = (z) => {
    const s = sectionAt(z);
    const pts = HALF.map(([x, y]) => place(s, x, y));
    const all = [...pts, ...pts.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    return keep(new THREE.ShapeGeometry(new THREE.Shape(all.map(([x, y]) => new THREE.Vector2(x, y)))));
  };
  mesh(face(Z_CUT_END), A.cap).position.z = Z_CUT_END;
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
  for (const z of [...steps(NOSE + 0.05, Z_A, 60), ...steps(Z_B, Z_CUT_END, 8)]) {
    const s = sectionAt(z);
    const k = cutY >= s.y ? s.up : s.down;
    const y = s.y + (cutY - s.y) / Math.max(k, 0.001);
    if (y < Y_TOP - 0.002) outline.push([halfWidth(y) * s.w, z]);
  }
  outline.unshift([0, outline[0][1] - 0.12]);
  const capShape = new THREE.Shape([
    ...outline.map(([x, z]) => new THREE.Vector2(x, z)),
    ...outline.slice(1).reverse().map(([x, z]) => new THREE.Vector2(-x, z)),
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

  // parabrisas: seis lunas sobre la frente del morro
  const pane = (a0, a1) => keep(grid(8, 6, (u, v) => {
    const a = a0 + (a1 - a0) * v;
    const z = -5.55 + 0.75 * Math.abs(a) + 1.15 * u;
    const [x, y] = place(sectionAt(z), R_OUT * Math.sin(a), YC + R_OUT * Math.cos(a));
    return [x * 1.004, y + 0.018, z];
  }));
  for (const s of [-1, 1]) {
    for (const [a0, a1] of [[0.015, 0.27], [0.32, 0.62], [0.67, 0.95]]) mesh(pane(s * a0, s * a1), A.pane, false);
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
  // cubierta principal: solo se ve por fuera
  instances(
    keep(new THREE.ShapeGeometry(new THREE.Shape(windowOutline(0.13, 0.19)))), A.pane, Math.round(windows) - 2,
    (sx, z) => {
      dummy.position.set(sx * (halfWidth(-1.3) + 0.012), -1.3, z + WIN_EVERY);
      dummy.rotation.set(0, (sx * Math.PI) / 2, 0);
    }
  );
  // contorno de las puertas de las dos cubiertas
  const doors = [[-1.55, [4.5, 14.2, 25.4, 36.4, 47.6]], [0.72, [3, 33, 85].map((n) => Z_A + n * WIN_EVERY)]]; // jambas entre dos ventanillas
  for (const [y0, zs] of doors) {
    for (const z0 of zs) {
      for (const sx of [-1, 1]) {
        const at = (z, y) => new THREE.Vector3(sx * (halfWidth(y) + 0.012), y, z);
        const ring = windowOutline(WIN_EVERY, 1.0, 7, 40).map((p) => at(z0 + p.x, y0 + p.y));
        const curve = new THREE.CatmullRomCurve3(ring, true);
        const door = mesh(keep(new THREE.TubeGeometry(curve, 80, 0.022, 4, true)), y0 > 0 ? A.doorCut : A.line, false);
        door.receiveShadow = false;
      }
    }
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
  const podGeo = keep(new THREE.SphereGeometry(1, 16, 12));
  podGeo.scale(0.24, 0.3, 1.9);

  const nac = keep(new THREE.LatheGeometry(
    [[1.5, 0.1], [1.56, 0], [1.72, 0.06], [1.9, 0.7], [1.93, 1.9], [1.8, 3.6], [1.42, 5]].map(([r, y]) => new THREE.Vector2(r, y)), 44
  ));
  nac.rotateX(Math.PI / 2);
  const fan = keep(new THREE.CircleGeometry(1.54, 40));
  fan.rotateY(Math.PI);
  const spin = keep(new THREE.ConeGeometry(0.42, 0.9, 24));
  spin.rotateX(-Math.PI / 2);
  const noz = keep(new THREE.ConeGeometry(1.05, 2.1, 32));
  noz.rotateX(Math.PI / 2);
  const intake = keep(new THREE.CylinderGeometry(1.5, 1.54, 0.7, 40, 1, true));
  intake.rotateX(Math.PI / 2);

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
    for (const g of joints) add(g, A.line).castShadow = false;
    for (const x of [8.9, 12.6, 16.6, 20.7, 24.6]) add(podGeo, A.flap, x, wingY(x) - 0.12, te(x) - 0.35);
    // aleta de punta de ala, por encima y por debajo
    const fence = add(unitBox, A.fin, 38.3, wingY(38.3), 39.9);
    fence.scale.set(0.07, 2.1, 1.7);
    fence.rotation.x = -0.35;
    for (const [x, z, y] of ENGINES) {
      add(nac, A.tail, x, y, z);
      add(intake, A.cap, x, y, z + 0.4);
      add(fan, mats.fan, x, y, z + 0.72);
      add(spin, mats.engine, x, y, z + 0.45);
      add(noz, mats.engine, x, y, z + 5.1);
      // soporte: de la góndola al borde de ataque, sin asomar sobre el ala
      const z1 = le(x) + 1.2;
      const prof = [[z + 0.9, y + 1.6], [z + 1.4, y + 2.02], [z1, wingY(x) + 0.02], [z1, y + 1.2]];
      const pylon = keep(new THREE.ExtrudeGeometry(
        new THREE.Shape(prof.map(([zz, py]) => new THREE.Vector2(-zz, py))),
        { depth: 0.26, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 }
      ));
      pylon.rotateY(Math.PI / 2); // el largo de la forma pasa a z
      add(pylon, A.flap, x - 0.13);
    }
    add(stabGeo, A.tail);
  }

  // deriva: el mismo perfil, levantado sobre la cola
  const finGeo = keep(grid(10, 32, (u, v) => {
    const a = v * Math.PI * 2;
    const c = 0.5 + 0.5 * Math.cos(a);
    const z0 = 56.7 + 9.4 * u;
    const chord = 9.4 - 5.2 * u;
    return [Math.sign(Math.sin(a)) * foil(c) * (chord * 0.09), 3.4 + 10.6 * u, z0 + chord * c];
  }));
  mesh(finGeo, A.fin);
  const tipGeo = keep(grid(16, 1, (u, v) => {
    const c = u;
    return [(v ? 1 : -1) * foil(c) * (4.2 * 0.09), 14, 66.1 + 4.2 * c];
  }));
  mesh(tipGeo, A.flap);
  // carenado entre el ala y la panza
  const belly = mesh(keep(new THREE.SphereGeometry(1, 40, 24)), A.tail);
  belly.scale.set(3.95, 1.5, 10.5);
  belly.position.set(0, -2.75, 21);
}
