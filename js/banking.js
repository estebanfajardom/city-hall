// Crédito público: bancos de la partida, semáforo de endeudamiento y cotizaciones.
// Sin DOM. Ver la explicación de cada producto en data/banks.js.
import { BANK_TYPES } from './data/banks.js';
import { BANK_NAMES } from './data/names.js';
import { computeBalance } from './economy.js';
import { monthlyRate, schedule } from './finance.js';
import { T } from './i18n.js';
import { money } from './format.js';

// Nombre del semáforo de endeudamiento en el idioma actual
export const lightName = (light) => T(light.toUpperCase(), { verde: 'GREEN', amarillo: 'YELLOW', rojo: 'RED' }[light] || light.toUpperCase());

const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;

/** Bancos de esta partida: nombre y condiciones sorteadas. */
export function generateBanks(rng) {
  return Object.entries(BANK_TYPES).map(([type, t]) => ({
    id: type,
    type,
    name: rng.pick(BANK_NAMES[type]),
    spread: round1(rng.range(t.spread[0], t.spread[1])),
    cap: t.capFixed ? Math.round(rng.range(t.capFixed[0], t.capFixed[1]) / 1000) * 1000 : null,
    capIncome: t.capIncome ? round2(rng.range(t.capIncome[0], t.capIncome[1])) : null,
  }));
}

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
  const base = { bank, type: t, available: false };
  const ind = debtIndicators(state);
  if (!t.lights.includes(ind.light)) {
    return {
      ...base,
      reason: T(
        `Con el semáforo de endeudamiento en ${lightName(ind.light)}, este banco no le presta.`,
        `With the debt traffic light at ${lightName(ind.light)}, this bank won't lend to you.`,
      ),
    };
  }
  if (t.minApproval && state.approval < t.minApproval) {
    return {
      ...base,
      reason: T(`El comité de crédito exige al menos ${t.minApproval}% de aprobación ciudadana.`, `The credit committee requires at least ${t.minApproval}% public approval.`),
    };
  }

  const term = closest(t.terms, termWanted);
  let rate = state.ibr + bank.spread + (state.rules.rateAdj || 0);
  if (t.approvalDiscount) rate -= (state.approval - 50) * 0.05;

  const cap = bank.cap ?? Math.round((bank.capIncome * ind.income) / 1000) * 1000;
  const level = t.lights.includes('rojo') ? 'rojo' : t.lights.includes('amarillo') ? 'amarillo' : 'verde';
  const room = level === 'rojo' ? Infinity : headroom(ind, Math.max(rate, 1), level);
  const approved = Math.floor(Math.min(amount, cap, room) / 1000) * 1000;
  if (approved < t.minAmount) {
    return {
      ...base,
      reason:
        room < t.minAmount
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

  const rows = schedule({ principal: approved, rateEA: rate, term, grace: t.grace, system: t.system });
  const totalInterest = rows.reduce((s, r) => s + r.interest, 0);
  const fee = Math.round(approved * t.fee);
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
    cappedByUsury,
    term,
    grace: t.grace,
    system: t.system,
    fee,
    net: approved - fee,
    firstPayment: payments[0],
    maxPayment: Math.max(...payments),
    lastPayment: payments[payments.length - 1],
    totalInterest,
    totalCost: totalInterest + fee,
    disburse: t.disburse,
    prepay: t.prepay,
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
