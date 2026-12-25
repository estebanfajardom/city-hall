// Gestión del riesgo (v0.7): desastres naturales según la geografía del municipio.
// Sin DOM: se puede probar desde Node. Solo en partidas con tipo de municipio (state.map.biome).
//
//  - planRisk: al crear la partida se decide (con su propio Rng) si habrá desastre: 1 de cada 5
//    partidas. Qué desastre depende del tipo de municipio; el mes, al azar (nunca en los 3 primeros).
//    state.risk = { kinds: [lo posible aquí], kind, month, ready, done, falseAlarm }
//    kinds sirve para ofrecer la prevención que tiene sentido aquí sin delatar si habrá desastre.
//  - Alertas: algunos avisan antes (volcán: amarilla y naranja; huracán, lluvias, El Niño). La
//    alerta temprana (prevención) hace que avisen también los que llegan de sorpresa (no el terremoto).
//  - startEmergency: el mes del desastre se marcan 5 a 8 sectores afectados. El jugador manda sus
//    cuadrillas (2, +1 con bomberos, +1 si se preparó con la alerta) a los que quiera, con reloj.
//  - resolveEmergency: los sectores sin cuadrilla sufren daños (obras dañadas, víctimas, cultivos,
//    bosque quemado). La aprobación baja según lo que se perdió, pero un desastre nunca termina la
//    partida por sí solo (ni revocatoria ni quiebra ese mes).
//  - Obras dañadas: no producen hasta que se aprueba la reconstrucción (documento 'rebuild').
import { Rng } from './rng.js';
import { tileAt, sectorName } from './map.js';
import { BUILDINGS } from './data/buildings.js';
import { clamp } from './economy.js';
import { biomeOf } from './data/countries.js';

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const near = (map, t, dirs = N8) => dirs.map(([dx, dy]) => tileAt(map, t.x + dx, t.y + dy)).filter(Boolean);
const landOf = (map) => map.tiles.filter((t) => t.terrain !== 'mar' && t.terrain !== 'rio');
const hasSea = (map) => map.tiles.some((t) => t.terrain === 'mar');
const ROCK = ['colina', 'montana', 'paramo', 'volcan'];
const WOOD = ['bosque', 'selva', 'paramo'];

// Cuántas personas hay en el sector (lo que se gana o se pierde atendiéndolo)
export function tileWeight(state, t) {
  if (t.center) return 3;
  if (t.building) return ['hospital', 'escuela', 'barrio'].includes(t.building) ? 3 : 2;
  return 1;
}

// Elige n sectores de la lista de candidatos, prefiriendo los más cercanos a un punto si se da
function pickArea(rng, cands, n, focus = null) {
  const scored = cands.map((t) => [t, (focus ? Math.hypot(t.x - focus.x, t.y - focus.y) : 0) + rng.next() * 2.5]);
  scored.sort((a, b) => a[1] - b[1]);
  return scored.slice(0, n).map(([t]) => t);
}

