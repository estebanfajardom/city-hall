// Reglas del juego: crear partida, tomar documentos, decidir, créditos, cerrar el mes.
// Sin DOM: la interfaz (ui.js) solo llama estas funciones y redibuja.
// Los mensajes que devuelven (toasts) salen en el idioma actual con T().
import { Rng } from './rng.js';
import { generateMap, tileAt, sectorName, isBuildable } from './map.js';
import { BUILDINGS, evaluateSite } from './data/buildings.js';
import { NEIGHBOR_TYPES } from './data/cities.js';
import { pickBiome } from './data/biomes.js';
import { setCountry, useCountry, biomeOf, countryBiomes, I, Icap, country } from './data/countries.js';
import { POLICIES } from './data/policies.js';
import { DIFFICULTIES } from './data/difficulty.js';
import { person, companyName, neighborNames, mottos } from './data/names.js';
import { makeCrestSpec, flagColors, crestDesign } from './crest.js';
import { tintCrest, normFlag } from './flags.js';
import { simulateMonth, applyEffects, clamp } from './economy.js';
import { generateMonthDocs, scheduleTradeReply, scheduleContractorReply, tutorialOffer, tutorialBribe, disasterDocs } from './documents.js';
import { planRisk, startEmergency, resolveEmergency, rebuild, DISASTERS } from './risk.js';
import { planOffer, signPlan, startPress, resolvePress, cutRibbon, queuePress } from './plan.js';
import { setupPapers, settleInvoice, needsCouncil, openSession, makeDeal, councilVote } from './papers.js';
import { takeBribe, refuseBribe, canTakeBribe, qualityFactor, scaleMonthly } from './corruption.js';
import { generateBanks, quote, bankTerms, restrictions } from './banking.js';
import { signOffer, signRescue, rejectRescue } from './offers.js';
import { monthlyRate } from './finance.js';
import { money } from './format.js';
import { T, tr } from './i18n.js';

export const SAVE_VERSION = 2;

const randomSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

const WALLS = [
  { name: 'vino', wall: '#5a2228', trim: '#3a1d14' },
  { name: 'verde', wall: '#26402f', trim: '#2c1d12' },
  { name: 'azul', wall: '#1f2f45', trim: '#2a1c12' },
  { name: 'crema', wall: '#b9a782', trim: '#3d2816' },
  { name: 'gris', wall: '#4c4a45', trim: '#2b1f16' },
];
const WOODS = [
  { name: 'nogal', a: '#4a2e1b', b: '#2e1b10' },
  { name: 'caoba', a: '#5a2618', b: '#34140c' },
  { name: 'roble', a: '#6b4a2c', b: '#3e2a17' },
];
const LEATHERS = ['#26392b', '#3b1e1c', '#1f2c3a', '#2d2520'];

function mapFeatures(map) {
  const has = (f) => map.tiles.some(f);
  return {
    coastal: has((t) => t.terrain === 'mar'),
    river: has((t) => t.terrain === 'rio'),
    mountains: has((t) => t.terrain === 'montana' || t.terrain === 'paramo' || t.terrain === 'volcan'),
    mineral: has((t) => t.mineral),
    fertile: has((t) => t.terrain === 'fertil'),
    forest: has((t) => t.terrain === 'bosque' || t.terrain === 'selva'),
  };
}

/**
 * options: { cityName, difficulty: 'facil'|'normal'|'dificil'|'pesadilla', months: 12|24|36|48,
 *            honorific: 'alcalde'|'alcaldesa', seed, classic, biome,
 *            v0.6.0: country, flag {layout, colors, crest}, crest (diseño escogido), mayorName }
 * classic: true = el plano de siempre, sin tipo de municipio (tutorial). Si no, se sortea uno
 * (data/biomes.js) con su propio Rng, para no mover el resto del sorteo. biome: forzar uno (tests).
 */
