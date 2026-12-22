// Prueba de humo: juega muchas partidas tomando decisiones al azar (incluyendo créditos)
// en todas las dificultades y duraciones, y verifica que nada explote: valores numéricos
// válidos, partidas que terminan, estado serializable a JSON y mapas válidos.
// También dibuja documentos, periódicos y finales en español y en inglés, y revisa que no
// queden huecos (undefined, [object Object]) ni frases en español en la versión en inglés.
// Ejecutar con: npm test
import { BIOMES } from '../js/data/biomes.js';
import { newGame, takeNext, decide, canApprove, endMonth, startMonth, relocate, takeLoan, prepayLoan } from '../js/game.js';
import { quoteAll, debtIndicators, usuryRate } from '../js/banking.js';
import { schedule } from '../js/finance.js';
import { DIFFICULTIES, DURATIONS } from '../js/data/difficulty.js';
import { Rng } from '../js/rng.js';
import { renderDoc, containerHTML, reportHTML, endingHTML } from '../js/views.js';
import { bankHTML } from '../js/bankview.js';
import { setLang } from '../js/i18n.js';

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
// Dibuja el HTML en los dos idiomas y busca huecos o texto sin traducir.
const SPANISH = ['Asunto', 'Atentamente', 'Presupuesto', 'Contaminación', 'Aprobación', 'Si se aprueba', 'por tonelada', 'meses', 'Cuota', 'Señor', 'Señora', 'Noticias', 'Ubicación'];
let rendered = 0;
function checkHTML(label, make) {
  for (const l of ['es', 'en']) {
    setLang(l);
    const html = make();
    rendered++;
    for (const bad of ['undefined', '[object Object]', 'NaN']) assert(!html.includes(bad), `${label} (${l}): aparece "${bad}"`);
    if (l === 'en') {
      const text = html.replace(/<[^>]+>/g, ' ');
      for (const w of SPANISH) assert(!text.includes(w), `${label} (en): quedó en español "${w}"`);
    }
  }
  setLang('es');
}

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
      // v0.6: hay municipios sin mar; ahí el río sale del plano por un borde (outflow)
      const sea = terrains.has('mar');
      assert(s.map.biome && BIOMES[s.map.biome], `partida ${g}: partida nueva sin tipo de municipio`);
      assert(terrains.has('rio') && (sea || s.map.tiles.some((t) => t.outflow)), `partida ${g}: mapa sin río o sin desagüe`);
      assert(sea === s.map.tiles.some((t) => t.terrain === 'mar') && (BIOMES[s.map.biome].sea !== 1 || sea) && (BIOMES[s.map.biome].sea !== 0 || !sea), `partida ${g}: el mar no cuadra con el tipo de municipio`);
      assert(Object.keys(s.neighbors).length === 3 && Object.keys(s.relations).join() === Object.keys(s.neighbors).join(), `partida ${g}: vecinos mal armados`);
      assert(s.map.tiles.some((t) => t.center), `partida ${g}: sin casco urbano`);
      assert(s.map.tiles.some((t) => t.mineral), `partida ${g}: sin yacimientos`);
      // Ríos: sin bloques de 2×2 (el viejo "anillo"), máximo una confluencia por sector,
      // y cada tramo conectado con el mar.
      const at = (x, y) => s.map.tiles.find((o) => o.x === x && o.y === y);
      const riverTiles = s.map.tiles.filter((t) => t.terrain === 'rio');
      for (const t of riverTiles) {
        const riverNeighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => at(t.x + dx, t.y + dy)?.terrain === 'rio').length;
        assert(riverNeighbors <= 3, `partida ${g}: el río se amontona en (${t.x},${t.y})`);
        const block = [[1, 0], [0, 1], [1, 1]].every(([dx, dy]) => at(t.x + dx, t.y + dy)?.terrain === 'rio');
        assert(!block, `partida ${g}: bloque de río en (${t.x},${t.y})`);
      }
      const seen = new Set();
      const stack = s.map.tiles.filter((t) => t.terrain === 'rio' && (t.outflow || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(t.x + dx, t.y + dy)?.terrain === 'mar')));
      stack.forEach((t) => seen.add(t));
      while (stack.length) {
        const t = stack.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = at(t.x + dx, t.y + dy);
          if (n?.terrain === 'rio' && !seen.has(n)) {
            seen.add(n);
            stack.push(n);
          }
        }
      }
      assert(seen.size === riverTiles.length, `partida ${g}: hay un tramo de río que no llega al mar`);
      assert(s.map.w === 12 && s.map.tiles.length === 144, `partida ${g}: el plano no es de 12×12`);

      const lookAt = g % 8 === 0; // en algunas partidas, revisar también lo que se dibuja
      let guard = 0;
      while (!s.status && guard++ < 60) {
        if (lookAt && guard % 3 === 1) checkHTML(`partida ${g}: banco`, () => bankHTML(s, { amount: 80000, term: 24 }));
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
          assert(d.container && d.style && (d.signer || d.kind === 'bribe'), `partida ${g}: documento sin presentación (${d.kind})`);
          if (lookAt) checkHTML(`partida ${g}: documento ${d.kind}`, () => containerHTML(d, s) + renderDoc(d, s, true));
          // v0.5: todo documento que pide decidir trae su ficha (lo esencial en íconos)
          if (lookAt && ['proposal', 'trade', 'policy', 'bribe', 'rescue'].includes(d.kind)) {
            assert(renderDoc(d, s, false).includes('class="ficha"'), `partida ${g}: ${d.kind} sin ficha`);
          }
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
        const report = endMonth(s);
        if (lookAt) checkHTML(`partida ${g}: periódico del mes ${report.month}`, () => reportHTML(report, s));
        assert(finite(s), `partida ${g}: valores no finitos tras cerrar el mes ${s.month - 1}`);
        for (const l of s.loans) assert(l.balance >= 0 && Number.isFinite(l.balance), `partida ${g}: saldo de crédito inválido`);
        JSON.parse(JSON.stringify(s));
        if (!s.status) startMonth(s);
      }
      assert(s.status, `partida ${g}: no terminó`);
      if (lookAt) checkHTML(`partida ${g}: final`, () => endingHTML(s));
      const key = `${diff}: ${s.status.win ? 'gana' : 'pierde'}`;
      outcomes[key] = (outcomes[key] || 0) + 1;
    }
  }
}

console.log(`${g} partidas, ${docsSeen} documentos y ${loansTaken} créditos con decisiones al azar.`);
console.log(`${rendered} pantallas dibujadas en español e inglés sin huecos.`);
console.log('Desenlaces:', outcomes);
console.log('OK');
