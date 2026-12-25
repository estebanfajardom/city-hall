// Heráldica procedural: escudos municipales, banderas, logos de empresas y sellos húmedos.
// Todo se genera como SVG en texto (sin imágenes). Las "specs" son objetos planos que se
// guardan en el estado para que el escudo sea el mismo durante toda la partida.
import { T } from './i18n.js';

// Esmaltes heráldicos: metales y colores. Regla clásica: metal sobre color o color sobre metal.
const METALS = { oro: '#c9a032', plata: '#e9e4d6' };
const COLORS = { gules: '#9e2a2b', azur: '#1f4a7a', sinople: '#2f6a3d', sable: '#2a2622', purpura: '#5b3a64' };
const SHAPES = ['iberico', 'frances', 'suizo', 'ovalado'];
const DIVISIONS = ['plain', 'plain', 'pale', 'fess', 'bend', 'quarter', 'chief'];

let uidCounter = 0;
const uid = (p) => `${p}${++uidCounter}`;
const isMetal = (c) => Object.values(METALS).includes(c);

/**
 * features: { coastal, river, mountains, mineral, fertile, forest }
 */
export function makeCrestSpec(rng, features = {}, motto = 'Labor omnia vincit') {
  const metal = rng.pick(Object.values(METALS));
  const colorNames = Object.keys(COLORS);
  const c1 = COLORS[rng.pick(colorNames)];
  let c2 = COLORS[rng.pick(colorNames)];
  if (c2 === c1) c2 = metal; // partición color/metal

  const themed = [];
  if (features.coastal) themed.push('anchor', 'waves');
  if (features.river) themed.push('waves');
  if (features.mountains) themed.push('mountain');
  if (features.mineral) themed.push('pick');
  if (features.fertile) themed.push('wheat');
  if (features.forest) themed.push('tree');
  const extra = ['star', 'sun', 'tower', 'key'];
  const pool = rng.shuffle([...new Set(themed)]);
  const charges = [pool[0] || rng.pick(extra), pool[1] || rng.pick(extra), rng.pick(extra)];

  return {
    shape: rng.pick(SHAPES),
    division: rng.pick(DIVISIONS),
    field: c1,
    field2: c2,
    metal,
    charges,
    crown: rng.pick(['mural', 'mural', 'laurel', 'none']),
    motto,
    ribbon: rng.pick([METALS.plata, '#efe3c0', c1]),
  };
}

/**
 * v0.6.0: escudos para escoger en el inicio. Salen distintos entre sí (forma, partición y figura
 * principal); la partida usa la forma, la partición, las figuras y la corona del que escoja el jugador.
 */
