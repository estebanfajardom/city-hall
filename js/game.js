// Reglas del juego: crear partida, tomar documentos, decidir, créditos, cerrar el mes.
// Sin DOM: la interfaz (ui.js) solo llama estas funciones y redibuja.
// Los mensajes que devuelven (toasts) salen en el idioma actual con T().
import { Rng } from './rng.js';
import { generateMap, tileAt, sectorName, isBuildable } from './map.js';
import { BUILDINGS, evaluateSite } from './data/buildings.js';
import { NEIGHBOR_TYPES } from './data/cities.js';
import { POLICIES } from './data/policies.js';
import { DIFFICULTIES } from './data/difficulty.js';
import { person, companyName, NEIGHBOR_NAMES, MOTTOS } from './data/names.js';
import { makeCrestSpec, flagColors } from './crest.js';
import { simulateMonth, applyEffects, clamp } from './economy.js';
import { generateMonthDocs, scheduleTradeReply, scheduleContractorReply, tutorialOffer, tutorialBribe } from './documents.js';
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
    mountains: has((t) => t.terrain === 'montana'),
    mineral: has((t) => t.mineral),
    fertile: has((t) => t.terrain === 'fertil'),
    forest: has((t) => t.terrain === 'bosque'),
  };
}

/**
 * options: { cityName, difficulty: 'facil'|'normal'|'dificil'|'pesadilla', months: 12|24|36|48,
 *            honorific: 'alcalde'|'alcaldesa', seed }
 */
export function newGame(options = {}) {
  const { cityName = 'San Aurelio', difficulty = 'normal', months = 24, honorific = 'alcalde', seed = randomSeed() } = options;
  const rng = new Rng(seed);
  const rules = { key: difficulty, ...DIFFICULTIES[difficulty] };
  const map = generateMap(rng);
  const crest = makeCrestSpec(rng, mapFeatures(map), rng.pick(MOTTOS));

  const neighbors = {};
  for (const [id, t] of Object.entries(NEIGHBOR_TYPES)) {
    const mayor = person(rng);
    neighbors[id] = { id, archetype: id, name: rng.pick(NEIGHBOR_NAMES[id]), mayor, crest: makeCrestSpec(rng, t.features, rng.pick(MOTTOS)) };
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
    cityName,
    honorific,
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
    flag: flagColors(crest),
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
    relations: Object.fromEntries(Object.keys(NEIGHBOR_TYPES).map((k) => [k, 50])),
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
  };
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

export function tutorialGame({ honorific = 'alcalde', months = 24 } = {}) {
  const s = newGame({ ...TUTORIAL, honorific, months });
  const tileOf = (d) => s.map.tiles.find((t) => t.x === d.x && t.y === d.y);
  const lies = (d) => d.kind === 'proposal' && d.claimedTerrain !== tileOf(d).terrain;
  const rank = (d) => (d.kind === 'letter' ? 0 : lies(d) ? 1 : d.kind === 'trade' ? 2 : d.kind === 'proposal' ? 3 : 4);
  s.inbox.sort((a, b) => rank(a) - rank(b));
  s.inbox.splice(2, 0, withRng(s, (r) => tutorialOffer(s, r, ['variable'])));
  s.inbox.splice(3, 0, withRng(s, (r) => tutorialBribe(s, r)));
  return s;
}

export function withRng(state, fn) {
  const r = new Rng(state.rngState);
  const out = fn(r);
  state.rngState = r.s;
  return out;
}

export function startMonth(state) {
  state.phase = 'desk';
  state.outbox = 0;
  state.inbox = withRng(state, (r) => generateMonthDocs(state, r));
}

export function takeNext(state) {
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

  letter(state, doc) {
    if (doc.contract) createContract(state, doc.contract);
    if (doc.effects) applyEffects(state, doc.effects);
    return doc.contract ? { text: T('Convenio registrado en el archivo.', 'Agreement filed in the archive.'), tone: 'good' } : null;
  },
};

/** action: 'approve' | 'reject' | 'counter' | 'archive'. Devuelve {text, tone} o null. */
export function decide(state, action, payload = {}) {
  const doc = state.desk;
  if (!doc) return null;
  const msg = withRng(state, (rng) => HANDLERS[doc.kind](state, doc, action, payload, rng));
  state.desk = null;
  state.outbox += 1;
  return msg || null;
}

export function endMonth(state) {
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
