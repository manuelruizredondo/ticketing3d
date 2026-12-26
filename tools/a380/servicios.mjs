// Panel de servicios del techo (luces de lectura, aire, llamada y rótulo luminoso), dibujado aquí
// para que de cerca sea redondo de verdad. Sustituye al de la exportación, en el mismo sitio.
// panel(n, fino) → n plazas; coordenadas en metros: X hacia la cola, Y a lo ancho, Z arriba.
const MAT = {
  marco: 'Cabin • Shadow grey', cuerpo: 'Cabin • Injection moulding', visor: 'Cabin • Oyster white', aro: 'Cabin • White alloy', oscuro: 'Cabin • Dark smoke',
  metal: 'Cabin • Polished handrail', goma: 'EPDM gaskets', luz: 'Lamp • Quartz', azul: 'Cabin • Fresh blue', boton: 'Cabin • Warm grey', cierre: 'Cabin • Brushed rail', rotulo: 'Cabin • Lightboxes',
};
// `aligera(posiciones, triángulos)` recorta la versión que se ve de lejos
export function panel(n, fino, id, aligera) {
  const p = [], q = [], m = [], x = [], s = [], u = [];
  const v = (P, N, mat, ao, uv = [0, 0]) => { p.push(...P); q.push(...N); m.push(id(MAT[mat])); s.push(ao); u.push(...uv); return m.length - 1; };
  // el sentido del triángulo sigue a sus normales
  const tri = (a, b, c) => {
    const at = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]; const [A, B, C] = [a, b, c].map((i) => at(p, i)); const e = B.map((k, i) => k - A[i]), f = C.map((k, i) => k - A[i]);
    const g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const N = [a, b, c].map((i) => at(q, i)).reduce((r, k) => r.map((w, i) => w + k[i]), [0, 0, 0]);
    if (Math.hypot(...g) < 1e-12) return;
    if (g[0] * N[0] + g[1] * N[1] + g[2] * N[2] >= 0) x.push(a, b, c); else x.push(a, c, b);
  };
  // piezas por capas: contorno(encogido) → puntos con su normal hacia fuera; perfil de fuera hacia dentro: [encogido, z, sombra]
  const loft = (ring, tramos, mat) => {
    for (const tramo of tramos) {
      const dir = tramo.slice(1).map(([a, z], i) => { const dr = -(a - tramo[i][0]), dz = z - tramo[i][1], l = Math.hypot(dr, dz) || 1; return [-dz / l, dr / l]; });
      const rows = tramo.map(([a, z, ao], i) => {
        const d0 = dir[Math.max(0, i - 1)], d1 = dir[Math.min(dir.length - 1, i)]; const N = [d0[0] + d1[0], d0[1] + d1[1]]; const l = Math.hypot(...N) || 1;
        return ring(a).map(([X, Y, nx, ny]) => v([X, Y, z], [(nx * N[0]) / l, (ny * N[0]) / l, N[1] / l], mat, ao));
      });
      for (let i = 1; i < rows.length; i++) for (let k = 0; k < rows[0].length; k++) { const j = (k + 1) % rows[0].length; tri(rows[i - 1][k], rows[i - 1][j], rows[i][j]); tri(rows[i - 1][k], rows[i][j], rows[i][k]); }
    }
  };
  const cap = (ring, a, z, mat, ao) => { const r = ring(a).map(([X, Y]) => v([X, Y, z], [0, 0, -1], mat, ao)); for (let k = 2; k < r.length; k++) tri(r[0], r[k - 1], r[k]); };
  const circle = (cx, cy, R, seg) => (a) => Array.from({ length: seg }, (_, i) => { const t = (i / seg) * 2 * Math.PI, c = Math.cos(t), d = Math.sin(t); return [cx + c * (R - a), cy + d * (R - a), c, d]; });
  const slab = (cx, cy, w, h, r, seg) => (a) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], k) => Array.from({ length: seg + 1 }, (_, i) => {
    const t = ((k + i / seg) * Math.PI) / 2, c = Math.cos(t), d = Math.sin(t), R = Math.max(0.0004, r - a); return [cx + sx * (w / 2 - r) + c * R, cy + sy * (h / 2 - r) + d * R, c, d];
  }));
  const SEG = fino ? 32 : 12, C = fino ? 6 : 3;
  const bevel = (b, z, k, ao) => Array.from({ length: k + 1 }, (_, i) => { const t = ((i / k) * Math.PI) / 2; return [b * (1 - Math.cos(t)), z + b - b * Math.sin(t), ao]; });

  // marco y cuerpo
  const marco = slab(0, 0, 0.583, 0.242, 0.02, C); loft(marco, [[[0, 0.07, 0.35], [0, -0.004, 0.8], [0.0015, -0.0065, 0.9], [0.005, -0.0065, 0.7]]], 'marco');
  const cuerpo = slab(0, 0, 0.574, 0.233, 0.019, C); loft(cuerpo, [[[0, -0.004, 0.6], ...bevel(0.004, -0.0145, fino ? 4 : 2, 1)]], 'cuerpo'); cap(cuerpo, 0.004, -0.0145, 'cuerpo', 1);
  // rótulo: marco fino, visor y la tira luminosa centrada
  const sx = 0.205, z0 = -0.0145;
  loft(slab(sx, 0, 0.137, 0.2, 0.009, C), [[[0, z0, 0.55], [0.0004, z0 - 0.004, 0.95], [0.002, z0 - 0.0055, 1], [0.005, z0 - 0.0055, 1], [0.0062, z0 - 0.0035, 0.7]]], 'cuerpo');
  cap(slab(sx, 0, 0.1246, 0.1876, 0.003, 2), 0, z0 - 0.0035, 'visor', 0.86);
  { const w = 0.026, h = 0.084, z = z0 - 0.0045; const [a, b, c, d] = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, j]) => v([sx + i * w, j * h, z], [0, 0, -1], 'rotulo', 1, [(j + 1) / 2, (i + 1) / 2])); tri(a, b, c); tri(a, c, d); }
  // llamada y luces: tres teclas, la del centro encendida
  for (const k of [-1, 0, 1]) {
    const y = k * 0.034, S = fino ? 22 : 8;
    loft(circle(0.09, y, 0.0135, S), [[[0, z0, 0.5], [0.0006, z0 - 0.0022, 1], [0.0016, z0 - 0.0028, 1], [0.0026, z0 - 0.0022, 0.6], [0.0029, z0 - 0.0003, 0.12]]], 'marco');
    const t = circle(0.09, y, 0.0102, S); loft(t, [[[0, z0, 0.15], [0.0002, z0 - 0.0026, 0.8], [0.0012, z0 - 0.0036, 1], [0.004, z0 - 0.0042, 1]]], k ? 'boton' : 'azul'); cap(t, 0.004, z0 - 0.0042, k ? 'boton' : 'azul', 1);
  }
  // por plaza, una luz orientable y una salida de aire
  const paso = n <= 2 ? 0.123 : n === 3 ? 0.099 : 0.083, R = n <= 2 ? 0.042 : n === 3 ? 0.0405 : 0.0355, x0 = n <= 2 ? -0.04 : n === 3 ? -0.0905 : -0.103, f = R / 0.042;
  for (let j = 0; j < n; j++) for (const [y, aire] of [[0.052, 0], [-0.052, 1]]) {
    const cx = x0 + (j - (n - 1) / 2) * paso, c = circle(cx, y, R, SEG), k = (a) => a * f;
    loft(c, [[[0, z0, 0.5], [k(0.0008), z0 - 0.004, 1], [k(0.0028), z0 - 0.0062, 1], [k(0.0052), z0 - 0.0055, 1], [k(0.0072), z0 - 0.002, 0.55], [k(0.0078), z0 + 0.004, 0.2]]], aire ? 'cierre' : 'aro');
    if (aire) { // bola blanca con la boca negra
      const b = []; for (let i = 0; i <= (fino ? 9 : 4); i++) { const t = (i / (fino ? 9 : 4)) * 1.12; b.push([R - k(0.0335) * Math.cos(t), z0 + 0.004 - 0.0245 * Math.sin(t), 0.25 + 0.75 * Math.min(1, t * 1.6)]); }
      loft(c, [b], 'cuerpo'); const r = R - b.at(-1)[0], z = b.at(-1)[1];
      loft(c, [[[R - r, z, 0.8], [R - r + 0.0005, z - 0.0022, 1], [R - r + 0.0022, z - 0.0028, 1], [R - r + 0.0034, z - 0.001, 0.5]]], 'cierre'); cap(c, R - r + 0.0032, z - 0.0012, 'goma', 0.5);
    } else { // foco: cono negro, dos aros de metal y la lente
      loft(c, [[[k(0.0078), z0 + 0.003, 0.3], [k(0.012), z0 - 0.0005, 0.6], [k(0.0165), z0 - 0.002, 0.9]]], 'oscuro');
      loft(c, [[[k(0.0165), z0 - 0.002, 0.9], [k(0.0178), z0 - 0.004, 1], [k(0.0205), z0 - 0.0038, 1], [k(0.0225), z0 - 0.001, 0.6]]], 'metal');
      loft(c, [[[k(0.0225), z0 - 0.001, 0.5], [k(0.026), z0 + 0.0015, 0.3], [k(0.0275), z0 - 0.0005, 0.6]]], 'oscuro');
      loft(c, [[[k(0.0275), z0 - 0.0005, 0.7], [k(0.0285), z0 - 0.0045, 1], [k(0.031), z0 - 0.0055, 1], [k(0.033), z0 - 0.0045, 0.8]]], 'metal'); cap(c, k(0.033), z0 - 0.0045, 'luz', 1);
    }
    const o = circle(cx - R - k(0.0062), y, k(0.0062), fino ? 16 : 8); loft(o, [[[0, z0 - 0.0002, 0.6], [0.0008, z0 - 0.0012, 0.6]]], 'goma'); cap(o, 0.0008, z0 - 0.0012, 'goma', 0.7);
  }
  // altavoz y los dos cierres, en el extremo
  const ex = n <= 2 ? -0.232 : -0.255;
  if (n < 4) for (let i = 0; i < 14; i++) { const t = (i / 14) * 2 * Math.PI, r = n <= 2 ? 0.025 : 0.02; cap(circle(ex + r * Math.cos(t), r * Math.sin(t), 0.0024, fino ? 10 : 5), 0, z0 - 0.0004, 'goma', 0.6); }
  for (const k of [1, -1]) { const c = slab(n === 4 ? -0.272 : ex - 0.008, k * (n === 4 ? 0.1 : 0.09), 0.026, 0.013, 0.002, 2); loft(c, [[[0, z0, 0.6], [0.0007, z0 - 0.0016, 0.8]]], 'oscuro'); cap(c, 0.0007, z0 - 0.0016, 'oscuro', 0.8); }
  return { p: Float32Array.from(p), q: Float32Array.from(q), m: Uint32Array.from(m), x: fino || !aligera ? Uint32Array.from(x) : aligera(Float32Array.from(p), Uint32Array.from(x)), s: Float32Array.from(s), u: Float32Array.from(u) };
}

