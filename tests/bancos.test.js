// Mercado de crédito de la v0.4: bancos con condiciones sorteadas por partida, tope por banco,
// ofertas que llegan solas (con y sin trampa en la letra pequeña) y plan de salvamento.
// Además mide con un bot sensato que firmar sin leer cueste y que el salvamento ayude.
import { newGame, takeNext, decide, canApprove, endMonth, startMonth, takeLoan } from '../js/game.js';
import { quote, quoteAll, bankTerms } from '../js/banking.js';
import { makeLoanOffer, makeRescue, signOffer, signRescue, offerFigures } from '../js/offers.js';
import { evaluateSite } from '../js/data/buildings.js';
import { POLICIES } from '../js/data/policies.js';
import { TRADE_KINDS } from '../js/data/cities.js';
import { computeBalance } from '../js/economy.js';
import { renderDoc, containerHTML, gazetteHTML } from '../js/views.js';
import { bankHTML } from '../js/bankview.js';
import { CHANGELOG, newerThan, compareVersions } from '../js/data/changelog.js';
import { VERSION } from '../js/version.js';
import { Rng } from '../js/rng.js';
import { playBot } from './bot.js';
import { setLang } from '../js/i18n.js';

const fails = [];
const assert = (cond, msg) => {
  if (!cond) fails.push(msg);
};
const SPANISH = ['Asunto', 'Atentamente', 'Monto', 'Tasa', 'meses', 'Cuota', 'Señor', 'Señora', 'crédito', 'Condiciones', 'Desembolso'];
let screens = 0;
function look(label, make) {
  for (const l of ['es', 'en']) {
    setLang(l);
    const html = make();
    screens++;
    for (const bad of ['undefined', '[object Object]', 'NaN']) assert(!html.includes(bad), `${label} (${l}): aparece "${bad}"`);
    if (l === 'en') {
      const text = html.replace(/<[^>]+>/g, ' ');
      for (const w of SPANISH) assert(!text.includes(w), `${label} (en): quedó en español "${w}"`);
    }
  }
  setLang('es');
}
// Helpers para fabricar documentos fuera de generateMonthDocs
let folio = 5000;
const newDoc = (state, kind, extra = {}) => ({ id: `t${++folio}`, folio, month: state.month, kind, tilt: 0, ...extra });
const dress = (rng, doc, look) => ({ ...doc, day: 3, paper: { tone: '#f6efdc', age: 0.2, folds: false }, folderColor: '#5c1f24', wax: '#8e1d1d', ...look });
const closeMonth = (s) => {
  while (takeNext(s)) decide(s, s.desk.kind === 'letter' ? 'archive' : 'reject');
  endMonth(s);
  if (!s.status) startMonth(s);
};

// 1. Cada partida, otros bancos: las condiciones se sortean y el orden de tasas cambia
const cheapestNow = new Set();
const regionalDisburse = new Set();
const fomentoGrace = new Set();
for (let seed = 1; seed <= 60; seed++) {
  const s = newGame({ seed });
  const now = s.banks.filter((b) => bankTerms(b).disburse === 'now' && b.type !== 'financiera');
  cheapestNow.add(now.sort((a, b) => a.spread - b.spread)[0]?.type);
  regionalDisburse.add(bankTerms(s.banks.find((b) => b.type === 'regional')).disburse);
  fomentoGrace.add(bankTerms(s.banks.find((b) => b.type === 'fomento')).grace);
}
assert(cheapestNow.size >= 3, `el banco más barato que desembolsa de una casi siempre es el mismo: ${[...cheapestNow]}`);
assert(regionalDisburse.size === 2 && fomentoGrace.size >= 2, 'las condiciones de los bancos no varían entre partidas');
// Misma semilla, mismo plano y mismos documentos que antes de sortear condiciones (Rng aparte)
const a1 = newGame({ seed: 42 });
const a2 = newGame({ seed: 42 });
assert(JSON.stringify(a1) === JSON.stringify(a2), 'la misma semilla no da la misma partida');
// Partidas viejas: bancos sin condiciones sorteadas → las de siempre
const old = { id: 'fomento', type: 'fomento', name: 'X', spread: 0, cap: null, capIncome: 0.8 };
const ot = bankTerms(old);
assert(ot.disburse === 'next' && ot.grace === 6 && ot.minApproval === 35, 'un banco de partida vieja no conserva sus condiciones de siempre');