const FEATURES = ['coastal', 'river', 'mountains', 'mineral', 'fertile', 'forest'];
export function crestChoices(rng, n = 8) {
  const out = [];
  const seen = new Set();
  for (let tries = 0; out.length < n && tries < 200; tries++) {
    const features = Object.fromEntries(rng.shuffle(FEATURES).slice(0, rng.int(1, 2)).map((f) => [f, true]));
    const spec = makeCrestSpec(rng, features, '');
    spec.shape = SHAPES[out.length % SHAPES.length];
    const key = `${spec.division}|${spec.charges[0]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(spec);
  }
  return out;
}

/** Lo que el jugador escoge de un escudo (los colores salen de la bandera y el lema, del municipio). */
export const crestDesign = (spec) => ({ shape: spec.shape, division: spec.division, charges: [...spec.charges], crown: spec.crown });

const SHIELD = {
  iberico: 'M14,12 H86 V64 A36,40 0 0 1 14,64 Z',
  frances: 'M14,12 H86 V78 Q86,94 50,108 Q14,94 14,78 Z',
  suizo: 'M14,12 Q32,20 50,12 Q68,20 86,12 V70 Q86,98 50,110 Q14,98 14,70 Z',
  ovalado: 'M50,10 C74,10 88,34 88,60 C88,88 72,108 50,108 C28,108 12,88 12,60 C12,34 26,10 50,10 Z',
};

function chargeSVG(type, c, dark) {
  switch (type) {
    case 'mountain':
      return `<path d="M-17,11 L-6,-8 L0,1 L7,-13 L17,11 Z" fill="${c}"/><path d="M4,-8 L7,-13 L10,-8 L7,-6 Z" fill="${dark}" opacity=".35"/>`;
    case 'waves':
      return [-7, 0, 7]
        .map((y) => `<path d="M-16,${y} q4,-4 8,0 t8,0 t8,0 t8,0" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`)
        .join('');
    case 'tower':
      return `<path d="M-9,13 V-3 H-11 V-12 H-7 V-8 H-3 V-12 H3 V-8 H7 V-12 H11 V-3 H9 V13 Z" fill="${c}"/>
        <path d="M-3,13 V6 A3,3 0 0 1 3,6 V13 Z" fill="${dark}"/><rect x="-1.2" y="-3" width="2.4" height="4" fill="${dark}"/>`;
    case 'anchor':
      return `<g fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round">
        <circle cx="0" cy="-12" r="3"/><path d="M0,-9 V12"/><path d="M-7,-5 H7"/>
        <path d="M-11,3 Q-10,12 0,12 Q10,12 11,3"/><path d="M-11,3 l-2,3 M-11,3 l3,1 M11,3 l2,3 M11,3 l-3,1"/></g>`;
    case 'wheat': {
      const stalk = (dx, rot) => {
        let g = `<g transform="translate(${dx},0) rotate(${rot})"><path d="M0,14 V-12" stroke="${c}" stroke-width="1.6"/>`;
        for (let y = -11; y <= 4; y += 5) {
          g += `<ellipse cx="-2.6" cy="${y}" rx="1.8" ry="3.6" transform="rotate(-28 -2.6 ${y})" fill="${c}"/>`;
          g += `<ellipse cx="2.6" cy="${y}" rx="1.8" ry="3.6" transform="rotate(28 2.6 ${y})" fill="${c}"/>`;
        }
        return g + `<ellipse cx="0" cy="-14" rx="1.6" ry="3.2" fill="${c}"/></g>`;
      };
      return stalk(-6, -14) + stalk(0, 0) + stalk(6, 14);
    }
    case 'star': {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 5.2 : 13;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
      }
      return `<polygon points="${pts.join(' ')}" fill="${c}"/>`;
    }
    case 'pick':
      return `<g fill="${c}"><g transform="rotate(40)"><rect x="-1.4" y="-12" width="2.8" height="26" rx="1"/>
        <path d="M-11,-11 Q0,-17 11,-11 L11,-9 Q0,-13 -11,-9 Z"/></g>
        <g transform="rotate(-40)"><rect x="-1.4" y="-12" width="2.8" height="26" rx="1"/><rect x="-6" y="-15" width="12" height="5.5" rx="1"/></g></g>`;
    case 'tree':
      return `<rect x="-2" y="2" width="4" height="12" fill="${c}"/><circle cx="0" cy="-5" r="9" fill="${c}"/>
        <circle cx="-7" cy="1" r="5.5" fill="${c}"/><circle cx="7" cy="1" r="5.5" fill="${c}"/>`;
    case 'sun': {
      let rays = '';
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI / 6) * i;
        rays += `<path d="M${(Math.cos(a) * 9).toFixed(2)},${(Math.sin(a) * 9).toFixed(2)} L${(Math.cos(a) * 14).toFixed(2)},${(Math.sin(a) * 14).toFixed(2)}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
      }
      return `${rays}<circle r="7" fill="${c}"/>`;
    }
    case 'key':
      return `<g fill="none" stroke="${c}" stroke-width="2.6"><circle cx="0" cy="-8" r="5"/><path d="M0,-3 V13 M0,9 H5 M0,5 H4"/></g>`;
    default:
      return '';
  }
}

