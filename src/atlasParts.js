// ============================================================================
// Catálogo del A380 por dentro: cómo se agrupan las mallas de /public/a380 en
// partes, qué se cuenta de cada una y hacia dónde viaja cada grupo al separar
// el avión. Una malla se llama "grupo.detalle" (p. ej. "wingL.mandos"); los
// motores, ruedas y asientos son modelos compartidos y su grupo va aparte.
// Ejes: x hacia la cola, y arriba, z hacia babor. Metros.
// ============================================================================

export const FAMILIES = [
  {
    id: 'fuselaje',
    label: 'Fuselaje',
    parts: [
      {
        id: 'piel', label: 'Piel y puertas', test: /^skin/,
        text: 'La envolvente exterior, con las ventanillas y las puertas recortadas en ella. En vuelo la presión de cabina la empuja hacia fuera, y por eso los huecos van con esquinas redondeadas.',
        facts: [['Largo del avión', '72,7 m'], ['Puertas de pasaje', '16'], ['Cubiertas', '2 y bodega']],
      },
      {
        id: 'cuadernas', label: 'Cuadernas y larguerillos', test: /^(body|flight\.cuadernas)/,
        text: 'El esqueleto. Las cuadernas son los aros que dan la forma de huevo a la sección; los larguerillos las unen a lo largo y reparten la carga por toda la piel.',
        facts: [['Ancho exterior', '7,14 m'], ['Alto de la sección', '8,41 m']],
      },
      {
        id: 'panza', label: 'Carenado ventral', test: /^keel/,
        text: 'Suaviza el encuentro entre el ala y el fuselaje. No aguanta presión: debajo esconde los equipos de aire acondicionado y los pozos del tren.',
        facts: [['Presurizado', 'No']],
      },
      {
        id: 'mamparo', label: 'Mamparo de presión', test: /^bulk/,
        text: 'La tapa trasera de la cabina. Delante hay aire respirable; detrás, la cola va a la presión exterior.',
        facts: [['Posición', 'Tras la última fila']],
      },
      {
        id: 'radar', label: 'Morro y radar meteorológico', test: /^(rad|aerial)/, focus: 'rad',
        text: 'El morro es transparente a las ondas de radio. Detrás, una antena barre el cielo para que la tripulación pueda rodear las tormentas.',
        facts: [['Elemento', 'Antena orientable']],
      },
    ],
  },
  {
    id: 'pasaje',
    label: 'Cabina',
    parts: [
      {
        id: 'superior', label: 'Cubierta superior', test: /^upper/, seats: /^seat/, group: 'upper',
        text: 'Arriba viajan First y Business, con una pequeña cabina de Economy al fondo. El suelo va de punta a punta, y no solo en el morro como en un 747.',
        facts: [['First', '8 asientos'], ['Business', '78 asientos'], ['Economy', '35 asientos']],
        cta: true,
      },
      {
        id: 'principal', label: 'Cubierta principal', test: /^main/, group: 'main',
        text: 'La cabina más ancha: diez asientos por fila en Economy, tres, cuatro y tres, con dos pasillos. Premium Economy ocupa la parte delantera.',
        facts: [['Premium Economy', '52 asientos'], ['Economy', '336 asientos'], ['Pasillos', '2']],
        cta: true,
      },
      {
        id: 'cocinas', label: 'Cocinas', test: /cocinas$/,
        text: 'Módulos con hornos, cafeteras y carros. Se agrupan junto a las puertas, donde se cargan en tierra y no quitan ventanillas a nadie.',
        facts: [['Módulos en este avión', '18']],
      },
      {
        id: 'aseos', label: 'Aseos', test: /aseos$/,
        text: 'Cabinas independientes que se conectan a las tomas de agua y vacío. Los dos de First, en el morro, son bastante más grandes que el resto.',
        facts: [['Cubierta principal', '10'], ['Cubierta superior', '7']],
      },
      {
        id: 'escaleras', label: 'Escaleras', test: /^(stairs|spiral)/,
        text: 'Dos escaleras unen las cubiertas: una ancha y recta delante y otra que gira en la cola.',
        facts: [['Delantera', 'Recta'], ['Trasera', 'Con giro']],
      },
      {
        id: 'techos', label: 'Techos y maleteros', test: /^(M|U)roof/,
        text: 'Los paneles de techo, las luces y los compartimentos de equipaje. Encima pasan los conductos de aire y el cableado.',
        facts: [['Filas de maleteros', 'Laterales y centrales']],
      },
    ],
  },
  {
    id: 'mando',
    label: 'Cabina de mando',
    parts: [
      {
        id: 'cockpit', label: 'Puesto de pilotaje', test: /^flight\.(todo|forro)/, hide: /forro/, dir: [0.5, 0.85, 0.42],
        text: 'Está a media altura, entre las dos cubiertas. Los pilotos vuelan con una palanca lateral, y la mesa plegable ocupa el sitio del volante.',
        facts: [['Mando', 'Palanca lateral'], ['Pilotos', '2']],
      },
      {
        id: 'pilotos', label: 'Descanso de los pilotos', test: /^pilot/, hide: /forro/,
        text: 'Literas y un aseo justo detrás de la cabina de mando. En vuelos de doce horas o más, la tripulación se releva.',
        facts: [['Literas', '2'], ['Aseo propio', 'Sí']],
      },
      {
        id: 'avionica', label: 'Bodega de aviónica', test: /^av/,
        text: 'Los ordenadores de vuelo, navegación y comunicaciones, en estantes bajo el suelo y alrededor del pozo del tren de morro.',
        facts: [['Situación', 'Bajo el morro']],
      },
    ],
  },
  {
    id: 'bodega',
    label: 'Cubierta inferior',
    parts: [
      {
        id: 'carga', label: 'Bodegas de carga', test: /^(hold|LD)/, hide: /^LD/,
        text: 'El suelo tiene rodillos motorizados: los contenedores entran por la puerta y ruedan hasta su sitio. El equipaje suelto va al fondo.',
        facts: [['Compartimentos', 'Delantero, trasero y a granel']],
      },
      {
        id: 'tripulacion', label: 'Descanso de la tripulación', test: /^(crew|CCroof)/, hide: /^CCroof/,
        text: 'Un dormitorio en la bodega para el personal de cabina. Cada litera tiene cortina, luz y ventilación propias.',
        facts: [['Literas', '12']],
      },
      {
        id: 'agua', label: 'Agua y residuos', test: /^water/,
        text: 'Los depósitos de agua potable y de aguas negras. Los aseos descargan por vacío, y así gastan muy poca agua.',
        facts: [['Sistema', 'Vacío']],
      },
    ],
  },
  {
    id: 'alas',
    label: 'Alas',
    parts: [
      {
        id: 'ala', label: 'Alas y superficies móviles', test: /^(wing[LR]\.(superficie|mandos)|cap)/,
        text: 'Los flaps y los slats salen al aterrizar para volar despacio. Los spoilers de arriba frenan y los alerones, partidos en tres, inclinan el avión.',
        facts: [['Envergadura', '79,8 m'], ['Spoilers por ala', '8'], ['Alerones por ala', '3']],
      },
      {
        id: 'costillas', label: 'Estructura y depósitos', test: /^wing[LR]\.estructura/,
        text: 'Largueros y costillas forman una caja hueca que es a la vez viga y depósito: casi todo el combustible va dentro del ala.',
        facts: [['Uso doble', 'Viga y depósito']],
      },
      {
        id: 'cajon', label: 'Cajón central', test: /^box/,
        text: 'La pieza que une las dos alas a través del fuselaje. Las barras cruzadas de fibra de carbono mantienen separados los paneles de arriba y abajo.',
        facts: [['Barras de carbono', '143']],
      },
    ],
  },
  {
    id: 'motores',
    label: 'Motores',
    parts: [
      {
        id: 'fan', label: 'Fan', test: /^motor\.fan/, focus: 'engine2',
        text: 'El gran ventilador delantero. La mayor parte del aire que mueve no se quema: rodea el núcleo y sale directa, y de ahí viene casi todo el empuje.',
        facts: [['Diámetro', '2,95 m'], ['Palas', '24, de titanio']],
      },
      {
        id: 'nucleo', label: 'Núcleo de tres ejes', test: /^motor\.(nucleo|carcasa)/, focus: 'engine2',
        text: 'Compresores, cámara de combustión y turbinas en tres ejes concéntricos. Cada uno gira a su propia velocidad, la mejor para su tamaño.',
        facts: [['Compresor intermedio', '8 etapas'], ['Compresor de alta', '6 etapas'], ['Turbina de baja', '5 etapas']],
      },
      {
        id: 'accesorios', label: 'Accesorios', test: /^motor\.accesorios/, focus: 'engine2',
        text: 'Generador, bombas, depósito de aceite y la electrónica de control, abrazados a la carcasa del fan. Aquí trabaja mantenimiento al abrir el capó.',
        facts: [['Control electrónico', '2 canales']],
      },
      {
        id: 'gondola', label: 'Góndola y pilón', test: /^(motor\.gondola|pylon)/, focus: 'cowl2',
        text: 'El carenado del motor y la viga que lo cuelga del ala. Solo los dos motores interiores llevan inversor de empuje.',
        facts: [['Motores', '4'], ['Con inversor', '2']],
      },
    ],
  },
  {
    id: 'tren',
    label: 'Tren de aterrizaje',
    parts: [
      {
        id: 'morro', label: 'Tren de morro', test: /^(nose|rueda\.morro)/,
        text: 'Dirige el avión en tierra y se recoge hacia delante, bajo la cabina de mando.',
        facts: [['Ruedas', '2']],
      },
      {
        id: 'principalTren', label: 'Tren principal', test: /^(wt|bt|rueda\.(ala|cuerpo))/,
        text: 'Cuatro patas reparten el peso: dos cuelgan de las alas, con cuatro ruedas cada una, y dos del fuselaje, con seis.',
        facts: [['Ruedas', '20'], ['Patas', '4']],
      },
      {
        id: 'pozos', label: 'Pozos del tren', test: /^(wb|bb)/,
        text: 'Los huecos donde se guardan las patas en vuelo, llenos de tuberías hidráulicas y cableado.',
        facts: [['Pozos principales', '4']],
      },
    ],
  },
  {
    id: 'cola',
    label: 'Cola',
    parts: [
      {
        id: 'deriva', label: 'Deriva y timones', test: /^fin/,
        text: 'Mantiene el morro apuntando al frente. El timón está partido en dos: si uno falla, el otro sigue funcionando.',
        facts: [['Altura del avión', '24,1 m'], ['Timones', '2']],
      },
      {
        id: 'estabilizador', label: 'Estabilizador horizontal', test: /^(tail|power\.cola)/,
        text: 'Cabecea el avión. Se inclina entero para compensar el peso, y dentro lleva un depósito para mover combustible y ajustar el equilibrio.',
        facts: [['Depósito de compensación', 'Sí']],
      },
      {
        id: 'apu', label: 'Turbina auxiliar', test: /^(power\.apu|exh)/,
        text: 'Una pequeña turbina en el cono de cola. En tierra da electricidad y aire sin tener que arrancar los motores.',
        facts: [['Modelo', 'PW980'], ['Escape', 'En la punta de la cola']],
      },
    ],
  },
  {
    id: 'aire',
    label: 'Aire y electricidad',
    parts: [
      {
        id: 'conductos', label: 'Conductos y cableado', test: /^(M|U)duct/,
        text: 'El aire baja del techo y sale por el suelo de la misma zona, sin recorrer la cabina a lo largo. Al lado van los mazos de cables.',
        facts: [['Redes', 'Una por cubierta']],
      },
      {
        id: 'clima', label: 'Climatización', test: /^cool/,
        text: 'Equipos en la raíz del ala que enfrían el aire que llega de los motores, y un circuito de refrigeración aparte para cocinas y electrónica.',
        facts: [['Grupos de aire', '2']],
      },
    ],
  },
];

