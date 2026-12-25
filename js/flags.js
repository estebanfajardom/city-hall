// Banderas (v0.6.0). La del municipio la diseña el jugador al crear la partida (colores y diseño) y
// se ve en el despacho, en la cinta de las inauguraciones, en la banda de la posesión y en la cinta de
// la condecoración. También están las banderas de los países del selector (simplificadas).
// Todo es SVG en texto, sin DOM: se puede probar en Node.
import { crestSVG } from './crest.js';

/** Paleta curada: colores que se leen bien sobre el papel y entre sí. */
export const PALETTE = [
  { id: 'rojo', c: '#b8312f', name: { es: 'Rojo', en: 'Red' } },
  { id: 'vino', c: '#7a1f2b', name: { es: 'Vinotinto', en: 'Burgundy' } },
  { id: 'naranja', c: '#d9822b', name: { es: 'Naranja', en: 'Orange' } },
  { id: 'amarillo', c: '#e7c43a', name: { es: 'Amarillo', en: 'Yellow' } },
  { id: 'verde', c: '#2f7a3d', name: { es: 'Verde', en: 'Green' } },
  { id: 'monte', c: '#1f4d2e', name: { es: 'Verde oscuro', en: 'Dark green' } },
  { id: 'celeste', c: '#6fa8dc', name: { es: 'Celeste', en: 'Sky blue' } },
  { id: 'azul', c: '#1f4a9a', name: { es: 'Azul', en: 'Blue' } },
  { id: 'marino', c: '#1c2e5a', name: { es: 'Azul oscuro', en: 'Navy' } },
  { id: 'morado', c: '#5b3a64', name: { es: 'Morado', en: 'Purple' } },
  { id: 'blanco', c: '#f3efe4', name: { es: 'Blanco', en: 'White' } },
  { id: 'negro', c: '#26221e', name: { es: 'Negro', en: 'Black' } },
];
const LIGHT = new Set(['#f3efe4', '#e7c43a', '#6fa8dc', '#d9822b']);
export const isLight = (c) => LIGHT.has(c);

/**
 * Diseños de la bandera. Cada uno funciona con 2 o 3 colores (c[0], c[1] y, si hay, c[2]) y dice
 * dónde va el escudo si el jugador lo pone (centro x, y y alto, en la bandera de 300×200).
 * 'crest' es de las partidas de antes de que el escudo fuera aparte: se lee como horizontal + escudo.
 */
const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const P = (pts, c) => `<polygon points="${pts}" fill="${c}"/>`;
const bandsH = (cols, weights = cols.map(() => 1)) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let y = 0;
  return cols
    .map((c, i) => {
      const h = (200 * weights[i]) / total;
      const r = R(0, y.toFixed(2), 300, (h + 0.5).toFixed(2), c);
      y += h;
      return r;
    })
    .join('');
};
const bandsV = (cols) => cols.map((c, i) => R(((i * 300) / cols.length).toFixed(2), 0, (300 / cols.length + 0.5).toFixed(2), 200, c)).join('');
const CENTER = { x: 150, y: 100, h: 116 };

