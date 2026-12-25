import * as THREE from 'three';
import { windowOutline } from './planeScene.js';

// ============================================================================
// Tapicerías, maderas y piezas de los tres niveles de cabina:
//   eco  · butaca crema acolchada, tres por lado
//   plus · butaca ancha en pareja, con consola y separador
//   one  · suite de nogal con puertas y remates dorados
// ============================================================================

const canvasTex = (w, h, draw, color = true) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  if (color) tex.encoding = THREE.sRGBEncoding;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
};
// azar con semilla: la textura sale igual en cada visita
const seeded = (n) => () => {
  n = (n * 16807) % 2147483647;
  return n / 2147483647;
};

const diamonds = (g, w, h, nx, ny) => {
  const dx = w / nx;
  const dy = h / ny;
  g.beginPath();
  for (let i = -ny; i <= nx + ny; i++) {
    g.moveTo(i * dx, 0);
    g.lineTo((i + ny) * dx, ny * dy);
    g.moveTo(i * dx, 0);
    g.lineTo((i - ny) * dx, ny * dy);
  }
  g.stroke();
};

export function cabinTextures() {
  const quilt = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,92,58,.20)';
    g.lineWidth = 9;
    diamonds(g, w, h, 6, 6);
    g.strokeStyle = 'rgba(112,84,52,.62)';
    g.lineWidth = 2.4;
    diamonds(g, w, h, 6, 6);
  });
  const quiltBump = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    for (const [lw, c] of [[26, '#dcdcdc'], [17, '#b4b4b4'], [8, '#707070']]) {
      g.strokeStyle = c;
      g.lineWidth = lw;
      diamonds(g, w, h, 6, 6);
    }
  }, false);
  // triángulos sueltos de la funda y del cojín
  const print = (bg, fg, seed, lower) => canvasTex(256, 256, (g, w, h) => {
    const rnd = seeded(seed);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    for (let i = 0; i < 150; i++) {
      const y = lower ? h * (1 - rnd() * rnd()) : h * rnd();
      g.save();
      g.translate(w * rnd(), y);
      g.rotate(rnd() * 6.28);
      const s = 5 + rnd() * 6;
      g.beginPath();
      g.moveTo(-s, s * 0.7);
      g.lineTo(s, s * 0.5);
      g.lineTo(0, -s);
      g.fill();
      g.restore();
    }
  });
  const wood = canvasTex(512, 512, (g, w, h) => {
    const rnd = seeded(77);
    g.fillStyle = '#684222';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = rnd() * h;
      const a = 3 + rnd() * 12;
      const f = 1 + Math.floor(rnd() * 3); // vueltas enteras: la veta casa al repetir
      const p = rnd() * 6.28;
      g.strokeStyle = rnd() > 0.5 ? `rgba(38,19,6,${0.1 + rnd() * 0.3})` : `rgba(186,124,62,${0.06 + rnd() * 0.2})`;
      g.lineWidth = 0.8 + rnd() * 3;
      g.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const yy = y + Math.sin((x / w) * 6.283 * f + p) * a;
        if (x) g.lineTo(x, yy);
        else g.moveTo(x, yy);
      }
      g.stroke();
    }
    // nudos de raíz
    for (let i = 0; i < 46; i++) {
      g.fillStyle = `rgba(30,14,4,${0.12 + rnd() * 0.25})`;
      g.beginPath();
      g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 4, rnd() * 3, 0, 6.29);
      g.fill();
    }
  });
  const pleats = canvasTex(8, 256, (g, w, h) => {
    for (let i = 0; i < 16; i++) {
      const y = (i * h) / 16;
      const gr = g.createLinearGradient(0, y, 0, y + h / 16);
      gr.addColorStop(0, '#fffaf0');
      gr.addColorStop(0.8, '#e4dccb');
      gr.addColorStop(1, '#a99f8c');
      g.fillStyle = gr;
      g.fillRect(0, y, w, h / 16);
    }
  });
  const carpet = canvasTex(256, 256, (g, w, h) => {
    const rnd = seeded(5);
    g.fillStyle = '#363a48';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(176,180,204,.22)' : 'rgba(20,22,34,.4)';
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 1.5 + rnd() * 2);
    }
  });
  return {
    quilt, quiltBump, wood, pleats, carpet,
    strip: print('#3f362f', '#85766a', 11, false),
    pillow: print('#a78f78', '#5f4c3d', 23, true),
  };
}

// banda de madera del forro: la veta corre a lo largo del avión y casa en cada
// módulo de ventanilla
export function paintWoodBand(g, cx, half, height) {
  const rnd = seeded(31);
  g.save();
  g.beginPath();
  g.rect(cx - half, 0, half * 2, height);
  g.clip();
  g.fillStyle = '#6e4e37';
  g.fillRect(cx - half, 0, half * 2, height);
  for (let i = 0; i < 46; i++) {
    const x = cx - half + rnd() * half * 2;
    const p = rnd() * 6.28;
    const a = rnd() * 1.6;
    g.strokeStyle = rnd() > 0.5 ? `rgba(28,16,8,${0.12 + rnd() * 0.3})` : `rgba(206,164,120,${0.1 + rnd() * 0.22})`;
    g.lineWidth = 0.6 + rnd() * 1.4;
    g.beginPath();
    for (let y = 0; y <= height; y += 16) {
      const xx = x + Math.sin((y / height) * 6.283 + p) * a;
      if (y) g.lineTo(xx, y);
      else g.moveTo(xx, y);
    }
    g.stroke();
  }
  g.restore();
  g.fillStyle = '#c8b08a';
  g.fillRect(cx - half - 1, 0, 1.4, height);
  g.fillRect(cx + half - 0.4, 0, 1.4, height);
}

