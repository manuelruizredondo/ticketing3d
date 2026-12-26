import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { disposeThree, easeInOutCubic } from './shared.jsx';
import { belongs, partById, partOf, travel } from './atlasParts.js';

// ============================================================================
// Escena del A380 por dentro. Unos dos millones de triángulos que se mueven
// bien por tres motivos: solo se dibuja cuando algo cambia, los asientos son
// instancias con una versión ligera para lejos, y con el avión cerrado no se
// dibuja nada de lo que hay dentro.
// ============================================================================

const BASE = '/a380/';
const FILES = ['exterior', 'cabina', 'sistemas'];
const NOSE = -1;
const TAIL = 71.5;
const FAR_SEATS = 26; // metros a partir de los que basta el asiento ligero
const FAR_SEAMS = 48; // y a partir de los que las juntas de la chapa miden menos de un píxel
// costado de babor que se retira en el modo abierto
const PEEL = /^(skinL|trimL|bodyL|LDpanels)/;
// lo que se ve sin abrir nada
const OUTER = /^(skin|cap|keel|exh|pylon|nose|wt|bt|rueda|aerial|trim|motor\.(gondola|fan|carcasa)|(wing|fin|tail).*\.(superficie|mandos))/;
// silueta que se deja en transparencia alrededor de la parte elegida
const SHELL = /^(skin.*todo|(wing|fin|tail).*superficie|cap|keel|motor\.gondola)/;