// guard: la prevención que reduce los daños · warn: meses de aviso (0 = de sorpresa)
// crew: quiénes salen a atender · lost: qué se pierde en un sector sin atender
export const DISASTERS = {
  huracan: {
    name: { es: 'Huracán', en: 'Hurricane' },
    icon: '🌀',
    warn: 1,
    guard: 'diques',
    crew: { es: 'cuadrillas de rescate', en: 'rescue crews' },
    area: (map, rng) => {
      const coast = landOf(map).filter((t) => map.tiles.some((s) => s.terrain === 'mar' && Math.abs(s.x - t.x) + Math.abs(s.y - t.y) <= 3));
      return pickArea(rng, coast.length >= 5 ? coast : landOf(map), rng.int(6, 8), map.tiles.find((t) => t.center));
    },
  },
  tsunami: {
    name: { es: 'Tsunami', en: 'Tsunami' },
    icon: '🌊',
    warn: 0,
    guard: 'alerta',
    crew: { es: 'cuadrillas de rescate', en: 'rescue crews' },
    area: (map, rng) => {
      const shore = landOf(map).filter((t) => map.tiles.some((s) => s.terrain === 'mar' && Math.abs(s.x - t.x) + Math.abs(s.y - t.y) <= 2));
      return pickArea(rng, shore.length >= 5 ? shore : landOf(map), rng.int(5, 7));
    },
  },
  terremoto: {
    name: { es: 'Terremoto', en: 'Earthquake' },
    icon: '🏚️',
    warn: 0,
    guard: 'sismo',
    crew: { es: 'cuadrillas de rescate', en: 'rescue crews' },
    area: (map, rng) => {
      const land = landOf(map);
      const center = map.tiles.filter((t) => t.center);
      const epi = rng.chance(0.6) && center.length ? rng.pick(center) : rng.pick(land);
      return pickArea(rng, land, rng.int(6, 8), epi);
    },
  },
  erupcion: {
    name: { es: 'Erupción volcánica', en: 'Volcanic eruption' },
    icon: '🌋',
    warn: 2,
    guard: 'alerta',
    crew: { es: 'equipos de evacuación', en: 'evacuation teams' },
    area: (map, rng) => {
      const v = map.tiles.find((t) => t.terrain === 'volcan') || rng.pick(landOf(map));
      return pickArea(rng, landOf(map).filter((t) => t !== v), rng.int(5, 7), v);
    },
  },
  inundacion: {
    name: { es: 'Inundación', en: 'Flood' },
    icon: '🌧️',
    warn: 1,
    guard: 'diques',
    crew: { es: 'lanchas de rescate', en: 'rescue boats' },
    area: (map, rng) => {
      const wet = landOf(map).filter((t) => t.terrain === 'pantano' || t.terrain === 'manglar' || near(map, t, N4).some((n) => n.terrain === 'rio'));
      return pickArea(rng, wet.length >= 5 ? wet : landOf(map), rng.int(6, 8), rng.pick(wet.length ? wet : landOf(map)));
    },
  },
  deslizamiento: {
    name: { es: 'Deslizamiento de tierra', en: 'Landslide' },
    icon: '⛰️',
    warn: 0,
    guard: 'sismo',
    crew: { es: 'cuadrillas de rescate', en: 'rescue crews' },
    area: (map, rng) => {
      const slope = landOf(map).filter((t) => ROCK.includes(t.terrain) || near(map, t).some((n) => ROCK.includes(n.terrain)));
      const c = slope.length >= 5 ? slope : landOf(map);
      return pickArea(rng, c.filter((t) => t.terrain !== 'volcan'), rng.int(5, 6), rng.pick(c));
    },
  },
  incendio: {
    name: { es: 'Incendio forestal', en: 'Wildfire' },
    icon: '🔥',
    warn: 1,
    guard: 'bomberos',
    crew: { es: 'bomberos', en: 'firefighters' },
    area: (map, rng) => {
      const fuel = landOf(map).filter((t) => WOOD.includes(t.terrain) || t.terrain === 'desierto' || near(map, t).some((n) => WOOD.includes(n.terrain)));
      const c = fuel.length >= 5 ? fuel : landOf(map);
      return pickArea(rng, c, rng.int(6, 8), rng.pick(c.filter((t) => WOOD.includes(t.terrain))) || rng.pick(c));
    },
  },
  vendaval: {
    name: { es: 'Vendaval', en: 'Windstorm' },
    icon: '🌪️',
    warn: 0,
    guard: 'alerta',
    crew: { es: 'cuadrillas', en: 'crews' },
    area: (map, rng) => {
      // Una franja que cruza el plano
      const vertical = rng.chance(0.5);
      const c = rng.int(2, 9);
      const band = landOf(map).filter((t) => Math.abs((vertical ? t.x : t.y) - c) <= 1);
      return pickArea(rng, band.length >= 5 ? band : landOf(map), rng.int(6, 7));
    },
  },
  sequia: {
    name: { es: 'Sequía', en: 'Drought' },
    icon: '☀️',
    warn: 2,
    guard: 'alerta',
    crew: { es: 'carrotanques de agua', en: 'water tankers' },
    area: (map, rng) => {
      const thirsty = landOf(map).filter((t) => t.center || t.building || t.terrain === 'fertil');
      return pickArea(rng, thirsty.length >= 5 ? thirsty : landOf(map), rng.int(6, 8));
    },
  },
};

// Qué puede pasar en cada tipo de municipio [desastre, peso]
const BY_BIOME = {
  caribe: [['huracan', 5], ['inundacion', 2], ['tsunami', 1]],
  pacifico: [['terremoto', 3], ['tsunami', 2], ['inundacion', 3], ['deslizamiento', 1]],
  andino: [['terremoto', 3], ['deslizamiento', 3], ['inundacion', 2], ['incendio', 1]],
  montana: [['deslizamiento', 3], ['terremoto', 2], ['incendio', 2]],
  llanura: [['inundacion', 4], ['incendio', 3], ['vendaval', 2]],
  arido: [['sequia', 3], ['incendio', 2], ['vendaval', 3]],
};

