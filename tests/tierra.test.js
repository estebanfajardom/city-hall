// v0.6 "Tierra": tipos de municipio, terrenos nuevos, obras de recursos que se agotan, vecinos según
// la geografía y el plano clásico intacto para el tutorial y las partidas viejas.
import { newGame, tutorialGame, endMonth, startMonth } from '../js/game.js';
import { BIOMES } from '../js/data/biomes.js';
import { BUILDINGS, evaluateSite } from '../js/data/buildings.js';
import { NEIGHBOR_TYPES, TRADE_KINDS } from '../js/data/cities.js';
import { TERRAIN } from '../js/data/terrain.js';
import { POLICIES } from '../js/data/policies.js';
import { computeBalance, applyEffects } from '../js/economy.js';
import { tileAt } from '../js/map.js';
import { renderDoc, containerHTML } from '../js/views.js';
import { setLang } from '../js/i18n.js';
import { playBot } from './bot.js';

const problems = [];
// Pasa un mes sin despachar nada, con dinero y aprobación de sobra (para medir solo los recursos)
const pass = (s) => {
  s.desk = null;
  s.inbox = [];
  s.money = 1e9;
  s.approval = 80;
  s.status = null;
  endMonth(s);
  s.status = null;
  startMonth(s);
};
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

// 1. Tutorial y partidas "clásicas": sin tipo de municipio, con los tres vecinos de siempre
const tut = tutorialGame();
assert(!tut.map.biome, 'el tutorial no debe tener tipo de municipio');
assert(Object.keys(tut.neighbors).join() === 'puerto,sierra,valle', 'el tutorial cambió de vecinos');
assert(!tut.map.tiles.some((t) => TERRAIN[t.terrain].like || t.terrain === 'volcan' || t.oil), 'el tutorial tiene terrenos nuevos');

// 2. Cada tipo de municipio: mar según el tipo, vecinos según la geografía, volcán no edificable
const count = {};
for (const b of Object.keys(BIOMES)) {
  count[b] = { volcano: 0, sea: 0 };
  for (let i = 0; i < 40; i++) {
    const s = newGame({ seed: 5000 + i, biome: b });
    const sea = s.map.tiles.some((t) => t.terrain === 'mar');
    if (sea) count[b].sea++;
    if (s.map.volcano) count[b].volcano++;
    assert(s.map.biome === b, `${b}: map.biome no quedó guardado`);
    if (BIOMES[b].sea === 1) assert(sea, `${b} ${i}: sin mar`);
    if (BIOMES[b].sea === 0) assert(!sea, `${b} ${i}: con mar`);
    const ids = Object.keys(s.neighbors);
    assert(ids.join() === BIOMES[b].neighbors(s.map).join(), `${b} ${i}: vecinos que no tocan`);
    for (const id of ids) {
      assert(NEIGHBOR_TYPES[id] && s.relations[id] === 50, `${b} ${i}: vecino ${id} mal armado`);
      if (!sea) assert(!NEIGHBOR_TYPES[id].features.coastal || id === 'costero', `${b} ${i}: vecino costero sin mar`);
    }
    const v = s.map.tiles.find((t) => t.terrain === 'volcan');
    if (v) assert(!evaluateSite('parque', s.map, v.x, v.y).ok, `${b} ${i}: se puede construir en el volcán`);
  }
}
assert(count.andino.sea === 0 && count.caribe.sea === 40, 'el mar no respeta el tipo de municipio');
assert(count.montana.volcano > 0, 'nunca sale volcán en montaña');

// 3. Obras nuevas: solo en partidas con tipo de municipio, se dibujan en los dos idiomas
const geoIds = Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].geo);
assert(geoIds.length === 6, `se esperaban 6 obras nuevas y hay ${geoIds.length}`);
for (const k of geoIds) {
  const s = newGame({ seed: 77, biome: 'caribe' });
  const t = s.map.tiles.find((t) => evaluateSite(k, s.map, t.x, t.y).ok) || s.map.tiles.find((t) => TERRAIN[t.terrain].buildable && !t.center);
  const d = { id: 'x', folio: 999, month: 1, day: 3, kind: 'proposal', type: k, x: t.x, y: t.y, cost: 50000, floor: 40000, claimedTerrain: t.terrain, contractor: 0, from: s.contractors[0].name, round: 1, relocated: false, noCounter: false, note: null, quarry: true, container: 'manila', style: 'typed', letterhead: 'contractor', signer: { name: 'Ana Pérez', role: { es: 'Gerente', en: 'Manager' } }, paper: { tone: '#f6efdc', age: 0.2, folds: false } };
  look(`licencia ${k}`, () => containerHTML(d, s) + renderDoc(d, s, true));
}
// ...y nunca llegan en partidas clásicas
for (let i = 0; i < 30; i++) {
  const s = newGame({ seed: 9100 + i, classic: true });
  for (let m = 0; m < 6; m++) {
    for (const d of s.inbox) assert(!(d.kind === 'proposal' && BUILDINGS[d.type].geo), `clásica ${i}: llegó una obra nueva (${d.type})`);
    pass(s);
  }
}

