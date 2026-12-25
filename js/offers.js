// Mercado de crédito que llega solo al escritorio (v0.4). Sin DOM.
//
// 1. Ofertas de crédito (documento 'loanoffer'): una entidad le ofrece un crédito "preaprobado" con
//    condiciones que lucen muy bien. Algunas son honestas; otras esconden una trampa en la letra
//    pequeña (las cláusulas). Entre mejor le vaya a la partida, más ofertas llegan y más tramposas
//    son: el que firma sin leer, la paga. Si le va mal, llegan menos y son más honestas.
// 2. Plan de salvamento (documento 'rescue'): cuando la partida va muy mal, la Dirección de Apoyo
//    Fiscal del Ministerio ofrece un crédito barato con desembolso inmediato, pero con condiciones
//    que amarran las manos (congelar obras, austeridad, subir impuestos, no endeudarse más) y con
//    costo político. Salva la partida sin que convenga hundirse a propósito.
//
// Lo que hace cada trampa mientras el crédito está vivo vive en economy.js (simulateMonth):
//   waits    desembolso que tarda más de un cierre de mes
//   stepUp   { after, jump }: tasa promocional que después salta a IBR + jump
//   accel    cláusula aceleratoria: si la caja cierra el mes en rojo, cobran todo el saldo de una
//   balloon  cuota globo: solo intereses y el capital completo en la última cuota
import { offerLenders, person, culture } from './data/names.js';
import { monthlyRate } from './finance.js';
import { debtIndicators, usuryRate, restrictions } from './banking.js';
import { computeBalance, applyEffects, clamp } from './economy.js';
import { pressure } from './pressure.js';
import { money } from './format.js';
import { T } from './i18n.js';

const round2 = (v) => Math.round(v * 100) / 100;
const to5k = (v) => Math.round(v / 5000) * 5000;

// Trampas posibles y su peso al sortearlas
export const TRAPS = {
  variable: 3, // tasa promocional que se dispara
  balloon: 2, // cuota globo al final
  accel: 2, // cláusula aceleratoria
  fee: 2, // comisión de estructuración enorme
  late: 2, // el desembolso tarda dos cierres de mes
  prepay: 1, // penalidad por prepago abusiva
};

// Plan de salvamento según la dificultad: desde qué presión aparece y cuántas condiciones trae
const RESCUE = {
  facil: { at: 0.5, conds: 1, freeze: 3 },
  normal: { at: 0.55, conds: 2, freeze: 4 },
  dificil: { at: 0.6, conds: 2, freeze: 4 },
  pesadilla: { at: 0.7, conds: 3, freeze: 6 },
};
const MAX_RESCUES = 2;
export const RESCUE_LENDER = 'Fondo Nacional de Salvamento Municipal';

/**
 * Documentos del mercado de crédito para este mes (se llama desde generateMonthDocs).
 * Nunca en el mes 1 (así el tutorial y el arranque no cambian) ni en los últimos meses.
 */
export function marketDocs(state, rng, newDoc, dress) {
  const docs = [];
  if (state.month < 2 || state.month > state.maxMonths - 1) return docs;
  const p = pressure(state);
  const r = restrictions(state);
  if (state.rescueCooldown > 0) state.rescueCooldown -= 1;
  if (rescueDue(state, p)) docs.push(makeRescue(state, rng, newDoc, dress));
  else if (!r.noCredit) {
    const chance = p < 0.25 ? 0.45 : p < 0.45 ? 0.28 : p < 0.6 ? 0.15 : 0.1;
    if (rng.chance(chance)) {
      // Mario Kart al revés de la vida real: al que va ganando le llegan las peores; al que va
      // perdiendo, más honestas
      const honest = rng.chance(p < 0.25 ? 0.15 : p < 0.45 ? 0.3 : 0.5);
      docs.push(makeLoanOffer(state, rng, newDoc, dress, { honest }));
    }
  }
  return docs;
}

function rescueDue(state, p) {
  const cfg = RESCUE[state.difficulty] || RESCUE.normal;
  if ((state.rescues || 0) >= MAX_RESCUES || state.rescueCooldown > 0) return false;
  if (state.month > state.maxMonths - 2) return false;
  const r = restrictions(state);
  if (r.freeze || r.noCredit) return false;
  // Solo cuando la caja está de verdad en problemas: en rojo, sin colchón y perdiendo plata cada mes,
  // o con el semáforo de endeudamiento en rojo
  const b = computeBalance(state);
  const fiscal = state.money < 0 || (state.money < 20000 && b.net < 0) || debtIndicators(state).light === 'rojo';
  return fiscal && (p >= cfg.at || state.money < state.rules.bankruptcy * 0.3);
}

