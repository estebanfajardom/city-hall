// Generación de los documentos que llegan a la bandeja cada mes,
// y de las respuestas a las contraofertas (llegan el mes siguiente).
//
// Además del contenido, cada documento trae su presentación (todo aleatorio):
//   container   'manila' | 'envelope' | 'folder' | 'small'   en qué llega
//   style       'typed' | 'print' | 'hand'                     máquina de escribir, computador, a mano
//   letterhead  'contractor' | 'classic' | 'calligraphic' | 'modern' | 'none'
//   paper       { tone, age, folds }                           color y desgaste del papel
//   signer      { name, role }                                 quién firma
//
// Los textos que quedan guardados (title, body, note, from, role) se crean con bi() en los
// dos idiomas: { es, en }. Las vistas los leen con tr(). Los nombres propios no se traducen.
import { BUILDINGS, evaluateSite } from './data/buildings.js';
import { NEIGHBOR_TYPES, TRADE_KINDS } from './data/cities.js';
import { TERRAIN } from './data/terrain.js';
import { biomeOf } from './data/countries.js';
import { resourceActive, nearQuarry, QUARRY_DISCOUNT } from './resources.js';
import { alertThisMonth, damagedBuildings, rebuildCost, DISASTERS } from './risk.js';
import { RIBBON_COST } from './plan.js';
import { papersDocs } from './papers.js';
import { POLICIES, BARRIOS, VEREDAS } from './data/policies.js';
import { person } from './data/names.js';
import { isBuildable } from './map.js';
import { computeBalance, clamp } from './economy.js';
import { marketDocs, makeLoanOffer } from './offers.js';
import { bribeDocs, makeBribe, liarFactor } from './corruption.js';
import { debtIndicators, restrictions } from './banking.js';
import { money } from './format.js';
import { tr, bi, pick } from './i18n.js';

const FOLDER_COLORS = ['#5c1f24', '#1d3049', '#23402c', '#2b2420', '#4a2c18'];
const WAX_COLORS = ['#8e1d1d', '#2c3f73', '#1f5136', '#5a2a6b', '#7a5410'];
const PAPER_TONES = ['#f6efdc', '#f3ead3', '#efe6cf', '#f8f4ea', '#f1e7cc'];

// Dependencias propias de la alcaldía (clave: el `from` en español) -> cargo de quien firma
const SECRETARIATS = {
  'Secretaría de Hacienda': { es: 'Secretario(a) de Hacienda', en: 'Treasury Secretary' },
  'Secretaría de Cultura': { es: 'Secretario(a) de Cultura', en: 'Culture Secretary' },
  'Secretaría de Educación': { es: 'Secretario(a) de Educación', en: 'Education Secretary' },
  'Secretaría de Movilidad': { es: 'Secretario(a) de Movilidad', en: 'Transportation Secretary' },
  'Empresa Municipal de Aseo': { es: 'Gerente', en: 'General Manager' },
  'Empresa de Energía Municipal': { es: 'Gerente', en: 'General Manager' },
  'Secretaría de Ambiente': { es: 'Secretario(a) de Ambiente', en: 'Environment Secretary' },
  'Oficina de Gestión del Riesgo': { es: 'Jefe(a) de Gestión del Riesgo', en: 'Head of Disaster Risk' },
};
const LEGAL_REP = { es: 'Representante legal', en: 'Legal representative' };

function newDoc(state, kind, extra = {}) {
  state.folio += 1;
  return { id: `d${state.folio}`, folio: state.folio, month: state.month, kind, tilt: 0, ...extra };
}

function dress(rng, doc, look) {
  return {
    ...doc,
    day: rng.int(1, 28),
    paper: { tone: rng.pick(PAPER_TONES), age: Math.round(rng.range(0, 1) * 100) / 100, folds: rng.chance(0.6) },
    folderColor: rng.pick(FOLDER_COLORS),
    wax: rng.pick(WAX_COLORS),
    ...look,
  };
}

