// Crédito público: bancos de la partida, semáforo de endeudamiento y cotizaciones.
// Sin DOM. Ver la explicación de cada producto en data/banks.js.
import { BANK_TYPES } from './data/banks.js';
import { BANK_NAMES } from './data/names.js';
import { computeBalance } from './economy.js';
import { monthlyRate, schedule } from './finance.js';
import { T } from './i18n.js';
import { money } from './format.js';
import { ratePremium, corruptionOf } from './corruption.js';

// Nombre del semáforo de endeudamiento en el idioma actual
export const lightName = (light) => T(light.toUpperCase(), { verde: 'GREEN', amarillo: 'YELLOW', rojo: 'RED' }[light] || light.toUpperCase());

const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Bancos de esta partida: nombre y condiciones sorteadas.
 * `traits` (otro Rng, opcional) sortea además las condiciones de cada banco (desembolso, gracia,
 * comisión, prepago, aprobación mínima) entre las opciones de `vary`. Va en un Rng aparte para no
 * mover el resto de la partida (el plano y los documentos salen iguales con la misma semilla).
 */
export function generateBanks(rng, traits = null) {
  return Object.entries(BANK_TYPES).map(([type, t]) => {
    const bank = {
      id: type,
      type,
      name: rng.pick(BANK_NAMES[type]),
      spread: round1(rng.range(t.spread[0], t.spread[1])),
      cap: t.capFixed ? Math.round(rng.range(t.capFixed[0], t.capFixed[1]) / 1000) * 1000 : null,
      capIncome: t.capIncome ? round2(rng.range(t.capIncome[0], t.capIncome[1])) : null,
    };
    if (traits) {
      for (const [key, options] of Object.entries(t.vary || {})) {
        bank[key] = traits.weighted(options.map((o) => (Array.isArray(o) ? o : [o, 1])));
      }
    }
    return bank;
  });
}

/** Condiciones de un banco: las sorteadas en la partida o, en partidas viejas, las de siempre. */
export function bankTerms(bank) {
  const t = BANK_TYPES[bank.type];
  const pickV = (k) => (bank[k] !== undefined ? bank[k] : t[k]);
  return {
    disburse: pickV('disburse'),
    grace: pickV('grace'),
    fee: pickV('fee'),
    prepay: pickV('prepay'),
    minApproval: pickV('minApproval') || 0,
  };
}

/** Lo que el municipio le debe hoy a un banco (los créditos por desembolsar cuentan completos). */
export function exposure(state, bankId) {
  return state.loans.filter((l) => l.bankId === bankId).reduce((s, l) => s + l.balance, 0);
}

/** Restricciones vigentes por un plan de salvamento (partidas viejas: ninguna). */
export const restrictions = (state) => ({ freeze: state.restrictions?.freeze || 0, noCredit: state.restrictions?.noCredit || 0 });

// Ánimo del banco este mes (eventos del mercado, ver economy.js): promoción, exigente o cerrado
const moodOf = (bank) => (bank.mood && bank.mood.months > 0 ? bank.mood : null);

/** Interés bancario corriente y tasa de usura (1,5 × IBC), en % E.A. */
export const bankingRate = (state) => round1(state.ibr + 8);
export const usuryRate = (state) => round1(1.5 * bankingRate(state));

/** Semáforo de endeudamiento (Ley 358 simplificada). */
export function debtIndicators(state, extraBalance = 0, extraInterest = 0) {
  const b = computeBalance(state);
  const income = (b.taxes + Math.max(0, b.buildingsMoney) + Math.max(0, b.contractsMoney)) * 12;
  const opex = (b.expenses + Math.max(0, -b.buildingsMoney) + Math.max(0, -b.contractsMoney)) * 12;
  const savings = income - opex;
  const debt = state.loans.reduce((s, l) => s + l.balance, 0) + extraBalance;
  const interest = state.loans.reduce((s, l) => s + (l.balance * l.rateEA) / 100, 0) + extraInterest;
  const sustainability = income > 0 ? debt / income : debt > 0 ? Infinity : 0;
  const solvency = interest === 0 ? 0 : savings > 0 ? interest / savings : Infinity;
  const light = solvency > 0.6 || sustainability > 1 ? 'rojo' : solvency > 0.4 || sustainability > 0.8 ? 'amarillo' : 'verde';
  return { income, savings, debt, interest, sustainability, solvency, light };
}

// Cuánto más se puede prestar sin pasar del semáforo indicado
function headroom(ind, rateEA, level) {
  const sMax = level === 'verde' ? 0.8 : 1.0;
  const vMax = level === 'verde' ? 0.4 : 0.6;
  const bySust = sMax * ind.income - ind.debt;
  const bySolv = ind.savings > 0 ? (vMax * ind.savings - ind.interest) / (rateEA / 100) : 0;
  return Math.max(0, Math.min(bySust, bySolv));
}

const closest = (arr, v) => arr.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

/**
 * Cotización de un banco para un monto y plazo deseados.
 * Devuelve { available:false, reason } o la oferta completa con su tabla de amortización.
 */
