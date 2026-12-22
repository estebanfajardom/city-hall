// Partidas guardadas por jugadores con versiones anteriores, cargadas con el código actual, dibujadas
// en español e inglés y jugadas hasta el final:
//   tests/fixtures/partidas-v0.2.json  código de la v0.2: mapa 8×8, textos solo en español
//   tests/fixtures/partidas-v0.3.json  código de la v0.3: bancos sin condiciones sorteadas, créditos
//                                      vivos y por desembolsar, periódico abierto, tutorial a medias Si este test falla, una actualización le dañaría la
// partida a quien la tenga guardada en su navegador. Ver AGENTS.md, "Partidas guardadas".
import { readFileSync } from 'fs';
import { takeNext, decide, canApprove, endMonth, startMonth, relocate } from '../js/game.js';
import { renderDoc, containerHTML, reportHTML, endingHTML, nameplateHTML } from '../js/views.js';
import { bankHTML } from '../js/bankview.js';
import { roomSVG } from '../js/room.js';
import { tileAt } from '../js/map.js';
import { setLang } from '../js/i18n.js';
import { SAVE_VERSION } from '../js/game.js';
import { Rng } from '../js/rng.js';

const load = (v) => JSON.parse(readFileSync(new URL(`./fixtures/partidas-${v}.json`, import.meta.url), 'utf8')).map((s) => ({ s, v }));
const saves = [...load('v0.2'), ...load('v0.3')];
const problems = [];
let screens = 0;
const look = (label, f) => {
  for (const l of ['es', 'en']) {
    setLang(l);
    let html;
    try { html = f(); } catch (e) { problems.push(`${label} (${l}): ERROR ${e.message}`); continue; }
    screens++;
    for (const bad of ['undefined', '[object Object]', 'NaN']) if (html.includes(bad)) problems.push(`${label} (${l}): aparece ${bad}`);
  }
  setLang('es');
};
let finished = 0;
for (const [i, { s, v }] of saves.entries()) {
  if (s.version !== SAVE_VERSION) { problems.push(`partida ${i}: el juego nuevo la descartaría (version ${s.version})`); continue; }
  const r = new Rng(i + 1);
  look(`partida ${i} pared/placa`, () => roomSVG(s) + nameplateHTML(s));
  look(`partida ${i} banco`, () => bankHTML(s, { amount: 50000, term: 24 }));
  if (s.desk) look(`partida ${i} escritorio`, () => renderDoc(s.desk, s, false));
  for (const d of s.inbox) look(`partida ${i} bandeja`, () => containerHTML(d, s) + renderDoc(d, s, true));
  if (s.phase === 'report') { look(`partida ${i} periódico guardado`, () => reportHTML(s.lastReport, s)); startMonth(s); }
  try {
    let guard = 0;
    while (!s.status && guard++ < 60) {
      while (s.desk || takeNext(s)) {
        const d = s.desk;
        look(`partida ${i} doc mes ${s.month}`, () => renderDoc(d, s, true));
        if (d.kind === 'proposal' && r.chance(0.1)) { const t = r.pick(s.map.tiles); relocate(s, t.x, t.y); }
        let a = d.kind === 'letter' ? 'archive' : r.pick(['approve', 'reject', 'counter']);
        if (a === 'counter' && (d.kind === 'policy' || d.noCounter)) a = 'reject';
        if (a === 'approve' && !canApprove(s, d).ok) a = 'reject';
        decide(s, a, a === 'counter' ? { price: d.kind === 'trade' ? Math.round(d.price * 1.2) : Math.round(d.cost * 0.85) } : {});
      }
      const rep = endMonth(s);
      look(`partida ${i} periódico mes ${rep.month}`, () => reportHTML(rep, s));
      if (!s.status) startMonth(s);
    }
    if (s.status) { finished++; look(`partida ${i} final`, () => endingHTML(s)); }
    else problems.push(`partida ${i}: no terminó`);
    if (!Number.isFinite(s.money) || !Number.isFinite(s.approval)) problems.push(`partida ${i}: números rotos`);
    // el mapa viejo sigue siendo 8x8 y los sectores existen
    if ((v === 'v0.2' ? s.map.w !== 8 : s.map.w !== 12) || !tileAt(s.map, 7, 7)) problems.push(`partida ${i}: el mapa cambió`);
  } catch (e) { problems.push(`partida ${i}: ERROR jugando: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
}
console.log(`${saves.length} partidas guardadas con la v0.2 y la v0.3 cargadas y jugadas hasta el final (${finished}); ${screens} pantallas dibujadas.`);
if (problems.length) {
  console.error('PROBLEMAS:\n' + [...new Set(problems)].slice(0, 25).join('\n'));
  process.exit(1);
}
console.log('OK');