// ---------------------------------------------------------------------------
// Ofertas de crédito
// ---------------------------------------------------------------------------
/** opts: { honest } o { traps: ['variable', ...] } para forzarlas (tutorial). */
export function makeLoanOffer(state, rng, newDoc, dress, opts = {}) {
  const ind = debtIndicators(state);
  const income = Math.max(ind.income, 600000);
  let traps = opts.traps;
  if (!traps) {
    traps = [];
    if (!opts.honest) {
      const pool = Object.entries(TRAPS);
      const n = rng.chance(0.3) ? 2 : 1;
      while (traps.length < n) {
        const t = rng.weighted(pool.filter(([k]) => !traps.includes(k)));
        traps.push(t);
      }
    }
  }
  const has = (t) => traps.includes(t);
  const amount = clamp(to5k(income * rng.range(0.12, 0.3)), 40000, 250000);
  const usury = usuryRate(state);
  // Las honestas son de verdad buenas; las tramposas lucen todavía mejor
  const rate = round2(clamp(state.ibr + (state.rules.rateAdj || 0) + (traps.length ? rng.range(-1.5, 0.5) : rng.range(-0.5, 1.5)), 3, usury - 0.1));
  const term = has('balloon') ? rng.pick([12, 18, 24]) : rng.pick([12, 18, 24, 36]);
  const lender = rng.pick(offerLenders());
  const doc = newDoc(state, 'loanoffer', {
    from: lender,
    lender,
    logo: rng.int(0, 999),
    amount,
    rate,
    term,
    grace: has('balloon') ? term - 1 : 0,
    balloon: has('balloon'),
    fee: has('fee') ? round2(rng.range(0.07, 0.12)) : rng.pick([0, 0.005, 0.01]),
    prepay: has('prepay') ? rng.pick([0.15, 0.2]) : rng.pick([0, 0.02]),
    waits: has('late') ? 2 : 0,
    stepUp: has('variable') ? { after: rng.int(3, 6), jump: round2(rng.range(11, 16)) } : null,
    accel: has('accel'),
    traps,
    order: rng.int(0, 999), // orden de las cláusulas en la letra pequeña
  });
  return dress(rng, doc, { container: 'envelope', style: 'print', letterhead: 'bank', signer: { name: personName(rng), role: { es: 'Gerente de Banca Pública', en: 'Public Sector Banking Manager' } } });
}

const FIRST = ['Andrés Felipe', 'María Fernanda', 'Juan Camilo', 'Luisa Fernanda', 'Santiago', 'Daniela', 'Sebastián', 'Carolina'];
const LAST = ['Arbeláez', 'Gaviria', 'Saldarriaga', 'Botero', 'Vélez', 'Posada', 'Mesa', 'Jaramillo'];
// Colombia sortea como siempre; los demás países usan los nombres de su cultura (v0.6.0)
const personName = (rng) => (culture() === 'co' ? `${rng.pick(FIRST)} ${rng.pick(LAST)} ${rng.pick(LAST)}` : person(rng).name);

/** Cifras que muestra la oferta (las de la portada: con la tasa promocional y sin la cuota globo). */
export function offerFigures(doc) {
  const i = monthlyRate(doc.rate);
  const payment = doc.balloon ? doc.amount * i : i === 0 ? doc.amount / doc.term : (doc.amount * i) / (1 - Math.pow(1 + i, -doc.term));
  const fee = Math.round(doc.amount * doc.fee);
  return { payment: Math.round(payment), fee, net: doc.amount - fee, last: Math.round(doc.balloon ? doc.amount * (1 + i) : payment) };
}

/** Firmar la oferta: el crédito queda con TODAS sus condiciones, las de la portada y las de la letra pequeña. */
export function signOffer(state, doc) {
  const f = offerFigures(doc);
  const loan = {
    id: `L${state.month}-${state.loans.length}-of${doc.folio}`,
    bankId: `of${doc.folio}`,
    bankName: doc.lender,
    type: 'oferta',
    principal: doc.amount,
    balance: doc.amount,
    rateEA: doc.rate,
    i: monthlyRate(doc.rate),
    term: doc.term,
    grace: doc.grace,
    system: 'frances',
    monthsPaid: 0,
    interestPaid: 0,
    fee: f.fee,
    prepay: doc.prepay,
    scandal: 0,
    scandalized: false,
    status: doc.waits ? 'pending' : 'active',
    waits: doc.waits || 0,
    stepUp: doc.stepUp,
    accel: doc.accel,
    balloon: doc.balloon,
    takenMonth: state.month,
  };
  state.loans.push(loan);
  if (loan.status === 'active') {
    state.money += f.net;
    return { text: T(`${doc.lender} desembolsó ${money(f.net)}.`, `${doc.lender} disbursed ${money(f.net)}.`), tone: 'good', loan };
  }
  return {
    text: T(`Crédito firmado con ${doc.lender}. El desembolso queda «en verificación».`, `Loan signed with ${doc.lender}. The disbursement is "under review".`),
    tone: 'good',
    loan,
  };
}

