// v0.8 "Plan de Desarrollo": promesas de campaña que cuentan en las elecciones, inauguraciones
// (cortar la cinta) y ruedas de prensa después de escándalos y desastres.
import { newGame, tutorialGame, takeNext, decide, endMonth, startMonth, dispatchEmergency, canApprove, answerPress } from '../js/game.js';
import { PROMISES, planStatus, planResult, KEPT, BROKEN, queuePress, bestAnswers, startPress, resolvePress } from '../js/plan.js';
import { bestPicks } from '../js/risk.js';
import { checkEnd } from '../js/economy.js';
import { Rng } from '../js/rng.js';
import { renderDoc, containerHTML, planPanelHTML, pressHTML, pressResultHTML, ribbonHTML, endingHTML } from '../js/views.js';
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
// Pasa el mes: firma el plan, aprueba lo que diga `yes`, con dinero de sobra
const pass = (s, yes = () => false) => {
  if (s.emergency) dispatchEmergency(s, bestPicks(s));
  if (s.press) answerPress(s, bestAnswers(s));
  while (takeNext(s)) {
    const d = s.desk;
    look(`${d.kind} mes ${s.month}`, () => containerHTML(d, s) + renderDoc(d, s, false));
    if (d.kind === 'plan') d.sel = s.plan.offer.slice(0, 3);
    let a = d.kind === 'letter' ? 'archive' : d.kind === 'plan' || yes(d) ? 'approve' : 'reject';
    if (a === 'approve' && !canApprove(s, d).ok) a = 'reject';
    decide(s, a, d.kind === 'ribbon' ? { cut: 0.9 } : {});
  }
  s.money = Math.max(s.money, 400000);
  s.approval = Math.max(s.approval, 55);
  endMonth(s);
  if (!s.status) startMonth(s);
};

// 1. Tutorial y partidas clásicas: nada de esto
const tut = tutorialGame();
assert(!tut.plan, 'el tutorial tiene Plan de Desarrollo');
assert(!tut.inbox.some((d) => d.kind === 'plan'), 'el tutorial trae el documento del plan');
const classic = newGame({ seed: 7, classic: true });
assert(!classic.plan && !classic.inbox.some((d) => d.kind === 'plan'), 'una partida clásica trae el plan');
queuePress(classic, 'failed', { where: 'A1' });
assert(!classic.pressNext, 'una partida clásica tendría rueda de prensa');

// 2. Partidas nuevas: 6 promesas posibles, el documento llega después de la carta
const seen = {};
for (let i = 0; i < 300; i++) {
  const s = newGame({ seed: 40000 + i, months: [12, 24, 36, 48][i % 4] });
  assert(s.plan && s.plan.offer.length === 6 && new Set(s.plan.offer).size === 6, `partida ${i}: oferta rara ${s.plan?.offer}`);
  for (const id of s.plan.offer) {
    seen[id] = (seen[id] || 0) + 1;
    assert(!PROMISES[id].when || PROMISES[id].when(s), `partida ${i}: ofrece ${id} sin sentido aquí`);
  }
  assert(s.inbox[0].kind === 'letter' && s.inbox[1].kind === 'plan', `partida ${i}: el plan no llega después de la carta`);
}
for (const id of Object.keys(PROMISES)) assert(seen[id] > 20, `la promesa ${id} casi no sale (${seen[id] || 0})`);

// 3. Firmar: hacen falta 3; las metas quedan fijas; el avance se puede leer en los dos idiomas
{
  const s = newGame({ seed: 4242, months: 24 });
  takeNext(s);
  decide(s, 'archive');
  const d = takeNext(s);
  assert(d.kind === 'plan', 'el segundo documento no es el plan');
  assert(!canApprove(s, d).ok, 'se puede firmar el plan sin marcar promesas');
  d.sel = s.plan.offer.slice(1, 4);
  assert(canApprove(s, d).ok, 'no se puede firmar con tres marcadas');
  decide(s, 'approve');
  assert(s.plan.picks.join() === s.plan.offer.slice(1, 4).join(), 'no quedaron las promesas marcadas');
  for (const id of s.plan.picks) assert(s.plan.goals[id] !== undefined, `sin meta para ${id}`);
  look('panel del plan', () => planPanelHTML(s));
  // Todas las promesas se pueden medir, en cualquier momento
  for (const id of Object.keys(PROMISES)) {
    const p = { ...s.plan, goals: { [id]: PROMISES[id].goal(s) } };
    const c = PROMISES[id].check(s, p);
    assert(typeof c.ok === 'boolean', `${id}: check sin ok`);
    for (const l of ['es', 'en']) assert(c.now(l) && !/undefined|NaN/.test(c.now(l)), `${id}: avance raro "${c.now(l)}"`);
  }
}

