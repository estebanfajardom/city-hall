// Bot sensato para medir el balance (lo usan bancos.test.js y corrupcion.test.js).
// Aprueba licencias en buen sitio si le alcanza (o pide crédito si policy.borrow), convenios que le
// sirven, decretos que no bajan la aprobación. Ofertas de crédito, salvamento y sobres según policy:
//   offers: 'none' | 'read' (solo las honestas) | 'all'   rescue: true | false
//   bribes: 'none' | 'kickback' (solo efectivo de contratistas) | 'all'
import { newGame, takeNext, decide, canApprove, endMonth, startMonth, takeLoan, dispatchEmergency, answerPress, needsCouncil, councilFor, councilDeal } from '../js/game.js';
import { bestAnswers } from '../js/plan.js';
import { bestPicks } from '../js/risk.js';
import { quoteAll } from '../js/banking.js';
import { evaluateSite } from '../js/data/buildings.js';
import { POLICIES } from '../js/data/policies.js';
import { TRADE_KINDS } from '../js/data/cities.js';
import { computeBalance } from '../js/economy.js';
import { Rng } from '../js/rng.js';

export function playBot(seed, policy, difficulty = 'normal', months = 24, biome = undefined) {
  const s = newGame({ seed, difficulty, months, biome, country: policy.country }); // v0.6.0: policy.country
  if (policy.noDisaster && s.risk) s.risk.kind = null; // para medir cuánto pesa el desastre
  if (policy.noPlan) delete s.plan; // sin plan de desarrollo, inauguraciones ni prensa (v0.8)
  if (policy.noPlan) s.inbox = s.inbox.filter((d) => d.kind !== 'plan');
  if (policy.noPapers) delete s.papers; // sin cuentas falsas ni Concejo (v0.9)
  if (policy.noCouncil && s.papers) s.papers.council = null;
  const r = new Rng(seed * 7 + 1);
  const stats = { offers: 0, honest: 0, rescues: 0, bribes: 0 };
  while (!s.status) {
    // v0.7: en una emergencia manda las cuadrillas a donde hay más gente (policy.panic: no manda ninguna)
    if (s.emergency) dispatchEmergency(s, policy.panic ? [] : bestPicks(s));
    // v0.8: rueda de prensa con las mejores respuestas honestas (policy.press: 'skip' no la da)
    if (s.press && policy.press !== 'skip') answerPress(s, bestAnswers(s));
    while (takeNext(s)) {
      const d = s.desk;
      const b = computeBalance(s);
      let a = 'reject';
      let payload = {};
      if (d.kind === 'letter') a = 'archive';
      else if (d.kind === 'plan') {
        // v0.8: policy.promises fija cuáles (si están en la oferta); si no, las 3 primeras
        const want = policy.promises === 'random' ? r.shuffle(s.plan.offer) : (policy.promises || []).filter((id) => s.plan.offer.includes(id));
        d.sel = [...want, ...s.plan.offer.filter((id) => !want.includes(id))].slice(0, 3);
        a = 'approve';
      } else if (d.kind === 'invoice') {
        // v0.9: policy.invoices 'check' (ve las falsas, como quien compara con el directorio) | 'pay' | 'reject'
        const inv = policy.invoices || 'check';
        a = inv === 'pay' || (inv === 'check' && !d.forged) ? 'approve' : 'reject';
      } else if (d.kind === 'ribbon') {
        a = s.money - d.cost > 20000 ? 'approve' : 'reject';
        payload = { cut: r.next() };
      }
      else if (d.kind === 'proposal') {
        const site = evaluateSite(d.type, s.map, d.x, d.y);
        if (site.ok && site.bad === 0 && s.money - d.cost > 25000) a = 'approve';
        else if (site.ok && site.bad === 0 && policy.borrow) {
          const q = quoteAll(s, d.cost - s.money + 30000, 36).filter((o) => o.available && o.type.lights.length < 3)[0];
          if (q && takeLoan(s, q.bank.id, d.cost - s.money + 30000, 36).ok && s.money - d.cost > 0) a = 'approve';
        }
      } else if (d.kind === 'trade') {
        const k = TRADE_KINDS[d.tradeKind];
        // v0.6: vender madera, mineral, crudo o sal siempre le sirve
        const needs = k.needs ? true : k.resource === 'waste' ? (k.weReceive ? b.wasteCap - b.wasteGen > d.amount : b.wasteGen > b.wasteCap * 0.8) : k.weReceive ? b.energyBalance > d.amount : b.energyBalance < 0;
        a = needs ? 'approve' : 'reject';
      } else if (d.kind === 'alert' || d.kind === 'rebuild') {
        a = s.money - (d.cost || 0) > 30000 ? 'approve' : 'reject';
      } else if (d.kind === 'aid') {
        a = (s.dossier || []).some((e) => !e.found && !e.closed) ? 'reject' : 'approve';
      } else if (d.kind === 'policy') {
        const p = POLICIES[d.policy].approve;
        a = (p.approval || 0) >= 0 && -(p.money || 0) < s.money - 30000 ? 'approve' : 'reject';
      } else if (d.kind === 'loanoffer') {
        stats.offers++;
        if (!d.traps.length) stats.honest++;
        a = policy.offers === 'all' || (policy.offers === 'read' && !d.traps.length) ? 'approve' : 'reject';
      } else if (d.kind === 'rescue') {
        stats.rescues++;
        a = policy.rescue ? 'approve' : 'reject';
      } else if (d.kind === 'bribe') {
        stats.bribes++;
        a = policy.bribes === 'all' || (policy.bribes === 'kickback' && d.bribe === 'kickback') ? 'approve' : 'reject';
      }
      if (a === 'approve' && !canApprove(s, d).ok) a = 'reject';
      // v0.9: policy.deals: negocia con los indecisos del Concejo antes de votar
      if (a === 'approve' && policy.deals && needsCouncil(s, d)) councilFor(s).seats.forEach((x, i) => x.stance !== 'yes' && councilDeal(s, i));
      decide(s, a, payload);
    }
    endMonth(s);
    if (!s.status) startMonth(s);
  }
  return { state: s, win: s.status.win, approval: s.approval, money: s.money, damaged: (s.buildings || []).filter((b) => b.damaged).length, cause: s.status.cause, bankrupt: s.status.cause === 'bankruptcy', justice: ['removal', 'prison', 'prison_later'].includes(s.status.cause), corruption: s.corruption || 0, month: s.month, ...stats };
}