export function generateMonthDocs(state, rng) {
  const docs = [];
  if (state.month === 1) docs.push(welcomeLetter(state, rng));
  // v0.8: el Plan de Desarrollo (elegir 3 promesas) llega justo después de la carta
  if (state.month === 1 && state.plan && !state.plan.picks) docs.push(makePlan(state, rng));
  docs.push(...state.mail.splice(0));

  const bal = computeBalance(state);
  const used = { tiles: new Set(), types: new Set(), cities: new Set() };
  const plan = ['proposal', 'proposal', 'trade', rng.chance(0.75) ? 'policy' : 'proposal'];
  if (state.month >= 6) plan.push(rng.pick(['proposal', 'trade', 'policy']));

  for (const kind of rng.shuffle(plan)) {
    const d =
      kind === 'proposal' ? makeProposal(state, rng, bal, used) : kind === 'trade' ? makeTrade(state, rng, used) : makePolicy(state, rng);
    if (d) docs.push(d);
  }
  // Ofertas de crédito y plan de salvamento (v0.4; nunca en el mes 1)
  docs.push(...marketDocs(state, rng, newDoc, dress));
  // Sobres sin remitente (v0.5; nunca en el mes 1)
  docs.push(...bribeDocs(state, rng, { newDoc, dress, debtLight: debtIndicators(state).light, noCreditOpen: restrictions(state).noCredit > 0 }));
  // Papeles (v0.9): cuentas de cobro (algunas falsas) y demandas por las que no se pagaron
  docs.push(...papersDocs(state, rng, { newDoc, dress }));
  // Gestión del riesgo (v0.7; solo en partidas con tipo de municipio): alertas y reconstrucción pendiente
  if (state.risk) {
    const alert = alertThisMonth(state);
    if (alert) docs.unshift(makeAlert(state, rng, alert));
    if (damagedBuildings(state).length) docs.push(makeRebuild(state, rng));
  }
  // v0.8: invitación a inaugurar la obra más grande que terminó el mes pasado (arriba de la bandeja)
  if (state.ribbon) {
    docs.unshift(makeRibbon(state, rng, state.ribbon));
    state.ribbon = null;
  }
  for (const d of docs) d.tilt = Math.round(rng.range(-1.4, 1.4) * 10) / 10;
  return docs;
}

// ---------------------------------------------------------------------------
// Plan de Desarrollo (v0.8)
// ---------------------------------------------------------------------------
function makePlan(state, rng) {
  return dress(rng, newDoc(state, 'plan', { from: { es: 'Secretaría de Planeación', en: 'Planning Department' }, sel: [] }), {
    container: 'folder',
    style: 'print',
    letterhead: 'modern',
    ours: true,
    signer: { name: person(rng).name, role: { es: 'Secretario(a) de Planeación', en: 'Planning Secretary' } },
  });
}

function makeRibbon(state, rng, r) {
  const cost = Math.round((RIBBON_COST * (state.rules.costMult || 1)) / 100) * 100;
  return dress(
    rng,
    newDoc(state, 'ribbon', { type: r.type, x: r.x, y: r.y, cost, from: { es: 'Secretaría de Gobierno', en: 'Government Department' } }),
    {
      container: 'envelope',
      style: 'print',
      letterhead: 'calligraphic',
      ours: true,
      signer: { name: person(rng).name, role: { es: 'Jefe(a) de Protocolo', en: 'Head of Protocol' } },
    },
  );
}