export function newGame(options = {}) {
  const { cityName = 'San Aurelio', difficulty = 'normal', months = 24, honorific = 'alcalde', seed = randomSeed() } = options;
  // v0.6.0: país (instituciones, nombres, moneda y tipos de municipio). El tutorial es Colombia.
  const country = options.classic ? 'co' : options.country || 'co';
  setCountry(country);
  const rng = new Rng(seed);
  const rules = { key: difficulty, ...DIFFICULTIES[difficulty] };
  const bRng = new Rng((seed ^ 0xb10e) >>> 0);
  const biome = options.classic ? null : options.biome || (country === 'co' ? pickBiome(bRng) : bRng.weighted(countryBiomes(country)));
  const map = generateMap(rng, biome);
  const crest = makeCrestSpec(rng, mapFeatures(map), rng.pick(mottos()));
  // v0.6.0: bandera diseñada por el jugador; el escudo toma sus colores para que combinen
  const flag = options.flag?.colors?.length >= 2 ? normFlag({ layout: options.flag.layout || 'h', colors: options.flag.colors.slice(0, 3), crest: options.flag.crest }) : null;
  // El escudo que escogió el jugador (forma, partición, figuras, corona); el lema sigue siendo del municipio
  if (options.crest) Object.assign(crest, crestDesign(options.crest));
  if (flag) tintCrest(crest, flag.colors);

  // Vecinos: los tres de siempre, o (v0.6) los que tocan según la geografía
  const neighborIds = biome ? biomeOf(biome).neighbors(map) : Object.keys(NEIGHBOR_TYPES).slice(0, 3);
  const neighbors = {};
  for (const id of neighborIds) {
    const t = NEIGHBOR_TYPES[id];
    const mayor = person(rng);
    neighbors[id] = { id, archetype: id, name: rng.pick(neighborNames(id)), mayor, crest: makeCrestSpec(rng, t.features, rng.pick(mottos())) };
  }

  const contractors = [];
  const usedNames = new Set();
  while (contractors.length < 6) {
    const name = companyName(rng);
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    contractors.push({ name, rep: person(rng).name, logo: rng.int(0, 999), honesty: Math.round(rng.range(0.15, 1) * 100) / 100 });
  }

  const startMoney = Math.round((rules.money * rng.range(0.94, 1.06)) / 1000) * 1000;
  const state = {
    version: SAVE_VERSION,
    seed,
    rngState: 0,
    country,
    cityName,
    honorific,
    ...(options.mayorName ? { mayorName: String(options.mayorName).slice(0, 40) } : {}),
    difficulty,
    rules,
    month: 1,
    maxMonths: months,
    startYear: rng.int(2026, 2034),
    phase: 'desk', // 'desk' = trabajando documentos · 'report' = leyendo el periódico
    money: startMoney,
    pop: Math.round(rng.range(11000, 13000) / 100) * 100,
    approval: rules.approval,
    pollution: 14,
    taxRate: 1,
    expenses: 5000,
    oldLandfill: rules.oldLandfill,
    baseEnergy: rng.int(52, 58),
    map,
    crest,
    flag: flag ? flag.colors : flagColors(crest),
    flagLayout: flag ? flag.layout : 'h',
    ...(flag?.crest ? { flagCrest: true } : {}),
    deptFlag: rng.shuffle(['#c9a032', '#1f4a7a', '#9e2a2b', '#2f6a3d', '#e9e4d6']).slice(0, rng.int(2, 3)),
    decor: { wall: rng.pick(WALLS), wood: rng.pick(WOODS), leather: rng.pick(LEATHERS) },
    music: { seed: rng.int(1, 1e9) },
    staff: { secretary: person(rng) },
    neighbors,
    contractors,
    // Condiciones de cada banco sorteadas con otro Rng: no mueven el plano ni los documentos (v0.4)
    banks: generateBanks(rng, new Rng((seed ^ 0x5eedba4c) >>> 0)),
    ibr: Math.round(rng.range(8.5, 11) * 100) / 100,
    loans: [],
    buildings: [],
    pending: [],
    contracts: [],
    modifiers: [],
    relations: Object.fromEntries(neighborIds.map((k) => [k, 50])),
    inbox: [],
    desk: null,
    outbox: 0,
    mail: [],
    folio: 100,
    recentPolicies: [],
    history: [],
    lastReport: null,
    status: null,
    restrictions: { freeze: 0, noCredit: 0 }, // plan de salvamento (v0.4)
    rescues: 0,
    rescueCooldown: 0,
    corruption: 0, // medidor 0–100 (v0.5)
    dossier: [], // expediente: pruebas de cada soborno aceptado (nunca se borran)
    investigation: null, // { entity, monthsLeft, opened }
    cleanMonths: 0,
    refusedBribes: 0,
    // Gestión del riesgo (v0.7): si habrá desastre y cuándo (null en el tutorial), prevención tomada
    risk: planRisk(map, seed, months),
    prep: {},
    emergency: null,
  };
  // Plan de Desarrollo (v0.8): 6 promesas para escoger 3 en el mes 1 (con su propio Rng)
  if (biome) state.plan = planOffer(state, seed);
  // Papeles (v0.9): Gobernación y Concejo, también con su propio Rng
  if (biome) state.papers = setupPapers(state, seed);
  state.rngState = rng.s;
  startMonth(state);
  return state;
}