// Coloca el panel donde estaba el de la exportación: `o` es el objeto original ya leído
export function services(o, n, fino, id, cache, aligera) {
  const g = (cache[`${n}${fino}`] ||= panel(n, fino, id, aligera));
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < o.p.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], o.p[i]); hi[k] = Math.max(hi[k], o.p[i]); }
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] - 0.0735], f = c[1] < 0 ? -1 : 1; // los de babor van girados
  const body = id(MAT.cuerpo); let a = 0, k = 0; for (let i = 0; i < o.m.length; i++) if (o.m[i] === body && o.q[i * 3 + 2] < -0.9) { a += o.s[i]; k++; }
  const base = k ? a / k : 0.7;
  return { ...g, p: g.p.map((w, i) => c[i % 3] + (i % 3 === 2 ? w : f * w)), q: g.q.map((w, i) => (i % 3 === 2 ? w : f * w)), s: g.s.map((w) => w * base), u: f < 0 ? g.u.map((w) => 1 - w) : g.u }; // el rótulo se lee siempre desde el asiento
}

// Rótulos luminosos: qué dibujo lleva cada uno, según su tamaño, y sus coordenadas
export function lights(o, luz) {
  const quads = []; const of = new Map();
  for (let t = 0; t < o.x.length; t += 3) if (o.m[o.x[t]] === luz) { const w = [o.x[t], o.x[t + 1], o.x[t + 2]]; const q = w.map((i) => of.get(i)).find(Boolean) || quads[quads.push(new Set()) - 1]; for (const i of w) { q.add(i); of.set(i, q); } }
  if (!quads.length) return null;
  const u = new Float32Array(o.m.length * 2), tile = {};
  for (const q of quads) {
    const V = [...q], P = V.map((i) => [o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]]), N = [0, 1, 2].map((k) => Math.round(o.q[V[0] * 3 + k]));
    const size = [0, 1, 2].map((k) => Math.max(...P.map((a) => a[k])) - Math.min(...P.map((a) => a[k]))), min = [0, 1, 2].map((k) => Math.min(...P.map((a) => a[k])));
    const flat = N[2] !== 0; const up = flat ? [size[1] > 0.2 ? -1 : 1, 0, 0] : [0, 0, 1];
    const right = [up[1] * N[2] - up[2] * N[1], up[2] * N[0] - up[0] * N[2], up[0] * N[1] - up[1] * N[0]];
    const along = (a, d) => { const k = d.findIndex((w) => w); const f = (a[k] - min[k]) / (size[k] || 1); return d[k] > 0 ? f : 1 - f; };
    const name = flat ? 'avisos' : size[2] > 0.2 ? 'puerta' : 'salida';
    V.forEach((i, k) => { u[i * 2] = along(P[k], right); u[i * 2 + 1] = along(P[k], up); tile[i] = name; });
  }
  return { u, tile };
}
