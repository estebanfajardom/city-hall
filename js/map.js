// Plano del municipio: generación procedural del terreno y dibujo en <canvas>.
import { TERRAIN } from './data/terrain.js';

export const MAP_W = 8;
export const MAP_H = 8;
const COLS = 'ABCDEFGH';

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
  return {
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
// Generación: cordillera al occidente, mar al oriente, un río que baja de la
// montaña al mar, vegas y humedales en sus orillas, bosques y yacimientos.
// ---------------------------------------------------------------------------
export function generateMap(rng) {
  const map = { w: MAP_W, h: MAP_H, tiles: [] };
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      map.tiles.push({ x, y, terrain: 'llanura', mineral: false, center: false, building: null });
    }
  }
  const set = (x, y, terrain) => {
    const t = tileAt(map, x, y);
    if (t) t.terrain = terrain;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Costa
  let cx = rng.int(5, 6);
  for (let y = 0; y < MAP_H; y++) {
    if (y > 0) cx = clamp(cx + rng.int(-1, 1), 5, 7);
    for (let x = cx; x < MAP_W; x++) set(x, y, 'mar');
  }

  // Cordillera
  let mx = rng.int(1, 2);
  for (let y = 0; y < MAP_H; y++) {
    if (y > 0) mx = clamp(mx + rng.int(-1, 1), 0, 2);
    for (let x = 0; x < mx; x++) set(x, y, 'montana');
    if (rng.chance(0.7)) set(mx, y, 'colina');
  }

  // Río: nace en el borde occidental y baja en escalera hacia el mar.
  // Siempre se desvía hacia el mismo lado (vdir) para que nunca se devuelva
  // y no queden tramos de río pegados que no son parte del cauce.
  let ry = rng.int(2, 5);
  const vdir = ry <= 3 ? 1 : -1;
  let x = 0;
  let lastVertical = false;
  for (let guard = 0; guard < 40 && x < MAP_W; guard++) {
    const t = tileAt(map, x, ry);
    if (t.terrain === 'mar') break;
    t.terrain = 'rio';
    if (!lastVertical && x > 0 && rng.chance(0.35)) {
      const ny = ry + vdir;
      const nt = tileAt(map, x, ny);
      if (ny >= 1 && ny <= MAP_H - 2 && nt && nt.terrain !== 'mar') {
        ry = ny;
        lastVertical = true;
        continue;
      }
    }
    lastVertical = false;
    x++;
  }

  // Orillas: vegas fértiles y humedales
  for (const t of map.tiles) {
    if (t.terrain !== 'llanura') continue;
    const n4 = around(map, t, DIR4);
    if (n4.some((n) => n.terrain === 'rio')) {
      const r = rng.next();
      if (r < 0.35) t.terrain = 'pantano';
      else if (r < 0.8) t.terrain = 'fertil';
    } else if (n4.some((n) => n.terrain === 'mar') && rng.chance(0.2)) {
      t.terrain = 'pantano';
    }
  }

  // Bosques
  for (let i = 0; i < 2; i++) {
    const plains = map.tiles.filter((t) => t.terrain === 'llanura');
    if (!plains.length) break;
    const seed = rng.pick(plains);
    seed.terrain = 'bosque';
    for (const n of around(map, seed, DIR4)) {
      if (n.terrain === 'llanura' && rng.chance(0.5)) n.terrain = 'bosque';
    }
  }

  // Yacimientos minerales
  let rocky = rng.shuffle(map.tiles.filter((t) => t.terrain === 'montana' || t.terrain === 'colina'));
  if (!rocky.length) {
    const plains = map.tiles.filter((t) => t.terrain === 'llanura');
    if (plains.length) {
      const t = rng.pick(plains);
      t.terrain = 'colina';
      rocky = [t];
    }
  }
  rocky.slice(0, rng.int(2, 3)).forEach((t) => (t.mineral = true));

  // Casco urbano: junto al río, en tierra plana
  const flat = (t) => t.terrain === 'llanura' || t.terrain === 'fertil';
  let cands = map.tiles.filter(
    (t) => flat(t) && t.x >= 2 && t.x <= 5 && around(map, t, DIR4).some((n) => n.terrain === 'rio'),
  );
  if (!cands.length) cands = map.tiles.filter(flat);
  if (!cands.length) cands = map.tiles.filter((t) => TERRAIN[t.terrain].buildable);
  const c = rng.pick(cands);
  c.center = true;
  const nb = around(map, c, DIR4).filter(flat);
  if (nb.length) rng.pick(nb).center = true;

  return map;
}

// ---------------------------------------------------------------------------
// Dibujo estilo plano de archivo: tinta sobre papel.
// ---------------------------------------------------------------------------
const L = 400; // tamaño lógico del lienzo
const M = 22; // margen para etiquetas
const TS = (L - M - 8) / MAP_W; // tamaño de cada sector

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

function drawRiver(ctx, map, t, x, y) {
  const cx = x + TS / 2;
  const cy = y + TS / 2;
  const ends = [];
  for (const [dx, dy] of DIR4) {
    const n = tileAt(map, t.x + dx, t.y + dy);
    if (n && (n.terrain === 'rio' || n.terrain === 'mar')) ends.push([cx + (dx * TS) / 2, cy + (dy * TS) / 2]);
  }
  if (t.x === 0) ends.push([x, cy]); // nacimiento en la cordillera
  ctx.strokeStyle = '#7eaabb';
  ctx.lineWidth = TS * 0.42;
  for (const [ex, ey] of ends) line(ctx, cx, cy, ex, ey);
  ctx.beginPath();
  ctx.arc(cx, cy, TS * 0.21, 0, Math.PI * 2);
  ctx.fillStyle = '#7eaabb';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.4)';
  ctx.lineWidth = 1;
  for (const [ex, ey] of ends) line(ctx, cx, cy, ex, ey);
}

