// Simulación mensual: balances, contaminación, aprobación, población, deuda y noticias.
// Sin DOM: se puede probar desde Node (npm test).
// Los parámetros que dependen de la dificultad están en state.rules (ver data/difficulty.js).
// Noticias, rubros y finales se guardan en los dos idiomas ({ es, en }, ver i18n.js).
import { BUILDINGS } from './data/buildings.js';
import { TRADE_KINDS } from './data/cities.js';
import { tileAt, sectorName } from './map.js';
import { loanStep, monthlyRate } from './finance.js';
import { money } from './format.js';
import { tr, bi, pick } from './i18n.js';
import { I } from './data/countries.js';
import { corruptionMonth, corruptionEnding, lateJustice, rumorPenalty } from './corruption.js';
import { contractActive, onBuilt, resourceMonth, reforest } from './resources.js';
import { planMonth, planMidterm, planResult, noteRibbon, queuePress } from './plan.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A qué campo del balance suma cada tipo de modificador temporal
const MOD_TARGET = {
  money: 'modsMoney',
  wasteCap: 'wasteCap',
  wasteGen: 'wasteGen',
  energyDemand: 'energyDemand',
  energyProd: 'energyProd',
  pollution: 'pollutionSrc',
  approval: 'approvalSrc',
  growth: 'growth',
};

// Parámetros globales (iguales en todas las dificultades)
export const TUNING = {
  costPerCitizen: 0.25, // $ de funcionamiento por habitante al mes
  energyPer1000: 4, // MW que consumen 1.000 habitantes
  wastePer1000: 5, // t/mes que generan 1.000 habitantes
  basePollution: 12, // la ciudad contamina algo aunque no haga nada
  failRefund: 0.4, // fracción que se recupera si una obra fracasa
};

export function computeBalance(state) {
  const pop = state.pop;
  const b = {
    taxes: Math.round(pop * state.rules.taxPerCitizen * state.taxRate),
    expenses: Math.round(state.expenses + pop * TUNING.costPerCitizen),
    buildingsMoney: 0,
    contractsMoney: 0,
    modsMoney: 0,
    debtService: 0,
    energyProd: state.baseEnergy,
    energyDemand: (pop / 1000) * TUNING.energyPer1000,
    wasteGen: (pop / 1000) * TUNING.wastePer1000,
    wasteCap: state.oldLandfill,
    pollutionSrc: TUNING.basePollution,
    approvalSrc: 0,
    growth: 0,
  };

  for (const bld of state.buildings) {
    const m = bld.monthly;
    if (m.energy > 0) b.energyProd += m.energy;
    else if (m.energy < 0) b.energyDemand -= m.energy;
    b.wasteGen += m.waste || 0;
    b.wasteCap += m.wasteCap || 0;
    b.pollutionSrc += m.pollution || 0;
    b.approvalSrc += m.approval || 0;
    b.growth += m.growth || 0;
    let cash = m.money || 0;
    if (BUILDINGS[bld.type].tourism && cash > 0) cash = Math.round(cash * (1 - state.pollution / 100));
    b.buildingsMoney += cash;
  }

  for (const c of state.contracts) {
    const total = c.amount * c.price;
    switch (c.kind) {
      case 'importar_basura':
        b.wasteGen += c.amount;
        b.contractsMoney += total;
        break;
      case 'exportar_basura':
        b.wasteGen -= c.amount;
        b.contractsMoney -= total;
        break;
      case 'vender_energia':
        b.energyDemand += c.amount;
        b.contractsMoney += total;
        break;
      case 'comprar_energia':
        b.energyProd += c.amount;
        b.contractsMoney -= total;
        break;
      default:
        // v0.6: vender madera, mineral, crudo o sal (solo paga si la obra que surte funciona)
        if (TRADE_KINDS[c.kind]?.weReceive && contractActive(state, c)) b.contractsMoney += total;
    }
  }

  for (const mod of state.modifiers) {
    const key = MOD_TARGET[mod.stat];
    if (key) b[key] += mod.value;
  }

  for (const loan of state.loans) {
    if (loan.status !== 'active') continue;
    const { interest, capital } = loanStep(loan);
    b.debtService += interest + capital;
  }
  b.debtService = Math.round(b.debtService);

  b.energyProd = Math.round(b.energyProd);
  b.energyDemand = Math.max(0, Math.round(b.energyDemand));
  b.wasteGen = Math.max(0, Math.round(b.wasteGen));
  b.wasteCap = Math.max(0, Math.round(b.wasteCap));
  b.net = b.taxes - b.expenses + b.buildingsMoney + b.contractsMoney + b.modsMoney - b.debtService;
  b.energyBalance = b.energyProd - b.energyDemand;
  b.deficit = Math.max(0, -b.energyBalance);
  b.blackout = b.energyDemand > 0 ? b.deficit / b.energyDemand : 0;
  b.wasteOverflow = Math.max(0, b.wasteGen - b.wasteCap);
  b.overflowRatio = b.wasteGen > 0 ? b.wasteOverflow / b.wasteGen : 0;
  return b;
}

