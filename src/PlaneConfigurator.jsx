import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  easeInOutCubic, hash01, readStorage, writeStorage, useNarrow, disposeThree,
  Ic, icons, fmtEUR, Panel, PanelHeader, Section, Row, RowButton, Stats,
  SliderRow, Segmented, Stepper, NumberRow, Tile, Tabs, ToolBar, ProposalCard,
  useToast, useKeys, useUiPref, Figure,
} from './shared.jsx';
import { buildSky, windowOutline, windowFrameParts } from './planeScene.js';
import { cabinTextures, modelSeat, paintWoodBand, shutterParts } from './planeCabin.js';
import { A380_HULL, A380_PLAN, A380_ROWS, a380Materials, buildA380 } from './planeA380.js';
import { PlaneFlow, priceText } from './PlaneFlow.jsx';

// ============================================================================
// Configurador 3D de cabina
// A380 (cubierta superior, First y Business): distribución y casco en planeA380.js
// Resto de la flota — modelo low-cost al estilo Vueling
// Flota A319 / A320 / A321 con zonas tarifarias reales:
//   · Space One   (fila 1, +espacio, embarque prioritario)
//   · Space Plus  (filas 2-4)
//   · Space       (filas de salida de emergencia, +espacio)
//   · Delanteros y traseros (más baratos)
//   · Regular     (incluido en la tarifa)
// Detalles reales: sin fila 13,
// salidas overwing por modelo, reposacabezas de color por zona.
// El fuselaje se ve por dentro con ventanillas recortadas: desde el POV se ve
// el cielo, las nubes y el ala — lo que compras de verdad al elegir asiento.
// ============================================================================

const R_FUS = 2.4; // radio interior (forro de cabina)
const R_OUT = 2.52; // radio exterior del casco
// altura del corte de la maqueta: por encima de respaldos y ventanillas.
// En la vista desde el asiento el corte sube y el techo se cierra.
const CUT_Y = 1.72;
const CUT_CLOSED = 6;
const YC = 1.35;
const WIN_Y = 1.18; // centro de ventanilla a la altura del hombro sentado
const WIN_EVERY = 0.55;
const Z_FRONT = -1.6;
const FLY_MS = 1100;
const FOV = 32; // vista exterior y plano, poco angular
const FOV_SEAT = 54; // vista desde el asiento

const SEAT_X = [-1.55, -1.05, -0.55, 0.55, 1.05, 1.55];
// tres niveles de butaca: 3+3, parejas con consola (2+2) y suites (1+1)
const PLUS_X = { 0: -1.47, 2: -0.76, 3: 0.76, 5: 1.47 };
const ONE_X = { 0: -1.08, 5: 1.08 };
const LEVELS = { one: 'one', plus: 'plus', first: 'one', business: 'plus' };
const levelOf = (zone) => LEVELS[zone] || 'eco';
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const seatKind = (x) =>
  Math.abs(x) > 1.3 ? 'ventanilla' : Math.abs(x) < 0.8 ? 'pasillo' : 'centro';

// lo que cambia entre la flota de un pasillo y el A380. `zones` va de la tarifa
// más sencilla a la más completa (de cola a morro en el plano) y `blocks` son
// los asientos contiguos sin cruzar pasillo
const LOWCOST = {
  zones: ['regular', 'front', 'space', 'plus', 'one'],
  blocks: [[0, 1, 2], [3, 4, 5]],
  subtitle: 'Flota low-cost · zonas Space',
  cheap: { zone: 'regular', label: 'Sin coste' },
  priceNote: 'Regular va incluido en la tarifa. Sin fila 13, como en los aviones reales.',
  flight: {
    from: ['BCN', 'Barcelona', '08:40'], to: ['LIS', 'Lisboa', '09:55'],
    time: 'Directo, 2 h 15 min', gate: 'B12', boarding: '08:05', code: 'Vuelo 320',
  },
};
const WIDEBODY = {
  wide: true,
  zones: ['business', 'first'],
  blocks: [[0], [1, 2], [3]],
  subtitle: 'Cubierta superior · First y Business',
  cheap: { zone: 'business', label: 'Solo Business' },
  priceNote: 'Precios de demostración por asiento. Sin fila 13, como en los aviones reales.',
  flight: {
    from: ['BCN', 'Barcelona', '15:30'], to: ['DXB', 'Dubái', '01:05'],
    time: 'Directo, 6 h 35 min', gate: 'D4', boarding: '14:45', code: 'Vuelo 380',
  },
};

// filas físicas y salidas overwing (en numeración mostrada, que salta el 13)
const AIRCRAFT = {
  a380: { ...WIDEBODY, label: 'A380', lengthM: 72.72 },
  a319: { ...LOWCOST, label: 'A319', rows: 18, exits: [8], lengthM: 33.84 },
  a320: { ...LOWCOST, label: 'A320', rows: 24, exits: [10, 11], lengthM: 37.57 },
  a321: { ...LOWCOST, label: 'A321', rows: 30, exits: [12, 14], lengthM: 44.51 },
};
// numeración mostrada: como en los aviones reales, la fila 13 no existe
const displayNum = (i) => (i + 1 >= 13 ? i + 2 : i + 1);

const ZONE_LABELS = {
  one: 'Space One',
  plus: 'Space Plus',
  space: 'Space · salida',
  front: 'Delantero/trasero',
  regular: 'Regular',
  first: 'First',
  business: 'Business',
};
// mismos tonos que la tapicería de cada zona en la escena
const ZONE_COLORS = {
  one: '#9a5f2c',
  plus: '#f3e6cb',
  space: '#7d98a6',
  front: '#8c6f56',
  regular: '#c4ad8c',
  first: '#9a5f2c',
  business: '#f3e6cb',
};
const ZONE_BUY = {
  regular: { name: 'Regular', upgrade: 'space', about: 'Tres asientos a cada lado del pasillo' },
  front: { name: 'Delanteros y traseros', upgrade: 'space', about: 'Sal antes del avión' },
  space: { name: 'Space', upgrade: 'plus', about: 'Filas de salida, más espacio para las piernas' },
  plus: { name: 'Space Plus', upgrade: 'one', about: 'Butacas anchas en pareja, filas 2 a 4' },
  one: { name: 'Space One', upgrade: null, about: 'Suite privada con puerta, fila 1' },
  business: { name: 'Business', upgrade: 'first', about: 'Butaca cama con mesa propia y acceso directo al pasillo' },
  first: { name: 'First', upgrade: null, about: 'Suite privada con puerta, filas 1 a 4' },
};

const DEFAULT_PARAMS = { aircraft: 'a380', pitch: 0.78, occupancy: 35 };
const DEFAULT_PRICES = { one: 30, plus: 20, space: 15, front: 8, first: 320, business: 140 };
const STORAGE_KEY = 'ticketing3d.avion';
// mitad de lo que tapa el panel lateral: la escena se desplaza esto a la izquierda
const PANEL_OFFSET = 175;
// colores de estado compartidos por minimapa y leyenda del panel
const STATE_COLORS = {
  free: '#8d94a1',
  sel: '#4ade80',
  blocked: '#6b7280',
  sold: '#2a2e36',
  proposal: '#34d399',
};