export const DISASTER_CHANCE = 0.2; // 1 de cada 5 partidas

// Prevención (decretos en data/policies.js): qué desastres atiende cada una
export const PREP = {
  bomberos: ['incendio', 'erupcion', 'terremoto', 'vendaval', 'huracan'],
  alerta: ['tsunami', 'erupcion', 'vendaval', 'sequia', 'huracan', 'inundacion', 'deslizamiento'],
  diques: ['inundacion', 'huracan'],
  sismo: ['terremoto', 'deslizamiento', 'erupcion'],
  seguro: Object.keys(DISASTERS),
};

// v0.6.0: el país puede cambiar los desastres de un tipo de municipio (sin huracanes en España…)
const byBiome = (id) => biomeOf(id)?.risks || BY_BIOME[id] || [];

export function riskKinds(map) {
  if (!map?.biome) return [];
  const list = byBiome(map.biome).map(([k]) => k).filter((k) => k !== 'tsunami' && k !== 'huracan' || hasSea(map));
  if (map.tiles.some((t) => t.terrain === 'volcan')) list.push('erupcion');
  return list;
}

/** Al crear la partida (game.js). Rng propio para no mover el resto del sorteo. */
export function planRisk(map, seed, months) {
  if (!map?.biome) return null;
  const rng = new Rng((seed ^ 0xd15a57e) >>> 0);
  const kinds = riskKinds(map);
  const risk = { kinds, kind: null, month: null, ready: false, done: false, falseAlarm: null };
  const volcano = kinds.includes('erupcion');
  const last = Math.max(5, months - 2);
  if (rng.chance(DISASTER_CHANCE) && kinds.length) {
    const opts = byBiome(map.biome).filter(([k]) => kinds.includes(k));
    if (volcano) opts.push(['erupcion', 6]); // con volcán, lo más probable es que sea él
    risk.kind = rng.weighted(opts);
    risk.month = rng.int(4, last);
  } else if (volcano && rng.chance(0.35)) {
    // El volcán se agita y vuelve a dormirse: alerta amarilla sin erupción
    risk.falseAlarm = rng.int(3, last);
  }
  return risk;
}

/** ¿Cuántos meses antes avisa? (la alerta temprana adelanta los de sorpresa, menos el terremoto) */
export function warnMonths(state) {
  const r = state.risk;
  if (!r?.kind) return 0;
  const w = DISASTERS[r.kind].warn;
  if (w === 0 && state.prep?.alerta && r.kind !== 'terremoto') return 1;
  return w;
}

/** ¿Llega una alerta este mes? Devuelve { kind, stage, false } o null. stage: meses que faltan. */
export function alertThisMonth(state) {
  const r = state.risk;
  if (!r) return null;
  if (r.falseAlarm === state.month) return { kind: 'erupcion', stage: 2, falseAlarm: true };
  if (!r.kind || r.done) return null;
  const left = r.month - state.month;
  if (left >= 1 && left <= warnMonths(state)) return { kind: r.kind, stage: left, falseAlarm: false };
  return null;
}

export function crewsFor(state) {
  return 2 + (state.prep?.bomberos ? 1 : 0) + (state.risk?.ready ? 1 : 0);
}

/** El mes del desastre (game.js → startMonth). */
export function startEmergency(state, rng) {
  const r = state.risk;
  if (!r?.kind || r.done || r.month !== state.month || state.emergency) return null;
  const def = DISASTERS[r.kind];
  const tiles = def.area(state.map, rng).map((t) => ({ x: t.x, y: t.y, w: tileWeight(state, t) }));
  state.emergency = { kind: r.kind, tiles, crews: crewsFor(state), month: state.month };
  return state.emergency;
}

/** Lo que haría alguien sensato: mandar las cuadrillas donde hay más gente. */
export function bestPicks(state) {
  const e = state.emergency;
  if (!e) return [];
  return [...e.tiles].sort((a, b) => b.w - a.w).slice(0, e.crews).map((t) => `${t.x},${t.y}`);
}

/**
 * picks: claves "x,y" de los sectores atendidos. Devuelve el informe:
 * { kind, saved, total, savedW, totalW, damaged: [{type,x,y}], victims, crops, burned, approval, money }
 */