function placeCharges(spec) {
  const [a, b, c] = spec.charges;
  switch (spec.division) {
    case 'pale':
      return [[a, 32, 56, 0.9], [b, 68, 56, 0.9]];
    case 'fess':
      return [[a, 50, 33, 0.85], [b, 50, 76, 0.85]];
    case 'bend':
      return [[a, 34, 38, 0.75], [b, 66, 76, 0.75]];
    case 'quarter':
      return [[a, 32, 34, 0.7], [b, 68, 34, 0.7], [b, 32, 78, 0.7], [a, 68, 78, 0.7]];
    case 'chief':
      return [['star', 32, 22, 0.4], ['star', 50, 22, 0.4], ['star', 68, 22, 0.4], [a, 50, 66, 1.1]];
    default:
      return [[a, 50, 52, 1.3], [b, 33, 86, 0.55], [c, 67, 86, 0.55]];
  }
}

// Color del mueble según el campo donde cae (metal sobre color, color sobre metal)
function chargeColor(spec, region) {
  const field = region === 2 ? spec.field2 : spec.field;
  if (isMetal(field)) return isMetal(spec.field) ? COLORS.sable : spec.field;
  return spec.metal;
}

function fieldSVG(spec) {
  const f1 = `fill="${spec.field}"`;
  const f2 = `fill="${spec.field2}"`;
  switch (spec.division) {
    case 'pale':
      return `<rect x="0" y="0" width="50" height="120" ${f1}/><rect x="50" y="0" width="50" height="120" ${f2}/>`;
    case 'fess':
      return `<rect x="0" y="0" width="100" height="55" ${f1}/><rect x="0" y="55" width="100" height="65" ${f2}/>`;
    case 'bend':
      return `<rect width="100" height="120" ${f1}/><polygon points="100,12 100,120 0,120" ${f2}/>`;
    case 'quarter':
      return `<rect width="100" height="120" ${f1}/><rect x="50" y="0" width="50" height="55" ${f2}/><rect x="0" y="55" width="50" height="65" ${f2}/>`;
    case 'chief':
      return `<rect width="100" height="120" ${f1}/><rect x="0" y="0" width="100" height="32" ${f2}/>`;
    default:
      return `<rect width="100" height="120" ${f1}/>`;
  }
}

function regionOf(spec, x, y) {
  switch (spec.division) {
    case 'pale':
      return x > 50 ? 2 : 1;
    case 'fess':
      return y > 55 ? 2 : 1;
    case 'bend':
      return y > 120 - x * 1.08 ? 2 : 1; // debajo de la diagonal (100,12)-(0,120)
    case 'quarter':
      return (x > 50) !== (y > 55) ? 2 : 1;
    case 'chief':
      return y < 32 ? 2 : 1;
    default:
      return 1;
  }
}