export default function PlaneConfigurator({ onExit }) {
  const mountRef = useRef(null);
  const tipRef = useRef(null);
  const markerLabelRef = useRef(null);
  const minimapRef = useRef(null);
  const miniBtnRef = useRef(null);
  // en móvil el minimapa va plegado en un botón y se abre a demanda
  const [miniOpen, setMiniOpen] = useState(false);
  // hueco del minimapa (para que los avisos inferiores no lo pisen)
  const miniBox = () => {
    const cv = [minimapRef.current, miniBtnRef.current].find((el) => el && el.offsetWidth);
    if (!cv) return { right: 0, above: 0 };
    return {
      right: cv.offsetLeft + cv.offsetWidth,
      above: cv.offsetParent ? cv.offsetParent.clientHeight - cv.offsetTop : 0,
    };
  };
  const T = useRef(null);
  const initialRef = useRef(null);
  if (initialRef.current === null) initialRef.current = readStorage(STORAGE_KEY) || {};
  const seatStates = useRef(new Map());
  // estado por modelo: las claves "fila-índice" se repiten entre A319/A320/A321,
  // así que cada avión guarda sus propias selecciones y ventas
  const layoutsRef = useRef(initialRef.current.byAircraft || {});
  const saveTimer = useRef(0);
  const modeRef = useRef('buy');
  const wingViewRef = useRef(false);

  const [params, setParams] = useState(() => ({
    ...DEFAULT_PARAMS,
    ...(initialRef.current.params || {}),
    // lo guardado antes de que llegara el A380 se abre con él
    ...(initialRef.current.v >= 2 ? null : { aircraft: DEFAULT_PARAMS.aircraft }),
  }));
  const [prices, setPrices] = useState(() => ({
    ...DEFAULT_PRICES,
    ...(initialRef.current.prices || {}),
  }));
  const [mode, setMode] = useState('buy');
  const [panelOpen, setPanelOpen] = useState(false);
  // recorrido de compra: intro → map → zone → seat → end
  const [stage, setStage] = useState('intro');
  const [zone, setZone] = useState(null);
  const [title, setTitle] = useState(null);
  const [pick, setPick] = useState(null);
  const [looking, setLooking] = useState(false);
  const [povUI, setPovUI] = useState(false);
  const [wingView, setWingView] = useState(false);
  const [counts, setCounts] = useState({
    total: 0, sel: 0, blocked: 0, sold: 0,
    soldZ: {}, totZ: {},
  });
  const [buyN, setBuyN] = useState(2);
  const [buyPref, setBuyPref] = useState('best'); // 'best' | 'cheap'
  const [proposal, setProposal] = useState(null);
  const [hist, setHist] = useState({ u: false, r: false });
  const [uiPref, setUiPref] = useUiPref('ticketing3d.ui.avion', { tab: 'venta' });
  const isNarrow = useNarrow();
  const { toast, showToast } = useToast();
  const histRef = useRef({ stack: [], idx: -1 });
  const panelOpenRef = useRef(false);
  const pricesRef = useRef(prices);
  const titleTimer = useRef(0);
  const narrowRef = useRef(false);

  const model = AIRCRAFT[params.aircraft] || AIRCRAFT.a320;
  const maxTogether = Math.max(...model.blocks.map((b) => b.length));
  // con el panel abierto o una herramienta activa se gestiona la cabina
  const managing = panelOpen || mode !== 'buy';
  modeRef.current = mode;
  pricesRef.current = prices;
  panelOpenRef.current = panelOpen;
  narrowRef.current = isNarrow;
  const setTab = (tab) => setUiPref((u) => ({ ...u, tab }));

  // --------------------------------------------------------------------------
  // Historial (deshacer / rehacer) del avión que se está editando
  // --------------------------------------------------------------------------
  const snapshotHist = () => ({
    states: [...seatStates.current.entries()],
    sold: T.current ? [...T.current.soldSet] : [],
  });
  const syncHist = () => {
    const h = histRef.current;
    setHist({ u: h.idx >= 0, r: h.idx < h.stack.length - 2 });
  };
  const pushHistory = useCallback(() => {
    const h = histRef.current;
    h.stack = h.stack.slice(0, h.idx + 1);
    h.stack.push(snapshotHist());
    if (h.stack.length > 60) h.stack.shift();
    h.idx = h.stack.length - 1;
    syncHist();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const clearHistory = () => {
    histRef.current = { stack: [], idx: -1 };
    syncHist();
  };
  const restoreHist = (snap) => {
    const t = T.current;
    if (!t) return;
    seatStates.current = new Map(snap.states);
    t.soldSet = new Set(snap.sold);
    t.mine = new Set([...t.mine].filter((k) => t.soldSet.has(k)));
    t.proposal = new Set();
    t.markerKeys = [];
    setProposal(null);
    if (t.seatsGroup) for (const g of t.seatsGroup.children) applySeatState(g);
    recount();
  };
  const undo = () => {
    const h = histRef.current;
    if (h.idx < 0) return;
    if (h.idx === h.stack.length - 1) h.stack.push(snapshotHist());
    restoreHist(h.stack[h.idx]);
    h.idx--;
    syncHist();
  };
  const redo = () => {
    const h = histRef.current;
    if (h.idx >= h.stack.length - 2) return;
    h.idx++;
    restoreHist(h.stack[h.idx + 1]);
    syncHist();
  };

  // --------------------------------------------------------------------------
  // Montaje
  // --------------------------------------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // la escena es casi estática
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      FOV, mount.clientWidth / mount.clientHeight, 0.06, 1700
    );
    const sky = buildSky(renderer, scene);

    const hemi = new THREE.HemisphereLight(0xdcebff, 0xb8a58c, 0.46);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe6c4, 1.55);
    sun.castShadow = true;
    const shadowSize = mount.clientWidth < 700 ? 2048 : 4096;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    sun.shadow.radius = 2;
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 10, far: 120 });
    scene.add(sun, sun.target);
    const placeSun = (x, y, z) => {
      const c = sun.target.position;
      sun.position.set(c.x + x, c.y + y, c.z + z);
      sky.setSun(new THREE.Vector3(x, y, z));
      renderer.shadowMap.needsUpdate = true;
    };

    // iluminación de estudio para reflejos en la pintura y el metal
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envRT = pmrem.fromScene(room, 0.04);
    const envTex = envRT.texture;
    scene.environment = envTex;
    pmrem.dispose();
    disposeThree(room, null);

    // plano de corte de la maqueta (ver CUT_Y)
    const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), CUT_Y);
    const clip = [cutPlane];

    // ---- texturas procedurales ------------------------------------------------
    const winCv = document.createElement('canvas');
    winCv.width = 1024;
    winCv.height = 512;
    const wctx = winCv.getContext('2d');
    wctx.fillStyle = '#fff';
    wctx.fillRect(0, 0, 1024, 512);
    wctx.fillStyle = '#000';
    wctx.shadowColor = '#000';
    wctx.shadowBlur = 2;
    // huecos a la altura de WIN_Y; el marco modelado tapa su borde
    for (const cx of [244, 780]) {
      wctx.beginPath();
      windowOutline(18, 160).forEach((p, i) => {
        if (i) wctx.lineTo(cx + p.x, 256 + p.y);
        else wctx.moveTo(cx + p.x, 256 + p.y);
      });
      wctx.closePath();
      wctx.fill();
    }
    const winAlpha = new THREE.CanvasTexture(winCv);
    winAlpha.wrapS = winAlpha.wrapT = THREE.RepeatWrapping;
    winAlpha.anisotropy = 16; // de lejos, sin esto los huecos se cierran

    // forro interior: bisel hundido alrededor de cada ventanilla (mismo
    // trazado que winAlpha; u = perímetro, v = a lo largo de la cabina)
    const linCv = document.createElement('canvas');
    linCv.width = 1024;
    linCv.height = 512;
    const lnctx = linCv.getContext('2d');
    lnctx.fillStyle = '#e9e3d9';
    lnctx.fillRect(0, 0, 1024, 512);
    for (const cx of [244, 780]) {
      paintWoodBand(lnctx, cx, 34, 512);
      lnctx.save();
      lnctx.translate(cx, 256);
      lnctx.scale(1, 205 / 28); // óvalo: el eje largo va a lo largo de la cabina
      const bz = lnctx.createRadialGradient(0, 0, 16, 0, 0, 25);
      bz.addColorStop(0, 'rgba(20,12,6,.7)');
      bz.addColorStop(1, 'rgba(20,12,6,0)');
      lnctx.fillStyle = bz;
      lnctx.beginPath();
      lnctx.arc(0, 0, 28, 0, Math.PI * 2);
      lnctx.fill();
      lnctx.restore();
    }
    const linerTex = new THREE.CanvasTexture(linCv);
    linerTex.encoding = THREE.sRGBEncoding;
    linerTex.wrapS = linerTex.wrapT = THREE.RepeatWrapping;

    const livCv = document.createElement('canvas');
    livCv.width = 1024;
    livCv.height = 8;
    const lvctx = livCv.getContext('2d');
    const lvg = lvctx.createLinearGradient(0, 0, 1024, 0);
    lvg.addColorStop(0, '#c2c7ce');
    lvg.addColorStop(0.15, '#c2c7ce');
    lvg.addColorStop(0.172, '#f6f7f9');
    lvg.addColorStop(0.828, '#f6f7f9');
    lvg.addColorStop(0.85, '#c2c7ce');
    lvg.addColorStop(1, '#c2c7ce');
    lvctx.fillStyle = lvg;
    lvctx.fillRect(0, 0, 1024, 8);
    // línea de librea bajo las ventanillas, a ambos costados
    lvctx.fillStyle = '#1e3a8a';
    lvctx.fillRect(0.19 * 1024, 0, 0.014 * 1024, 8);
    lvctx.fillRect(0.796 * 1024, 0, 0.014 * 1024, 8);
    lvctx.fillStyle = '#3b82f6';
    lvctx.fillRect(0.207 * 1024, 0, 0.004 * 1024, 8);
    lvctx.fillRect(0.789 * 1024, 0, 0.004 * 1024, 8);
    const livery = new THREE.CanvasTexture(livCv);
    livery.encoding = THREE.sRGBEncoding;
    livery.wrapS = livery.wrapT = THREE.RepeatWrapping;

    const exitCv = document.createElement('canvas');
    exitCv.width = 128;
    exitCv.height = 48;
    const ectx = exitCv.getContext('2d');
    ectx.fillStyle = '#c0261e';
    ectx.fillRect(0, 0, 128, 48);
    ectx.fillStyle = '#fff';
    ectx.font = 'bold 30px system-ui, sans-serif';
    ectx.textAlign = 'center';
    ectx.textBaseline = 'middle';
    ectx.fillText('EXIT', 64, 26);
    const exitTex = new THREE.CanvasTexture(exitCv);
    exitTex.encoding = THREE.sRGBEncoding;

    // oclusión ambiental fake: mancha radial para sombras de contacto bajo
    // los asientos y degradado vertical para la junta suelo-pared
    const aoCv = document.createElement('canvas');
    aoCv.width = aoCv.height = 128;
    const actx = aoCv.getContext('2d');
    const ag = actx.createRadialGradient(64, 64, 6, 64, 64, 62);
    ag.addColorStop(0, 'rgba(0,0,0,0.5)');
    ag.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    actx.fillStyle = ag;
    actx.fillRect(0, 0, 128, 128);
    const aoTex = new THREE.CanvasTexture(aoCv);

    const aoWallCv = document.createElement('canvas');
    aoWallCv.width = 8;
    aoWallCv.height = 64;
    const awctx = aoWallCv.getContext('2d');
    const wg = awctx.createLinearGradient(0, 64, 0, 0);
    wg.addColorStop(0, 'rgba(0,0,0,0.34)'); // abajo (junta con el suelo)
    wg.addColorStop(1, 'rgba(0,0,0,0)');
    awctx.fillStyle = wg;
    awctx.fillRect(0, 0, 8, 64);
    const aoWallTex = new THREE.CanvasTexture(aoWallCv);

    // degradado lineal oscuro→transparente para la junta cojín-respaldo
    const aoSeatCv = document.createElement('canvas');
    aoSeatCv.width = 8;
    aoSeatCv.height = 64;
    const asctx = aoSeatCv.getContext('2d');
    const sg = asctx.createLinearGradient(0, 64, 0, 0);
    sg.addColorStop(0, 'rgba(0,0,0,0.45)'); // pegado a la junta
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    asctx.fillStyle = sg;
    asctx.fillRect(0, 0, 8, 64);
    const aoSeatTex = new THREE.CanvasTexture(aoSeatCv);

    // ---- materiales -----------------------------------------------------------
    // interior: apenas reflejo de entorno (lo reserva para la pintura exterior)
    // para que los asientos contrasten sobre la moqueta en el plano cenital
    const mkStd = (opts) => new THREE.MeshStandardMaterial({ envMapIntensity: 0.15, ...opts });
    const srgb = (hex) => new THREE.Color(hex).convertSRGBToLinear();
    const tx = cabinTextures();
    const leather = (hex, opts = {}) => mkStd({
      color: srgb(hex), map: tx.quilt, bumpMap: tx.quiltBump, bumpScale: 0.006, roughness: 0.62, ...opts,
    });
    const plain = (hex, rough = 0.58) => mkStd({ color: srgb(hex), roughness: rough });
    const mats = {
      liner: mkStd({
        map: linerTex, roughness: 0.92, side: THREE.BackSide,
        alphaMap: winAlpha, alphaTest: 0.5, clippingPlanes: clip, clipShadows: true,
      }),
      glass: new THREE.MeshBasicMaterial({
        color: 0xcfe6fa, transparent: true, opacity: 0.16, depthWrite: false,
        clippingPlanes: clip,
      }),
      // casco exterior: pintura con barniz y ventanillas recortadas
      shell: new THREE.MeshPhysicalMaterial({
        map: livery, alphaMap: winAlpha, alphaTest: 0.5,
        roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18,
        clippingPlanes: clip, clipShadows: true,
      }),
      paint: new THREE.MeshPhysicalMaterial({
        color: srgb(0xf4f6f8), roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18,
      }),
      tailPaint: new THREE.MeshPhysicalMaterial({
        color: srgb(0x1e3a8a), roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15,
      }),
      cockpit: new THREE.MeshPhysicalMaterial({
        color: srgb(0x0e131b), roughness: 0.06, metalness: 0.3, clearcoat: 1,
      }),
      rim: mkStd({ color: srgb(0xdde1e6), roughness: 0.7 }),
      fan: mkStd({ color: srgb(0x2a2e36), metalness: 0.6, roughness: 0.45 }),
      // tintado de ventanillas visible solo desde fuera (cara hacia el exterior)
      winTint: new THREE.MeshBasicMaterial({
        color: srgb(0x131a26), transparent: true, opacity: 0.72, clippingPlanes: clip,
      }),
      floor: mkStd({ map: tx.carpet, roughness: 0.96 }), // moqueta azul noche
      aisle: mkStd({ color: srgb(0xd4d6e6), map: tx.carpet, roughness: 0.96 }),
      bin: mkStd({ color: srgb(0xe6dfd4), roughness: 0.85, clippingPlanes: clip, clipShadows: true }),
      bulkhead: mkStd({ color: srgb(0xeee8de), roughness: 0.85 }),
      frame: mkStd({ color: srgb(0xece5da), roughness: 0.55, side: THREE.DoubleSide }),
      screen: mkStd({ color: srgb(0x0c0f15), roughness: 0.18, metalness: 0.2 }),
      steel: mkStd({ color: srgb(0xaeb2b8), roughness: 0.35, metalness: 0.7 }),
      lightStrip: mkStd({
        color: 0xf5f2ea, emissive: 0xfff3df, emissiveIntensity: 0.9, clippingPlanes: clip,
      }),
      seat: plain(0xe2d0b0),
      seatShell: plain(0x9d8a74, 0.5),
      seatTray: plain(0x87745f, 0.5),
      shellWhite: plain(0xf1ebe1, 0.42),
      strip: mkStd({ map: tx.strip, roughness: 0.85 }),
      pillow: mkStd({ map: tx.pillow, roughness: 0.8 }),
      linen: plain(0xf5f0e6, 0.9),
      belt: plain(0x6d5a48, 0.8),
      wood: new THREE.MeshPhysicalMaterial({
        map: tx.wood, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.4,
      }),
      gold: mkStd({ color: srgb(0xd9ab4e), metalness: 0.85, roughness: 0.28, envMapIntensity: 1.1 }),
      pleats: mkStd({ map: tx.pleats, roughness: 0.8, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ color: srgb(0x5aa9ff) }),
      // acolchado y piel lisa de cada nivel
      quilt: { eco: leather(0xe0ceaf), plus: leather(0xf2e3c6), one: plain(0xbfab8c, 0.5) },
      plain: { eco: plain(0xdcc9a9), plus: plain(0xeedfc3), one: plain(0xbfab8c, 0.5) },
      // plano de una clase: los libres conservan su tapicería
      taken: mkStd({ color: srgb(0x4a4d55), roughness: 0.9 }),
      hot: mkStd({ color: srgb(0xf07a14), emissive: srgb(0xf07a14), emissiveIntensity: 0.35, roughness: 0.8 }),
      hover: mkStd({ color: srgb(0xffc63a), emissive: srgb(0xffb020), emissiveIntensity: 0.45, roughness: 0.8 }),
      metal: mkStd({ color: 0x9aa0a8, metalness: 0.8, roughness: 0.4 }),
      selMark: mkStd({ color: 0x1f9d55, emissive: 0x2f9e44, emissiveIntensity: 0.25, roughness: 0.85 }),
      blocked: mkStd({ color: 0x8b919c, roughness: 0.95 }),
      sold: mkStd({ color: 0x23262e, roughness: 0.95 }),
      proposal: mkStd({ color: 0x1f9d55, emissive: 0x34d399, emissiveIntensity: 0.5, roughness: 0.8 }),
      wing: new THREE.MeshPhysicalMaterial({
        color: srgb(0xc9d0d8), metalness: 0.05, roughness: 0.42, clearcoat: 0.35,
      }),
      seam: new THREE.MeshStandardMaterial({ color: srgb(0x9aa3af), roughness: 0.7 }),
      flap: new THREE.MeshPhysicalMaterial({
        color: srgb(0xdde1e6), roughness: 0.45,
      }),
      engine: mkStd({ color: 0xb8bec7, metalness: 0.75, roughness: 0.3 }),
      intake: mkStd({ color: 0x1c1f26, roughness: 0.6 }),
      exit: new THREE.MeshBasicMaterial({ map: exitTex, toneMapped: false, clippingPlanes: clip }),
      heat: [
        mkStd({ color: 0x2f9e44, emissive: 0x2f9e44, emissiveIntensity: 0.3, roughness: 0.85 }),
        mkStd({ color: 0xe8a013, emissive: 0xe8a013, emissiveIntensity: 0.3, roughness: 0.85 }),
        mkStd({ color: 0xd9480f, emissive: 0xd9480f, emissiveIntensity: 0.3, roughness: 0.85 }),
      ],
      armrest: plain(0x937b63, 0.5),
      aoBlob: new THREE.MeshBasicMaterial({
        map: aoTex, transparent: true, depthWrite: false,
      }),
      aoWall: new THREE.MeshBasicMaterial({
        map: aoWallTex, transparent: true, depthWrite: false,
      }),
      aoSeat: new THREE.MeshBasicMaterial({
        map: aoSeatTex, transparent: true, depthWrite: false,
      }),
      // reposacabezas de color por zona tarifaria (como las fundas reales)
      zone: {
        one: plain(0xcdbb9d, 0.5),
        plus: plain(0xa78a6f, 0.5),
        space: plain(0x7d98a6, 0.55),
        front: plain(0x80654e, 0.5),
        regular: plain(0xae9478, 0.5),
        first: plain(0xcdbb9d, 0.5),
        business: plain(0xa78a6f, 0.5),
      },
      a380: a380Materials({ mkStd, srgb, clip, winAlpha }),
    };

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitPlane = new THREE.PlaneGeometry(1, 1);

    // ---- plantilla de asiento --------------------------------------------------
    // bake que conserva los meshes con nombre ('swap' = tapizado que cambia de
    // estado, 'hr' = reposacabezas que toma el color de la zona tarifaria)
    const bakeTemplate = (group) => {
      group.updateMatrixWorld(true);
      const buckets = new Map();
      group.traverse((m) => {
        if (!m.isMesh) return;
        const named = ['swap', 'trim', 'hr'].includes(m.name);
        const key = named ? m.name : m.material.uuid;
        if (!buckets.has(key)) {
          buckets.set(key, { mat: m.material, name: named ? m.name : '', geos: [] });
        }
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        buckets.get(key).geos.push(g);
      });
      const out = new THREE.Group();
      for (const b of buckets.values()) {
        const merged = BufferGeometryUtils.mergeBufferGeometries(b.geos, false);
        b.geos.forEach((g) => g.dispose());
        const mesh = new THREE.Mesh(merged, b.mat);
        mesh.name = b.name;
        mesh.castShadow = !b.mat.transparent;
        mesh.receiveShadow = !b.mat.transparent;
        out.add(mesh);
      }
      return out;
    };

    const buildSeat = (kind) => {
      const w = kind === 'eco' ? 0.48 : kind === 'one' ? 0.62 : 0.54;
      const g = new THREE.Group();
      const add = (geo, mat, x, y, z, sx, sy, sz, name = '') => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.scale.set(sx, sy, sz);
        m.name = name;
        g.add(m);
        return m;
      };
      add(unitBox, mats.metal, 0, 0.16, 0, w * 0.8, 0.06, 0.42);
      add(unitBox, mats.metal, -w * 0.38, 0.08, 0.1, 0.05, 0.16, 0.05);
      add(unitBox, mats.metal, w * 0.38, 0.08, 0.1, 0.05, 0.16, 0.05);
      const soft = (parent, mat, sx, sy, sz, x, y, z, rad, name = '') => {
        const m = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 2, rad), mat);
        m.position.set(x, y, z);
        m.name = name;
        parent.add(m);
        return m;
      };
      modelSeat(kind, g, mats, soft);
      const tilt = new THREE.Group();
      tilt.position.set(0, 0.32, 0.2);
      tilt.rotation.x = 0.14;
      g.add(tilt);
      // oclusión de la junta cojín-respaldo: degradado oscuro→transparente
      // subiendo por la base del respaldo y retrocediendo sobre el cojín
      const creaseBack = new THREE.Mesh(unitPlane, mats.aoSeat);
      creaseBack.scale.set(w * 0.98, 0.2, 1);
      creaseBack.position.set(0, 0.13, -0.058);
      creaseBack.rotation.y = Math.PI;
      tilt.add(creaseBack);
      const creaseSeat = new THREE.Mesh(unitPlane, mats.aoSeat);
      creaseSeat.scale.set(w * 0.98, 0.17, 1);
      creaseSeat.rotation.x = -Math.PI / 2;
      creaseSeat.position.set(0, 0.428, 0.12);
      g.add(creaseSeat);
      // sin reposabrazos propios: en un avión se COMPARTEN entre asientos y se
      // generan aparte por fila (uno entre cada par + los dos extremos)
      return bakeTemplate(g);
    };

    // plantillas para geometría fusionada por cabina: reposabrazos compartidos
    // y manchas de oclusión bajo cada asiento
    const armTpl = (() => {
      const pad = new THREE.BoxGeometry(0.07, 0.045, 0.42);
      pad.translate(0, 0.46, 0.04);
      const sup = new THREE.BoxGeometry(0.05, 0.16, 0.05);
      sup.translate(0, 0.37, 0.2);
      const merged = BufferGeometryUtils.mergeBufferGeometries([pad, sup], false);
      pad.dispose();
      sup.dispose();
      return merged;
    })();
    const blobTpl = new THREE.PlaneGeometry(0.66, 0.62);
    blobTpl.rotateX(-Math.PI / 2);

    T.current = {
      renderer, scene, camera, mats, unitBox, unitPlane, sun, winAlpha,
      livery, linerTex, envTex, cutPlane, cutTarget: CUT_Y,
      armTpl, blobTpl,
      seatTemplates: { eco: buildSeat('eco'), plus: buildSeat('plus'), one: buildSeat('one') },
      shutter: shutterParts(),
      seatsGroup: null, cabinGroup: null,
      seatList: [],
      seatByKey: new Map(),
      rowMeta: new Map(),
      rims: [],
      occupiedSet: new Set(),
      soldSet: new Set(),
      proposal: new Set(),
      disposables: [],
      cabin: { len: 24, zEnd: 22 },
      hull: null, // medidas del avión montado (ver hullOf)
      wingZ: { c: 9, half: 2.4 },
      orbit: { theta: 0, phi: 0.04, radius: 40, fov: FOV, target: new THREE.Vector3(0, 0.6, 10) },
      homeView: { theta: 0, phi: 0.04, radius: 40, fov: FOV, target: new THREE.Vector3(0, 0.6, 10) },
      pov: { active: false, eye: new THREE.Vector3(), yaw: Math.PI, pitch: 0 },
      flight: null,
      stage: 'intro', zone: null, hoverKey: null, hoverZone: null, mine: new Set(),
      viewOffY: 0,
      lastLookTarget: new THREE.Vector3(0, 0.6, 10),
      raycaster: new THREE.Raycaster(),
      pointers: new Map(),
      downInfo: null,
      painting: false,
      lastPaintKey: null,
      lastPaintTime: 0,
      lastHoverTime: 0,
      pinchDist: 0,
      markerKeys: [],
      markerIdx: 0,
      markerNextAt: 0,
      viewOff: 0,
      lastAircraft: null,
      introStart: 0,
      raf: 0,
      frameParts: windowFrameParts(),
      winDepth: new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking, alphaMap: winAlpha, alphaTest: 0.5,
      }),
      placeSun,
    };

    // baliza de asiento propuesto
    const markerMat = new THREE.MeshStandardMaterial({
      color: 0x1f9d55, emissive: 0x34d399, emissiveIntensity: 1.1,
    });
    const markerGrp = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 14), markerMat);
    cone.rotation.x = Math.PI;
    markerGrp.add(cone);
    const mring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 8, 30), markerMat);
    mring.rotation.x = Math.PI / 2;
    mring.position.y = -0.4;
    markerGrp.add(mring);
    markerGrp.visible = false;
    scene.add(markerGrp);
    T.current.marker = markerGrp;
    const markerPos = new THREE.Vector3();

    // ---- cámara ---------------------------------------------------------------
    const orbitPos = (o) =>
      new THREE.Vector3(
        o.target.x + o.radius * Math.sin(o.phi) * Math.sin(o.theta),
        o.target.y + o.radius * Math.cos(o.phi),
        o.target.z + o.radius * Math.sin(o.phi) * Math.cos(o.theta)
      );

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flyTo = (toPos, toTgt, onDone, dur = FLY_MS, toFov = FOV, mid = null) => {
      const t = T.current;
      t.flight = {
        t0: performance.now(), dur: calm ? 1 : dur,
        fromPos: camera.position.clone(), toPos: toPos.clone(),
        fromTgt: t.lastLookTarget.clone(), toTgt: toTgt.clone(),
        fromFov: camera.fov, toFov, mid, onDone,
      };
    };

    const dirFromYawPitch = (yaw, pitch) =>
      new THREE.Vector3(
        Math.cos(pitch) * Math.sin(yaw),
        Math.sin(pitch),
        Math.cos(pitch) * Math.cos(yaw)
      );

    const hideTip = () => {
      if (tipRef.current) tipRef.current.style.display = 'none';
    };
    const showTip = (x, y, u) => {
      const el2 = tipRef.current;
      if (!el2) return;
      const t = T.current;
      const st = seatStates.current.get(u.key);
      const taken = st === 'blocked' || t.soldSet.has(u.key) || t.occupiedSet.has(u.key);
      const [kind, seat, state, price] = el2.querySelectorAll('small, b, em, strong');
      kind.textContent = `${ZONE_LABELS[u.zone]}, ${u.kind}`;
      seat.textContent = `Asiento ${u.num}${u.letter}`;
      state.textContent = t.mine.has(u.key) ? 'Tu reserva'
        : st === 'blocked' ? 'Bloqueado' : taken ? 'Ocupado'
          : st === 'sel' ? 'Seleccionado' : 'Disponible';
      price.textContent = priceText(u.zone === 'regular' ? 0 : pricesRef.current[u.zone]);
      el2.classList.toggle('is-taken', taken && !t.mine.has(u.key));
      el2.style.display = 'flex';
      const half = el2.offsetWidth / 2 + 10;
      el2.style.left = `${THREE.MathUtils.clamp(x, half, mount.clientWidth - half) - half + 10}px`;
      const above = y - el2.offsetHeight - 22;
      el2.style.top = `${above > 8 ? above : y + 26}px`;
    };

    // señalar un asiento (o, en el plano general, toda su clase)
    const setHover = (key, zoneId = null) => {
      const t = T.current;
      if (t.hoverKey === key && t.hoverZone === zoneId) return;
      const oldKey = t.hoverKey;
      const zoneChanged = t.hoverZone !== zoneId;
      t.hoverKey = key;
      t.hoverZone = zoneId;
      if (zoneChanged) t.refreshSeats();
      else for (const k of [oldKey, key]) {
        const g2 = k && t.seatByKey.get(k);
        if (g2) applySeatState(g2);
      }
    };
    T.current.setHover = setHover;
    T.current.refreshSeats = () => {
      const t = T.current;
      if (t.seatsGroup) for (const g2 of t.seatsGroup.children) applySeatState(g2);
    };

    // encuadres exteriores. En horizontal el morro mira a la derecha; en
    // vertical, hacia arriba.
    const viewFor = (name, zoneId) => {
      const t = T.current;
      const { clientWidth: w, clientHeight: h } = mount;
      // con el panel abierto solo se ve la parte izquierda de la escena
      const seen = panelOpenRef.current && !narrowRef.current ? w - PANEL_OFFSET * 2 : w;
      const asp = seen / h;
      const tall = asp < 0.8;
      const k = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const { mid, wide } = t.hull;
      const top = tall ? 0 : Math.PI / 2;
      // el fuselaje ancho entra de frente y a su altura, recortado contra el cielo
      if (name === 'intro' && wide) {
        return tall ? {
          theta: Math.PI / 2 + 1.2, phi: 1.46, radius: Math.max(75, 58 / asp), fov: FOV,
          target: new THREE.Vector3(4, -8, mid - 16.3),
        } : {
          theta: Math.PI / 2 + 0.95, phi: 1.5, radius: Math.max(62, 114 / asp), fov: FOV,
          target: new THREE.Vector3(4, -5, mid - 10.3),
        };
      }
      if (name === 'intro' || name === 'end') {
        return {
          theta: Math.PI / 2 + (name === 'end' ? 0.35 : 0.62), phi: name === 'end' ? 1.3 : 1.24,
          radius: tall ? t.hull.heroTall : Math.max(50, t.hull.hero / (k * asp)), fov: FOV,
          target: new THREE.Vector3(0, tall ? -5 : -2.5, mid + (tall ? 0 : 7)),
        };
      }
      let z = mid;
      let span = t.hull.map;
      let phi = 0.03;
      let turn = 0;
      if (name === 'zone') {
        // la agrupación de filas más larga de la zona
        const rows = [...t.rowMeta.values()].filter((m) => m.zone === zoneId);
        let best = [];
        let run = [];
        for (const m of rows) {
          if (run.length && m.z - run[run.length - 1].z > 3.2) run = [];
          run.push(m);
          if (run.length > best.length) best = [...run];
        }
        if (best.length) {
          z = (best[0].z + best[best.length - 1].z) / 2;
          span = Math.max(levelOf(zoneId) === 'one' ? 6 : 7, best[best.length - 1].z - best[0].z + 4);
          // de tres cuartos desde el morro: las butacas se ven de frente
          const eco = span > 12 || levelOf(zoneId) === 'eco';
          phi = tall ? 0.25 : eco ? 0.42 : 0.64;
          turn = tall ? 0 : eco ? 0.35 : 0.72;
        }
      }
      const along = tall ? span / k : span / (k * asp);
      const across = tall ? (wide ? 7.6 : 5.4) / (k * asp) : (wide ? 8.6 : levelOf(zoneId) === 'eco' ? 7.2 : 6.4) / k;
      return {
        theta: top + turn, phi, radius: Math.max(along, across), fov: FOV,
        target: new THREE.Vector3(0, 0.6, z),
      };
    };

    // cambia de etapa y lleva la cámara a su encuadre
    T.current.go = (name, zoneId = null, snap = false) => {
      const t = T.current;
      const v = viewFor(name, zoneId);
      const fromSeat = t.stage === 'seat' || t.stage === 'fly' || t.pov.active;
      t.stage = name;
      t.zone = zoneId;
      t.hoverKey = null;
      t.hoverZone = null;
      t.pov.active = false;
      t.orbit = v;
      t.cutTarget = name === 'intro' || name === 'end' ? CUT_CLOSED : CUT_Y;
      hideTip();
      setStage(name);
      setZone(zoneId);
      setPovUI(false);
      setLooking(false);
      t.refreshSeats();
      if (snap) {
        t.flight = null;
        t.cutPlane.constant = t.cutTarget;
        camera.fov = v.fov;
        camera.updateProjectionMatrix();
        placeSun(26, 34, -20);
        return;
      }
      if (!fromSeat) placeSun(26, 34, -20);
      const far = name !== 'zone' || fromSeat;
      flyTo(orbitPos(v), v.target, null, far ? 1900 : 1300, v.fov,
        fromSeat ? { at: 0.12, run: () => placeSun(26, 34, -20) } : null);
    };

    // asiento ofrecido: vuela a su ventanilla y muestra la tarjeta de embarque
    T.current.offer = (seatGroup) => {
      const t = T.current;
      const u = seatGroup.userData;
      const st = seatStates.current.get(u.key);
      const booked = t.mine.has(u.key);
      t.zone = u.zone;
      setPick({
        key: u.key, num: u.num, letter: u.letter, kind: u.kind, zone: u.zone,
        zoneLabel: ZONE_BUY[u.zone].name, booked,
        taken: !booked && (st === 'blocked' || t.soldSet.has(u.key) || t.occupiedSet.has(u.key)),
      });
      setZone(u.zone);
      t.stage = 'fly';
      setHover(null);
      enterPovAt(seatGroup, () => {
        t.stage = 'seat';
        setStage('seat');
      });
      setStage('fly');
    };

    const enterPovAt = (seatGroup, onArrive = null) => {
      const t = T.current;
      const p = seatGroup.getWorldPosition(new THREE.Vector3());
      const u = seatGroup.userData;
      const side = Math.sign(p.x);
      const inside = t.pov.active;
      if (!onArrive) t.stage = 'map';
      setPanelOpen(false);
      hideTip();
      // la mirada pasa por el centro de una ventanilla y se inclina hacia el
      // ala cuando la hay cerca
      const { rIn, winZ0, wide } = t.hull;
      const reach = Math.abs(side * rIn - p.x * 0.97);
      const slope = THREE.MathUtils.clamp((t.wingZ.c + 3 - p.z) / 7, -0.06, levelOf(u.zone) === 'one' ? 0.05 : wide ? 0.12 : u.zone === 'plus' && u.kind === 'pasillo' ? -0.02 : 0.3); // el separador tapa la vista hacia atrás
      const n = Math.round((p.z - 0.14 + slope * reach - winZ0) / WIN_EVERY - 0.5);
      const winZ = winZ0 + (n + 0.5) * WIN_EVERY;
      // sin salirse del propio asiento ni meterse en el respaldo de delante
      const eyeZ = THREE.MathUtils.clamp(winZ - slope * reach, p.z - (levelOf(u.zone) === 'eco' ? 0.24 : 0.34), p.z - 0.04);
      const eye = new THREE.Vector3(p.x * 0.97, WIN_Y + 0.07, eyeZ);
      const tgt = new THREE.Vector3(side * rIn, WIN_Y - 0.01, winZ);
      // sin ventanilla al lado: la vista va hacia delante, por el pasillo
      if (wide && u.kind === 'centro') {
        eye.z = p.z - 0.2;
        tgt.set(eye.x + side * 0.9, eye.y - 0.12, eye.z - 1.6);
      }
      flyTo(eye, tgt, () => {
        t.pov.active = true;
        t.pov.eye.copy(eye);
        const d = tgt.clone().sub(eye).normalize();
        t.pov.yaw = Math.atan2(d.x, d.z);
        t.pov.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
        setPovUI(true);
        if (onArrive) onArrive();
      }, inside ? 900 : 2100, FOV_SEAT, {
        at: inside ? 0 : 0.7,
        run: () => {
          t.cutTarget = CUT_CLOSED;
          placeSun(side * 30, 22, -26); // el sol entra por ese costado
        },
      });
    };
    T.current.enterPovAt = enterPovAt;

    T.current.goHome = () => T.current.go('map');

    // ---- picking / pintado ----------------------------------------------------
    const pickAt = (clientX, clientY) => {
      const t = T.current;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      t.raycaster.setFromCamera(ndc, camera);
      if (!t.seatsGroup) return null;
      const hits = t.raycaster.intersectObjects([t.seatsGroup], true);
      for (const hh of hits) {
        let o = hh.object;
        while (o && !o.userData.isSeat) o = o.parent;
        if (o) return { seat: o };
      }
      return null;
    };

    const applyModeTo = (seat) => {
      const m = modeRef.current;
      const key = seat.userData.key;
      if (m === 'sel') seatStates.current.set(key, 'sel');
      else if (m === 'block') seatStates.current.set(key, 'blocked');
      else if (m === 'clear') {
        seatStates.current.delete(key);
        T.current.soldSet.delete(key);
        T.current.mine.delete(key);
      }
      applySeatState(seat);
      recount();
    };
    T.current.applyModeTo = applyModeTo;

    const el = renderer.domElement;
    const MARK_MODES = ['sel', 'block', 'clear'];

    const onPointerDown = (e) => {
      const t = T.current;
      hideTip();
      if (e.pointerType === 'mouse') t.pointers.clear();
      t.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (t.pointers.size === 2) {
        const [a, b] = [...t.pointers.values()];
        t.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
      t.downInfo = { x: e.clientX, y: e.clientY, dragged: false };
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      if (
        !t.flight && !t.pov.active && t.pointers.size === 1 &&
        MARK_MODES.includes(modeRef.current)
      ) {
        const res = pickAt(e.clientX, e.clientY);
        if (res && res.seat) {
          pushHistory();
          t.painting = true;
          t.lastPaintKey = res.seat.userData.key;
          applyModeTo(res.seat);
        }
      }
    };

    const onPointerMove = (e) => {
      const t = T.current;
      if (!t.pointers.has(e.pointerId)) {
        const now = performance.now();
        if (t.pov.active || t.flight || now - t.lastHoverTime < 90) return;
        t.lastHoverTime = now;
        const res = pickAt(e.clientX, e.clientY);
        const u = res && res.seat ? res.seat.userData : null;
        const buying = modeRef.current === 'buy' && !panelOpenRef.current;
        if (t.stage === 'intro' || t.stage === 'end') return;
        el.style.cursor = u ? 'pointer' : 'grab';
        if (buying && t.stage === 'map') {
          setHover(null, u ? u.zone : null);
          hideTip();
        } else {
          setHover(u ? u.key : null);
          if (u) showTip(e.clientX, e.clientY, u);
          else hideTip();
        }
        return;
      }
      const prev = t.pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      t.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (t.downInfo) {
        if (Math.hypot(e.clientX - t.downInfo.x, e.clientY - t.downInfo.y) > 6)
          t.downInfo.dragged = true;
      }
      if (t.flight) return;
      if (t.painting) {
        const now = performance.now();
        if (now - t.lastPaintTime < 40) return;
        t.lastPaintTime = now;
        const res = pickAt(e.clientX, e.clientY);
        if (res && res.seat && res.seat.userData.key !== t.lastPaintKey) {
          t.lastPaintKey = res.seat.userData.key;
          applyModeTo(res.seat);
        }
        return;
      }
      if (t.pointers.size === 2) {
        const [a, b] = [...t.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (t.pinchDist > 0 && !t.pov.active) {
          t.orbit.radius = THREE.MathUtils.clamp(t.orbit.radius * (t.pinchDist / d), 5, t.hull.far);
        }
        t.pinchDist = d;
        return;
      }
      if (!t.downInfo || !t.downInfo.dragged) return;
      if (t.pov.active) {
        t.pov.yaw -= dx * 0.0032;
        t.pov.pitch = THREE.MathUtils.clamp(t.pov.pitch - dy * 0.0032, -1.2, 1.2);
        if (t.stage === 'seat') setLooking(true);
      } else if (t.stage === 'zone') {
        // dentro de una clase se recorre el pasillo a lo largo
        const tall = Math.abs(Math.sin(t.orbit.theta)) < 0.5;
        const perPx = (t.orbit.radius * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / mount.clientHeight;
        t.orbit.target.z = THREE.MathUtils.clamp(
          t.orbit.target.z + (tall ? -dy : dx) * perPx, Z_FRONT, t.cabin.zEnd
        );
      } else {
        t.orbit.theta -= dx * 0.0055;
        t.orbit.phi = THREE.MathUtils.clamp(t.orbit.phi - dy * 0.0045, 0.03, 1.45);
      }
    };

    const onPointerUp = (e) => {
      const t = T.current;
      t.pointers.delete(e.pointerId);
      const info = t.downInfo;
      const wasPainting = t.painting;
      setLooking(false);
      if (t.pointers.size === 0) {
        t.downInfo = null;
        t.painting = false;
        t.lastPaintKey = null;
      }
      if (wasPainting) return;
      if (!info || info.dragged || t.flight || t.pointers.size > 0) return;
      const res = pickAt(e.clientX, e.clientY);
      if (!res) return;
      const m = modeRef.current;
      if (m === 'buy') {
        if (t.pov.active || t.stage === 'intro' || t.stage === 'end') return;
        const u = res.seat.userData;
        if (t.stage === 'map' && !panelOpenRef.current) t.openZone(u.zone);
        else if (
          t.mine.has(u.key) ||
          !(seatStates.current.get(u.key) === 'blocked' || t.soldSet.has(u.key) || t.occupiedSet.has(u.key))
        ) T.current.offer(res.seat);
        else showTip(e.clientX, e.clientY, u); // ocupado: solo informa
        return;
      }
      if (m === 'pov' || t.pov.active) {
        enterPovAt(res.seat);
        return;
      }
      applyModeTo(res.seat);
    };

    const onWheel = (e) => {
      const t = T.current;
      if (t.pov.active || t.flight) return;
      e.preventDefault();
      t.orbit.radius = THREE.MathUtils.clamp(t.orbit.radius * (1 + e.deltaY * 0.001), 5, t.hull.far);
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });

    // desplaza la proyección para centrar la escena en la parte visible
    const applyViewOffset = () => {
      const t = T.current;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (t.viewOff || t.viewOffY) camera.setViewOffset(w, h, t.viewOff, t.viewOffY, w, h);
      else camera.clearViewOffset();
    };

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      applyViewOffset();
      const t = T.current;
      if (!t.flight && !t.pov.active) t.orbit = viewFor(t.stage, t.zone);
    };
    window.addEventListener('resize', onResize);

    // ---- bucle ----------------------------------------------------------------
    const animate = () => {
      const t = T.current;
      const now = performance.now();

      const wantOff = panelOpenRef.current && !narrowRef.current ? PANEL_OFFSET : 0;
      if (t.viewOff !== wantOff) {
        t.viewOff += (wantOff - t.viewOff) * 0.14;
        if (Math.abs(wantOff - t.viewOff) < 0.5) t.viewOff = wantOff;
        applyViewOffset();
      }

      // la tarjeta de embarque ocupa la parte baja: la ventanilla sube
      const wantY = t.stage === 'seat' ? Math.round(mount.clientHeight * 0.17) : 0;
      if (t.viewOffY !== wantY) {
        t.viewOffY += (wantY - t.viewOffY) * 0.06;
        if (Math.abs(wantY - t.viewOffY) < 0.5) t.viewOffY = wantY;
        applyViewOffset();
      }
      const dt = Math.min(0.05, (now - (t.lastFrame || now)) / 1000);
      t.lastFrame = now;
      if (!calm) sky.drift(dt);
      // dentro de la cabina la luz ambiente baja y manda la de la ventanilla
      const roof = THREE.MathUtils.clamp((t.cutPlane.constant - 2.6) / 1.4, 0, 1);
      const inCabin = t.stage === 'seat' || t.stage === 'fly' || t.pov.active ? roof : 0;
      hemi.intensity = 0.46 - inCabin * 0.3;

      // corte de la maqueta: baja al plano abierto, sube en la vista de asiento
      const cp = t.cutPlane;
      if (cp.constant !== t.cutTarget) {
        cp.constant += (t.cutTarget - cp.constant) * 0.09;
        if (Math.abs(t.cutTarget - cp.constant) < 0.01) cp.constant = t.cutTarget;
        renderer.shadowMap.needsUpdate = true;
        // el canto solo existe mientras la maqueta está abierta
        if (t.rims) for (const r of t.rims) r.visible = cp.constant < CUT_Y + 0.05;
      }
      // animación de cambio de avión: el fuselaje se estira hasta su longitud
      if (t.introStart) {
        const k = Math.min(1, (now - t.introStart) / 700);
        const e = 1 - Math.pow(1 - k, 3);
        const s = 0.86 + 0.14 * e;
        if (t.cabinGroup) t.cabinGroup.scale.z = s;
        if (t.seatsGroup) t.seatsGroup.scale.z = s;
        renderer.shadowMap.needsUpdate = true;
        if (k >= 1) {
          t.introStart = 0;
          if (t.cabinGroup) t.cabinGroup.scale.z = 1;
          if (t.seatsGroup) t.seatsGroup.scale.z = 1;
        }
      }

      if (t.flight) {
        const k = Math.min(1, (now - t.flight.t0) / (t.flight.dur || FLY_MS));
        const e = easeInOutCubic(k);
        camera.position.lerpVectors(t.flight.fromPos, t.flight.toPos, e);
        t.lastLookTarget.lerpVectors(t.flight.fromTgt, t.flight.toTgt, e);
        camera.fov = THREE.MathUtils.lerp(t.flight.fromFov, t.flight.toFov, e);
        camera.updateProjectionMatrix();
        camera.lookAt(t.lastLookTarget);
        if (t.flight.mid && k >= t.flight.mid.at) {
          const { run } = t.flight.mid;
          t.flight.mid = null;
          run();
        }
        if (k >= 1) {
          const done = t.flight.onDone;
          t.flight = null;
          done && done();
        }
      } else if (t.pov.active) {
        camera.position.set(
          t.pov.eye.x,
          t.pov.eye.y + Math.sin(now * 0.0013) * 0.01,
          t.pov.eye.z
        );
        const d = dirFromYawPitch(t.pov.yaw, t.pov.pitch);
        t.lastLookTarget.copy(camera.position).add(d);
        camera.lookAt(t.lastLookTarget);
      } else {
        const pos = orbitPos(t.orbit);
        if (pos.y < 0.5) pos.y = 0.5;
        camera.position.copy(pos);
        t.lastLookTarget.copy(t.orbit.target);
        camera.lookAt(t.orbit.target);
      }

      const mk = t.markerKeys;
      const lbl = markerLabelRef.current;
      if (mk.length && t.seatByKey.size) {
        if (now >= t.markerNextAt) {
          t.markerIdx = (t.markerIdx + 1) % mk.length;
          t.markerNextAt = now + 1600;
        }
        const seat = t.seatByKey.get(mk[t.markerIdx % mk.length]);
        if (seat) {
          seat.getWorldPosition(markerPos);
          const bob = Math.sin(now * 0.005) * 0.05;
          t.marker.position.set(markerPos.x, markerPos.y + 1.45 + bob, markerPos.z);
          t.marker.rotation.y = now * 0.0012;
          t.marker.visible = true;
          if (lbl) {
            markerPos.y += 1.8;
            markerPos.project(camera);
            if (markerPos.z < 1) {
              const u = seat.userData;
              lbl.textContent = `${u.num}${u.letter} · ${u.kind}  (${(t.markerIdx % mk.length) + 1}/${mk.length})`;
              lbl.style.display = 'block';
              lbl.style.left = `${(markerPos.x * 0.5 + 0.5) * mount.clientWidth}px`;
              lbl.style.top = `${(-markerPos.y * 0.5 + 0.5) * mount.clientHeight}px`;
            } else lbl.style.display = 'none';
          }
        }
      } else {
        t.marker.visible = false;
        if (lbl) lbl.style.display = 'none';
      }

      renderer.render(scene, camera);
      t.raf = requestAnimationFrame(animate);
    };
    T.current.raf = requestAnimationFrame(animate);

    return () => {
      const t = T.current;
      cancelAnimationFrame(t.raf);
      window.removeEventListener('resize', onResize);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      window.clearTimeout(titleTimer.current);
      sky.dispose();
      envRT.dispose(); // el mapa de entorno vive en su propio render target
      disposeThree(scene, renderer, [
        t.mats, t.seatTemplates, t.shutter, t.armTpl, t.blobTpl, t.marker, t.disposables, t.frameParts, t.winDepth,
      ]);
      mount.removeChild(renderer.domElement);
      T.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --------------------------------------------------------------------------
  // Estado visual del asiento (el reposacabezas conserva el color de zona)
  // --------------------------------------------------------------------------
  const applySeatState = useCallback((seatGroup) => {
    const t = T.current;
    if (!t) return;
    const key = seatGroup.userData.key;
    const state = seatStates.current.get(key) || null;
    const { zone: z } = seatGroup.userData;
    const buying = modeRef.current === 'buy' && !panelOpenRef.current;
    const taken = state === 'blocked' || t.soldSet.has(key) || t.occupiedSet.has(key);
    let override = null;
    let whole = false; // también cambia el reposacabezas
    if (wingViewRef.current) override = t.mats.heat[seatGroup.userData.heat || 0];
    else if (t.proposal.has(key)) override = t.mats.proposal;
    else if (t.mine.has(key)) { override = t.mats.hot; whole = true; }
    else if (t.hoverKey === key && !taken) { override = t.mats.hover; whole = true; }
    else if (buying && t.hoverZone === z) { override = t.mats.hot; whole = true; }
    else if (buying && t.stage === 'zone') {
      override = taken ? t.mats.taken : null;
      whole = taken;
    } else if (!buying && state === 'blocked') override = t.mats.blocked;
    else if (!buying && taken) override = t.mats.sold;
    else if (!buying && state === 'sel') override = t.mats.selMark;
    seatGroup.traverse((m) => {
      if (!m.isMesh) return;
      const level = levelOf(z);
      if (m.name === 'swap') m.material = override || t.mats.quilt[level];
      else if (m.name === 'trim') m.material = override || t.mats.plain[level];
      else if (m.name === 'hr') m.material = whole ? override : t.mats.zone[z];
    });
  }, []);

  // ---- minimapa ---------------------------------------------------------------
  const drawMinimap = useCallback(() => {
    const t = T.current;
    const cv = minimapRef.current;
    if (!t || !cv || !t.seatList.length) return;
    const { wide } = t.hull;
    const cssW = (narrowRef.current ? 224 : 252) + (wide ? 60 : 0);
    const pad = 8;
    const zMin = wide ? A380_HULL.nose : Z_FRONT - 4.4; // morro
    const zMax = wide ? A380_HULL.tail : t.cabin.zEnd + 6.2; // cola
    const len = zMax - zMin;
    const scale = (cssW - pad * 2) / len;
    const cssH = wide ? 24 * scale : Math.max(3.96 * scale + pad * 2 + 8, 9.6 * scale + 8);
    const dpr = 2;
    cv.width = cssW * dpr;
    cv.height = cssH * dpr;
    cv.style.width = `${cssW}px`;
    cv.style.height = `${cssH}px`;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);
    const zx = (z) => pad + (z - zMin) * scale;
    const xy = (x) => cssH / 2 + x * scale;
    if (wide) {
      // silueta del A380: alas, motores y estabilizadores se salen del recuadro
      const trace = (pts, s) => {
        ctx.beginPath();
        pts.forEach(([x, z]) => ctx.lineTo(zx(z), xy(s * x)));
        ctx.closePath();
      };
      ctx.fillStyle = 'rgba(255,255,255,.2)';
      for (const s of [-1, 1]) {
        for (const pts of [A380_PLAN.wing, A380_PLAN.stab, ...A380_PLAN.engines]) {
          trace(pts, s);
          ctx.fill();
        }
      }
      trace([...A380_PLAN.hull, ...A380_PLAN.hull.slice().reverse().map(([x, z]) => [-x, z])], 1);
      ctx.fillStyle = 'rgba(112,118,130,.95)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      const yT = cssH / 2 - 1.98 * scale;
      const yB = cssH / 2 + 1.98 * scale;
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 1.5;
      // tubo + morro redondeado + cono de cola
      ctx.beginPath();
      ctx.moveTo(zx(t.cabin.zEnd), yT);
      ctx.lineTo(zx(Z_FRONT), yT);
      ctx.quadraticCurveTo(zx(zMin), cssH / 2, zx(Z_FRONT), yB);
      ctx.lineTo(zx(t.cabin.zEnd), yB);
      ctx.quadraticCurveTo(zx(zMax) - 4, cssH / 2 + 2, zx(zMax), cssH / 2);
      ctx.quadraticCurveTo(zx(zMax) - 4, cssH / 2 - 2, zx(t.cabin.zEnd), yT);
      ctx.stroke();
      // parabrisas
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath();
      ctx.moveTo(zx(Z_FRONT - 2.2), cssH / 2 - 1.1 * scale);
      ctx.quadraticCurveTo(zx(Z_FRONT - 3.4), cssH / 2, zx(Z_FRONT - 2.2), cssH / 2 + 1.1 * scale);
      ctx.stroke();
      // estabilizadores de cola + deriva
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(zx(t.cabin.zEnd + 3.4), xy(s * 0.4));
        ctx.lineTo(zx(t.cabin.zEnd + 5.4), xy(s * 4.5));
        ctx.lineTo(zx(t.cabin.zEnd + 6.0), xy(s * 4.5));
        ctx.lineTo(zx(t.cabin.zEnd + 5.0), xy(s * 0.4));
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(zx(t.cabin.zEnd + 3.2), cssH / 2 - 1.5, 2.6 * scale, 3);
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      const wz = zx(t.wingZ.c);
      ctx.beginPath();
      ctx.moveTo(wz - t.wingZ.half * scale, 2);
      ctx.lineTo(wz + t.wingZ.half * scale + 8, 2);
      ctx.lineTo(wz + 2, cssH / 2 - 1.9 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(wz - t.wingZ.half * scale, cssH - 2);
      ctx.lineTo(wz + t.wingZ.half * scale + 8, cssH - 2);
      ctx.lineTo(wz + 2, cssH / 2 + 1.9 * scale);
      ctx.closePath();
      ctx.fill();
    }
    const dot = Math.max(2.4, scale * (wide ? 0.8 : 0.42));
    for (const s of t.seatList) {
      const st = seatStates.current.get(s.key);
      let c = ZONE_COLORS[s.zone];
      if (wingViewRef.current) {
        c = s.heat === 0 ? '#2f9e44' : s.heat === 1 ? '#e8a013' : '#d9480f';
      } else if (st === 'blocked') c = STATE_COLORS.blocked;
      else if (t.proposal.has(s.key)) c = STATE_COLORS.proposal;
      else if (t.soldSet.has(s.key) || t.occupiedSet.has(s.key)) c = STATE_COLORS.sold;
      else if (st === 'sel') c = STATE_COLORS.sel;
      ctx.fillStyle = c;
      ctx.fillRect(zx(s.pz) - dot / 2, xy(s.px) - dot / 2, dot, dot);
    }
    t.miniMap = { scale, pad, cssH, zMin };
  }, []);

  // el minimapa cambia de ancho entre móvil y escritorio
  useEffect(() => {
    drawMinimap();
  }, [isNarrow, drawMinimap]);

  const onMinimapClick = useCallback((e) => {
    const t = T.current;
    const cv = minimapRef.current;
    if (!t || !cv || !t.miniMap) return;
    const rect = cv.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const { scale, pad, cssH, zMin } = t.miniMap;
    let best = null;
    let bestD = 9e9;
    for (const s of t.seatList) {
      const x = pad + (s.pz - zMin) * scale;
      const y = cssH / 2 + s.px * scale;
      const d = Math.hypot(x - cx, y - cy);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (!best || bestD > 9) return;
    const seat = t.seatByKey.get(best.key);
    if (!seat) return;
    if (modeRef.current === 'pov' || t.pov.active) t.enterPovAt(seat);
    else {
      pushHistory();
      t.applyModeTo(seat);
    }
  }, [pushHistory]);

  const recount = useCallback(() => {
    const t = T.current;
    if (!t) return;
    let sel = 0, blocked = 0, sold = 0;
    const soldZ = {};
    const totZ = {};
    for (const s of t.seatList) {
      const st = seatStates.current.get(s.key);
      if (st === 'blocked') { blocked++; continue; }
      totZ[s.zone] = (totZ[s.zone] || 0) + 1;
      if (t.soldSet.has(s.key) || t.occupiedSet.has(s.key)) {
        sold++;
        soldZ[s.zone] = (soldZ[s.zone] || 0) + 1;
      }
      if (st === 'sel') sel++;
    }
    setCounts({ total: t.seatList.length, sel, blocked, sold, soldZ, totZ });
    drawMinimap();
  }, [drawMinimap]);

  useEffect(() => {
    wingViewRef.current = wingView;
    const t = T.current;
    if (!t || !t.seatsGroup) return;
    for (const seat of t.seatsGroup.children) applySeatState(seat);
    drawMinimap();
  }, [wingView, applySeatState, drawMinimap]);


  // --------------------------------------------------------------------------
  // Regeneración de la cabina
  // --------------------------------------------------------------------------
  useEffect(() => {
    const t = T.current;
    if (!t) return;
    const { scene, mats } = t;
    const { aircraft, pitch, occupancy } = params;
    const model = AIRCRAFT[aircraft] || AIRCRAFT.a320;

    // al cambiar de modelo, archivar el estado del anterior y cargar el suyo
    const prevAircraft = t.lastAircraft;
    const changed = prevAircraft !== aircraft;
    if (changed) {
      if (prevAircraft) {
        layoutsRef.current[prevAircraft] = {
          states: [...seatStates.current.entries()],
          sold: [...t.soldSet],
        };
      }
      const next = layoutsRef.current[aircraft] || {};
      seatStates.current = new Map(next.states || []);
      t.soldSet = new Set(next.sold || []);
      t.lastAircraft = aircraft;
      clearHistory();
    }

    for (const k of ['seatsGroup', 'cabinGroup']) {
      if (t[k]) { scene.remove(t[k]); t[k] = null; }
    }
    t.disposables.forEach((d) => d.dispose());
    t.disposables = [];
    t.proposal = new Set();
    t.markerKeys = [];
    setProposal(null);

    const seatsGroup = new THREE.Group();
    const cabinGroup = new THREE.Group();
    t.seatsGroup = seatsGroup;
    t.cabinGroup = cabinGroup;
    scene.add(seatsGroup, cabinGroup);
    t.seatList = [];
    t.seatByKey = new Map();
    t.rowMeta = new Map();
    t.occupiedSet = new Set();

    const mkGeo = (g) => { t.disposables.push(g); return g; };

    // ---- filas ----------------------------------------------------------------
    const armGeos = [];
    const blobGeos = [];
    const addSeat = (r, { num, zone, exit, idx, letter, kind, x, z }) => {
      const key = `${r}-${idx}`;
      const seat = t.seatTemplates[levelOf(zone)].clone();
      seat.position.set(x, 0, z);
      seat.userData = { isSeat: true, key, row: r, num, idx, letter, kind, zone, exit, heat: 0, score: 0 };
      seatsGroup.add(seat);
      t.seatByKey.set(key, seat);
      t.seatList.push({ key, row: r, num, idx, letter, kind, zone, exit, px: x, pz: z, score: 0, heat: 0 });
      if (hash01(`${r * 7919 + idx * 104729}·${key}·${idx * 31 + r}`) < occupancy / 100) t.occupiedSet.add(key);
      // mancha de oclusión bajo el asiento
      const blob = t.blobTpl.clone();
      blob.translate(x, 0.012, z + 0.03);
      blobGeos.push(blob);
    };

    if (model.wide) {
      A380_ROWS.forEach((row, r) => {
        t.rowMeta.set(r, { num: row.num, zone: row.zone, exit: false, z: row.z, idxs: row.seats.map((s) => s.idx) });
        for (const s of row.seats) addSeat(r, { ...s, num: row.num, zone: row.zone, exit: false });
      });
      const { zEnd, rIn, wing, winZ0, nose, tail } = A380_HULL;
      t.cabin = { len: zEnd - Z_FRONT, zEnd };
      t.wingZ = wing;
      t.hull = {
        wide: true, rIn, winZ0, mid: (nose + tail) / 2,
        map: 80, hero: 112, heroTall: 262, far: 190, shadow: 43,
      };
    } else {
      const maxNum = displayNum(model.rows - 1);
      const exitNums = new Set(model.exits);
      const zoneOf = (num) => {
        if (num === 1) return 'one';
        if (num >= 2 && num <= 4) return 'plus';
        if (exitNums.has(num)) return 'space';
        if (num <= 9 || num >= maxNum - 2) return 'front';
        return 'regular';
      };
      let z = 0;
      for (let r = 0; r < model.rows; r++) {
        const num = displayNum(r);
        const zone = zoneOf(num);
        const exit = exitNums.has(num);
        z += (zone === 'one' ? 1.6 : zone === 'plus' ? Math.max(pitch, 0.78) + 0.24 : pitch) + (exit ? 0.24 : 0);
        const idxs =
          zone === 'one' ? [0, 5] : zone === 'plus' ? [0, 2, 3, 5] : [0, 1, 2, 3, 4, 5];
        const xOf = (i) => (zone === 'one' ? ONE_X[i] : zone === 'plus' ? PLUS_X[i] : SEAT_X[i]);
        t.rowMeta.set(r, { num, zone, exit, z, idxs });
        for (const idx of idxs) {
          const x = xOf(idx);
          addSeat(r, {
            num, zone, exit, idx, x, z, letter: LETTERS[idx],
            kind: zone === 'one' ? 'ventanilla' : seatKind(x),
          });
        }
        // reposabrazos COMPARTIDOS: uno entre cada par de asientos del bloque
        // más los dos extremos (como en un avión real)
        if (levelOf(zone) !== 'eco') continue; // butacas y suites llevan los suyos
        for (const block of model.blocks) {
          const xs = block.map((i) => SEAT_X[i]);
          const arms = [xs[0] - 0.27];
          for (let k = 0; k < xs.length - 1; k++) arms.push((xs[k] + xs[k + 1]) / 2);
          arms.push(xs[xs.length - 1] + 0.27);
          for (const ax of arms) {
            const g = t.armTpl.clone();
            g.translate(ax, 0, z);
            armGeos.push(g);
          }
        }
      }
      const zEnd = z + 0.9;
      const len = zEnd - Z_FRONT;
      t.cabin = { len, zEnd };
      t.wingZ = { c: Z_FRONT + len * 0.44, half: 2.4 };
      t.hull = {
        wide: false, rIn: R_FUS, winZ0: Z_FRONT, mid: Z_FRONT + len / 2,
        map: len * 1.3, hero: len + 32, heroTall: 88, far: 100, shadow: 25,
      };
    }

    for (const s of t.seatList) {
      const fromWing = Math.abs(s.pz - t.wingZ.c);
      s.heat = fromWing < t.wingZ.half ? 2 : fromWing < t.wingZ.half + 1.6 ? 1 : 0;
      const zoneBonus = { one: -1.2, plus: -0.8, space: -0.6, first: -1.2 }[s.zone] || 0;
      s.score =
        s.row * 0.045 +
        (s.kind === 'centro' ? 0.65 : s.kind === 'pasillo' ? 0.18 : 0) +
        (s.letter === 'D' && model.wide ? 0.3 : 0) + // D y G llevan las mesas en medio; E y F van juntas
        zoneBonus;
      const g = t.seatByKey.get(s.key);
      g.userData.heat = s.heat;
      g.userData.score = s.score;
      applySeatState(g);
    }
    seatsGroup.updateMatrixWorld(true);
    // congela las matrices de las butacas pero deja vivo el nodo raíz para
    // poder animar la escala del grupo al cambiar de avión
    seatsGroup.traverse((o) => {
      if (o !== seatsGroup) o.matrixAutoUpdate = false;
    });

    // fusionar reposabrazos y manchas AO en un mesh cada uno (2 draw calls)
    if (armGeos.length) {
      const merged = mkGeo(BufferGeometryUtils.mergeBufferGeometries(armGeos, false));
      armGeos.forEach((g) => g.dispose());
      const arms = new THREE.Mesh(merged, mats.armrest);
      arms.castShadow = arms.receiveShadow = true;
      cabinGroup.add(arms);
    }
    if (blobGeos.length) {
      const merged = mkGeo(BufferGeometryUtils.mergeBufferGeometries(blobGeos, false));
      blobGeos.forEach((g) => g.dispose());
      cabinGroup.add(new THREE.Mesh(merged, mats.aoBlob));
    }

    t.winDepth.map = null;
    if (model.wide) buildA380({ t, group: cabinGroup, cutY: CUT_Y });
    else buildNarrowBody(t, cabinGroup, mkGeo);

    const sh = t.hull.shadow;
    t.sun.target.position.set(0, 0, t.hull.mid + 1);
    t.sun.target.updateMatrixWorld();
    Object.assign(t.sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: model.wide ? 1 : 10 });
    t.sun.shadow.camera.updateProjectionMatrix();
    t.renderer.shadowMap.needsUpdate = true;

    // animación al cambiar de avión: la cabina se estira hasta su nueva
    // longitud mientras la cámara vuela a encuadrarla
    if (changed) {
      t.introStart = performance.now();
      cabinGroup.scale.z = 0.86;
      seatsGroup.scale.z = 0.86;
      t.mine = new Set();
      if (prevAircraft) t.goHome();
      else t.go('intro', null, true);
    }

    recount();
  }, [params, applySeatState, recount]);

  // autoguardado: modelo, precios y el estado de cada avión sobreviven al F5
  useEffect(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const t = T.current;
      if (!t || !t.lastAircraft) return;
      writeStorage(STORAGE_KEY, {
        v: 2,
        params,
        prices,
        byAircraft: {
          ...layoutsRef.current,
          [t.lastAircraft]: {
            states: [...seatStates.current.entries()],
            sold: [...t.soldSet],
          },
        },
      });
    }, 400);
    return () => window.clearTimeout(saveTimer.current);
  }, [params, prices, counts]);

  const resetAll = () => {
    if (!window.confirm('¿Restablecer la cabina y borrar las ventas de todos los aviones?')) return;
    const t = T.current;
    layoutsRef.current = {};
    seatStates.current = new Map();
    if (t) {
      t.soldSet = new Set();
      t.mine = new Set();
      t.lastAircraft = null; // fuerza la recarga limpia del modelo actual
    }
    writeStorage(STORAGE_KEY, null);
    setPrices(DEFAULT_PRICES);
    setParams({ ...DEFAULT_PARAMS });
    showToast('Cabina restablecida');
  };

  // atajos: ⌘Z/⇧⌘Z, Esc, 1-3 modos, V vista, H vista general, M panel
  useKeys((e) => {
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = T.current;
    if (k === 'escape') {
      if (stage === 'seat') backToZone();
      else if (povUI && t) t.goHome();
      else if (stage === 'zone' && !panelOpen) t.goHome();
      else if (panelOpen) setPanelOpen(false);
      return;
    }
    if (povUI) return;
    if (stage === 'intro' || stage === 'end' || stage === 'fly') return;
    if (k === '1') setMode('sel');
    else if (k === '2') setMode('block');
    else if (k === '3') setMode('clear');
    else if (k === 'v') setMode((m) => (m === 'pov' ? 'buy' : 'pov'));
    else if (k === 'h' && t) t.goHome();
    else if (k === 'm') setPanelOpen((o) => !o);
  });

  // --------------------------------------------------------------------------
  // Compra: mejores N asientos contiguos (mismo bloque, sin cruzar pasillo)
  // --------------------------------------------------------------------------
  const priceOf = useCallback(
    (s) => (s.zone === 'regular' ? 0 : prices[s.zone] || 0),
    [prices]
  );

  // --------------------------------------------------------------------------
  // Recorrido de compra
  // --------------------------------------------------------------------------
  const openZone = (id) => {
    const t = T.current;
    if (!t) return;
    window.clearTimeout(titleTimer.current);
    setTitle({
      id: `${id}${Date.now()}`, label: ZONE_BUY[id].name,
      detail: `${ZONE_BUY[id].about}. ${priceText(id === 'regular' ? 0 : prices[id])}`,
    });
    titleTimer.current = window.setTimeout(() => setTitle(null), 1700);
    t.go('zone', id);
  };
  if (T.current) T.current.openZone = openZone;
  const backToZone = () => T.current && T.current.go('zone', T.current.zone);
  const bookPick = () => {
    const t = T.current;
    if (!t || !pick || t.soldSet.has(pick.key)) return;
    pushHistory();
    t.soldSet.add(pick.key);
    t.mine.add(pick.key);
    setPick({ ...pick, booked: true });
    applySeatState(t.seatByKey.get(pick.key));
    recount();
  };
  const freeIn = (id) => (counts.totZ[id] || 0) - (counts.soldZ[id] || 0);
  let upgradeTo = pick ? ZONE_BUY[pick.zone].upgrade : null;
  while (upgradeTo && !freeIn(upgradeTo)) upgradeTo = ZONE_BUY[upgradeTo].upgrade;

  const clearProposal = useCallback(() => {
    const t = T.current;
    if (!t) return;
    const old = [...t.proposal];
    t.proposal = new Set();
    t.markerKeys = [];
    for (const k of old) {
      const seat = t.seatByKey.get(k);
      if (seat) applySeatState(seat);
    }
    setProposal(null);
    drawMinimap();
  }, [applySeatState, drawMinimap]);

  // al entrar o salir de la gestión cambian los colores de los asientos
  useEffect(() => {
    const t = T.current;
    if (!t || !t.refreshSeats) return;
    t.hoverKey = null;
    t.hoverZone = null;
    if (!managing && t.proposal.size) clearProposal();
    if (t.pov.active || t.stage === 'fly') t.refreshSeats();
    else if (managing || t.stage === 'map') t.goHome();
    else t.refreshSeats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [managing, panelOpen]);

  const proposeSeats = useCallback(() => {
    const t = T.current;
    if (!t) return;
    clearProposal();
    const N = Math.min(maxTogether, buyN);
    const cheap = buyPref === 'cheap';
    const sellable = (s) => {
      const st = seatStates.current.get(s.key);
      if (st === 'blocked' || t.soldSet.has(s.key) || t.occupiedSet.has(s.key))
        return false;
      if (cheap && s.zone !== model.cheap.zone) return false;
      return true;
    };
    const byRow = new Map();
    for (const s of t.seatList) {
      if (!byRow.has(s.row)) byRow.set(s.row, []);
      byRow.get(s.row)[s.idx] = s;
    }
    let best = null;
    for (const [row, arr] of byRow) {
      for (const side of model.blocks) {
        const block = side.filter((i) => arr[i]); // parejas y suites tienen menos

        for (let b0 = 0; b0 + N <= block.length; b0++) {
          let ok = true;
          let sum = 0;
          const seats = [];
          for (let k = 0; k < N; k++) {
            const s = arr[block[b0 + k]];
            if (!s || !sellable(s)) { ok = false; break; }
            sum += s.score;
            seats.push(s);
          }
          if (!ok) continue;
          if (!best || sum < best.sum) best = { row, sum, seats };
        }
      }
    }
    if (!best) {
      setProposal({ keys: [], total: 0, label: 'No quedan asientos juntos con ese criterio' });
      return;
    }
    const keys = best.seats.map((s) => s.key);
    t.proposal = new Set(keys);
    t.markerKeys = keys;
    t.markerIdx = -1;
    t.markerNextAt = 0;
    for (const k of keys) {
      const seat = t.seatByKey.get(k);
      if (seat) applySeatState(seat);
    }
    const total = best.seats.reduce((a, s) => a + priceOf(s), 0);
    const names = best.seats.map((s) => `${s.num}${s.letter}`).join(', ');
    const zone = ZONE_LABELS[best.seats[0].zone];
    setProposal({ keys, total, label: `${names} · ${zone}` });
    drawMinimap();
  }, [model, maxTogether, buyN, buyPref, priceOf, applySeatState, clearProposal, drawMinimap]);

  const confirmProposal = useCallback(() => {
    const t = T.current;
    if (!t || !proposal || !proposal.keys.length) return;
    pushHistory();
    for (const k of proposal.keys) t.soldSet.add(k);
    t.proposal = new Set();
    t.markerKeys = [];
    for (const k of proposal.keys) {
      const seat = t.seatByKey.get(k);
      if (seat) applySeatState(seat);
    }
    showToast(`Venta confirmada · ${fmtEUR(proposal.total)}`);
    setProposal(null);
    recount();
  }, [proposal, applySeatState, recount, pushHistory, showToast]);

  // --------------------------------------------------------------------------
  // UI
  // --------------------------------------------------------------------------
  const libres = counts.total - counts.blocked - counts.sold;
  const zoneRevenue = (zc) =>
    (counts.soldZ[zc] || 0) * (zc === 'regular' ? 0 : prices[zc] || 0);
  const paidZones = model.zones.filter((zc) => zc !== 'regular').reverse();
  const revenue = paidZones.reduce((a, zc) => a + zoneRevenue(zc), 0);
  const potential = paidZones.reduce((a, zc) => a + (counts.totZ[zc] || 0) * (prices[zc] || 0), 0);

  return (
    <div style={{ position: 'fixed', inset: 0, userSelect: 'none' }}>
      <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />

      {!managing && (
        <PlaneFlow
          stage={stage}
          model={model.label}
          flight={model.flight}
          title={title}
          looking={looking}
          pick={pick && { ...pick, price: pick.zone === 'regular' ? 0 : prices[pick.zone] }}
          upgrade={upgradeTo && ZONE_BUY[upgradeTo].name}
          zones={model.zones.map((id) => ({
            id, label: ZONE_BUY[id].name, price: id === 'regular' ? 0 : prices[id],
            free: freeIn(id), active: stage === 'zone' && zone === id,
            onHover: (on) => {
              const t = T.current;
              if (t && t.stage === 'map') t.setHover(null, on ? id : null);
            },
          }))}
          onStart={() => T.current.go('map')}
          onZone={openZone}
          onBook={bookPick}
          onUpgrade={() => openZone(upgradeTo)}
          onAnother={backToZone}
          onFinish={() => T.current.go('end')}
        />
      )}
      <div ref={tipRef} className="pf-tip">
        <div><small /><b /><em /></div>
        <strong />
      </div>
      <div ref={markerLabelRef} style={ui.markerLabel} />

      {povUI && managing && (
        <div style={ui.povHintWrap(miniBox())}>
          <div style={ui.povHint}>
            Arrastra para mirar alrededor o toca otro asiento para cambiar
          </div>
        </div>
      )}

      {povUI && (
        <button style={ui.backBtn} onClick={() => (managing ? T.current.goHome() : backToZone())}>
          <Ic style={{ marginRight: 7 }}>{icons.back}</Ic>
          {managing ? 'Volver al plano' : 'Volver a la cabina'}
        </button>
      )}

      {!povUI && onExit && (
        <button
          className="t3d-fab"
          style={{ top: 14, left: 14 }}
          title="Menú principal"
          aria-label="Volver al menú principal"
          onClick={onExit}
        >
          <Ic size={18}>{icons.back}</Ic>
        </button>
      )}

      {!povUI && (managing || stage === 'zone') && (
        <button
          className="t3d-fab"
          style={managing ? { bottom: 16, left: 16 } : { top: 14, left: 66 }}
          title="Ver todo el avión"
          aria-label="Volver a la vista cenital"
          onClick={() => T.current && T.current.goHome()}
        >
          <Ic size={18}>{icons.home}</Ic>
        </button>
      )}

      {/* minimapa 2D: en móvil se pliega en un botón para no tapar la escena */}
      {managing && isNarrow && !panelOpen && (
        <button
          ref={miniBtnRef}
          className="t3d-fab"
          style={{ bottom: 16, left: povUI ? 16 : 68 }}
          title={miniOpen ? 'Ocultar plano' : 'Plano de asientos'}
          aria-label={miniOpen ? 'Ocultar plano de asientos' : 'Mostrar plano de asientos'}
          aria-expanded={miniOpen}
          onClick={() => setMiniOpen((o) => !o)}
        >
          <Ic size={18}>{miniOpen ? icons.x : icons.map}</Ic>
        </button>
      )}
      <canvas
        ref={minimapRef}
        onClick={onMinimapClick}
        role="img"
        aria-label="Plano de asientos: toca un asiento para marcarlo"
        style={{
          ...ui.minimap,
          ...(isNarrow ? { left: 16, bottom: 68 } : null),
          display: !managing || (isNarrow && (panelOpen || !miniOpen)) ? 'none' : 'block',
        }}
      />

      {!povUI && stage !== 'fly' && (
        <button
          className={`t3d-fab${panelOpen ? ' is-hidden' : ''}`}
          style={{ top: 14, right: 14 }}
          title="Gestionar la cabina"
          aria-label="Gestionar la cabina"
          aria-hidden={panelOpen}
          tabIndex={panelOpen ? -1 : 0}
          onClick={() => setPanelOpen(true)}
        >
          <Ic size={18}>{icons.menu}</Ic>
        </button>
      )}

      {/* barra de modos: la acción principal sobre la escena, siempre a mano */}
      <ToolBar
        label="Acción al tocar un asiento"
        hidden={!managing || povUI || (isNarrow && panelOpen)}
        offsetX={panelOpen && !isNarrow ? PANEL_OFFSET : 0}
        items={[
          { key: 'buy', label: 'Comprar', icon: icons.ticket, active: mode === 'buy', onClick: () => setMode('buy') },
          { key: 'sel', label: 'Seleccionar', icon: icons.check, active: mode === 'sel', shortcut: '1', onClick: () => setMode('sel') },
          { key: 'block', label: 'Bloquear', icon: icons.ban, active: mode === 'block', shortcut: '2', onClick: () => setMode('block') },
          { key: 'clear', label: 'Normal', icon: icons.eraser, active: mode === 'clear', shortcut: '3', onClick: () => setMode('clear') },
          { sep: true },
          { key: 'pov', label: 'Ver desde el asiento', icon: icons.eye, active: mode === 'pov', shortcut: 'V', onClick: () => setMode(mode === 'pov' ? 'buy' : 'pov') },
        ]}
      />

      {toast}

      {/* panel lateral estilo Apple, organizado por tareas */}
      <Panel
        open={panelOpen}
        sheet={isNarrow}
        accent="#409cff"
        label="Configuración de la cabina"
        onClose={() => setPanelOpen(false)}
        top={
          <>
            <PanelHeader
              eyebrow="Ticketing3D / Avión / Nº 02"
              title={`Cabina ${model.label}`}
              subtitle={model.subtitle}
              onClose={() => setPanelOpen(false)}
              actions={[
                { label: 'Deshacer', icon: icons.undo, onClick: undo, disabled: !hist.u, shortcut: '⌘Z' },
                { label: 'Rehacer', icon: icons.redo, onClick: redo, disabled: !hist.r, shortcut: '⇧⌘Z' },
              ]}
            />
            <div className="t3d-summary">
              <Stats
                items={[
                  { label: 'Libres', value: libres, color: STATE_COLORS.free },
                  { label: 'Selecc.', value: counts.sel, color: STATE_COLORS.sel },
                  { label: 'Bloq.', value: counts.blocked, color: STATE_COLORS.blocked },
                  { label: 'Vendidos', value: counts.sold, color: STATE_COLORS.sold },
                ]}
              />
            </div>
            <Tabs
              value={uiPref.tab}
              onChange={setTab}
              tabs={[
                { value: 'venta', label: 'Venta' },
                { value: 'cabina', label: 'Cabina' },
                { value: 'mas', label: 'Más' },
              ]}
            />
          </>
        }
      >
        {uiPref.tab === 'venta' && (
          <div className="t3d-tabpanel" key="venta">
            <Section
              label="Viajamos juntos"
              footnote={
                proposal && !proposal.keys.length
                  ? proposal.label
                  : 'Asientos contiguos en la misma fila, sin cruzar el pasillo.'
              }
            >
              <Row label="Pasajeros">
                <Stepper value={Math.min(buyN, maxTogether)} min={1} max={maxTogether} onChange={setBuyN} label="Número de pasajeros" />
              </Row>
              <div className="t3d-row">
                <div style={{ flex: 1 }}>
                  <Segmented
                    label="Criterio"
                    value={buyPref}
                    onChange={setBuyPref}
                    options={[
                      { value: 'best', label: 'Mejores asientos' },
                      { value: 'cheap', label: model.cheap.label },
                    ]}
                  />
                </div>
              </div>
              <RowButton onClick={proposeSeats}>
                <Ic>{icons.ticket}</Ic>
                Sugerir asientos
              </RowButton>
            </Section>
            {proposal && proposal.keys.length > 0 && (
              <ProposalCard
                title={proposal.label}
                detail={`${proposal.keys.length} ${proposal.keys.length === 1 ? 'pasajero' : 'pasajeros'}`}
                total={proposal.total}
                onConfirm={confirmProposal}
                onCancel={clearProposal}
              />
            )}

            <Section label="Ingresos">
              <Row label="Selección de asiento" detail={fmtEUR(revenue)} strong />
              <Row label="Avión lleno" detail={fmtEUR(potential)} />
            </Section>

            <Section
              label="Precios por zona"
              footnote={model.priceNote}
            >
              {paidZones.map((zc) => (
                <NumberRow
                  key={zc}
                  label={ZONE_LABELS[zc]}
                  dot={ZONE_COLORS[zc]}
                  value={prices[zc]}
                  onChange={(v) => setPrices((p) => ({ ...p, [zc]: v }))}
                />
              ))}
            </Section>
          </div>
        )}

        {uiPref.tab === 'cabina' && (
          <div className="t3d-tabpanel" key="cabina">
            <Section label="Avión" plain footnote="Cada modelo guarda sus propias selecciones y ventas.">
              <Segmented
                label="Modelo de avión"
                value={params.aircraft}
                onChange={(id2) => setParams((p) => ({ ...p, aircraft: id2 }))}
                options={Object.entries(AIRCRAFT).map(([id2, m2]) => ({ value: id2, label: m2.label }))}
              />
              {model.wide ? <WideFigure model={model} /> : <PlaneFigure model={model} />}
            </Section>
            {!model.wide && (
              <Section label="Distribución">
                <SliderRow
                  label="Pitch base"
                  value={params.pitch}
                  unit=" m"
                  min={0.71}
                  max={0.92}
                  step={0.01}
                  onChange={(v) => setParams((p) => ({ ...p, pitch: v }))}
                />
              </Section>
            )}
            <Section label="Simulación" footnote="Marca asientos como vendidos al azar para ver el avión con pasaje.">
              <SliderRow
                label="Ocupación"
                value={params.occupancy}
                unit="%"
                min={0}
                max={100}
                step={1}
                onChange={(v) => setParams((p) => ({ ...p, occupancy: v }))}
              />
            </Section>
          </div>
        )}

        {uiPref.tab === 'mas' && (
          <div className="t3d-tabpanel" key="mas">
            <Section label="Visualización" plain>
              <div className="t3d-tiles">
                <Tile icon={icons.wing} label="¿Me toca ala?" active={wingView} onClick={() => setWingView((v) => !v)} />
                <Tile icon={icons.trash} label="Restablecer" onClick={resetAll} />
              </div>
            </Section>
            <Section
              label="Atajos de teclado"
              footnote="Arrastra para orbitar, rueda o pellizco para el zoom. La vista superior es tu plano de asientos; arrastra sobre ellos para marcar varios."
            >
              <Row label="Seleccionar · Bloquear · Normal"><span className="t3d-kbd">1</span><span className="t3d-kbd">2</span><span className="t3d-kbd">3</span></Row>
              <Row label="Ver desde el asiento"><span className="t3d-kbd">V</span></Row>
              <Row label="Vista de cabina"><span className="t3d-kbd">H</span></Row>
              <Row label="Mostrar u ocultar el panel"><span className="t3d-kbd">M</span></Row>
              <Row label="Deshacer · Rehacer"><span className="t3d-kbd">⌘Z</span><span className="t3d-kbd">⇧⌘Z</span></Row>
              <Row label="Cerrar · salir de la vista"><span className="t3d-kbd">Esc</span></Row>
            </Section>
          </div>
        )}
      </Panel>
    </div>
  );
}

