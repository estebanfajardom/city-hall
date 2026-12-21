// Catálogo de obras. Todo el contenido del juego vive en estos archivos de datos:
// para agregar una obra nueva basta con copiar una entrada y ajustar números.
//
// monthly: efecto cada mes una vez construida
//   money      flujo de caja (+ ingreso, - costo de operación)
//   energy     + genera / - consume (MW)
//   waste      basura que genera (t/mes)
//   wasteCap   capacidad para disponer basura (t/mes)
//   pollution  aporte a la contaminación
//   approval   aporte a la satisfacción ciudadana
//   growth     crecimiento poblacional extra (0.002 = +0,2 %/mes)
// onBuild: efecto único al inaugurar (approval, pop)
// output: el valor que multiplican las reglas `mult`
// rules: condiciones del sitio. `if` acepta terrain:[...], riverside, coastal,
//   waterside, mineral, nearMineral, nearCenter (true/false).
//   fail:true hace que la obra fracase si se construye ahí.
import { TERRAIN } from './terrain.js';
import { tileAt, siteContext } from '../map.js';

const ALL_LAND = ['llanura', 'colina', 'bosque', 'pantano', 'fertil', 'montana'];

export const BUILDINGS = {
  vertedero: {
    name: 'Relleno sanitario',
    icon: '🗑️',
    tags: ['waste'],
    cost: 45000,
    output: 'wasteCap',
    desc: 'Celdas de disposición final para los residuos del municipio.',
    hint: 'Lejos del agua. Un relleno junto a un río o en un humedal termina envenenándolo.',
    allowed: ALL_LAND,
    monthly: { money: -1500, wasteCap: 60, pollution: 3 },
    onBuild: { approval: -2 },
    rules: [
      { if: { riverside: true }, add: { pollution: 6 }, tone: 'bad', note: 'Los lixiviados se filtran al río.' },
      { if: { terrain: ['colina'] }, mult: 1.3, tone: 'good', note: 'Las colinas permiten celdas más profundas.' },
      { if: { terrain: ['pantano'] }, add: { pollution: 4 }, tone: 'bad', note: 'El humedal no aísla los residuos.' },
      { if: { nearCenter: true }, add: { approval: -2 }, tone: 'bad', note: 'El olor llega al casco urbano.' },
    ],
  },

  incineradora: {
    name: 'Planta incineradora',
    icon: '🔥',
    tags: ['waste', 'energy'],
    cost: 95000,
    output: 'wasteCap',
    desc: 'Quema residuos y de paso genera algo de electricidad.',
    hint: 'Echa humo: mejor lejos del casco urbano. La brisa del mar ayuda a dispersarlo.',
    allowed: ['llanura', 'colina', 'bosque', 'pantano', 'fertil'],
    monthly: { money: -3500, wasteCap: 70, energy: 12, pollution: 7 },
    onBuild: { approval: -2 },
    rules: [
      { if: { nearCenter: true }, add: { approval: -3 }, tone: 'bad', note: 'El humo cae sobre el casco urbano.' },
      { if: { coastal: true }, add: { pollution: -2 }, tone: 'good', note: 'La brisa marina dispersa las emisiones.' },
    ],
  },

  reciclaje: {
    name: 'Centro de reciclaje',
    icon: '♻️',
    tags: ['waste'],
    cost: 60000,
    output: 'wasteCap',
    desc: 'Clasifica y aprovecha residuos. Genera empleo verde.',
    hint: 'Funciona mejor cerca de donde vive la gente.',
    allowed: ['llanura', 'colina', 'bosque', 'pantano', 'fertil'],
    monthly: { money: -2000, wasteCap: 35, approval: 1 },
    onBuild: { approval: 2 },
    rules: [
      { if: { nearCenter: true }, mult: 1.3, tone: 'good', note: 'Cerca del casco urbano la separación funciona mejor.' },
    ],
  },

  termica: {
    name: 'Termoeléctrica a carbón',
    icon: '🏭',
    tags: ['energy'],
    cost: 120000,
    output: 'energy',
    desc: 'Mucha energía, barata y sucia.',
    hint: 'Con carbón cerca (◆ en el plano) el combustible sale casi regalado.',
    allowed: ALL_LAND,
    monthly: { money: -3000, energy: 60, pollution: 10, approval: -1 },
    onBuild: { approval: -2 },
    rules: [
      { if: { nearMineral: true }, add: { money: 3000 }, tone: 'good', note: 'Carbón local: el combustible sale barato.' },
      { if: { riverside: true }, mult: 1.15, tone: 'good', note: 'El río provee agua de enfriamiento.' },
      { if: { nearCenter: true }, add: { approval: -3 }, tone: 'bad', note: 'Hollín sobre el casco urbano.' },
    ],
  },

  hidro: {
    name: 'Hidroeléctrica',
    icon: '💧',
    tags: ['energy'],
    cost: 210000,
    output: 'energy',
    desc: 'Energía limpia y constante a partir del río.',
    hint: 'Sin río no hay represa. El desnivel de la montaña multiplica la generación.',
    allowed: ALL_LAND,
    monthly: { money: -1500, energy: 50 },
    rules: [
      { if: { riverside: false }, fail: true, tone: 'bad', note: 'No hay río junto al sector: la represa es imposible.' },
      { if: { terrain: ['montana', 'colina'] }, mult: 1.4, tone: 'good', note: 'El desnivel aumenta la caída de agua.' },
      { if: { terrain: ['llanura', 'fertil', 'pantano'] }, mult: 0.6, tone: 'bad', note: 'Terreno plano: poca caída de agua.' },
      { if: { terrain: ['fertil'] }, add: { approval: -2 }, tone: 'bad', note: 'El embalse inunda tierras de cultivo.' },
    ],
  },

  eolico: {
    name: 'Parque eólico',
    icon: '🌬️',
    tags: ['energy'],
    cost: 110000,
    output: 'energy',
    desc: 'Aerogeneradores. Energía limpia que depende del viento.',
    hint: 'El viento sopla en las alturas y frente al mar. El bosque lo frena.',
    allowed: ALL_LAND,
    monthly: { money: -1000, energy: 25, approval: 1 },
    rules: [
      { if: { terrain: ['colina', 'montana'] }, mult: 1.6, tone: 'good', note: 'Vientos de altura constantes.' },
      { if: { coastal: true }, mult: 1.4, tone: 'good', note: 'Brisa marina permanente.' },
      { if: { terrain: ['bosque'] }, mult: 0.5, tone: 'bad', note: 'Los árboles frenan el viento.' },
    ],
  },

  mina: {
    name: 'Mina',
    icon: '⛏️',
    tags: ['industry'],
    cost: 80000,
    output: 'money',
    desc: 'Extracción minera concesionada. Paga regalías mensuales.',
    hint: 'Solo rinde sobre un yacimiento (◆ en el plano).',
    allowed: ['colina', 'montana', 'llanura', 'bosque'],
    monthly: { money: 14000, pollution: 6, approval: -1 },
    rules: [
      { if: { mineral: false }, mult: 0.1, tone: 'bad', note: 'No hay yacimiento: la mina apenas raspa roca estéril.' },
      { if: { riverside: true }, add: { pollution: 5 }, tone: 'bad', note: 'Drenaje ácido hacia el río.' },
      { if: { terrain: ['bosque'] }, add: { approval: -2 }, tone: 'bad', note: 'Tala del bosque: protestas ambientalistas.' },
    ],
  },

  puerto: {
    name: 'Puerto comercial',
    icon: '⚓',
    tags: ['industry'],
    cost: 160000,
    output: 'money',
    desc: 'Muelle de carga. Comercio, empleo y algo de contaminación.',
    hint: 'Obvio, pero a los contratistas se les olvida: tiene que estar junto al mar.',
    allowed: ['llanura', 'pantano', 'fertil', 'bosque', 'colina'],
    monthly: { money: 11000, pollution: 3, approval: 2 },
    onBuild: { pop: 600 },
    rules: [
      { if: { coastal: false }, fail: true, tone: 'bad', note: 'El sector no tiene salida al mar.' },
      { if: { riverside: true }, mult: 1.25, tone: 'good', note: 'Conexión fluvial con el interior.' },
    ],
  },

  fabrica: {
    name: 'Fábrica textil',
    icon: '🧵',
    tags: ['industry'],
    cost: 70000,
    output: 'money',
    desc: 'Una empresa privada pide licencia. Empleo e impuestos... y consumo y desechos.',
    hint: 'Consume energía y produce basura: revise los balances antes de firmar.',
    allowed: ['llanura', 'colina', 'fertil', 'pantano', 'bosque'],
    monthly: { money: 8000, energy: -12, waste: 12, pollution: 4 },
    onBuild: { pop: 800 },
    rules: [
      { if: { riverside: true }, add: { money: 1500, pollution: 3 }, tone: 'mixed', note: 'Usa el río para los tintes: más barato, más sucio.' },
      { if: { nearCenter: true }, add: { approval: -1 }, tone: 'bad', note: 'Ruido de turnos nocturnos en el centro.' },
    ],
  },

  hospital: {
    name: 'Hospital',
    icon: '🏥',
    tags: ['service'],
    cost: 140000,
    output: 'approval',
    desc: 'Hospital de segundo nivel con urgencias 24 horas.',
    hint: 'Debe quedar accesible para la mayoría.',
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -6000, approval: 6, energy: -4 },
    onBuild: { approval: 3 },
    rules: [
      { if: { nearCenter: true }, mult: 1.4, tone: 'good', note: 'Cerca del casco urbano: acceso rápido.' },
      { if: { terrain: ['bosque'] }, mult: 0.6, tone: 'bad', note: 'Vías de acceso difíciles.' },
    ],
  },

  escuela: {
    name: 'Colegio público',
    icon: '🏫',
    tags: ['service'],
    cost: 55000,
    output: 'approval',
    desc: 'Colegio de primaria y bachillerato.',
    hint: 'Las familias se mudan a donde hay buenos colegios.',
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -2500, approval: 3, growth: 0.002 },
    onBuild: { approval: 1 },
    rules: [{ if: { nearCenter: true }, mult: 1.3, tone: 'good', note: 'Los niños llegan caminando.' }],
  },

  hotel: {
    name: 'Hotel turístico',
    icon: '🏨',
    tags: ['industry'],
    tourism: true, // sus ingresos caen con la contaminación
    cost: 90000,
    output: 'money',
    desc: 'Inversión hotelera. Si la ciudad está contaminada, los turistas no vienen.',
    hint: 'Los turistas pagan por paisaje: mar, montaña o bosque.',
    allowed: ALL_LAND,
    monthly: { money: 7000, approval: 1 },
    rules: [
      { if: { coastal: true }, mult: 1.6, tone: 'good', note: 'Vista al mar.' },
      { if: { terrain: ['montana', 'bosque'] }, mult: 1.3, tone: 'good', note: 'Turismo de naturaleza.' },
    ],
  },

  granja: {
    name: 'Distrito agrícola',
    icon: '🌾',
    tags: ['industry'],
    cost: 35000,
    output: 'money',
    desc: 'Cooperativa agrícola con apoyo municipal.',
    hint: 'La vega fértil junto al río vale oro.',
    allowed: ['llanura', 'fertil', 'pantano', 'colina'],
    monthly: { money: 3500, waste: 3 },
    rules: [
      { if: { terrain: ['fertil'] }, mult: 2, tone: 'good', note: 'Vega fértil: cosechas abundantes.' },
      { if: { riverside: true }, mult: 1.2, tone: 'good', note: 'Riego fácil desde el río.' },
      { if: { terrain: ['colina'] }, mult: 0.5, tone: 'bad', note: 'Pendientes y suelo pobre.' },
    ],
  },

  barrio: {
    name: 'Urbanización de vivienda',
    icon: '🏘️',
    tags: ['housing'],
    cost: 60000,
    output: null,
    desc: 'Proyecto de vivienda: más habitantes que pagan impuestos y consumen servicios.',
    hint: 'Más gente = más impuestos, pero también más basura y más demanda de energía.',
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -500 },
    onBuild: { pop: 2500 },
    rules: [
      { if: { nearCenter: true }, add: { approval: 1 }, tone: 'good', note: 'Conectada a los servicios del centro.' },
      { if: { terrain: ['fertil'] }, add: { approval: -1 }, tone: 'bad', note: 'Se pierde tierra cultivable.' },
    ],
  },

  depuradora: {
    name: 'Planta de tratamiento de aguas',
    icon: '🚰',
    tags: ['service'],
    cost: 85000,
    output: 'pollution',
    desc: 'Trata las aguas residuales antes de devolverlas al río o al mar.',
    hint: 'Necesita estar junto al agua.',
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -2500, pollution: -7, approval: 2 },
    rules: [
      { if: { waterside: false }, fail: true, tone: 'bad', note: 'Sin río ni mar cerca no hay dónde verter el agua tratada.' },
      { if: { riverside: true }, mult: 1.3, tone: 'good', note: 'Limpia el río que atraviesa la ciudad.' },
    ],
  },

  parque: {
    name: 'Parque metropolitano',
    icon: '🌳',
    tags: ['service'],
    floodProof: true,
    cost: 25000,
    output: 'approval',
    desc: 'Zonas verdes, senderos y canchas.',
    hint: 'Un parque que nadie visita no sirve de mucho.',
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -800, pollution: -2, approval: 2 },
    rules: [
      { if: { nearCenter: true }, mult: 1.5, tone: 'good', note: 'La gente lo usa a diario.' },
      { if: { terrain: ['pantano'] }, add: { pollution: -2 }, tone: 'good', note: 'Restaura el humedal.' },
    ],
  },
};