// 2. Tope por banco y recargo por concentración
{
  const s = newGame({ seed: 7, difficulty: 'facil' });
  const com = s.banks.find((b) => b.type === 'comercial');
  const q1 = quote(s, com, 80000, 24);
  assert(q1.available && !q1.concentration, 'el banco comercial debería prestar al empezar');
  takeLoan(s, com.id, 80000, 24);
  const q2 = quote(s, com, 1e7, 24);
  assert(q2.available ? q2.concentration === 1 && q2.approved <= q2.limit - 80000 && q2.rateEA > q1.rateEA : true, 'el segundo crédito con el mismo banco no tiene tope ni recargo');
}

// 3. Las trampas hacen lo que dice la letra pequeña
const offerIn = (s, traps) => makeLoanOffer(s, new Rng(9), newDoc, dress, { traps });
{
  // Tasa promocional que se dispara
  const s = newGame({ seed: 11, difficulty: 'facil' });
  const d = offerIn(s, ['variable']);
  signOffer(s, d);
  const loan = s.loans.at(-1);
  const r0 = loan.rateEA;
  for (let m = 0; m < d.stepUp.after; m++) closeMonth(s);
  assert(loan.rateEA > r0 + 5 && !loan.stepUp, `la tasa promocional no se disparó (${r0} → ${loan.rateEA})`);
}
{
  // Cuota globo: el capital completo se paga en la última cuota
  const s = newGame({ seed: 12, difficulty: 'facil', months: 48 });
  const d = offerIn(s, ['balloon']);
  signOffer(s, d);
  const loan = s.loans.at(-1);
  let maxPay = 0;
  for (let m = 0; m < d.term && s.loans.includes(loan) && !s.status; m++) {
    const due = computeBalance(s).debtService;
    maxPay = Math.max(maxPay, due);
    closeMonth(s);
  }
  assert(!s.loans.includes(loan) && maxPay >= d.amount, `la cuota globo no cobró el capital completo al final (${maxPay} de ${d.amount})`);
}
{
  // Cláusula aceleratoria: caja en rojo al cierre → cobran todo
  const s = newGame({ seed: 13 });
  const d = offerIn(s, ['accel']);
  signOffer(s, d);
  const loan = s.loans.at(-1);
  s.money = -5000;
  const before = s.money;
  closeMonth(s);
  assert(!s.loans.includes(loan) && s.money < before - d.amount * 0.8, 'la cláusula aceleratoria no cobró el saldo completo');
}
{
  // Desembolso "en verificación": dos cierres de mes
  const s = newGame({ seed: 14 });
  const d = offerIn(s, ['late']);
  const m0 = s.money;
  signOffer(s, d);
  const loan = s.loans.at(-1);
  assert(s.money === m0 && loan.status === 'pending', 'el desembolso tardío llegó de inmediato');
  closeMonth(s);
  assert(loan.status === 'pending', 'el desembolso tardío llegó al primer cierre');
  closeMonth(s);
  assert(loan.status === 'active', 'el desembolso tardío no llegó al segundo cierre');
}
{
  // Comisión enorme: llega mucho menos dinero
  const s = newGame({ seed: 15 });
  const d = offerIn(s, ['fee']);
  assert(offerFigures(d).net <= d.amount * 0.93, 'la comisión de la oferta tramposa no es grande');
}

// 4. Plan de salvamento
{
  const s = newGame({ seed: 21, difficulty: 'normal' });
  closeMonth(s);
  s.money = -20000;
  s.inbox = [];
  startMonth(s);
  const r = s.inbox.find((d) => d.kind === 'rescue');
  assert(r, 'con la caja en rojo no llegó el plan de salvamento');
  if (r) {
    look('plan de salvamento', () => containerHTML(r, s) + renderDoc(r, s, false));
    r.conditions = [
      { key: 'freeze', months: 4, cut: 0 },
      { key: 'noCredit', months: 12, cut: 0 },
    ];
    const ap = s.approval;
    signRescue(s, r);
    assert(s.money > 0 && s.approval < ap, 'el plan de salvamento no desembolsó o no tuvo costo político');
    const lic = { kind: 'proposal', x: 0, y: 0, cost: 1 };
    assert(!canApprove(s, lic).ok, 'con las obras congeladas se pudo aprobar una licencia');
    assert(quoteAll(s, 50000, 24).every((q) => !q.available), 'con la prohibición de endeudarse un banco prestó');
    look('banco con prohibición', () => bankHTML(s, { amount: 50000, term: 24 }));
  }
}