// ----------------------------------------------------------------------------
// Avión de un pasillo (A319, A320 y A321): cabina, casco, alas y cola
// ----------------------------------------------------------------------------
function buildNarrowBody(t, cabinGroup, mkGeo) {
  const { mats, unitBox, unitPlane } = t;
  const { len, zEnd } = t.cabin;
  const wingC = t.wingZ.c;

  // ---- cabina ---------------------------------------------------------------
  // forro interior (visto por dentro) y casco exterior pintado, ambos con
  // las ventanillas recortadas y cortados a la altura CUT_Y
  const fusGeo = mkGeo(new THREE.CylinderGeometry(R_FUS, R_FUS, len, 64, 1, true));
  fusGeo.rotateX(Math.PI / 2);
  t.winAlpha.repeat.set(1, len / WIN_EVERY);
  mats.floor.map.repeat.set(4, Math.round(len));
  // con map + alphaMap el material usa la transformación UV del map
  t.livery.repeat.set(1, len / WIN_EVERY);
  t.linerTex.repeat.set(1, len / WIN_EVERY);
  const fus = new THREE.Mesh(fusGeo, mats.liner);
  fus.position.set(0, YC, Z_FRONT + len / 2);
  fus.receiveShadow = true;
  cabinGroup.add(fus);
  const shellGeo = mkGeo(new THREE.CylinderGeometry(R_OUT, R_OUT, len, 64, 1, true));
  shellGeo.rotateX(Math.PI / 2);
  const shell = new THREE.Mesh(shellGeo, mats.shell);
  shell.position.copy(fus.position);
  shell.castShadow = true;
  shell.customDepthMaterial = t.winDepth; // el sol entra por las ventanillas
  cabinGroup.add(shell);
  for (const sx of [-1, 1]) {
    const tint = new THREE.Mesh(unitPlane, mats.winTint);
    tint.scale.set(len, 0.56, 1);
    tint.rotation.y = (sx * Math.PI) / 2; // mira hacia fuera
    // entre forro y casco en toda su altura (el casco es curvo: más fuera
    // asomaría por el borde inferior)
    tint.position.set(sx * (R_OUT - 0.08), WIN_Y, Z_FRONT + len / 2);
    cabinGroup.add(tint);
  }
  // marcos modelados de las ventanillas (una llamada de dibujo por pieza)
  {
    const n = Math.floor(len / WIN_EVERY);
    const dummy = new THREE.Object3D();
    t.frameParts.forEach((geo) => {
      const inst = new THREE.InstancedMesh(geo, mats.frame, n * 2);
      for (let i = 0; i < n * 2; i++) {
        const sx = i < n ? -1 : 1;
        const wz = Z_FRONT + ((i % n) + 0.5) * WIN_EVERY;
        dummy.position.set(sx * (R_FUS - 0.012), WIN_Y, wz);
        dummy.lookAt(0, YC, wz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      cabinGroup.add(inst);
      t.disposables.push(inst);
    });
  }
  // canto del corte: tapa el grosor entre forro y casco en ambos costados
  {
    const dy = CUT_Y - YC;
    const xi = Math.sqrt(R_FUS * R_FUS - dy * dy);
    const xo = Math.sqrt(R_OUT * R_OUT - dy * dy);
    t.rims = [];
    for (const sx of [-1, 1]) {
      const rim = new THREE.Mesh(unitBox, mats.rim);
      rim.scale.set(xo - xi + 0.01, 0.025, len);
      rim.position.set(sx * (xi + xo) / 2, CUT_Y - 0.0125, Z_FRONT + len / 2);
      rim.visible = t.cutPlane.constant < CUT_Y + 0.05;
      cabinGroup.add(rim);
      t.rims.push(rim);
    }
  }

  for (const sx of [-1, 1]) {
    const strip = new THREE.Mesh(unitPlane, mats.glass);
    strip.scale.set(len, 0.72, 1);
    strip.rotation.y = (sx * -Math.PI) / 2;
    strip.rotation.z = sx * -0.09;
    strip.position.set(sx * (R_FUS - 0.06), WIN_Y, Z_FRONT + len / 2);
    cabinGroup.add(strip);
  }

  const floor = new THREE.Mesh(unitBox, mats.floor);
  floor.scale.set(3.96, 0.1, len);
  floor.position.set(0, -0.05, Z_FRONT + len / 2);
  floor.receiveShadow = true;
  cabinGroup.add(floor);
  const aisle = new THREE.Mesh(unitBox, mats.aisle);
  aisle.scale.set(0.56, 0.02, len);
  aisle.position.set(0, 0.012, Z_FRONT + len / 2);
  aisle.receiveShadow = true;
  cabinGroup.add(aisle);

  // mamparas entre clases, y cocina y aseo junto a la puerta delantera
  const block = (sx, sy, sz, x, y, zz, mat = mats.bulkhead) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, zz);
    m.castShadow = m.receiveShadow = true;
    cabinGroup.add(m);
  };
  for (const meta of t.rowMeta.values()) {
    if (meta.num !== 4) continue;
    for (const sx of [-1, 1]) {
      block(1.66, 1.5, 0.04, sx * 1.21, 0.75, meta.z + 0.5, mats.wood);
      block(1.7, 0.03, 0.055, sx * 1.21, 1.51, meta.z + 0.5, mats.shellWhite);
    }
  }
  for (const sx of [-1, 1]) {
    block(1.5, 1.6, 0.05, sx * 1.25, 0.8, -0.38);
    block(0.05, 1.6, 1.1, sx * 0.52, 0.8, -0.95);
  }
  block(1.2, 1.0, 0.5, 1.3, 0.5, -1.2, mats.steel);
  block(0.42, 0.45, 0.42, -1.3, 0.23, -1.1);
  block(0.6, 0.85, 0.32, -1.6, 0.42, -0.6, mats.steel);

  // Space Plus: consola compartida y separador entre cada pareja
  const soft = (sx, sy, sz, rad, mat, x, y, zz) => {
    const m = new THREE.Mesh(mkGeo(new RoundedBoxGeometry(sx, sy, sz, 3, rad)), mat);
    m.position.set(x, y, zz);
    m.castShadow = m.receiveShadow = true;
    cabinGroup.add(m);
    return m;
  };
  // Space One: suite cerrada por paneles de nogal con persiana y dorados
  const shutter = (x, y, zz, face) => {
    for (const [geo, mat, off] of [[t.shutter.frame, mats.gold, 0.002], [t.shutter.pane, mats.pleats, 0.005]]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x + face * off, y, zz);
      m.rotation.y = (face * Math.PI) / 2;
      m.receiveShadow = true;
      cabinGroup.add(m);
    }
  };
  for (const meta of t.rowMeta.values()) {
    for (const sx of [-1, 1]) {
      if (meta.zone === 'plus') {
        const cx = sx * 1.115;
        soft(0.1, 0.5, 0.52, 0.025, mats.shellWhite, cx, 0.36, meta.z + 0.02);
        soft(0.13, 0.03, 0.54, 0.012, mats.armrest, cx, 0.615, meta.z + 0.02);
        soft(0.035, 0.66, 0.42, 0.016, mats.shellWhite, cx, 0.93, meta.z + 0.21);
        soft(0.045, 0.025, 0.44, 0.01, mats.armrest, cx, 1.265, meta.z + 0.21);
        soft(0.012, 0.1, 0.09, 0.004, mats.gold, cx - sx * 0.052, 0.5, meta.z - 0.12);
      }
      if (meta.zone !== 'one') continue;
      const zc = meta.z;
      const ax = sx * 0.46; // línea de pasillo
      // fijo trasero y puerta delantera, con el hueco de entrada entre ambos
      for (const [z0, z1] of [[-0.12, 0.44], [-1.08, -0.6]]) {
        const zm = zc + (z0 + z1) / 2;
        soft(0.05, 1.32, z1 - z0, 0.02, mats.wood, ax, 0.68, zm);
        soft(0.075, 0.06, z1 - z0 + 0.02, 0.025, mats.seatShell, ax, 1.36, zm);
        soft(0.062, 0.022, z1 - z0 + 0.01, 0.006, mats.gold, ax, 1.32, zm);
        soft(0.062, 0.03, z1 - z0 + 0.01, 0.006, mats.gold, ax, 0.04, zm);
        for (const f of [-1, 1]) shutter(ax + f * 0.026, 0.85, zm, f);
      }
      // respaldo de la suite y frente con pantalla
      soft(1.5, 1.3, 0.06, 0.025, mats.seatShell, sx * 1.22, 0.65, zc + 0.47);
      soft(1.5, 0.02, 0.07, 0.006, mats.gold, sx * 1.22, 1.3, zc + 0.47);
      soft(1.5, 1.12, 0.05, 0.02, mats.wood, sx * 1.22, 0.56, zc - 1.1);
      soft(1.5, 0.022, 0.062, 0.006, mats.gold, sx * 1.22, 1.12, zc - 1.1);
      soft(0.66, 0.4, 0.02, 0.008, mats.screen, sx * 1.02, 0.84, zc - 1.068);
      // aparador de nogal bajo la ventanilla, con bandeja
      soft(0.4, 0.56, 1.46, 0.02, mats.wood, sx * 1.75, 0.29, zc - 0.32);
      soft(0.018, 0.022, 1.46, 0.006, mats.gold, sx * 1.553, 0.565, zc - 0.32);
      soft(0.24, 0.02, 0.34, 0.008, mats.gold, sx * 1.76, 0.575, zc - 0.72);
      soft(0.2, 0.022, 0.3, 0.008, mats.screen, sx * 1.76, 0.578, zc - 0.72);
      for (let i = 0; i < 4; i++) {
        soft(0.05, 0.1, 0.05, 0.02, i % 2 ? mats.shellWhite : mats.gold, sx * (1.72 + (i % 2) * 0.08), 0.63, zc - 0.82 + i * 0.065);
      }
      // luz de cortesía a ras de suelo
      soft(0.012, 0.02, 0.3, 0.004, mats.glow, ax - sx * 0.032, 0.09, zc + 0.16);
    }
  }

  // oclusión en la junta suelo-pared (degradado oscuro que sube por la pared)
  for (const sx of [-1, 1]) {
    const ao = new THREE.Mesh(unitPlane, mats.aoWall);
    ao.scale.set(len, 0.55, 1);
    ao.rotation.y = (sx * -Math.PI) / 2;
    ao.position.set(sx * 2.3, 0.28, Z_FRONT + len / 2);
    cabinGroup.add(ao);
  }

  for (const sx of [-1, 1]) {
    // maletero: panel horizontal mirando hacia abajo (visible desde dentro,
    // invisible en la vista cenital para no tapar el plano de asientos)
    const bin = new THREE.Mesh(unitPlane, mats.bin);
    bin.scale.set(0.85, len, 1);
    bin.rotation.x = Math.PI / 2; // horizontal, boca abajo, largo según Z
    bin.position.set(sx * 1.25, 2.08, Z_FRONT + len / 2);
    cabinGroup.add(bin);
    const strip = new THREE.Mesh(unitBox, mats.lightStrip);
    strip.scale.set(0.06, 0.03, len - 1);
    strip.position.set(sx * 0.78, 2.42, Z_FRONT + len / 2);
    cabinGroup.add(strip);
  }

  const bhGeoF = mkGeo(new THREE.CircleGeometry(R_OUT, 56));
  const bhF = new THREE.Mesh(bhGeoF, mats.bulkhead);
  bhF.position.set(0, YC, Z_FRONT);
  cabinGroup.add(bhF);
  const bhGeoB = mkGeo(new THREE.CircleGeometry(R_OUT, 56));
  const bhB = new THREE.Mesh(bhGeoB, mats.bulkhead);
  bhB.position.set(0, YC, zEnd);
  bhB.rotation.y = Math.PI;
  cabinGroup.add(bhB);

  for (const [, meta] of t.rowMeta) {
    if (!meta.exit) continue;
    for (const sx of [-1, 1]) {
      const sign = new THREE.Mesh(unitPlane, mats.exit);
      sign.scale.set(0.42, 0.16, 1);
      sign.rotation.y = (sx * -Math.PI) / 2;
      sign.position.set(sx * (R_FUS - 0.12), 2.0, meta.z);
      cabinGroup.add(sign);
    }
  }

  // ---- exterior en 3D: alas, motores, morro y cola ----------------------------
  // desplaza en Y cada vértice según su posición t ∈ [0,1] a lo largo de la pieza
  const bendY = (geo, len2, dir, fn) => {
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const tt = THREE.MathUtils.clamp((dir * pos.getZ(i)) / len2, 0, 1);
      pos.setY(i, pos.getY(i) + fn(tt));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };

  // morro: ojiva con el eje caído hacia la punta y parabrisas oscuro
  const L_NOSE = 4.8;
  const noseR = (tt) => R_OUT * Math.sqrt(Math.max(0, 1 - Math.pow(tt, 2.2)));
  const noseDroop = (tt) => -0.6 * tt * tt;
  const nosePts = [];
  for (let i = 0; i <= 28; i++) {
    const tt = i / 28;
    nosePts.push(new THREE.Vector2(Math.max(0.002, noseR(tt)), tt * L_NOSE));
  }
  const noseGeo = mkGeo(new THREE.LatheGeometry(nosePts, 56));
  noseGeo.rotateX(-Math.PI / 2); // +y → -z: la punta mira hacia delante
  bendY(noseGeo, L_NOSE, -1, noseDroop);
  const nose = new THREE.Mesh(noseGeo, mats.paint);
  nose.position.set(0, YC, Z_FRONT);
  cabinGroup.add(nose);
  // parabrisas: cuatro paneles sobre la banda superior del morro
  const wsPts = [];
  for (let i = 0; i <= 6; i++) {
    const tt = 0.5 + (i / 6) * 0.15;
    wsPts.push(new THREE.Vector2(noseR(tt) + 0.012, tt * L_NOSE));
  }
  for (const [ph0, ph1] of [[-1.0, -0.56], [-0.5, -0.03], [0.03, 0.5], [0.56, 1.0]]) {
    const g2 = mkGeo(new THREE.LatheGeometry(wsPts, 8, ph0, ph1 - ph0));
    g2.rotateX(-Math.PI / 2);
    bendY(g2, L_NOSE, -1, noseDroop);
    const pane = new THREE.Mesh(g2, mats.cockpit);
    pane.position.set(0, YC, Z_FRONT);
    cabinGroup.add(pane);
  }

  // cono de cola: el eje sube a medida que se estrecha (la panza se recoge)
  const L_TAIL = 6.8;
  const tailR = (tt) => R_OUT * (1 - 0.84 * Math.pow(tt, 1.5));
  const tailRise = (tt) => (R_OUT - tailR(tt)) * 0.82;
  const tailPts = [];
  for (let i = 0; i <= 24; i++) {
    const tt = i / 24;
    tailPts.push(new THREE.Vector2(tailR(tt), tt * L_TAIL));
  }
  const tailGeo = mkGeo(new THREE.LatheGeometry(tailPts, 56));
  tailGeo.rotateX(Math.PI / 2); // +y → +z: hacia atrás
  bendY(tailGeo, L_TAIL, 1, tailRise);
  const tail = new THREE.Mesh(tailGeo, mats.paint);
  tail.position.set(0, YC, zEnd);
  cabinGroup.add(tail);
  const apuGeo = mkGeo(new THREE.CircleGeometry(tailR(1), 24));
  const apu = new THREE.Mesh(apuGeo, mats.fan);
  apu.position.set(0, YC + tailRise(1), zEnd + L_TAIL);
  cabinGroup.add(apu);

  // deriva: trapecio en flecha con cantos redondeados, en el color de la librea
  const finShape = new THREE.Shape();
  finShape.moveTo(1.2, 0);
  finShape.lineTo(4.6, 4.5);
  finShape.lineTo(6.1, 4.5);
  finShape.lineTo(6.0, 0);
  finShape.closePath();
  const finGeo = mkGeo(new THREE.ExtrudeGeometry(finShape, {
    depth: 0.24, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2,
  }));
  finGeo.rotateY(-Math.PI / 2); // x de la forma → z del avión
  finGeo.translate(0.12, 0, 0);
  const fin = new THREE.Mesh(finGeo, mats.tailPaint);
  fin.position.set(0, YC + 1.95, zEnd);
  cabinGroup.add(fin);

  // estabilizadores horizontales
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0, 3.0);
  stabShape.lineTo(4.6, 4.9);
  stabShape.lineTo(4.6, 5.7);
  stabShape.lineTo(0, 5.3);
  stabShape.closePath();
  const stabGeo = mkGeo(new THREE.ExtrudeGeometry(stabShape, {
    depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2,
  }));
  stabGeo.rotateX(Math.PI / 2); // y de la forma → z; grosor hacia abajo
  stabGeo.translate(0, 0.06, 0);

  // ala: trapecio en flecha que se afina hacia la punta, con winglet
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -2.9); // raíz, borde de ataque
  wingShape.lineTo(14.5, 4.6); // punta, borde de ataque
  wingShape.lineTo(14.5, 5.9); // punta, borde de fuga
  wingShape.lineTo(4.6, 3.0); // quiebro
  wingShape.lineTo(0, 2.7); // raíz, borde de fuga
  wingShape.closePath();
  const wingGeo = mkGeo(new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.24, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2,
  }));
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.translate(0, 0.12, 0);
  {
    const pos = wingGeo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const k = 1 - 0.62 * THREE.MathUtils.clamp(pos.getX(i) / 14.5, 0, 1);
      pos.setY(i, pos.getY(i) * k);
    }
    wingGeo.computeVertexNormals();
  }
  const wlShape = new THREE.Shape();
  wlShape.moveTo(0, 0);
  wlShape.lineTo(1.1, 0);
  wlShape.lineTo(1.05, 1.15);
  wlShape.lineTo(0.72, 1.15);
  wlShape.closePath();
  const wlGeo = mkGeo(new THREE.ExtrudeGeometry(wlShape, {
    depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1,
  }));
  wlGeo.rotateY(-Math.PI / 2);
  wlGeo.translate(0.03, 0, 0);

  // motor: góndola torneada con fan, cono de admisión y tobera
  const nacPts = [
    [0.6, 0], [0.7, 0.08], [0.75, 0.35], [0.74, 1.5], [0.65, 2.2], [0.5, 2.55],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const nacGeo = mkGeo(new THREE.LatheGeometry(nacPts, 36));
  nacGeo.rotateX(Math.PI / 2);
  const fanGeo = mkGeo(new THREE.CircleGeometry(0.62, 32));
  fanGeo.rotateY(Math.PI);
  const spinGeo = mkGeo(new THREE.ConeGeometry(0.17, 0.42, 20));
  spinGeo.rotateX(-Math.PI / 2);
  const podGeo = mkGeo(new THREE.SphereGeometry(1, 14, 10));
  podGeo.scale(0.13, 0.13, 0.85);
  const nozGeo = mkGeo(new THREE.ConeGeometry(0.34, 0.75, 24));
  nozGeo.rotateX(Math.PI / 2);

  // cada lado es un grupo; el izquierdo es el derecho con escala -1 en X
  // (three invierte la orientación de caras con determinante negativo)
  for (const sx of [-1, 1]) {
    const side = new THREE.Group();
    side.scale.x = sx;

    const wing = new THREE.Mesh(wingGeo, mats.wing);
    // raíz entre forro y casco: con el biselado (5 cm) a x=2,35 asomaba
    // dentro de la cabina a la altura de la ventanilla
    wing.position.set(2.45, 0.75, wingC);
    wing.rotation.z = 0.05; // diedro
    side.add(wing);
    const winglet = new THREE.Mesh(wlGeo, mats.tailPaint);
    winglet.position.set(14.45, 0.02, 4.75);
    winglet.rotation.z = -0.22; // inclinado hacia fuera
    wing.add(winglet);
    wing.castShadow = wing.receiveShadow = true;
    // juntas de flaps y alerones, y carenados de los raíles
    for (const [x0, z0, x1, z1] of [
      [0.3, 1.5, 4.6, 1.95], [4.7, 1.95, 10.2, 3.75], [10.4, 3.85, 13.8, 4.95],
      [0.6, -1.9, 14.2, 5.0], [4.65, 1.95, 4.62, 3.0], [10.3, 3.8, 10.25, 4.65],
    ]) {
      const seam = new THREE.Mesh(unitBox, mats.seam);
      const L = Math.hypot(x1 - x0, z1 - z0);
      const xm = (x0 + x1) / 2;
      seam.scale.set(L, 0.006, 0.028);
      seam.position.set(xm, 0.17 * (1 - (0.62 * xm) / 14.5) + 0.002, (z0 + z1) / 2);
      seam.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      wing.add(seam);
    }
    for (const [x, zz] of [[3.4, 2.4], [6.6, 3.1], [9.4, 3.95]]) {
      const pod = new THREE.Mesh(podGeo, mats.flap);
      pod.position.set(x, -0.1, zz);
      wing.add(pod);
    }

    const eng = new THREE.Group();
    eng.position.set(5.2, -0.5, wingC - 3.3);
    eng.scale.setScalar(1.35);
    eng.add(new THREE.Mesh(nacGeo, mats.paint));
    const fanM = new THREE.Mesh(fanGeo, mats.fan);
    fanM.position.z = 0.28;
    eng.add(fanM);
    const spin = new THREE.Mesh(spinGeo, mats.engine);
    spin.position.z = 0.12;
    eng.add(spin);
    const noz = new THREE.Mesh(nozGeo, mats.fan);
    noz.position.z = 2.85;
    eng.add(noz);
    side.add(eng);
    const pylon = new THREE.Mesh(unitBox, mats.paint);
    pylon.scale.set(0.2, 0.5, 2.6);
    pylon.position.set(5.2, 0.62, wingC - 1.3);
    side.add(pylon);

    const stab = new THREE.Mesh(stabGeo, mats.paint);
    stab.position.set(0.3, YC + 0.95, zEnd);
    side.add(stab);

    cabinGroup.add(side);
  }

  for (const o of cabinGroup.children) {
    if (o.isMesh && (o.material === mats.paint || o.material === mats.tailPaint)) o.castShadow = true;
  }
}