// Tutorial: siempre la misma partida de práctica para todo el mundo (semilla fija, municipio
// ficticio), aparte de la partida de verdad. Los documentos se ordenan para que el recorrido enseñe
// lo que tiene que enseñar: carta de bienvenida, licencia con estudio de suelos MENTIROSO, oferta de
// crédito con trampa en la letra pequeña (tasa que se dispara), sobre sin remitente (soborno de un
// contratista), convenio, licencia honesta y petición.
// tests/tutorial.test.js vigila que siga así si cambia la generación.
export const TUTORIAL = { seed: 1, cityName: 'Villa del Ensayo', difficulty: 'normal' };

export function tutorialGame({ honorific = 'alcalde', months = 24, mayorName } = {}) {
  const s = newGame({ ...TUTORIAL, honorific, months, mayorName, classic: true });
  const tileOf = (d) => s.map.tiles.find((t) => t.x === d.x && t.y === d.y);
  const lies = (d) => d.kind === 'proposal' && d.claimedTerrain !== tileOf(d).terrain;
  const rank = (d) => (d.kind === 'letter' ? 0 : lies(d) ? 1 : d.kind === 'trade' ? 2 : d.kind === 'proposal' ? 3 : 4);
  s.inbox.sort((a, b) => rank(a) - rank(b));
  s.inbox.splice(2, 0, withRng(s, (r) => tutorialOffer(s, r, ['variable'])));
  s.inbox.splice(3, 0, withRng(s, (r) => tutorialBribe(s, r)));
  return s;
}

export function withRng(state, fn) {
  useCountry(state); // los nombres y las instituciones que se sorteen son los del país de la partida
  const r = new Rng(state.rngState);
  const out = fn(r);
  state.rngState = r.s;
  return out;
}

export function startMonth(state) {
  useCountry(state);
  state.phase = 'desk';
  state.outbox = 0;
  state.inbox = withRng(state, (r) => generateMonthDocs(state, r));
  // v0.7: el mes del desastre empieza con la emergencia (la interfaz abre el despacho de cuadrillas)
  if (state.risk?.kind && !state.risk.done && state.risk.month === state.month) withRng(state, (r) => startEmergency(state, r));
  // v0.8: después de un escándalo o un desastre, la prensa pregunta (la interfaz abre la rueda de prensa)
  if (state.pressNext) withRng(state, (r) => startPress(state, r));
}

/** Rueda de prensa (v0.8). answers[i]: índice de la respuesta a la pregunta i, o null (se acabó el tiempo). */
export function answerPress(state, answers = []) {
  return resolvePress(state, answers);
}

/**
 * Despachar las cuadrillas (picks: claves "x,y"). Aplica los daños, deja la noticia para el periódico
 * y pone arriba de la bandeja la ayuda de la Nación, la reconstrucción y el sobre del oportunista.
 */
export function dispatchEmergency(state, picks = []) {
  if (!state.emergency) return null;
  return withRng(state, (r) => {
    const rep = resolveEmergency(state, picks, r);
    const name = DISASTERS[rep.kind].name;
    const city = state.cityName;
    const good = rep.savedW / Math.max(1, rep.totalW) >= 0.55;
    (state.newsQueue ||= []).push({
      tone: good ? 'neutral' : 'bad',
      headline: {
        es: good ? `${name.es} en ${city}: la respuesta salvó vidas` : `${name.es} en ${city}`,
        en: good ? `${name.en} in ${city}: a quick response saved lives` : `${name.en} hits ${city}`,
      },
      text: {
        es: `Las cuadrillas atendieron ${rep.saved} de ${rep.total} sectores afectados.${rep.victims ? ` ${rep.victims} personas perdieron su casa.` : ''}${rep.damaged.length ? ` ${rep.damaged.length} obra(s) dañada(s).` : ''}`,
        en: `Crews reached ${rep.saved} of ${rep.total} affected sectors.${rep.victims ? ` ${rep.victims} people lost their homes.` : ''}${rep.damaged.length ? ` ${rep.damaged.length} project(s) damaged.` : ''}`,
      },
      weight: 6,
    });
    state.inbox.unshift(...disasterDocs(state, r, rep));
    queuePress(state, 'disaster', { name: DISASTERS[rep.kind].name, good });
    return rep;
  });
}

