import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Trama fina de tapicería. Las UV están en metros para conservar la escala
// entre piezas y los mipmaps eliminan el grano al alejar la cámara.
export function upholsteryMap() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 41;
  for (let i = 0; i < size * size; i++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const weave = ((i + Math.floor(i / size)) % 4) < 2;
    const value = 210 + (seed >>> 27) + (weave ? 13 : 0);
    pixels.set([value, value, value, 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.repeat.set(8, 8);
  map.needsUpdate = true;
  return map;
}

// Secciones concéntricas de una pieza tapizada. El eje Z local apunta hacia
// la cara vista. Cada sección indica el retranqueo del borde, la profundidad,
// el sombreado de contacto y el ángulo de la normal respecto al plano XY.
function panel(detail, width, height, depth, radius, {
  seam = false, crown = 0, shade = 1, shape, divisions = 3,
} = {}) {
  const half = depth / 2;
  const b = Math.min(half * 0.9, radius * 0.76, 0.038);
  const rings = detail ? [
    [b, -half, 0.65, -90],
    [b * 0.29, -half + b * 0.29, 0.74, -45],
    [0, -half + b, 0.86, 0],
    [0, half - b, 0.9, 0],
    [b * 0.076, half - b * 0.617, 0.94, 22.5],
    [b * 0.293, half - b * 0.293, 0.98, 45],
    [b * 0.617, half - b * 0.076, 1, 67.5],
    [b, half, 1, 83],
  ] : [
    [b * 0.45, -half, 0.7, -38],
    [0, half - b * 0.7, 0.88, 8],
    [b * 0.7, half, 1, 90],
  ];
  if (detail && seam) {
    // Vivo y surco en el encuentro entre el canto y el paño central.
    rings.push(
      [b + 0.002, half + 0.0014, 1.16, 75],
      [b + 0.004, half + 0.001, 0.91, 126],
      [b + 0.0055, half - 0.001, 0.52, 94],
      [b + 0.0075, half, 0.82, 70],
      [b + 0.012, half + 0.001, 1, 90]
    );
  }
  const inset = rings[rings.length - 1][0];
  const positions = [], colors = [], uvs = [], indices = [], normals = [];
  const p = new THREE.Vector3(), tangent = new THREE.Vector3(), cross = new THREE.Vector3();
  const deform = (v, face) => {
    if (detail && face && crown) {
      const u = v.x / (width / 2 - inset), w = v.y / (height / 2 - inset);
      v.z += crown * (1 - u * u) * (1 - w * w);
    }
    if (shape) shape(v);
  };
  // Deformamos las dos tangentes junto al vértice para que la normal siga
  // la superficie del acolchado incluso en los triángulos largos de las tapas.
  const point = (x, y, z, light, angle, slope, face) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    p.set(x, y, z);
    tangent.set(-dy, dx, 0).multiplyScalar(0.0001).add(p);
    cross.set(-dx * Math.sin(slope), -dy * Math.sin(slope), Math.cos(slope))
      .multiplyScalar(0.0001).add(p);
    deform(p, face);
    deform(tangent, face);
    deform(cross, face);
    const n = tangent.sub(p).cross(cross.sub(p)).normalize();
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    const tone = light * (typeof shade === 'function' ? (detail ? shade(p) : 0.85) : shade);
    colors.push(tone, tone, tone);
    uvs.push(x + dx * (half - z), y + dy * (half - z));
  };
  const steps = detail ? 5 : (radius >= 0.06 ? 2 : 1);
  const midpoints = detail ? divisions : (divisions > 3 ? 3 : 1);
  const count = (steps + 1 + midpoints) * 4;
  const contour = (offset, z, light, degrees, scale = 1) => {
    const w = width / 2 - offset, h = height / 2 - offset;
    const r = Math.min(w - 0.001, h - 0.001, radius - offset * 0.72);
    const add = (x, y, a) => point(x * scale, y * scale, z, light, a,
      THREE.MathUtils.degToRad(degrees), offset === inset && z > 0);
    for (let q = 0; q < 4; q++) {
      const cx = (q === 0 || q === 3 ? 1 : -1) * (w - r);
      const cy = (q < 2 ? 1 : -1) * (h - r);
      for (let i = 0; i <= steps; i++) {
        const a = (q + i / steps) * Math.PI / 2;
        add(cx + r * Math.cos(a), cy + r * Math.sin(a), a);
      }
      for (let i = 1; i <= midpoints; i++) {
        const f = 1 - 2 * i / (midpoints + 1);
        const a = (q + 1) * Math.PI / 2;
        if (q % 2) add(Math.sign(cx) * w, cy * f, a);
        else add(cx * f, Math.sign(cy) * h, a);
      }
    }
  };
  for (const ring of rings) contour(...ring);
  if (detail && (crown || shape)) {
    contour(inset, half, 1, 90, 0.72);
    contour(inset, half, 1, 90, 0.4);
  }
  const end = positions.length / 3;
  point(0, 0, -half, 0.65, 0, -Math.PI / 2, false);
  point(0, 0, half, 1, 0, Math.PI / 2, true);
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    indices.push(end, next, i, end + 1, end - count + i, end - count + next);
    for (let j = 0; j < end - count; j += count) {
      const a = j + i, b = j + next;
      indices.push(a, b, b + count, a, b + count, a + count);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

const front = Math.PI;
const up = -Math.PI / 2;
const smooth = THREE.MathUtils.smoothstep;
const seatShade = (p) => (1 - 0.63 * smooth(-p.y, 0.055, 0.22))
  * (1 - 0.25 * smooth(Math.abs(p.x), 0.19, 0.26));

function vipSeat(detail, fabric, frame) {
  const pad = (...args) => panel(detail, ...args);
  // Zócalo retranqueado, cuerpo bajo y reposapiés recogido.
  frame.push(pad(0.69, 0.44, 0.065, 0.045).rotateX(up).translate(0, 0.0325, 0.082));
  fabric.push(
    pad(0.53, 0.31, 0.62, 0.046, { shade: 0.54 }).translate(0, 0.198, 0.012),
    pad(0.51, 0.29, 0.065, 0.045, { shade: 0.77, crown: 0.008, seam: true })
      .rotateY(front).rotateX(-0.06).translate(0, 0.206, -0.317),
    pad(0.525, 0.555, 0.124, 0.067, { crown: 0.014, seam: true, shade: seatShade })
      .rotateX(up + 0.075).translate(0, 0.38, -0.088)
  );

  // Respaldo envolvente, más estrecho en la cabecera. La curvatura lateral
  // se aplica también al acolchado delantero para que asiente sobre el dorso.
  const tilt = 0.18;
  fabric.push(
    pad(0.59, 0.715, 0.139, 0.077, {
      seam: true, crown: 0.013, divisions: 13,
      shade: (p) => 0.48 + 0.5 * smooth(p.y, -0.32, -0.05) - 0.53 * smooth(p.y, 0.155, 0.25),
      shape(p) {
        p.z -= p.x * p.x * 0.56;
        p.x *= 1 - 0.145 * smooth(-p.y, 0.01, 0.2) - 0.2 * smooth(p.y, -0.074, 0.36);
      },
    }).rotateX(tilt).translate(0, 0.662, 0.253)
  );
  const wrap = (p) => { p.z += p.x * p.x * 0.5; };
  fabric.push(
    pad(0.389, 0.217, 0.11, 0.052, {
      crown: 0.015, shape: wrap, shade: (p) => 0.47 + 0.53 * smooth(p.y, -0.105, -0.035),
    })
      .rotateY(front).rotateX(0.095).translate(0, 0.534, 0.133),
    pad(0.388, 0.282, 0.099, 0.059, {
      crown: 0.012, shape: wrap, seam: true,
      shade: (p) => 1 - 0.55 * smooth(Math.abs(p.y), 0.08, 0.14),
    })
      .rotateY(front).rotateX(tilt).translate(0, 0.767, 0.173),
    pad(0.414, 0.16, 0.27, 0.075, { crown: 0.013, shade: 1.08 })
      .rotateY(front).rotateX(0.044).translate(0, 0.969, 0.273)
  );
  for (const side of [-1, 1]) {
    // Orejeras y brazos curvos con la almohadilla superior independiente.
    const wing = (p) => {
      const t = p.y / 0.49 + 0.5;
      p.x = p.x * (1.12 - 0.44 * t) + side * (0.232 - 0.027 * t * t);
    };
    const arm = (p) => {
      const z = -side * p.x;
      p.y -= (p.y + 0.245) * 0.042 * smooth(-z, 0.273, 0.356);
    };
    const x = side * 0.325;
    fabric.push(
      pad(0.114, 0.49, 0.155, 0.052, { shape: wing, crown: 0.016, shade: 0.88 })
        .rotateY(front).rotateX(tilt).translate(0, 0.735, 0.165),
      pad(0.712, 0.49, 0.128, 0.083, {
        shape: arm, shade: (p) => 0.36 + 0.41 * smooth(p.y, -0.24, 0.1), crown: 0.006,
      })
        .rotateY(side * Math.PI / 2).translate(x, 0.286, 0),
      pad(0.139, 0.468, 0.076, 0.057, { crown: 0.006 })
        .rotateX(up).translate(x, 0.553, 0.076)
    );
    // Portavasos con pared interior, fondo y labio redondeado.
    const profile = detail ? [
      [0.058, -0.043, 1], [0.059, -0.006, 1], [0.058, 0, 2], [0.055, 0.003, 4],
      [0.049, 0.003, 4], [0.047, 0, 1], [0.045, -0.015, 0.3],
      [0.041, -0.018, 0.15], [0, -0.018, 0.1],
    ] : [[0.057, -0.043, 1], [0.057, 0, 1], [0, 0, 0.2]];
    const cup = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), detail ? 32 : 10);
    // En el eje de giro, la última cara de cada sector colapsa en una línea.
    const stride = (profile.length - 1) * 6;
    cup.setIndex(Array.from(cup.index.array).filter((_, i) => i % stride < stride - 3));
    const colors = [];
    for (let i = 0; i < cup.attributes.position.count; i++) {
      const tone = profile[i % profile.length][2];
      colors.push(tone, tone, tone);
    }
    cup.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    frame.push(cup.translate(x, 0.551, -0.222));
  }
}

function standardSeat(detail, fabric, frame) {
  const pad = (...args) => panel(detail, ...args);
  const tilt = 0.14;
  const curve = (p) => { p.z += p.x * p.x * 0.54; };
  const post = (r, h) => new THREE.CylinderGeometry(r, r, h, detail ? 32 : 8);
  frame.push(
    post(0.19, 0.026).translate(0, 0.013, 0.04),
    post(0.046, 0.336).translate(0, 0.19, 0.04),
    pad(0.51, 0.51, 0.062, 0.063).rotateX(up).translate(0, 0.352, -0.007),
    pad(0.516, 0.639, 0.061, 0.069, { shape(p) { p.z -= p.x * p.x * 0.54; } })
      .rotateX(tilt).translate(0, 0.654, 0.246)
  );
  fabric.push(
    pad(0.486, 0.499, 0.125, 0.058, { crown: 0.013, seam: true, shade: seatShade })
      .rotateX(up + 0.06).translate(0, 0.427, -0.037),
    pad(0.496, 0.556, 0.108, 0.063, {
      crown: 0.016, seam: true, shape: curve, shade: (p) => 0.47 + 0.53 * smooth(p.y, -0.23, -0.11),
    })
      .rotateY(front).rotateX(tilt).translate(0, 0.71, 0.181)
  );
  for (const side of [-1, 1]) {
    const x = side * 0.288;
    frame.push(
      pad(0.179, 0.257, 0.068, 0.045).rotateY(side * Math.PI / 2).translate(side * 0.273, 0.463, 0.106),
      pad(0.091, 0.42, 0.036, 0.04).rotateX(up).translate(x, 0.574, 0.012)
    );
    fabric.push(pad(0.093, 0.403, 0.047, 0.044, { crown: 0.005 })
      .rotateX(up).translate(x, 0.603, 0.012));
  }
}

// Las placas comparten geometría y se reutiliza el número entre filas.
export function numberVipSeat(seat, number, cache) {
  const key = 'vip-' + number;
  if (!cache[key]) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d1ae79';
    ctx.fillRect(0, 0, 192, 96);
    ctx.fillStyle = '#271f20';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(6, 6, 180, 84, 26);
    else ctx.rect(6, 6, 180, 84);
    ctx.fill();
    ctx.fillStyle = '#ffe1a7';
    ctx.font = '600 60px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(number), 96, 50);
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    cache[key] = new THREE.MeshStandardMaterial({ map, roughness: 0.53 });
  }
  seat.getObjectByName('number').material = cache[key];
}