function matches(cond = {}, ctx) {
  return Object.entries(cond).every(([k, v]) => (k === 'terrain' ? v.includes(ctx.terrain) : ctx[k] === v));
}

/**
 * Evalúa qué pasaría si se construye `typeId` en el sector (x, y).
 * Devuelve { ok, monthly, onBuild, notes[], good, bad, floodRisk }.
 */
export function evaluateSite(typeId, map, x, y) {
  const def = BUILDINGS[typeId];
  const res = {
    ok: true,
    monthly: { ...def.monthly },
    onBuild: { ...(def.onBuild || {}) },
    notes: [],
    good: 0,
    bad: 0,
    floodRisk: false,
  };
  const fail = (note) => {
    res.ok = false;
    res.bad += 1;
    res.notes.push(note);
    return res;
  };

  const tile = tileAt(map, x, y);
  if (!tile) return fail('El sector no existe en el plano.');
  const terrain = TERRAIN[tile.terrain];
  if (!terrain.buildable) return fail(`No se puede construir sobre ${terrain.name.toLowerCase()}.`);
  if (tile.center) return fail('El sector es el casco urbano histórico.');
  if (tile.building) return fail('El sector ya está ocupado.');
  if (def.allowed && !def.allowed.includes(tile.terrain)) {
    return fail(`El terreno (${terrain.name.toLowerCase()}) no sirve para ${def.name.toLowerCase()}.`);
  }

  const ctx = siteContext(map, tile);
  for (const rule of def.rules || []) {
    if (!matches(rule.if, ctx)) continue;
    if (rule.fail) res.ok = false;
    if (rule.mult && def.output) res.monthly[def.output] = (res.monthly[def.output] || 0) * rule.mult;
    if (rule.add) for (const [k, v] of Object.entries(rule.add)) res.monthly[k] = (res.monthly[k] || 0) + v;
    if (rule.tone === 'good') res.good += 1;
    else if (rule.tone === 'bad') res.bad += 1;
    if (rule.note) res.notes.push(rule.note);
  }

  if (tile.terrain === 'pantano' && !def.floodProof) {
    res.floodRisk = true;
    res.bad += 1;
    res.notes.push('Terreno inundable: habrá crecientes.');
  }

  for (const k of Object.keys(res.monthly)) {
    const v = res.monthly[k];
    if (k === 'money') res.monthly[k] = Math.round(v / 100) * 100;
    else if (k !== 'growth') res.monthly[k] = Math.round(v * 10) / 10;
  }
  return res;
}