export const LAYOUTS = [
  { id: 'h', name: { es: 'Franjas', en: 'Stripes' }, draw: (c) => bandsH(c) },
  { id: 'v', name: { es: 'Verticales', en: 'Vertical' }, draw: (c) => bandsV(c) },
  { id: 'hc', name: { es: 'Franja ancha', en: 'Wide band' }, draw: (c) => bandsH([c[0], c[1], c[2] || c[0]], [1, 2, 1]) },
  { id: 'vc', name: { es: 'Palo ancho', en: 'Wide pale' }, draw: (c) => R(0, 0, 300, 200, c[0]) + R(75, 0, 150, 200, c[1]) + (c[2] ? R(0, 0, 75, 200, c[2]) : '') },
  { id: 'diag', name: { es: 'Diagonal', en: 'Diagonal' }, draw: (c) => (c[2] ? R(0, 0, 300, 200, c[2]) + P('0,0 300,0 0,200', c[0]) + P('300,0 300,48 72,200 0,200 0,152 228,0', c[1]) : R(0, 0, 300, 200, c[1]) + P('0,0 300,0 0,200', c[0])) },
  { id: 'tri', name: { es: 'Triángulo', en: 'Triangle' }, draw: (c) => (c[2] ? bandsH([c[1], c[2]]) : R(0, 0, 300, 200, c[1])) + P('0,0 130,100 0,200', c[0]), crest: { x: 48, y: 100, h: 86 } },
  { id: 'nordic', name: { es: 'Cruz nórdica', en: 'Nordic cross' }, draw: (c) => R(0, 0, 300, 200, c[0]) + R(84, 0, 52, 200, c[1]) + R(0, 74, 300, 52, c[1]) + (c[2] ? R(98, 0, 24, 200, c[2]) + R(0, 88, 300, 24, c[2]) : ''), crest: { x: 110, y: 100, h: 92 } },
  { id: 'cross', name: { es: 'Cruz', en: 'Cross' }, draw: (c) => R(0, 0, 300, 200, c[0]) + R(124, 0, 52, 200, c[1]) + R(0, 74, 300, 52, c[1]) + (c[2] ? R(138, 0, 24, 200, c[2]) + R(0, 88, 300, 24, c[2]) : '') },
  { id: 'saltire', name: { es: 'Aspa', en: 'Saltire' }, draw: (c) => R(0, 0, 300, 200, c[0]) + P('0,0 34,0 300,177 300,200 266,200 0,23', c[1]) + P('300,0 266,0 0,177 0,200 34,200 300,23', c[1]) + (c[2] ? P('0,0 14,0 300,191 300,200 286,200 0,9', c[2]) + P('300,0 286,0 0,191 0,200 14,200 300,9', c[2]) : '') },
  { id: 'canton', name: { es: 'Cantón', en: 'Canton' }, draw: (c) => (c[2] ? bandsH([c[1], c[2]]) : R(0, 0, 300, 200, c[1])) + R(0, 0, 130, 100, c[0]), crest: { x: 65, y: 50, h: 78 } },
  { id: 'quarter', name: { es: 'Cuartelada', en: 'Quartered' }, draw: (c) => R(0, 0, 150, 100, c[0]) + R(150, 0, 150, 100, c[1]) + R(0, 100, 150, 100, c[2] || c[1]) + R(150, 100, 150, 100, c[0]) },
  { id: 'disc', name: { es: 'Disco', en: 'Disc' }, draw: (c) => (c[2] ? bandsH([c[0], c[2]]) : R(0, 0, 300, 200, c[0])) + `<circle cx="150" cy="100" r="62" fill="${c[1]}"/>` },
  { id: 'border', name: { es: 'Borde', en: 'Border' }, draw: (c) => R(0, 0, 300, 200, c[0]) + R(24, 24, 252, 152, c[1]) + (c[2] ? R(24, 86, 252, 28, c[2]) : '') },
];
const LAYOUT = Object.fromEntries(LAYOUTS.map((l) => [l.id, l]));

/** Bandera al azar: 2 o 3 colores distintos, al menos uno claro y uno oscuro para que se lea. */
export function randomFlag(rng) {
  const n = rng.chance(0.6) ? 3 : 2;
  const layout = rng.pick(['h', 'h', 'v', 'hc', 'diag', 'tri', 'nordic', 'cross', 'saltire', 'canton', 'quarter', 'disc', 'border']);
  const crest = rng.chance(0.4);
  for (let tries = 0; tries < 30; tries++) {
    const colors = rng.shuffle(PALETTE.map((p) => p.c)).slice(0, n);
    const light = colors.filter(isLight).length;
    if (light >= 1 && light < n) return { layout, colors, crest };
  }
  return { layout: 'h', colors: ['#e7c43a', '#1f4a9a', '#b8312f'], crest };
}

