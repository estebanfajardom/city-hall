// Plano del municipio: generación procedural del terreno y dibujo en <canvas>.
import { TERRAIN } from './data/terrain.js';
import { biomeOf } from './data/countries.js';
import { drawIcon } from './icons.js';

export const MAP_W = 12;
export const MAP_H = 12;
const COLS = 'ABCDEFGHIJKLMNOP';

export const sectorName = (x, y) => `${COLS[x]}${y + 1}`;

export function tileAt(map, x, y) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
  return map.tiles[y * map.w + x];
}

const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIR8 = [...DIR4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const around = (map, t, dirs) => dirs.map(([dx, dy]) => tileAt(map, t.x + dx, t.y + dy)).filter(Boolean);

// Lo que una obra "ve" desde su sector: terreno, agua cercana, yacimientos, casco urbano.
export function siteContext(map, tile) {
  const n4 = around(map, tile, DIR4);
  const n8 = around(map, tile, DIR8);
  const coastal = n4.some((t) => t.terrain === 'mar');
  const riverside = n4.some((t) => t.terrain === 'rio');
  const woods = n8.filter((t) => t.terrain === 'bosque' || t.terrain === 'selva');
  return {
    // v0.6: terreno real, tipo de municipio y recursos alrededor
    real: tile.terrain,
    biome: map.biome || null,
    oil: !!tile.oil,
    forestless: woods.length === 0,
    nearJungle: woods.some((t) => t.terrain === 'selva'),
    nearMangrove: n8.some((t) => t.terrain === 'manglar'),
    terrain: tile.terrain,
    coastal,
    riverside,
    waterside: coastal || riverside,
    mineral: !!tile.mineral,
    nearMineral: !!tile.mineral || n8.some((t) => t.mineral),
    nearCenter: n8.some((t) => t.center),
  };
}

export const isBuildable = (t) => !!t && TERRAIN[t.terrain].buildable && !t.center && !t.building;

// ---------------------------------------------------------------------------
// Generación procedural. Cada partida sortea:
//  - por dónde queda el mar (un lado o una esquina) y qué tan recortada es la costa
//    (bahías, penínsulas, islas),
//  - el relieve (ruido + cordilleras en cualquier dirección),
//  - 1 o 2 ríos que nacen en la montaña o entran por un borde y bajan hasta el mar
//    (el segundo a veces desemboca en el primero),
//  - vegas y humedales en las orillas, manglares, bosques según la humedad,
//  - yacimientos y un casco urbano de 2 a 4 sectores junto al agua.
// ---------------------------------------------------------------------------

// Ruido de valor suave (interpolado) con la semilla de la partida.
function valueNoise(rng, cell) {
  const n = 24;
  const g = Array.from({ length: n * n }, () => rng.next());
  const ox = rng.next() * cell;
  const oy = rng.next() * cell;
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = (x + ox) / cell;
    const fy = (y + oy) / cell;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = smooth(fx - ix);
    const ty = smooth(fy - iy);
    const v = (i, j) => g[(j % n) * n + (i % n)];
    const top = v(ix, iy) * (1 - tx) + v(ix + 1, iy) * tx;
    const bot = v(ix, iy + 1) * (1 - tx) + v(ix + 1, iy + 1) * tx;
    return top * (1 - ty) + bot * ty;
  };
}

function fractalNoise(rng) {
  const a = valueNoise(rng, rng.range(4, 6.5));
  const b = valueNoise(rng, rng.range(2, 3));
  const c = valueNoise(rng, 1.3);
  return (x, y) => a(x, y) * 0.6 + b(x, y) * 0.3 + c(x, y) * 0.1;
}

const key = (t) => t.y * 100 + t.x;

// biome (v0.6, data/biomes.js): tipo de municipio. Sin biome = mapa clásico, generado EXACTAMENTE como
// antes (lo usan el tutorial y las pruebas de partidas viejas): no cambie el orden de las llamadas al rng
// en ese camino.
const OUT = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const OPPOSITE = { N: 'S', S: 'N', E: 'W', W: 'E' };