export function takeNext(state) {
  // Si nadie despachó las cuadrillas (tests, bots), la emergencia pasa sin atender
  if (state.emergency) dispatchEmergency(state, []);
  if (state.press) resolvePress(state, [], { skipped: true }); // ni la rueda de prensa
  if (state.desk || !state.inbox.length) return null;
  state.desk = state.inbox.shift();
  return state.desk;
}

export function canApprove(state, doc) {
  if (doc.kind === 'proposal') {
    const freeze = restrictions(state).freeze;
    if (freeze > 0) {
      return {
        ok: false,
        msg: T(
          `El plan de salvamento prohíbe otorgar licencias nuevas durante ${freeze} mes(es) más.`,
          `The bailout plan bars new building permits for ${freeze} more month(s).`,
        ),
      };
    }
    const t = tileAt(state.map, doc.x, doc.y);
    const where = sectorName(doc.x, doc.y);
    if (t.building) {
      return { ok: false, msg: T(`El sector ${where} ya está ocupado. Reubique la obra o recházela.`, `Sector ${where} is already taken. Relocate the project or reject it.`) };
    }
    if (state.money < doc.cost) {
      return { ok: false, msg: T('La Tesorería no tiene fondos para este presupuesto. Puede solicitar un crédito al banco.', "The Treasury can't cover this budget. How about calling the bank?") };
    }
  }
  if (doc.kind === 'bribe' && !canTakeBribe(state, doc)) {
    return { ok: false, msg: T('No hay dinero en caja para lo que piden en el sobre.', "There isn't enough cash for what the envelope asks.") };
  }
  if (doc.kind === 'policy') {
    const cost = -(POLICIES[doc.policy].approve.money || 0);
    if (cost > 0 && state.money < cost) return { ok: false, msg: T('La Tesorería no tiene fondos para esto.', "The Treasury can't afford this.") };
  }
  if (doc.kind === 'invoice' && doc.amount > state.money) {
    return { ok: false, msg: T('La Tesorería no tiene fondos para pagar esta cuenta.', "The Treasury can't pay this invoice.") };
  }
  if (doc.kind === 'plan' && (doc.sel || []).length !== 3) {
    return { ok: false, msg: T('Marque tres promesas antes de firmar.', 'Tick three promises before signing.') };
  }
  if ((doc.kind === 'alert' || doc.kind === 'rebuild' || doc.kind === 'ribbon') && doc.cost > state.money) {
    return { ok: false, msg: T('La Tesorería no tiene fondos para esto. Puede solicitar un crédito al banco.', "The Treasury can't afford this. How about calling the bank?") };
  }
  return { ok: true };
}

export function relocate(state, x, y) {
  const doc = state.desk;
  if (!doc || doc.kind !== 'proposal') return { ok: false, msg: T('No hay una licencia de construcción sobre el escritorio.', 'There is no building permit on the desk.') };
  const t = tileAt(state.map, x, y);
  if (!isBuildable(t)) return { ok: false, msg: T('Ese sector no está disponible para construir.', "That sector isn't available for building.") };
  if (x === doc.x && y === doc.y) return { ok: false, msg: T('Es la misma ubicación.', "That's the same location.") };
  let msg = T(`Obra reubicada en ${sectorName(x, y)}.`, `Project relocated to ${sectorName(x, y)}.`);
  if (!doc.relocated) {
    doc.cost = Math.round((doc.cost * 1.1) / 1000) * 1000;
    doc.floor = Math.round((doc.floor * 1.1) / 1000) * 1000;
    msg += T(' Sobrecosto por rediseño: 10%.', ' Redesign surcharge: 10%.');
  }
  doc.x = x;
  doc.y = y;
  doc.relocated = true;
  doc.claimedTerrain = null;
  return { ok: true, msg };
}