export const PARTS = FAMILIES.flatMap((f) => f.parts.map((p) => ({ ...p, family: f.label })));
export const partById = (id) => PARTS.find((p) => p.id === id);

// malla → parte. Los asientos pertenecen a su cubierta; cocinas y aseos ganan
// a la cubierta que los contiene.
const ORDER = [...PARTS].sort((a, b) => /\$/.test(b.test.source) - /\$/.test(a.test.source));
export function partOf(mesh, group) {
  if (mesh.startsWith('seat')) return group === 'upper' ? 'superior' : 'principal';
  return ORDER.find((p) => p.test.test(mesh))?.id;
}
// lo que se resalta al elegir una parte: elegir una cubierta incluye lo que lleva
export const belongs = (part, mesh, group) =>
  part.group ? group === part.group : partOf(mesh, group) === part.id;

// ---- despiece ---------------------------------------------------------------
// [x cola, y estribor, z arriba] + tramo del recorrido en el que se mueve.
// Trayectorias de src/separation.py de A380 Atlas (licencia MIT).
const side = (code, x, y, z, a, b) => [[`${code}L`, [x, -y, z, a, b]], [`${code}R`, [x, y, z, a, b]]];
const engine = [1, 2, 3, 4].flatMap((k) => {
  const e = k > 2 ? 1 : -1;
  return [
    [`pylon${k}`, [-3.8, 37 * e, 15.8, 0.02, 0.86]],
    [`engine${k}`, [-7.3, 43.5 * e, 11.1, 0.01, 0.92]],
    [`cowl${k}`, [-13.7, 43.5 * e, 5.3, 0.015, 0.87]],
  ];
});
const TRAVEL = Object.fromEntries([
  ['skinL', [-8, -31, -7.1, 0, 0.81]], ['skinR', [-8, 31, 7.1, 0, 0.81]],
  ['trimL', [-6, -20, -4.2, 0.12, 0.87]], ['trimR', [-6, 20, 4.2, 0.12, 0.87]],
  ['bodyL', [-4, -12, -2.7, 0.28, 0.96]], ['bodyR', [-4, 12, 2.7, 0.28, 0.96]],
  ...side('keel', -5, 8, -19.2, 0.15, 0.93),
  ...side('wing', -1.7, 37, 19.5, 0.04, 0.9), ...side('cap', -1.7, 37, 24.7, 0.04, 0.91),
  ...side('tail', 32, 10, 1.1, 0.12, 0.9),
  ...side('wt', -12, 16, -25, 0.02, 0.92), ...side('bt', -8, 5.1, -28, 0.12, 0.98),
  ...side('wb', -12, 16, -20, 0.04, 0.98), ...side('bb', -8, 5.1, -23, 0.15, 1),
  ['rad', [-15, 0, -1, 0.16, 0.85]], ['av', [-10, 0, -2.5, 0.18, 0.92]],
  ['flight', [-11, 0, 4.8, 0.19, 0.9]], ['pilot', [-9, 0, 6.1, 0.2, 0.91]],
  ['stairs', [-9.45, 0, 10.2, 0.34, 0.9]], ['spiral', [1, 0, 6, 0.29, 0.95]],
  ['aerial', [0, 0, 26, 0, 0.78]],
  ['main', [-4, 0, 3, 0.37, 0.96]], ['upper', [-4, 0, 10.5, 0.24, 0.94]],
  ['Mroof', [-4, 0, 6.6, 0.3, 0.93]], ['Uroof', [-4, 0, 13.8, 0.12, 0.88]],
  ['Mduct', [-4, 0, 8, 0.31, 0.94]], ['Uduct', [-4, 0, 15.6, 0.1, 0.88]],
  ['hold', [-4, 0, -2.7, 0.3, 0.99]], ['crew', [-4, -6, -3.9, 0.3, 0.96]],
  ['water', [-3, 5, -7.3, 0.3, 0.92]], ['box', [-4.3, 0, 0.4, 0.26, 1]],
  ['cool', [-7, 1, -9.6, 0.18, 0.99]], ['nose', [-10, 0, -13, 0.06, 0.87]],
  ['fin', [27, 0, 9.4, 0.1, 0.85]], ['bulk', [3, 0, 0, 0.26, 0.94]],
  ['power', [6, 0, -1, 0.2, 0.95]], ['exh', [13, 0, -1, 0.05, 0.87]],
  ['CCroof', [-4, -6, -2.05, 0.19, 0.95]], ['LDroof', [-4, 0, -0.8, 0.16, 0.93]],
  ['LDpanels', [-4, -3.65, -4.8, 0.17, 0.92]],
  ...engine,
]);

// desplazamiento de un grupo con el avión separado p (0 junto, 1 abierto del todo)
export function travel(group, p, out) {
  const t = TRAVEL[group];
  if (!t || p <= 0) return out.set(0, 0, 0);
  const u = Math.min(1, Math.max(0, (p - t[3]) / (t[4] - t[3])));
  const k = u * u * (3 - 2 * u);
  return out.set(t[0] * k, t[2] * k, -t[1] * k);
}
