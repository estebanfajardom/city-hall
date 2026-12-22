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
// Los textos (name, desc, hint, note) son { es, en }: léalos con tr() de i18n.js.
import { TERRAIN } from './terrain.js';
import { tr, bi, pick } from '../i18n.js';
import { tileAt, siteContext } from '../map.js';

const ALL_LAND = ['llanura', 'colina', 'bosque', 'pantano', 'fertil', 'montana'];

export const BUILDINGS = {
  vertedero: {
    name: { es: 'Relleno sanitario', en: 'Sanitary landfill' },
    icon: '🗑️',
    tags: ['waste'],
    cost: 45000,
    output: 'wasteCap',
    desc: { es: 'Celdas de disposición final para los residuos del municipio.', en: 'Final disposal cells for the town\'s waste.' },
    hint: { es: 'Lejos del agua. Un relleno junto a un río o en un humedal termina envenenándolo.', en: 'Away from water. A landfill next to a river or in a wetland ends up poisoning it.' },
    allowed: ALL_LAND,
    monthly: { money: -1500, wasteCap: 60, pollution: 3 },
    onBuild: { approval: -2 },
    rules: [
      { if: { riverside: true }, add: { pollution: 6 }, tone: 'bad', note: { es: 'Los lixiviados se filtran al río.', en: 'Leachate seeps into the river.' } },
      { if: { terrain: ['colina'] }, mult: 1.3, tone: 'good', note: { es: 'Las colinas permiten celdas más profundas.', en: 'Hills allow deeper cells.' } },
      { if: { terrain: ['pantano'] }, add: { pollution: 4 }, tone: 'bad', note: { es: 'El humedal no aísla los residuos.', en: 'The wetland doesn\'t contain the waste.' } },
      { if: { nearCenter: true }, add: { approval: -2 }, tone: 'bad', note: { es: 'El olor llega al casco urbano.', en: 'The smell reaches the town center.' } },
    ],
  },

  incineradora: {
    name: { es: 'Planta incineradora', en: 'Incineration plant' },
    icon: '🔥',
    tags: ['waste', 'energy'],
    cost: 95000,
    output: 'wasteCap',
    desc: { es: 'Quema residuos y de paso genera algo de electricidad.', en: 'Burns waste and makes some electricity along the way.' },
    hint: { es: 'Echa humo: mejor lejos del casco urbano. La brisa del mar ayuda a dispersarlo.', en: 'It smokes: better away from the town center. The sea breeze helps disperse it.' },
    allowed: ['llanura', 'colina', 'bosque', 'pantano', 'fertil'],
    monthly: { money: -3500, wasteCap: 70, energy: 12, pollution: 7 },
    onBuild: { approval: -2 },
    rules: [
      { if: { nearCenter: true }, add: { approval: -3 }, tone: 'bad', note: { es: 'El humo cae sobre el casco urbano.', en: 'The smoke falls on the town center.' } },
      { if: { coastal: true }, add: { pollution: -2 }, tone: 'good', note: { es: 'La brisa marina dispersa las emisiones.', en: 'The sea breeze disperses the emissions.' } },
    ],
  },

  reciclaje: {
    name: { es: 'Centro de reciclaje', en: 'Recycling center' },
    icon: '♻️',
    tags: ['waste'],
    cost: 60000,
    output: 'wasteCap',
    desc: { es: 'Clasifica y aprovecha residuos. Genera empleo verde.', en: 'Sorts and reuses waste. Creates green jobs.' },
    hint: { es: 'Funciona mejor cerca de donde vive la gente.', en: 'Works best close to where people live.' },
    allowed: ['llanura', 'colina', 'bosque', 'pantano', 'fertil'],
    monthly: { money: -2000, wasteCap: 35, approval: 1 },
    onBuild: { approval: 2 },
    rules: [
      { if: { nearCenter: true }, mult: 1.3, tone: 'good', note: { es: 'Cerca del casco urbano la separación funciona mejor.', en: 'Near the town center, sorting works better.' } },
    ],
  },

  termica: {
    name: { es: 'Termoeléctrica a carbón', en: 'Coal power plant' },
    icon: '🏭',
    tags: ['energy'],
    cost: 120000,
    output: 'energy',
    desc: { es: 'Mucha energía, barata y sucia.', en: 'Lots of energy, cheap and dirty.' },
    hint: { es: 'Con carbón cerca (◆ en el plano) el combustible resulta casi gratis.', en: 'With coal nearby (◆ on the map) the fuel is almost free.' },
    allowed: ALL_LAND,
    monthly: { money: -3000, energy: 60, pollution: 10, approval: -1 },
    onBuild: { approval: -2 },
    rules: [
      { if: { nearMineral: true }, add: { money: 3000 }, tone: 'good', note: { es: 'Carbón local: el combustible resulta barato.', en: 'Local coal: cheap fuel.' } },
      { if: { riverside: true }, mult: 1.15, tone: 'good', note: { es: 'El río provee agua de enfriamiento.', en: 'The river provides cooling water.' } },
      { if: { nearCenter: true }, add: { approval: -3 }, tone: 'bad', note: { es: 'Hollín sobre el casco urbano.', en: 'Soot over the town center.' } },
    ],
  },

  hidro: {
    name: { es: 'Hidroeléctrica', en: 'Hydroelectric dam' },
    icon: '💧',
    tags: ['energy'],
    cost: 210000,
    output: 'energy',
    desc: { es: 'Energía limpia y constante a partir del río.', en: 'Clean, steady energy from the river.' },
    hint: { es: 'Sin río no hay represa. El desnivel de la montaña multiplica la generación.', en: 'No river, no dam. The mountain\'s drop multiplies the output.' },
    allowed: ALL_LAND,
    monthly: { money: -1500, energy: 50 },
    rules: [
      { if: { riverside: false }, fail: true, tone: 'bad', note: { es: 'No hay río junto al sector: la represa es imposible.', en: 'There is no river by the sector: the dam is impossible.' } },
      { if: { terrain: ['montana', 'colina'] }, mult: 1.4, tone: 'good', note: { es: 'El desnivel aumenta la caída de agua.', en: 'The slope increases the water head.' } },
      { if: { terrain: ['llanura', 'fertil', 'pantano'] }, mult: 0.6, tone: 'bad', note: { es: 'Terreno plano: poca caída de agua.', en: 'Flat ground: little water head.' } },
      { if: { terrain: ['fertil'] }, add: { approval: -2 }, tone: 'bad', note: { es: 'El embalse inunda tierras de cultivo.', en: 'The reservoir floods farmland.' } },
    ],
  },

  eolico: {
    name: { es: 'Parque eólico', en: 'Wind farm' },
    icon: '🌬️',
    tags: ['energy'],
    cost: 110000,
    output: 'energy',
    desc: { es: 'Aerogeneradores. Energía limpia que depende del viento.', en: 'Wind turbines. Clean energy that depends on the wind.' },
    hint: { es: 'El viento sopla en las alturas y frente al mar. El bosque lo frena.', en: 'The wind blows on high ground and by the sea. Forest slows it down.' },
    allowed: ALL_LAND,
    monthly: { money: -1000, energy: 25, approval: 1 },
    rules: [
      { if: { terrain: ['colina', 'montana'] }, mult: 1.6, tone: 'good', note: { es: 'Vientos de altura constantes.', en: 'Steady high-altitude winds.' } },
      { if: { coastal: true }, mult: 1.4, tone: 'good', note: { es: 'Brisa marina permanente.', en: 'Constant sea breeze.' } },
      { if: { terrain: ['bosque'] }, mult: 0.5, tone: 'bad', note: { es: 'Los árboles frenan el viento.', en: 'Trees slow the wind.' } },
    ],
  },

  mina: {
    name: { es: 'Mina', en: 'Mine' },
    icon: '⛏️',
    tags: ['industry'],
    cost: 80000,
    output: 'money',
    desc: { es: 'Extracción minera concesionada. Paga regalías mensuales.', en: 'Licensed mining. Pays monthly royalties.' },
    hint: { es: 'Solo rinde sobre un yacimiento (◆ en el plano).', en: 'Only pays off on a deposit (◆ on the map).' },
    allowed: ['colina', 'montana', 'llanura', 'bosque'],
    monthly: { money: 14000, pollution: 6, approval: -1 },
    rules: [
      { if: { mineral: false }, mult: 0.1, tone: 'bad', note: { es: 'No hay yacimiento: la mina apenas raspa roca estéril.', en: 'No deposit: the mine barely scratches barren rock.' } },
      { if: { riverside: true }, add: { pollution: 5 }, tone: 'bad', note: { es: 'Drenaje ácido hacia el río.', en: 'Acid drainage into the river.' } },
      { if: { terrain: ['bosque'] }, add: { approval: -2 }, tone: 'bad', note: { es: 'Tala del bosque: protestas ambientalistas.', en: 'Forest clearing: environmental protests.' } },
    ],
  },

  puerto: {
    name: { es: 'Puerto comercial', en: 'Commercial port' },
    icon: '⚓',
    tags: ['industry'],
    cost: 160000,
    output: 'money',
    desc: { es: 'Muelle de carga. Comercio, empleo y algo de contaminación.', en: 'Cargo dock. Trade, jobs and some pollution.' },
    hint: { es: 'Parece obvio, pero a los contratistas se les olvida: tiene que estar junto al mar.', en: 'Obvious, but contractors forget: it has to be by the sea.' },
    allowed: ['llanura', 'pantano', 'fertil', 'bosque', 'colina'],
    monthly: { money: 11000, pollution: 3, approval: 2 },
    onBuild: { pop: 600 },
    rules: [
      { if: { coastal: false }, fail: true, tone: 'bad', note: { es: 'El sector no tiene salida al mar.', en: 'The sector has no access to the sea.' } },
      { if: { riverside: true }, mult: 1.25, tone: 'good', note: { es: 'Conexión fluvial con el interior.', en: 'River link to the interior.' } },
    ],
  },

  fabrica: {
    name: { es: 'Fábrica textil', en: 'Textile factory' },
    icon: '🧵',
    tags: ['industry'],
    cost: 70000,
    output: 'money',
    desc: { es: 'Una empresa privada pide licencia. Empleo e impuestos... y consumo y desechos.', en: 'A private company asks for a license. Jobs and taxes... plus consumption and waste.' },
    hint: { es: 'Consume energía y produce basura: revise los balances antes de firmar.', en: 'Uses energy and produces waste: check the balances before signing.' },
    allowed: ['llanura', 'colina', 'fertil', 'pantano', 'bosque'],
    monthly: { money: 8000, energy: -12, waste: 12, pollution: 4 },
    onBuild: { pop: 800 },
    rules: [
      { if: { riverside: true }, add: { money: 1500, pollution: 3 }, tone: 'mixed', note: { es: 'Usa el río para los tintes: más barato, más sucio.', en: 'Uses the river for dyes: cheaper, dirtier.' } },
      { if: { nearCenter: true }, add: { approval: -1 }, tone: 'bad', note: { es: 'Ruido de turnos nocturnos en el centro.', en: 'Night-shift noise downtown.' } },
    ],
  },

  hospital: {
    name: { es: 'Hospital', en: 'Hospital' },
    icon: '🏥',
    tags: ['service'],
    cost: 140000,
    output: 'approval',
    desc: { es: 'Hospital de segundo nivel con urgencias 24 horas.', en: 'Regional hospital with a 24-hour emergency room.' },
    hint: { es: 'Debe quedar accesible para la mayoría.', en: 'It must be reachable for most people.' },
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -6000, approval: 6, energy: -4 },
    onBuild: { approval: 3 },
    rules: [
      { if: { nearCenter: true }, mult: 1.4, tone: 'good', note: { es: 'Cerca del casco urbano: acceso rápido.', en: 'Near the town center: quick access.' } },
      { if: { terrain: ['bosque'] }, mult: 0.6, tone: 'bad', note: { es: 'Vías de acceso difíciles.', en: 'Hard access roads.' } },
    ],
  },

  escuela: {
    name: { es: 'Colegio público', en: 'Public school' },
    icon: '🏫',
    tags: ['service'],
    cost: 55000,
    output: 'approval',
    desc: { es: 'Colegio de primaria y bachillerato.', en: 'Primary and secondary school.' },
    hint: { es: 'Las familias se mudan a donde hay buenos colegios.', en: 'Families move where the good schools are.' },
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -2500, approval: 3, growth: 0.002 },
    onBuild: { approval: 1 },
    rules: [{ if: { nearCenter: true }, mult: 1.3, tone: 'good', note: { es: 'Los niños llegan caminando.', en: 'Kids can walk to school.' } }],
  },

  hotel: {
    name: { es: 'Hotel turístico', en: 'Tourist hotel' },
    icon: '🏨',
    tags: ['industry'],
    tourism: true, // sus ingresos caen con la contaminación
    cost: 90000,
    output: 'money',
    desc: { es: 'Inversión hotelera. Si la ciudad está contaminada, los turistas no vienen.', en: 'Hotel investment. If the city is polluted, tourists stay away.' },
    hint: { es: 'Los turistas pagan por paisaje: mar, montaña o bosque.', en: 'Tourists pay for scenery: sea, mountains or forest.' },
    allowed: ALL_LAND,
    monthly: { money: 7000, approval: 1 },
    rules: [
      { if: { coastal: true }, mult: 1.6, tone: 'good', note: { es: 'Vista al mar.', en: 'Sea view.' } },
      { if: { terrain: ['montana', 'bosque'] }, mult: 1.3, tone: 'good', note: { es: 'Turismo de naturaleza.', en: 'Nature tourism.' } },
    ],
  },

  granja: {
    name: { es: 'Distrito agrícola', en: 'Farming district' },
    icon: '🌾',
    tags: ['industry'],
    cost: 35000,
    output: 'money',
    desc: { es: 'Cooperativa agrícola con apoyo municipal.', en: 'Farm cooperative with town support.' },
    hint: { es: 'La vega fértil junto al río vale oro.', en: 'Fertile bottomland by the river is worth gold.' },
    allowed: ['llanura', 'fertil', 'pantano', 'colina'],
    monthly: { money: 3500, waste: 3 },
    rules: [
      { if: { terrain: ['fertil'] }, mult: 2, tone: 'good', note: { es: 'Vega fértil: cosechas abundantes.', en: 'Fertile bottomland: bountiful harvests.' } },
      { if: { riverside: true }, mult: 1.2, tone: 'good', note: { es: 'Riego fácil desde el río.', en: 'Easy irrigation from the river.' } },
      { if: { terrain: ['colina'] }, mult: 0.5, tone: 'bad', note: { es: 'Pendientes y suelo pobre.', en: 'Slopes and poor soil.' } },
    ],
  },

  barrio: {
    name: { es: 'Urbanización de vivienda', en: 'Housing development' },
    icon: '🏘️',
    tags: ['housing'],
    cost: 60000,
    output: null,
    desc: { es: 'Proyecto de vivienda: más habitantes que pagan impuestos y consumen servicios.', en: 'Housing project: more residents who pay taxes and use services.' },
    hint: { es: 'Más gente = más impuestos, pero también más basura y más demanda de energía.', en: 'More people = more taxes, but also more waste and more energy demand.' },
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -500 },
    onBuild: { pop: 2500 },
    rules: [
      { if: { nearCenter: true }, add: { approval: 1 }, tone: 'good', note: { es: 'Conectada a los servicios del centro.', en: 'Connected to downtown services.' } },
      { if: { terrain: ['fertil'] }, add: { approval: -1 }, tone: 'bad', note: { es: 'Se pierde tierra cultivable.', en: 'Farmland is lost.' } },
    ],
  },

  depuradora: {
    name: { es: 'Planta de tratamiento de aguas', en: 'Water treatment plant' },
    icon: '🚰',
    tags: ['service'],
    cost: 85000,
    output: 'pollution',
    desc: { es: 'Trata las aguas residuales antes de devolverlas al río o al mar.', en: 'Treats wastewater before returning it to the river or sea.' },
    hint: { es: 'Necesita estar junto al agua.', en: 'It needs to be by the water.' },
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -2500, pollution: -7, approval: 2 },
    rules: [
      { if: { waterside: false }, fail: true, tone: 'bad', note: { es: 'Sin río ni mar cerca no hay dónde verter el agua tratada.', en: 'With no river or sea nearby, there is nowhere to release the treated water.' } },
      { if: { riverside: true }, mult: 1.3, tone: 'good', note: { es: 'Limpia el río que atraviesa la ciudad.', en: 'Cleans the river that runs through town.' } },
    ],
  },

  parque: {
    name: { es: 'Parque metropolitano', en: 'Metropolitan park' },
    icon: '🌳',
    tags: ['service'],
    floodProof: true,
    cost: 25000,
    output: 'approval',
    desc: { es: 'Zonas verdes, senderos y canchas.', en: 'Green areas, trails and sports fields.' },
    hint: { es: 'Un parque que nadie visita no sirve de mucho.', en: 'A park nobody visits isn\'t worth much.' },
    allowed: ['llanura', 'colina', 'fertil', 'bosque', 'pantano'],
    monthly: { money: -800, pollution: -2, approval: 2 },
    rules: [
      { if: { nearCenter: true }, mult: 1.5, tone: 'good', note: { es: 'La gente lo usa a diario.', en: 'People use it every day.' } },
      { if: { terrain: ['pantano'] }, add: { pollution: -2 }, tone: 'good', note: { es: 'Restaura el humedal.', en: 'Restores the wetland.' } },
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
  if (!tile) return fail({ es: 'El sector no existe en el plano.', en: 'The sector doesn\'t exist on the map.' });
  const terrain = TERRAIN[tile.terrain];
  const lower = (v, l) => tr(v, l).toLowerCase();
  if (!terrain.buildable) {
    return fail(bi((l) => pick(l, `No se puede construir sobre ${lower(terrain.name, l)}.`, `You can't build on ${lower(terrain.name, l)}.`)));
  }
  if (tile.center) return fail({ es: 'El sector es el casco urbano histórico.', en: 'The sector is the historic town center.' });
  if (tile.building) return fail({ es: 'El sector ya está ocupado.', en: 'The sector is already taken.' });
  if (def.allowed && !def.allowed.includes(tile.terrain)) {
    return fail(
      bi((l) =>
        pick(
          l,
          `El terreno (${lower(terrain.name, l)}) no sirve para ${lower(def.name, l)}.`,
          `The ground (${lower(terrain.name, l)}) is no good for a ${lower(def.name, l)}.`,
        ),
      ),
    );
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
    res.notes.push({ es: 'Terreno inundable: habrá crecientes.', en: 'Floodable ground: there will be floods.' });
  }

  for (const k of Object.keys(res.monthly)) {
    const v = res.monthly[k];
    if (k === 'money') res.monthly[k] = Math.round(v / 100) * 100;
    else if (k !== 'growth') res.monthly[k] = Math.round(v * 10) / 10;
  }
  return res;
}