function drawTile(ctx, map, t, x, y) {
  ctx.fillStyle = TERRAIN[t.terrain].color;
  ctx.fillRect(x, y, TS + 0.6, TS + 0.6);
  ctx.fillStyle = `rgba(90,60,25,${(0.03 + hash(t.x, t.y, 1) * 0.07).toFixed(3)})`;
  ctx.fillRect(x, y, TS + 0.6, TS + 0.6);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, TS, TS);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = (i) => hash(t.x, t.y, i);

  switch (t.terrain) {
    case 'mar':
      ctx.strokeStyle = 'rgba(35,70,90,.45)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 4; i++) wave(ctx, x + 4 + r(i + 10) * 12, y + 8 + i * 10, 20);
      break;
    case 'rio':
      drawRiver(ctx, map, t, x, y);
      break;
    case 'montana':
      for (let i = 0; i < 3; i++) {
        peak(ctx, x + 10 + i * 13 + r(i) * 4, y + 28 - (i % 2) * 10 + r(i + 5) * 4, 10 + r(i + 9) * 4);
      }
      break;
    case 'colina':
      ctx.strokeStyle = 'rgba(90,60,30,.6)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x + 10 + r(i) * 26, y + 20 + i * 11, 8, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      break;
    case 'bosque':
      for (let i = 0; i < 7; i++) tree(ctx, x + 6 + r(i) * (TS - 12), y + 6 + r(i + 20) * (TS - 16), 4 + r(i + 40) * 2);
      break;
    case 'pantano':
      ctx.strokeStyle = 'rgba(50,85,95,.55)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const px = x + 6 + r(i) * (TS - 20);
        line(ctx, px, y + 8 + i * 10, px + 12, y + 8 + i * 10);
      }
      ctx.strokeStyle = 'rgba(60,80,30,.7)';
      for (let i = 0; i < 4; i++) {
        const px = x + 8 + r(i + 30) * (TS - 16);
        const py = y + 12 + r(i + 50) * (TS - 18);
        line(ctx, px, py, px - 3, py - 6);
        line(ctx, px, py, px, py - 7);
        line(ctx, px, py, px + 3, py - 6);
      }
      break;
    case 'fertil':
      ctx.strokeStyle = 'rgba(95,110,40,.45)';
      ctx.lineWidth = 1;
      for (let i = -TS; i < TS; i += 7) line(ctx, x + i, y + TS, x + i + TS, y);
      break;
    case 'llanura':
      ctx.fillStyle = 'rgba(110,90,50,.35)';
      for (let i = 0; i < 6; i++) ctx.fillRect(x + 4 + r(i) * (TS - 8), y + 4 + r(i + 11) * (TS - 8), 1.6, 1.6);
      break;
  }
  ctx.restore();
}

function drawDetails(ctx, t, x, y, iconOf) {
  if (t.mineral) {
    const cx = x + TS - 9;
    const cy = y + 9;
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
  if (t.center) {
    for (let i = 0; i < 4; i++) {
      const hx = x + 9 + (i % 2) * 16 + hash(t.x, t.y, i + 60) * 3;
      const hy = y + 15 + Math.floor(i / 2) * 16;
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
    const cx = x + TS / 2;
    const cy = y + TS / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, TS * 0.33, 0, Math.PI * 2);
    ctx.fillStyle = t.underConstruction ? 'rgba(255,236,170,.94)' : 'rgba(252,248,236,.94)';
    ctx.fill();
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `${Math.round(TS * 0.36)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(t.underConstruction ? '🚧' : iconOf(t.building), cx, cy + 1);
  }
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

  for (const t of map.tiles) drawTile(ctx, map, t, M + t.x * TS, M + t.y * TS);
  for (const t of map.tiles) drawDetails(ctx, t, M + t.x * TS, M + t.y * TS, iconOf);

  // Cuadrícula
  ctx.strokeStyle = 'rgba(70,45,20,.28)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  for (let i = 1; i < MAP_W; i++) line(ctx, M + i * TS, M, M + i * TS, M + MAP_H * TS);
  for (let j = 1; j < MAP_H; j++) line(ctx, M, M + j * TS, M + MAP_W * TS, M + j * TS);
  ctx.setLineDash([]);

  // Marco
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 2;
  ctx.strokeRect(M, M, MAP_W * TS, MAP_H * TS);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(M - 4, M - 4, MAP_W * TS + 8, MAP_H * TS + 8);

  // Etiquetas
  ctx.fillStyle = '#4a3220';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < MAP_W; i++) ctx.fillText(COLS[i], M + i * TS + TS / 2, 9);
  for (let j = 0; j < MAP_H; j++) ctx.fillText(String(j + 1), 9, M + j * TS + TS / 2);

  // Superposiciones
  if (opts.pickMode) {
    ctx.fillStyle = 'rgba(40,25,10,.38)';
    for (const t of map.tiles) if (!isBuildable(t)) ctx.fillRect(M + t.x * TS, M + t.y * TS, TS, TS);
  }
  if (opts.highlight) {
    inkCircle(ctx, M + opts.highlight.x * TS + TS / 2, M + opts.highlight.y * TS + TS / 2, TS * 0.6);
  }
  if (opts.hover) {
    ctx.strokeStyle = '#1d120a';
    ctx.lineWidth = 2;
    ctx.strokeRect(M + opts.hover.x * TS + 1, M + opts.hover.y * TS + 1, TS - 2, TS - 2);
  }
}

export function eventToTile(canvas, map, e) {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * L;
  const py = ((e.clientY - rect.top) / rect.height) * L;
  return tileAt(map, Math.floor((px - M) / TS), Math.floor((py - M) / TS));
}
