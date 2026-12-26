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

// pantalla: mar de nubes al atardecer
const cloud = (y, h, c, n) => { let d = `M0 576 V${y}`; let x = 0; while (x < 1024) { const w = 1024 / n * (0.6 + rnd()); d += ` q${w / 2} ${-h * (0.4 + rnd())} ${w} ${(rnd() - 0.5) * h * 0.3}`; x += w; } return `<path d="${d} L1100 576Z" fill="${c}"/>`; };
T('pantalla', 0, 0, 1024, 576, `<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#123067"/><stop offset=".42" stop-color="#4a6fa8"/><stop offset=".68" stop-color="#f0a878"/><stop offset="1" stop-color="#ffd9ae"/></linearGradient><radialGradient id="u"><stop stop-color="#fff3d6"/><stop offset=".25" stop-color="#ffe0ac" stop-opacity=".75"/><stop offset="1" stop-color="#ffc98f" stop-opacity="0"/></radialGradient></defs>
<rect width="1024" height="576" fill="url(#s)"/><circle cx="742" cy="356" r="210" fill="url(#u)"/>${cloud(410, 34, '#c98f8a', 9)}${cloud(440, 44, '#8f7f9e', 8)}${cloud(474, 50, '#5c6793', 7)}${cloud(516, 52, '#2c4274', 6)}
${mark(74, 72, 25, '#fff')}${text(112, 81, 'Ticketing3D', 27, { w: 700 })}${text(962, 81, 'Airbus A380', 21, { a: 'end' })}
${text(56, 218, 'Bienvenido a bordo', 64, { w: 700 })}${text(58, 262, 'Welcome on board', 30)}
<rect x="56" y="308" width="196" height="54" rx="27" fill="#fff"/>${text(154, 343, 'Empezar', 23, { w: 700, c: '#15264a', a: 'middle' })}
${['Cine', 'Música', 'Mapa', 'Carta', 'Tu vuelo'].map((s, i) => text(60 + i * 122, 540, s, 21)).join('')}`);

// fundas: paño, costura y el nombre de la cabina
const cloth = (id, x, y, w, h, bg, ink, name, edge) => T(id, x, y, w, h, `<rect width="${w}" height="${h}" fill="${bg}"/>
<rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="${w * 0.09}" fill="none" stroke="${edge}" stroke-width="2.5" stroke-dasharray="9 6" opacity=".7"/>
${mark(w / 2, h * 0.42, w * 0.115, ink)}${text(w / 2, h * 0.71, name, w * 0.083, { a: 'middle', c: ink, w: 600, ls: 0 })}`);
cloth('Economy', 0, 580, 506, 512, '#4a4f5b', '#e6e8ec', 'Economy', '#8b919d');
cloth('Premium', 510, 580, 506, 512, '#3a3c44', '#eceae6', 'Premium Economy', '#8d8a86');
cloth('Business', 1020, 580, 506, 440, '#f4f2ec', '#26365c', 'Business', '#b9b6ae');
cloth('First', 1028, 0, 640, 446, '#f6f4ee', '#4c3a48', 'First', '#bdb5ac');

// tarjeta de seguridad: apaisada y vertical
const icon = (x, y, k) => `<g transform="translate(${x} ${y})" fill="none" stroke="#1d3a66" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="-46" y="-46" width="92" height="92" rx="10" fill="#fff" stroke="#b8c4d4" stroke-width="2.5"/>${[
  '<path d="M-26 10 H-6 M6 10 H26 M-6 0 h12 v20 h-12z"/>', '<circle cx="0" cy="-16" r="10"/><path d="M-20 26 v-14 q20 -16 40 0 v14 M-10 -2 h20"/>', '<path d="M-28 18 L28 -10 M-28 18 H28 M10 -28 v16 M2 -20 l8 8 l8 -8"/>', '<path d="M-22 -22 h44 v44 h-44z M-6 -22 v44 M12 0 h20 m-8 -8 l8 8 l-8 8"/>'][k]}</g>`;
T('tarjetaA', 1530, 580, 510, 330, `<rect width="510" height="330" fill="#eef1f4"/><rect width="510" height="74" fill="#16305c"/>${text(22, 34, 'Instrucciones de seguridad', 25, { w: 700 })}${text(22, 60, 'Safety instructions · Airbus A380', 17)}${mark(470, 37, 21, '#fff')}${[0, 1, 2, 3].map((k) => icon(76 + k * 119, 150, k)).join('')}${[0, 1, 2, 3].map((k) => icon(76 + k * 119, 260, 3 - k)).join('')}`);
T('tarjetaV', 1674, 0, 370, 540, `<rect width="370" height="540" fill="#eef1f4"/><rect width="370" height="104" fill="#16305c"/>${text(20, 44, 'Instrucciones de seguridad', 22, { w: 700 })}${text(20, 74, 'Safety instructions · A380', 17)}${[0, 1, 2, 3, 2, 0].map((k, i) => icon(105 + (i % 2) * 160, 174 + (i >> 1) * 124, k)).join('')}`);
T('aviso', 1028, 450, 640, 100, `<rect width="640" height="100" fill="#23262e"/>${text(320, 45, 'Abróchese el cinturón mientras esté sentado', 28, { a: 'middle', w: 600, c: '#dfe2e8' })}${text(320, 78, 'Fasten seat belt while seated', 23, { a: 'middle', c: '#b9bec8' })}`);
T('mando', 1530, 920, 160, 340, `<rect width="160" height="340" fill="#1d1f26"/>${[0, 1, 2, 3].map((k) => `<g transform="translate(80 ${50 + k * 80})"><rect x="-54" y="-32" width="108" height="64" rx="14" fill="#30343d" stroke="#565c68" stroke-width="2"/><path d="${['M-22 14 L0 -14 L22 14', 'M-26 10 h28 l20 -20', 'M-22 -14 L0 14 L22 -14', 'M-28 0 h56 M-18 -10 L-28 0 L-18 10 M18 -10 L28 0 L18 10'][k]}" fill="none" stroke="#e8ebf0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}`);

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