export function generateMap(rng, biome = null) {
  const W = MAP_W;
  const H = MAP_H;
  const P = biome ? biomeOf(biome) : null; // v0.6.0: como se ve en el país de la partida
  const map = { w: W, h: H, tiles: [] };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      map.tiles.push({ x, y, terrain: 'llanura', mineral: false, center: false, building: null });
    }
  }
  const land = () => map.tiles.filter((t) => t.terrain !== 'mar');

  // --- Mar ----------------------------------------------------------------
  // Distancia de cada sector al borde por donde entra el mar.
  const edgeDist = {
    E: (t) => W - 1 - t.x,
    W: (t) => t.x,
    S: (t) => H - 1 - t.y,
    N: (t) => t.y,
  };
  // Sin mar (v0.6): los ríos salen del plano por un borde (sink)
  const hasSea = !P || P.sea >= 1 || (P.sea > 0 && rng.chance(P.sea));
  let sink = null;
  if (!hasSea) sink = rng.pick(['N', 'E', 'S', 'W']);
  if (hasSea) {
  const sides = rng.shuffle(['N', 'E', 'S', 'W']);
  const corner = rng.chance(0.4);
  let seaSides;
  let u;
  if (corner) {
    // Esquina: dos lados vecinos (N/S con E/O)
    const a = rng.pick(['N', 'S']);
    const b = rng.pick(['E', 'W']);
    seaSides = [a, b];
    u = (t) => (edgeDist[a](t) + edgeDist[b](t)) * 0.62;
  } else {
    seaSides = [sides[0]];
    u = edgeDist[sides[0]];
  }
  const depth = corner ? rng.range(3.1, 4.3) : rng.range(2, 3.4);
  const wobble = fractalNoise(rng);
  const amp = rng.range(2, 4.2); // qué tan recortada es la costa
  // Bahía o península: una entrada de mar (o de tierra) en algún punto de la costa
  const feature = rng.weighted([['none', 3], ['bay', 2], ['peninsula', 2]]);
  const along = (t) => (seaSides[0] === 'N' || seaSides[0] === 'S' ? t.x : t.y);
  const fc = rng.range(2.5, W - 3.5);
  const fsize = rng.range(2.5, 4);
  for (const t of map.tiles) {
    let v = u(t) + (wobble(t.x, t.y) - 0.5) * amp;
    const near = Math.max(0, 1 - Math.abs(along(t) - fc) / 1.6);
    if (feature === 'bay') v -= near * fsize;
    if (feature === 'peninsula') v += near * fsize;
    if (v < depth) t.terrain = 'mar';
  }
  // El mar debe tocar su borde: los charcos sueltos tierra adentro se vuelven humedal
  const onSeaEdge = (t) => seaSides.some((sd) => edgeDist[sd](t) === 0);
  const seaSeen = new Set();
  const queue = map.tiles.filter((t) => t.terrain === 'mar' && onSeaEdge(t));
  queue.forEach((t) => seaSeen.add(key(t)));
  while (queue.length) {
    const t = queue.pop();
    for (const n of around(map, t, DIR4)) {
      if (n.terrain === 'mar' && !seaSeen.has(key(n))) {
        seaSeen.add(key(n));
        queue.push(n);
      }
    }
  }
  for (const t of map.tiles) if (t.terrain === 'mar' && !seaSeen.has(key(t))) t.terrain = 'pantano';
  if (seaSeen.size < 10) {
    for (const t of map.tiles) if (u(t) < 1.5) t.terrain = 'mar';
  }
  // A veces, una isla mar adentro
  if (rng.chance(0.35)) {
    const open = map.tiles.filter((t) => t.terrain === 'mar' && around(map, t, DIR8).length === 8 && around(map, t, DIR8).every((n) => n.terrain === 'mar'));
    if (open.length) {
      const isle = rng.pick(open);
      isle.terrain = rng.pick(['colina', 'bosque', 'llanura']);
      const ext = around(map, isle, DIR4).filter((n) => n.terrain === 'mar' && around(map, n, DIR4).every((m) => m === isle || m.terrain === 'mar'));
      if (ext.length && rng.chance(0.5)) rng.pick(ext).terrain = 'llanura';
    }
  }
  } // fin del mar

  // Distancia (en sectores) al mar, para que los ríos sepan hacia dónde bajar
  const D = new Map();
  const bfs = hasSea ? map.tiles.filter((t) => t.terrain === 'mar') : map.tiles.filter((t) => edgeDist[sink](t) === 0);
  bfs.forEach((t) => D.set(key(t), hasSea ? 0 : 1));
  for (let i = 0; i < bfs.length; i++) {
    const t = bfs[i];
    for (const n of around(map, t, DIR4)) {
      if (!D.has(key(n))) {
        D.set(key(n), D.get(key(t)) + 1);
        bfs.push(n);
      }
    }
  }
  const dist = (t) => D.get(key(t)) ?? 99;
  const maxD = Math.max(...map.tiles.map(dist));

  // --- Relieve --------------------------------------------------------------
  const relief = fractalNoise(rng);
  const inland = rng.range(0.15, 0.6); // cuánto pesa "lejos del mar = más alto"
  let ridge = () => 0;
  if (rng.chance(0.6)) {
    // Cordillera: una franja recta en cualquier dirección
    const ang = rng.range(0, Math.PI);
    const far = map.tiles.filter((t) => dist(t) >= Math.max(2, maxD * 0.5));
    const p = far.length ? rng.pick(far) : rng.pick(land());
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const width = rng.range(1.2, 2.4);
    ridge = (t) => Math.max(0, 1 - Math.abs((t.x - p.x) * nx + (t.y - p.y) * ny) / width) * 0.45;
  }
  // Valle andino: el terreno sube a lado y lado de un eje paralelo al río
  let valley = () => 0;
  let axis = null;
  if (P?.valley) {
    const vertical = sink === 'N' || sink === 'S' || !sink;
    axis = { vertical, c: rng.range(4, W - 5) };
    valley = (t) => Math.abs((vertical ? t.x : t.y) - axis.c) * 0.22;
  }
  const elev = new Map();
  for (const t of land()) elev.set(key(t), relief(t.x, t.y) + (dist(t) / maxD) * inland + ridge(t) + valley(t));
  const byElev = land().sort((a, b) => elev.get(key(b)) - elev.get(key(a)));
  const nMont = Math.round(byElev.length * rng.range(...(P ? P.mont : [0.07, 0.15])));
  const nHill = Math.round(byElev.length * rng.range(...(P ? P.hill : [0.1, 0.18])));
  byElev.forEach((t, i) => {
    if (t.terrain === 'pantano') return;
    if (i < nMont && dist(t) > 1) t.terrain = 'montana';
    else if (i < nMont + nHill) t.terrain = 'colina';
  });
  // Páramo: lo más alto de la cordillera (ahí nace el agua)
  if (P?.paramo) {
    const peaks = byElev.filter((t) => t.terrain === 'montana');
    peaks.slice(0, Math.round(peaks.length * P.paramo)).forEach((t) => (t.terrain = 'paramo'));
  }

  // --- Ríos -----------------------------------------------------------------
  const isRiver = (t) => t.terrain === 'rio';
  function carve(src) {
    const path = [src];
    const inPath = new Set([key(src)]);
    let cur = src;
    let dir = null;
    let flat = 0;
    // v0.6: meandros. El río busca una curva (seno) alrededor de la línea que va del nacimiento a la
    // salida más cercana; sin esto, con un borde de salida recto, bajaba en línea recta.
    let wave = null;
    if (P) {
      const outs = map.tiles.filter((t) => dist(t) === 1);
      const o = outs.reduce((a, b) => (Math.hypot(b.x - src.x, b.y - src.y) < Math.hypot(a.x - src.x, a.y - src.y) ? b : a), outs[0] || src);
      const len = Math.hypot(o.x - src.x, o.y - src.y) || 1;
      const down = [(o.x - src.x) / len, (o.y - src.y) / len];
      const phase = rng.range(0, Math.PI * 2);
      const period = rng.range(4, 6.5);
      const amp = rng.range(1.1, 2.2);
      wave = (n) => {
        const rx = n.x - src.x;
        const ry = n.y - src.y;
        const prog = rx * down[0] + ry * down[1];
        const lat = -rx * down[1] + ry * down[0];
        const target = amp * (Math.sin((2 * Math.PI * prog) / period + phase) - Math.sin(phase));
        return Math.abs(lat - target) * 1.25;
      };
    }
    for (let guard = 0; guard < 80; guard++) {
      const nbs = around(map, cur, DIR4);
      if (nbs.some((n) => n.terrain === 'mar')) break; // desembocadura
      if (sink && cur !== src && edgeDist[sink](cur) === 0) break; // sale del plano (municipio sin mar)
      if (cur !== src && nbs.some((n) => isRiver(n))) break; // confluencia con otro río
      const free = nbs.filter((n) => !inPath.has(key(n)) && !isRiver(n));
      const wet = (m) => !!m && (isRiver(m) || inPath.has(key(m)));
      // Nunca un cuadro de 2×2 de agua (se ve como un charco/anillo)
      const block = (n) =>
        [[-1, -1], [0, -1], [-1, 0], [0, 0]].some(([ox, oy]) =>
          [[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dy]) => {
            const m = tileAt(map, n.x + ox + dx, n.y + oy + dy);
            return m === n || wet(m);
          }),
        );
      const tidy = (n) => !around(map, n, DIR4).some((m) => m !== cur && inPath.has(key(m)));
      let cands = free.filter((n) => !block(n) && tidy(n) && (dist(n) < dist(cur) || (dist(n) === dist(cur) && flat < (wave ? 3 : 2))));
      if (!cands.length) cands = free.filter((n) => !block(n) && dist(n) < dist(cur));
      if (!cands.length) return null; // sin salida: se intenta otro cauce
      let best = null;
      let bestScore = Infinity;
      for (const n of cands) {
        const d = [n.x - cur.x, n.y - cur.y];
        const straight = dir && d[0] === dir[0] && d[1] === dir[1] ? -0.3 : 0;
        const edge = n.x === 0 || n.y === 0 || n.x === W - 1 || n.y === H - 1 ? 0.9 : 0; // que no corra pegado al borde
        const score = dist(n) + rng.next() * 1.4 + straight + edge + (n.terrain === 'montana' ? 0.6 : 0) + (wave ? wave(n) : 0);
        if (score < bestScore) {
          bestScore = score;
          best = n;
        }
      }
      flat = dist(best) === dist(cur) ? flat + 1 : 0;
      dir = [best.x - cur.x, best.y - cur.y];
      inPath.add(key(best));
      path.push(best);
      cur = best;
    }
    const end = path[path.length - 1];
    const ok = around(map, end, DIR4).some((n) => n.terrain === 'mar' || (end !== src && isRiver(n))) || (sink && end !== src && edgeDist[sink](end) === 0);
    return ok ? path : null;
  }
  const onBorder = (t) => t.x === 0 || t.y === 0 || t.x === W - 1 || t.y === H - 1;
  const outward = (t) => (t.x === 0 ? [-1, 0] : t.x === W - 1 ? [1, 0] : t.y === 0 ? [0, -1] : [0, 1]);
  const rivers = P ? rng.int(...P.rivers) : rng.weighted([[1, 5], [2, 4]]);
  for (let r = 0; r < rivers; r++) {
    const minD = Math.max(3, Math.floor(maxD * 0.55));
    const farFromRivers = (t) => !map.tiles.some((o) => isRiver(o) && Math.abs(o.x - t.x) + Math.abs(o.y - t.y) < 3);
    const fromBorder = rng.chance(0.5);
    let cands = land().filter(
      (t) => dist(t) >= minD && farFromRivers(t) && !t.center && (fromBorder ? onBorder(t) : t.terrain === 'montana' || t.terrain === 'colina' || t.terrain === 'paramo'),
    );
    // Valle andino: el río principal entra por el borde opuesto, sobre el eje del valle
    if (axis && sink && r === 0) {
      const head = land().filter((t) => edgeDist[OPPOSITE[sink]](t) === 0 && Math.abs((axis.vertical ? t.x : t.y) - axis.c) <= 1.5);
      if (head.length) cands = head;
    }
    if (!cands.length) cands = land().filter((t) => dist(t) >= 3 && farFromRivers(t));
    if (!cands.length) {
      if (r > 0) break;
      cands = [land().reduce((a, b) => (dist(b) > dist(a) ? b : a))];
    }
    let src = null;
    let path = null;
    for (let attempt = 0; attempt < 24 && !path; attempt++) {
      src = rng.pick(cands);
      path = carve(src);
    }
    if (!path || (path.length < 3 && r > 0)) continue;
    for (const t of path) t.terrain = 'rio';
    if (onBorder(src)) src.inflow = outward(src);
    const mouth = path[path.length - 1];
    if (sink && edgeDist[sink](mouth) === 0) mouth.outflow = OUT[sink];
  }

  // --- Orillas, manglares, bosques ------------------------------------------
  for (const t of map.tiles) {
    if (t.terrain !== 'llanura' && t.terrain !== 'bosque') continue;
    const n4 = around(map, t, DIR4);
    if (n4.some(isRiver)) {
      const r = rng.next();
      if (r < (dist(t) <= 2 && hasSea ? 0.45 : P ? P.wet : 0.25)) t.terrain = 'pantano';
      else if (r < 0.78) t.terrain = 'fertil';
    } else if (n4.some((n) => n.terrain === 'mar') && rng.chance(0.18)) {
      t.terrain = 'pantano';
    }
  }
  const moist = fractalNoise(rng);
  const greens = map.tiles.filter((t) => t.terrain === 'llanura' || t.terrain === 'colina');
  greens.sort((a, b) => moist(b.x, b.y) - moist(a.x, a.y));
  const nForest = Math.round(greens.length * rng.range(...(P ? P.forest : [0.1, 0.22])));
  greens.slice(0, nForest).forEach((t) => (t.terrain = P?.jungle ? 'selva' : 'bosque'));
  const plainsLeft = map.tiles.filter((t) => t.terrain === 'llanura');
  plainsLeft.sort((a, b) => moist(a.x, a.y) - moist(b.x, b.y)); // lo más húmedo que no es bosque
  plainsLeft.slice(plainsLeft.length - Math.round(plainsLeft.length * rng.range(0, 0.08))).forEach((t) => (t.terrain = 'fertil'));

  // --- Terrenos propios del tipo de municipio (v0.6) ----------------------------
  if (P) {
    const byWater = (t) => around(map, t, DIR8).some(isRiver);
    for (const t of map.tiles) {
      const sea4 = around(map, t, DIR4).some((n) => n.terrain === 'mar');
      if (P.beach && sea4 && (t.terrain === 'llanura' || t.terrain === 'fertil') && rng.chance(P.beach)) t.terrain = 'playa';
      else if (P.mangrove && t.terrain === 'pantano' && dist(t) <= 2 && hasSea && rng.chance(P.mangrove)) t.terrain = 'manglar';
      else if (P.desert && !byWater(t) && (t.terrain === 'llanura' || t.terrain === 'fertil') && rng.chance(P.desert)) t.terrain = 'desierto';
    }
    // Volcán: en lo alto, lejos de los ríos y del borde
    if (P.volcano && rng.chance(P.volcano)) {
      const high = byElev.filter((t) => ['montana', 'paramo', 'colina'].includes(t.terrain) && !onBorder(t) && !around(map, t, DIR8).some(isRiver));
      if (high.length) {
        const v = high[0];
        v.terrain = 'volcan';
        map.volcano = { x: v.x, y: v.y };
      }
    }
  }

  // --- Yacimientos ----------------------------------------------------------
  let rocky = rng.shuffle(map.tiles.filter((t) => t.terrain === 'montana' || t.terrain === 'colina'));
  if (rocky.length < 2) {
    const plains = rng.shuffle(map.tiles.filter((t) => t.terrain === 'llanura' || t.terrain === 'bosque'));
    plains.slice(0, 2).forEach((t) => (t.terrain = 'colina'));
    rocky = rocky.concat(plains.slice(0, 2));
  }
  rocky.slice(0, rng.int(3, 5)).forEach((t) => (t.mineral = true));

  // --- Casco urbano: tierra plana junto al agua, lejos del borde ----------------
  const flat = (t) => t.terrain === 'llanura' || t.terrain === 'fertil';
  const inner = (t) => t.x > 0 && t.y > 0 && t.x < W - 1 && t.y < H - 1;
  const byRiver = (t) => around(map, t, DIR4).some(isRiver);
  const byCoast = (t) => dist(t) <= 2;
  let cands = map.tiles.filter((t) => flat(t) && inner(t) && byRiver(t));
  if (!cands.length || rng.chance(0.25)) cands = cands.concat(map.tiles.filter((t) => flat(t) && inner(t) && byCoast(t)));
  if (!cands.length) cands = map.tiles.filter((t) => flat(t) && inner(t));
  if (!cands.length) cands = map.tiles.filter((t) => TERRAIN[t.terrain].buildable && t.terrain !== 'pantano');
  const seed = rng.pick(cands);
  if (!flat(seed)) seed.terrain = 'llanura';
  seed.center = true;
  const town = [seed];
  const size = rng.int(2, 4);
  for (let i = 1; i < size; i++) {
    let grow = town.flatMap((c) => around(map, c, DIR4)).filter((n) => !n.center && flat(n));
    if (!grow.length) grow = town.flatMap((c) => around(map, c, DIR4)).filter((n) => !n.center && ['bosque', 'colina'].includes(n.terrain));
    if (!grow.length) break;
    const n = rng.pick(grow);
    if (!flat(n)) n.terrain = 'llanura'; // el pueblo ya taló o aplanó ese sector
    n.center = true;
    town.push(n);
  }

  if (P) {
    // Crudo bajo la llanura (pozo petrolero)
    if (P.oil) {
      const n = rng.int(...P.oil);
      const oily = rng.shuffle(map.tiles.filter((t) => ['llanura', 'pantano', 'desierto', 'fertil'].includes(t.terrain) && !t.center));
      oily.slice(0, n).forEach((t) => (t.oil = true));
    }
    map.biome = biome;
  }
  return map;
}