// ----------------------------------------------------------------------------
// estilos (drawer glassmorphism, acento azul #3b82f6)
// ----------------------------------------------------------------------------
// figura técnica: planta acotada del avión (largo real; envergadura 35,8 m)
function PlaneFigure({ model }) {
  const W = 260;
  const H = 132;
  const k = 3.5; // px por metro
  const L = model.lengthM;
  const x0 = (W - L * k) / 2;
  const X = (m) => (x0 + m * k).toFixed(1);
  const Y = (m) => (H / 2 + m * k).toFixed(1);
  const r = 1.98;
  // semiancho del fuselaje a lo largo (morro redondeado, cono de cola)
  const half = (x) => (x < L - 7.5 ? r : r - ((x - (L - 7.5)) / 7.1) * (r - 0.45));
  const fus =
    `M${X(0)} ${Y(0)}C${X(0.3)} ${Y(-1.3)} ${X(2)} ${Y(-r)} ${X(4.6)} ${Y(-r)}` +
    `L${X(L - 7.5)} ${Y(-r)}L${X(L - 0.4)} ${Y(-0.45)}L${X(L)} ${Y(0)}L${X(L - 0.4)} ${Y(0.45)}` +
    `L${X(L - 7.5)} ${Y(r)}L${X(4.6)} ${Y(r)}C${X(2)} ${Y(r)} ${X(0.3)} ${Y(1.3)} ${X(0)} ${Y(0)}Z`;
  const xr = 0.37 * L - 0.5; // borde de ataque en la raíz del ala
  const xs = L - 6.8; // estabilizador
  const sides = [-1, 1];
  const ticks = [];
  for (let i = 0; i < model.rows; i++) {
    const x = 6.2 + ((L - 15.7) * i) / Math.max(1, model.rows - 1);
    ticks.push(`M${X(x)} ${Y(-1.5)}V${Y(-0.4)}M${X(x)} ${Y(0.4)}V${Y(1.5)}`);
  }
  return (
    <Figure
      fig={`Fig. 02 — ${model.label} en planta`}
      scale="Esc. 1:500"
      h={H}
      x0={Number(X(0))}
      x1={Number(X(L))}
      dim={`${L.toFixed(2).replace('.', ',')} M`}
    >
      <path className="t3d-fig-axis" d={`M${X(-1.5)} ${H / 2}H${X(L + 1.5)}`} />
      {sides.map((s) => (
        <g key={s}>
          <path
            className="t3d-fig-ink"
            d={`M${X(xr)} ${Y(s * r)}L${X(xr + 7.4)} ${Y(s * 17.9)}L${X(xr + 9)} ${Y(s * 17.9)}L${X(xr + 6.2)} ${Y(s * r)}Z`}
          />
          <path className="t3d-fig-thin" d={`M${X(xr + 1.4)} ${Y(s * r)}L${X(xr + 8)} ${Y(s * 16.4)}`} />
          <rect
            className="t3d-fig-ink"
            x={X(xr - 2.6)}
            y={Y(s * 5.75 - 1.05)}
            width={4.2 * k}
            height={2.1 * k}
            rx={0.9 * k}
          />
          <path
            className="t3d-fig-ink"
            d={`M${X(xs)} ${Y(s * half(xs))}L${X(xs + 3.5)} ${Y(s * 6.3)}L${X(xs + 4.8)} ${Y(s * 6.3)}L${X(L - 2)} ${Y(s * half(L - 2))}Z`}
          />
        </g>
      ))}
      <path className="t3d-fig-ink" d={fus} />
      <path className="t3d-fig-thin" d={ticks.join('')} />
    </Figure>
  );
}

