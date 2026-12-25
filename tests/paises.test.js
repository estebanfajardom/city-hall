// v0.6.0 "Banderas, países y ceremonias": cada país con sus instituciones, moneda, nombres y mapa.
// Se juega en los 9 países y se revisa todo lo que se pinta (documentos, informes, periódico, finales y
// cinemáticas): que no queden {fichas} sin llenar ni nombres colombianos en un país que no es Colombia.
import { newGame, takeNext, decide, canApprove, endMonth, startMonth, answerPress, dispatchEmergency } from '../js/game.js';
import { bestAnswers } from '../js/plan.js';
import { bestPicks } from '../js/risk.js';
import { COUNTRIES, COUNTRY_IDS, setCountry, I, biomeOf } from '../js/data/countries.js';
import { cultureOf } from '../js/data/names.js';
import { renderDoc, containerHTML, reportHTML, directoryHTML, endingHTML, nameplateHTML, planPanelHTML, pressHTML, emergencyHTML, ribbonHTML } from '../js/views.js';
import { SCENE_IDS, sceneFor, pressCrowdSVG } from '../js/cinema.js';
import { flagSVG, countryFlagSVG, flagOf, LAYOUTS, normFlag } from '../js/flags.js';
import { crestChoices, crestSVG } from '../js/crest.js';
import { money } from '../js/format.js';
import { setLang, tr } from '../js/i18n.js';
import { Rng } from '../js/rng.js';
import { playBot } from './bot.js';

const problems = [];
const assert = (c, m) => {
  if (!c) problems.push(m);
};

