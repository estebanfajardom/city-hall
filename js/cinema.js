// Cinemáticas (v0.6.0): escenas cortas en primera persona, dibujadas en SVG y animadas con CSS
// (keyframes "cn*" en css/style.css). Sin DOM: cada escena devuelve { svg, dur, sounds, title, sub }
// y ui.js → playScene la muestra encima de todo, saltable con un toque.
//
//   posesion       al empezar la partida: le ponen la banda con los colores del municipio
//   investigation  una entidad abre investigación: la carpeta cae sobre el escritorio
//   prison         capturado: las manos en los barrotes, un guardia pasa con la linterna
//   prison_later   "Tres años después…": tocan la puerta de la casa y luego los barrotes
//   removal        destitución: quitan la placa de la puerta del despacho, flashes
//   bankruptcy     quiebra: la caja fuerte vacía y el sello de intervención
//   recall         revocatoria: la urna se llena de votos por el sí
//   election_loss  derrota: el tablero, la caja con las cosas, la lámpara que se apaga
//   election_win   victoria: pólvora en la plaza y la condecoración con la cinta del municipio
//
// Todas las demoras de animación se escriben como calc(var(--d) + Xs): una escena puede ir después de
// otra (prison_later monta la cárcel con --d: 3.6s).
import { T, tr, getLang } from './i18n.js';
import { esc } from './format.js';
import { gameDate } from './data/names.js';
import { I, Icap } from './data/countries.js';
import { flagOf, ribbonGradient, flagSVG } from './flags.js';
import { crestSVG } from './crest.js';

export const W = 1200;
export const H = 900;