/** Escudo completo en SVG. opts.size en px (ancho). */
export function crestSVG(spec, opts = {}) {
  const id = uid('cr');
  const size = opts.size || 90;
  const dark = '#1c1712';
  const shield = SHIELD[spec.shape] || SHIELD.iberico;
  const charges = placeCharges(spec)
    .map(([t, x, y, s]) => `<g transform="translate(${x},${y}) scale(${s})">${chargeSVG(t, chargeColor(spec, regionOf(spec, x, y)), dark)}</g>`)
    .join('');

  let crown = '';
  if (spec.crown === 'mural') {
    crown = `<g fill="${METALS.oro}" stroke="#6b5416" stroke-width=".6">
      <rect x="22" y="2" width="56" height="8" rx="1"/>
      ${[24, 36, 46, 56, 68].map((x) => `<rect x="${x}" y="-5" width="8" height="8"/>`).join('')}
      <path d="M22,6 H78 M34,2 V10 M50,2 V10 M66,2 V10" fill="none"/></g>`;
  } else if (spec.crown === 'laurel') {
    const leaves = (side) => {
      let g = '';
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const x = side < 0 ? 9 - Math.sin(t * Math.PI) * 4 : 91 + Math.sin(t * Math.PI) * 4;
        const y = 104 - t * 86;
        g += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.4" ry="5.2" transform="rotate(${side * (20 + t * 20)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#4f6b2c"/>`;
      }
      return g;
    };
    crown = leaves(-1) + leaves(1);
  }

  const motto = spec.motto
    ? `<path id="${id}m" d="M10,121 Q50,133 90,121" fill="none"/>
       <path d="M6,113 Q50,126 94,113 L94,124 Q50,137 6,124 Z" fill="${spec.ribbon}" stroke="#5a4520" stroke-width=".7"/>
       <path d="M6,113 L1,118 L6,124 Z M94,113 L99,118 L94,124 Z" fill="${spec.ribbon}" stroke="#5a4520" stroke-width=".7" opacity=".85"/>
       <text font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-weight="700" font-size="6.6" fill="${isMetal(spec.ribbon) || spec.ribbon === '#efe3c0' ? '#3a2a14' : '#f3ead2'}" text-anchor="middle">
         <textPath href="#${id}m" startOffset="50%">${spec.motto}</textPath></text>`
    : '';

  return `<svg class="crest" viewBox="-2 -8 104 146" width="${size}" height="${Math.round(size * 1.4)}" aria-hidden="true">
    <defs>
      <clipPath id="${id}c"><path d="${shield}"/></clipPath>
      <radialGradient id="${id}g" cx="35%" cy="25%" r="80%">
        <stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>
    </defs>
    ${crown}
    <g clip-path="url(#${id}c)">${fieldSVG(spec)}${charges}<rect width="100" height="120" fill="url(#${id}g)"/></g>
    <path d="${shield}" fill="none" stroke="${METALS.oro}" stroke-width="3"/>
    <path d="${shield}" fill="none" stroke="#3a2a14" stroke-width="1"/>
    ${motto}
  </svg>`;
}

/** Bandera rectangular simple derivada del escudo. */
export function flagColors(spec) {
  const cols = [spec.field, spec.metal, spec.field2].filter((c, i, a) => a.indexOf(c) === i);
  return cols.length >= 2 ? cols : [spec.field, spec.metal];
}

/** Logo de empresa: monograma dentro de una figura. */
export function logoSVG(name, seed, size = 46) {
  const initials = name
    .split(/\s+/)
    .filter((w) => /^[A-ZÁÉÍÓÚ]/.test(w) && !/^(S\.A|Ltda|Hnos|&)/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  const palette = ['#1f4a7a', '#9e2a2b', '#2f6a3d', '#c17a1a', '#3d3d3d', '#5b3a64'];
  const color = palette[seed % palette.length];
  const shape = seed % 4;
  const outline =
    shape === 0
      ? '<circle cx="25" cy="25" r="22"/>'
      : shape === 1
        ? '<polygon points="25,2 46,14 46,36 25,48 4,36 4,14"/>'
        : shape === 2
          ? '<rect x="4" y="4" width="42" height="42" rx="6"/>'
          : '<polygon points="25,3 47,45 3,45"/>';
  return `<svg class="logo" viewBox="0 0 50 50" width="${size}" height="${size}" aria-hidden="true">
    <g fill="${color}">${outline}</g>
    <text x="25" y="${shape === 3 ? 38 : 31}" text-anchor="middle" font-family="Georgia, serif" font-weight="700"
      font-size="${shape === 3 ? 13 : 17}" fill="#fff" letter-spacing=".5">${initials}</text></svg>`;
}

/** Sello húmedo redondo con texto alrededor. */
export function sealSVG(text, color = '#4b3a8c', size = 110, center = null) {
  const id = uid('sl');
  return `<svg class="seal-stamp" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">
    <defs><path id="${id}" d="M60,60 m-42,0 a42,42 0 1,1 84,0 a42,42 0 1,1 -84,0"/></defs>
    <g fill="none" stroke="${color}"><circle cx="60" cy="60" r="56" stroke-width="3"/><circle cx="60" cy="60" r="50" stroke-width="1.2"/>
    <circle cx="60" cy="60" r="31" stroke-width="1.2"/></g>
    <text font-family="Georgia, serif" font-size="9.5" font-weight="700" fill="${color}" letter-spacing="1.2">
      <textPath href="#${id}">${text.toUpperCase()} ★ </textPath></text>
    <text x="60" y="58" text-anchor="middle" font-family="Georgia, serif" font-size="10" font-weight="700" fill="${color}">${center || T('DESPACHO', 'OFFICE')}</text>
    <text x="60" y="71" text-anchor="middle" font-family="Georgia, serif" font-size="8" fill="${color}">★ ★ ★</text></svg>`;
}