// Palabras que delatan a Colombia: el valor colombiano de cada institución, si el país usa otro
const CO = COUNTRIES.co.inst;
const KEYS = ['letterhead', 'capital', 'rate', 'gobShort', 'regionAdj', 'auditShort', 'disciplineShort', 'prosecutorShort', 'councilShort', 'taxId', 'propertyTax', 'deal', 'invoice'];
const leaks = (id) => {
  const c = COUNTRIES[id].inst;
  const out = { es: [], en: [] };
  for (const l of ['es', 'en']) {
    for (const k of KEYS) {
      const co = CO[k][l];
      if (!String(c[k][l]).includes(co)) out[l].push(co);
    }
    out[l].push('Colombia', 'Ley 358');
    if (COUNTRIES[id].currency.sym !== '$') out[l].push('$');
  }
  if (id !== 'co') out.es.push('pesos');
  return out;
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let screens = 0;
const seen = {};
const look = (id, label, f) => {
  const bad = leaks(id);
  for (const l of ['es', 'en']) {
    setLang(l);
    let html;
    try {
      html = f();
    } catch (e) {
      problems.push(`${id} · ${label} (${l}): ERROR ${e.stack?.split('\n').slice(0, 2).join(' ')}`);
      continue;
    }
    screens++;
    const text = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
    for (const w of ['undefined', '[object Object]', 'NaN', 'null']) if (text.includes(w)) problems.push(`${id} · ${label} (${l}): aparece ${w}`);
    const tok = text.match(/\{[A-Za-z]+\}/);
    if (tok) problems.push(`${id} · ${label} (${l}): ficha sin llenar ${tok[0]}`);
    if (id === 'co') continue;
    for (const w of bad[l]) {
      const re = w === '$' ? /(^|[^A-Z])\$\s?\d/ : new RegExp(`(^|[^\\p{L}])${esc(w)}($|[^\\p{L}])`, 'u');
      if (re.test(text)) {
        const key = `${id}|${l}|${w}|${label}`;
        if (!seen[key]) problems.push(`${id} · ${label} (${l}): se cuela "${w}" → …${text.slice(Math.max(0, text.search(re) - 60), text.search(re) + 40).replace(/\s+/g, ' ')}…`);
        seen[key] = 1;
      }
    }
  }
  setLang('es');
};

// 1. Una partida entera por país, pintando todo lo que pasa por el escritorio
const results = {};
for (const id of COUNTRY_IDS) {
  for (let g = 0; g < 2; g++) {
    const k = COUNTRY_IDS.indexOf(id) * 2 + g;
    const pick = crestChoices(new Rng(k + 1), 8)[k % 8];
    const s = newGame({ seed: 4100 + g * 17 + COUNTRY_IDS.indexOf(id), months: 24, country: id, mayorName: g ? 'Ana Torres' : '', honorific: g ? 'alcaldesa' : 'alcalde', crest: pick, flag: { layout: LAYOUTS[k % LAYOUTS.length].id, colors: ['#1f4a9a', '#f3efe4', '#b8312f'].slice(0, 2 + g), crest: !!g } });
    assert(s.crest.shape === pick.shape && s.crest.division === pick.division && s.crest.charges[0] === pick.charges[0], `${id}: no se usa el escudo escogido`);
    assert(g ? s.mayorName === 'Ana Torres' && s.flagCrest : !('mayorName' in s) && !s.flagCrest, `${id}: nombre o escudo en la bandera mal guardados`);
    assert(s.country === id, `${id}: la partida no guarda el país`);
    assert(biomeOf(s.map.biome) && COUNTRIES[id].biomes[s.map.biome], `${id}: bioma ${s.map.biome} no es de este país`);
    const r = new Rng(9 + g);
    look(id, 'placa', () => nameplateHTML(s) + flagSVG(flagOf(s), { crest: s.crest }));
    while (!s.status) {
      if (s.emergency) {
        look(id, 'emergencia', () => emergencyHTML(s, { timed: true }));
        dispatchEmergency(s, bestPicks(s));
      }
      if (s.press) {
        s.press.questions.forEach((_, i) => look(id, 'prensa', () => pressHTML(s, i, { timed: true }) + pressCrowdSVG(s, tr(s.press.questions[i].outlet))));
        answerPress(s, bestAnswers(s));
      }
      while (takeNext(s)) {
        const d = s.desk;
        look(id, `doc ${d.kind}`, () => containerHTML(d, s) + renderDoc(d, s, false) + renderDoc(d, s, true));
        if (d.kind === 'ribbon') look(id, 'cinta', () => ribbonHTML(s, d, { timed: true }));
        if (d.kind === 'plan') d.sel = s.plan.offer.slice(0, 3);
        let a = d.kind === 'letter' ? 'archive' : r.chance(0.55) && canApprove(s, d).ok ? 'approve' : 'reject';
        if (d.kind === 'plan') a = 'approve';
        decide(s, a, d.kind === 'ribbon' ? { cut: r.next() } : {});
      }
      // Que llegue al final: se le da aire a la caja y a la aprobación
      s.money = Math.max(s.money, 150000);
      s.approval = Math.max(s.approval, 40);
      const rep = endMonth(s);
      look(id, 'informe', () => reportHTML(rep, s));
      if (s.newsQueue?.length) look(id, 'periódico', () => s.newsQueue.map((n) => `${tr(n.headline)} ${tr(n.body || '')}`).join(' '));
      if (s.month % 6 === 0) look(id, 'directorio', () => directoryHTML(s) + planPanelHTML(s));
      if (!s.status) startMonth(s);
    }
    look(id, 'final', () => endingHTML(s));
    results[id] = (results[id] || 0) + (s.status.win ? 1 : 0);
    // Todos los finales y todas las cinemáticas, con el país de la partida
    for (const sid of SCENE_IDS) {
      look(id, `escena ${sid}`, () => {
        const sc = sceneFor(s, sid, { entity: 'discipline' });
        assert(sc && sc.svg.length > 1000 && sc.dur > 1 && sc.title, `${id}: escena ${sid} vacía`);
        return `${sc.svg} ${sc.title} ${sc.sub}`;
      });
    }
  }
}

// 2. Cada país: moneda, capital, cultura de nombres y bandera
for (const id of COUNTRY_IDS) {
  setCountry(id);
  const c = COUNTRIES[id];
  setLang('es');
  assert(money(12000).includes(c.currency.sym.trim()), `${id}: money() no usa ${c.currency.sym}`);
  assert(I('capital', 'es') && I('rate', 'es') && I('taxId', 'es'), `${id}: le faltan instituciones`);
  assert(cultureOf(c.culture), `${id}: cultura ${c.culture} no existe`);
  assert(countryFlagSVG(id, 40).includes('<svg'), `${id}: sin bandera`);
  assert(Object.keys(c.biomes).length >= 3, `${id}: muy pocos biomas`);
}
setCountry('co');

// 3. Banderas: todos los diseños con 2 y 3 colores, con y sin escudo; las partidas de antes
const spec = crestChoices(new Rng(5), 8);
assert(spec.length === 8 && new Set(spec.map((c) => `${c.division}|${c.charges[0]}`)).size === 8, 'los escudos para escoger se repiten');
for (const c of spec) assert(crestSVG(c, { size: 30 }).includes('<path'), 'escudo vacío');
for (const l of LAYOUTS) {
  for (const colors of [['#b8312f', '#f3efe4'], ['#1f4a9a', '#e7c43a', '#2f7a3d']]) {
    for (const crest of [false, true]) {
      const svg = flagSVG({ layout: l.id, colors, crest }, { crest: spec[0] });
      assert(colors.every((c) => svg.includes(c)), `bandera ${l.id} con ${colors.length} colores: no usa todos`);
      assert(crest === /<svg x=/.test(svg), `bandera ${l.id}: escudo ${crest ? 'falta' : 'sobra'}`);
    }
  }
}
assert(normFlag({ layout: 'crest', colors: ['#000', '#fff'] }).crest && flagOf({ flag: ['#000', '#fff'] }).layout === 'h', 'las banderas de antes no se leen');

// 4. Balance: ningún país es mucho más fácil o más difícil (mismo bot, mismas semillas)
const N = 80;
const rate = {};
for (const id of COUNTRY_IDS) {
  let w = 0;
  for (let i = 0; i < N; i++) if (playBot(52000 + i, { offers: 'read', rescue: true, bribes: 'none', country: id }).win) w++;
  rate[id] = Math.round((w / N) * 100);
}
const vals = Object.values(rate);
assert(Math.max(...vals) - Math.min(...vals) <= 25, `los países están muy desbalanceados: ${JSON.stringify(rate)}`);

setLang('es');
setCountry('co');
if (problems.length) {
  console.error(problems.slice(0, 40).join('\n'));
  console.error(`${problems.length} problema(s)`);
  process.exit(1);
}
console.log(`Países v0.6.0: ${COUNTRY_IDS.length} países, ${screens} pantallas en es/en sin fichas ni nombres colombianos colados; ${SCENE_IDS.length} cinemáticas por país.`);
console.log(`  el bot sensato gana: ${COUNTRY_IDS.map((id) => `${id} ${rate[id]}%`).join(' · ')}`);
console.log('OK');
