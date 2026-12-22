// Bot sensato para medir el balance (lo usan bancos.test.js y corrupcion.test.js).
// Aprueba licencias en buen sitio si le alcanza (o pide crédito si policy.borrow), convenios que le
// sirven, decretos que no bajan la aprobación. Ofertas de crédito, salvamento y sobres según policy:
//   offers: 'none' | 'read' (solo las honestas) | 'all'   rescue: true | false
//   bribes: 'none' | 'kickback' (solo efectivo de contratistas) | 'all'
import { newGame, takeNext, decide, canApprove, endMonth, startMonth, takeLoan } from '../js/game.js';
import { quoteAll } from '../js/banking.js';
import { evaluateSite } from '../js/data/buildings.js';
import { POLICIES } from '../js/data/policies.js';
import { TRADE_KINDS } from '../js/data/cities.js';
import { computeBalance } from '../js/economy.js';
import { Rng } from '../js/rng.js';

export function playBot(seed, policy, difficulty = 'normal', months = 24) {
  const s = newGame({ seed, difficulty, months });
  const r = new Rng(seed * 7 + 1);
  const stats = { offers: 0, honest: 0, rescues: 0, bribes: 0 };
  while (!s.status) {
    while (takeNext(s)) {
      const d = s.desk;
      const b = computeBalance(s);
      let a = 'reject';
      if (d.kind === 'letter') a = 'archive';
      else if (d.kind === 'proposal') {
        const site = evaluateSite(d.type, s.map, d.x, d.y);
        if (site.ok && site.bad === 0 && s.money - d.cost > 25000) a = 'approve';
        else if (site.ok && site.bad === 0 && policy.borrow) {
          const q = quoteAll(s, d.cost - s.money + 30000, 36).filter((o) => o.available && o.type.lights.length < 3)[0];
          if (q && takeLoan(s, q.bank.id, d.cost - s.money + 30000, 36).ok && s.money - d.cost > 0) a = 'approve';
        }
      } else if (d.kind === 'trade') {
        const k = TRADE_KINDS[d.tradeKind];
        const needs = k.resource === 'waste' ? (k.weReceive ? b.wasteCap - b.wasteGen > d.amount : b.wasteGen > b.wasteCap * 0.8) : k.weReceive ? b.energyBalance > d.amount : b.energyBalance < 0;
        a = needs ? 'approve' : 'reject';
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
      decide(s, a);
    }
    endMonth(s);
    if (!s.status) startMonth(s);
  }
  return { win: s.status.win, cause: s.status.cause, bankrupt: s.status.cause === 'bankruptcy', justice: ['removal', 'prison', 'prison_later'].includes(s.status.cause), corruption: s.corruption || 0, month: s.month, ...stats };
}