export function applyEffects(state, eff = {}) {
  if (eff.money) state.money += eff.money;
  if (eff.approval) state.approval = clamp(state.approval + eff.approval, 0, 100);
  if (eff.pollution) state.pollution = clamp(state.pollution + eff.pollution, 0, 100);
  if (eff.pop) state.pop += eff.pop;
  if (eff.taxRate) state.taxRate = Math.round((state.taxRate + eff.taxRate) * 100) / 100;
  if (eff.expenses) state.expenses += eff.expenses;
  if (eff.oldLandfill) state.oldLandfill += eff.oldLandfill;
  if (eff.reforest) reforest(state, eff.reforest);
  if (eff.prep) state.prep = { ...(state.prep || {}), [eff.prep]: true }; // prevención (v0.7)
  if (eff.relation) {
    for (const [city, d] of Object.entries(eff.relation)) {
      state.relations[city] = clamp((state.relations[city] ?? 50) + d, 0, 100);
    }
  }
  for (const m of eff.mod ? [].concat(eff.mod) : []) {
    state.modifiers.push({ stat: m.stat, value: m.value, label: m.label, monthsLeft: m.months });
  }
}

export function simulateMonth(state, rng) {
  const rules = state.rules;
  const before = { money: state.money, pop: state.pop, approval: state.approval, pollution: state.pollution };
  const news = [];
  // headline/text: (l) => string en el idioma l; se guardan como { es, en }
  const push = (tone, headline, text, weight) => news.push({ tone, headline: headline && bi(headline), text: bi(text), weight });
  // Noticias que dejó algo pasado durante el mes (v0.7: el desastre)
  if (state.newsQueue?.length) news.push(...state.newsQueue.splice(0));
  const bname = (type, l) => tr(BUILDINGS[type].name, l);

  // 1. Obras que terminan este mes
  for (const p of state.pending) {
    const tile = tileAt(state.map, p.x, p.y);
    const where = sectorName(p.x, p.y);
    tile.underConstruction = false;
    if (p.ok) {
      tile.building = p.type;
      state.buildings.push({ type: p.type, x: p.x, y: p.y, cost: p.cost, monthly: p.monthly, floodRisk: p.floodRisk, month: state.month });
      onBuilt(state, state.buildings[state.buildings.length - 1], rng);
      noteRibbon(state, state.buildings[state.buildings.length - 1]); // v0.8: invitación a inaugurar
      applyEffects(state, p.onBuild);
      const notes = (l) => p.notes.map((n) => tr(n, l)).join(' ');
      push(
        'good',
        (l) => pick(l, `¡Inaugurada la obra ${bname(p.type, l)}!`, `${bname(p.type, l)} opens!`),
        (l) =>
          pick(l, `Se inauguró ${bname(p.type, l)} en el sector ${where}.`, `The ${bname(p.type, l)} opened in sector ${where}.`) +
          (p.notes.length ? pick(l, ` Informe de obra: ${notes(l)}`, ` Site report: ${notes(l)}`) : ''),
        3,
      );
    } else {
      tile.building = null;
      const refund = Math.round((p.cost * TUNING.failRefund) / 100) * 100;
      state.money += refund;
      state.approval = clamp(state.approval - 3, 0, 100);
      queuePress(state, 'failed', { where });
      push(
        'bad',
        (l) => pick(l, `Escándalo en ${where}: obra abandonada`, `Scandal in ${where}: project abandoned`),
        (l) =>
          pick(
            l,
            `La obra «${bname(p.type, l)}» en ${where} fue abandonada. ${p.notes.map((n) => tr(n, l)).join(' ')} Se recuperaron ${money(refund, l)} de ${money(p.cost, l)}.`,
            `The «${bname(p.type, l)}» project in ${where} was abandoned. ${p.notes.map((n) => tr(n, l)).join(' ')} ${money(refund, l)} of ${money(p.cost, l)} was recovered.`,
          ),
        5,
      );
    }
  }
  state.pending = [];

  // 1b. Recursos de la tierra (v0.6): tala, minas y pozos que se agotan
  resourceMonth(state, rng, push);

  // 2. Balance del mes (incluye la cuota de los créditos activos)
  const bal = computeBalance(state);

  // 3. Créditos: pagar cuotas, desembolsar los pendientes, escándalos y trampas de la letra pequeña
  let disbursed = 0;
  const usury = Math.round(1.5 * (state.ibr + 8) * 10) / 10; // = usuryRate (banking.js)
  for (const loan of state.loans) {
    if (loan.status === 'pending') {
      // "Desembolso sujeto a verificación": hay créditos que tardan más de un cierre
      if (loan.waits > 1) {
        loan.waits -= 1;
        push(
          'bad',
          null,
          (l) =>
            pick(
              l,
              `${loan.bankName} sigue «verificando» el desembolso de su crédito. El dinero todavía no llega.`,
              `${loan.bankName} is still "reviewing" your loan disbursement. The money hasn't arrived yet.`,
            ),
          2,
        );
        continue;
      }
      loan.status = 'active';
      const net = loan.principal - loan.fee;
      disbursed += net;
      push('good', null, (l) => pick(l, `${loan.bankName} desembolsó ${money(net, l)} del crédito aprobado.`, `${loan.bankName} disbursed ${money(net, l)} of the approved loan.`), 2);
      continue;
    }
    const { interest, capital } = loanStep(loan);
    loan.balance = Math.max(0, loan.balance - capital);
    loan.interestPaid += interest;
    loan.monthsPaid += 1;
    // Tasa promocional que se acaba: desde ahora IBR + muchos puntos
    if (loan.stepUp && loan.monthsPaid >= loan.stepUp.after && loan.balance >= 1) {
      const old = loan.rateEA;
      loan.rateEA = Math.round(Math.min(state.ibr + loan.stepUp.jump, usury - 0.1) * 100) / 100;
      loan.i = monthlyRate(loan.rateEA);
      loan.stepUp = null;
      push(
        'bad',
        (l) => pick(l, `Se disparó la tasa del crédito con ${loan.bankName}`, `The rate on the ${loan.bankName} loan shot up`),
        (l) =>
          pick(
            l,
            `Terminó la tasa promocional: el crédito con ${loan.bankName} pasa de ${old.toFixed(1)}% a ${loan.rateEA.toFixed(1)}% E.A., tal como decía la letra pequeña.`,
            `The promotional rate is over: the ${loan.bankName} loan goes from ${old.toFixed(1)}% to ${loan.rateEA.toFixed(1)}% APR, just as the fine print said.`,
          ),
        4,
      );
    }
    // Cuota globo: avisar un mes antes de que llegue la cuota con todo el capital
    if (loan.balloon && loan.monthsPaid === loan.term - 1 && loan.balance >= 1) {
      const due = Math.round(loan.balance * (1 + loan.i));
      push(
        'bad',
        (l) => pick(l, `Se viene la cuota globo de ${loan.bankName}`, `The ${loan.bankName} balloon payment is coming`),
        (l) =>
          pick(
            l,
            `El próximo cierre vence la última cuota del crédito con ${loan.bankName}: ${money(due, l)}, todo el capital de una vez.`,
            `At the next close the final payment on the ${loan.bankName} loan is due: ${money(due, l)}, the whole principal at once.`,
          ),
        4,
      );
    }
    if (loan.scandal && !loan.scandalized && rng.chance(loan.scandal)) {
      loan.scandalized = true;
      state.approval = clamp(state.approval - 5, 0, 100);
      queuePress(state, 'loan', { bank: loan.bankName });
      push(
        'bad',
        (l) => pick(l, 'La Alcaldía, endeudada con una financiera', 'City Hall in debt to a loan shark'),
        (l) =>
          pick(
            l,
            `La prensa revela que la Alcaldía tomó un crédito con ${loan.bankName} a ${loan.rateEA.toFixed(1)}% E.A. La oposición habla de "despilfarro".`,
            `The press reveals that City Hall took a loan from ${loan.bankName} at ${loan.rateEA.toFixed(1)}% APR. The opposition calls it "squandering".`,
          ),
        4,
      );
    }
  }
  for (const loan of state.loans.filter((l) => l.status === 'active' && (l.balance < 1 || l.monthsPaid >= l.term))) {
    push('good', null, (l) => pick(l, `Se terminó de pagar el crédito con ${loan.bankName}.`, `The loan with ${loan.bankName} is fully paid off.`), 1);
  }
  state.loans = state.loans.filter((l) => !(l.status === 'active' && (l.balance < 1 || l.monthsPaid >= l.term)));

  // 4. Crecientes en terreno inundable
  let repairs = 0;
  for (const b of state.buildings) {
    if (!b.floodRisk || !rng.chance(rules.floodChance)) continue;
    const cost = Math.round((b.cost * 0.2) / 1000) * 1000;
    repairs += cost;
    state.approval = clamp(state.approval - 1.5, 0, 100);
    const where = sectorName(b.x, b.y);
    push(
      'bad',
      (l) => pick(l, `Creciente golpea el sector ${where}`, `Flood hits sector ${where}`),
      (l) =>
        pick(
          l,
          `El agua inundó ${bname(b.type, l)} (${where}). Reparaciones: ${money(cost, l)}.`,
          `Water flooded the ${bname(b.type, l)} (${where}). Repairs: ${money(cost, l)}.`,
        ),
      4,
    );
  }
  state.money += bal.net - repairs + disbursed;

  // Cláusula aceleratoria: si la caja cierra en rojo, el acreedor cobra todo el saldo de una vez
  let accelerated = 0;
  for (const loan of state.loans.filter((l) => l.accel && l.status === 'active')) {
    if (state.money >= 0) break;
    const due = Math.round(loan.balance);
    accelerated += due;
    state.money -= due;
    state.approval = clamp(state.approval - 2, 0, 100);
    state.loans = state.loans.filter((l) => l !== loan);
    push(
      'bad',
      (l) => pick(l, `${loan.bankName} cobra todo el crédito de una vez`, `${loan.bankName} calls in the whole loan`),
      (l) =>
        pick(
          l,
          `La caja cerró el mes en rojo y ${loan.bankName} hizo valer la cláusula aceleratoria: exige ya los ${money(due, l)} que se le deben.`,
          `The treasury closed the month in the red and ${loan.bankName} invoked the acceleration clause: it demands the ${money(due, l)} owed, right now.`,
        ),
      6,
    );
  }

  // 5. Contaminación, aprobación y población se acercan poco a poco a su objetivo
  const pTarget = clamp(bal.pollutionSrc + bal.wasteOverflow * 0.6, 0, 100);
  state.pollution = clamp(state.pollution + (pTarget - state.pollution) * 0.35, 0, 100);

  const aTarget = clamp(
    50 + bal.approvalSrc - Math.max(0, state.pollution - 15) * 0.6 - bal.blackout * 60 - bal.overflowRatio * 40 - (state.taxRate - 1) * 40 - rumorPenalty(state),
    0,
    100,
  );
  state.approval = clamp(state.approval + (aTarget - state.approval) * 0.35, 0, 100);

  const rate =
    0.008 +
    (rules.growthBonus || 0) +
    (state.approval - 50) / 2500 -
    Math.max(0, state.pollution - 20) / 2500 -
    bal.blackout * 0.05 +
    bal.growth;
  state.pop = Math.max(1000, Math.round(state.pop * (1 + rate)));

  if (bal.deficit > 0) {
    push(
      'bad',
      (l) => pick(l, `¡Apagones en ${state.cityName}!`, `Blackouts in ${state.cityName}!`),
      (l) => pick(l, `Faltaron ${bal.deficit} MW. Barrios enteros a oscuras.`, `${bal.deficit} MW short. Whole neighborhoods in the dark.`),
      4,
    );
  }
  if (bal.wasteOverflow > 0) {
    push(
      'bad',
      (l) => pick(l, 'Montañas de basura en las calles', 'Mountains of garbage in the streets'),
      (l) =>
        pick(
          l,
          `${bal.wasteOverflow} t de residuos sin dónde disponer se acumulan en las esquinas.`,
          `${bal.wasteOverflow} t of waste with nowhere to go pile up on street corners.`,
        ),
      4,
    );
  }

  // 6. El vertedero viejo se sigue llenando
  const prevLandfill = state.oldLandfill;
  state.oldLandfill = Math.max(0, state.oldLandfill - rules.landfillDecay);
  if (prevLandfill > 0 && state.oldLandfill === 0) {
    push(
      'bad',
      (l) => pick(l, 'Cierra el vertedero municipal', 'Town dump closes'),
      (l) => pick(l, 'El vertedero municipal cerró: ya no recibe ni una tonelada más.', "The town dump has closed: it won't take a single ton more."),
      3,
    );
  } else if (state.oldLandfill > 0 && state.oldLandfill <= 24) {
    const left = state.oldLandfill;
    push(
      'neutral',
      (l) => pick(l, 'El vertedero municipal, al límite', 'Town dump at its limit'),
      (l) =>
        pick(l, `El vertedero municipal solo admite ${left} t/mes y se sigue llenando.`, `The town dump only takes ${left} t/month and keeps filling up.`),
      2,
    );
  }

  // 7. Convenios y modificadores que vencen
  for (const c of state.contracts) c.monthsLeft -= 1;
  for (const c of state.contracts.filter((c) => c.monthsLeft <= 0)) {
    const city = state.neighbors[c.city].name;
    const what = (l) => TRADE_KINDS[c.kind].short(c.amount, l);
    push('neutral', null, (l) => pick(l, `Venció el convenio con ${city}: ${what(l)}.`, `The agreement with ${city} expired: ${what(l)}.`), 1);
  }
  state.contracts = state.contracts.filter((c) => c.monthsLeft > 0);

  for (const m of state.modifiers) m.monthsLeft -= 1;
  for (const m of state.modifiers.filter((m) => m.monthsLeft <= 0)) {
    push('neutral', null, (l) => pick(l, `Terminó: ${tr(m.label, l)}.`, `Ended: ${tr(m.label, l)}.`), 1);
  }
  state.modifiers = state.modifiers.filter((m) => m.monthsLeft > 0);

  // 8. Las relaciones vuelven lentamente a la neutralidad; la tasa de referencia se mueve
  for (const k of Object.keys(state.relations)) state.relations[k] += Math.sign(50 - state.relations[k]);
  const prevIbr = state.ibr;
  state.ibr = Math.round(clamp(state.ibr + rng.range(-0.35, 0.35), 6, 14) * 100) / 100;
  if (Math.abs(state.ibr - prevIbr) > 0.3) {
    const up = state.ibr > prevIbr;
    const ibr = state.ibr.toFixed(2);
    push(
      'neutral',
      null,
      (l) =>
        pick(
          l,
          `El Banco Central ${up ? 'subió' : 'bajó'} las tasas: la tasa ${I('rate', l)} queda en ${ibr}% E.A.`,
          `The Central Bank ${up ? 'raised' : 'cut'} rates: the benchmark rate (${I('rate', l)}) is now ${ibr}%.`,
        ),
      1,
    );
  }

  // 9. Mercado de crédito: de vez en cuando un banco lanza una campaña, se pone exigente o suspende
  // los créditos a municipios. Al que va ganando le tocan más bancos exigentes; al que va perdiendo,
  // más campañas (Mario Kart, pedido del dueño).
  marketMoves(state, rng, push);

  // 10. Corrupción (v0.5): el medidor baja si no hubo sobres, investigaciones, multas
  const hadInv = !!state.investigation;
  const { fine } = corruptionMonth(state, rng, { push, pick, money });
  if (!hadInv && state.investigation) {
    queuePress(state, 'investigation', { entity: state.investigation.entity });
    // v0.6.0: la carpeta cae sobre el escritorio al empezar el mes (la interfaz muestra la escena)
    (state.scenes ||= []).push({ id: 'investigation', entity: state.investigation.entity });
  }
  state.money -= fine;

  // 11. Restricciones del plan de salvamento
  if (state.restrictions) {
    for (const k of ['freeze', 'noCredit']) {
      if (state.restrictions[k] > 0) {
        state.restrictions[k] -= 1;
        if (state.restrictions[k] === 0) {
          push(
            'good',
            null,
            (l) =>
              k === 'freeze'
                ? pick(l, 'Se levanta el congelamiento de obras del plan de salvamento.', 'The bailout freeze on public works is lifted.')
                : pick(l, 'Se levanta la prohibición de endeudarse del plan de salvamento.', 'The bailout borrowing ban is lifted.'),
            2,
          );
        }
      }
    }
  }

  // v0.8: lo que piden las promesas de campaña (apagones, impuestos) y el balance de mitad de periodo
  planMonth(state, bal);
  planMidterm(state, push);

  if (state.pollution > 50) {
    queuePress(state, 'pollution');
    push(
      'bad',
      (l) => pick(l, 'Alerta ambiental', 'Environmental alert'),
      (l) =>
        pick(
          l,
          'El aire y el agua están en niveles críticos. Los hospitales reportan más consultas respiratorias.',
          'Air and water are at critical levels. Hospitals report more respiratory cases.',
        ),
      3,
    );
  }
  if (!news.length) {
    push(
      'neutral',
      (l) => pick(l, `Mes tranquilo en ${state.cityName}`, `A quiet month in ${state.cityName}`),
      (l) => pick(l, 'Nada grave que reportar. Los cafés comentan el clima.', 'Nothing serious to report. The cafés are chatting about the weather.'),
      0,
    );
  }
  news.sort((a, b) => b.weight - a.weight);

  const report = {
    month: state.month,
    news,
    before,
    after: { money: state.money, pop: state.pop, approval: state.approval, pollution: state.pollution },
    finance: [
      [{ es: 'Impuestos', en: 'Taxes' }, bal.taxes],
      [{ es: 'Funcionamiento', en: 'Operations' }, -bal.expenses],
      [{ es: 'Obras y empresas', en: 'Works and companies' }, bal.buildingsMoney],
      [{ es: 'Convenios', en: 'Agreements' }, bal.contractsMoney],
      [{ es: 'Otros compromisos', en: 'Other commitments' }, bal.modsMoney],
      [{ es: 'Servicio de la deuda', en: 'Debt service' }, -bal.debtService],
      [{ es: 'Desembolsos de crédito', en: 'Loan disbursements' }, disbursed],
      [{ es: 'Cobro anticipado de créditos', en: 'Loans called in early' }, -accelerated],
      [{ es: 'Multas: {auditShort}', en: '{AuditShort} fines' }, -fine],
      [{ es: 'Reparaciones', en: 'Repairs' }, -repairs],
    ].filter(([, v]) => v !== 0),
    balance: bal,
  };

  state.history.push({ month: state.month, ...report.after });
  state.month += 1;
  state.status = checkEnd(state, rng);
  return report;
}