// ---------------------------------------------------------------------------
// Gestión del riesgo (v0.7)
// ---------------------------------------------------------------------------
const GEO = ['erupcion', 'terremoto', 'deslizamiento', 'tsunami'];
const ALERT_TEXT = {
  erupcion: {
    2: {
      es: 'El volcán pasa a alerta AMARILLA: aumentó la sismicidad y hay emisión de gases. No se descarta una erupción en las próximas semanas.',
      en: 'The volcano moves to YELLOW alert: earthquakes are up and it is venting gas. An eruption in the coming weeks cannot be ruled out.',
    },
    1: {
      es: 'Alerta NARANJA: la erupción es probable en días o semanas. Se recomienda preparar la evacuación de las zonas cercanas.',
      en: 'ORANGE alert: an eruption is likely within days or weeks. We recommend preparing to evacuate nearby areas.',
    },
  },
  huracan: { 1: { es: 'Una tormenta tropical se fortalece en el Caribe y podría tocar tierra como huracán el próximo mes.', en: 'A tropical storm is strengthening in the Caribbean and could make landfall as a hurricane next month.' } },
  inundacion: { 1: { es: 'Lluvias muy por encima de lo normal: los ríos están crecidos y podrían desbordarse el próximo mes.', en: 'Rainfall far above normal: rivers are swollen and could overflow next month.' } },
  sequia: {
    2: { es: 'Se confirma el fenómeno de El Niño: vienen meses muy secos.', en: 'El Niño is confirmed: very dry months are ahead.' },
    1: { es: 'Los acueductos rurales están casi secos. Lo peor de la sequía llegará el próximo mes.', en: 'Rural water systems are almost dry. The worst of the drought will hit next month.' },
  },
  incendio: { 1: { es: 'Ola de calor y vegetación seca: el riesgo de incendios forestales es muy alto.', en: 'Heat wave and dry vegetation: the wildfire risk is very high.' } },
  tsunami: { 1: { es: 'Las boyas registran actividad sísmica anómala bajo el mar: riesgo alto de tsunami en la costa.', en: 'Buoys are recording unusual seismic activity under the sea: high tsunami risk on the coast.' } },
  deslizamiento: { 1: { es: 'Los sensores de las laderas registran movimiento: riesgo alto de deslizamientos.', en: 'Slope sensors are recording movement: high landslide risk.' } },
  vendaval: { 1: { es: 'Se pronostican vientos muy fuertes para el próximo mes.', en: 'Very strong winds are forecast for next month.' } },
};

function makeAlert(state, rng, alert) {
  const geo = GEO.includes(alert.kind);
  const texts = ALERT_TEXT[alert.kind];
  const text = texts[alert.stage] || texts[1];
  const cost = state.risk.ready ? 0 : Math.round((rng.range(10000, 16000) * (state.rules.costMult || 1)) / 1000) * 1000;
  return dress(
    rng,
    newDoc(state, 'alert', { disaster: alert.kind, stage: alert.stage, falseAlarm: alert.falseAlarm, cost, text, from: geo ? { es: 'Servicio Geológico Nacional', en: 'National Geological Service' } : { es: 'Instituto Nacional de Meteorología', en: 'National Weather Institute' } }),
    {
      container: 'envelope',
      style: 'print',
      letterhead: 'classic',
      signer: { name: person(rng).name, role: { es: 'Director(a) técnico(a)', en: 'Technical Director' } },
    },
  );
}

function makeRebuild(state, rng) {
  return dress(
    rng,
    newDoc(state, 'rebuild', { cost: rebuildCost(state), from: { es: 'Oficina de Gestión del Riesgo', en: 'Disaster Risk Office' } }),
    {
      container: 'folder',
      style: 'print',
      letterhead: 'modern',
      ours: true,
      signer: { name: person(rng).name, role: { es: 'Jefe(a) de Gestión del Riesgo', en: 'Head of Disaster Risk' } },
    },
  );
}

/** Lo que llega justo después del desastre (game.js → dispatchEmergency). */
export function disasterDocs(state, rng, report) {
  const docs = [];
  const raw = damagedBuildings(state).reduce((s, b) => s + Math.round((b.cost || BUILDINGS[b.type].cost) * 0.35), 0);
  const amount = Math.round(Math.max(15000, raw * 0.5 + report.victims * 40) / 1000) * 1000;
  docs.push(
    dress(
      rng,
      newDoc(state, 'aid', { amount, disaster: report.kind, from: { es: 'Unidad Nacional para la Gestión del Riesgo', en: 'National Disaster Risk Management Unit' } }),
      {
        container: 'envelope',
        style: 'print',
        letterhead: 'classic',
        signer: { name: person(rng).name, role: { es: 'Director(a) general', en: 'Director General' } },
      },
    ),
  );
  if (damagedBuildings(state).length) docs.push(makeRebuild(state, rng));
  // Siempre aparece alguien que quiere hacer negocio con la tragedia
  const k = makeBribe(state, rng, { newDoc, dress }, 'kickback');
  k.reconstruction = true;
  k.amount = Math.round((k.amount * 1.3) / 1000) * 1000;
  docs.push(k);
  for (const d of docs) d.tilt = Math.round(rng.range(-1.4, 1.4) * 10) / 10;
  return docs;
}
export { DISASTERS };