function createContract(state, { city, kind, amount, price, months }) {
  state.contracts.push({ id: `c${state.folio}-${state.contracts.length}`, city, kind, amount, price, monthsLeft: months });
}

const HANDLERS = {
  proposal(state, doc, action, payload, rng) {
    const def = BUILDINGS[doc.type];
    const where = sectorName(doc.x, doc.y);
    if (action === 'approve') {
      const res = evaluateSite(doc.type, state.map, doc.x, doc.y);
      const tile = tileAt(state.map, doc.x, doc.y);
      state.money -= doc.cost;
      tile.building = doc.type;
      tile.underConstruction = true;
      state.pending.push({
        type: doc.type,
        x: doc.x,
        y: doc.y,
        cost: doc.cost,
        ok: res.ok,
        // Con un alcalde corrupto los contratistas saben que nadie revisa: la obra rinde menos (v0.5)
        monthly: scaleMonthly(res.monthly, qualityFactor(state)),
        onBuild: res.onBuild,
        floodRisk: res.floodRisk,
        notes: res.notes,
      });
      return {
        text: T(`Licencia otorgada: ${tr(def.name)} en ${where}. Se giraron ${money(doc.cost)}.`, `Permit granted: ${tr(def.name)} in ${where}. ${money(doc.cost)} paid out.`),
        tone: 'good',
      };
    }
    if (action === 'counter') {
      scheduleContractorReply(state, doc, payload.price, rng);
      return { text: T(`Contraoferta enviada a ${tr(doc.from)}. Responderá el próximo mes.`, `Counteroffer sent to ${tr(doc.from)}. They'll reply next month.`) };
    }
    return null;
  },

  trade(state, doc, action, payload, rng) {
    const city = state.neighbors[doc.city];
    if (action === 'approve') {
      createContract(state, { city: doc.city, kind: doc.tradeKind, amount: doc.amount, price: doc.price, months: doc.months });
      if (state.plan?.picks) state.plan.trades = (state.plan.trades || 0) + 1;
      state.relations[doc.city] = clamp(state.relations[doc.city] + 3, 0, 100);
      return { text: T(`Convenio firmado con ${city.name}.`, `Agreement signed with ${city.name}.`), tone: 'good' };
    }
    if (action === 'counter') {
      scheduleTradeReply(state, doc, payload.price, rng);
      return { text: T(`Contraoferta enviada a ${city.name}. Responderán el próximo mes.`, `Counteroffer sent to ${city.name}. They'll reply next month.`) };
    }
    state.relations[doc.city] = clamp(state.relations[doc.city] - 2, 0, 100);
    return null;
  },

  policy(state, doc, action) {
    const p = POLICIES[doc.policy];
    applyEffects(state, action === 'approve' ? p.approve : p.reject);
    if (action === 'approve' && p.petition && state.plan?.picks) state.plan.petitions = (state.plan.petitions || 0) + 1;
    return null;
  },

  loanoffer(state, doc, action) {
    return action === 'approve' ? signOffer(state, doc) : null;
  },

  rescue(state, doc, action) {
    if (action === 'approve') return signRescue(state, doc);
    rejectRescue(state);
    return null;
  },

  bribe(state, doc, action, payload, rng) {
    const deps = { applyEffects, T, money, makeLoan: favorLoan };
    return action === 'approve' ? takeBribe(state, doc, deps) : refuseBribe(state, doc, rng, deps);
  },

  // v0.7: alerta de desastre. Aprobar = activar el plan de contingencia (+1 cuadrilla y menos daños)
  alert(state, doc, action) {
    if (action !== 'approve' || !doc.cost) return null;
    state.money -= doc.cost;
    if (!doc.falseAlarm && state.risk) state.risk.ready = true;
    if (doc.falseAlarm) state.approval = clamp(state.approval + 1, 0, 100);
    return { text: T('Plan de contingencia activado: albergues, rutas de evacuación y cuadrillas listas.', 'Contingency plan activated: shelters, evacuation routes and crews on standby.'), tone: 'good' };
  },

  rebuild(state, doc, action) {
    if (action !== 'approve') return null;
    state.money -= doc.cost;
    rebuild(state);
    state.approval = clamp(state.approval + 2, 0, 100);
    return { text: T('Reconstrucción contratada: las obras vuelven a funcionar.', 'Reconstruction under contract: the projects are back in service.'), tone: 'good' };
  },

  // Ayuda de la Nación: dinero con auditoría. Si hay sobres sin descubrir, la Contraloría los encuentra.
  aid(state, doc, action) {
    if (action !== 'approve') {
      state.approval = clamp(state.approval - 1, 0, 100);
      return null;
    }
    state.money += doc.amount;
    const hidden = (state.dossier || []).filter((e) => !e.found && !e.closed);
    if (hidden.length && !state.investigation) {
      hidden[0].found = true;
      state.investigation = { entity: 'contraloria', monthsLeft: (state.maxMonths || 24) <= 12 ? 2 : 3, opened: state.month };
      return { text: T(`Llegó la ayuda… y con ella ${I('audit')}, que encontró algo en las cuentas.`, `The aid arrived… and with it ${I('audit')}, who found something in the books.`), tone: 'bad' };
    }
    return { text: T(`Ayuda recibida: ${money(doc.amount)}. ${Icap('audit')} revisará cada ${tr(country().currency.one)}.`, `Aid received: ${money(doc.amount)}. ${Icap('audit')} will check every ${tr(country().currency.one)}.`), tone: 'good' };
  },

  // v0.8: Plan de Desarrollo. Se firma siempre (no hay sello de rechazo); sin elección, las 3 primeras
  plan(state, doc, action, payload) {
    signPlan(state, payload.picks || doc.sel);
    return { text: T('Plan de Desarrollo firmado. Las promesas cuentan en las elecciones.', 'Development Plan signed. The promises count at the election.'), tone: 'good' };
  },

  // v0.8: invitación a inaugurar. payload.cut: qué tan bien cortó la cinta (0..1)
  ribbon(state, doc, action, payload) {
    if (action !== 'approve') return null;
    const r = cutRibbon(state, doc, payload.cut ?? 0.5);
    return {
      text:
        r.quality === 'perfect'
          ? T('¡Corte perfecto! Sale en la foto del periódico.', 'A perfect cut! It makes the newspaper photo.')
          : r.quality === 'botched'
            ? T('La cinta se resistió… pero la obra quedó inaugurada.', 'The ribbon held out… but the project is open.')
            : T('Obra inaugurada.', 'Project opened.'),
      tone: 'good',
    };
  },

  // v0.9: cuenta de cobro (puede ser falsa: ver papers.js)
  invoice(state, doc, action) {
    const r = settleInvoice(state, doc, action === 'approve');
    return r && { text: tr(r.text), tone: r.tone };
  },

  letter(state, doc) {
    if (doc.contract) createContract(state, doc.contract);
    if (doc.contract && state.plan?.picks) state.plan.trades = (state.plan.trades || 0) + 1;
    if (doc.effects) applyEffects(state, doc.effects);
    return doc.contract ? { text: T('Convenio registrado en el archivo.', 'Agreement filed in the archive.'), tone: 'good' } : null;
  },
};

