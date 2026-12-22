// Corrupción (v0.5): sobres sin remitente, medidor de integridad, expediente, investigaciones,
// sanciones y finales. Mide con el bot sensato que la corrupción tiente pero se pague.
import { newGame, takeNext, decide, endMonth, startMonth, canApprove } from '../js/game.js';
import { quote } from '../js/banking.js';
import { makeBribe, corruptionOf, integrityLevel, ratePremium, BRIBES, corruptionScale, bribePoints, takeBribe } from '../js/corruption.js';
import { checkEnd } from '../js/economy.js';
import { renderDoc, containerHTML, endingHTML } from '../js/views.js';
import { Rng } from '../js/rng.js';
import { setLang } from '../js/i18n.js';
import { playBot } from './bot.js';

const fails = [];
const assert = (cond, msg) => {
  if (!cond) fails.push(msg);
};
const SPANISH = ['Señor', 'Señora', 'efectivo', 'sobre', 'Concejo', 'Fiscalía', 'Contraloría', 'Procuraduría', 'expediente', 'Integridad', 'meses'];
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
let folio = 7000;
const deps = {
  newDoc: (state, kind, extra = {}) => ({ id: `t${++folio}`, folio, month: state.month, kind, tilt: 0, ...extra }),
  dress: (rng, doc, lk) => ({ ...doc, day: 4, paper: { tone: '#f7f5f0', age: 0.1, folds: false }, folderColor: '#5c1f24', wax: '#8e1d1d', ...lk }),
};
const onDesk = (s, kind) => {
  s.desk = makeBribe(s, new Rng(folio), deps, kind);
  return s.desk;
};
const close = (s) => {
  while (takeNext(s)) decide(s, s.desk.kind === 'letter' ? 'archive' : 'reject');
  endMonth(s);
  if (!s.status) startMonth(s);
};

// 1. Cada sobre se dibuja bien y hace lo que dice
for (const kind of Object.keys(BRIBES)) {
  const s = newGame({ seed: 61, difficulty: 'facil' });
  close(s);
  if (kind === 'audit') s.investigation = { entity: 'procuraduria', monthsLeft: 2, opened: 1 };
  const d = onDesk(s, kind);
  look(`sobre ${kind}`, () => containerHTML(d, s) + renderDoc(d, s, false));
  const m0 = s.money;
  const a0 = s.approval;
  assert(canApprove(s, d).ok, `no se pudo aceptar el sobre ${kind}`);
  decide(s, 'approve');
  assert(corruptionOf(s) === bribePoints(s, kind) && s.dossier.length === 1, `el sobre ${kind} no subió el medidor o no dejó prueba`);
  if (kind === 'kickback') assert(s.money === m0 + d.amount, 'el soborno del contratista no entró a la caja');
  if (kind === 'banker') assert(s.money > m0 && s.loans.some((l) => l.type === 'favor'), 'el gerente no desembolsó el crédito preferencial');
  if (kind === 'press' || kind === 'council') assert(s.money === m0 - d.amount && s.approval > a0, `el sobre ${kind} no compró aprobación`);
  if (kind === 'audit') assert(d.sting ? s.investigation?.entity === 'fiscalia' : !s.investigation, 'el soborno al funcionario no cerró (o no escaló) la investigación');
}

// 2. Rechazar es denunciar; ser intachable abarata los créditos y la corrupción los encarece
{
  const s = newGame({ seed: 62 });
  close(s);
  const bank = s.banks.find((b) => b.type === 'comercial');
  const r0 = quote(s, bank, 50000, 24).rateEA;
  onDesk(s, 'kickback');
  decide(s, 'reject');
  assert(s.refusedBribes === 1 && ratePremium(s) < 0 && quote(s, bank, 50000, 24).rateEA < r0, 'rechazar el sobre no dejó al Despacho como intachable');
  s.corruption = 60;
  s.dossier = [{ month: 2, kind: 'kickback', weight: 2, amount: 1, found: false, closed: false }];
  assert(quote(s, bank, 50000, 24).rateEA > r0 + 2, 'la corrupción no encarece los créditos');
  assert(!quote(s, s.banks.find((b) => b.type === 'fomento'), 50000, 36).available, 'la banca de desarrollo le presta a un alcalde corrupto');
  assert(integrityLevel(s).key === 'sospechosa', 'el nivel del medidor no corresponde');
}