function marketMoves(state, rng, push) {
  if (!state.banks) return;
  for (const b of state.banks) {
    if (!b.mood) continue;
    b.mood.months -= 1;
    if (b.mood.months <= 0) b.mood = null;
  }
  if (!rng.chance(0.3)) return;
  const free = state.banks.filter((b) => !b.mood && b.type !== 'financiera');
  if (!free.length) return;
  const bank = rng.pick(free);
  const target = state.rules.electionTarget;
  const good = state.approval >= target && state.money > 60000;
  const bad = state.money < 0 || state.approval < target - 15;
  const kind = rng.weighted([
    ['promo', good ? 1 : bad ? 3 : 2],
    ['tight', good ? 3 : bad ? 1 : 2],
    ['closed', 1],
  ]);
  if (kind === 'promo') {
    const d = Math.round(rng.range(1, 2.5) * 10) / 10;
    bank.mood = { kind, delta: -d, months: 3 };
    push(
      'good',
      null,
      (l) =>
        pick(
          l,
          `${bank.name} lanza una campaña para municipios: baja su tasa ${d.toFixed(1)} puntos durante 3 meses.`,
          `${bank.name} launches a campaign for towns: it cuts its rate by ${d.toFixed(1)} points for 3 months.`,
        ),
      2,
    );
  } else if (kind === 'tight') {
    const d = Math.round(rng.range(1.5, 3) * 10) / 10;
    bank.mood = { kind, delta: d, months: 3 };
    push(
      'neutral',
      null,
      (l) =>
        pick(
          l,
          `${bank.name} endurece sus condiciones: sube su tasa ${d.toFixed(1)} puntos durante 3 meses.`,
          `${bank.name} tightens its terms: it raises its rate by ${d.toFixed(1)} points for 3 months.`,
        ),
      2,
    );
  } else {
    bank.mood = { kind, delta: 0, months: 2 };
    push(
      'neutral',
      null,
      (l) =>
        pick(
          l,
          `${bank.name} suspende por dos meses los créditos a municipios mientras revisa su cartera.`,
          `${bank.name} suspends lending to towns for two months while it reviews its portfolio.`,
        ),
      2,
    );
  }
}