/** Sobre sin remitente fijo (el del tutorial). */
export function tutorialBribe(state, rng) {
  const d = makeBribe(state, rng, { newDoc, dress }, 'kickback');
  d.tilt = Math.round(rng.range(-1.4, 1.4) * 10) / 10;
  return d;
}

/** Oferta de crédito con trampas fijas (la del tutorial). */
export function tutorialOffer(state, rng, traps) {
  const d = makeLoanOffer(state, rng, newDoc, dress, { traps });
  d.tilt = Math.round(rng.range(-1.4, 1.4) * 10) / 10;
  return d;
}

function welcomeLetter(state, rng) {
  const sec = state.staff.secretary;
  const she = state.honorific === 'alcaldesa';
  const biome = biomeOf(state.map.biome); // v0.6: qué tipo de municipio le tocó
  const body = (l) =>
    l === 'en'
      ? [
          `Welcome, ${state.mayorName ? `Mayor ${state.mayorName}` : she ? 'Madam Mayor' : 'Mr. Mayor'}. The essentials, in writing:`,
          '1. Stamp each document APPROVED or REJECTED. The card on top sums up what it costs and what it gives.',
          '2. Permits point to a sector of the map. Check the ground yourself: some contractors lie. You can RELOCATE the project (+10%).',
          '3. You can haggle with neighboring towns with a COUNTEROFFER. Don\'t overdo it.',
          '4. Need money? The phone puts you through to the banks. Read the fine print.',
          '5. When the inbox is empty, sign the month-end close.',
          `Urgent: the dump is about to collapse and there won't be enough energy. Your term lasts ${state.maxMonths} months; then people vote.`,
          ...(biome ? [biome.blurb.en] : []),
        ]
      : [
          `${she ? 'Bienvenida' : 'Bienvenido'}, ${she ? 'señora alcaldesa' : 'señor alcalde'}${state.mayorName ? ` ${state.mayorName}` : ''}. Lo esencial, por escrito:`,
          '1. Selle cada documento: APROBADO o RECHAZADO. La ficha de arriba resume lo que cuesta y lo que da.',
          '2. Las licencias señalan un sector del plano. Revise el terreno usted mismo: hay contratistas que mienten. Puede REUBICAR la obra (+10%).',
          '3. Con los vecinos se negocia con una CONTRAOFERTA. Sin abusar.',
          '4. ¿Necesita dinero? El teléfono lo comunica con los bancos. Lea la letra pequeña.',
          '5. Con la bandeja vacía, firme el cierre del mes.',
          `Urgente: el vertedero está por colapsar y la energía no va a alcanzar. Su periodo dura ${state.maxMonths} meses; al final, la gente vota.`,
          ...(biome ? [biome.blurb.es] : []),
        ];
  return dress(
    rng,
    newDoc(state, 'letter', {
      from: bi((l) => pick(l, `Despacho de la Alcaldía de ${state.cityName}`, `Office of the Mayor of ${state.cityName}`)),
      title: { es: 'Instrucciones para el nuevo Despacho', en: 'Instructions for the new Office' },
      body: bi((l) => body(l).join('\n\n')),
    }),
    {
      container: 'folder',
      style: 'typed',
      letterhead: 'classic',
      ours: true,
      signer: {
        name: sec.name,
        role: sec.female
          ? { es: 'Secretaria privada del Despacho', en: 'Private Secretary to the Mayor' }
          : { es: 'Secretario privado del Despacho', en: 'Private Secretary to the Mayor' },
      },
    },
  );
}