// 3. Investigaciones y sanciones
const withEvidence = (seed, entity, weight) => {
  const s = newGame({ seed, months: 48 });
  close(s);
  s.corruption = 40;
  s.dossier = [{ month: 1, kind: 'kickback', weight, amount: 30000, found: true, closed: false }];
  s.investigation = { entity, monthsLeft: 1, opened: 1 };
  return s;
};
{
  const s = withEvidence(63, 'contraloria', 2);
  const m0 = s.money;
  close(s);
  assert(s.money < m0 - 30000 && !s.investigation && s.dossier[0].closed, 'la Contraloría no cobró la multa');
}
{
  const s = withEvidence(64, 'procuraduria', 6);
  close(s);
  assert(s.status?.cause === 'removal', 'la Procuraduría no destituyó con pruebas suficientes');
  look('final destitución', () => endingHTML(s));
}
{
  const s = withEvidence(65, 'fiscalia', 8);
  close(s);
  assert(s.status?.cause === 'prison', 'la Fiscalía no capturó con pruebas suficientes');
  look('final cárcel', () => endingHTML(s));
}
{
  // Despacho "Corrupto" en una partida de 1 año: con pocas pruebas y sin esperar el plazo, a la cárcel
  const s = newGame({ seed: 67, months: 12, difficulty: 'facil' });
  close(s);
  s.corruption = 80;
  s.dossier = [{ month: 1, kind: 'kickback', weight: 2, amount: 20000, found: true, closed: false }, { month: 1, kind: 'council', weight: 2, amount: 9000, found: true, closed: false }];
  s.investigation = { entity: 'fiscalia', monthsLeft: 2, opened: 1 };
  close(s);
  assert(s.status?.cause === 'prison' && s.month < s.maxMonths, 'la Fiscalía no capturó a mitad de partida a un alcalde muy corrupto');
  // El mismo expediente con el medidor más bajo no alcanza para la cárcel
  const t2 = newGame({ seed: 67, months: 12, difficulty: 'facil' });
  close(t2);
  t2.corruption = 40;
  t2.dossier = JSON.parse(JSON.stringify(s.dossier)).map((e) => ({ ...e, closed: false }));
  t2.investigation = { entity: 'fiscalia', monthsLeft: 1, opened: 1 };
  close(t2);
  assert(t2.status?.cause !== 'prison', 'con el medidor bajo y pocas pruebas no debería haber cárcel');
}
{
  const s = withEvidence(66, 'procuraduria', 1);
  const a0 = s.approval;
  close(s);
  assert(!s.status && s.dossier[0].found, 'con pocas pruebas la investigación no se archivó');
  void a0;
}
{
  // Sin sobres nunca hay investigación
  const s = newGame({ seed: 67, months: 24 });
  let opened = false;
  while (!s.status) {
    close(s);
    if (s.investigation) opened = true;
  }
  assert(!opened, 'investigaron a un alcalde que nunca aceptó un sobre');
}
{
  // Al final del periodo, las pruebas que nadie encontró pueden aparecer
  let later = 0;
  for (let i = 0; i < 40; i++) {
    const s = newGame({ seed: 700 + i, months: 12 });
    s.month = 13;
    s.dossier = [{ month: 3, kind: 'kickback', weight: 6, amount: 1, found: false, closed: false }];
    const st = checkEnd(s, new Rng(i + 1));
    if (st.cause === 'prison_later') later++;
  }
  assert(later > 10 && later < 40, `la justicia tardía no aparece con la frecuencia esperada (${later}/40)`);
}
{
  // Partida vieja (sin campos de corrupción): no pasa nada raro
  const s = newGame({ seed: 68 });
  for (const k of ['corruption', 'dossier', 'investigation', 'cleanMonths', 'refusedBribes']) delete s[k];
  close(s);
  close(s);
  assert(Number.isFinite(s.money) && corruptionOf(s) === 0, 'una partida vieja se dañó con la corrupción');
}