export function quote(state, bank, amount, termWanted) {
  const t = BANK_TYPES[bank.type];
  const terms = bankTerms(bank);
  const mood = moodOf(bank);
  const base = { bank, type: t, available: false, mood };
  const ind = debtIndicators(state);
  const r = restrictions(state);
  if (r.noCredit > 0) {
    return {
      ...base,
      reason: T(
        `El plan de salvamento le prohíbe tomar créditos nuevos durante ${r.noCredit} mes(es) más.`,
        `The bailout plan bars you from taking new loans for ${r.noCredit} more month(s).`,
      ),
    };
  }
  if (mood?.kind === 'closed') {
    return {
      ...base,
      reason: T(
        `Suspendió los créditos a municipios mientras revisa su cartera (${mood.months} mes(es) más).`,
        `It has suspended lending to towns while it reviews its portfolio (${mood.months} more month(s)).`,
      ),
    };
  }
  if (!t.lights.includes(ind.light)) {
    return {
      ...base,
      reason: T(
        `Con el semáforo de endeudamiento en ${lightName(ind.light)}, este banco no le presta.`,
        `With the debt traffic light at ${lightName(ind.light)}, this bank won't lend to you.`,
      ),
    };
  }
  if (bank.type === 'fomento' && corruptionOf(state) >= 50) {
    return {
      ...base,
      reason: T(
        'No financia administraciones bajo sospecha de corrupción.',
        'It does not finance administrations suspected of corruption.',
      ),
    };
  }
  if (terms.minApproval && state.approval < terms.minApproval) {
    return {
      ...base,
      reason: T(`El comité de crédito exige al menos ${terms.minApproval}% de aprobación ciudadana.`, `The credit committee requires at least ${terms.minApproval}% public approval.`),
    };
  }

  const term = closest(t.terms, termWanted);
  let rate = state.ibr + bank.spread + (state.rules.rateAdj || 0) + (mood && mood.kind !== 'closed' ? mood.delta : 0);
  if (t.approvalDiscount) rate -= (state.approval - 50) * 0.05;
  // Riesgo reputacional (v0.5): la corrupción encarece; ser intachable abarata medio punto
  const reputation = ratePremium(state);
  rate += reputation;
  // Si ya le debe a este banco, presta menos (tope total) y cobra un poco más por concentración
  const owed = exposure(state, bank.id);
  const concentration = owed > 0 ? 1 : 0;
  rate += concentration;

  const limit = bank.cap ?? Math.round((bank.capIncome * ind.income) / 1000) * 1000;
  const cap = Math.max(0, limit - owed);
  const level = t.lights.includes('rojo') ? 'rojo' : t.lights.includes('amarillo') ? 'amarillo' : 'verde';
  const room = level === 'rojo' ? Infinity : headroom(ind, Math.max(rate, 1), level);
  const approved = Math.floor(Math.min(amount, cap, room) / 1000) * 1000;
  if (approved < t.minAmount) {
    return {
      ...base,
      reason:
        cap < t.minAmount && owed > 0
          ? T(
              `Ya le debe ${money(owed)} a este banco: llegó al tope de lo que le presta al municipio (${money(limit)}).`,
              `You already owe this bank ${money(owed)}: you've reached the most it will lend the town (${money(limit)}).`,
            )
          : room < t.minAmount
            ? T('Su capacidad de endeudamiento ya no alcanza para este banco.', 'Your borrowing capacity is no longer enough for this bank.')
            : T(`El monto mínimo es de ${money(t.minAmount)}.`, `The minimum amount is ${money(t.minAmount)}.`),
    };
  }

  const after = debtIndicators(state, approved, (approved * rate) / 100);
  let surcharge = 0;
  if (after.light === 'amarillo' && t.yellowSurcharge) surcharge = t.yellowSurcharge;
  rate += surcharge;
  const usury = usuryRate(state);
  const cappedByUsury = rate >= usury;
  rate = round2(Math.max(1, Math.min(rate, usury - 0.1)));

  const rows = schedule({ principal: approved, rateEA: rate, term, grace: terms.grace, system: t.system });
  const totalInterest = rows.reduce((s, r) => s + r.interest, 0);
  const fee = Math.round(approved * terms.fee);
  const payments = rows.map((r) => r.payment);
  return {
    ...base,
    available: true,
    requested: amount,
    approved,
    partial: approved < amount,
    rateEA: rate,
    rateMV: monthlyRate(rate) * 100,
    surcharge,
    concentration,
    reputation,
    owed,
    limit,
    cappedByUsury,
    term,
    grace: terms.grace,
    system: t.system,
    fee,
    net: approved - fee,
    firstPayment: payments[0],
    maxPayment: Math.max(...payments),
    lastPayment: payments[payments.length - 1],
    totalInterest,
    totalCost: totalInterest + fee,
    disburse: terms.disburse,
    prepay: terms.prepay,
    scandal: t.scandal || 0,
    lightAfter: after.light,
    schedule: rows,
  };
}

/** Todas las cotizaciones, ordenadas: disponibles primero, por costo total. */
export function quoteAll(state, amount, term) {
  const qs = state.banks.map((b) => quote(state, b, amount, term));
  return qs.sort((a, b) => (a.available === b.available ? (a.totalCost ?? 0) - (b.totalCost ?? 0) : a.available ? -1 : 1));
}