function makeProposal(state, rng, bal, used) {
  const wastePressure = bal.wasteGen > bal.wasteCap * 0.8 || state.oldLandfill < 40;
  const energyPressure = bal.energyDemand > bal.energyProd * 0.9;
  // v0.6: las obras nuevas solo en partidas con tipo de municipio, y si el plano tiene el recurso
  const entries = Object.entries(BUILDINGS)
    .filter(([id, def]) => !used.types.has(id) && (!def.geo || state.map.biome) && (!def.needs || def.needs(state.map)))
    .map(([id, def]) => {
      let w = def.weight ?? 1;
      if (wastePressure && def.tags.includes('waste')) w *= 3;
      if (energyPressure && def.tags.includes('energy')) w *= 3;
      return [id, w];
    });
  const type = rng.weighted(entries);
  const def = BUILDINGS[type];

  const free = state.map.tiles.filter((t) => isBuildable(t) && !used.tiles.has(`${t.x},${t.y}`));
  if (!free.length) return null;

  // 50%: buen sitio · 35%: terreno plausible · 15%: cualquier cosa (contratistas creativos)
  let tile = null;
  const roll = rng.next();
  if (roll < 0.5) {
    const good = free.filter((t) => {
      const r = evaluateSite(type, state.map, t.x, t.y);
      return r.ok && r.bad === 0;
    });
    if (good.length) tile = rng.pick(good);
  }
  if (!tile && roll < 0.85) {
    const plausible = free.filter((t) => !def.allowed || def.allowed.includes(t.terrain) || def.allowed.includes(TERRAIN[t.terrain].like));
    if (plausible.length) tile = rng.pick(plausible);
  }
  if (!tile) tile = rng.pick(free);

  // Contratista recurrente. Los menos honestos "maquillan" más el estudio de suelos.
  const ci = rng.int(0, state.contractors.length - 1);
  const contractor = state.contractors[ci];
  const res = evaluateSite(type, state.map, tile.x, tile.y);
  let claimed = tile.terrain;
  // Desde el mes 2 la reputación del Despacho cuenta: con un alcalde corrupto mienten más (v0.5)
  const rep = state.month >= 2 ? liarFactor(state) : 1;
  const lieChance = clamp(state.rules.liarChance * (1.5 - contractor.honesty) * rep, 0, 0.95);
  if ((!res.ok || res.bad > 0) && rng.chance(lieChance)) {
    const options = (def.allowed || ['llanura']).filter((t) => t !== 'pantano' && t !== tile.terrain);
    claimed = options.length ? rng.pick(options) : 'llanura';
  }

  used.tiles.add(`${tile.x},${tile.y}`);
  used.types.add(type);
  let cost = Math.round((def.cost * state.rules.costMult * rng.range(0.9, 1.2)) / 1000) * 1000;
  // v0.6: con cantera propia cerca, la piedra sale más barata
  const quarry = nearQuarry(state, tile.x, tile.y) && type !== 'cantera';
  if (quarry) cost = Math.round((cost * (1 - QUARRY_DISCOUNT)) / 1000) * 1000;
  return dress(
    rng,
    newDoc(state, 'proposal', {
      type,
      x: tile.x,
      y: tile.y,
      cost,
      floor: Math.round((cost * rng.range(0.78, 0.93)) / 1000) * 1000, // lo mínimo que aceptaría (oculto)
      claimedTerrain: claimed,
      contractor: ci,
      from: contractor.name,
      round: 1,
      relocated: false,
      noCounter: false,
      note: null,
      ...(quarry ? { quarry: true } : {}),
    }),
    {
      container: 'manila',
      style: rng.chance(0.55) ? 'typed' : 'print',
      letterhead: 'contractor',
      signer: { name: contractor.rep, role: LEGAL_REP },
    },
  );
}