// 3b. En partidas cortas y fáciles cada sobre pesa más; en las largas y difíciles, un poco menos
{
  const g = (difficulty, months) => newGame({ seed: 71, difficulty, months });
  const easy = g('facil', 12), base = g('normal', 24), hard = g('pesadilla', 48);
  assert(corruptionScale(base) === 1, 'Normal · 2 años debería ser la escala de referencia');
  assert(corruptionScale(easy) > 1.5 && corruptionScale(hard) < 0.8, 'la escala de corrupción no depende de la dificultad y la duración');
  assert(bribePoints(easy, 'kickback') > bribePoints(base, 'kickback') && bribePoints(base, 'kickback') > bribePoints(hard, 'kickback'), 'los puntos del sobre no cambian con la partida');
  const doc = makeBribe(easy, new Rng(5), deps, 'kickback');
  takeBribe(easy, doc, { applyEffects: () => {}, makeLoan: () => {}, T: (es) => es, money: String });
  assert(corruptionOf(easy) === bribePoints(easy, 'kickback'), 'aceptar el sobre no sumó los puntos escalados');
  setLang('es');
  assert(renderDoc(makeBribe(easy, new Rng(6), deps, 'press'), easy).includes(`${bribePoints(easy, 'press')} puntos`), 'la nota de la secretaria no dice cuántos puntos suma el sobre');
}

// 4. Bot sensato: ¿la corrupción tienta pero se paga?
const N = 300;
const arms = {
  'rechaza todos los sobres': 'none',
  'acepta el efectivo de contratistas': 'kickback',
  'acepta todos los sobres': 'all',
};
const res = {};
for (const [name, bribes] of Object.entries(arms)) {
  const t = { win: 0, bankrupt: 0, justice: 0, removal: 0, prison: 0, prison_later: 0, bribes: 0, corruption: 0 };
  for (let i = 0; i < N; i++) {
    const o = playBot(3000 + i, { offers: 'read', rescue: true, borrow: false, bribes });
    t.win += o.win;
    t.bankrupt += o.bankrupt;
    t.justice += o.justice;
    if (o.cause in t) t[o.cause]++;
    t.bribes += o.bribes;
    t.corruption += o.corruption;
  }
  res[name] = t;
  const p = (v) => `${String(Math.round((v / N) * 100)).padStart(3)}%`;
  console.log(
    `  ${name.padEnd(34)} gana ${p(t.win)} · quiebra ${p(t.bankrupt)} · justicia ${p(t.justice)} (destituido ${p(t.removal)}, cárcel ${p(t.prison)}, cárcel después ${p(t.prison_later)}) · ${(t.bribes / N).toFixed(1)} sobres/partida`,
  );
}
const H = res['rechaza todos los sobres'];
const C = res['acepta todos los sobres'];
assert(H.justice === 0, 'castigaron a un alcalde honesto');
assert(C.justice / N >= 0.25, 'aceptar todos los sobres casi nunca se castiga');
assert(C.win < H.win, 'aceptar todos los sobres sale mejor que ser honesto');
assert(H.bribes / N >= 1.5, 'casi no llegan sobres');

console.log(`Corrupción v0.5: 5 tipos de sobre, medidor, expediente, 3 entidades y 3 finales; ${screens} pantallas en es/en.`);
if (fails.length) {
  console.error('FALLAS:\n' + [...new Set(fails)].join('\n'));
  process.exit(1);
}
console.log('OK');