// 4. Promesas concretas: impuestos, manos limpias, aire, y el resultado una sola vez
{
  const s = newGame({ seed: 99, months: 24 });
  s.plan.offer = ['impuestos', 'limpias', 'aire', 'obras', 'deuda', 'crecer'];
  pass(s);
  assert(s.plan.picks.join() === 'impuestos,limpias,aire', 'no se firmaron las 3 primeras');
  s.taxRate = 0.9;
  s.pollution = 20;
  let st = planStatus(s);
  assert(st.every((x) => x.ok), `con impuestos al 90%, sin sobres y aire limpio no se cumplen: ${st.map((x) => x.id + x.ok)}`);
  s.taxRate = 1.1;
  pass(s);
  s.taxRate = 0.9;
  assert(!planStatus(s)[0].ok, 'subir los impuestos y volverlos a bajar cumple la promesa');
  s.dossier.push({ kind: 'kickback', weight: 1 });
  assert(!planStatus(s)[1].ok, 'aceptar un sobre cumple "manos limpias"');
  const kept = planStatus(s).filter((x) => x.ok).length;
  const bonus = planResult(s);
  assert(bonus === kept * KEPT + (3 - kept) * BROKEN, `bono ${bonus} con ${kept} cumplidas`);
  assert(planResult(s) === 0, 'el bono de las promesas se cobra dos veces');
  s.status = { over: true, win: true, title: { es: 'x', en: 'x' }, text: { es: 'x', en: 'x' } };
  look('final con promesas', () => endingHTML(s));
}

// 5. Las promesas cuentan en las urnas
{
  const s = newGame({ seed: 314, months: 12 });
  s.plan.offer = ['limpias', 'impuestos', 'aire', 'obras', 'deuda', 'crecer'];
  pass(s);
  s.month = s.maxMonths + 1;
  s.taxRate = 0.9;
  s.pollution = 10;
  s.approval = s.rules.electionTarget - 3; // le faltaban 3 puntos
  const st = checkEnd(s, new Rng(1));
  assert(st?.win && s.plan.result?.bonus === 3 * KEPT, `3 promesas cumplidas no alcanzan para ganar: ${JSON.stringify(s.plan.result)}`);
}

// 6. Inauguraciones: la obra que termina trae invitación; cortar bien da más
let ribbons = 0;
const quality = {};
for (let i = 0; i < 40 && ribbons < 12; i++) {
  const s = newGame({ seed: 50000 + i, months: 24 });
  for (let m = 0; m < 8 && !s.status; m++) {
    const top = s.inbox[0];
    if (top?.kind === 'ribbon') {
      ribbons++;
      takeNext(s);
      look('invitación', () => containerHTML(top, s) + renderDoc(top, s, false));
      look('cortar la cinta', () => ribbonHTML(s, top, { timed: true }) + ribbonHTML(s, top, { timed: false }));
      const before = s.approval;
      const cut = [0.95, 0.5, 0.1][ribbons % 3];
      decide(s, 'approve', { cut });
      const q = s.newsQueue.at(-1);
      quality[cut] = s.approval - before;
      assert(q && q.text?.es && q.text?.en, 'la inauguración no deja noticia');
    }
    pass(s, (d) => d.kind === 'proposal');
  }
}
assert(ribbons >= 6, `muy pocas inauguraciones (${ribbons})`);
assert(quality[0.95] === 2 && quality[0.5] === 1 && quality[0.1] === 1, `aprobación por corte rara: ${JSON.stringify(quality)}`);

