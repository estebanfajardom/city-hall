// La pared del fondo del despacho, vista desde la silla del alcalde.
// Un solo SVG (viewBox 1600×260) que se recorta según la pantalla: en celular se ve
// solo el centro (puerta y banderas). Colores y detalles salen de state.decor.
import { crestSVG } from './crest.js';
import { Rng } from './rng.js';
import { esc } from './format.js';
import { flagOf, flagBody } from './flags.js';
import { T } from './i18n.js';

const W = 1600;
const H = 260;

function stripes(id, colors, vertical = true) {
  const n = colors.length;
  const stops = colors
    .map((c, i) => `<stop offset="${(i / n).toFixed(3)}" stop-color="${c}"/><stop offset="${((i + 1) / n).toFixed(3)}" stop-color="${c}"/>`)
    .join('');
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 1 : 0}" y2="${vertical ? 0 : 1}">${stops}</linearGradient>`;
}

// v0.6.0: la bandera del municipio colgada del asta muestra su diseño real. Cuelga del extremo de arriba,
// así que el paño va girado: el largo de la bandera baja por la tela (las franjas horizontales se ven
// verticales, como siempre se vieron en el despacho)
function cityFlagPattern(state) {
  return `<pattern id="flagCity" patternContentUnits="objectBoundingBox" width="1" height="1">
    <g transform="translate(1 0) rotate(90) scale(${1 / 300} ${1 / 200})">${flagBody(flagOf(state))}</g></pattern>`;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function windowSVG(x, y, w, h, trim) {
  let blinds = '';
  for (let yy = y + 10; yy < y + h - 8; yy += 7) {
    blinds += `<rect x="${x + 9}" y="${yy}" width="${w - 18}" height="4.2" fill="#e7dfcb" opacity=".93"/>`;
    blinds += `<rect x="${x + 9}" y="${yy + 4.2}" width="${w - 18}" height=".8" fill="#6b5d48" opacity=".5"/>`;
  }
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${shade(trim, 10)}"/>
    <rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" fill="url(#daylight)"/>
    ${blinds}
    <rect x="${x + w / 2 - 2}" y="${y + 9}" width="4" height="${h - 18}" fill="${trim}" opacity=".55"/>
    <path d="M${x + w - 22},${y + 12} V${y + h - 30}" stroke="#d9cfb8" stroke-width="1.2"/>
    <rect x="${x - 6}" y="${y + h - 4}" width="${w + 12}" height="8" fill="${shade(trim, 22)}"/>
    <polygon points="${x + 10},${y + h} ${x + w - 10},${y + h} ${x + w + 70},${H} ${x - 60},${H}" fill="#fff6dc" opacity=".05"/>
  </g>`;
}

function paintingSVG(state, x, y, w, h) {
  const r = new Rng(state.seed ^ 0x5eed);
  const hue = r.pick(['#e8c79a', '#d9b48c', '#c8d2d6', '#e3b98f']);
  let mountains = '';
  for (let i = 0; i < 3; i++) {
    const mx = x + 10 + r.next() * (w - 20);
    const mh = 18 + r.next() * 26;
    mountains += `<polygon points="${mx - 35},${y + h - 30} ${mx},${y + h - 30 - mh} ${mx + 35},${y + h - 30}" fill="${['#6b6a5a', '#5c6a6e', '#7a6c58'][i]}" opacity=".9"/>`;
  }
  const sea = state.map.tiles.some((t) => t.terrain === 'mar');
  return `<g>
    <rect x="${x - 7}" y="${y - 7}" width="${w + 14}" height="${h + 14}" fill="url(#gilt)" stroke="#5a4316" stroke-width="1"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${hue}"/>
    <circle cx="${x + w * 0.72}" cy="${y + 26}" r="9" fill="#f6e3a8" opacity=".9"/>
    ${mountains}
    <rect x="${x}" y="${y + h - 30}" width="${w}" height="30" fill="${sea ? '#5e7f86' : '#7d8a55'}"/>
    <rect x="${x}" y="${y + h - 14}" width="${w}" height="14" fill="${sea ? '#4b6a72' : '#66744a'}"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#varnish)"/>
  </g>`;
}

function flagSVG(px, colors, id, side) {
  const s = side;
  const cloth = `M${px},44 C${px + s * 34},58 ${px + s * 44},120 ${px + s * 30},204 L${px + s * 8},200 C${px + s * 14},140 ${px + s * 9},84 ${px},64 Z`;
  return `<g>
    <rect x="${px - 2.5}" y="26" width="5" height="${H - 26}" fill="url(#brass)"/>
    <polygon points="${px - 6},30 ${px},10 ${px + 6},30 ${px},26" fill="url(#brass)" stroke="#6b5416" stroke-width=".6"/>
    <circle cx="${px}" cy="31" r="4" fill="url(#brass)"/>
    <path d="${cloth}" fill="url(#${id})"/>
    <path d="${cloth}" fill="url(#folds)" opacity=".55"/>
    <path d="M${px + s * 26},204 L${px + s * 30},212 L${px + s * 22},210 Z" fill="#c9a032"/>
  </g>`;
}

function doorSVG(state, wood, trim) {
  const who = state.honorific === 'alcaldesa' ? T('DE LA ALCALDESA', 'OF THE MAYOR') : T('DEL ALCALDE', 'OF THE MAYOR');
  return `<g filter="url(#soft)">
    <rect x="726" y="46" width="148" height="${H - 46}" fill="${shade(trim, 18)}"/>
    <rect x="732" y="52" width="136" height="${H - 52}" fill="${shade(trim, -6)}"/>
    <rect x="742" y="62" width="116" height="${H - 62}" fill="url(#doorWood)"/>
    <rect x="755" y="74" width="90" height="72" fill="${shade(wood.b, -10)}"/>
    <rect x="759" y="78" width="82" height="64" fill="url(#frosted)"/>
    <text x="800" y="104" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-weight="700" font-size="11.5" letter-spacing="1.6" fill="#4a3410" stroke="#c9a032" stroke-width=".25">${T('DESPACHO', 'OFFICE')}</text>
    <text x="800" y="119" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-weight="700" font-size="${who.length > 12 ? 7.2 : 8.5}" letter-spacing="${who.length > 12 ? 0.5 : 1.2}" fill="#4a3410">${who}</text>
    <path d="M770,126 H830" stroke="#6b5016" stroke-width=".8"/>
    ${[756, 802]
      .map(
        (x) => `<rect x="${x}" y="158" width="42" height="92" fill="none" stroke="${shade(wood.a, 30)}" stroke-width="1.5"/>
      <rect x="${x + 5}" y="163" width="32" height="82" fill="none" stroke="${shade(wood.b, -20)}" stroke-width="1.5"/>`,
      )
      .join('')}
    <rect x="842" y="150" width="7" height="22" rx="2" fill="url(#brass)"/>
    <circle cx="845.5" cy="160" r="5.5" fill="url(#knob)"/>
  </g>`;
}

function crestFrame(state, x, y) {
  const inner = crestSVG(state.crest, { size: 66 }).replace('<svg ', `<svg x="${x + 11}" y="${y + 6}" `);
  return `<g filter="url(#soft)">
    <rect x="${x}" y="${y}" width="88" height="112" fill="${state.decor.wood.b}"/>
    <rect x="${x + 4}" y="${y + 4}" width="80" height="104" fill="#ece3cb" stroke="#c9a032" stroke-width="1.2"/>
    ${inner}
  </g>`;
}

function clockSVG() {
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI / 6) * i;
    ticks += `<path d="M${1140 + Math.sin(a) * 22},${98 - Math.cos(a) * 22} L${1140 + Math.sin(a) * 26},${98 - Math.cos(a) * 26}" stroke="#2a1d12" stroke-width="${i % 3 ? 1 : 2}"/>`;
  }
  return `<g filter="url(#soft)">
    <circle cx="1140" cy="98" r="33" fill="url(#gilt)"/>
    <circle cx="1140" cy="98" r="29" fill="#f3ecdb"/>
    ${ticks}
    <g id="clock-h"><path d="M1140,98 L1140,82" stroke="#1d140c" stroke-width="2.6" stroke-linecap="round"/></g>
    <g id="clock-m"><path d="M1140,98 L1140,74" stroke="#1d140c" stroke-width="1.6" stroke-linecap="round"/></g>
    <circle cx="1140" cy="98" r="2" fill="#1d140c"/>
  </g>`;
}

function lampSVG(x) {
  return `<g>
    <ellipse cx="${x}" cy="${H - 2}" rx="120" ry="26" fill="url(#lampGlow)"/>
    <ellipse cx="${x}" cy="${H - 4}" rx="22" ry="5" fill="url(#brass)"/>
    <rect x="${x - 2}" y="${H - 58}" width="4" height="54" fill="url(#brass)"/>
    <path d="M${x - 40},${H - 64} Q${x},${H - 92} ${x + 40},${H - 64} L${x + 36},${H - 58} Q${x},${H - 76} ${x - 36},${H - 58} Z" fill="#1f5a34"/>
    <path d="M${x - 40},${H - 64} Q${x},${H - 92} ${x + 40},${H - 64}" fill="none" stroke="#8fd1a0" stroke-width="1.2" opacity=".7"/>
    <path d="M${x - 36},${H - 58} Q${x},${H - 76} ${x + 36},${H - 58}" fill="none" stroke="#f7e3a0" stroke-width="2" opacity=".8"/>
  </g>`;
}

function phoneSVG(x) {
  return `<g id="phone" class="phone" role="button" tabindex="0" aria-label="${T('Llamar al banco', 'Call the bank')}">
    <title>${T('Llamar a Hacienda: crédito público', 'Call the Treasury: public credit')}</title>
    <rect x="${x - 70}" y="${H - 70}" width="140" height="70" fill="transparent"/>
    <path d="M${x - 46},${H - 2} L${x - 34},${H - 40} H${x + 34} L${x + 46},${H - 2} Z" fill="#1a1715"/>
    <path d="M${x - 34},${H - 40} H${x + 34}" stroke="#4a443d" stroke-width="2"/>
    <circle cx="${x}" cy="${H - 20}" r="13" fill="#e9e1cc" stroke="#2a2522" stroke-width="2"/>
    <circle cx="${x}" cy="${H - 20}" r="4" fill="#2a2522"/>
    <path d="M${x - 52},${H - 44} Q${x - 50},${H - 58} ${x - 30},${H - 56} L${x + 30},${H - 56} Q${x + 50},${H - 58} ${x + 52},${H - 44} L${x + 40},${H - 42} Q${x},${H - 50} ${x - 40},${H - 42} Z" fill="#0f0d0c"/>
    <rect x="${x + 50}" y="${H - 26}" width="26" height="20" fill="#f3ecda" transform="rotate(-8 ${x + 63} ${H - 16})"/>
    <text x="${x + 63}" y="${H - 14}" text-anchor="middle" font-family="Caveat, cursive" font-size="8" fill="#24477a" transform="rotate(-8 ${x + 63} ${H - 16})">${T('Bancos', 'Banks')}</text>
  </g>`;
}

export function roomSVG(state) {
  const { wall, wood } = state.decor;
  const trim = wall.trim;
  let panels = '';
  for (let x = 10; x < W; x += 158) {
    if (x + 150 > 720 && x < 880) continue; // detrás de la puerta
    panels += `<rect x="${x + 8}" y="190" width="140" height="62" fill="none" stroke="${shade(trim, 28)}" stroke-width="1.4"/>
      <rect x="${x + 13}" y="195" width="130" height="52" fill="${shade(trim, 6)}" stroke="${shade(trim, -14)}" stroke-width="1.4"/>`;
  }

  return `<svg class="room-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="false">
  <defs>
    <linearGradient id="wallShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".6" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <radialGradient id="warm" cx="50%" cy="20%" r="70%"><stop offset="0" stop-color="#ffd99a" stop-opacity=".22"/><stop offset="1" stop-color="#ffd99a" stop-opacity="0"/></radialGradient>
    <pattern id="damask" width="44" height="54" patternUnits="userSpaceOnUse">
      <path d="M22,6 C28,16 34,20 22,30 C10,20 16,16 22,6 Z M22,30 C26,38 30,40 22,48 C14,40 18,38 22,30 Z" fill="${shade(wall.wall, 22)}" opacity=".35"/>
    </pattern>
    <linearGradient id="daylight" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6f0"/><stop offset="1" stop-color="#b6c4c6"/></linearGradient>
    <linearGradient id="doorWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${wood.b}"/><stop offset=".35" stop-color="${wood.a}"/><stop offset=".7" stop-color="${shade(wood.a, -8)}"/><stop offset="1" stop-color="${wood.b}"/></linearGradient>
    <linearGradient id="frosted" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2e6dc"/><stop offset="1" stop-color="#9aa79f"/></linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a5c1c"/><stop offset=".45" stop-color="#e8c977"/><stop offset="1" stop-color="#8b6a22"/></linearGradient>
    <radialGradient id="knob" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#fff2c0"/><stop offset=".4" stop-color="#d7b257"/><stop offset="1" stop-color="#6b4f17"/></radialGradient>
    <linearGradient id="gilt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b6a22"/><stop offset=".3" stop-color="#e7c86f"/><stop offset=".6" stop-color="#a88330"/><stop offset="1" stop-color="#e2c164"/></linearGradient>
    <linearGradient id="varnish" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#7a5a20" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <linearGradient id="folds" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".2" stop-color="#fff" stop-opacity=".15"/><stop offset=".4" stop-color="#000" stop-opacity=".35"/>
      <stop offset=".6" stop-color="#fff" stop-opacity=".12"/><stop offset=".8" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
    ${cityFlagPattern(state)}
    ${stripes('flagDept', state.deptFlag)}
    <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".45"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient>
    <filter id="soft" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="3" dy="4" stdDeviation="3" flood-opacity=".45"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="${wall.wall}"/>
  <rect width="${W}" height="178" fill="url(#damask)"/>
  ${windowSVG(150, 18, 240, 156, trim)}
  ${windowSVG(1210, 18, 240, 156, trim)}
  ${paintingSVG(state, 476, 58, 132, 92)}
  ${crestFrame(state, 966, 46)}
  ${clockSVG()}
  <rect y="172" width="${W}" height="7" fill="${shade(trim, 26)}"/>
  <rect y="179" width="${W}" height="${H - 179}" fill="${trim}"/>
  ${panels}
  ${flagSVG(690, state.flag, 'flagCity', 1)}
  ${flagOf(state).crest ? `<g transform="translate(706,98)">${crestSVG(state.crest, { size: 18 }).replace('<svg ', '<svg x="0" y="0" ')}</g>` : ''}
  ${doorSVG(state, wood, trim)}
  ${flagSVG(910, state.deptFlag, 'flagDept', -1)}
  <rect width="${W}" height="${H}" fill="url(#wallShade)"/>
  <rect width="${W}" height="${H}" fill="url(#warm)"/>
  ${lampSVG(96)}
  ${phoneSVG(1510)}
  <title>${T(`Despacho de la Alcaldía de ${esc(state.cityName)}`, `Mayor's office, ${esc(state.cityName)}`)}</title>
</svg>`;
}

/** Mueve las manecillas del reloj de pared a la hora real. */
export function updateClock(root = document) {
  const h = root.getElementById ? root.getElementById('clock-h') : null;
  const m = root.getElementById ? root.getElementById('clock-m') : null;
  if (!h || !m) return;
  const now = new Date();
  const min = now.getMinutes();
  const hr = (now.getHours() % 12) + min / 60;
  h.setAttribute('transform', `rotate(${hr * 30} 1140 98)`);
  m.setAttribute('transform', `rotate(${min * 6} 1140 98)`);
}