// planta acotada del A380, con la misma silueta que el minimapa
function WideFigure({ model }) {
  const W = 260;
  const H = 214;
  const k = 2.5; // px por metro
  const L = model.lengthM;
  const { nose, tail } = A380_HULL;
  const x0 = (W - L * k) / 2;
  const X = (z) => (x0 + ((z - nose) / (tail - nose)) * L * k).toFixed(1);
  const Y = (x) => (H / 2 + x * k).toFixed(1);
  const path = (pts, s) => `M${pts.map(([x, z]) => `${X(z)} ${Y(s * x)}`).join('L')}Z`;
  const { hull } = A380_PLAN;
  return (
    <Figure
      fig={`Fig. 02 — ${model.label}, cubierta superior`}
      scale="Esc. 1:700"
      h={H}
      x0={x0}
      x1={x0 + L * k}
      dim={`${L.toFixed(2).replace('.', ',')} M`}
    >
      <path className="t3d-fig-axis" d={`M${x0 - 5} ${H / 2}H${x0 + L * k + 5}`} />
      {[-1, 1].map((s) => (
        <g key={s}>
          {[...A380_PLAN.engines, A380_PLAN.wing, A380_PLAN.stab].map((pts, i) => (
            <path key={i} className="t3d-fig-ink" d={path(pts, s)} />
          ))}
        </g>
      ))}
      <path className="t3d-fig-ink" d={path([...hull, ...hull.slice().reverse().map(([x, z]) => [-x, z])], 1)} />
      <path
        className="t3d-fig-thin"
        d={A380_ROWS.flatMap((r) => r.seats.map((s) => `M${X(s.z)} ${Y(s.x - 0.3)}V${Y(s.x + 0.3)}`)).join('')}
      />
    </Figure>
  );
}