// 5. Las ofertas y la Gaceta se dibujan bien en los dos idiomas
{
  const s = newGame({ seed: 31 });
  for (const traps of [[], ['variable'], ['balloon'], ['accel'], ['fee'], ['late'], ['prepay'], ['variable', 'accel']]) {
    const d = offerIn(s, traps);
    look(`oferta ${traps.join('+') || 'honesta'}`, () => containerHTML(d, s) + renderDoc(d, s, false));
    signOffer(s, d);
  }
  look('banco con créditos de ofertas', () => bankHTML(s, { amount: 50000, term: 24 }));
  const saved = { cityName: 'Prueba', month: 4, maxMonths: 24 };
  look('gaceta (versión nueva, con partida)', () => gazetteHTML(newerThan('0.3.0'), { mode: 'update', saved }));
  look('gaceta (confirmar)', () => gazetteHTML(newerThan('0.3.0'), { mode: 'update', saved, confirming: true }));
  look('gaceta (desde opciones)', () => gazetteHTML(CHANGELOG, { mode: 'browse' }));
  assert(CHANGELOG[0].version === VERSION, `la Gaceta no tiene la entrada de la versión actual (${VERSION})`);
  assert(CHANGELOG.every((e, i) => i === 0 || compareVersions(CHANGELOG[i - 1].version, e.version) > 0), 'la Gaceta no está ordenada de la más nueva a la más vieja');
}

// 6. Bot sensato (tests/bot.js): ¿firmar sin leer cuesta? ¿el salvamento ayuda?
const arms = {
  'no firma ofertas': { offers: 'none', rescue: true, borrow: true },
  'lee y firma las honestas': { offers: 'read', rescue: true, borrow: true },
  'firma todo sin leer': { offers: 'all', rescue: true, borrow: true },
  'rechaza el salvamento': { offers: 'read', rescue: false, borrow: true },
};
const N = 300;
const results = {};
for (const [name, policy] of Object.entries(arms)) {
  const tot = { win: 0, bankrupt: 0, offers: 0, honest: 0, rescues: 0 };
  for (let i = 0; i < N; i++) {
    const o = playBot(500 + i, policy);
    for (const k of Object.keys(tot)) tot[k] += Number(o[k]);
  }
  results[name] = tot;
  console.log(
    `  ${name.padEnd(26)} gana ${String(Math.round((tot.win / N) * 100)).padStart(3)}% · quiebra ${String(Math.round((tot.bankrupt / N) * 100)).padStart(3)}% · ofertas ${(tot.offers / N).toFixed(1)}/partida (${Math.round((tot.honest / Math.max(1, tot.offers)) * 100)}% honestas) · salvamentos ofrecidos ${(tot.rescues / N).toFixed(2)}`,
  );
}
const R = (n) => results[n];
assert(R('firma todo sin leer').win < R('lee y firma las honestas').win, 'firmar todas las ofertas sin leer no sale peor que leerlas');
assert(R('firma todo sin leer').bankrupt > R('lee y firma las honestas').bankrupt, 'firmar sin leer no quiebra más');
assert(R('rechaza el salvamento').bankrupt >= R('lee y firma las honestas').bankrupt, 'aceptar el salvamento no evita quiebras');
assert(R('no firma ofertas').offers / N >= 1, 'casi no llegan ofertas de crédito');

console.log(`Bancos v0.4: condiciones sorteadas, tope por banco, 6 trampas, salvamento y Gaceta; ${screens} pantallas en es/en.`);
if (fails.length) {
  console.error('FALLAS:\n' + [...new Set(fails)].join('\n'));
  process.exit(1);
}
console.log('OK');
