// v0.7 "Gestión del riesgo": desastres en 1 de cada 5 partidas según la geografía, alertas,
// despacho de cuadrillas, daños, reconstrucción, ayuda con auditoría y prevención.
import { newGame, tutorialGame, takeNext, decide, endMonth, startMonth, dispatchEmergency, canApprove } from '../js/game.js';
import { DISASTERS, riskKinds, bestPicks, damagedBuildings, PREP } from '../js/risk.js';
import { BIOMES } from '../js/data/biomes.js';
import { POLICIES } from '../js/data/policies.js';
import { evaluateSite } from '../js/data/buildings.js';
import { applyEffects } from '../js/economy.js';
import { tileAt } from '../js/map.js';
import { renderDoc, containerHTML, emergencyResultHTML } from '../js/views.js';
import { setLang } from '../js/i18n.js';
import { playBot } from './bot.js';

const problems = [];
const assert = (c, m) => { if (!c) problems.push(m); };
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
// Pasa el mes: rechaza todo (o aprueba lo que diga `yes`), con dinero de sobra
const pass = (s, yes = () => false) => {
  if (s.emergency) dispatchEmergency(s, bestPicks(s));
  while (takeNext(s)) {
    const d = s.desk;
    look(`${d.kind} mes ${s.month}`, () => containerHTML(d, s) + renderDoc(d, s, true));
    let a = d.kind === 'letter' ? 'archive' : yes(d) ? 'approve' : 'reject';
    if (a === 'approve' && !canApprove(s, d).ok) a = 'reject';
    decide(s, a);
  }
  s.money = Math.max(s.money, 400000);
  s.approval = Math.max(s.approval, 55);
  endMonth(s);
  if (!s.status) startMonth(s);
};

// 1. Tutorial y partidas clásicas: sin riesgo ni prevención
const tut = tutorialGame();
assert(tut.risk === null, 'el tutorial tiene riesgo de desastre');
for (const k of Object.keys(POLICIES).filter((k) => k.startsWith('prep_'))) assert(!POLICIES[k].cond({ ...tut, month: 5 }), `el tutorial ofrecería ${k}`);

// 2. 1 de cada 5 partidas, y solo desastres que tienen sentido en ese municipio
let withDisaster = 0;
const kindsSeen = {};
const N = 600;
for (let i = 0; i < N; i++) {
  const s = newGame({ seed: 20000 + i, months: 24 });
  const r = s.risk;
  assert(r && Array.isArray(r.kinds), `partida ${i}: sin plan de riesgo`);
  if (!r.kind) continue;
  withDisaster++;
  kindsSeen[r.kind] = (kindsSeen[r.kind] || 0) + 1;
  assert(r.kinds.includes(r.kind), `partida ${i}: ${r.kind} no es posible en ${s.map.biome}`);
  assert(r.month >= 4 && r.month <= 22, `partida ${i}: desastre en el mes ${r.month}`);
  if (r.kind === 'erupcion') assert(s.map.tiles.some((t) => t.terrain === 'volcan'), `partida ${i}: erupción sin volcán`);
  if (r.kind === 'tsunami' || r.kind === 'huracan') assert(s.map.tiles.some((t) => t.terrain === 'mar'), `partida ${i}: ${r.kind} sin mar`);
}
const rate = withDisaster / N;
assert(rate > 0.15 && rate < 0.26, `desastres en ${Math.round(rate * 100)}% de las partidas (se esperaba ~20%)`);
assert(Object.keys(kindsSeen).length >= 6, `pocos tipos de desastre: ${Object.keys(kindsSeen).join(', ')}`);
// Las montañas no tienen tsunami ni huracán
for (const b of ['andino', 'montana', 'llanura']) {
  const s = newGame({ seed: 77, biome: b });
  assert(!riskKinds(s.map).some((k) => k === 'tsunami' || k === 'huracan'), `${b}: tsunami o huracán sin mar`);
}

