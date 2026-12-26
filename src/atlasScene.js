import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { disposeThree, easeInOutCubic, hash01, photograph } from './shared.jsx';
import { belongs, partById, partOf, travel } from './atlasParts.js';
import { cruiseSky, ghostMaterial, paletteTextures, studioBackdrop, studioEnvironment, textured } from './atlasMaterials.js';
import { readSeats } from './atlasSeats.js';

// ============================================================================
// Escena del A380. El modelo completo tiene 18 millones de triángulos y se
// mueve bien porque nunca está entero en pantalla: primero llega una versión
// ligera y, al acercarse, cada zona se cambia por la suya completa. Los
// asientos son instancias con tres niveles, y solo se dibuja si algo cambia.
// ============================================================================

const BASE = '/a380/';
// huella del modelo (vite.config.js): el servidor lo guarda en caché una semana y sin ella se vería el antiguo
const VERSION = `?v=${__A380__}`;
const url = (f) => `${BASE}${f}${VERSION}`;
const NOSE = -1;
const TAIL = 71.5;
const FAR_SEATS = 26; // metros a partir de los que basta el asiento ligero…
const NEAR_SEATS = 7; // … y hasta los que se ve el completo
const FAR_SEAMS = 48; // y a partir de los que las juntas de la chapa miden menos de un píxel
// costado de babor que se retira en el modo abierto
const PEEL = /^(skinL|trimL|bodyL|LDpanels)/;
// lo que se ve sin abrir nada
const OUTER = /^(skin|cap|keel|exh|pylon|nose|wt|bt|rueda|aerial|trim|motor\.(gondola|fan|carcasa)|(wing|fin|tail).*\.(superficie|mandos))/;
// silueta que se deja en transparencia alrededor de la parte elegida
// lo que va por fuera recibe la luz del cielo aunque se mire desde la cabina
const OUTSIDE = /^(skin|cap|keel|exh|pylon|nose|wt|bt|rueda|aerial|motor|wing|fin|tail)/;
// lo que rodea a quien está sentado, además de su cubierta
const AROUND = /^(skin|cap|trim|pylon|bulk|stairs|spiral|motor\.(gondola|fan)|wing.\.(superficie|mandos))/;
const DECKS = { main: /^(main|Mroof|LDpanels)/, upper: /^(upper|Uroof)/ };
const SHELL = /^(skin.*todo|(wing|fin|tail).*superficie|cap|keel|motor\.gondola)/;