/** action: 'approve' | 'reject' | 'counter' | 'archive'. Devuelve {text, tone} o null. */
export function decide(state, action, payload = {}) {
  useCountry(state);
  const doc = state.desk;
  if (!doc) return null;
  // v0.9: lo grande pasa por el Concejo. Si no hubo sesión (bots, tests), se vota sin tratos.
  let council = null;
  if (action === 'approve' && needsCouncil(state, doc)) {
    const v = withRng(state, (r) => councilVote(state, doc, r));
    if (!v.passed) {
      action = 'reject';
      council = { text: T(`${Icap('council')} hundió el proyecto: ${v.yes} votos a favor y ${v.no} en contra.`, `${Icap('council')} voted the project down: ${v.yes} in favor, ${v.no} against.`), tone: 'bad' };
    }
  }
  const msg = withRng(state, (rng) => HANDLERS[doc.kind](state, doc, action, payload, rng));
  state.desk = null;
  state.outbox += 1;
  return council || msg || null;
}

/** Concejo (v0.9): la sesión del documento en el escritorio, negociar un voto, votar. */
export const councilFor = (state) => (state.desk && needsCouncil(state, state.desk) ? openSession(state, state.desk) : null);
export const councilDeal = (state, i) => (state.desk ? makeDeal(state, state.desk, i) : false);
export const councilCall = (state) => (state.desk ? withRng(state, (r) => councilVote(state, state.desk, r)) : null);
export { needsCouncil };