// ---------------------------------------------------------------------------
// Dibujo estilo plano de archivo: tinta sobre papel.
// Cada sector se dibuja en un cuadro de B×B unidades y se escala al tamaño real
// (el plano puede tener distinto número de sectores).
// ---------------------------------------------------------------------------
const L = 400; // tamaño lógico del lienzo
const M = 22; // margen para etiquetas
const B = 46; // unidades de dibujo de un sector (se escala a su tamaño real)
const tileSize = (map) => (L - M - 8) / Math.max(map.w, map.h);

// Pseudoaleatorio estable por sector (para que el dibujo no "tiemble" al redibujar)
function hash(x, y, i) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(i + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function line(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a, b);
  ctx.lineTo(c, d);
  ctx.stroke();
}

function wave(ctx, x, y, w) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w / 4, y - 3, x + w / 2, y);
  ctx.quadraticCurveTo(x + (3 * w) / 4, y + 3, x + w, y);
  ctx.stroke();
}

function peak(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx - s, cy + s * 0.5);
  ctx.lineTo(cx, cy - s * 0.7);
  ctx.lineTo(cx + s, cy + s * 0.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(120,95,70,.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,25,.8)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.3, cy - s * 0.25);
  ctx.lineTo(cx, cy - s * 0.7);
  ctx.lineTo(cx + s * 0.3, cy - s * 0.25);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fill();
}

