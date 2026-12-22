// v0.9 "Papeles": cuentas de cobro falsificadas (firma, sello, fecha, NIT) que se descubren comparando
// con el Directorio, y sesiones del Concejo para las obras grandes y las subidas de impuestos.
import { newGame, tutorialGame, takeNext, decide, endMonth, startMonth, canApprove, councilFor, councilDeal, councilCall, needsCouncil } from '../js/game.js';
import { issuerOf, shownOf, invoiceDate, settleInvoice, BIG, MAJORITY, DEAL_CORRUPTION, papersDocs } from '../js/papers.js';
import { POLICIES } from '../js/data/policies.js';
import { Rng } from '../js/rng.js';
import { renderDoc, containerHTML, directoryHTML, councilHTML } from '../js/views.js';
import { setLang } from '../js/i18n.js';
import { playBot } from './bot.js';

const problems = [];
const assert = (c, m) => {
  if (!c) problems.push(m);
};
let screens = 0;
const look = (label, f) => {
  for (const l of ['es', 'en']) {
    setLang(l);
    let html;
    try {
      html = f();
    } catch (e) {
      problems.push(`${label} (${l}): ERROR ${e.message}`);
      continue;
    }
    screens++;
    for (const bad of ['undefined', '[object Object]', 'NaN']) if (html.includes(bad)) problems.push(`${label} (${l}): aparece ${bad}`);
  }
  setLang('es');
};
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const pass = (s) => {
  while (takeNext(s)) {
    const d = s.desk;
    if (d.kind === 'plan') d.sel = s.plan.offer.slice(0, 3);
    decide(s, d.kind === 'letter' ? 'archive' : d.kind === 'plan' ? 'approve' : 'reject');
  }
  s.money = Math.max(s.money, 400000);
  s.approval = Math.max(s.approval, 55);
  endMonth(s);
  if (!s.status) startMonth(s);
};
const helpers = (s) => ({
  newDoc: (st, kind, extra) => ({ id: `t${++st.folio}`, folio: st.folio, month: st.month, kind, tilt: 0, ...extra }),
  dress: (rng, doc, look) => ({ ...doc, day: 10, paper: { tone: '#f6efdc', age: 0.2, folds: false }, wax: '#8e1d1d', folderColor: '#5c1f24', ...look }),
});

// 1. Tutorial y partidas clásicas: nada de esto
const tut = tutorialGame();
assert(!tut.papers, 'el tutorial tiene papeles');
const classic = newGame({ seed: 3, classic: true });
assert(!classic.papers && !papersDocs(classic, new Rng(1), helpers(classic)).length, 'una partida clásica trae cuentas de cobro');

// 2. Cuentas de cobro: cuántas, cuántas falsas, y que cada inconsistencia se vea de verdad
let invoices = 0;
let forged = 0;
const tellsSeen = {};
for (let i = 0; i < 300; i++) {
  const s = newGame({ seed: 70000 + i, difficulty: ['facil', 'normal', 'dificil', 'pesadilla'][i % 4], months: 24 });
  assert(s.papers?.council?.length === 9, `partida ${i}: Concejo raro`);
  for (let m = 3; m <= 14; m++) {
    s.month = m;
    for (const d of papersDocs(s, new Rng(i * 100 + m), helpers(s))) {
      if (d.kind !== 'invoice') continue;
      invoices++;
      const real = issuerOf(s, d);
      const shown = shownOf(s, d);
      if (!d.forged) {
        assert(shown.signer === real.signer && shown.seal.text === real.seal.text && shown.nit === real.nit && !invoiceDate(s, d, 'es'), `partida ${i}: una cuenta legítima trae una inconsistencia`);
        continue;
      }
      forged++;
      assert(d.tells.length >= 1 && d.tells.length <= 2, `partida ${i}: falsa con ${d.tells.length} pistas`);
      if (s.difficulty === 'facil') assert(d.tells.length === 2, `partida ${i}: en lo fácil la falsa trae 1 pista`);
      for (const t of d.tells) {
        tellsSeen[t] = (tellsSeen[t] || 0) + 1;
        if (t === 'firma') assert(shown.signer !== real.signer && shown.signer.split(' ').slice(1).join() === real.signer.split(' ').slice(1).join(), `firma falsa rara: ${real.signer} → ${shown.signer}`);
        if (t === 'sello') assert(shown.seal.text !== real.seal.text, `sello falso igual: ${real.seal.text}`);
        if (t === 'nit') assert(shown.nit !== real.nit, 'NIT falso igual');
        if (t === 'fecha') assert(d.fake.date.day > DAYS[d.fake.date.month] || (d.fake.date.month === 1 && d.fake.date.day > 28), `fecha falsa posible: ${JSON.stringify(d.fake.date)}`);
      }
      if (forged <= 12) look(`cuenta falsa ${d.tells}`, () => containerHTML(d, s) + renderDoc(d, s, false));
    }
  }
  if (i < 4) look('directorio', () => directoryHTML(s));
}
const share = forged / invoices;
assert(invoices > 300 * 12 * 0.22 && invoices < 300 * 12 * 0.38, `cuentas por mes: ${(invoices / 3600).toFixed(2)}`);
assert(share > 0.32 && share < 0.48, `falsas: ${(share * 100).toFixed(0)}%`);
for (const t of ['firma', 'sello', 'fecha', 'nit']) assert(tellsSeen[t] > 30, `casi no hay pistas de tipo ${t}`);

