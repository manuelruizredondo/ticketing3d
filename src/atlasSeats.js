import { hash01 } from './shared.jsx';

// ============================================================================
// Asientos del A380: clases, precios y ocupación de ejemplo, y dónde quedan los
// ojos de quien se sienta. Los 509 asientos y su posición salen de a380.json.
// ============================================================================

export const FLIGHT = { code: 'T3D 380', from: ['MAD', 'Madrid'], to: ['JFK', 'Nueva York'], out: '11:40', in: '14:05', length: '8 h 25 min' };
export const MAX_SEATS = 9;

// eye: ojos respecto al centro del asiento [hacia la cola, altura], en metros
export const CLASSES = [
  { id: 'F', label: 'First', deck: 'upper', deckLabel: 'Cubierta superior', price: 4890, sold: 0.38, eye: [-0.026, 1.216], tilt: -7, letters: ['A', '', 'D', 'G', '', 'K'], text: 'Suite con cama de 2 metros' },
  { id: 'C', label: 'Business', deck: 'upper', deckLabel: 'Cubierta superior', price: 2490, sold: 0.5, eye: [-0.048, 1.195], tilt: -7, letters: ['A', 'C', '', 'D', 'G', '', 'H', 'K'], text: 'Se convierte en cama' },
  { id: 'W', label: 'Premium Economy', deck: 'main', deckLabel: 'Cubierta principal', price: 1190, sold: 0.55, eye: [-0.06, 1.193], tilt: -9, letters: ['A', 'C', '', 'D', 'E', 'F', 'G', '', 'H', 'K'], text: 'Más ancho y con más espacio' },
  { id: 'Y', label: 'Economy', deck: 'main', deckLabel: 'Las dos cubiertas', price: 589, sold: 0.62, eye: [-0.057, 1.17], tilt: -9, letters: ['A', 'B', 'C', '', 'D', 'E', 'F', 'G', '', 'H', 'J', 'K'], text: 'La cabina más grande' },
];
export const classById = (id) => CLASSES.find((c) => c.id === id);
const RAD = Math.PI / 180;

// instancias de a380.json → lista de asientos con todo lo que se cuenta de ellos
export function readSeats(instancias) {
  const seats = [];
  instancias.forEach(([key, deck, id, m], index) => {
    if (!key.startsWith('seat')) return;
    const cls = classById(key.split('.')[1]);
    seats.push({ index, id, key, deck, cls, row: parseInt(id, 10), letter: id.slice(-1), x: m[9], y: m[10], z: m[11] });
  });
  const byRow = {};
  for (const s of seats) (byRow[s.row] ||= []).push(s);
  for (const s of seats) {
    const next = byRow[s.row].filter((o) => o !== s).map((o) => Math.abs(o.z - s.z));
    const inward = s.z > 0 ? 1 : -1; // babor es z positivo
    const window = s.letter === 'A' || s.letter === 'K';
    const sides = [1, -1].filter((d) => !byRow[s.row].some((o) => (o.z - s.z) * d > 0.1 && (o.z - s.z) * d < (s.cls.id === 'F' ? 1.4 : 0.95)));
    s.window = window;
    s.aisle = window ? sides.length > 1 || (s.cls.id === 'F') : sides.length > 0;
    s.near = Math.min(...next);
    // distancia a la fila de delante
    const ahead = seats.filter((o) => o.deck === s.deck && o.x < s.x - 0.4 && Math.abs(o.z - s.z) < 0.32).map((o) => s.x - o.x);
    s.pitch = ahead.length ? Math.min(...ahead) : Infinity;
    s.front = s.pitch > (s.cls.id === 'F' ? 2.4 : s.cls.id === 'C' ? 2 : 1.25);
    s.taken = hash01(`t3d380-${s.id}`) < s.cls.sold;
    s.price = s.cls.price + (s.front && 'WY'.includes(s.cls.id) ? 65 : 0) + (window && 'WY'.includes(s.cls.id) ? 15 : 0);
    s.place = window ? 'Ventanilla' : s.aisle ? 'Pasillo' : 'Centro';
    s.about = [
      s.front ? 'Primera fila: nadie delante' : `${Math.round(s.pitch * 100)} cm entre filas`,
      ...(window ? [s.x < 20 ? 'Se ve el ala detrás de ti' : s.x < 41 ? 'Vistas sobre el ala' : 'Se ve el ala por delante'] : []),
    ];
    // ojos y dirección de la mirada
    const [ex, ey] = s.cls.eye;
    const extra = s.cls.id === 'C' ? ('ACD'.includes(s.letter) ? -7.56 : 7.56) : 0;
    s.eye = [s.x + ex, s.y + ey, s.z + (s.cls.id === 'F' ? ('AG'.includes(s.letter) ? -0.048 : 0.048) : 0)];
    s.yaw = (extra + (window ? (s.cls.id === 'F' ? 18 : 26) : 5.5) * inward) * RAD; // positivo hacia babor
    s.tilt = s.cls.tilt * RAD;
  }
  return seats;
}

// filas de una clase, con los pasillos como huecos vacíos
export function rowsOf(seats, cls) {
  const rows = new Map();
  for (const s of seats) if (s.cls === cls) {
    if (!rows.has(s.row)) rows.set(s.row, { row: s.row, deck: s.deck, x: 0, seats: {} });
    const r = rows.get(s.row);
    r.seats[s.letter] = s;
    r.x = Math.max(r.x, s.x);
  }
  return [...rows.values()].sort((a, b) => (a.deck === b.deck ? a.row - b.row : a.deck === 'main' ? -1 : 1));
}

const euro = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' });
export const euros = (n) => euro.format(n);
