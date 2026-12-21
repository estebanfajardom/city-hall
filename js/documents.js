// Generación de los documentos que llegan a la bandeja cada mes,
// y de las respuestas a las contraofertas (llegan el mes siguiente).
//
// Además del contenido, cada documento trae su presentación (todo aleatorio):
//   container   'manila' | 'envelope' | 'folder' | 'small'   en qué llega
//   style       'typed' | 'print' | 'hand'                     máquina de escribir, computador, a mano
//   letterhead  'contractor' | 'classic' | 'calligraphic' | 'modern' | 'none'
//   paper       { tone, age, folds }                           color y desgaste del papel
//   signer      { name, role }                                 quién firma
import { BUILDINGS, evaluateSite } from './data/buildings.js';
import { NEIGHBOR_TYPES, TRADE_KINDS } from './data/cities.js';
import { POLICIES, BARRIOS, VEREDAS } from './data/policies.js';
import { person } from './data/names.js';
import { isBuildable } from './map.js';
import { computeBalance, clamp } from './economy.js';
import { money } from './format.js';

const FOLDER_COLORS = ['#5c1f24', '#1d3049', '#23402c', '#2b2420', '#4a2c18'];
const WAX_COLORS = ['#8e1d1d', '#2c3f73', '#1f5136', '#5a2a6b', '#7a5410'];
const PAPER_TONES = ['#f6efdc', '#f3ead3', '#efe6cf', '#f8f4ea', '#f1e7cc'];

const SECRETARIATS = {
  'Secretaría de Hacienda': 'Secretario(a) de Hacienda',
  'Secretaría de Cultura': 'Secretario(a) de Cultura',
  'Secretaría de Educación': 'Secretario(a) de Educación',
  'Secretaría de Movilidad': 'Secretario(a) de Movilidad',
  'Empresa Municipal de Aseo': 'Gerente',
  'Empresa de Energía Municipal': 'Gerente',
};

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
  for (const d of docs) d.tilt = Math.round(rng.range(-1.4, 1.4) * 10) / 10;
  return docs;
}

function welcomeLetter(state, rng) {
  const sec = state.staff.secretary;
  const treat = state.honorific === 'alcaldesa' ? 'señora alcaldesa' : 'señor alcalde';
  return dress(
    rng,
    newDoc(state, 'letter', {
      from: `Despacho de la Alcaldía de ${state.cityName}`,
      title: 'Instrucciones para el nuevo Despacho',
      body: [
        `${state.honorific === 'alcaldesa' ? 'Bienvenida' : 'Bienvenido'}, ${treat}. Le dejo por escrito cómo funciona esta oficina:`,
        '1. Cada mes llegan documentos a la bandeja de entrada. Tómelos uno por uno, léalos y séllelos: APROBADO o RECHAZADO.',
        '2. Las licencias de construcción indican un sector del plano (por ejemplo, C4). Verifique el terreno usted mismo: los contratistas no siempre dicen la verdad en sus estudios de suelos, y algunos mienten más que otros. Si el sitio no le convence, puede REUBICAR la obra (cuesta un 10% más).',
        '3. Los convenios con municipios vecinos permiten vender o comprar energía, y recibir o enviar basura. Si el precio no le gusta, mande una CONTRAOFERTA... sin abusar: los vecinos se ofenden.',
        '4. Si necesita plata, levante el teléfono: Hacienda lo comunica con los bancos. Compare bien, que no todos cobran lo mismo, y cuide el semáforo de endeudamiento.',
        '5. Cuando la bandeja quede vacía, firme el cierre del mes y lea el periódico.',
        `Dos asuntos urgentes: el vertedero municipal está a punto de colapsar y la demanda de energía crece con la población. Su periodo dura ${state.maxMonths} meses; al final, la gente vota.`,
      ].join('\n\n'),
    }),
    {
      container: 'folder',
      style: 'typed',
      letterhead: 'classic',
      ours: true,
      signer: { name: sec.name, role: 'Secretaria privada del Despacho' },
    },
  );
}