// asiento de cada nivel. `soft(parent, mat, sx, sy, sz, x, y, z, radio, nombre)`
// crea una pieza redondeada. Nombres: swap (acolchado), trim (piel lisa) y hr
// (reposacabezas) cambian con el estado; el resto es fijo.
export function modelSeat(kind, g, mats, soft) {
  const eco = kind === 'eco';
  const one = kind === 'one';
  const w = eco ? 0.48 : one ? 0.62 : 0.54;
  const main = one ? 'trim' : 'swap'; // la suite lleva piel lisa
  soft(g, mats.seat, w, 0.15, 0.49, 0, 0.35, -0.01, 0.055, main);
  const tilt = new THREE.Group();
  tilt.position.set(0, 0.32, 0.2);
  tilt.rotation.x = 0.14;
  g.add(tilt);
  const backH = one ? 0.98 : 0.94;
  soft(tilt, mats.seat, w * 0.98, backH, 0.11, 0, backH / 2, 0, 0.05, main);
  // orejeras lisas a ambos lados del acolchado
  for (const s of [-1, 1]) {
    soft(tilt, mats.seat, 0.075, 0.6, 0.15, s * (w / 2 - 0.035), 0.34, -0.03, 0.035, 'trim');
  }
  soft(tilt, mats.seatShell, w * 0.97, backH - 0.05, 0.05, 0, backH / 2 - 0.01, 0.055, 0.022);
  if (!one) {
    soft(tilt, mats.screen, 0.27, 0.17, 0.02, 0, 0.64, 0.08, 0.008);
    soft(tilt, mats.seatTray, 0.36, 0.22, 0.025, 0, 0.33, 0.085, 0.01);
  }
  // reposacabezas de piel con funda estampada
  soft(tilt, mats.seat, w * 0.95, 0.22, 0.15, 0, backH - 0.1, -0.02, 0.05, 'hr');
  for (const s of [-1, 1]) {
    const wing = soft(tilt, mats.seat, 0.12, 0.2, 0.09, s * (w * 0.41), backH - 0.1, -0.085, 0.035, 'hr');
    wing.rotation.y = s * 0.5;
  }
  if (!one) soft(tilt, mats.strip, w * 0.36, 0.25, 0.18, 0, backH - 0.09, -0.02, 0.03);
  // cojín apoyado en el respaldo
  const pillow = soft(g, one ? mats.linen : mats.pillow, w * 0.7, 0.23, 0.1, eco ? 0.02 : -0.03, 0.53, 0.09, 0.045);
  pillow.rotation.set(0.28, 0, eco ? 0.05 : -0.07);
  // cinturón
  soft(g, mats.belt, w * 0.7, 0.012, 0.035, 0, 0.43, -0.06, 0.004);
  soft(g, mats.metal, 0.06, 0.018, 0.045, 0.02, 0.434, -0.06, 0.006);
  if (eco) return;

  // reposapiernas acolchado y base blanca
  const leg = soft(g, mats.seat, w * 0.97, 0.36, 0.1, 0, 0.21, one ? -0.3 : -0.27, 0.04, main);
  leg.rotation.x = one ? 0.5 : 0.2;
  soft(g, one ? mats.seatShell : mats.shellWhite, w * 1.02, 0.16, 0.5, 0, 0.19, 0.03, 0.04);
  // reposabrazos propios
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + (one ? 0.055 : 0.03));
    if (one) {
      soft(g, mats.seat, 0.12, 0.4, 0.62, x, 0.4, -0.03, 0.045, 'trim');
      soft(g, mats.gold, 0.012, 0.012, 0.56, x - s * 0.062, 0.53, -0.03, 0.004);
    } else {
      soft(g, mats.shellWhite, 0.055, 0.3, 0.42, x, 0.42, 0.05, 0.022);
      soft(g, mats.armrest, 0.07, 0.035, 0.44, x, 0.585, 0.03, 0.015);
    }
  }
}

// contorno dorado y persiana plisada de los paneles de la suite
export function shutterParts() {
  const a = 0.19;
  const b = 0.36;
  const sh = new THREE.Shape(windowOutline(a, b, 4.2, 40));
  sh.holes.push(new THREE.Path(windowOutline(a - 0.016, b - 0.016, 4.2, 40).reverse()));
  const frame = new THREE.ExtrudeGeometry(sh, {
    depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2,
  });
  const pane = new THREE.ShapeGeometry(new THREE.Shape(windowOutline(a - 0.012, b - 0.012, 4.2, 40)));
  const pos = pane.getAttribute('position');
  const uv = pane.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5, pos.getY(i) / (2 * b) + 0.5);
  return { frame, pane };
}