export async function createAtlas(canvas, { onLoad, onHover, onPick, onError }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.3, 1100);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.minDistance = 1.5;
  controls.maxDistance = 520;
  controls.zoomSpeed = 0.8;

  // ---- fondo, luz y suelo ----------------------------------------------------
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 u;
        void main(){
          vec3 c=mix(vec3(.115,.135,.165),vec3(.33,.385,.45),smoothstep(0.,1.,u.y));
          c+=.13*exp(-6.*dot(u-vec2(.5,.52),u-vec2(.5,.52)));
          c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; // sin bandas
          gl_FragColor=vec4(c,1.);
        }`,
    })
  );
  bg.frustumCulled = false;
  bg.renderOrder = -10;
  scene.add(bg);

  const env = studioEnvironment(renderer);
  scene.environment = env.texture;

  const sun = new THREE.DirectionalLight(0xfff1de, 1.9);
  sun.position.set(-12, 62, 58);
  sun.target.position.set(34, 4, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.09;
  Object.assign(sun.shadow.camera, { left: -56, right: 56, top: 50, bottom: -50, near: 10, far: 190 });
  scene.add(sun, sun.target);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(150, 64),
    new THREE.ShadowMaterial({ color: 0x05070b, opacity: 0.42 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(34, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- materiales ------------------------------------------------------------
  const res = await fetch(`${BASE}a380.json`);
  if (!res.ok) throw new Error('a380.json');
  const { paleta, instancias } = await res.json();
  const tex = paletteTextures(paleta);
  const clip = new THREE.Plane(new THREE.Vector3(1, 0, 0), -NOSE);
  const std = (extra) =>
    new THREE.MeshStandardMaterial({
      map: tex.color, roughnessMap: tex.surface, metalnessMap: tex.surface, emissiveMap: tex.glow,
      emissive: 0xffffff, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 0.9, ...extra,
    });
  const mats = {
    solid: std(),
    seat: std(), // aparte: three compila distinto lo que va por instancias
    peel: std({ clippingPlanes: [clip], clipShadows: true }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0b1118, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
    ghost: ghostMaterial(),
  };
  mats.peelGlass = mats.glass.clone();
  mats.peelGlass.clippingPlanes = [clip];

  // ---- piezas ----------------------------------------------------------------
  // { mesh, key, group, part, peel, glass, base, box } · base: matriz en el avión montado
  const items = [];
  const models = {};
  const seatSets = [];
  const add = (key, group, geometry, matrix) => {
    const [name, layer] = key.split('!');
    const glass = layer === 'cristal';
    const seam = layer === 'junta';
    const mesh = new THREE.Mesh(geometry, mats.solid);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = !layer;
    mesh.receiveShadow = true;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const it = {
      mesh, key: name, group, glass, seam, base: matrix, part: partOf(name, group), peel: PEEL.test(name),
      outer: OUTER.test(name), shell: !layer && SHELL.test(name),
      box: geometry.boundingBox.clone().applyMatrix4(matrix),
    };
    items.push(it);
    scene.add(mesh);
  };

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const ready = new Set();
  const waiting = {};
  const load = (file) =>
    (waiting[file] ||= loader.loadAsync(`${BASE}${file}.glb`).then(({ scene: root }) => {
      if (dead) return;
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!o.isMesh) return;
        // GLTFLoader limpia los nombres de los nodos; el de la malla llega intacto en userData
        const key = o.userData.k || o.name;
        if (/^(seat|motor|rueda)/.test(key)) models[key] = { geometry: o.geometry, matrix: o.matrixWorld.clone() };
        else add(key, key.split(/[.!]/)[0], o.geometry, o.matrixWorld.clone());
        o.material.dispose();
      });
      placeInstances();
      ready.add(file);
      refresh();
      sun.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
      onLoad([...ready]);
    }));

  const placed = new Set();
  function placeInstances() {
    const seats = {};
    instancias.forEach(([key, group, id, m], i) => {
      if (placed.has(i) || !models[key]) return;
      placed.add(i);
      const M = new THREE.Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1);
      if (key.startsWith('seat')) (seats[`${key}|${group}`] ||= []).push(M);
      else for (const k of [key, `${key}!cristal`, `${key}!junta`]) if (models[k]) add(k, group, models[k].geometry, M.clone().multiply(models[k].matrix));
    });
    for (const [k, list] of Object.entries(seats)) {
      const [key, group] = k.split('|');
      const box = new THREE.Box3();
      const build = (model) => {
        const inst = new THREE.InstancedMesh(model.geometry, mats.seat, list.length);
        list.forEach((M, i) => inst.setMatrixAt(i, M.clone().multiply(model.matrix)));
        inst.frustumCulled = false; // la caja de la geometría es la de un solo asiento
        inst.matrixAutoUpdate = false;
        inst.receiveShadow = true;
        scene.add(inst);
        return inst;
      };
      list.forEach((M) => box.expandByPoint(new THREE.Vector3().setFromMatrixPosition(M)));
      box.expandByScalar(0.8);
      const near = build(models[key]);
      const far = build(models[`${key}~lejos`]);
      seatSets.push({ near, far, box, key, group });
      for (const mesh of [near, far]) items.push({ mesh, key, group, part: partOf(key, group), base: new THREE.Matrix4(), box, outer: false, shell: false, seat: mesh === near ? 'near' : 'far' });
    }
  }

  // ---- estado ----------------------------------------------------------------
  const state = { mode: 'entero', cut: 0, apart: 0, part: null, inset: [0, 0] };
  const off = new THREE.Vector3();
  const shift = new THREE.Matrix4();

  // visibilidad, material y posición de cada pieza según el modo y la selección
  function refresh() {
    const part = state.part && partById(state.part);
    const open = state.cut > 0.001 || state.apart > 0.001 || part;
    clip.constant = -(NOSE + (TAIL - NOSE) * state.cut);
    for (const it of items) {
      const { mesh } = it;
      travel(it.group, state.apart, off);
      mesh.matrix.multiplyMatrices(shift.makeTranslation(off.x, off.y, off.z), it.base);
      mesh.matrixWorldNeedsUpdate = true;
      it.offset = (it.offset || new THREE.Vector3()).copy(off);
      const peeled = it.peel && state.cut > 0.001;
      it.on = open ? true : it.outer;
      if (peeled && state.cut >= 0.999) it.on = false;
      let mat = it.glass ? (peeled ? mats.peelGlass : mats.glass) : peeled ? mats.peel : it.seat ? mats.seat : mats.solid;
      if (part) {
        const mine = belongs(part, it.key, it.group);
        it.on = (mine && !part.hide?.test(it.key)) || it.shell;
        if (!mine) mat = mats.ghost;
        else if (peeled) mat = it.glass ? mats.glass : mats.solid;
      }
      mesh.material = mat;
      mesh.renderOrder = mat === mats.ghost ? 5 : it.glass ? 2 : 0;
      mesh.visible = it.on;
    }
    lods();
    const grounded = state.apart < 0.001 && !part;
    floor.visible = grounded;
    sun.castShadow = state.apart < 0.001 && !part;
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  const probe = new THREE.Vector3();
  function lods() {
    const close = controls.target.distanceTo(camera.position) < FAR_SEAMS;
    for (const it of items) if (it.seam) it.mesh.visible = it.on && close;
    for (const s of seatSets) {
      const d = s.box.distanceToPoint(probe.copy(camera.position).sub(travel(s.group, state.apart, off)));
      const near = d < FAR_SEATS;
      for (const it of items) if (it.mesh === s.near) it.mesh.visible = it.on && near; else if (it.mesh === s.far) it.mesh.visible = it.on && !near;
    }
  }

  // ---- cámara ----------------------------------------------------------------
  const VIEW = {
    entero: { dir: [-0.62, 0.24, 0.75] },
    abierto: { dir: [-0.34, 0.2, 0.92] },
    despiece: { dir: [-0.66, 0.38, 0.65] },
  };
  let flight = null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function boxOf(filter, apart) {
    const box = new THREE.Box3();
    const b = new THREE.Box3();
    for (const it of items) if (filter(it)) box.union(b.copy(it.box).translate(travel(it.group, apart, off)));
    return box;
  }
  // encuadra una caja desde una dirección, dejando libre lo que tapa la interfaz
  function frame(box, dir, time = 1100, tight = 1) {
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3());
    const d = new THREE.Vector3(...dir).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(d).normalize();
    const up = d.clone().cross(right);
    const [w, h] = size;
    const tanV = Math.tan((camera.fov * Math.PI) / 360);
    const freeW = (w - state.inset[0]) / w;
    const freeH = (h - state.inset[1] - 60) / h;
    const tanX = tanV * camera.aspect * freeW;
    const tanY = tanV * freeH;
    let dist = 0;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c);
      dist = Math.max(dist, p.dot(d) + Math.max(Math.abs(p.dot(right)) / tanX, Math.abs(p.dot(up)) / tanY));
    }
    fly(c, d, Math.max(3, dist * 1.04 * tight), time);
  }
  function fly(target, dir, dist, time) {
    const to = { target, s: new THREE.Spherical().setFromVector3(dir.clone().multiplyScalar(dist)) };
    if (reduced || !time) {
      controls.target.copy(to.target);
      camera.position.setFromSpherical(to.s).add(to.target);
      controls.update();
      flight = null;
      return invalidate();
    }
    const from = { target: controls.target.clone(), s: new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)) };
    // por el camino corto
    const turn = Math.PI * 2;
    to.s.theta = from.s.theta + ((((to.s.theta - from.s.theta) % turn) + turn * 1.5) % turn) - Math.PI;
    flight = { from, to, t0: performance.now(), time };
    invalidate();
  }
  function frameMode(time) {
    const dir = VIEW[state.mode].dir;
    // en vertical el avión se mira más de frente para que llene la pantalla
    const d = camera.aspect < 0.8 ? [dir[0] * 1.9, dir[1] * 1.5, dir[2] * 0.75] : dir;
    const wide = camera.aspect < 0.8 ? (state.mode === 'despiece' ? 1.4 : 1.08) : 1; // en vertical no caben las alas
    frame(boxOf((it) => it.outer, state.mode === 'despiece' ? 1 : 0), d, time, wide * (state.mode === 'entero' ? 0.78 : state.mode === 'abierto' ? 0.71 : 0.64));
  }
  function framePart(part, time) {
    const box = boxOf((it) => belongs(part, it.key, it.group) && !part.hide?.test(it.key) && (!part.focus || it.group === part.focus), state.apart);
    const s = box.getSize(new THREE.Vector3());
    const long = s.x > 25;
    frame(box, part.dir || (part.hide ? [-0.5, 0.62, 0.62] : long ? [-0.42, 0.3, 0.85] : [-0.66, 0.26, 0.72]), time, long ? 1 : 1.15);
  }

  // ---- animación de los valores ----------------------------------------------
  let tween = null;
  const setValues = (cut, apart, time = 1300) => {
    if (reduced || !time) {
      state.cut = cut;
      state.apart = apart;
      tween = null;
      return refresh();
    }
    tween = { a: [state.cut, state.apart], b: [cut, apart], t0: performance.now(), time };
    invalidate();
  };

  // ---- señalar piezas: se dibuja un píxel con un color por pieza ---------------
  const pickRT = new THREE.WebGLRenderTarget(1, 1);
  const pickPx = new Uint8Array(4);
  const idMats = {};
  const idMat = (n, clipped, seat) =>
    (idMats[`${n}${clipped}${seat}`] ||= new THREE.MeshBasicMaterial({
      color: new THREE.Color(((n >> 4) & 15) / 15, (n & 15) / 15, 1), side: THREE.DoubleSide, toneMapped: false,
      clippingPlanes: clipped ? [clip] : null,
    }));
  function partAt(x, y) {
    const names = [];
    const saved = [];
    for (const it of items) {
      if (!it.mesh.visible) continue;
      saved.push([it, it.mesh.material]);
      if (it.mesh.material === mats.ghost || it.glass || !it.part) { it.mesh.visible = false; continue; }
      let n = names.indexOf(it.part);
      if (n < 0) n = names.push(it.part) - 1;
      it.mesh.material = idMat(n + 1, it.mesh.material === mats.peel, !!it.seat);
    }
    const keep = [floor.visible, bg.visible, renderer.shadowMap.needsUpdate];
    floor.visible = bg.visible = false;
    renderer.shadowMap.needsUpdate = false;
    const [w, h] = size;
    camera.setViewOffset(w, h, x - state.inset[0] / 2, y + state.inset[1] / 2, 1, 1);
    renderer.setRenderTarget(pickRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(pickRT, 0, 0, 1, 1, pickPx);
    renderer.setRenderTarget(null);
    offsetView();
    [floor.visible, bg.visible, renderer.shadowMap.needsUpdate] = keep;
    for (const [it, m] of saved) { it.mesh.material = m; it.mesh.visible = true; }
    if (!pickPx[2]) return null;
    const n = (Math.round(pickPx[0] / 17) << 4) | Math.round(pickPx[1] / 17);
    return names[n - 1] || null;
  }

  let down = null;
  let hoverTimer = 0;
  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const onDown = (e) => {
    down = e.isPrimary ? { x: e.clientX, y: e.clientY, moved: false } : null;
    flight = null;
    window.clearTimeout(hoverTimer);
    onHover(null);
  };
  const onMove = (e) => {
    if (down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true;
      return;
    }
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(hoverTimer);
    const [x, y] = local(e);
    hoverTimer = window.setTimeout(() => {
      if (dead || flight || tween) return;
      const id = partAt(x, y);
      canvas.style.cursor = id ? 'pointer' : '';
      onHover(id && { id, x, y });
    }, 60);
  };
  const onUp = (e) => {
    if (down && !down.moved) onPick(partAt(...local(e)));
    down = null;
  };
  const onLeave = () => {
    window.clearTimeout(hoverTimer);
    onHover(null);
  };
  const stopFlight = () => { flight = null; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('wheel', stopFlight, { passive: true });

  // ---- bucle: solo cuando algo cambia ------------------------------------------
  let raf = 0;
  let dead = false;
  let last = 0;
  let slow = 0;
  let ratio = Math.min(window.devicePixelRatio, 2);
  let size = [1, 1];
  function invalidate() {
    if (!raf && !dead) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    let moving = false;
    if (tween) {
      const u = Math.min(1, (now - tween.t0) / tween.time);
      const k = easeInOutCubic(Math.max(0, u));
      state.cut = tween.a[0] + (tween.b[0] - tween.a[0]) * k;
      state.apart = tween.a[1] + (tween.b[1] - tween.a[1]) * k;
      if (u >= 1) tween = null;
      refresh();
      moving = true;
    }
    if (flight) {
      const u = Math.min(1, Math.max(0, (now - flight.t0) / flight.time));
      const k = easeInOutCubic(u);
      const { from, to } = flight;
      controls.target.lerpVectors(from.target, to.target, k);
      const s = new THREE.Spherical(
        Math.exp(Math.log(from.s.radius) + (Math.log(to.s.radius) - Math.log(from.s.radius)) * k),
        from.s.phi + (to.s.phi - from.s.phi) * k,
        from.s.theta + (to.s.theta - from.s.theta) * k
      );
      camera.position.setFromSpherical(s).add(controls.target);
      if (u >= 1) flight = null;
      moving = true;
    }
    if (controls.update()) moving = true; // inercia
    // el plano cercano acompaña a la distancia: si no, las juntas de la chapa
    // (a 3 mm de la piel) parpadean vistas de lejos
    const near = THREE.MathUtils.clamp(controls.target.distanceTo(camera.position) * 0.06, 0.08, 9);
    if (Math.abs(near - camera.near) > near * 0.05) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    lods();
    renderer.render(scene, camera);
    // si el equipo no llega, baja la resolución en vez de ir a tirones
    if (moving && now - last < 250) {
      slow = now - last > 30 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 14 && ratio > 1) {
        ratio = Math.max(1, ratio - 0.5);
        slow = 0;
        resize();
      }
    }
    last = now;
    if (moving) invalidate();
  }
  controls.addEventListener('change', invalidate);

  function offsetView() {
    const [w, h] = size;
    camera.setViewOffset(w, h, -state.inset[0] / 2, state.inset[1] / 2, w, h);
  }
  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    size = [w, h];
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    offsetView();
    invalidate();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const api = {
    load,
    // hueco que ocupa la interfaz: [izquierda, abajo], en píxeles
    setInset(x, y) {
      state.inset = [x, y];
      offsetView();
      invalidate();
    },
    setMode(mode, { cut = 0, apart = 0 } = {}, time = 1300) {
      state.mode = mode;
      setValues(cut, apart, time);
      if (!state.part) frameMode(time);
    },
    setAmount(cut, apart) {
      state.cut = cut;
      state.apart = apart;
      tween = null;
      refresh();
    },
    select(id) {
      state.part = id;
      refresh();
      if (id) framePart(partById(id), 1100);
      else frameMode(1000);
    },
    reframe: (time = 900) => (state.part ? framePart(partById(state.part), time) : frameMode(time)),
    get info() {
      return renderer.info.render;
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(hoverTimer);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('wheel', stopFlight);
      controls.dispose();
      pickRT.dispose();
      env.dispose();
      disposeThree(scene, renderer, [mats, idMats, tex, Object.values(models).map((m) => m.geometry)]);
    },
  };

  if (import.meta.env.DEV) window.a380 = { api, camera, controls, items, state, renderer, scene, mats, sun, THREE };

  load('exterior')
    .then(() => {
      if (dead) return;
      frameMode(0);
      return FILES.slice(1).reduce((p, f) => p.then(() => (dead ? null : load(f))), Promise.resolve());
    })
    .catch((err) => !dead && onError(err));
  return api;
}

// Paleta en textura: una columna por material (dos téxeles, para que el filtrado
// no mezcle vecinos) y en vertical la oclusión ambiental calculada por vértice.
function paletteTextures(palette) {
  const rows = 16;
  const w = palette.length * 2;
  const color = new Uint8Array(w * rows * 4);
  const surface = new Uint8Array(w * rows * 4);
  const glow = new Uint8Array(w * rows * 4);
  const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  palette.forEach(([r, g, b, rough, metal, emit], i) => {
    for (let y = 0; y < rows; y++) {
      const ao = 0.16 + 0.84 * Math.pow((y + 0.5) / rows, 0.62);
      const e = Math.min(1, emit * 0.42);
      for (const x of [i * 2, i * 2 + 1]) {
        const o = (y * w + x) * 4;
        color.set([srgb(r * ao), srgb(g * ao), srgb(b * ao), 255], o);
        surface.set([0, Math.round(255 * Math.max(0.24, rough)), Math.round(255 * metal), 255], o);
        glow.set([srgb(r * e), srgb(g * e), srgb(b * e), 255], o);
      }
    }
  });
  const make = (data, encoding) => {
    const t = new THREE.DataTexture(data, w, rows, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.encoding = encoding;
    t.needsUpdate = true;
    return t;
  };
  return { color: make(color, THREE.sRGBEncoding), surface: make(surface, THREE.LinearEncoding), glow: make(glow, THREE.sRGBEncoding) };
}

// contorno translúcido: solo se marcan los bordes que se ven de canto
function ghostMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 n; varying vec3 v;
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.); v=-normalize(p.xyz); n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec3 n; varying vec3 v;
      void main(){ float f=1.-abs(dot(normalize(n),v)); gl_FragColor=vec4(.78,.86,.95,.022+.26*pow(f,3.)); }`,
  });
}

// reflejos de estudio: cielo claro, horizonte y dos paneles de luz
function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d;
        void main(){
          float y=normalize(d).y;
          vec3 c=y>0.?mix(vec3(.62,.69,.78),vec3(.30,.38,.5),pow(y,.6)):mix(vec3(.42,.43,.45),vec3(.17,.18,.2),pow(-y,.5));
          c+=vec3(3.2,3.,2.7)*smoothstep(.93,.97,dot(normalize(d),normalize(vec3(-.2,.75,.62))));
          c+=vec3(1.2,1.35,1.6)*smoothstep(.95,.98,dot(normalize(d),normalize(vec3(.5,.55,-.7))));
          gl_FragColor=vec4(c,1.);
          #include <encodings_fragment>
        }`,
    })
  );
  s.add(dome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(s, 0.015);
  pmrem.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  return rt;
}