// Pseudoazar fijo para que la escena sea igual cada vez (confeti, multitud)
function lcg(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const SKIN = ['#c99a74', '#a87b58'];
const SUIT = '#23262d';
const d = (s) => `animation-delay:calc(var(--d, 0s) + ${s}s)`;
const o = (x, y) => `transform-origin:${x}px ${y}px`;

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

/** Silueta de persona: cabeza y hombros. arms: brazos arriba (celebrando). */
function person(x, y, s, fill, { arms = false, cap = false, cls = '', style = '' } = {}) {
  const hd = 26 * s;
  return `<g class="${cls}" style="${style}" fill="${fill}">
    <circle cx="${x}" cy="${y - 70 * s}" r="${hd}"/>
    ${cap ? `<path d="M${x - 30 * s},${y - 84 * s} Q${x},${y - 112 * s} ${x + 30 * s},${y - 84 * s} L${x + 40 * s},${y - 78 * s} L${x - 30 * s},${y - 78 * s} Z"/>` : ''}
    <path d="M${x - 62 * s},${y + 90 * s} L${x - 58 * s},${y - 8 * s} Q${x - 50 * s},${y - 38 * s} ${x - 18 * s},${y - 42 * s} L${x + 18 * s},${y - 42 * s} Q${x + 50 * s},${y - 38 * s} ${x + 58 * s},${y - 8 * s} L${x + 62 * s},${y + 90 * s} Z"/>
    ${arms ? `<path d="M${x - 52 * s},${y - 10 * s} L${x - 82 * s},${y - 120 * s} L${x - 66 * s},${y - 126 * s} L${x - 36 * s},${y - 24 * s} Z"/><path d="M${x + 52 * s},${y - 10 * s} L${x + 82 * s},${y - 120 * s} L${x + 66 * s},${y - 126 * s} L${x + 36 * s},${y - 24 * s} Z"/>` : ''}
  </g>`;
}

/** Fila de gente al fondo (cabezas y hombros), algunos celebrando. */
function crowd(seed, y, n, colors, { arms = 0, bob = true, signs = null } = {}) {
  const r = lcg(seed);
  let g = '';
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (W / n) + (r() - 0.5) * 40;
    const s = 0.75 + r() * 0.35;
    const up = r() < arms;
    const sign = signs && r() < 0.3 ? signs[i % signs.length] : null;
    const style = bob ? `${d((r() * 0.8).toFixed(2))};animation-duration:${(0.7 + r() * 0.5).toFixed(2)}s` : '';
    g += `<g class="${bob ? 'cn-bob cn-loop' : ''}" style="${style}">${person(x, y + r() * 30, s, colors[i % colors.length], { arms: up })}${
      sign ? `<g transform="translate(${x},${y - 150 * s})"><rect x="-6" y="0" width="12" height="${90 * s}" fill="#5a4026"/><rect x="${-70 * s}" y="${-60 * s}" width="${140 * s}" height="${70 * s}" fill="#efe6cf" stroke="#3a2a14" stroke-width="3"/><text y="${-16 * s}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="${22 * s}" fill="#9e2a2b">${esc(sign)}</text></g>` : ''
    }</g>`;
  }
  return g;
}

/** Destellos de cámaras: estallan y se apagan en momentos distintos. */
function flashes(seed, n, area, from = 0) {
  const r = lcg(seed);
  let g = '';
  for (let i = 0; i < n; i++) {
    const x = area[0] + r() * (area[2] - area[0]);
    const y = area[1] + r() * (area[3] - area[1]);
    g += `<g class="cn-flash cn-loop" style="${d((from + r() * 3).toFixed(2))};animation-duration:${(1.6 + r() * 2).toFixed(2)}s;${o(x, y)}">
      <circle cx="${x}" cy="${y}" r="34" fill="url(#cnGlow)"/><path d="M${x - 30},${y} L${x + 30},${y} M${x},${y - 30} L${x},${y + 30}" stroke="#fff" stroke-width="3"/></g>`;
  }
  return g;
}

/** Confeti cayendo (colores de la bandera y dorado). */
function confetti(seed, n, colors, from) {
  const r = lcg(seed);
  let g = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W;
    const c = i % 4 === 3 ? '#e2c35a' : colors[i % colors.length];
    g += `<rect class="cn-fall" x="${x.toFixed(0)}" y="-30" width="${(8 + r() * 8).toFixed(0)}" height="${(14 + r() * 10).toFixed(0)}" fill="${c}" style="${d((from + r() * 2.2).toFixed(2))};animation-duration:${(2.6 + r() * 2).toFixed(2)}s;${o(x, -20)}"/>`;
  }
  return g;
}

/** Mano en primera persona que agarra una barra vertical en x (con manga de traje y puño de camisa). */
function grip(x, y, mirror = 1) {
  const m = mirror;
  return `<g>
    <path d="M${x - 50},${H + 20} L${x - 34},${y + 70} L${x + 34},${y + 70} L${x + 54},${H + 20} Z" fill="${SUIT}"/>
    <path d="M${x - 50},${H + 20} L${x - 34},${y + 70} L${x - 20},${y + 70} L${x - 26},${H + 20} Z" fill="#2e323b"/>
    <rect x="${x - 36}" y="${y + 52}" width="72" height="22" rx="4" fill="#ece6d8"/>
    <rect x="${x - 36}" y="${y - 44}" width="72" height="104" rx="24" fill="${SKIN[0]}"/>
    <rect x="${x - 36}" y="${y - 44}" width="72" height="104" rx="24" fill="url(#cnSkin)"/>
    ${[-20, 4, 28].map((k) => `<path d="M${x - 32},${y + k} Q${x},${y + k + 6} ${x + 32},${y + k}" stroke="${SKIN[1]}" stroke-width="3" fill="none"/>`).join('')}
    <ellipse cx="${x - 30 * m}" cy="${y - 6}" rx="16" ry="30" fill="${SKIN[0]}" stroke="${SKIN[1]}" stroke-width="2"/>
  </g>`;
}

/** Mano apoyada en el escritorio (vista desde arriba). */
function deskHand(x, y, mirror = 1, cls = '') {
  return `<g class="${cls}">
    <path d="M${x - 70 * mirror},${H + 30} Q${x - 40 * mirror},${y + 70} ${x - 20 * mirror},${y + 40} L${x + 50 * mirror},${y + 60} Q${x + 40 * mirror},${H} ${x + 30 * mirror},${H + 30} Z" fill="${SUIT}"/>
    <rect x="${Math.min(x - 28 * mirror, x + 46 * mirror) - 2}" y="${y + 26}" width="78" height="20" rx="5" fill="#ece6d8" transform="rotate(${-14 * mirror} ${x} ${y + 36})"/>
    <ellipse cx="${x + 6 * mirror}" cy="${y}" rx="52" ry="42" fill="${SKIN[0]}"/>
    ${[-30, -10, 10, 30].map((k, i) => `<rect x="${x + k * mirror - 9}" y="${y - 82 + Math.abs(i - 1.5) * 8}" width="18" height="62" rx="9" fill="${SKIN[0]}" stroke="${SKIN[1]}" stroke-width="1.5"/>`).join('')}
    <ellipse cx="${x + 54 * mirror}" cy="${y - 4}" rx="14" ry="30" fill="${SKIN[0]}" stroke="${SKIN[1]}" stroke-width="1.5" transform="rotate(${30 * mirror} ${x + 54 * mirror} ${y - 4})"/>
  </g>`;
}

function defs(state, extra = '') {
  const flag = flagOf(state);
  return `<defs>
    <radialGradient id="cnGlow"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="cnSkin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".4" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <linearGradient id="cnBar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3d42"/><stop offset=".35" stop-color="#9aa0a8"/><stop offset=".55" stop-color="#6d737b"/><stop offset="1" stop-color="#2b2e33"/></linearGradient>
    <linearGradient id="cnBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8" stop-opacity=".5"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></linearGradient>
    <linearGradient id="cnTorch" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3c4" stop-opacity=".75"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient>
    <linearGradient id="cnVig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
    ${ribbonGradient('cnRibbon', flag, true)}
    ${ribbonGradient('cnRibbonH', flag, false)}
    ${extra}
  </defs>`;
}

// El <svg> de adentro recorta lo que se sale del cuadro (la banda, el guardia que entra por un lado)
const frame = (inner) =>
  `<svg class="cine-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><svg width="${W}" height="${H}" overflow="hidden">${inner}<rect width="${W}" height="${H}" fill="url(#cnVig)" pointer-events="none"/></svg></svg>`;

// ---------------------------------------------------------------------------
// Escenas
// ---------------------------------------------------------------------------

function posesion(state) {
  const flag = flagOf(state);
  const ink = ['#1d1712', '#2a211a', '#171310'];
  const sash = `<g class="cn-sash" style="${d(1.2)};${o(600, 560)}">
      <path d="M430,520 Q600,640 770,520 L780,560 Q600,690 420,560 Z" fill="url(#cnRibbonH)" stroke="#000" stroke-opacity=".25" stroke-width="2"/>
      <circle cx="600" cy="628" r="20" fill="#c9a032" stroke="#6b5416" stroke-width="3"/></g>`;
  const svg = frame(`${defs(state)}
    <rect width="${W}" height="${H}" fill="#3b2a1d"/>
    <rect width="${W}" height="520" fill="#5c4330"/>
    ${[160, 400, 800, 1040].map((x) => `<rect x="${x - 40}" y="0" width="80" height="520" fill="#4c3626"/>`).join('')}
    <g transform="translate(90,70) rotate(-4)">${flagSVG(flag, { w: 300, crest: state.crest }).replace('<svg ', '<svg x="0" y="0" ')}</g>
    <g transform="translate(830,60) rotate(4)">${flagSVG(flag, { w: 300, crest: state.crest }).replace('<svg ', '<svg x="0" y="0" ')}</g>
    <g transform="translate(548,40)">${crestSVG(state.crest, { size: 104 })}</g>
    ${flashes(11, 9, [60, 260, 1140, 560], 0.2)}
    <g class="cn-official">${person(600, 560, 3.1, '#181b22')}
      <path d="M560,432 L600,520 L640,432 Z" fill="#ece6d8"/><path d="M592,440 L608,440 L614,520 L600,540 L586,520 Z" fill="${flag.colors[0]}"/>
      <ellipse cx="520" cy="346" rx="12" ry="22" fill="${SKIN[1]}"/><ellipse cx="680" cy="346" rx="12" ry="22" fill="${SKIN[1]}"/>
      <circle cx="600" cy="343" r="80" fill="${SKIN[0]}"/><circle cx="600" cy="343" r="80" fill="url(#cnSkin)"/>
      <path d="M520,330 Q526,256 600,254 Q674,256 680,330 Q664,290 600,288 Q536,290 520,330 Z" fill="#2a2018"/>
      <path d="M572,392 Q600,404 628,392" stroke="${SKIN[1]}" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    <g class="cn-hands" style="${d(1.2)}"><ellipse cx="432" cy="540" rx="34" ry="26" fill="${SKIN[0]}"/><ellipse cx="768" cy="540" rx="34" ry="26" fill="${SKIN[0]}"/></g>
    ${sash}
    <g class="cn-sash-on" style="${d(2.3)}"><g transform="translate(560,830) rotate(24)">
      <rect x="-820" y="-75" width="1640" height="150" fill="url(#cnRibbonH)" stroke="#000" stroke-opacity=".3" stroke-width="3"/>
      <rect x="-820" y="-75" width="1640" height="40" fill="#fff" opacity=".1"/>
      <circle cx="-120" cy="0" r="44" fill="#c9a032" stroke="#6b5416" stroke-width="5"/><circle cx="-120" cy="0" r="30" fill="none" stroke="#f0d98a" stroke-width="3"/></g></g>
    <g opacity=".95">${crowd(4, 900, 9, ink, { arms: 0.35 })}</g>
    ${confetti(7, 70, flag.colors, 2.6)}`);
  return {
    svg,
    dur: 5.4,
    sounds: [[0.1, 'applause'], [1.3, 'paper'], [2.4, 'cheer'], [2.6, 'shutter'], [3.3, 'shutter']],
    title: T('Posesión', 'Taking office'),
    sub: `${state.mayorName ? `${state.mayorName} · ` : ''}${T(`${state.honorific === 'alcaldesa' ? 'Alcaldesa' : 'Alcalde'} de ${state.cityName}`, `Mayor of ${state.cityName}`)} · ${gameDate(state, 1, 1)}`,
  };
}

function investigation(state, data = {}) {
  const key = { contraloria: 'auditShort', procuraduria: 'disciplineShort', fiscalia: 'prosecutorShort' }[data.entity] || 'prosecutorShort';
  const who = I(key);
  const tab = Math.min(840, 380 + who.length * 13);
  const svg = frame(`${defs(state)}
    <rect width="${W}" height="${H}" fill="#2a1f17"/>
    <rect y="0" width="${W}" height="250" fill="#3a2b20"/>
    <path d="M0,250 L1200,250 L1200,900 L0,900 Z" fill="#5a3b24"/>
    ${[300, 420, 560, 700, 860].map((y) => `<path d="M0,${y} Q600,${y - 14} 1200,${y}" stroke="#4a3020" stroke-width="3" fill="none" opacity=".6"/>`).join('')}
    <ellipse cx="260" cy="250" rx="120" ry="16" fill="#000" opacity=".2"/>
    <ellipse cx="1050" cy="252" rx="60" ry="12" fill="#b08a3a"/><rect x="1044" y="170" width="12" height="82" fill="#b08a3a"/>
    <path d="M960,176 Q1050,120 1140,176 L1132,196 L968,196 Z" fill="#2f6a3d"/><path d="M968,196 L1132,196 L1100,214 L1000,214 Z" fill="#ffe7a8" opacity=".35"/>
    <g class="cn-shadow" style="${d(0.35)};${o(600, 520)}"><ellipse cx="600" cy="540" rx="260" ry="40" fill="#000" opacity=".35"/></g>
    <g class="cn-folder" style="${d(0.3)};${o(600, 470)}">
      <rect x="350" y="300" width="500" height="340" rx="8" fill="#c9a96a"/>
      <path d="M350,300 L350,282 Q352,270 366,270 L${tab - 20},270 Q${tab - 8},270 ${tab - 4},282 L${tab},300 Z" fill="#c9a96a"/>
      <rect x="360" y="310" width="480" height="320" rx="6" fill="#d8b874"/>
      <text x="380" y="292" font-family="Courier New, monospace" font-weight="700" font-size="20" fill="#4a3410">${esc(who.toUpperCase())}</text>
      <text x="600" y="400" text-anchor="middle" font-family="Courier New, monospace" font-size="26" fill="#5a4018">${T('EXPEDIENTE', 'CASE FILE')} N.º ${state.month}-${(state.seed % 9000) + 1000}</text>
      <text x="600" y="440" text-anchor="middle" font-family="Courier New, monospace" font-size="22" fill="#5a4018">${esc(T(`Alcaldía de ${state.cityName}`, `${state.cityName} City Hall`))}</text>
      <g class="cn-stamp" style="${d(1.5)};${o(600, 540)}"><g transform="rotate(-8 600 540)">
        <rect x="390" y="495" width="420" height="92" rx="10" fill="none" stroke="#a3201d" stroke-width="8"/>
        <text x="600" y="557" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="38" letter-spacing="2" textLength="380" lengthAdjust="spacingAndGlyphs" fill="#a3201d">${T('INVESTIGACIÓN', 'INVESTIGATION')}</text></g></g>
    </g>
    <g class="cn-flinch" style="${d(0.55)}">${deskHand(250, 780, 1)}${deskHand(950, 780, -1)}</g>`);
  return {
    svg,
    dur: 3.4,
    sounds: [[0.55, 'folder'], [0.6, 'thud'], [1.55, 'stamp']],
    title: T(`${Icap(key)} abre una investigación`, `${Icap(key)} opens an investigation`),
    sub: T('Tiene tres meses para recoger pruebas.', 'It has three months to gather evidence.'),
  };
}

function prisonBody(state) {
  const bars = [];
  for (let x = 60; x < W; x += 120) bars.push(`<rect x="${x}" y="-10" width="30" height="${H + 20}" fill="url(#cnBar)"/>`);
  return `
    <rect width="${W}" height="${H}" fill="#24272b"/>
    <path d="M0,0 L1200,0 L940,240 L260,240 Z" fill="#1c1f22"/>
    <path d="M0,900 L1200,900 L940,620 L260,620 Z" fill="#33373b"/>
    <path d="M0,0 L260,240 L260,620 L0,900 Z" fill="#2c3034"/><path d="M1200,0 L940,240 L940,620 L1200,900 Z" fill="#2c3034"/>
    <rect x="260" y="240" width="680" height="380" fill="#3a3f44"/>
    <rect x="320" y="280" width="110" height="80" fill="#9fb2c0"/>${[340, 362, 384, 406].map((x) => `<rect x="${x}" y="280" width="6" height="80" fill="#2a2d31"/>`).join('')}
    <path class="cn-beam cn-loop" style="${d(0)}" d="M320,280 L430,280 L700,620 L420,620 Z" fill="url(#cnBeam)"/>
    <g class="cn-guard" style="${d(0.8)}">
      <path class="cn-torch" style="${d(0.8)};${o(70, -40)}" d="M70,-40 L520,-170 L520,120 Z" fill="url(#cnTorch)"/>
      <g class="cn-walk cn-loop" style="${d(0.8)}">${person(0, 40, 2.3, '#101214', { cap: true })}</g>
      <rect x="58" y="-46" width="40" height="14" rx="4" fill="#0c0d0f"/>
    </g>
    <rect class="cn-sweep" style="${d(2.25)}" width="${W}" height="${H}" fill="#fff3c4"/>
    ${bars.join('')}
    <rect x="0" y="150" width="${W}" height="26" fill="url(#cnBar)" opacity=".9"/><rect x="0" y="780" width="${W}" height="26" fill="url(#cnBar)" opacity=".9"/>
    <g class="cn-grip" style="${d(0.1)}">${grip(435, 520, 1)}${grip(795, 520, -1)}</g>`;
}

function prison(state) {
  const svg = frame(`${defs(state)}<g style="--d:0s">${prisonBody(state)}</g>`);
  return {
    svg,
    dur: 5.2,
    sounds: [[0.15, 'clang'], [1.0, 'step'], [1.5, 'step'], [2.0, 'keys'], [2.5, 'step'], [3.0, 'step'], [3.5, 'step']],
    title: tr(state.status?.title) || T('Capturado', 'Arrested'),
    sub: T('Las pruebas del expediente fueron suficientes.', 'The evidence in the case file was enough.'),
  };
}

function prisonLater(state) {
  const svg = frame(`${defs(state)}
    <g class="cn-home" style="${d(0)}">
      <rect width="${W}" height="${H}" fill="#2b2433"/>
      <rect x="120" y="120" width="260" height="300" fill="#141b2e"/><circle cx="300" cy="200" r="36" fill="#e8e1c6"/>
      <rect x="120" y="120" width="260" height="300" fill="none" stroke="#5a4636" stroke-width="16"/><path d="M250,120 V420 M120,270 H380" stroke="#5a4636" stroke-width="10"/>
      <rect y="640" width="${W}" height="260" fill="#3a2c22"/>
      <g class="cn-door" style="${d(0)};${o(760, 640)}">
        <rect x="650" y="190" width="300" height="450" fill="#5a3b26"/>
        <rect x="680" y="220" width="240" height="180" fill="none" stroke="#3f2818" stroke-width="8"/><rect x="680" y="430" width="240" height="180" fill="none" stroke="#3f2818" stroke-width="8"/>
        <circle cx="905" cy="430" r="12" fill="#c9a032"/></g>
      <g class="cn-open" style="${d(2.5)}">
        <rect x="650" y="190" width="300" height="450" fill="#0e1420"/>
        <rect class="cn-siren cn-loop" style="${d(2.5)}" x="650" y="190" width="300" height="450" fill="#c0261a" opacity=".0"/>
        <rect class="cn-siren2 cn-loop" style="${d(2.5)}" x="650" y="190" width="300" height="450" fill="#1f4a9a" opacity=".0"/>
        ${person(740, 560, 1.6, '#06080c', { cap: true })}${person(870, 580, 1.7, '#06080c')}
      </g>
      <rect x="430" y="560" width="200" height="90" rx="12" fill="#6b4c3a"/><rect x="450" y="520" width="160" height="60" rx="14" fill="#7a5a46"/>
      <g transform="translate(150,650)"><rect width="16" height="150" fill="#3a2b20"/><path d="M-40,0 L56,0 L30,-70 L-14,-70 Z" fill="#c9a96a" opacity=".9"/></g>
    </g>
    <g class="cn-later" style="--d:3.6s">${prisonBody(state)}</g>`);
  return {
    svg,
    dur: 8.4,
    sounds: [[1.1, 'knock'], [1.45, 'knock'], [1.8, 'knock'], [2.6, 'siren'], [3.7, 'clang'], [4.6, 'step'], [5.1, 'step'], [5.6, 'keys'], [6.1, 'step']],
    title: tr(state.status?.title) || T('Tres años después…', 'Three years later…'),
    sub: T('El expediente seguía ahí.', 'The case file was still there.'),
  };
}

function removal(state) {
  const who = state.honorific === 'alcaldesa' ? T('DE LA ALCALDESA', 'OF THE MAYOR') : T('DEL ALCALDE', 'OF THE MAYOR');
  const svg = frame(`${defs(state)}
    <rect width="${W}" height="${H}" fill="#4a3a2a"/>
    <rect y="760" width="${W}" height="140" fill="#2d2118"/>
    <rect x="370" y="60" width="460" height="760" fill="#6f5238"/>
    <rect x="400" y="90" width="400" height="730" fill="#5a3b26"/>
    <rect x="440" y="130" width="320" height="230" fill="#c9cfc8" opacity=".85"/>
    <text x="600" y="220" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="40" letter-spacing="6" fill="#4a3410">${T('DESPACHO', 'OFFICE')}</text>
    <text x="600" y="270" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="${who.length > 12 ? 26 : 30}" letter-spacing="3" fill="#4a3410">${who}</text>
    <rect class="cn-glass cn-loop" style="${d(2.6)}" x="440" y="130" width="320" height="230" fill="#fff"/>
    <rect x="440" y="420" width="140" height="300" fill="none" stroke="#3f2818" stroke-width="8"/><rect x="620" y="420" width="140" height="300" fill="none" stroke="#3f2818" stroke-width="8"/>
    <circle cx="770" cy="470" r="14" fill="#c9a032"/>
    <g class="cn-plate" style="${d(0.9)};${o(470, 380)}">
      <rect x="460" y="372" width="280" height="50" rx="4" fill="#c9a032" stroke="#6b5416" stroke-width="3"/>
      <text x="600" y="405" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="22" fill="#3a2a10">${esc(state.cityName)}</text>
      <circle cx="474" cy="397" r="5" fill="#6b5416"/><circle class="cn-screw" style="${d(0.6)}" cx="726" cy="397" r="5" fill="#6b5416"/>
    </g>
    ${flashes(21, 7, [100, 200, 1100, 700], 2.4)}
    <g fill="#0d0b0a">${person(70, 820, 3.4, '#0d0b0a')}${person(1130, 830, 3.4, '#0d0b0a')}</g>`);
  return {
    svg,
    dur: 4.6,
    sounds: [[0.6, 'click'], [2.2, 'clatter'], [2.7, 'shutter'], [3.1, 'shutter'], [3.6, 'shutter']],
    title: tr(state.status?.title) || T('Destitución', 'Removed from office'),
    sub: T(`${Icap('discipline')} lo inhabilitó para ejercer cargos públicos.`, `${Icap('discipline')} barred you from public service.`),
  };
}

function bankruptcy(state) {
  const svg = frame(`${defs(state)}
    <rect width="${W}" height="${H}" fill="#2a241e"/>
    <rect y="700" width="${W}" height="200" fill="#1d1813"/>
    <rect x="330" y="140" width="540" height="600" rx="14" fill="#4f5358"/>
    <rect x="360" y="170" width="480" height="540" rx="8" fill="#16181b"/>
    <rect x="380" y="360" width="440" height="12" fill="#3a3d42"/><rect x="380" y="540" width="440" height="12" fill="#3a3d42"/>
    <path d="M330,150 L150,210 L150,700 L330,740 Z" fill="#5d6268"/><circle cx="240" cy="440" r="54" fill="#3a3d42" stroke="#9aa0a8" stroke-width="6"/>
    ${[0, 60, 120, 180, 240, 300].map((a) => `<line x1="240" y1="440" x2="${(240 + 40 * Math.cos((a * Math.PI) / 180)).toFixed(1)}" y2="${(440 + 40 * Math.sin((a * Math.PI) / 180)).toFixed(1)}" stroke="#9aa0a8" stroke-width="5"/>`).join('')}
    <g class="cn-moth" style="${d(0.5)}"><path d="M0,0 Q-22,-18 -30,2 Q-18,10 0,0 Q22,-18 30,2 Q18,10 0,0" fill="#b8ab90"/><circle r="4" fill="#6b5f48"/></g>
    <g class="cn-stamp" style="${d(2.0)};${o(600, 440)}"><g transform="rotate(-14 600 440)">
      <rect x="250" y="370" width="700" height="140" fill="#efe6cf" stroke="#a3201d" stroke-width="8"/>
      <text x="600" y="445" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="58" letter-spacing="6" fill="#a3201d">${T('INTERVENIDA', 'TAKEN OVER')}</text>
      <text x="600" y="490" text-anchor="middle" font-family="Courier New, monospace" font-weight="700" font-size="24" fill="#4a3410">${esc(I('gobName').toUpperCase())}</text></g></g>`);
  return {
    svg,
    dur: 4.2,
    sounds: [[0.2, 'creak'], [2.1, 'stamp']],
    title: tr(state.status?.title) || T('Quiebra', 'Bankruptcy'),
    sub: T('Las arcas municipales quebraron.', 'The town coffers went bust.'),
  };
}

function recall(state) {
  const r = lcg(31);
  let ballots = '';
  for (let i = 0; i < 22; i++) {
    const x = 560 + (r() - 0.5) * 60;
    ballots += `<g class="cn-ballot" style="${d((0.3 + i * 0.16).toFixed(2))};${o(x, 120)}"><rect x="${x - 34}" y="80" width="68" height="44" fill="#f3efe4" stroke="#6b5338" stroke-width="2"/><text x="${x}" y="111" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="22" fill="#9e2a2b">${T('SÍ', 'YES')} ✓</text></g>`;
  }
  const svg = frame(`${defs(state)}
    <rect width="${W}" height="${H}" fill="#4a5a6a"/>
    <rect y="0" width="${W}" height="520" fill="#7d8fa0"/>
    <g opacity=".9">${crowd(9, 640, 11, ['#2c3440', '#252c36', '#323a46'], { arms: 0.3, signs: [T('¡REVOCATORIA!', 'RECALL!'), T('¡FUERA!', 'OUT!'), T('¡YA!', 'NOW!')] })}</g>
    <rect y="700" width="${W}" height="200" fill="#3b2f24"/>
    <rect x="380" y="420" width="440" height="380" rx="10" fill="#a9bfcb" opacity=".78" stroke="#e8f2f6" stroke-width="5"/>
    <rect class="cn-fill" style="${d(0.5)};${o(600, 800)}" x="386" y="430" width="428" height="366" fill="#f3efe4" opacity=".95"/>
    ${Array.from({ length: 9 }, (_, i) => `<path class="cn-fill" style="${d(0.5)};${o(600, 800)}" d="M${396 + i * 46},${470 + (i % 3) * 30} l36,-8" stroke="#9e2a2b" stroke-width="3"/>`).join('')}
    <rect x="370" y="400" width="460" height="34" rx="6" fill="#2a1d12"/><rect x="520" y="410" width="160" height="12" fill="#0d0907"/>
    ${ballots}
    <g class="cn-pile" style="${d(3.6)}">${[0, 1, 2, 3, 4].map((i) => `<rect x="${440 + i * 70}" y="${372 - (i % 2) * 14}" width="68" height="44" fill="#f3efe4" stroke="#6b5338" stroke-width="2" transform="rotate(${(i - 2) * 9} ${474 + i * 70} ${394})"/>`).join('')}</g>`);
  return {
    svg,
    dur: 4.8,
    sounds: [[0.1, 'chant'], [0.5, 'paper'], [1.5, 'paper'], [2.5, 'paper'], [3.6, 'thud']],
    title: tr(state.status?.title) || T('Revocatoria del mandato', 'Recall election'),
    sub: T('Los ciudadanos firmaron en masa.', 'Citizens signed en masse.'),
  };
}

function electionLoss(state) {
  const flag = flagOf(state);
  const a = Math.round(state.approval);
  const ours = Math.max(8, Math.min(48, a));
  const svg = frame(`${defs(state)}
    <rect width="${W}" height="${H}" fill="#2b2119"/>
    <rect x="200" y="60" width="800" height="380" rx="12" fill="#0f1518" stroke="#3a3f44" stroke-width="10"/>
    <text x="600" y="120" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="34" fill="#e8e1c6">${T('ELECCIONES', 'ELECTION')} · ${esc(state.cityName)}</text>
    <text x="250" y="200" font-family="Courier New, monospace" font-size="24" fill="#cfd6da">${T('Su movimiento', 'Your movement')}</text>
    <rect x="250" y="215" width="700" height="44" fill="#1d262b"/><rect class="cn-bar" style="${d(0.4)};${o(250, 237)}" x="250" y="215" width="${(700 * ours) / 100}" height="44" fill="${flag.colors.find((c) => c !== '#f3efe4') || flag.colors[0]}"/>
    <text x="250" y="310" font-family="Courier New, monospace" font-size="24" fill="#cfd6da">${T('Oposición', 'Opposition')}</text>
    <rect x="250" y="325" width="700" height="44" fill="#1d262b"/><rect class="cn-bar" style="${d(0.4)};${o(250, 347)}" x="250" y="325" width="${(700 * (100 - ours)) / 100}" height="44" fill="#7a6f8f"/>
    <text class="cn-pop" style="${d(2.1)};${o(600, 410)}" x="600" y="418" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="34" fill="#e2c35a">${T('GANA LA OPOSICIÓN', 'THE OPPOSITION WINS')}</text>
    <path d="M0,560 L1200,560 L1200,900 L0,900 Z" fill="#5a3b24"/>
    <g transform="translate(1020,380)"><path d="M0,180 L120,180 L60,150 Z" fill="#2f5a34"/><rect x="56" y="40" width="8" height="140" fill="#b08a3a"/><path d="M-10,40 Q60,-10 130,40 Z" fill="#2f6a3d"/>
      <ellipse class="cn-lamp" style="${d(3.6)}" cx="60" cy="130" rx="150" ry="80" fill="url(#cnGlow)" opacity=".22"/></g>
    <g transform="translate(300,600)"><path d="M0,0 L340,0 L320,240 L20,240 Z" fill="#a07a4a"/><path d="M0,0 L-60,-70 L280,-70 L340,0 Z" fill="#b58c58"/><path d="M340,0 L400,-60 L380,170 L320,240 Z" fill="#8a6a40"/></g>
    <g class="cn-pack" style="${d(2.6)};${o(470, 560)}"><rect x="380" y="500" width="200" height="44" rx="4" fill="#c9a032" stroke="#6b5416" stroke-width="3"/><text x="480" y="530" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="18" fill="#3a2a10">${esc(state.cityName)}</text></g>
    <g class="cn-pack" style="${d(2.6)}">${deskHand(390, 640, 1)}${deskHand(590, 640, -1)}</g>
    <rect class="cn-dark" style="${d(3.6)}" width="${W}" height="${H}" fill="#000"/>`);
  return {
    svg,
    dur: 5,
    sounds: [[0.4, 'tick'], [2.1, 'nope'], [2.6, 'paper'], [3.6, 'click']],
    title: tr(state.status?.title) || T('Derrota en las urnas', 'Defeat at the polls'),
    sub: T(`${a}% de aprobación no alcanzó.`, `${a}% approval was not enough.`),
  };
}

function electionWin(state) {
  const flag = flagOf(state);
  const r = lcg(77);
  let fire = '';
  for (let k = 0; k < 6; k++) {
    const cx = 150 + r() * 900;
    const cy = 90 + r() * 260;
    const c = k % 3 === 2 ? '#e2c35a' : flag.colors[k % flag.colors.length];
    let sparks = '';
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI * 2) / 14;
      sparks += `<circle cx="${(cx + 90 * Math.cos(a)).toFixed(1)}" cy="${(cy + 90 * Math.sin(a)).toFixed(1)}" r="6" fill="${c}"/>`;
    }
    fire += `<g class="cn-burst cn-loop" style="${d((r() * 3).toFixed(2))};animation-duration:${(2 + r() * 1.2).toFixed(2)}s;${o(cx, cy)}">${sparks}<circle cx="${cx}" cy="${cy}" r="14" fill="#fff8d8"/></g>`;
  }
  const ribbon = `<path d="M560,420 L640,420 L630,560 L600,590 L570,560 Z" fill="url(#cnRibbon)" stroke="#000" stroke-opacity=".3" stroke-width="2"/>`; // franjas a lo largo de la cinta (verticales)
  const medal = `<circle cx="600" cy="640" r="62" fill="#c9a032" stroke="#6b5416" stroke-width="6"/><circle cx="600" cy="640" r="46" fill="none" stroke="#f0d98a" stroke-width="4"/>
    <g transform="translate(570,604) scale(.6)">${crestSVG(state.crest, { size: 100 }).replace('<svg ', '<svg x="0" y="0" ')}</g>`;
  const svg = frame(`${defs(state)}
    <rect width="${W}" height="${H}" fill="#121a2e"/>
    <rect y="420" width="${W}" height="480" fill="#1a2238"/>
    <g fill="#0f1424"><rect x="380" y="240" width="440" height="260"/><path d="M360,250 L600,150 L840,250 Z"/><rect x="570" y="90" width="60" height="80"/></g>
    ${[420, 500, 580, 660, 740].map((x) => `<rect x="${x}" y="300" width="40" height="70" fill="#e2c35a" opacity=".55"/>`).join('')}
    ${fire}
    <g opacity=".95">${crowd(13, 720, 12, ['#090c16', '#0c1020', '#070a12'], { arms: 0.6 })}</g>
    <g class="cn-case" style="${d(0.4)}">
      <ellipse cx="400" cy="760" rx="60" ry="40" fill="${SKIN[0]}"/><ellipse cx="800" cy="760" rx="60" ry="40" fill="${SKIN[0]}"/>
      <rect x="380" y="560" width="440" height="230" rx="16" fill="#5e1622"/><rect x="400" y="580" width="400" height="190" rx="10" fill="#2a0a10"/>
      <path d="M380,560 L820,560 L780,420 L420,420 Z" fill="#6e1a28"/>
    </g>
    <g class="cn-medal" style="${d(0.4)};${o(600, 640)}">${ribbon}${medal}</g>
    ${confetti(19, 80, flag.colors, 2.4)}`);
  return {
    svg,
    dur: 5.6,
    sounds: [[0.2, 'firework'], [0.9, 'cheer'], [1.4, 'firework'], [2.5, 'applause'], [2.8, 'firework'], [3.9, 'firework']],
    title: tr(state.status?.title) || T('Elecciones: su movimiento gana', 'Election: your movement wins'),
    sub: `${T('Condecoración al mérito cívico', 'Civic Merit Award')} · ${state.mayorName ? `${state.mayorName} · ` : ''}${state.cityName}`,
  };
}