/** El escudo con los colores de la bandera: los oscuros van al campo, el claro hace de metal. */
export function tintCrest(crest, colors) {
  const dark = colors.filter((c) => !isLight(c));
  const light = colors.filter(isLight);
  crest.field = dark[0] || colors[0];
  crest.field2 = dark[1] || light[0] || crest.metal;
  if (light.includes('#e7c43a')) crest.metal = '#c9a032';
  else if (light.includes('#f3efe4')) crest.metal = '#e9e4d6';
  return crest;
}

/** Normaliza { layout, colors, crest }: 'crest' (partidas de antes) = franjas + escudo. */
export const normFlag = (f) => (f.layout === 'crest' || !LAYOUT[f.layout] ? { ...f, layout: 'h', crest: f.layout === 'crest' || !!f.crest } : { ...f, crest: !!f.crest });

/** Lo que se guarda en la partida: state.flag (colores), state.flagLayout y state.flagCrest. */
export const flagOf = (state) => normFlag({ layout: state.flagLayout || 'h', colors: state.flag?.length ? state.flag : ['#e7c43a', '#1f4a9a'], crest: !!state.flagCrest });

/** Solo el paño (sin escudo, sin brillo), en coordenadas 300×200. */
export const flagBody = (flag) => (LAYOUT[normFlag(flag).layout] || LAYOUT.h).draw(flag.colors);

let uid = 0;

/**
 * Bandera rectangular (proporción 2:3). opts: { w, crest (spec del escudo), cls }. El escudo sale si
 * flag.crest y hay spec.
 */
export function flagSVG(flag, opts = {}) {
  const f = normFlag(flag);
  const w = opts.w || 90;
  const h = Math.round((w * 2) / 3);
  const id = `fl${++uid}`;
  let crest = '';
  if (f.crest && opts.crest) {
    // Con sombra, para que se lea aunque el campo del escudo sea del mismo color de la bandera
    const at = LAYOUT[f.layout].crest || CENTER;
    const cw = (at.h * 104) / 146;
    crest = `<filter id="${id}s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000" flood-opacity=".5"/></filter>
      <g filter="url(#${id}s)"><svg x="${(at.x - cw / 2).toFixed(1)}" y="${(at.y - at.h / 2).toFixed(1)}" width="${cw.toFixed(1)}" height="${at.h}" viewBox="-2 -8 104 146">${crestInner(opts.crest)}</svg></g>`;
  }
  return `<svg class="${opts.cls || 'flag'}" viewBox="0 0 300 200" width="${w}" height="${h}" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>
    ${flagBody(f)}${crest}<rect width="300" height="200" fill="url(#${id})"/><rect x=".5" y=".5" width="299" height="199" fill="none" stroke="rgba(0,0,0,.35)"/></svg>`;
}

// El escudo sin su <svg> exterior, para meterlo dentro de otra figura
const crestInner = (spec) => crestSVG(spec, { size: 76 }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

/** Franjas para cintas y bandas (CSS): "linear-gradient(...)" con los colores de la bandera. */
export function ribbonCSS(flag, dir = '180deg') {
  const n = flag.colors.length;
  const stops = flag.colors.map((c, i) => `${c} ${((i * 100) / n).toFixed(1)}% ${(((i + 1) * 100) / n).toFixed(1)}%`).join(', ');
  return `linear-gradient(${dir}, ${stops})`;
}

/** Franjas para cintas dentro de un SVG: <linearGradient id> con cortes duros. */
export function ribbonGradient(id, flag, vertical = false) {
  const n = flag.colors.length;
  const stops = flag.colors
    .map((c, i) => `<stop offset="${(i / n).toFixed(3)}" stop-color="${c}"/><stop offset="${((i + 1) / n).toFixed(3)}" stop-color="${c}"/>`)
    .join('');
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 1 : 0}" y2="${vertical ? 0 : 1}">${stops}</linearGradient>`;
}