// 3. Pagar o rechazar
{
  const s = newGame({ seed: 811, months: 24 });
  pass(s);
  pass(s);
  const mk = (forgedFlag) => ({ kind: 'invoice', issuer: 'contractor', contractor: 0, amount: 9000, concept: { es: 'Estudios', en: 'Studies' }, forged: forgedFlag, tells: forgedFlag ? ['firma'] : undefined, fake: forgedFlag ? { signer: 'Otro Nombre' } : undefined, month: s.month });
  // Falsa pagada: se pierde el dinero, sale en el periódico, pregunta la prensa
  let m0 = s.money;
  let a0 = s.approval;
  settleInvoice(s, mk(true), true);
  assert(s.money === m0 - 9000 && s.approval === a0 - 2 && s.papers.scams === 1, 'pagar una falsa no cuesta');
  assert(s.newsQueue.some((n) => /falsa|forged/i.test(n.headline.es + n.headline.en)) && s.pressNext?.topic === 'fraud', 'la estafa no sale en el periódico ni en la prensa');
  // Falsa rechazada: +1 y captura
  a0 = s.approval;
  settleInvoice(s, mk(true), false);
  assert(s.approval === a0 + 1 && s.papers.caught === 1, 'rechazar una falsa no da nada');
  // Legítima rechazada: demanda el mes siguiente, por más
  settleInvoice(s, mk(false), false);
  assert(s.papers.suits.length === 1, 'rechazar una legítima no trae demanda');
  s.press = null;
  s.pressNext = null;
  while (takeNext(s)) decide(s, s.desk.kind === 'letter' ? 'archive' : 'reject');
  endMonth(s);
  startMonth(s);
  const suit = s.inbox.find((d) => d.kind === 'letter' && d.effects?.money);
  assert(suit && suit.effects.money <= -11000, `la demanda no cobra intereses: ${suit?.effects?.money}`);
  look('demanda', () => renderDoc(suit, s, false));
  m0 = s.money;
}