export function endMonth(state) {
  useCountry(state);
  if (state.desk || state.inbox.length) throw new Error('Quedan documentos sin despachar / Documents still pending');
  const report = withRng(state, (r) => simulateMonth(state, r));
  state.lastReport = report;
  state.phase = 'report';
  return report;
}

// ---------------------------------------------------------------------------
// Créditos
// ---------------------------------------------------------------------------
export function takeLoan(state, bankId, amount, term) {
  const bank = state.banks.find((b) => b.id === bankId);
  if (!bank) return { ok: false, msg: T('Ese banco no existe.', "That bank doesn't exist.") };
  const q = quote(state, bank, amount, term);
  if (!q.available) return { ok: false, msg: tr(q.reason) };
  const terms = bankTerms(bank);
  const loan = {
    id: `L${state.month}-${state.loans.length}-${bankId}`,
    bankId,
    bankName: bank.name,
    type: bank.type,
    principal: q.approved,
    balance: q.approved,
    rateEA: q.rateEA,
    i: monthlyRate(q.rateEA),
    term: q.term,
    grace: q.grace,
    system: q.system,
    monthsPaid: 0,
    interestPaid: 0,
    fee: q.fee,
    prepay: q.prepay,
    scandal: q.scandal,
    scandalized: false,
    status: terms.disburse === 'now' ? 'active' : 'pending',
    takenMonth: state.month,
  };
  state.loans.push(loan);
  if (loan.status === 'active') {
    state.money += q.net;
    return { ok: true, msg: T(`${bank.name} desembolsó ${money(q.net)}. Primera cuota al cierre del mes.`, `${bank.name} disbursed ${money(q.net)}. First payment at month's end.`), loan };
  }
  return {
    ok: true,
    msg: T(`Crédito aprobado con ${bank.name}. El desembolso de ${money(q.net)} llega al cierre del mes.`, `Loan approved with ${bank.name}. The ${money(q.net)} disbursement arrives at month's end.`),
    loan,
  };
}

// Crédito "preferencial" del gerente sobornado: buena tasa, se salta el comité, la comisión se queda
// en el bolsillo del gerente (se descuenta del desembolso)
function favorLoan(state, doc) {
  state.loans.push({
    id: `L${state.month}-${state.loans.length}-favor${doc.folio}`,
    bankId: `favor${doc.folio}`,
    bankName: doc.bankName,
    type: 'favor',
    principal: doc.loan,
    balance: doc.loan,
    rateEA: doc.rate,
    i: monthlyRate(doc.rate),
    term: 36,
    grace: 0,
    system: 'frances',
    monthsPaid: 0,
    interestPaid: 0,
    fee: doc.amount,
    prepay: 0,
    scandal: 0,
    scandalized: false,
    status: 'active',
    takenMonth: state.month,
  });
  state.money += doc.loan - doc.amount;
}

export function prepayCost(loan) {
  return Math.round(loan.balance * (1 + loan.prepay));
}

export function prepayLoan(state, loanId) {
  const loan = state.loans.find((l) => l.id === loanId);
  if (!loan) return { ok: false, msg: T('Ese crédito no existe.', "That loan doesn't exist.") };
  if (loan.status !== 'active') return { ok: false, msg: T('Ese crédito todavía no ha sido desembolsado.', "That loan hasn't been disbursed yet.") };
  const cost = prepayCost(loan);
  if (state.money < cost) return { ok: false, msg: T(`Para cancelar este crédito necesita ${money(cost)} en caja.`, `To pay off this loan you need ${money(cost)} in cash.`) };
  state.money -= cost;
  state.loans = state.loans.filter((l) => l !== loan);
  return { ok: true, msg: T(`Crédito con ${loan.bankName} cancelado. Se pagaron ${money(cost)}.`, `Loan with ${loan.bankName} paid off. ${money(cost)} paid.`) };
}
