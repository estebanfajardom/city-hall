// Recursos de la tierra (v0.6 "Tierra"), solo en partidas con tipo de municipio (state.map.biome).
// Sin DOM: se puede probar desde Node.
//
//  - Aserradero: cada mes puede talar un sector de bosque o selva vecino (queda llanura talada).
//    Sin bosque alrededor deja de producir; si el bosque vuelve (reforestación), vuelve a producir.
//  - Mina y pozo petrolero: tienen reservas en meses. Los convenios de venta las gastan más rápido.
//    Agotados, rinden casi nada y el yacimiento desaparece del plano.
//  - Convenios de venta (vender_madera, vender_mineral...): solo pagan si la obra que los surte
//    está funcionando.
import { BUILDINGS } from './data/buildings.js';
import { TRADE_KINDS } from './data/cities.js';
import { tileAt, sectorName } from './map.js';
import { tr } from './i18n.js';

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const isWood = (t) => t && (t.terrain === 'bosque' || t.terrain === 'selva');
const woodsAround = (map, b) => N8.map(([dx, dy]) => tileAt(map, b.x + dx, b.y + dy)).filter(isWood);

// Meses de reserva al inaugurar [mín, máx]; cuánto rinde agotada
export const RESERVES = {
  mina: { months: [20, 32], left: 0.1 },
  pozo: { months: [18, 28], left: 0.05 },
};

const geo = (state) => !!state.map?.biome;

// ¿Hay una obra de este tipo funcionando (no agotada)?
export const resourceActive = (state, type) => state.buildings.some((b) => b.type === type && !b.depleted);

// ¿Este convenio paga este mes? (los de siempre, sí)
export function contractActive(state, c) {
  const needs = TRADE_KINDS[c.kind]?.needs;
  return !needs || resourceActive(state, needs);
}

// Al inaugurar una obra (economy.js, paso 1)
export function onBuilt(state, bld, rng) {
  if (!geo(state)) return;
  const r = RESERVES[bld.type];
  if (r) bld.reserve = rng.int(r.months[0], r.months[1]);
  if (bld.type === 'aserradero') bld.baseMoney = bld.monthly.money || 0;
}

// Contratos que gastan la reserva de una obra
const drain = (state, type) => state.contracts.filter((c) => TRADE_KINDS[c.kind]?.needs === type).length;

export function resourceMonth(state, rng, push) {
  if (!geo(state)) return;
  const name = (b, l) => tr(BUILDINGS[b.type].name, l);
  for (const b of state.buildings) {
    if (b.type === 'aserradero') {
      const woods = woodsAround(state.map, b);
      if (woods.length) {
        if (b.depleted) {
          b.depleted = false;
          b.monthly = { ...b.monthly, money: b.baseMoney ?? 7500 };
          push('good', null, (l) => (l === 'en' ? `The forest grew back: the ${name(b, l)} in ${sectorName(b.x, b.y)} is working again.` : `Volvió el bosque: el ${name(b, l)} de ${sectorName(b.x, b.y)} trabaja de nuevo.`), 2);
        }
        const p = 0.3 + 0.15 * drain(state, 'aserradero');
        if (rng.chance(p)) {
          const t = rng.pick(woods);
          const where = sectorName(t.x, t.y);
          const jungle = t.terrain === 'selva';
          t.terrain = 'llanura';
          t.logged = true;
          state.approval = Math.max(0, state.approval - (jungle ? 1 : 0));
          const left = woods.length - 1;
          push(
            'neutral',
            null,
            (l) =>
              l === 'en'
                ? `The sawmill cleared the ${jungle ? 'rainforest' : 'forest'} in ${where}.${left ? '' : ' There are no trees left around it.'}`
                : `El aserradero taló ${jungle ? 'la selva' : 'el bosque'} de ${where}.${left ? '' : ' Ya no le quedan árboles alrededor.'}`,
            left ? 1 : 3,
          );
        }
      } else if (!b.depleted) {
        b.depleted = true;
        b.monthly = { ...b.monthly, money: 0 };
        push(
          'bad',
          (l) => (l === 'en' ? 'The sawmill falls silent' : 'Se calla el aserradero'),
          (l) =>
            l === 'en'
              ? `The ${name(b, l)} in ${sectorName(b.x, b.y)} has no forest left to cut. Without new trees it earns nothing.`
              : `El ${name(b, l)} de ${sectorName(b.x, b.y)} ya no tiene bosque que cortar. Sin árboles nuevos no produce nada.`,
          3,
        );
      }
      continue;
    }
    const r = RESERVES[b.type];
    if (!r || b.reserve == null || b.depleted) continue;
    b.reserve -= 1 + drain(state, b.type);
    if (b.reserve <= 0) {
      b.reserve = 0;
      b.depleted = true;
      b.monthly = { ...b.monthly, money: Math.round((b.monthly.money || 0) * r.left) };
      const tile = tileAt(state.map, b.x, b.y);
      if (tile) {
        if (b.type === 'mina') tile.mineral = false;
        if (b.type === 'pozo') tile.oil = false;
      }
      const oil = b.type === 'pozo';
      push(
        'bad',
        (l) => (l === 'en' ? (oil ? 'The well runs dry' : 'The seam runs out') : oil ? 'Se secó el pozo' : 'Se acabó la veta'),
        (l) =>
          l === 'en'
            ? `The ${name(b, l)} in ${sectorName(b.x, b.y)} is exhausted. It will barely earn anything from now on.`
            : `${oil ? 'El pozo petrolero' : 'La mina'} de ${sectorName(b.x, b.y)} se agotó. De ahora en adelante casi no dejará dinero.`,
        4,
      );
    } else if (b.reserve <= 3) {
      push('neutral', null, (l) => (l === 'en' ? `The ${name(b, l)} in ${sectorName(b.x, b.y)} has about ${b.reserve} months left.` : `A ${b.type === 'pozo' ? 'el pozo' : 'la mina'} de ${sectorName(b.x, b.y)} le quedan unos ${b.reserve} meses.`), 1);
    }
  }
}

// Reforestación: n sectores talados (o llanuras junto al bosque) vuelven a ser bosque.
// Determinista (sin Rng): primero lo talado, después lo que está más cerca del bosque.
export function reforest(state, n) {
  const map = state.map;
  if (!map?.biome) return 0;
  const jungle = map.biome === 'pacifico';
  const free = (t) => t.terrain === 'llanura' && !t.center && !t.building && !t.underConstruction;
  const nearWood = (t) => N8.some(([dx, dy]) => isWood(tileAt(map, t.x + dx, t.y + dy)));
  const cands = [
    ...map.tiles.filter((t) => free(t) && t.logged),
    ...map.tiles.filter((t) => free(t) && !t.logged && nearWood(t)),
  ];
  const done = cands.slice(0, n);
  for (const t of done) {
    t.terrain = jungle && t.logged ? 'selva' : 'bosque';
    t.logged = false;
  }
  return done.length;
}

// Cantera: obras a menos de 3 sectores salen más baratas
export const QUARRY_DISCOUNT = 0.15;
export function nearQuarry(state, x, y) {
  if (!geo(state)) return false;
  return state.buildings.some((b) => b.type === 'cantera' && Math.max(Math.abs(b.x - x), Math.abs(b.y - y)) <= 3);
}