const ui = {
  minimap: {
    position: 'absolute',
    bottom: 16,
    left: 72,
    borderRadius: 14,
    border: '0.5px solid rgba(255,255,255,.16)',
    background: 'rgba(30,30,32,.5)',
    backdropFilter: 'blur(30px) saturate(180%)',
    WebkitBackdropFilter: 'blur(30px) saturate(180%)',
    cursor: 'pointer',
    boxShadow: '0 10px 40px rgba(0,0,0,.35)',
  },
  // franja inferior para el aviso: centrada, pero sin pisar el minimapa
  povHintWrap: ({ right, above }) => {
    // si a la derecha del minimapa no caben ~240px, el aviso sube por encima
    const stack = right && typeof window !== 'undefined' && window.innerWidth - right < 240;
    return {
      position: 'absolute',
      bottom: stack ? above + 10 : 22,
      left: stack ? 16 : `max(${right + 14}px, calc(50% - 280px))`,
      right: stack ? 16 : 'max(16px, calc(50% - 280px))',
      display: 'flex',
      justifyContent: 'center',
      pointerEvents: 'none',
    };
  },
  povHint: {
    WebkitBackdropFilter: 'blur(30px) saturate(180%)',
    background: 'rgba(30,30,32,.62)',
    backdropFilter: 'blur(30px) saturate(180%)',
    border: '1px solid rgba(255,255,255,.2)',
    borderRadius: 18,
    padding: '8px 18px',
    color: '#fff',
    fontSize: 12.5,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif",
    textAlign: 'center',
    lineHeight: 1.4,
  },
  backBtn: {
    position: 'absolute',
    zIndex: 12,
    top: 14,
    left: 14,
    height: 42,
    padding: '0 18px 0 14px',
    borderRadius: 999,
    border: 0,
    background: 'rgba(20,22,28,.86)',
    color: '#fff',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: "'Albert Sans', system-ui, sans-serif",
    display: 'flex',
    whiteSpace: 'nowrap',
    alignItems: 'center',
  },
  markerLabel: {
    position: 'absolute',
    display: 'none',
    transform: 'translate(-50%, -115%)',
    pointerEvents: 'none',
    background: 'rgba(6,26,18,.92)',
    border: '1px solid rgba(52,211,153,.6)',
    borderRadius: 999,
    padding: '6px 14px',
    color: '#a7f3d0',
    fontSize: 12.5,
    fontWeight: 600,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif",
    whiteSpace: 'nowrap',
    zIndex: 9,
  },
};