// ---------------------------------------------------------------------------
// Plan de salvamento
// ---------------------------------------------------------------------------
// Condiciones del plan. months: cuánto dura (0 = permanente).
export const RESCUE_CONDITIONS = {
  freeze: {
    text: (c) =>
      T(
        `Congelar las obras: durante ${c.months} meses no podrá otorgar licencias de construcción nuevas.`,
        `Freeze public works: for ${c.months} months you cannot grant any new building permits.`,
      ),
    apply: (state, c) => (state.restrictions = { ...(state.restrictions || {}), freeze: c.months }),
  },
  austerity: {
    text: (c) =>
      T(
        `Plan de austeridad: el gasto de funcionamiento baja ${money(c.cut)} al mes, pero la gente sentirá el recorte durante ${c.months} meses.`,
        `Austerity plan: operating expenses drop by ${money(c.cut)} a month, but people will feel the cuts for ${c.months} months.`,
      ),
    apply: (state, c) =>
      applyEffects(state, { expenses: -c.cut, mod: { stat: 'approval', value: -6, months: c.months, label: { es: 'Plan de austeridad', en: 'Austerity plan' } } }),
  },
  tax: {
    text: () =>
      T(
        'Subir los impuestos municipales un 15%. Entra más dinero, pero a nadie le gusta pagar más.',
        'Raise municipal taxes by 15%. More money comes in, but nobody likes paying more.',
      ),
    apply: (state) => applyEffects(state, { taxRate: 0.15 }),
  },
  noCredit: {
    text: (c) =>
      T(
        `Prohibición de endeudarse: durante ${c.months} meses ningún banco le podrá prestar.`,
        `Borrowing ban: for ${c.months} months no bank may lend to you.`,
      ),
    apply: (state, c) => (state.restrictions = { ...(state.restrictions || {}), noCredit: c.months }),
  },
};

export function makeRescue(state, rng, newDoc, dress) {
  const cfg = RESCUE[state.difficulty] || RESCUE.normal;
  const b = computeBalance(state);
  const amount = clamp(to5k(Math.max(0, -state.money) + Math.max(0, -b.net) * 4 + 50000), 60000, 300000);
  const keys = rng.shuffle(Object.keys(RESCUE_CONDITIONS)).slice(0, cfg.conds);
  const conditions = keys.map((key) => ({
    key,
    months: key === 'freeze' ? cfg.freeze : key === 'noCredit' ? 12 : key === 'austerity' ? 6 : 0,
    cut: key === 'austerity' ? 1500 : 0,
  }));
  const doc = newDoc(state, 'rescue', {
    from: { es: '{Ministry} · Dirección de Apoyo Fiscal', en: '{Ministry} · Fiscal Support Office' },
    lender: RESCUE_LENDER,
    amount,
    rate: round2(Math.max(3, state.ibr - 2)),
    term: 48,
    grace: 6,
    conditions,
  });
  return dress(rng, doc, {
    container: 'envelope',
    style: 'typed',
    letterhead: 'classic',
    signer: { name: personName(rng), role: { es: 'Director(a) de Apoyo Fiscal', en: 'Director of Fiscal Support' } },
  });
}

export function signRescue(state, doc) {
  state.loans.push({
    id: `L${state.month}-${state.loans.length}-rescate`,
    bankId: `rescate${doc.folio}`,
    bankName: doc.lender,
    type: 'rescate',
    principal: doc.amount,
    balance: doc.amount,
    rateEA: doc.rate,
    i: monthlyRate(doc.rate),
    term: doc.term,
    grace: doc.grace,
    system: 'frances',
    monthsPaid: 0,
    interestPaid: 0,
    fee: 0,
    prepay: 0,
    scandal: 0,
    scandalized: false,
    status: 'active',
    takenMonth: state.month,
  });
  state.money += doc.amount;
  for (const c of doc.conditions) RESCUE_CONDITIONS[c.key].apply(state, c);
  state.approval = clamp(state.approval - 4, 0, 100); // "la alcaldía quebró", dice la oposición
  state.rescues = (state.rescues || 0) + 1;
  return {
    text: T(`Plan de salvamento firmado: llegaron ${money(doc.amount)}. Ahora a cumplir las condiciones.`, `Bailout plan signed: ${money(doc.amount)} arrived. Now the conditions apply.`),
    tone: 'good',
  };
}

export function rejectRescue(state) {
  state.rescueCooldown = 4;
}