export function checkEnd(state, rng = null) {
  const r = state.rules;
  const justice = corruptionEnding(state);
  if (justice) return justice;
  if (state.money < r.bankruptcy) {
    return {
      over: true,
      win: false,
      cause: 'bankruptcy',
      title: { es: '{Takeover}', en: '{Takeover}' },
      text: {
        es: 'Las arcas municipales quebraron. {Gob} asume el control fiscal y usted sale del Despacho por la puerta de atrás.',
        en: 'The town coffers went bust. {Gob} takes over the finances and you leave the Office through the back door.',
      },
    };
  }
  if (state.approval < r.revocation) {
    return {
      over: true,
      win: false,
      cause: 'recall',
      title: { es: 'Revocatoria del mandato', en: 'Recall election' },
      text: {
        es: 'Los ciudadanos firmaron en masa. La revocatoria fue un éxito y su periodo termina antes de tiempo.',
        en: 'Citizens signed en masse. The recall succeeded and your term ends early.',
      },
    };
  }
  if (state.month > state.maxMonths) {
    // v0.8: las promesas de campaña cuentan en las urnas
    const bonus = planResult(state);
    if (bonus) state.approval = clamp(state.approval + bonus, 0, 100);
    const a = Math.round(state.approval);
    const city = state.cityName;
    // Las pruebas que nadie encontró durante el periodo pueden aparecer después (v0.5)
    if (lateJustice(state, rng)) {
      return {
        over: true,
        win: false,
        cause: 'prison_later',
        title: { es: 'Tres años después…', en: 'Three years later…' },
        text: bi((l) =>
          pick(
            l,
            `Terminó su periodo con ${a}% de aprobación y ${a >= r.electionTarget ? 'su movimiento ganó las elecciones' : 'la oposición se quedó con la alcaldía'}. Pero el expediente seguía ahí: tres años después, ${I('prosecutor', l)} lo capturó por los sobres que recibió en el Despacho.`,
            `You finished your term with ${a}% approval and ${a >= r.electionTarget ? 'your movement won the election' : 'the opposition took City Hall'}. But the case file was still there: three years later, ${I('prosecutor', l)} arrested you over the envelopes you took in the Office.`,
          ),
        ),
      };
    }
    return a >= r.electionTarget
      ? {
          over: true,
          win: true,
          cause: 'election_win',
          title: { es: 'Elecciones: su movimiento gana', en: 'Election: your movement wins' },
          text: bi((l) =>
            pick(
              l,
              `Con ${a}% de aprobación (la meta era ${r.electionTarget}%), ${city} premia su gestión y su sucesor llega con el camino despejado.`,
              `With ${a}% approval (the target was ${r.electionTarget}%), ${city} rewards your term and your successor takes office with a clear path.`,
            ),
          ),
        }
      : {
          over: true,
          win: false,
          cause: 'election_loss',
          title: { es: 'Derrota en las urnas', en: 'Defeat at the polls' },
          text: bi((l) =>
            pick(
              l,
              `Con ${a}% de aprobación (hacía falta ${r.electionTarget}%), la oposición gana la alcaldía de ${city} y promete "revisar todos los contratos".`,
              `With ${a}% approval (${r.electionTarget}% was needed), the opposition wins City Hall in ${city} and promises to "review every contract".`,
            ),
          ),
        };
  }
  return null;
}
