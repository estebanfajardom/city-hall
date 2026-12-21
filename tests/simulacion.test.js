// Prueba de humo: juega muchas partidas tomando decisiones al azar (incluyendo créditos)
// en todas las dificultades y duraciones, y verifica que nada explote: valores numéricos
// válidos, partidas que terminan, estado serializable a JSON y mapas válidos.
// Ejecutar con: npm test
import { newGame, takeNext, decide, canApprove, endMonth, startMonth, relocate, takeLoan, prepayLoan } from '../js/game.js';
import { quoteAll, debtIndicators, usuryRate } from '../js/banking.js';
import { schedule } from '../js/finance.js';
import { DIFFICULTIES, DURATIONS } from '../js/data/difficulty.js';
import { Rng } from '../js/rng.js';

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const finite = (s) => ['money', 'pop', 'approval', 'pollution', 'ibr'].every((k) => Number.isFinite(s[k]));

// 1. Matemática financiera: la tabla de amortización debe saldar el crédito exacto
for (const system of ['frances', 'aleman']) {
  for (const grace of [0, 6]) {
    const rows = schedule({ principal: 100000, rateEA: 14, term: 36, grace, system });
    const capital = rows.reduce((s, r) => s + r.capital, 0);
    assert(rows.length === 36, `amortización ${system}/${grace}: ${rows.length} cuotas en vez de 36`);
    assert(Math.abs(capital - 100000) < 1, `amortización ${system}/${grace}: el capital pagado no cuadra (${capital})`);
    if (system === 'frances') {
      const p = rows.slice(grace).map((r) => r.payment);
      assert(Math.max(...p) - Math.min(...p) < 1, 'sistema francés: la cuota no es fija');
    }
  }
}

// 2. Partidas completas al azar
const GAMES_PER_COMBO = 25;
const outcomes = {};
let docsSeen = 0;
let loansTaken = 0;
let g = 0;

for (const diff of Object.keys(DIFFICULTIES)) {
  for (const { months } of DURATIONS) {
    for (let k = 0; k < GAMES_PER_COMBO; k++, g++) {
      const s = newGame({ cityName: 'Prueba', difficulty: diff, months, seed: 1000 + g });
      const r = new Rng(9000 + g);

      const terrains = new Set(s.map.tiles.map((t) => t.terrain));
      assert(terrains.has('mar') && terrains.has('rio'), `partida ${g}: mapa sin mar o sin río`);
      assert(s.map.tiles.some((t) => t.center), `partida ${g}: sin casco urbano`);
      assert(s.map.tiles.some((t) => t.mineral), `partida ${g}: sin yacimientos`);
      for (const t of s.map.tiles.filter((t) => t.terrain === 'rio')) {
        const riverNeighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
          const n = s.map.tiles.find((o) => o.x === t.x + dx && o.y === t.y + dy);
          return n && n.terrain === 'rio';
        }).length;
        assert(riverNeighbors <= 2, `partida ${g}: el río se amontona en (${t.x},${t.y})`);
      }

      let guard = 0;
      while (!s.status && guard++ < 60) {
        // A veces pedir un crédito o prepagar uno
        if (r.chance(0.15)) {
          const amount = r.int(1, 30) * 10000;
          const term = r.pick([3, 6, 12, 24, 36, 48, 60]);
          const offers = quoteAll(s, amount, term);
          const ok = offers.filter((o) => o.available);
          for (const o of offers) {
            if (o.available) {
              assert(o.approved <= amount && o.net > 0 && Number.isFinite(o.totalCost), `partida ${g}: cotización inválida`);
              assert(o.rateEA < usuryRate(s), `partida ${g}: tasa por encima de la usura`);
            }
          }
          if (ok.length && takeLoan(s, r.pick(ok).bank.id, amount, term).ok) loansTaken++;
        }
        if (s.loans.length && r.chance(0.05)) prepayLoan(s, r.pick(s.loans).id);
        const ind = debtIndicators(s);
        assert(['verde', 'amarillo', 'rojo'].includes(ind.light), `partida ${g}: semáforo inválido`);

        while (takeNext(s)) {
          const d = s.desk;
          docsSeen++;
          assert(d.container && d.style && d.signer, `partida ${g}: documento sin presentación (${d.kind})`);
          if (d.kind === 'proposal' && r.chance(0.15)) {
            const t = r.pick(s.map.tiles);
            relocate(s, t.x, t.y);
          }
          let action = d.kind === 'letter' ? 'archive' : r.weighted([['approve', 5], ['reject', 3], ['counter', 2]]);
          if (action === 'counter' && (d.kind === 'policy' || d.noCounter)) action = 'reject';
          if (action === 'approve' && !canApprove(s, d).ok) action = 'reject';
          const payload = {};
          if (action === 'counter') {
            payload.price = d.kind === 'trade' ? Math.round(d.price * r.range(0.6, 1.6)) : Math.round(d.cost * r.range(0.6, 0.95));
          }
          decide(s, action, payload);
          assert(finite(s), `partida ${g}: valores no finitos en el mes ${s.month}`);
        }
        endMonth(s);
        assert(finite(s), `partida ${g}: valores no finitos tras cerrar el mes ${s.month - 1}`);
        for (const l of s.loans) assert(l.balance >= 0 && Number.isFinite(l.balance), `partida ${g}: saldo de crédito inválido`);
        JSON.parse(JSON.stringify(s));
        if (!s.status) startMonth(s);
      }
      assert(s.status, `partida ${g}: no terminó`);
      const key = `${diff}: ${s.status.win ? 'gana' : 'pierde'}`;
      outcomes[key] = (outcomes[key] || 0) + 1;
    }
  }
}

console.log(`${g} partidas, ${docsSeen} documentos y ${loansTaken} créditos con decisiones al azar.`);
console.log('Desenlaces:', outcomes);
console.log('OK');
