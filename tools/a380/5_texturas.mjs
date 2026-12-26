// Dibujos propios de la cabina: pantallas, fundas de los reposacabezas, tarjetas y rótulos.
// No se usa ningún archivo gráfico de A380 Atlas. node 5_texturas.mjs <destino> → arte.webp / arte.json
import fs from 'node:fs';
import sharp from 'sharp';
const dest = process.argv[2]; const S = 2048; const out = []; const tiles = {};
const T = (id, x, y, w, h, body) => {
  tiles[id] = [(x + 1.5) / S, 1 - (y + h - 1.5) / S, (w - 3) / S, (h - 3) / S]; // u0, v0, ancho y alto
  out.push(`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
};
const font = 'font-family="Helvetica Neue, Helvetica, Arial"';
const text = (x, y, s, size, o = {}) => `<text x="${x}" y="${y}" ${font} font-size="${size}" font-weight="${o.w || 500}" fill="${o.c || '#fff'}" text-anchor="${o.a || 'start'}" letter-spacing="${o.ls ?? -0.01 * size}" ${o.x || ''}>${s}</text>`;
const mark = (x, y, r, c) => `<g transform="translate(${x} ${y}) scale(${r / 50})" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><circle r="46"/><path d="M-24 14 L26 -16 M26 -16 L4 -18 M26 -16 L14 4 M-14 24 L6 12"/></g>`;
let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

// pantalla: sierra azul al amanecer
const ridge = (y, h, c, rough) => {
  let pts = [[-20, y + (rnd() - 0.5) * h], [1044, y + (rnd() - 0.5) * h]]; let d = h;
  for (let k = 0; k < 8; k++) { const next = [pts[0]]; for (let i = 1; i < pts.length; i++) next.push([(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2 + (rnd() - 0.52) * d], pts[i]); pts = next; d *= rough; }
  const line = pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`);
  // caras en sombra: de cada cumbre baja una arista
  const faces = pts.filter((p, i) => i > 3 && i < pts.length - 4 && p[1] < pts[i - 3][1] - 3 && p[1] < pts[i + 3][1] - 3).map(([x, v]) => `<path d="M${x} ${v} l${10 + rnd() * 14} ${34 + rnd() * 40} l${-6 - rnd() * 10} ${30 + rnd() * 40} l${26 + rnd() * 40} ${60 + rnd() * 40} l${50 + rnd() * 30} -20z" fill="#0b2a66" opacity=".13"/>`).join('');
  const k = `r${Math.round(y)}`; return `<clipPath id="${k}"><path d="M-20 600 L${line.join(' L')} L1044 600Z"/></clipPath><g clip-path="url(#${k})"><rect width="1024" height="576" fill="${c}"/>${faces}</g>`;
};
T('pantalla', 0, 0, 1024, 576, `<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#153f86"/><stop offset=".36" stop-color="#3f74b8"/><stop offset=".54" stop-color="#a9bbdc"/><stop offset=".68" stop-color="#f3cdc6"/></linearGradient><linearGradient id="v" x2="0" y2="1"><stop offset=".55" stop-color="#123a80" stop-opacity="0"/><stop offset="1" stop-color="#0c2a63" stop-opacity=".85"/></linearGradient></defs>
<rect width="1024" height="576" fill="url(#s)"/>${ridge(322, 210, '#a3b6de', 0.6)}${ridge(372, 220, '#7b98cf', 0.6)}${ridge(430, 190, '#4b74b8', 0.58)}${ridge(490, 120, '#264f97', 0.56)}<rect width="1024" height="576" fill="url(#v)"/>
${mark(74, 72, 25, '#fff')}${text(112, 81, 'Ticketing3D', 27, { w: 700 })}${text(962, 81, 'Airbus A380', 21, { a: 'end' })}
${text(56, 212, 'Bienvenido a bordo', 62, { w: 700 })}${text(58, 254, 'Welcome on board', 28)}
<rect x="56" y="432" width="186" height="50" rx="14" fill="#ffc861"/>${text(149, 465, 'Empezar', 23, { w: 700, c: '#4a3410', a: 'middle' })}
${['Español', 'Català', 'English', 'Français', 'Deutsch'].map((s, i) => text(58 + i * 118, 536, s, 21, { w: 700 })).join('')}`);