export function resolveEmergency(state, picks, rng) {
  const e = state.emergency;
  if (!e) return null;
  const r = state.risk;
  const def = DISASTERS[e.kind];
  const chosen = new Set((picks || []).slice(0, e.crews));
  const guarded = !!(state.prep?.[def.guard] || r?.ready);
  const out = { kind: e.kind, saved: 0, total: e.tiles.length, savedW: 0, totalW: 0, damaged: [], victims: 0, crops: 0, burned: 0, approval: 0, money: 0 };
  for (const it of e.tiles) {
    const key = `${it.x},${it.y}`;
    out.totalW += it.w;
    if (chosen.has(key)) {
      out.saved++;
      out.savedW += it.w;
      continue;
    }
    const t = tileAt(state.map, it.x, it.y);
    if (!t) continue;
    // Con la prevención adecuada, la mitad de lo que no se atiende se salva sola
    if (guarded && rng.chance(0.5)) continue;
    if (t.center) out.victims += 150;
    const b = state.buildings.find((o) => o.x === t.x && o.y === t.y);
    if (b && !b.damaged) {
      b.damaged = true;
      b.savedMonthly = b.monthly;
      b.monthly = { money: Math.min(0, b.monthly.money || 0) };
      t.damaged = true;
      out.damaged.push({ type: b.type, x: t.x, y: t.y });
    }
    if (t.terrain === 'fertil' && (e.kind === 'inundacion' || e.kind === 'sequia' || e.kind === 'huracan')) out.crops += 2500;
    if (e.kind === 'incendio' && WOOD.includes(t.terrain) && !t.building && !t.center) {
      t.terrain = 'llanura';
      t.logged = true;
      t.burned = true;
      out.burned++;
    }
  }
  const lost = out.totalW ? 1 - out.savedW / out.totalW : 0;
  const soft = state.prep?.alerta ? 0.6 : 1;
  let hit = Math.round(lost * 12 * soft);
  if (lost < 0.45) hit = -2; // buena respuesta: la gente lo reconoce
  // Un desastre nunca termina la partida por sí solo: ni revocatoria ni quiebra este mes
  const floor = Math.min(state.approval, (state.rules.revocation || 0) + 4);
  out.approval = hit < 0 ? -hit : -Math.min(hit, Math.max(0, Math.floor(state.approval - floor)));
  state.approval = clamp(state.approval + out.approval, 0, 100);
  // Lo que se recuerda: damnificados sin atender pesan meses; una buena respuesta se agradece
  // (dura hasta las elecciones: la gente vota acordándose de cómo se atendió la tragedia)
  const mood = lost < 0.45 ? 2 : lost < 0.65 ? 0 : -Math.max(1, Math.round(lost * 4 * soft));
  out.mood = mood;
  out.moodMonths = Math.max(1, (state.maxMonths || 24) - state.month + 1);
  state.modifiers.push({
    stat: 'approval',
    value: mood,
    monthsLeft: out.moodMonths,
    label: mood > 0 ? { es: 'Gratitud por la respuesta a la emergencia', en: 'Gratitude for the emergency response' } : { es: 'Damnificados sin atender', en: 'Disaster victims left without help' },
  });
  state.pop = Math.max(1000, state.pop - out.victims);
  const spend = 4000 + e.tiles.length * 1500 + out.crops;
  out.money = -Math.max(0, Math.min(spend, state.money - (state.rules.bankruptcy || 0) - 10000));
  state.money += out.money;
  if (r) r.done = true;
  state.emergency = null;
  state.lastEmergency = out;
  return out;
}

// Reconstrucción: lo que cuesta dejar como estaban las obras dañadas (el seguro paga 60%)
export function damagedBuildings(state) {
  return (state.buildings || []).filter((b) => b.damaged);
}
export function rebuildCost(state) {
  const raw = damagedBuildings(state).reduce((s, b) => s + Math.round((b.cost || BUILDINGS[b.type].cost) * 0.35), 0);
  return Math.round((raw * (state.prep?.seguro ? 0.4 : 1)) / 1000) * 1000;
}
export function rebuild(state) {
  for (const b of damagedBuildings(state)) {
    b.damaged = false;
    b.monthly = b.savedMonthly || b.monthly;
    delete b.savedMonthly;
    const t = tileAt(state.map, b.x, b.y);
    if (t) t.damaged = false;
  }
}

export const disasterName = (kind, l) => DISASTERS[kind].name[l] || DISASTERS[kind].name.es;
export { sectorName };