// 3. Cada desastre, forzado: alerta antes (si avisa), emergencia, cuadrillas que sirven, daños, reconstrucción
const BIOME_FOR = { huracan: 'caribe', tsunami: 'pacifico', terremoto: 'andino', erupcion: 'montana', inundacion: 'llanura', deslizamiento: 'montana', incendio: 'pacifico', vendaval: 'llanura', sequia: 'arido' };
for (const kind of Object.keys(DISASTERS)) {
  const outcomes = [];
  for (const smart of [true, false]) {
    let s = null;
    for (let seed = 300; !s; seed++) {
      const g = newGame({ seed, biome: BIOME_FOR[kind], months: 24 });
      if (kind === 'erupcion' && !g.map.tiles.some((t) => t.terrain === 'volcan')) continue;
      if ((kind === 'tsunami' || kind === 'huracan') && !g.map.tiles.some((t) => t.terrain === 'mar')) continue;
      s = g;
    }
    s.risk = { kinds: riskKinds(s.map), kind, month: 7, ready: false, done: false, falseAlarm: null };
    // Construir obras para que haya qué dañar
    let alerts = 0;
    while (s.month < 7) {
      for (const d of s.inbox) if (d.kind === 'alert') alerts++;
      pass(s, (d) => d.kind === 'proposal' && evaluateSite(d.type, s.map, d.x, d.y).ok);
    }
    const warn = DISASTERS[kind].warn;
    assert(alerts === warn, `${kind}: ${alerts} alertas antes, se esperaban ${warn}`);
    const e = s.emergency;
    assert(e && e.kind === kind, `${kind}: no empezó la emergencia en el mes 7`);
    if (!e) continue;
    assert(e.tiles.length >= 5 && e.tiles.length <= 8, `${kind}: ${e.tiles.length} sectores afectados`);
    for (const it of e.tiles) {
      const t = tileAt(s.map, it.x, it.y);
      assert(t && t.terrain !== 'mar' && t.terrain !== 'rio', `${kind}: sector afectado en el agua`);
    }
    assert(e.crews === 2, `${kind}: ${e.crews} cuadrillas sin prevención`);
    const before = s.approval;
    const rep = dispatchEmergency(s, smart ? bestPicks(s) : []);
    look(`balance ${kind}`, () => emergencyResultHTML(s, rep));
    assert(!s.emergency && s.risk.done, `${kind}: la emergencia no se cerró`);
    assert(s.approval >= Math.min(before, s.rules.revocation + 4), `${kind}: el desastre puso la aprobación en zona de revocatoria`);
    assert(s.inbox[0].kind === 'aid' && s.inbox.some((d) => d.reconstruction), `${kind}: no llegaron la ayuda y el sobre`);
    outcomes.push({ smart, rep, approval: s.approval - before });
    // Reconstrucción
    if (damagedBuildings(s).length) {
      const rb = s.inbox.find((d) => d.kind === 'rebuild');
      assert(rb && rb.cost > 0, `${kind}: obras dañadas sin plan de reconstrucción`);
      const dmg = damagedBuildings(s)[0];
      assert(!dmg.monthly.money || dmg.monthly.money <= 0, `${kind}: la obra dañada sigue produciendo`);
      pass(s, (d) => d.kind === 'rebuild');
      assert(!damagedBuildings(s).length && dmg.monthly === dmg.monthly && !tileAt(s.map, dmg.x, dmg.y).damaged, `${kind}: aprobar la reconstrucción no reparó`);
    }
  }
  const [a, b] = outcomes;
  if (a && b) {
    assert(a.rep.savedW > b.rep.savedW, `${kind}: mandar cuadrillas no salvó a nadie`);
    assert(a.approval >= b.approval, `${kind}: atender bien no ayudó a la aprobación`);
  }
}

// 4. La ayuda trae auditoría: con sobres escondidos, la Contraloría los encuentra
{
  const s = newGame({ seed: 4100, biome: 'caribe' });
  s.risk = { kinds: riskKinds(s.map), kind: 'huracan', month: 4, ready: false, done: false, falseAlarm: null };
  while (s.month < 4) pass(s);
  s.dossier = [{ month: 2, kind: 'kickback', weight: 2, amount: 30000, found: false, closed: false }];
  dispatchEmergency(s, []);
  while (s.inbox[0]?.kind !== 'aid') s.inbox.shift();
  takeNext(s);
  decide(s, 'approve');
  assert(s.investigation?.entity === 'contraloria' && s.dossier[0].found, 'la ayuda no destapó el sobre escondido');
}

// 5. Prevención: solo donde hay ese riesgo; una vez; surte efecto
{
  const llano = newGame({ seed: 4200, biome: 'llanura' });
  llano.month = 3;
  assert(!POLICIES.prep_sismo.cond(llano), 'norma sismorresistente en los Llanos');
  assert(POLICIES.prep_diques.cond(llano), 'no se ofrecen diques en los Llanos (inundaciones)');
  applyEffects(llano, POLICIES.prep_diques.approve);
  assert(llano.prep.diques && !POLICIES.prep_diques.cond(llano), 'los diques se ofrecen dos veces');
  applyEffects(llano, POLICIES.prep_bomberos.approve);
  llano.risk.kind = 'inundacion';
  llano.risk.month = llano.month;
  llano.risk.done = false;
  llano.inbox = [];
  startMonth(llano);
  assert(llano.emergency?.crews === 3, 'los bomberos no suman cuadrilla');
  for (const [k, kinds] of Object.entries(PREP)) for (const d of kinds) assert(DISASTERS[d], `prevención ${k}: desastre ${d} no existe`);
}

// 6. Balance: con desastre forzado, el bot sensato que despacha bien vs el que no manda a nadie
let smartWin = 0;
let panicWin = 0;
const M = 60;
for (let i = 0; i < M; i++) {
  const b = Object.keys(BIOMES)[i % 6];
  // playBot crea la partida; el desastre llega según su plan. Forzamos partidas que lo tengan.
  let seed = 9000 + i * 7;
  while (!newGame({ seed, biome: b }).risk.kind) seed++;
  if (playBot(seed, { offers: 'read', rescue: true, bribes: 'none' }, 'normal', 24, b).win) smartWin++;
  if (playBot(seed, { offers: 'read', rescue: true, bribes: 'none', panic: true }, 'normal', 24, b).win) panicWin++;
}

if (problems.length) {
  console.error(problems.slice(0, 30).join('\n'));
  console.error(`${problems.length} problemas`);
  process.exit(1);
}
console.log(`Riesgo v0.7: desastre en ${Math.round(rate * 100)}% de las partidas (${Object.entries(kindsSeen).map(([k, v]) => `${k} ${v}`).join(', ')}); ${screens} pantallas en es/en.`);
console.log(`  partidas con desastre: gana ${Math.round((smartWin / M) * 100)}% despachando bien, ${Math.round((panicWin / M) * 100)}% sin mandar cuadrillas`);
console.log('OK');