// 4. Concejo: lo grande necesita votos; negociar sube la corrupción; perder la votación = rechazado
{
  const s = newGame({ seed: 912, months: 24 });
  pass(s);
  const big = { kind: 'proposal', type: 'hidro', cost: BIG * s.rules.costMult + 1000, x: 0, y: 0 };
  const small = { ...big, cost: BIG * s.rules.costMult - 1000 };
  assert(needsCouncil(s, big) && !needsCouncil(s, small), 'el umbral del Concejo no funciona');
  const raise = Object.keys(POLICIES).find((k) => (POLICIES[k].approve.taxRate || 0) > 0);
  const lower = Object.keys(POLICIES).find((k) => (POLICIES[k].approve.taxRate || 0) < 0);
  assert(needsCouncil(s, { kind: 'policy', policy: raise }) && !needsCouncil(s, { kind: 'policy', policy: lower }), 'subir impuestos no pasa por el Concejo');
  // Sesión: posturas según la aprobación
  s.inbox.unshift({ ...big, id: 'x1', folio: 999, month: s.month, container: 'manila', style: 'print', contractor: 0, from: { es: 'x', en: 'x' }, signer: { name: 'x', role: { es: 'x', en: 'x' } } });
  takeNext(s);
  s.approval = 30;
  const ses = councilFor(s);
  assert(ses.seats.length === 9, 'la sesión no tiene 9 concejales');
  look('Concejo', () => councilHTML(s, s.desk, {}) + councilHTML(s, s.desk, { sel: 4 }));
  // Con la oposición no se negocia
  const opp = s.papers.council.findIndex((c) => c.party === 'opp');
  assert(!councilDeal(s, opp), 'se pudo negociar con la oposición');
  const c0 = s.corruption || 0;
  const deals = ses.seats.map((x, i) => (x.stance !== 'yes' && s.papers.council[i].party !== 'opp' ? councilDeal(s, i) : false)).filter(Boolean).length;
  assert(s.corruption === Math.min(100, c0 + deals * DEAL_CORRUPTION), `los tratos no suben la corrupción (${c0} → ${s.corruption}, ${deals} tratos)`);
  const v = councilCall(s);
  assert(v.votes.length === 9 && v.passed === v.yes >= MAJORITY, 'votación mal contada');
  look('votación', () => councilHTML(s, s.desk, { shown: 4 }) + councilHTML(s, s.desk, { shown: 9 }));
  const m0 = s.money;
  decide(s, 'approve');
  if (v.passed) assert(s.money === m0 - big.cost, 'aprobado por el Concejo pero no se pagó');
  else assert(s.money === m0, 'negado por el Concejo pero se pagó');
}
{
  // Sin sesión (bots): se vota solo; con aprobación muy baja casi siempre se hunde
  let sunk = 0;
  for (let i = 0; i < 40; i++) {
    const s = newGame({ seed: 95000 + i, months: 24 });
    s.approval = 22;
    s.inbox.unshift({ kind: 'proposal', type: 'termica', cost: 200000, x: 0, y: 0, id: 'z', folio: 1, month: 1, contractor: 0 });
    takeNext(s);
    const m0 = s.money;
    const msg = decide(s, 'approve');
    if (s.money === m0) {
      sunk++;
      assert(/Concejo/.test(msg?.text), 'proyecto negado sin decir que fue el Concejo');
    }
  }
  assert(sunk >= 20, `con 22% de aprobación el Concejo aprueba casi todo (${sunk}/40 negados)`);
}

// 5. Balance: revisar las cuentas paga; pagar todo sin mirar es lo peor
const N = 200;
const rate = (policy) => {
  let w = 0;
  for (let i = 0; i < N; i++) if (playBot(64000 + i, { offers: 'read', rescue: false, bribes: 'none', promises: 'random', ...policy }).win) w++;
  return Math.round((w / N) * 100);
};
const base = rate({ noPapers: true });
const check = rate({ invoices: 'check' });
const payAll = rate({ invoices: 'pay' });
const rejectAll = rate({ invoices: 'reject' });
assert(check > payAll && check > rejectAll, `revisar las cuentas no ayuda: revisa ${check}%, paga todo ${payAll}%, rechaza todo ${rejectAll}%`);
assert(base - check <= 6, `los papeles hacen el juego mucho más difícil: ${base}% → ${check}%`);

setLang('es');
if (problems.length) {
  console.error(problems.slice(0, 30).join('\n'));
  console.error(`${problems.length} problema(s)`);
  process.exit(1);
}
console.log(`Papeles v0.9: ${invoices} cuentas de cobro (${Math.round(share * 100)}% falsas; pistas ${JSON.stringify(tellsSeen)}), Concejo de 9; ${screens} pantallas en es/en.`);
console.log(`  el bot sensato gana: sin papeles ${base}% · revisa las cuentas ${check}% · paga todo ${payAll}% · rechaza todo ${rejectAll}%`);
console.log('OK');