// ---------------------------------------------------------------------------
// Banderas de los países (simplificadas, 3:2)
// ---------------------------------------------------------------------------
const star = (cx, cy, r, fill, rot = -90) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.4 : r;
    const a = ((rot + i * 36) * Math.PI) / 180;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};
const hs = (cols, weights = cols.map(() => 1)) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let y = 0;
  return cols
    .map((c, i) => {
      const h = (200 * weights[i]) / total;
      const r = `<rect x="0" y="${y.toFixed(2)}" width="300" height="${(h + 0.5).toFixed(2)}" fill="${c}"/>`;
      y += h;
      return r;
    })
    .join('');
};
const vs = (cols) => cols.map((c, i) => `<rect x="${i * 100}" y="0" width="100.5" height="200" fill="${c}"/>`).join('');

const COUNTRY_FLAG = {
  co: () => hs(['#fcd116', '#003893', '#ce1126'], [2, 1, 1]),
  mx: () => `${vs(['#006847', '#ffffff', '#ce1126'])}<circle cx="150" cy="100" r="22" fill="#8c5a2b" opacity=".85"/><path d="M134,112 Q150,124 166,112" stroke="#2f7a3d" stroke-width="4" fill="none"/>`,
  ar: () => `${hs(['#74acdf', '#ffffff', '#74acdf'])}<circle cx="150" cy="100" r="16" fill="#f6b40e"/>${Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    return `<line x1="${(150 + 18 * Math.cos(a)).toFixed(1)}" y1="${(100 + 18 * Math.sin(a)).toFixed(1)}" x2="${(150 + 27 * Math.cos(a)).toFixed(1)}" y2="${(100 + 27 * Math.sin(a)).toFixed(1)}" stroke="#f6b40e" stroke-width="3"/>`;
  }).join('')}`,
  cl: () => `<rect width="300" height="200" fill="#ffffff"/><rect y="100" width="300" height="100" fill="#d52b1e"/><rect width="100" height="100" fill="#0039a6"/>${star(50, 50, 28, '#ffffff')}`,
  pe: () => vs(['#d91023', '#ffffff', '#d91023']),
  es: () => `${hs(['#aa151b', '#f1bf00', '#aa151b'], [1, 2, 1])}<rect x="66" y="70" width="34" height="60" rx="6" fill="#aa151b" opacity=".85"/>`,
  us: () => {
    let s = '';
    for (let i = 0; i < 13; i++) s += `<rect x="0" y="${((i * 200) / 13).toFixed(2)}" width="300" height="${(200 / 13 + 0.4).toFixed(2)}" fill="${i % 2 ? '#ffffff' : '#b22234'}"/>`;
    s += '<rect width="120" height="107.7" fill="#3c3b6e"/>';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) s += `<circle cx="${12 + c * 19 + (r % 2) * 9}" cy="${12 + r * 21}" r="3.6" fill="#fff"/>`;
    return s;
  },
  br: () => `<rect width="300" height="200" fill="#009c3b"/><polygon points="150,22 278,100 150,178 22,100" fill="#ffdf00"/><circle cx="150" cy="100" r="44" fill="#002776"/><path d="M108,92 Q150,78 192,104" stroke="#fff" stroke-width="7" fill="none"/>`,
  eu: () => {
    let s = '<rect width="300" height="200" fill="#003399"/>';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      s += star(150 + 62 * Math.cos(a), 100 + 62 * Math.sin(a), 9, '#ffcc00');
    }
    return s;
  },
};

export function countryFlagSVG(id, w = 42) {
  const body = (COUNTRY_FLAG[id] || COUNTRY_FLAG.co)();
  return `<svg class="cflag" viewBox="0 0 300 200" width="${w}" height="${Math.round((w * 2) / 3)}" aria-hidden="true">${body}<rect x=".75" y=".75" width="298.5" height="198.5" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/></svg>`;
}