function makeTrade(state, rng, used) {
  const entries = [];
  for (const [cid, n] of Object.entries(state.neighbors)) {
    const rel = state.relations[cid];
    if (used.cities.has(cid) || rel < 10) continue;
    for (const kind of NEIGHBOR_TYPES[n.archetype].trades) entries.push([{ cid, kind }, Math.max(0.2, rel / 50)]);
    // v0.6: cualquier vecino nos compra lo que sacamos de la tierra, si la obra está funcionando
    if (state.map.biome) {
      for (const [kind, k] of Object.entries(TRADE_KINDS)) {
        if (k.needs && resourceActive(state, k.needs)) entries.push([{ cid, kind }, Math.max(0.2, rel / 50) * 0.6]);
      }
    }
  }
  if (!entries.length) return null;
  const { cid, kind } = rng.weighted(entries);
  used.cities.add(cid);

  const k = TRADE_KINDS[kind];
  const amount = rng.int(2, k.resource === 'waste' ? 5 : 4) * 5;
  const price = Math.round((k.base * rng.range(0.8, 1.15)) / 5) * 5;
  const months = rng.pick([6, 9, 12]);
  // Margen de negociación oculto: mejor relación = más flexibles
  const flex = clamp(rng.range(0.08, 0.35) + (state.relations[cid] - 50) / 400 + (state.rules.flex || 0), 0.02, 0.5);
  const reservation = Math.round(k.weReceive ? price * (1 + flex) : price * (1 - flex));
  const n = state.neighbors[cid];
  return dress(
    rng,
    newDoc(state, 'trade', { city: cid, tradeKind: kind, amount, price, months, reservation, round: 1, noCounter: false }),
    tradeLook(rng, n),
  );
}

function tradeLook(rng, n) {
  return {
    container: 'envelope',
    style: rng.chance(0.5) ? 'print' : 'typed',
    letterhead: rng.chance(0.5) ? 'classic' : 'calligraphic',
    signer: { name: n.mayor.name, role: n.mayor.female ? { es: 'Alcaldesa municipal', en: 'Mayor' } : { es: 'Alcalde municipal', en: 'Mayor' } },
  };
}

function makePolicy(state, rng) {
  const avail = Object.entries(POLICIES).filter(([id, p]) => !state.recentPolicies.includes(id) && (!p.cond || p.cond(state)));
  if (!avail.length) return null;
  const [id, p] = rng.pick(avail);
  state.recentPolicies.push(id);
  if (state.recentPolicies.length > 6) state.recentPolicies.shift();

  if (p.petition) {
    const signer = person(rng);
    return dress(rng, newDoc(state, 'policy', { policy: id }), {
      container: 'small',
      style: 'hand',
      letterhead: 'none',
      from: (() => {
        const barrio = rng.pick(BARRIOS);
        const vereda = rng.pick(VEREDAS);
        return bi((l) => tr(p.from, l).replace('{barrio}', barrio).replace('{vereda}', vereda));
      })(),
      signatures: rng.int(23, 180),
      signer: {
        name: signer.name,
        role: signer.female ? { es: 'Presidenta de la junta', en: 'Board President' } : { es: 'Presidente de la junta', en: 'Board President' },
      },
    });
  }
  const signer = person(rng);
  const internal = tr(p.from, 'es') in SECRETARIATS;
  return dress(rng, newDoc(state, 'policy', { policy: id }), {
    container: internal ? 'folder' : 'envelope',
    style: rng.chance(0.6) ? 'print' : 'typed',
    letterhead: internal ? 'modern' : 'classic',
    ours: internal,
    from: p.from,
    signer: { name: signer.name, role: SECRETARIATS[tr(p.from, 'es')] || LEGAL_REP },
  });
}