function makeProposal(state, rng, bal, used) {
  const wastePressure = bal.wasteGen > bal.wasteCap * 0.8 || state.oldLandfill < 40;
  const energyPressure = bal.energyDemand > bal.energyProd * 0.9;
  const entries = Object.entries(BUILDINGS)
    .filter(([id]) => !used.types.has(id))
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
    const plausible = free.filter((t) => !def.allowed || def.allowed.includes(t.terrain));
    if (plausible.length) tile = rng.pick(plausible);
  }
  if (!tile) tile = rng.pick(free);

  // Contratista recurrente. Los menos honestos "maquillan" más el estudio de suelos.
  const ci = rng.int(0, state.contractors.length - 1);
  const contractor = state.contractors[ci];
  const res = evaluateSite(type, state.map, tile.x, tile.y);
  let claimed = tile.terrain;
  const lieChance = clamp(state.rules.liarChance * (1.5 - contractor.honesty), 0, 0.95);
  if ((!res.ok || res.bad > 0) && rng.chance(lieChance)) {
    const options = (def.allowed || ['llanura']).filter((t) => t !== 'pantano' && t !== tile.terrain);
    claimed = options.length ? rng.pick(options) : 'llanura';
  }

  used.tiles.add(`${tile.x},${tile.y}`);
  used.types.add(type);
  const cost = Math.round((def.cost * state.rules.costMult * rng.range(0.9, 1.2)) / 1000) * 1000;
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
    }),
    {
      container: 'manila',
      style: rng.chance(0.55) ? 'typed' : 'print',
      letterhead: 'contractor',
      signer: { name: contractor.rep, role: 'Representante legal' },
    },
  );
}

function makeTrade(state, rng, used) {
  const entries = [];
  for (const [cid, n] of Object.entries(state.neighbors)) {
    const rel = state.relations[cid];
    if (used.cities.has(cid) || rel < 10) continue;
    for (const kind of NEIGHBOR_TYPES[n.archetype].trades) entries.push([{ cid, kind }, Math.max(0.2, rel / 50)]);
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
    signer: { name: n.mayor.name, role: n.mayor.female ? 'Alcaldesa municipal' : 'Alcalde municipal' },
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
      from: p.from.replace('{barrio}', rng.pick(BARRIOS)).replace('{vereda}', rng.pick(VEREDAS)),
      signatures: rng.int(23, 180),
      signer: { name: signer.name, role: signer.female ? 'Presidenta de la junta' : 'Presidente de la junta' },
    });
  }
  const signer = person(rng);
  const internal = p.from in SECRETARIATS;
  return dress(rng, newDoc(state, 'policy', { policy: id }), {
    container: internal ? 'folder' : 'envelope',
    style: rng.chance(0.6) ? 'print' : 'typed',
    letterhead: internal ? 'modern' : 'classic',
    ours: internal,
    from: p.from,
    signer: { name: signer.name, role: SECRETARIATS[p.from] || 'Representante legal' },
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
  const letter = (extra) => dress(rng, newDoc(state, 'letter', { month: next, from: `Alcaldía de ${n.name}`, city: doc.city, ...extra }), tradeLook(rng, n));

  if (accept) {
    state.mail.push(
      letter({
        title: 'Respuesta a su contraoferta: ACEPTADA',
        body: `Hemos estudiado su propuesta de ${money(ask)} por ${k.unitShort} y la aceptamos.\n\nAl archivar esta carta queda en firme el convenio por ${doc.months} meses.`,
        contract: { city: doc.city, kind: doc.tradeKind, amount: doc.amount, price: ask, months: doc.months },
        effects: { relation: { [doc.city]: 2 } },
      }),
    );
  } else if (insult) {
    state.relations[doc.city] = clamp(state.relations[doc.city] - 12, 0, 100);
    state.mail.push(
      letter({
        title: 'Respuesta a su contraoferta: RECHAZADA',
        body: `Pedir ${money(ask)} por ${k.unitShort} no es una contraoferta, es una ofensa.\n\nDamos por terminada esta negociación. Tomaremos nota de la actitud de su administración.`,
      }),
    );
  } else if (doc.round >= 3) {
    state.relations[doc.city] = clamp(state.relations[doc.city] - 3, 0, 100);
    state.mail.push(letter({ title: 'Fin de la negociación', body: 'Después de varias rondas no logramos un acuerdo. Buscaremos otras opciones.' }));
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
    resend(ask, `${doc.from} acepta el valor propuesto por el Despacho: ${money(ask)}.`);
  } else if (ask >= doc.floor * 0.85) {
    resend(doc.floor, `${doc.from} no acepta ${money(ask)}. Su precio final e innegociable es ${money(doc.floor)}.`);
  } else {
    state.mail.push(
      dress(
        rng,
        newDoc(state, 'letter', {
          month: next,
          from: doc.from,
          contractor: doc.contractor,
          title: 'Retiro de la solicitud de licencia',
          body: `Con ${money(ask)} no cubrimos ni los materiales. Retiramos nuestra propuesta de ${BUILDINGS[doc.type].name.toLowerCase()}.\n\nQuedamos atentos a futuras convocatorias.`,
        }),
        { container: 'envelope', style: doc.style, letterhead: 'contractor', signer: doc.signer },
      ),
    );
  }
}
