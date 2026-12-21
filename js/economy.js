// Simulación mensual: balances, contaminación, aprobación, población, deuda y noticias.
// Sin DOM: se puede probar desde Node (npm test).
// Los parámetros que dependen de la dificultad están en state.rules (ver data/difficulty.js).
import { BUILDINGS } from './data/buildings.js';
import { TRADE_KINDS } from './data/cities.js';
import { tileAt, sectorName } from './map.js';
import { loanStep } from './finance.js';
import { money } from './format.js';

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
  const push = (tone, headline, text, weight) => news.push({ tone, headline, text, weight });

  // 1. Obras que terminan este mes
  for (const p of state.pending) {
    const def = BUILDINGS[p.type];
    const tile = tileAt(state.map, p.x, p.y);
    const where = sectorName(p.x, p.y);
    tile.underConstruction = false;
    if (p.ok) {
      tile.building = p.type;
      state.buildings.push({ type: p.type, x: p.x, y: p.y, cost: p.cost, monthly: p.monthly, floodRisk: p.floodRisk, month: state.month });
      applyEffects(state, p.onBuild);
      const extra = p.notes.length ? ` Informe de obra: ${p.notes.join(' ')}` : '';
      push('good', `¡Inaugurada la obra ${def.name}!`, `Se inauguró ${def.name} en el sector ${where}.${extra}`, 3);
    } else {
      tile.building = null;
      const refund = Math.round((p.cost * TUNING.failRefund) / 100) * 100;
      state.money += refund;
      state.approval = clamp(state.approval - 3, 0, 100);
      push(
        'bad',
        `Escándalo en ${where}: obra abandonada`,
        `La obra «${def.name}» en ${where} fue abandonada. ${p.notes.join(' ')} Se recuperaron ${money(refund)} de ${money(p.cost)}.`,
        5,
      );
    }
  }
  state.pending = [];

  // 2. Balance del mes (incluye la cuota de los créditos activos)
  const bal = computeBalance(state);

  // 3. Créditos: pagar cuotas, desembolsar los pendientes, escándalos
  let disbursed = 0;
  for (const loan of state.loans) {
    if (loan.status === 'pending') {
      loan.status = 'active';
      const net = loan.principal - loan.fee;
      disbursed += net;
      push('good', null, `${loan.bankName} desembolsó ${money(net)} del crédito aprobado.`, 2);
      continue;
    }
    const { interest, capital } = loanStep(loan);
    loan.balance = Math.max(0, loan.balance - capital);
    loan.interestPaid += interest;
    loan.monthsPaid += 1;
    if (loan.scandal && !loan.scandalized && rng.chance(loan.scandal)) {
      loan.scandalized = true;
      state.approval = clamp(state.approval - 5, 0, 100);
      push(
        'bad',
        'La Alcaldía, endeudada con una financiera',
        `La prensa revela que la Alcaldía tomó un crédito con ${loan.bankName} a ${loan.rateEA.toFixed(1)}% E.A. La oposición habla de "despilfarro".`,
        4,
      );
    }
  }
  for (const loan of state.loans.filter((l) => l.status === 'active' && (l.balance < 1 || l.monthsPaid >= l.term))) {
    push('good', null, `Se terminó de pagar el crédito con ${loan.bankName}.`, 1);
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
    push('bad', `Creciente golpea el sector ${where}`, `El agua inundó ${BUILDINGS[b.type].name} (${where}). Reparaciones: ${money(cost)}.`, 4);
  }
  state.money += bal.net - repairs + disbursed;

  // 5. Contaminación, aprobación y población se acercan poco a poco a su objetivo
  const pTarget = clamp(bal.pollutionSrc + bal.wasteOverflow * 0.6, 0, 100);
  state.pollution = clamp(state.pollution + (pTarget - state.pollution) * 0.35, 0, 100);

  const aTarget = clamp(
    50 + bal.approvalSrc - Math.max(0, state.pollution - 15) * 0.6 - bal.blackout * 60 - bal.overflowRatio * 40 - (state.taxRate - 1) * 40,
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

  if (bal.deficit > 0) push('bad', `¡Apagones en ${state.cityName}!`, `Faltaron ${bal.deficit} MW. Barrios enteros a oscuras.`, 4);
  if (bal.wasteOverflow > 0) {
    push('bad', 'Montañas de basura en las calles', `${bal.wasteOverflow} t de residuos sin dónde disponer se acumulan en las esquinas.`, 4);
  }

  // 6. El vertedero viejo se sigue llenando
  const prevLandfill = state.oldLandfill;
  state.oldLandfill = Math.max(0, state.oldLandfill - rules.landfillDecay);
  if (prevLandfill > 0 && state.oldLandfill === 0) {
    push('bad', 'Cierra el vertedero municipal', 'El vertedero municipal cerró: ya no recibe ni una tonelada más.', 3);
  } else if (state.oldLandfill > 0 && state.oldLandfill <= 24) {
    push('neutral', 'El vertedero municipal, al límite', `El vertedero municipal solo admite ${state.oldLandfill} t/mes y se sigue llenando.`, 2);
  }

  // 7. Convenios y modificadores que vencen
  for (const c of state.contracts) c.monthsLeft -= 1;
  for (const c of state.contracts.filter((c) => c.monthsLeft <= 0)) {
    push('neutral', null, `Venció el convenio con ${state.neighbors[c.city].name}: ${TRADE_KINDS[c.kind].short(c.amount)}.`, 1);
  }
  state.contracts = state.contracts.filter((c) => c.monthsLeft > 0);

  for (const m of state.modifiers) m.monthsLeft -= 1;
  for (const m of state.modifiers.filter((m) => m.monthsLeft <= 0)) push('neutral', null, `Terminó: ${m.label}.`, 1);
  state.modifiers = state.modifiers.filter((m) => m.monthsLeft > 0);

  // 8. Las relaciones vuelven lentamente a la neutralidad; la tasa de referencia se mueve
  for (const k of Object.keys(state.relations)) state.relations[k] += Math.sign(50 - state.relations[k]);
  const prevIbr = state.ibr;
  state.ibr = Math.round(clamp(state.ibr + rng.range(-0.35, 0.35), 6, 14) * 100) / 100;
  if (Math.abs(state.ibr - prevIbr) > 0.3) {
    push('neutral', null, `El Banco Central ${state.ibr > prevIbr ? 'subió' : 'bajó'} las tasas: la IBR queda en ${state.ibr.toFixed(2)}% E.A.`, 1);
  }

  if (state.pollution > 50) {
    push('bad', 'Alerta ambiental', 'El aire y el agua están en niveles críticos. Los hospitales reportan más consultas respiratorias.', 3);
  }
  if (!news.length) push('neutral', `Mes tranquilo en ${state.cityName}`, 'Nada grave que reportar. Los cafés comentan el clima.', 0);
  news.sort((a, b) => b.weight - a.weight);

  const report = {
    month: state.month,
    news,
    before,
    after: { money: state.money, pop: state.pop, approval: state.approval, pollution: state.pollution },
    finance: [
      ['Impuestos', bal.taxes],
      ['Funcionamiento', -bal.expenses],
      ['Obras y empresas', bal.buildingsMoney],
      ['Convenios', bal.contractsMoney],
      ['Otros compromisos', bal.modsMoney],
      ['Servicio de la deuda', -bal.debtService],
      ['Desembolsos de crédito', disbursed],
      ['Reparaciones', -repairs],
    ].filter(([, v]) => v !== 0),
    balance: bal,
  };

  state.history.push({ month: state.month, ...report.after });
  state.month += 1;
  state.status = checkEnd(state);
  return report;
}

export function checkEnd(state) {
  const r = state.rules;
  if (state.money < r.bankruptcy) {
    return {
      over: true,
      win: false,
      title: 'Intervención de la Gobernación',
      text: 'Las arcas municipales quebraron. La Gobernación asume el control fiscal y usted sale del Despacho por la puerta de atrás.',
    };
  }
  if (state.approval < r.revocation) {
    return {
      over: true,
      win: false,
      title: 'Revocatoria del mandato',
      text: 'Los ciudadanos firmaron en masa. La revocatoria fue un éxito y su periodo termina antes de tiempo.',
    };
  }
  if (state.month > state.maxMonths) {
    const a = Math.round(state.approval);
    return a >= r.electionTarget
      ? {
          over: true,
          win: true,
          title: 'Elecciones: su movimiento gana',
          text: `Con ${a}% de aprobación (la meta era ${r.electionTarget}%), ${state.cityName} premia su gestión y su sucesor llega con el camino despejado.`,
        }
      : {
          over: true,
          win: false,
          title: 'Derrota en las urnas',
          text: `Con ${a}% de aprobación (hacía falta ${r.electionTarget}%), la oposición gana la alcaldía de ${state.cityName} y promete "revisar todos los contratos".`,
        };
  }
  return null;
}