// ---------------------------------------------------------------------------
// Respuestas a contraofertas
// ---------------------------------------------------------------------------
export function scheduleTradeReply(state, doc, ask, rng) {
  const k = TRADE_KINDS[doc.tradeKind];
  const n = state.neighbors[doc.city];
  const r = doc.reservation;
  const accept = k.weReceive ? ask <= r : ask >= r;
  const insult = k.weReceive ? ask > r * 1.45 : ask < r * 0.6;
  const next = state.month + 1;
  const from = bi((l) => pick(l, `Alcaldía de ${n.name}`, `City Hall of ${n.name}`));
  const letter = (extra) => dress(rng, newDoc(state, 'letter', { month: next, from, city: doc.city, ...extra }), tradeLook(rng, n));
  const unit = (l) => tr(k.unitShort, l);

  if (accept) {
    state.mail.push(
      letter({
        title: { es: 'Respuesta a su contraoferta: ACEPTADA', en: 'Reply to your counteroffer: ACCEPTED' },
        body: bi((l) =>
          pick(
            l,
            `Hemos estudiado su propuesta de ${money(ask, l)} por ${unit(l)} y la aceptamos.\n\nAl archivar esta carta queda en firme el convenio por ${doc.months} meses.`,
            `We have studied your proposal of ${money(ask, l)} per ${unit(l)} and we accept it.\n\nWhen you file this letter, the agreement becomes binding for ${doc.months} months.`,
          ),
        ),
        contract: { city: doc.city, kind: doc.tradeKind, amount: doc.amount, price: ask, months: doc.months },
        effects: { relation: { [doc.city]: 2 } },
      }),
    );
  } else if (insult) {
    state.relations[doc.city] = clamp(state.relations[doc.city] - 12, 0, 100);
    state.mail.push(
      letter({
        title: { es: 'Respuesta a su contraoferta: RECHAZADA', en: 'Reply to your counteroffer: REJECTED' },
        body: bi((l) =>
          pick(
            l,
            `Pedir ${money(ask, l)} por ${unit(l)} no es una contraoferta, es una ofensa.\n\nDamos por terminada esta negociación. Tomaremos nota de la actitud de su administración.`,
            `Asking ${money(ask, l)} per ${unit(l)} is not a counteroffer, it's an insult.\n\nWe consider this negotiation over. We will take note of your administration's attitude.`,
          ),
        ),
      }),
    );
  } else if (doc.round >= 3) {
    state.relations[doc.city] = clamp(state.relations[doc.city] - 3, 0, 100);
    state.mail.push(
      letter({
        title: { es: 'Fin de la negociación', en: 'End of negotiations' },
        body: {
          es: 'Después de varias rondas no logramos un acuerdo. Buscaremos otras opciones.',
          en: 'After several rounds we could not reach an agreement. We will look at other options.',
        },
      }),
    );
  } else {
    const newPrice = Math.round((doc.price + (r - doc.price) * rng.range(0.5, 0.85)) / 5) * 5;
    const round = doc.round + 1;
    state.mail.push(
      dress(rng, { ...doc, ...newDoc(state, 'trade', { month: next }), price: newPrice, round, prevAsk: ask, noCounter: round >= 3 }, tradeLook(rng, n)),
    );
  }
}

export function scheduleContractorReply(state, doc, ask, rng) {
  const next = state.month + 1;
  const resend = (cost, note) =>
    state.mail.push(
      dress(rng, { ...doc, ...newDoc(state, 'proposal', { month: next }), cost, round: doc.round + 1, noCounter: true, note }, {
        container: 'manila',
        style: doc.style,
        letterhead: 'contractor',
        signer: doc.signer,
      }),
    );

  if (ask >= doc.floor) {
    resend(
      ask,
      bi((l) => pick(l, `${doc.from} acepta el valor propuesto por el Despacho: ${money(ask, l)}.`, `${doc.from} accepts the amount proposed by the Office: ${money(ask, l)}.`)),
    );
  } else if (ask >= doc.floor * 0.85) {
    resend(
      doc.floor,
      bi((l) =>
        pick(
          l,
          `${doc.from} no acepta ${money(ask, l)}. Su precio final e innegociable es ${money(doc.floor, l)}.`,
          `${doc.from} does not accept ${money(ask, l)}. Its final, non-negotiable price is ${money(doc.floor, l)}.`,
        ),
      ),
    );
  } else {
    state.mail.push(
      dress(
        rng,
        newDoc(state, 'letter', {
          month: next,
          from: doc.from,
          contractor: doc.contractor,
          title: { es: 'Retiro de la solicitud de licencia', en: 'Withdrawal of the permit application' },
          body: bi((l) =>
            pick(
              l,
              `Con ${money(ask, l)} no cubrimos ni los materiales. Retiramos nuestra propuesta de ${tr(BUILDINGS[doc.type].name, l).toLowerCase()}.\n\nQuedamos atentos a futuras convocatorias.`,
              `${money(ask, l)} doesn't even cover the materials. We are withdrawing our ${tr(BUILDINGS[doc.type].name, l).toLowerCase()} proposal.\n\nWe remain available for future tenders.`,
            ),
          ),
        }),
        { container: 'envelope', style: doc.style, letterhead: 'contractor', signer: doc.signer },
      ),
    );
  }
}