function tree(ctx, cx, cy, s) {
  ctx.strokeStyle = 'rgba(70,50,30,.8)';
  ctx.lineWidth = 1;
  line(ctx, cx, cy + s, cx, cy + s + 3);
  ctx.beginPath();
  ctx.arc(cx, cy, s, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(60,95,50,.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(35,55,30,.8)';
  ctx.stroke();
}

// Coordenadas locales: el sector ocupa 0..B
function drawRiver(ctx, map, t) {
  const c = B / 2;
  const ends = [];
  for (const [dx, dy] of DIR4) {
    const n = tileAt(map, t.x + dx, t.y + dy);
    if (n && (n.terrain === 'rio' || n.terrain === 'mar')) ends.push([c + (dx * B) / 2, c + (dy * B) / 2]);
  }
  if (t.inflow) ends.push([c + (t.inflow[0] * B) / 2, c + (t.inflow[1] * B) / 2]); // entra desde fuera del plano
  if (t.outflow) ends.push([c + (t.outflow[0] * B) / 2, c + (t.outflow[1] * B) / 2]); // sale del plano (sin mar)
  ctx.strokeStyle = '#7eaabb';
  ctx.lineWidth = B * 0.42;
  for (const [ex, ey] of ends) line(ctx, c, c, ex, ey);
  ctx.beginPath();
  ctx.arc(c, c, B * 0.21, 0, Math.PI * 2);
  ctx.fillStyle = '#7eaabb';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.4)';
  ctx.lineWidth = 1;
  for (const [ex, ey] of ends) line(ctx, c, c, ex, ey);
  if (ends.length === 1) {
    // Nacimiento en la montaña
    ctx.beginPath();
    ctx.arc(c, c, B * 0.12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(40,80,100,.6)';
    ctx.stroke();
  }
}

function drawTile(ctx, map, t, x, y, ts) {
  ctx.fillStyle = TERRAIN[t.terrain].color;
  ctx.fillRect(x, y, ts + 0.6, ts + 0.6);
  ctx.fillStyle = `rgba(90,60,25,${(0.03 + hash(t.x, t.y, 1) * 0.07).toFixed(3)})`;
  ctx.fillRect(x, y, ts + 0.6, ts + 0.6);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, ts, ts);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(ts / B, ts / B);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = (i) => hash(t.x, t.y, i);

  switch (t.terrain) {
    case 'mar':
      ctx.strokeStyle = 'rgba(35,70,90,.45)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 4; i++) wave(ctx, 4 + r(i + 10) * 12, 8 + i * 10, 20);
      break;
    case 'rio':
      drawRiver(ctx, map, t);
      break;
    case 'montana':
      for (let i = 0; i < 3; i++) peak(ctx, 10 + i * 13 + r(i) * 4, 28 - (i % 2) * 10 + r(i + 5) * 4, 10 + r(i + 9) * 4);
      break;
    case 'colina':
      ctx.strokeStyle = 'rgba(90,60,30,.6)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(10 + r(i) * 26, 20 + i * 11, 8, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      break;
    case 'bosque':
      for (let i = 0; i < 7; i++) tree(ctx, 6 + r(i) * (B - 12), 6 + r(i + 20) * (B - 16), 4 + r(i + 40) * 2);
      break;
    case 'pantano':
      ctx.strokeStyle = 'rgba(50,85,95,.55)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const px = 6 + r(i) * (B - 20);
        line(ctx, px, 8 + i * 10, px + 12, 8 + i * 10);
      }
      ctx.strokeStyle = 'rgba(60,80,30,.7)';
      for (let i = 0; i < 4; i++) {
        const px = 8 + r(i + 30) * (B - 16);
        const py = 12 + r(i + 50) * (B - 18);
        line(ctx, px, py, px - 3, py - 6);
        line(ctx, px, py, px, py - 7);
        line(ctx, px, py, px + 3, py - 6);
      }
      break;
    case 'fertil':
      ctx.strokeStyle = 'rgba(95,110,40,.45)';
      ctx.lineWidth = 1;
      for (let i = -B; i < B; i += 7) line(ctx, i, B, i + B, 0);
      break;
    case 'llanura':
      ctx.fillStyle = 'rgba(110,90,50,.35)';
      for (let i = 0; i < 6; i++) ctx.fillRect(4 + r(i) * (B - 8), 4 + r(i + 11) * (B - 8), 1.6, 1.6);
      if (t.logged) {
        // Tocones de lo que se taló
        ctx.fillStyle = 'rgba(95,65,35,.75)';
        for (let i = 0; i < 4; i++) ctx.fillRect(8 + r(i + 70) * (B - 16), 10 + r(i + 80) * (B - 18), 3, 2.2);
      }
      break;
    // v0.6
    case 'playa':
      ctx.fillStyle = 'rgba(150,120,70,.4)';
      for (let i = 0; i < 14; i++) ctx.fillRect(3 + r(i) * (B - 6), 3 + r(i + 17) * (B - 6), 1.3, 1.3);
      ctx.strokeStyle = 'rgba(120,90,60,.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.arc(10 + r(i + 30) * 26, 14 + r(i + 33) * 22, 2.2, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      // Palmera de coco: lo que distingue la playa de la llanura y del desierto
      {
        const px = B * (0.45 + r(40) * 0.2);
        const base = B - 7;
        const top = 13 + r(41) * 4;
        const lean = (r(42) - 0.5) * 10;
        ctx.strokeStyle = '#7a5a3a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, base);
        ctx.quadraticCurveTo(px + lean * 0.2, (base + top) / 2, px + lean, top);
        ctx.stroke();
        ctx.strokeStyle = '#4f7a3a';
        ctx.lineWidth = 2;
        for (const [dx, dy] of [[-8, 3], [8, 3], [-6, -4], [6, -4], [0, -6]]) {
          ctx.beginPath();
          ctx.moveTo(px + lean, top);
          ctx.quadraticCurveTo(px + lean + dx * 0.5, top + dy - 3, px + lean + dx, top + dy + 2);
          ctx.stroke();
        }
      }
      break;
    case 'manglar':
      ctx.strokeStyle = 'rgba(50,85,95,.5)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 3; i++) line(ctx, 4 + r(i) * 20, 38 - i * 11, 18 + r(i) * 20, 38 - i * 11);
      for (let i = 0; i < 4; i++) {
        const cx = 8 + r(i + 20) * (B - 16);
        const cy = 10 + r(i + 40) * (B - 22);
        ctx.strokeStyle = 'rgba(70,55,35,.75)';
        line(ctx, cx - 3, cy + 9, cx, cy + 3);
        line(ctx, cx + 3, cy + 9, cx, cy + 3);
        tree(ctx, cx, cy, 3.4);
      }
      break;
    case 'selva':
      for (let i = 0; i < 12; i++) {
        const cx = 4 + r(i) * (B - 8);
        const cy = 4 + r(i + 20) * (B - 10);
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5 + r(i + 40) * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 ? 'rgba(45,85,45,.85)' : 'rgba(70,110,55,.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(25,50,25,.7)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      break;
    case 'paramo':
      // Frailejones
      for (let i = 0; i < 6; i++) {
        const cx = 6 + r(i) * (B - 12);
        const cy = 14 + r(i + 20) * (B - 22);
        ctx.strokeStyle = 'rgba(90,75,55,.8)';
        ctx.lineWidth = 1.4;
        line(ctx, cx, cy, cx, cy + 9);
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(150,160,120,.9)';
        ctx.fill();
      }
      break;
    case 'desierto':
      ctx.strokeStyle = 'rgba(150,115,60,.55)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(8 + r(i) * 26, 18 + i * 11, 9, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      if (r(9) < 0.55) {
        // Cardón
        const cx = 10 + r(12) * 26;
        ctx.strokeStyle = 'rgba(60,95,50,.9)';
        ctx.lineWidth = 2.4;
        line(ctx, cx, 40, cx, 26);
        ctx.lineWidth = 1.8;
        line(ctx, cx - 4, 33, cx - 4, 29);
        line(ctx, cx - 4, 33, cx, 33);
        line(ctx, cx + 4, 31, cx + 4, 27);
        line(ctx, cx + 4, 31, cx, 31);
      }
      break;
    case 'volcan':
      ctx.beginPath();
      ctx.moveTo(4, 40);
      ctx.lineTo(18, 14);
      ctx.lineTo(28, 14);
      ctx.lineTo(42, 40);
      ctx.closePath();
      ctx.fillStyle = 'rgba(110,85,70,.75)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(50,30,20,.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(23, 14, 5, 1.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(60,35,25,.9)';
      ctx.fill();
      ctx.fillStyle = 'rgba(120,115,110,.45)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(22 + i * 3 + r(i) * 2, 9 - i * 3, 3 + i, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
  ctx.restore();
}

function drawDetails(ctx, t, x, y, ts, iconOf) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(ts / B, ts / B);
  if (t.mineral) {
    const cx = B - 9;
    const cy = 9;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fillStyle = '#8a2d1c';
    ctx.fill();
    ctx.strokeStyle = '#3a140b';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (t.oil) {
    // Gota de crudo (v0.6), con borde claro para que se vea sobre cualquier terreno
    const cx = B - 13;
    const cy = 16;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.bezierCurveTo(cx + 3, cy - 6, cx + 9, cy, cx + 8, cy + 4);
    ctx.bezierCurveTo(cx + 7, cy + 11, cx - 7, cy + 11, cx - 8, cy + 4);
    ctx.bezierCurveTo(cx - 9, cy, cx - 3, cy - 6, cx, cy - 12);
    ctx.fillStyle = '#1d1a17';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,250,235,.85)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fillRect(cx - 4, cy + 1, 2, 4);
  }
  if (t.center) {
    for (let i = 0; i < 4; i++) {
      const hx = 9 + (i % 2) * 16 + hash(t.x, t.y, i + 60) * 3;
      const hy = 15 + Math.floor(i / 2) * 16;
      ctx.fillStyle = '#f4ecd8';
      ctx.fillRect(hx, hy, 11, 8);
      ctx.strokeStyle = '#4a3220';
      ctx.lineWidth = 1;
      ctx.strokeRect(hx, hy, 11, 8);
      ctx.beginPath();
      ctx.moveTo(hx - 1.5, hy);
      ctx.lineTo(hx + 5.5, hy - 6);
      ctx.lineTo(hx + 12.5, hy);
      ctx.closePath();
      ctx.fillStyle = '#a5482c';
      ctx.fill();
      ctx.stroke();
    }
  }
  if (t.building) {
    const c = B / 2;
    ctx.beginPath();
    ctx.arc(c, c, B * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = t.underConstruction ? 'rgba(255,236,170,.94)' : 'rgba(252,248,236,.94)';
    ctx.fill();
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `${Math.round(B * 0.42)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    // Íconos propios (v0.7); el emoji queda de respaldo
    const name = t.underConstruction ? 'barrier' : `b_${t.building}`;
    if (!drawIcon(ctx, name, c, c, B * 0.56)) ctx.fillText(t.underConstruction ? '🚧' : iconOf(t.building), c, c + 1);
  }
  ctx.restore();
}

function inkCircle(ctx, cx, cy, r) {
  ctx.strokeStyle = 'rgba(170,30,25,.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.88, -0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, cy - 1, r * 1.04, r * 0.9, -0.15, 0.3, Math.PI * 1.9);
  ctx.stroke();
}

/**
 * opts: { hover: tile|null, highlight: {x,y}|null, pickMode: bool, iconOf: (typeId) => emoji }
 */
export function drawMap(canvas, map, opts = {}) {
  const iconOf = opts.iconOf || (() => '■');
  const TS = tileSize(map);
  const dpr = window.devicePixelRatio || 1;
  const px = Math.round(L * dpr);
  if (canvas.width !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#efe3c4';
  ctx.fillRect(0, 0, L, L);

  for (const t of map.tiles) drawTile(ctx, map, t, M + t.x * TS, M + t.y * TS, TS);
  for (const t of map.tiles) drawDetails(ctx, t, M + t.x * TS, M + t.y * TS, TS, iconOf);

  // Cuadrícula
  ctx.strokeStyle = 'rgba(70,45,20,.24)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  for (let i = 1; i < map.w; i++) line(ctx, M + i * TS, M, M + i * TS, M + map.h * TS);
  for (let j = 1; j < map.h; j++) line(ctx, M, M + j * TS, M + map.w * TS, M + j * TS);
  ctx.setLineDash([]);

  // Marco
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 2;
  ctx.strokeRect(M, M, map.w * TS, map.h * TS);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(M - 4, M - 4, map.w * TS + 8, map.h * TS + 8);

  // Etiquetas
  ctx.fillStyle = '#4a3220';
  ctx.font = `bold ${map.w > 10 ? 11 : 12}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < map.w; i++) ctx.fillText(COLS[i], M + i * TS + TS / 2, 9);
  for (let j = 0; j < map.h; j++) ctx.fillText(String(j + 1), 9, M + j * TS + TS / 2);

  // Superposiciones
  if (opts.pickMode) {
    ctx.fillStyle = 'rgba(40,25,10,.38)';
    for (const t of map.tiles) if (!isBuildable(t)) ctx.fillRect(M + t.x * TS, M + t.y * TS, TS, TS);
  }
  if (opts.highlight) {
    inkCircle(ctx, M + opts.highlight.x * TS + TS / 2, M + opts.highlight.y * TS + TS / 2, TS * 0.62);
  }
  if (opts.hover) {
    ctx.strokeStyle = '#1d120a';
    ctx.lineWidth = 2;
    ctx.strokeRect(M + opts.hover.x * TS + 1, M + opts.hover.y * TS + 1, TS - 2, TS - 2);
  }
}

/** Dónde queda un sector en el lienzo, en unidades lógicas (para dibujar encima: v0.7). */
export function tileBox(map, x, y) {
  const TS = tileSize(map);
  return { x: M + x * TS, y: M + y * TS, s: TS };
}

export function eventToTile(canvas, map, e) {
  const TS = tileSize(map);
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * L;
  const py = ((e.clientY - rect.top) / rect.height) * L;
  return tileAt(map, Math.floor((px - M) / TS), Math.floor((py - M) / TS));
}