// fundas: paño, costura y el nombre de la cabina
const cloth = (id, x, y, w, h, bg, ink, name, edge, more = '') => T(id, x, y, w, h, `<rect width="${w}" height="${h}" fill="${bg}"/>
<rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="${w * 0.09}" fill="none" stroke="${edge}" stroke-width="2.5" stroke-dasharray="9 6" opacity=".7"/>
${mark(w / 2, h * 0.42, w * 0.115, ink)}${text(w / 2, h * 0.71, name, w * 0.083, { a: 'middle', c: ink, w: 600, ls: 0 })}${more}`);
cloth('Economy', 0, 580, 506, 512, '#69707e', '#f0f2f5', 'Economy', '#a3a9b5');
cloth('Premium', 510, 580, 506, 512, '#656b78', '#f3f1ec', 'Premium Economy', '#a7a6a6', '<rect width="506" height="34" fill="#a8643c"/><path d="M0 27 H506" stroke="#e8c9a6" stroke-width="2.5" stroke-dasharray="9 6"/>');
cloth('Business', 1020, 580, 506, 440, '#f4f2ec', '#26365c', 'Business', '#b9b6ae');
cloth('First', 1028, 0, 640, 446, '#f6f4ee', '#4c3a48', 'First', '#bdb5ac');

// tarjeta de seguridad: apaisada y vertical
const icon = (x, y, k) => `<g transform="translate(${x} ${y})" fill="none" stroke="#1d3a66" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="-46" y="-46" width="92" height="92" rx="10" fill="#fff" stroke="#b8c4d4" stroke-width="2.5"/>${[
  '<path d="M-26 10 H-6 M6 10 H26 M-6 0 h12 v20 h-12z"/>', '<circle cx="0" cy="-16" r="10"/><path d="M-20 26 v-14 q20 -16 40 0 v14 M-10 -2 h20"/>', '<path d="M-28 18 L28 -10 M-28 18 H28 M10 -28 v16 M2 -20 l8 8 l8 -8"/>', '<path d="M-22 -22 h44 v44 h-44z M-6 -22 v44 M12 0 h20 m-8 -8 l8 8 l-8 8"/>'][k]}</g>`;