// 4. Mina y pozo se agotan; los convenios aceleran el agotamiento y dejan de pagar
{
  const s = newGame({ seed: 4242, biome: 'llanura', months: 48 });
  const oil = s.map.tiles.find((t) => t.oil && !t.center && !t.building);
  assert(oil, 'llanura sin crudo');
  s.pending.push({ type: 'pozo', x: oil.x, y: oil.y, cost: 1, ok: true, monthly: { ...evaluateSite('pozo', s.map, oil.x, oil.y).monthly }, onBuild: {}, notes: [], floodRisk: false });
  oil.building = 'pozo';
  pass(s);
  const well = s.buildings.find((b) => b.type === 'pozo');
  assert(well && well.reserve >= 17 && well.reserve <= 28, `reserva inicial rara: ${well?.reserve}`);
  const full = well.monthly.money;
  s.contracts.push({ city: Object.keys(s.neighbors)[0], kind: 'vender_crudo', amount: 10, price: 400, monthsLeft: 40 });
  assert(computeBalance(s).contractsMoney === 4000, 'el convenio de crudo no paga');
  const r0 = well.reserve;
  let months = 0;
  while (!well.depleted && months++ < 40) pass(s);
  assert(well.depleted, 'el pozo nunca se secó');
  assert(months <= Math.ceil(r0 / 2) + 1, `el convenio no aceleró el agotamiento (${months} meses con ${r0} de reserva)`);
  assert(well.monthly.money < full * 0.1, 'el pozo seco sigue dando lo mismo');
  assert(!tileAt(s.map, well.x, well.y).oil, 'el crudo sigue en el plano');
  assert(computeBalance(s).contractsMoney === 0, 'el convenio de crudo paga con el pozo seco');
}

// 5. Aserradero: tala el bosque vecino, se calla sin árboles, la reforestación lo revive
{
  const s = newGame({ seed: 4343, biome: 'pacifico', months: 48 });
  const site = s.map.tiles.find((t) => !t.center && !t.building && evaluateSite('aserradero', s.map, t.x, t.y).ok);
  assert(site, 'pacífico sin sitio para aserradero');
  s.pending.push({ type: 'aserradero', x: site.x, y: site.y, cost: 1, ok: true, monthly: { ...evaluateSite('aserradero', s.map, site.x, site.y).monthly }, onBuild: {}, notes: [], floodRisk: false });
  site.building = 'aserradero';
  let months = 0;
  const mill = () => s.buildings.find((b) => b.type === 'aserradero');
  do pass(s);
  while (!mill().depleted && months++ < 120);
  assert(mill().depleted && mill().monthly.money === 0, 'el aserradero nunca se quedó sin bosque');
  assert(s.map.tiles.some((t) => t.logged), 'no quedó tierra talada');
  assert(POLICIES.reforestacion.cond(s), 'no se ofrece la reforestación con tierra talada');
  assert(!POLICIES.reforestacion.cond(tut), 'el tutorial ofrecería reforestación');
  applyEffects(s, POLICIES.reforestacion.approve);
  // Lo que se reforesta puede no quedar junto al aserradero: forzar un sector vecino
  const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => tileAt(s.map, site.x + dx, site.y + dy)).find((t) => t && t.terrain === 'llanura' && !t.building && !t.center);
  if (n) { n.terrain = 'selva'; pass(s); assert(!mill().depleted, 'el bosque volvió pero el aserradero sigue callado'); }
}

// 6. Terreno "como cuenta": la playa sirve como llanura y el páramo cobra aprobación
{
  const s = newGame({ seed: 4444, biome: 'caribe' });
  const beach = s.map.tiles.find((t) => t.terrain === 'playa' && !t.center && !t.building);
  if (beach) {
    const r = evaluateSite('hotel', s.map, beach.x, beach.y);
    assert(r.ok && r.good > 0, 'hotel en la playa no rinde más');
  }
  const m = newGame({ seed: 4445, biome: 'montana' });
  const p = m.map.tiles.find((t) => t.terrain === 'paramo' && !t.center && !t.building);
  if (p) {
    const r = evaluateSite('eolico', m.map, p.x, p.y);
    assert((r.monthly.approval || 0) <= (BUILDINGS.eolico.monthly.approval || 0) - 2, 'construir en el páramo no cuesta aprobación');
  }
}

// 7. Balance por tipo de municipio (bot sensato, sin sobres)
const line = [];
for (const b of Object.keys(BIOMES)) {
  let win = 0;
  const N = 40;
  for (let i = 0; i < N; i++) if (playBot(600 + i, { offers: 'read', rescue: true, bribes: 'none' }, 'normal', 24, b).win) win++;
  line.push(`${b} ${Math.round((win / N) * 100)}%`);
  assert(win / N >= 0.2 && win / N <= 0.85, `${b}: balance raro, el bot gana ${win} de ${N}`);
}

if (problems.length) {
  console.error(problems.slice(0, 30).join('\n'));
  console.error(`${problems.length} problemas`);
  process.exit(1);
}
console.log(`Tierra v0.6: ${Object.keys(BIOMES).length} tipos de municipio, ${geoIds.length} obras nuevas, recursos que se agotan; ${screens} pantallas en es/en.`);
console.log(`  el bot sensato gana (24 meses, normal): ${line.join(' · ')}`);
console.log('OK');