export async function createAtlas(canvas, { onLoad, onProgress = () => {}, onSeats, onHover, onPick, onError }) {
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
  const bg = studioBackdrop();
  const sky = cruiseSky();
  scene.add(bg, sky);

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
  const [res, arteTex] = await Promise.all([
    fetch(url('a380.json')),
    new THREE.TextureLoader().loadAsync(url('arte.webp')),
  ]);
  if (!res.ok) throw new Error('a380.json');
  const { paleta, instancias, detalle } = await res.json();
  arteTex.flipY = false; // las coordenadas siguen el criterio de glTF
  arteTex.anisotropy = 8;
  const tex = paletteTextures(paleta);
  const clip = new THREE.Plane(new THREE.Vector3(1, 0, 0), -NOSE);
  const std = (extra, arte) =>
    textured(new THREE.MeshStandardMaterial({
      map: tex.color, roughnessMap: tex.surface, metalnessMap: tex.surface, emissiveMap: tex.glow,
      emissive: 0xffffff, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 0.9, ...extra,
    }), tex, arte && arteTex);
  const glass = { color: 0x0b1118, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.62, side: THREE.DoubleSide };
  const mats = {
    solid: std(),
    solidArte: std({}, true),
    outside: std({ envMap: env.texture }),
    seat: std(), // aparte: three compila distinto lo que va por instancias
    seatArte: std({}, true),
    peel: std({ clippingPlanes: [clip], clipShadows: true }),
    glass: new THREE.MeshStandardMaterial(glass),
    peelGlass: new THREE.MeshStandardMaterial({ ...glass, clippingPlanes: [clip] }),
    pane: new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.06, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }),
    ghost: ghostMaterial(),
  };
  const seatList = readSeats(instancias);
  const seatById = Object.fromEntries(seatList.map((x) => [x.id, x]));
  onSeats(seatList);

  // ---- piezas ----------------------------------------------------------------
  // Cada pieza tiene hasta dos geometrías, ligera y completa, con la matriz que
  // la coloca en el avión montado. La malla enseña una u otra según la distancia.
  const items = [];
  const byId = {};
  const models = {}; // motores y ruedas: un modelo para todos
  const packOf = {};
  for (const [pack, keys] of Object.entries(detalle)) for (const k of keys) packOf[k] = pack;
  const add = (id, group, geometry, base, level) => {
    let it = byId[id];
    if (!it) {
      const [full, layer] = id.split('#')[0].split('!');
      const key = full.split('@')[0];
      const mesh = new THREE.Mesh(geometry, mats.solid);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = !layer;
      mesh.receiveShadow = true;
      it = byId[id] = {
        mesh, key, group, glass: layer === 'cristal', seam: layer === 'junta', arte: layer === 'arte', part: partOf(key, group), peel: PEEL.test(key),
        outer: OUTER.test(key), outside: OUTSIDE.test(key), shell: !layer && SHELL.test(key), pack: packOf[full], levels: {}, offset: new THREE.Vector3(), box: new THREE.Box3(),
      };
      items.push(it);
      scene.add(mesh);
    }
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    it.levels[level] = { geometry, base };
    it.box.union(geometry.boundingBox.clone().applyMatrix4(base));
    it.shown = null;
  };

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // En producción cada modelo viaja comprimido (.glbz, un 40 % menos; lo crea
  // vite.config.js). Si el navegador no sabe abrirlo, se pide el original.
  const packed = import.meta.env.PROD && typeof DecompressionStream === 'function';
  const download = async (file, onPart) => {
    let r = packed && (await fetch(url(`${file}.glbz`)));
    const zipped = r?.ok && !/html/.test(r.headers.get('content-type') || '');
    if (!zipped) r = await fetch(url(`${file}.glb`));
    if (!r.ok) throw new Error(`${file}.glb`);
    const total = +r.headers.get('content-length');
    let got = 0;
    let body = r.body;
    if (onPart && total && body) {
      body = body.pipeThrough(new TransformStream({
        transform(chunk, out) {
          got += chunk.byteLength;
          onPart(Math.min(1, got / total));
          out.enqueue(chunk);
        },
      }));
    }
    if (zipped) body = body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(body).arrayBuffer();
  };
  const fetchModel = (file, onPart) =>
    download(file, onPart).then((data) => new Promise((ok, no) => loader.parse(data, '', ok, no))).then(({ scene: root }) => {
      const list = [];
      if (dead) return list;
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!o.isMesh) return;
        // GLTFLoader limpia los nombres de los nodos; el de la malla llega intacto en userData
        list.push([o.userData.k || o.name, o.geometry, o.matrixWorld.clone()]);
        o.material.dispose();
      });
      return list;
    });
  const place = (list, level) => {
    const fresh = new Set();
    for (const [key, geometry, matrix] of list) {
      if (/^seat/.test(key)) {
        const [, model, far, arte] = key.match(/^([^~!]+)(~lejos)?(!arte)?$/);
        ((models[model] ||= {})[far ? 'far' : level === 'full' ? 'near' : 'mid'] ||= []).push({ geometry, matrix, arte: !!arte });
        fresh.add(model);
      } else if (/^(motor|rueda)/.test(key)) {
        instancias.forEach(([k, group, , m], i) => {
          if (k === key.split('!')[0]) add(`${key}#${i}`, group, geometry, matrixOf(m).multiply(matrix), level);
        });
      } else add(key, key.split(/[.!@]/)[0], geometry, matrix, level);
    }
    for (const model of fresh) seatMeshes(model);
    refresh();
  };

  // versión ligera, en tres archivos
  const ready = new Set();
  const waiting = {};
  const load = (file) =>
    (waiting[file] ||= fetchModel(file, (f) => !dead && onProgress(file, f)).then((list) => {
      if (dead) return;
      place(list, 'light');
      ready.add(file);
      onLoad([...ready]);
    }));

  // versión completa, por paquetes: se piden al acercarse, primero lo más próximo
  const packs = {}; // nombre → 'pedido' | 'listo'
  let wanted = new Map();
  let busy = 0;
  function pump() {
    while (busy < 3 && wanted.size) {
      const [pack] = [...wanted].reduce((a, b) => (b[1] < a[1] ? b : a));
      wanted.delete(pack);
      packs[pack] = 'pedido';
      busy++;
      fetchModel(`detalle/${pack}`)
        .then((list) => { if (!dead) { packs[pack] = 'listo'; place(list, 'full'); } })
        .catch(() => { packs[pack] = 'fallo'; }) // se queda la versión ligera
        .finally(() => { busy--; if (!dead) { invalidate(); pump(); } });
    }
  }
  const want = (pack, d) => {
    if (!pack || packs[pack]) return;
    if (!(wanted.get(pack) <= d)) wanted.set(pack, d);
  };

  // ---- asientos ----------------------------------------------------------------
  const matrixOf = (m) => new THREE.Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1);
  const seatSets = []; // un conjunto por modelo y cubierta
  {
    const sets = {};
    const put = (x) => (sets[`${x.key}|${x.deck}`] ||= []).push(x);
    for (const x of seatList) {
      put(x);
      // almohada en algunas butacas; las de First y Business ya la llevan
      const n = hash01(`almohada-${x.id}`);
      if ('WY'.includes(x.cls.id) && n < 0.4) put({ ...x, key: `seat.cojin.${x.cls.id}.${n < 0.2 ? 1 : 2}` });
    }
    for (const list of Object.values(sets)) {
      seatSets.push({
        key: list[0].key, extra: list[0].key.startsWith('seat.cojin'), group: list[0].deck, part: partOf(list[0].key, list[0].deck), on: false, offset: new THREE.Vector3(), levels: { near: [], mid: [], far: [] },
        seats: list.map((x) => ({ ...x, M: matrixOf(instancias[x.index][3]), c: new THREE.Vector3(x.x, x.y + 0.65, x.z) })),
      });
    }
  }
  function seatMeshes(model) {
    for (const set of seatSets) if (set.key === model) for (const [level, list] of Object.entries(models[model])) {
      if (set.levels[level].length) continue;
      set.levels[level] = list.map(({ geometry, matrix, arte }) => {
        const n = set.seats.length;
        const inst = new THREE.InstancedMesh(geometry, arte ? mats.seatArte : mats.seat, n);
        inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
        inst.count = 0;
        inst.frustumCulled = false; // la caja de la geometría es la de un solo asiento
        inst.matrixAutoUpdate = false;
        inst.receiveShadow = inst.castShadow = true;
        inst.userData.model = matrix;
        scene.add(inst);
        return inst;
      });
      set.sign = '';
    }
  }
  const FREE = [1.15, 1.15, 1.15];
  const TAKEN = [0.2, 0.21, 0.24];
  const CHOSEN = [4.2, 2.35, 0.14];
  const OVER = [2.1, 2.1, 2.2];
  const DIM = [0.42, 0.44, 0.5];
  const plain = [1, 1, 1];
  const tint = (x) => {
    const b = state.booking;
    if (!b || state.sit) return plain;
    if (b.chosen.has(x.id)) return CHOSEN;
    if (x.taken) return TAKEN;
    if (b.hover === x.id) return OVER;
    return b.cls && x.cls.id !== b.cls ? DIM : FREE;
  };
  const frustum = new THREE.Frustum();
  const ball = new THREE.Sphere(new THREE.Vector3(), 1.1);
  const tmp = new THREE.Matrix4();
  // reparte los asientos entre sus tres niveles según lo lejos que estén
  function seatLods() {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(tmp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const set of seatSets) {
      const { near, mid, far } = set.levels;
      if (!set.on || !mid.length) {
        for (const l of Object.values(set.levels)) for (const m of l) m.visible = false;
        continue;
      }
      const to = { near: [], mid: [], far: [] };
      let closest = Infinity;
      for (const x of set.seats) {
        if (set.extra && state.sit?.id === x.id) continue; // te la quitas al sentarte
        ball.center.copy(x.c).add(set.offset);
        const d = ball.center.distanceTo(camera.position);
        closest = Math.min(closest, d);
        to[d < NEAR_SEATS && near.length && !tween && frustum.intersectsSphere(ball) ? 'near' : d < FAR_SEATS ? 'mid' : 'far'].push(x);
      }
      if (closest < NEAR_SEATS * 1.6) want(packOf[set.key], closest);
      const sign = `${set.paint}|${to.near.map((x) => x.id)}|${to.mid.map((x) => x.id)}|${set.offset.toArray()}`;
      for (const [level, list] of Object.entries(to)) for (const mesh of set.levels[level]) {
        mesh.visible = list.length > 0;
        if (set.sign === sign) continue;
        mesh.count = list.length;
        list.forEach((x, i) => {
          mesh.setMatrixAt(i, tmp.multiplyMatrices(x.M, mesh.userData.model).premultiply(shift.makeTranslation(set.offset.x, set.offset.y, set.offset.z)));
          mesh.instanceColor.setXYZ(i, ...tint(x));
        });
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
      set.sign = sign;
    }
  }
  const repaint = () => {
    for (const set of seatSets) set.paint = (set.paint || 0) + 1;
    invalidate();
  };

  // ---- estado ----------------------------------------------------------------
  // booking: { cls, deck, chosen, hover } mientras se eligen asientos · sit: el asiento desde el que se mira
  const state = { mode: 'entero', cut: 0, apart: 0, part: null, booking: null, sit: null, inset: [0, 0] };
  const off = new THREE.Vector3();
  const shift = new THREE.Matrix4();
  let tween = null;

  // visibilidad, material y posición de cada pieza según el modo y la selección
  function refresh() {
    const { sit, booking } = state;
    const deckPart = booking?.deck ? partById(booking.deck === 'upper' ? 'superior' : 'principal') : null;
    const part = sit ? null : state.part ? partById(state.part) : deckPart;
    const cutting = state.cut > 0.001 && !sit && !part;
    const open = cutting || state.apart > 0.001 || part;
    clip.constant = -(NOSE + (TAIL - NOSE) * state.cut);
    for (const it of items) {
      travel(it.group, sit ? 0 : state.apart, off);
      if (!off.equals(it.offset)) { it.offset.copy(off); it.shown = null; }
      const peeled = it.peel && state.cut > 0.001 && !sit;
      it.on = open ? true : it.outer;
      if (peeled && state.cut >= 0.999) it.on = false;
      let mat = it.glass ? (peeled ? mats.peelGlass : mats.glass) : peeled ? mats.peel : it.arte ? mats.solidArte : it.outside ? mats.outside : mats.solid;
      if (sit) {
        it.on = AROUND.test(it.key) || DECKS[sit.deck].test(it.key);
        if (it.glass) mat = mats.pane;
      } else if (part) {
        const mine = belongs(part, it.key, it.group);
        it.on = (mine && !part.hide?.test(it.key)) || (it.shell && !booking);
        if (!mine) mat = mats.ghost;
        else if (peeled) mat = it.glass ? mats.glass : mats.solid;
      }
      it.mesh.material = mat;
      it.mesh.castShadow = !it.glass && !it.seam && !it.arte;
      it.mesh.renderOrder = mat === mats.ghost ? 5 : it.glass ? 2 : 0;
    }
    for (const set of seatSets) {
      travel(set.group, sit ? 0 : state.apart, set.offset);
      set.on = sit ? set.group === sit.deck : part ? belongs(part, set.key, set.group) : !!open;
    }
    lods();
    const grounded = state.apart < 0.001 && !part && !sit;
    floor.visible = grounded;
    bg.visible = !sit;
    sky.visible = !!sit;
    sun.castShadow = grounded || !!sit;
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  // en el móvil y en equipos justos, lo completo solo de cerca
  const small = window.matchMedia('(pointer: coarse)').matches;
  let lite = small;
  const probe = new THREE.Vector3();
  function lods() {
    const fine = state.sit || controls.target.distanceTo(camera.position) < FAR_SEAMS;
    for (const it of items) {
      const { mesh } = it;
      mesh.visible = it.on && (!it.seam || !!fine);
      if (!mesh.visible) continue;
      const ghost = mesh.material === mats.ghost;
      const d = it.box.distanceToPoint(probe.copy(camera.position).sub(it.offset));
      const reach = ghost || tween ? -1 : it.outside ? (lite ? 30 : Infinity) : lite ? 11 : 40;
      if (d < reach && ready.size) want(it.pack, state.sit ? d : it.outside ? d * 0.1 : d + 5);
      const level = (d < reach && it.levels.full) || it.levels.light || it.levels.full;
      if (it.shown !== level) {
        it.shown = level;
        mesh.geometry = level.geometry;
        mesh.matrix.multiplyMatrices(shift.makeTranslation(it.offset.x, it.offset.y, it.offset.z), level.base);
        mesh.matrixWorldNeedsUpdate = true;
      }
    }
    seatLods();
    pump();
    wanted.clear();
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

  // ---- elegir asiento -----------------------------------------------------------
  function frameClass(cls, deck, time) {
    const box = new THREE.Box3();
    for (const x of seatList) if (x.cls.id === cls && x.deck === deck) box.expandByPoint(probe.set(x.x, x.y, x.z));
    box.min.add(probe.set(-1, 0, -0.6));
    box.max.add(probe.set(1, 1.2, 0.6));
    frame(box, [-0.62, 0.62, 0.4], time, camera.aspect < 0.8 ? 0.8 : 0.92);
  }
  function frameSeat(x, time) {
    fly(new THREE.Vector3(x.x, x.y + 0.7, x.z), new THREE.Vector3(-0.5, 0.88, x.z > 0 ? -0.34 : 0.34).normalize(), camera.aspect < 0.8 ? 6.5 : 5, time);
  }
  // asiento bajo el puntero: el rayo contra la caja de cada uno
  const ray = new THREE.Raycaster();
  const hit = new THREE.Vector3();
  const cell = new THREE.Box3();
  function seatAt(x, y) {
    const [w, h] = size;
    // el encuadre está desplazado por la interfaz, y la matriz de proyección ya lo tiene en cuenta
    ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, camera);
    let best = null;
    let min = Infinity;
    for (const set of seatSets) if (set.on) for (const s of set.seats) {
      const half = s.cls.id === 'F' ? 0.5 : s.cls.id === 'C' ? 0.33 : 0.26;
      cell.min.set(s.x - 0.42, s.y + 0.1, s.z - half);
      cell.max.set(s.x + 0.36, s.y + 1.2, s.z + half);
      if (!ray.ray.intersectBox(cell, hit)) continue;
      const d = hit.distanceTo(camera.position);
      if (d < min) { min = d; best = s; }
    }
    return best && seatById[best.id];
  }

  // ---- la vista desde el asiento -------------------------------------------------
  const look = { yaw: 0, pitch: 0, fov: 64, to: { yaw: 0, pitch: 0, fov: 64 } };
  const outsideView = { fov: camera.fov, intensity: sun.intensity, exposure: renderer.toneMappingExposure, sunAt: sun.position.clone(), sunTo: sun.target.position.clone(), shadow: { left: -56, right: 56, top: 50, bottom: -50, near: 10, far: 190 }, bias: 0.09 };
  const probes = {}; // luz de cada tramo de cabina
  function aim() {
    const { eye } = state.sit;
    camera.position.set(...eye);
    camera.fov = look.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(probe.set(eye[0] - Math.cos(look.yaw) * Math.cos(look.pitch), eye[1] + Math.sin(look.pitch), eye[2] + Math.sin(look.yaw) * Math.cos(look.pitch)));
  }
  function lightFor(seat) {
    // el sol entra por el lado del asiento
    const side = seat.z >= 0 ? 1 : -1;
    const dir = new THREE.Vector3(-0.34, 0.36, 0.86 * side).normalize();
    sun.target.position.set(seat.x, seat.y + 0.8, seat.z);
    sun.position.copy(sun.target.position).addScaledVector(dir, 40);
    sun.target.updateMatrixWorld();
    sun.intensity = 3.4;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 5, far: 60 });
    sun.shadow.normalBias = 0.012;
    sun.shadow.camera.updateProjectionMatrix();
    sky.material.uniforms.sun.value.copy(dir);
  }
  // Fotografía la cabina en todas direcciones y la usa como luz: así el techo, las
  // lámparas y las ventanillas alumbran de verdad. Dos pasadas, para el rebote.
  // cuánto hay que subir esa luz para que todas las cabinas queden igual de claras
  function exposureOf(cube) {
    const n = cube.width;
    const px = new Uint16Array(n * n * 4);
    const half = (h) => (h & 0x7c00 ? 2 ** (((h >> 10) & 31) - 25) * ((h & 1023) + 1024) : (h & 1023) * 2 ** -24);
    let sum = 0;
    let count = 0;
    for (let f = 0; f < 6; f++) {
      renderer.readRenderTargetPixels(cube, 0, 0, n, n, px, f);
      for (let i = 0; i < px.length; i += 4 * 7) {
        const l = half(px[i]) * 0.21 + half(px[i + 1]) * 0.72 + half(px[i + 2]) * 0.07;
        sum += Math.min(l, 1.5); // las lámparas cuentan, pero sin mandar
        count++;
      }
    }
    return THREE.MathUtils.clamp((0.52 * count) / (sum || 1), 0.8, 7);
  }
  function cabinLight(seat) {
    const id = `${seat.deck}${Math.round(seat.x / 5)}${seat.z >= 0}`;
    const inner = [mats.solid, mats.solidArte, mats.seat, mats.seatArte];
    if (!probes[id]) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const cube = new THREE.WebGLCubeRenderTarget(128, { format: THREE.RGBAFormat, type: THREE.HalfFloatType });
      const eye = new THREE.CubeCamera(0.05, 1000, cube);
      eye.position.set(seat.x - 0.35, seat.y + 1.55, Math.sign(seat.z || 1) * (seat.deck === 'main' ? 1.35 : 1.0));
      scene.add(eye);
      const tone = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      for (const m of inner) m.emissiveIntensity = m === mats.solidArte || m === mats.seatArte ? 1 : 7; // las pantallas no alumbran la cabina
      let last = null;
      for (let i = 0; i < 2; i++) {
        for (const m of inner) { m.envMap = last ? last.texture : env.texture; m.envMapIntensity = last ? 1 : 0.35; }
        eye.update(renderer, scene);
        const next = pmrem.fromCubemap(cube.texture);
        last?.dispose();
        last = next;
      }
      probes[id] = { texture: last.texture, target: last, gain: exposureOf(cube) };
      renderer.toneMapping = tone;
      for (const m of inner) m.emissiveIntensity = 1.6;
      scene.remove(eye);
      cube.dispose();
      pmrem.dispose();
    }
    for (const m of inner) { m.envMap = probes[id].texture; m.envMapIntensity = probes[id].gain; }
    mats.outside.envMapIntensity = 0.45;
  }
  function sitDown(seat) {
    const first = !state.sit;
    if (first) outsideView.camera = [camera.position.clone(), controls.target.clone()];
    flight = tween = null;
    state.sit = seat;
    controls.enabled = false;
    const wide = camera.aspect < 0.8 ? 80 : 64;
    Object.assign(look, { yaw: seat.yaw, pitch: seat.tilt, fov: wide });
    look.to = { yaw: seat.yaw, pitch: seat.tilt, fov: wide };
    renderer.toneMappingExposure = 1.02;
    camera.near = 0.05; // más cerca, el fondo de la cabina pierde precisión y parpadea
    offsetView();
    aim();
    lightFor(seat);
    repaint();
    refresh();
    cabinLight(seat);
    invalidate();
  }
  function standUp() {
    if (!state.sit) return;
    state.sit = null;
    controls.enabled = true;
    for (const m of [mats.solid, mats.solidArte, mats.seat, mats.seatArte]) { m.envMap = null; m.envMapIntensity = 0.9; m.emissiveIntensity = 1; }
    mats.outside.envMapIntensity = 0.9;
    renderer.toneMappingExposure = outsideView.exposure;
    sun.intensity = outsideView.intensity;
    sun.position.copy(outsideView.sunAt);
    sun.target.position.copy(outsideView.sunTo);
    sun.target.updateMatrixWorld();
    sun.shadow.normalBias = outsideView.bias;
    Object.assign(sun.shadow.camera, outsideView.shadow);
    sun.shadow.camera.updateProjectionMatrix();
    camera.fov = outsideView.fov;
    const [p, t] = outsideView.camera;
    camera.position.copy(p);
    controls.target.copy(t);
    offsetView();
    repaint();
    refresh();
    controls.update();
  }

  // ---- animación de los valores ----------------------------------------------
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
    const all = [...items, ...seatSets.flatMap((s) => Object.values(s.levels).flat().map((mesh) => ({ mesh, part: s.part, seat: true })))];
    for (const it of all) {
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
  const point = (x, y) => {
    if (state.sit) return null;
    if (!state.booking) { const id = partAt(x, y); return id && { id }; }
    const seat = state.booking.deck && seatAt(x, y);
    return seat ? { seat } : null;
  };
  const touches = new Map();
  let pinch = 0;
  const onDown = (e) => {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    down = e.isPrimary ? { x: e.clientX, y: e.clientY, moved: false } : null;
    if (state.sit) { pinch = 0; return; }
    flight = null;
    window.clearTimeout(hoverTimer);
    onHover(null);
  };
  const onMove = (e) => {
    if (state.sit) {
      const was = touches.get(e.pointerId);
      if (!was) return;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size > 1) { // pellizco: acerca la vista
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomLook(pinch / d);
        pinch = d;
        return;
      }
      const k = ((look.to.fov * Math.PI) / 180 / size[1]) * 1.15;
      look.to.yaw = THREE.MathUtils.clamp(look.to.yaw - (e.clientX - was[0]) * k, -2.7, 2.7);
      look.to.pitch = THREE.MathUtils.clamp(look.to.pitch + (e.clientY - was[1]) * k, -1.25, 1.25);
      return invalidate();
    }
    if (down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true;
      return;
    }
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(hoverTimer);
    const [x, y] = local(e);
    hoverTimer = window.setTimeout(() => {
      if (dead || flight || tween) return;
      const found = point(x, y);
      canvas.style.cursor = found && !found.seat?.taken ? 'pointer' : '';
      onHover(found && { ...found, x, y });
    }, state.booking ? 0 : 60);
  };
  const onUp = (e) => {
    touches.delete(e.pointerId);
    pinch = 0;
    if (down && !down.moved && !state.sit) onPick(point(...local(e)));
    down = null;
  };
  const onLeave = () => {
    window.clearTimeout(hoverTimer);
    onHover(null);
  };
  const zoomLook = (k) => {
    look.to.fov = THREE.MathUtils.clamp(look.to.fov * k, 24, 84);
    invalidate();
  };
  const stopFlight = (e) => {
    if (state.sit) zoomLook(Math.exp(THREE.MathUtils.clamp(e.deltaY, -60, 60) * 0.004));
    else flight = null;
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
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
    if (state.sit) {
      const k = reduced ? 1 : 0.28;
      for (const p of ['yaw', 'pitch', 'fov']) look[p] += (look.to[p] - look[p]) * k;
      if (Math.abs(look.to.yaw - look.yaw) + Math.abs(look.to.pitch - look.pitch) + Math.abs(look.to.fov - look.fov) * 0.01 > 0.0006) moving = true;
      aim();
    } else {
      // eligiendo asiento la cabina está abierta por arriba: desde más abajo solo se ve el suelo por detrás
      controls.maxPolarAngle = state.booking?.cls ? 1.38 : Math.PI;
      if (controls.update()) moving = true; // inercia
    }
    // el plano cercano acompaña a la distancia: si no, las juntas de la chapa
    // (a 3 mm de la piel) parpadean vistas de lejos
    const near = THREE.MathUtils.clamp(controls.target.distanceTo(camera.position) * 0.06, 0.08, 9);
    if (!state.sit && Math.abs(near - camera.near) > near * 0.05) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    lods();
    renderer.render(scene, camera);
    // si el equipo no llega, baja la resolución en vez de ir a tirones
    if (moving && now - last < 250) {
      slow = now - last > 30 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 14 && (ratio > 1 || !lite)) {
        if (!lite) lite = true;
        else { ratio = Math.max(1, ratio - 0.5); resize(); }
        slow = 0;
      }
    }
    last = now;
    if (moving) invalidate();
  }
  controls.addEventListener('change', invalidate);

  function offsetView() {
    const [w, h] = size;
    if (state.sit) camera.clearViewOffset();
    else camera.setViewOffset(w, h, -state.inset[0] / 2, state.inset[1] / 2, w, h);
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
    // asientos: null para salir; deck decide qué cubierta queda a la vista
    book(booking, time = 1200) {
      const was = state.booking;
      state.booking = booking && { cls: booking.cls, deck: booking.deck, chosen: new Set(booking.chosen), hover: booking.hover };
      repaint();
      if (state.sit) return;
      if (was?.cls === booking?.cls && was?.deck === booking?.deck && !!was === !!booking) return;
      refresh();
      if (booking?.cls) frameClass(booking.cls, booking.deck, time);
      else frameMode(time);
    },
    goTo: (id, time = 900) => frameSeat(seatById[id], time),
    sit: (id) => (id ? sitDown(seatById[id]) : standUp()),
    // lo que se ve de frente desde la butaca, aunque se esté mirando a otro lado
    photo() {
      const keep = [look.yaw, look.pitch];
      [look.yaw, look.pitch] = [state.sit.yaw, state.sit.tilt];
      aim();
      const url = photograph(renderer, scene, camera, 66);
      [look.yaw, look.pitch] = keep;
      aim();
      invalidate();
      return url;
    },
    reframe(time = 900) {
      if (state.sit) return;
      if (state.part) framePart(partById(state.part), time);
      else if (state.booking?.cls) frameClass(state.booking.cls, state.booking.deck, time);
      else frameMode(time);
    },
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
      window.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('wheel', stopFlight);
      controls.dispose();
      pickRT.dispose();
      env.dispose();
      disposeThree(scene, renderer, [mats, idMats, tex, arteTex, items.map((it) => Object.values(it.levels).map((l) => l.geometry)), Object.values(models).map((m) => Object.values(m).flat().map((l) => l.geometry))]);
      Object.values(probes).forEach((p) => p.target.dispose());
    },
  };

  if (import.meta.env.DEV) window.a380 = { api, look, packs, seatSets, seatList, camera, controls, items, state, renderer, scene, mats, sun, THREE };

  load('exterior')
    .then(() => {
      if (dead) return;
      frameMode(0);
      return load('cabina'); // los sistemas se piden al entrar en «Partes»
    })
    .catch((err) => !dead && onError(err));
  return api;
}