T('tarjetaA', 1530, 580, 510, 330, `<rect width="510" height="330" fill="#13244a"/>${mark(48, 46, 24, '#fff')}${text(84, 56, 'Ticketing3D', 29, { w: 700 })}${text(24, 116, 'Airbus A380', 37, { w: 700 })}<rect y="138" width="510" height="46" fill="#ffc02e"/>${text(24, 170, 'Seguridad a bordo · Safety on board', 24, { w: 700, c: '#13244a' })}${[0, 1, 2, 3].map((k) => icon(76 + k * 119, 256, k)).join('')}`);
T('tarjetaV', 1674, 0, 370, 540, `<rect width="370" height="540" fill="#eef1f4"/><rect width="370" height="176" fill="#13244a"/>${mark(42, 42, 21, '#fff')}${text(74, 51, 'Ticketing3D', 25, { w: 700 })}${text(20, 108, 'Airbus A380', 35, { w: 700 })}<rect y="128" width="370" height="48" fill="#ffc02e"/>${text(20, 160, 'Seguridad a bordo · Safety', 22, { w: 700, c: '#13244a' })}${[0, 1, 2, 3, 2, 0].map((k, i) => icon(105 + (i % 2) * 160, 236 + (i >> 1) * 114, k)).join('')}`);
T('aviso', 1028, 450, 640, 100, `<rect width="640" height="100" fill="#23262e"/>${text(320, 45, 'Abróchese el cinturón mientras esté sentado', 28, { a: 'middle', w: 600, c: '#dfe2e8' })}${text(320, 78, 'Fasten seat belt while seated', 23, { a: 'middle', c: '#b9bec8' })}`);
T('mando', 1530, 920, 160, 340, `<rect width="160" height="340" fill="#1d1f26"/>${[0, 1, 2, 3].map((k) => `<g transform="translate(80 ${50 + k * 80})"><rect x="-54" y="-32" width="108" height="64" rx="14" fill="#30343d" stroke="#565c68" stroke-width="2"/><path d="${['M-22 14 L0 -14 L22 14', 'M-26 10 h28 l20 -20', 'M-22 -14 L0 14 L22 -14', 'M-28 0 h56 M-18 -10 L-28 0 L-18 10 M18 -10 L28 0 L18 10'][k]}" fill="none" stroke="#e8ebf0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}`);

// rótulos luminosos: cinturón, respaldo recto y prohibido fumar; salida; y el estado de la puerta
const amber = (x, b) => `<g transform="translate(${x} 78)" fill="none" stroke="#ffab38" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${b}</g>`;
T('avisos', 1696, 920, 344, 156, `<rect width="344" height="156" fill="#101d38"/>${amber(62, '<rect x="-38" y="-17" width="34" height="34" rx="5"/><rect x="6" y="-13" width="26" height="26" rx="4"/><path d="M-4 0 H6 M-52 0 H-38 M32 0 H46"/>')}${amber(172, '<circle cx="-14" cy="-36" r="9" fill="#ffab38"/><path d="M-14 -16 L-6 16 H20 L30 42 M-10 -6 L12 0 M-32 -26 L-20 34 H4"/>')}${amber(282, '<circle r="42"/><path d="M-24 8 H24 M-24 8 V-1 H24 V8 M8 -12 q8 -6 0 -14 M20 -12 q8 -6 0 -14" stroke-width="6"/><path d="M-29 -30 L29 30"/>')}`);
T('salida', 1696, 1084, 344, 84, `<rect width="344" height="84" fill="#0c7a45"/>${text(172, 57, 'SALIDA · EXIT', 41, { a: 'middle', w: 700, ls: 1 })}`);
T('puerta', 1290, 1270, 400, 250, `<rect width="400" height="250" fill="#10151f"/>${text(24, 44, 'PUERTAS · DOORS', 24, { w: 700, c: '#cfd8e6' })}${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `<rect x="${24 + (k % 4) * 90}" y="${68 + (k >> 2) * 84}" width="80" height="70" rx="8" fill="${k === 5 ? '#7a5a1c' : '#1c4a36'}"/>${text(64 + (k % 4) * 90, 112 + (k >> 2) * 84, 'M' + ((k >> 1) + 1) + (k % 2 ? 'R' : 'L'), 25, { a: 'middle', w: 700, c: k === 5 ? '#ffd27a' : '#8ff0b8' })}`).join('')}`);

// cabina de mando: 4 × 3 pantallas esquemáticas
const G = '#3ee07a', C = '#5fd6ff', W = '#e9eef5';
const dial = (x, y, r, v, l) => { const p = (a) => `${x + r * Math.cos(a)} ${y + r * Math.sin(a)}`; const a = Math.PI * (0.8 + 1.4 * v); return `<path d="M${p(Math.PI * 0.8)} A${r} ${r} 0 1 1 ${p(Math.PI * 2.2)}" fill="none" stroke="${W}" stroke-width="3"/><path d="M${x} ${y} L${p(a)}" stroke="${G}" stroke-width="5"/>${text(x, y + r * 0.75, l, 17, { a: 'middle', c: G })}`; };
const lines = (n, x = 30, y = 60, d = 30) => Array.from({ length: n }, (_, i) => `<rect x="${x}" y="${y + i * d}" width="${60 + rnd() * 90}" height="7" fill="${i % 3 ? W : C}"/><rect x="${x + 180}" y="${y + i * d}" width="${30 + rnd() * 60}" height="7" fill="${G}"/>`).join('');
const pfd = `<rect x="70" y="50" width="180" height="190" rx="26" fill="#2a8fe0"/><path d="M70 150 h180 v64 q0 26 -26 26 h-128 q-26 0 -26 -26z" fill="#8a5a30"/><path d="M70 150 H250 M130 120 h60 M130 180 h60 M142 95 h36" stroke="#fff" stroke-width="3"/><path d="M95 150 h40 v12 M225 150 h-40 v12" stroke="#ffd34a" stroke-width="6" fill="none"/><rect x="16" y="50" width="42" height="190" fill="#333b48"/><rect x="262" y="50" width="42" height="190" fill="#333b48"/>${text(22, 152, '250', 19, { c: G })}${text(264, 152, '360', 19, { c: G })}${text(160, 34, 'SPEED  NAV  CLB', 17, { a: 'middle', c: G })}`;
const nd = `<g fill="none" stroke="${W}" stroke-width="2.5"><path d="M30 190 A130 130 0 0 1 290 190"/><path d="M95 190 A65 65 0 0 1 225 190" stroke-dasharray="6 6"/></g><path d="M160 226 V60 L210 30" stroke="${G}" stroke-width="4" fill="none"/><path d="M160 212 l-16 18 h32z" fill="#ffd34a"/>${text(22, 32, 'GS 482', 17, { c: G })}`;
const ewd = [0, 1, 2, 3].map((k) => dial(48 + k * 75, 80, 32, 0.6 + k * 0.02, '86.2')).join('') + lines(5, 40, 150, 22);
const efb = `<rect width="320" height="250" fill="#e8edf3"/><path d="M40 200 L120 90 L190 130 L280 50" stroke="#1d4f9c" stroke-width="5" fill="none"/>${lines(3, 30, 26, 14).replaceAll(W, '#667').replaceAll(G, '#1d4f9c')}`;
const rmp = [0, 1, 2].map((k) => `<rect x="20" y="${26 + k * 72}" width="280" height="56" fill="#18202c"/>${text(34, 64 + k * 72, ['121.500', '118.300', '132.850'][k], 30, { c: G })}${text(286, 64 + k * 72, 'VHF' + (k + 1), 22, { a: 'end', c: W })}`).join('');
const cells = [pfd, nd, `<path d="M40 210 L90 60 H230 L290 210" stroke="#7c8796" stroke-width="16" fill="none"/>${nd}`, ewd, `<rect x="110" y="24" width="100" height="200" rx="50" fill="none" stroke="${W}" stroke-width="3"/>${lines(6, 20, 50, 28)}`, lines(7), lines(7), efb, rmp, pfd, lines(4), dial(160, 130, 90, 0.7, '3000')];
T('mandos', 0, 1100, 1280, 768, cells.map((b, i) => `<svg x="${(i % 4) * 320}" y="${(i >> 2) * 256}" width="320" height="256"><rect width="320" height="256" fill="#070b12"/>${b}</svg>`).join(''));

await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${out.join('')}</svg>`)).webp({ quality: 88 }).toFile(`${dest}/arte.webp`);
// material (según su nombre) → dibujo
fs.writeFileSync(`${dest}/arte.json`, JSON.stringify({ tiles, material: [['Business • anti', 'Business'], ['First • anti', 'First'], ['Premium Economy • anti', 'Premium'], ['Economy • anti', 'Economy'], ['IFE', 'pantalla'], ['Cabin • Monitor', 'pantalla'], ['Safety instructions', 'tarjeta'], ['Safety decal', 'aviso'], ['Recline', 'mando'], ['FD · lcd', 'mandos']] }));
