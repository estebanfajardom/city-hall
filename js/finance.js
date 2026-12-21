// Matemática financiera pura (sin dependencias): tasas y amortización.

/** Tasa efectiva anual (en %) -> tasa mensual vencida (fracción). */
export const monthlyRate = (ea) => Math.pow(1 + ea / 100, 1 / 12) - 1;

/**
 * Cuánto se paga este mes de un crédito: { interest, capital }.
 * loan: { principal, balance, i (mensual), term, grace, system: 'frances'|'aleman', monthsPaid }
 */
export function loanStep(loan) {
  const interest = loan.balance * loan.i;
  if (loan.monthsPaid < loan.grace) return { interest, capital: 0 };
  const remaining = loan.term - loan.monthsPaid;
  if (remaining <= 1) return { interest, capital: loan.balance };
  if (loan.system === 'aleman') {
    return { interest, capital: Math.min(loan.balance, loan.principal / (loan.term - loan.grace)) };
  }
  // Francés: cuota fija sobre el saldo y los meses que faltan
  const cuota = loan.i === 0 ? loan.balance / remaining : (loan.balance * loan.i) / (1 - Math.pow(1 + loan.i, -remaining));
  return { interest, capital: Math.min(loan.balance, cuota - interest) };
}

/** Tabla de amortización completa. */
export function schedule({ principal, rateEA, term, grace = 0, system = 'frances' }) {
  const loan = { principal, balance: principal, i: monthlyRate(rateEA), term, grace, system, monthsPaid: 0 };
  const rows = [];
  while (loan.monthsPaid < term && loan.balance > 0.5) {
    const { interest, capital } = loanStep(loan);
    loan.balance -= capital;
    loan.monthsPaid += 1;
    rows.push({ n: loan.monthsPaid, interest, capital, payment: interest + capital, balance: Math.max(0, loan.balance) });
  }
  return rows;
}