const SCENES = {
  posesion,
  investigation,
  prison,
  prison_later: prisonLater,
  removal,
  bankruptcy,
  recall,
  election_loss: electionLoss,
  election_win: electionWin,
};
export const SCENE_IDS = Object.keys(SCENES);

/** La escena del final de la partida (según la causa), o null. */
export const endingScene = (state) => (state.status && SCENES[state.status.cause] ? state.status.cause : null);

export function sceneFor(state, id, data = {}) {
  const f = SCENES[id];
  if (!f) return null;
  const s = f(state, data);
  return { id, lang: getLang(), ...s };
}

// ---------------------------------------------------------------------------
// Rueda de prensa: franja de periodistas con micrófonos encima de las preguntas (en bucle)
// ---------------------------------------------------------------------------
export function pressCrowdSVG(state, outlet = '') {
  const flag = flagOf(state);
  const r = lcg(state.month * 31 + 7);
  const cols = ['#1d1b22', '#24212a', '#19171d', '#2a262f', '#201d25'];
  const tags = ['#9e2a2b', '#1f4a9a', '#2f6a3d', '#c17a1a', '#5b3a64'];
  let people = '';
  let mics = '';
  for (let i = 0; i < 6; i++) {
    const x = 70 + i * 212 + (r() - 0.5) * 30;
    people += `<g class="cn-bob cn-loop" style="${d((r() * 0.6).toFixed(2))};animation-duration:${(1.4 + r()).toFixed(2)}s">${person(x, 250, 1 + r() * 0.25, cols[i % cols.length])}</g>`;
    const tx = 600 + (x - 600) * 0.35;
    const tag = tags[i % tags.length];
    const label = i === 2 && outlet ? outlet.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase() : String.fromCharCode(65 + Math.floor(r() * 26)) + (i + 2);
    mics += `<g class="cn-mic cn-loop" style="${d((r() * 0.8).toFixed(2))};animation-duration:${(1.2 + r() * 0.8).toFixed(2)}s;${o(x, 230)}">
      <path d="M${x},230 L${tx},300" stroke="#111" stroke-width="12" stroke-linecap="round"/>
      <rect x="${x - 30 + (tx - x) * 0.45}" y="${232 + 70 * 0.45 - 18}" width="60" height="36" rx="5" fill="${tag}" transform="rotate(${((tx - x) / 12).toFixed(1)} ${x + (tx - x) * 0.45} ${232 + 70 * 0.45})"/>
      <text x="${x + (tx - x) * 0.45}" y="${232 + 70 * 0.45 + 7}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="18" fill="#fff" transform="rotate(${((tx - x) / 12).toFixed(1)} ${x + (tx - x) * 0.45} ${232 + 70 * 0.45})">${esc(label)}</text>
      <ellipse cx="${tx}" cy="300" rx="20" ry="26" fill="#2b2b2e"/><ellipse cx="${tx - 5}" cy="292" rx="6" ry="9" fill="#55575c"/></g>`;
  }
  return `<svg class="press-crowd" viewBox="0 0 ${W} 336" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><radialGradient id="cnGlow"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="336" fill="#3a2d22"/>
    <rect width="${W}" height="336" fill="${flag.colors[0]}" opacity=".12"/>
    <rect y="250" width="${W}" height="86" fill="#000" opacity=".25"/>
    ${people}
    <g style="--d:0s">${flashes(state.month + 3, 8, [40, 40, 1160, 200], 0)}</g>
    ${mics}</svg>`;
}