// 7. Rueda de prensa: después de un escándalo, con reloj, mentir cuesta integridad
{
  const s = newGame({ seed: 777, months: 24 });
  pass(s);
  queuePress(s, 'failed', { where: 'C4' });
  queuePress(s, 'pollution'); // menos importante: no reemplaza a la anterior
  assert(s.pressNext?.topic === 'failed', 'la prensa cambió de tema por uno menos grave');
  queuePress(s, 'investigation', { entity: 'fiscalia' });
  assert(s.pressNext?.topic === 'investigation', 'la investigación no es lo más grave');
  // Sobres sin descubrir: las respuestas "jamás" son mentira
  s.dossier.push({ kind: 'kickback', weight: 2, found: false });
  const c0 = s.corruption || 0;
  pass(s);
  assert(s.press?.topic === 'investigation' && s.press.questions.length === 3, 'no empezó la rueda de prensa');
  for (let i = 0; i < 3; i++) look(`pregunta ${i + 1}`, () => pressHTML(s, i, { timed: i % 2 === 0 }));
  const liar = s.press.questions.map((q) => q.a.findIndex((a) => a.lie)); // en las que hay mentira
  const answers = s.press.questions.map((q, i) => (liar[i] >= 0 ? liar[i] : q.a.findIndex((a) => a.s === 1)));
  const a0 = s.approval;
  const rep = answerPress(s, answers);
  assert(rep.lies >= 1 && s.corruption > c0, `mentir no subió la corrupción (${rep.lies}, ${c0} → ${s.corruption})`);
  assert(s.approval > a0, 'responder bien no subió la aprobación');
  look('resultado de la prensa', () => pressResultHTML(s, rep));
  assert(s.newsQueue.some((n) => /prensa|press/i.test(n.headline?.es + n.headline?.en)), 'la rueda de prensa no sale en el periódico');
  // No vuelve en 3 meses
  queuePress(s, 'loan', { bank: 'X' });
  assert(!s.pressNext, 'rueda de prensa otra vez antes de 3 meses');
}
{
  // Se acaba el tiempo en todo: −3, pero nunca hasta la revocatoria
  const s = newGame({ seed: 778, months: 24 });
  s.pressNext = { topic: 'pollution' };
  startPress(s, new Rng(3));
  s.approval = s.rules.revocation + 5;
  const rep = resolvePress(s, [null, null, null]);
  assert(rep.score === -3, `sin respuestas suma ${rep.score}`);
  assert(s.approval >= s.rules.revocation + 4, `la prensa dejó la aprobación en ${s.approval}`);
  // Nadie la dio (bots, tests): −1
  s.pressNext = { topic: 'loan', bank: 'Y' };
  s.pressLast = null;
  startPress(s, new Rng(4));
  s.approval = 60;
  takeNext(s);
  assert(!s.press && s.approval === 59, `rueda de prensa sin dar: aprobación ${s.approval}`);
}
{
  // Después de un desastre bien atendido, "hicimos un trabajo perfecto" no resta
  const s = newGame({ seed: 779, months: 24 });
  s.pressNext = { topic: 'disaster', name: { es: 'Huracán', en: 'Hurricane' }, good: true };
  startPress(s, new Rng(5));
  const q = s.press.questions[0];
  const brag = q.a.findIndex((a) => a.sg !== undefined);
  const rep = resolvePress(s, [brag, null, null]);
  assert(rep.score === -2, `presumir tras una buena respuesta suma ${rep.score}`);
}

// 8. Balance: el bot con promesas al azar gana más o menos lo mismo que sin plan; escoger bien ayuda
const N = 160;
const rate = (policy) => {
  let w = 0;
  for (let i = 0; i < N; i++) if (playBot(60000 + i, { offers: 'read', rescue: false, bribes: 'none', ...policy }).win) w++;
  return Math.round((w / N) * 100);
};
const base = rate({ noPlan: true });
const random = rate({ promises: 'random' });
const easy = rate({ promises: ['limpias', 'barrios', 'vecinos', 'impuestos', 'verde', 'riesgo'] });
const hard = rate({ promises: ['deuda', 'obras', 'crecer', 'luz', 'aire'] });
assert(Math.abs(random - base) <= 8, `las promesas al azar mueven mucho el balance: ${base}% → ${random}%`);
assert(easy > hard, `escoger promesas fáciles no ayuda (${easy}% vs ${hard}%)`);

setLang('es');
if (problems.length) {
  console.error(problems.slice(0, 30).join('\n'));
  console.error(`${problems.length} problema(s)`);
  process.exit(1);
}
console.log(`Plan v0.8: ${Object.keys(PROMISES).length} promesas, ${ribbons} inauguraciones, ruedas de prensa; ${screens} pantallas en es/en.`);
console.log(`  el bot sensato gana: sin plan ${base}% · promesas al azar ${random}% · fáciles ${easy}% · difíciles ${hard}%`);
console.log('OK');