// Una geometría compartida por material y nivel, independientemente del aforo.
export function buildSeatTemplate(vip, mats) {
  const seat = new THREE.LOD();
  for (const detail of [true, false]) {
    const fabric = [], frame = [];
    (vip ? vipSeat : standardSeat)(detail, fabric, frame);
    const level = new THREE.Group();
    for (const g of frame) {
      if (!g.attributes.color) {
        const colors = new Float32Array(g.attributes.position.count * 3).fill(1);
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
    }
    const add = (parts, mat, name) => {
      const mesh = new THREE.Mesh(BufferGeometryUtils.mergeBufferGeometries(parts), mat);
      mesh.name = name;
      mesh.castShadow = true;
      level.add(mesh);
      parts.forEach((g) => g.dispose());
    };
    add(fabric, vip ? mats.vipMark : mats.std, 'swap');
    add(frame, mats.shell, 'frame');
    if (vip && detail) {
      const plate = panel(true, 0.092, 0.046, 0.006, 0.016);
      const { position, uv } = plate.attributes;
      for (let i = 0; i < position.count; i++) {
        uv.setXY(i, position.getX(i) / 0.092 + 0.5, position.getY(i) / 0.046 + 0.5);
      }
      const badge = new THREE.Mesh(plate, mats.shell);
      badge.name = 'number';
      badge.rotation.x = 0.044;
      badge.position.set(0, 0.963, 0.409);
      level.add(badge);
    }
    seat.addLevel(level, detail ? 0 : (vip ? 6 : 4));
  }
  return seat;
}

// Sombra de contacto bajo los zócalos. Se dibujan todas en una sola llamada.
export function contactMaterial() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) * 2 / size - 1;
      const v = (y + 0.5) * 2 / size - 1;
      const r = (u ** 4 + v ** 4) ** 0.25;
      pixels[(y * size + x) * 4 + 3] = 165 * (1 - smooth(r, 0.35, 1));
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false });
}

export function seatContacts(seats, plane, material) {
  const shadows = new THREE.InstancedMesh(plane, material, seats.length);
  const base = (w, d) => new THREE.Matrix4().makeRotationX(up)
    .scale(new THREE.Vector3(w, d, 1)).setPosition(0, 0.002, d / 2 - 0.15);
  const vip = base(1.06, 0.64), std = base(0.72, 0.51);
  const matrix = new THREE.Matrix4();
  seats.forEach((seat, i) => {
    matrix.multiplyMatrices(seat.matrixWorld, seat.userData.autoVip ? vip : std);
    shadows.setMatrixAt(i, matrix);
  });
  return shadows;
}
