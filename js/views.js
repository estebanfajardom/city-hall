// Plantillas HTML: documentos (con su presentación), contenedores, periódico y pantallas.
// Textos de interfaz con T('es', 'en'); textos guardados en la partida con tr() (ver i18n.js).
import { BUILDINGS } from './data/buildings.js';
import { TRADE_KINDS, relationLabel } from './data/cities.js';
import { POLICIES } from './data/policies.js';
import { TERRAIN } from './data/terrain.js';
import { DIFFICULTIES, DURATIONS } from './data/difficulty.js';
import { gameDate } from './data/names.js';
import { sectorName } from './map.js';
import { computeBalance } from './economy.js';
import { crestSVG, logoSVG, sealSVG } from './crest.js';
import { money, signedMoney, signed, num, esc, paragraphs } from './format.js';
import { T, tr, getLang, LANGS } from './i18n.js';
import { I, Icap, deI } from './data/countries.js';
import { flagOf, ribbonCSS, flagSVG, countryFlagSVG, PALETTE, LAYOUTS } from './flags.js';
import { pressCrowdSVG } from './cinema.js';
import { COUNTRIES, COUNTRY_IDS } from './data/countries.js';
import { VERSION, AUTHOR } from './version.js';
import { offerFigures, RESCUE_CONDITIONS } from './offers.js';
import { bribePoints, integrityLevel, entityName, dossierOf } from './corruption.js';
import { DISASTERS, damagedBuildings, crewsFor } from './risk.js';
import { glyph, disasterIcon } from './icons.js';
import { PROMISES, planStatus, KEPT, BROKEN, PRESS_TOPIC } from './plan.js';
import { shownOf, issuerOf, invoiceDate, nitOf, MAJORITY, DEAL_CORRUPTION } from './papers.js';

// Cómo le escriben al jugador. v0.6.0: con su nombre si lo dio (las partidas de antes no lo tienen)
const honor = (state) => {
  const she = state.honorific === 'alcaldesa';
  const n = state.mayorName ? esc(state.mayorName) : '';
  const base = she
    ? { title: T('Señora Alcaldesa', 'Madam Mayor'), office: T('Despacho de la Alcaldesa', "Mayor's Office"), sign: T('PARA FIRMA DE LA ALCALDESA', "FOR THE MAYOR'S SIGNATURE") }
    : { title: T('Señor Alcalde', 'Mr. Mayor'), office: T('Despacho del Alcalde', "Mayor's Office"), sign: T('PARA FIRMA DEL ALCALDE', "FOR THE MAYOR'S SIGNATURE") };
  if (!n) return base;
  return {
    ...base,
    title: T(`${she ? 'Señora Alcaldesa' : 'Señor Alcalde'} ${n}`, `Mayor ${n}`),
    office: T(`${n}, ${she ? 'Alcaldesa' : 'Alcalde'}`, `${n}, Mayor`),
  };
};

const cityHallOf = (name) => T(`Alcaldía de ${name}`, `City Hall of ${name}`);
const perMonth = () => T('/mes', '/month');
const tPerMonth = () => T('t/mes', 't/month');

// ---------------------------------------------------------------------------
// Efectos de una obra en una línea (tarjeta de convenios y obras)
// ---------------------------------------------------------------------------
export function shortEffects(m = {}) {
  const parts = [];
  if (m.money) parts.push(`${signedMoney(m.money)}${perMonth()}`);
  if (m.energy) parts.push(`${signed(m.energy)} MW`);
  if (m.wasteCap) parts.push(T(`+${num(m.wasteCap)} t basura`, `+${num(m.wasteCap)} t waste`));
  if (m.waste) parts.push(T(`genera ${num(m.waste)} t`, `makes ${num(m.waste)} t`));
  if (m.pollution) parts.push(T(`contaminación ${signed(m.pollution)}`, `pollution ${signed(m.pollution)}`));
  if (m.approval) parts.push(T(`aprobación ${signed(m.approval)}`, `approval ${signed(m.approval)}`));
  return parts.join(', ') || T('sin efectos mensuales', 'no monthly effects');
}

// ---------------------------------------------------------------------------
// Ficha (v0.5 "Menos papel"): lo esencial en íconos arriba de cada documento, para decidir mirando.
// Los que juegan decían que había mucho texto. Nunca revela lo oculto (suelos, trampas, honradez).
// ---------------------------------------------------------------------------
export const chip = (icon, text, tone = '', title = '') =>
  `<span class="chip ${tone}"${title ? ` title="${esc(title)}"` : ''}><i aria-hidden="true">${glyph(icon)}</i>${text}</span>`;
const none = () => chip('·', T('sin cambios', 'no change'), 'muted');

/** rows: [{ label, chips[] }]; las filas sin chips no se dibujan. */
export function ficha(rows, note = '') {
  const body = rows
    .filter((r) => r && r.chips.length)
    .map((r) => `<div class="ficha-row"${r.title ? ` title="${esc(r.title)}"` : ''}><span class="ficha-label">${r.label}</span><span class="chips">${r.chips.join('')}</span></div>`)
    .join('');
  return body ? `<div class="ficha">${body}${note ? `<p class="ficha-note">${note}</p>` : ''}</div>` : '';
}

// Para un modificador temporal: qué tan bueno es subir cada indicador
const MOD = {
  money: { icon: '💰', up: true, f: (v) => `${signedMoney(v)}${perMonth()}` },
  wasteCap: { icon: '🗑', up: true, f: (v) => T(`capacidad ${signed(v)} t/mes`, `capacity ${signed(v)} t/month`) },
  wasteGen: { icon: '🗑', up: false, f: (v) => T(`basura ${signed(v)} t/mes`, `waste ${signed(v)} t/month`) },
  energyProd: { icon: '⚡', up: true, f: (v) => `${signed(v)} MW` },
  energyDemand: { icon: '⚡', up: false, f: (v) => T(`demanda ${signed(v)} MW`, `demand ${signed(v)} MW`) },
  pollution: { icon: '🏭', up: false, f: (v) => `${signed(v)}${perMonth()}` },
  approval: { icon: '😊', up: true, f: (v) => `${signed(v)}${perMonth()}` },
  growth: { icon: '👥', up: true, f: (v) => `${signed(+(v * 100).toFixed(1))}%${perMonth()}` },
};
const tone = (v, upIsGood = true) => (v > 0 === upIsGood ? 'good' : 'bad');

/** Efectos inmediatos de decretos, peticiones y cartas (formato de applyEffects). */
export function effectChips(e = {}, state = null) {
  const c = [];
  if (e.money) c.push(chip('💰', signedMoney(e.money), tone(e.money)));
  if (e.approval) c.push(chip('😊', signed(e.approval), tone(e.approval)));
  if (e.taxRate) c.push(chip('🧾', T(`recaudo ${signed(Math.round(e.taxRate * 100))}%`, `revenue ${signed(Math.round(e.taxRate * 100))}%`), tone(e.taxRate)));
  if (e.expenses) c.push(chip('💸', T(`gasto ${signedMoney(e.expenses)}/mes`, `spending ${signedMoney(e.expenses)}/month`), tone(e.expenses, false)));
  if (e.pollution) c.push(chip('🏭', signed(e.pollution), tone(e.pollution, false)));
  if (e.oldLandfill) c.push(chip('🗑', T(`vertedero ${signed(e.oldLandfill)} t/mes`, `dump ${signed(e.oldLandfill)} t/month`), tone(e.oldLandfill)));
  if (e.pop) c.push(chip('👥', signed(e.pop), tone(e.pop)));
  if (e.reforest) c.push(chip('🌳', T(`${e.reforest} sectores de bosque`, `${e.reforest} forest sectors`), 'good'));
  if (e.prep) c.push(chip(PREP_CHIP[e.prep].icon, tr(PREP_CHIP[e.prep].label), 'good'));
  for (const [city, d] of Object.entries(e.relation || {})) {
    c.push(chip('🤝', `${esc(state?.neighbors?.[city]?.name || city)} ${signed(d)}`, tone(d)));
  }
  for (const m of e.mod ? [].concat(e.mod) : []) {
    const k = MOD[m.stat];
    if (k) c.push(chip(k.icon, `${k.f(m.value)} · ${T(`${m.months} meses`, `${m.months} months`)}`, tone(m.value, k.up), tr(m.label)));
  }
  return c;
}

// Prevención de desastres (v0.7)
const PREP_CHIP = {
  bomberos: { icon: '🚒', label: { es: '+1 cuadrilla en emergencias', en: '+1 crew in emergencies' } },
  alerta: { icon: '📡', label: { es: 'aviso antes del desastre', en: 'warning before a disaster' } },
  diques: { icon: '🧱', label: { es: 'inundación: mitad del daño', en: 'flood: half the damage' } },
  sismo: { icon: '🏗', label: { es: 'terremoto: mitad del daño', en: 'earthquake: half the damage' } },
  seguro: { icon: '🛡', label: { es: 'el seguro paga 60% de la reconstrucción', en: 'insurance pays 60% of rebuilding' } },
};

/** Lo que una obra da cada mes (en condiciones ideales) y al inaugurarla. */
function buildingChips(m = {}, onBuild = {}) {
  const c = [];
  if (m.money) c.push(chip('💰', `${signedMoney(m.money)}${perMonth()}`, tone(m.money)));
  if (m.energy) c.push(chip('⚡', `${signed(m.energy)} MW`, tone(m.energy)));
  if (m.wasteCap) c.push(chip('🗑', T(`+${num(m.wasteCap)} t/mes de capacidad`, `+${num(m.wasteCap)} t/month capacity`), 'good'));
  if (m.waste) c.push(chip('🗑', T(`genera ${num(m.waste)} t/mes`, `makes ${num(m.waste)} t/month`), 'bad'));
  if (m.pollution) c.push(chip('🏭', signed(m.pollution), tone(m.pollution, false)));
  if (m.approval) c.push(chip('😊', signed(m.approval), tone(m.approval)));
  if (m.growth) c.push(chip('👥', `+${(m.growth * 100).toFixed(1)}%${perMonth()}`, 'good'));
  if (onBuild.pop) c.push(chip('👥', `+${num(onBuild.pop)}`, 'good'));
  if (onBuild.approval) c.push(chip('📣', signed(onBuild.approval), tone(onBuild.approval), T('Reacción al anunciarla', 'Reaction to the announcement')));
  return c;
}

// ---------------------------------------------------------------------------
// Remitente, membretes, firmas
// ---------------------------------------------------------------------------
function sender(doc, state) {
  if (doc.kind === 'proposal' || (doc.contractor !== undefined && doc.kind === 'letter')) {
    const c = state.contractors[doc.contractor];
    return { type: 'contractor', name: c.name, logo: c.logo };
  }
  if (doc.city) {
    const n = state.neighbors[doc.city];
    return {
      type: 'neighbor',
      name: cityHallOf(n.name),
      city: n.name,
      crest: n.crest,
      office: n.mayor.female ? T('Despacho de la Alcaldesa', "Mayor's Office") : T('Despacho del Alcalde', "Mayor's Office"),
    };
  }
  if (doc.ours) return { type: 'ours', name: cityHallOf(state.cityName), unit: tr(doc.from), crest: state.crest };
  return { type: 'external', name: tr(doc.from) };
}

function letterhead(doc, state) {
  const s = sender(doc, state);
  const office = () => esc(s.unit || T('Despacho', 'Office'));
  switch (doc.letterhead) {
    case 'contractor':
      return `<header class="lh lh-contractor">${logoSVG(s.name, s.logo, 48)}
        <div><div class="lh-name">${esc(s.name)}</div>
        <div class="lh-sub">${I('taxId')} ${nitOf(s.logo)} · ${T('Ingeniería y construcción', 'Engineering and construction')}</div></div></header>`;
    case 'bank':
      return `<header class="lh lh-contractor lh-bank">${logoSVG(doc.lender, doc.logo || 0, 48)}
        <div><div class="lh-name">${esc(doc.lender)}</div>
        <div class="lh-sub">${T('Banca para el sector público · Vigilada por la Superintendencia Financiera', 'Public sector banking · Supervised by the Financial Superintendency')}</div></div></header>`;
    case 'calligraphic':
      return `<header class="lh lh-calli">${crestSVG(s.crest, { size: 44 })}
        <div class="lh-script">${esc(s.name)}</div><div class="lh-rule"></div><div class="lh-sub">${s.office || office()}</div></header>`;
    case 'modern':
      return `<header class="lh lh-modern">${crestSVG(s.crest || state.crest, { size: 34 })}
        <div><div class="lh-name">${esc(s.name)}</div><div class="lh-sub">${esc(s.unit || tr(doc.from) || '')}</div></div></header>`;
    case 'classic':
      if (!s.crest) {
        return `<header class="lh lh-classic lh-nocrest"><div><div class="lh-name">${esc(s.name)}</div>
          <div class="lh-sub">${T('Correspondencia oficial', 'Official correspondence')}</div></div></header>`;
      }
      return `<header class="lh lh-classic">${crestSVG(s.crest, { size: 40 })}
        <div class="lh-center"><div class="lh-name">${s.type === 'ours' || s.type === 'neighbor' ? T('Alcaldía Municipal', 'Municipality of') : esc(s.name)}</div>
        <div class="lh-big">${esc(s.city || (s.type === 'ours' ? state.cityName : ''))}</div>
        <div class="lh-sub">${s.type === 'ours' ? office() : s.office}</div></div>
        <div class="lh-dept">${I('letterhead')}</div></header>`;
    default:
      return '';
  }
}

function radicado(doc, state) {
  if (doc.ours || doc.style === 'hand' || doc.kind === 'bribe') return '';
  return `<div class="radicado"><b>${esc(cityHallOf(state.cityName).toUpperCase())}</b>
    <span>${T('Radicado N.º', 'Filing No.')} ${doc.folio}</span><span>${gameDate(state, doc.month, Math.min(28, doc.day + 1))}</span><span>${T('Folios', 'Pages')}: ${1 + (doc.folio % 4)}</span></div>`;
}

function signature(doc, state) {
  if (!doc.signer) return '';
  const s = sender(doc, state);
  const seal = s.type === 'neighbor' || s.type === 'ours' ? sealSVG(s.name, doc.wax === '#2c3f73' ? '#2c3f73' : '#4b3a8c', 96) : '';
  return `<div class="sign">
    <div class="sign-close">${doc.style === 'hand' ? T('Agradecemos su atención,', 'Thank you for your attention,') : T('Atentamente,', 'Sincerely,')}</div>
    <div class="sign-ink">${esc(doc.signer.name.split(' ').slice(0, 2).join(' '))}</div>
    <div class="sign-name">${esc(doc.signer.name)}</div><div class="sign-role">${esc(tr(doc.signer.role))}</div>
    ${seal ? `<div class="sign-seal">${seal}</div>` : ''}
  </div>`;
}

function docShell(doc, state, inner, extraClass = '') {
  const p = doc.paper || { tone: '#f6efdc', age: 0.3, folds: false };
  const coffee = doc.folio % 9 === 0 ? '<i class="coffee"></i>' : '';
  return `<article class="doc doc-${doc.kind} style-${doc.style} ${p.folds ? 'folded' : ''} ${extraClass}"
      style="--tilt:${doc.tilt || 0}deg; --paper:${p.tone}; --age:${p.age}">
    ${coffee}
    ${radicado(doc, state)}
    ${letterhead(doc, state)}
    ${inner}
  </article>`;
}

function dateLine(doc, state, place) {
  return `<p class="date-line">${esc(place)}, ${gameDate(state, doc.month, doc.day)}</p>`;
}

const subject = (text) => `<p class="subject"><b>${T('Asunto:', 'Subject:')}</b> ${text}</p>`;

// ---------------------------------------------------------------------------
// Documentos por tipo
// ---------------------------------------------------------------------------
function proposalDoc(doc, state, counterOpen) {
  const def = BUILDINGS[doc.type];
  const terrain = doc.claimedTerrain ? tr(TERRAIN[doc.claimedTerrain].name).toLowerCase() : '';
  const soil = doc.relocated
    ? `<i>${T('Pendiente: la obra fue reubicada por el Despacho.', 'Pending: the project was relocated by the Office.')}</i>`
    : T(`«Terreno de ${terrain}, apto para la obra.»`, `“Terrain: ${terrain}. Suitable for the project.”`);
  return docShell(
    doc,
    state,
    `${ficha(
      [
        {
          label: T('La obra', 'Project'),
          chips: [
            chip(`b_${doc.type}`, tr(def.name)),
            chip('📍', sectorName(doc.x, doc.y)),
            chip('💰', signedMoney(-doc.cost), 'bad'),
            ...(doc.quarry ? [chip('🪨', T('piedra de la cantera −15%', 'quarry stone −15%'), 'good')] : []),
          ],
        },
        { label: T('Cada mes', 'Every month'), chips: buildingChips(def.monthly, def.onBuild) },
      ],
      T('Cada mes: si el terreno es bueno. Revíselo en el plano.', 'Every month: if the ground is good. Check it on the map.'),
    )}
    ${dateLine(doc, state, T('Ciudad', 'City'))}
    ${subject(T(`Licencia de construcción: ${tr(def.name)}`, `Building permit: ${tr(def.name)}`))}
    <dl class="fields">
      <dt>${T('Ubicación', 'Location')}</dt><dd><span class="sector-tag">${T('Sector', 'Sector')} ${sectorName(doc.x, doc.y)}</span>${doc.relocated ? ` <em>${T('(reubicada)', '(relocated)')}</em>` : ''}</dd>
      <dt>${T('Estudio de suelos', 'Soil study')}</dt><dd>${soil}</dd>
      <dt>${T('Presupuesto', 'Budget')}</dt><dd><b>${money(doc.cost)}</b>${doc.round > 1 ? ` <em>${T('(renegociado)', '(renegotiated)')}</em>` : ''}</dd>
    </dl>
    <p class="desc">${tr(def.desc)}</p>
    ${doc.note ? `<p class="note-typed">${esc(tr(doc.note))}</p>` : ''}
    ${signature(doc, state)}
    <div class="postit">${tr(def.hint)}<span>— ${T('Asesor técnico', 'Technical advisor')}</span></div>
    ${counterOpen ? counterForm(doc) : ''}`,
  );
}

const RES_ICON = { wood: 'wood', mineral: 'ore', oil: 'oil', salt: 'salt' };

function tradeDoc(doc, state, counterOpen) {
  const n = state.neighbors[doc.city];
  const k = TRADE_KINDS[doc.tradeKind];
  const total = doc.amount * doc.price * (k.weReceive ? 1 : -1);
  const bal = computeBalance(state);
  // Lo que el convenio mueve: energía que sale o entra, basura que llega o se va
  const waste = k.resource === 'waste';
  // Color según lo que le pasaría hoy: rojo si vender energía deja al pueblo sin luz o si recibir
  // basura desborda el vertedero; verde si comprar o enviar alivia
  const short = waste ? k.weReceive && bal.wasteGen + doc.amount > bal.wasteCap : k.weReceive && bal.energyProd - doc.amount < bal.energyDemand;
  const resTone = short ? 'bad' : k.weReceive ? '' : 'good';
  let resChip;
  let today;
  if (k.needs) {
    // v0.6: venta de recursos. Lo que importa es cuánto aguanta la obra que los saca.
    const src = state.buildings.filter((b) => b.type === k.needs && !b.depleted);
    const reserve = src.length && src.every((b) => b.reserve != null) ? Math.max(...src.map((b) => b.reserve)) : null;
    resChip = chip(RES_ICON[k.resource] || '📦', T(`vendemos ${doc.amount} ${tr(k.unit)}`, `we sell ${doc.amount} ${tr(k.unit)}`));
    today = !src.length
      ? chip(`b_${k.needs}`, T(`${tr(BUILDINGS[k.needs].name)}: sin producir`, `${tr(BUILDINGS[k.needs].name)}: not producing`), 'bad')
      : reserve != null
        ? chip('⏳', T(`reserva: ${reserve} meses (se gastará más rápido)`, `reserves: ${reserve} months (they will go faster)`), reserve < doc.months * 2 ? 'bad' : '')
        : k.needs === 'aserradero'
          ? chip('🌲', T('tala más bosque cada mes', 'clears more forest each month'), 'bad')
          : chip(`b_${k.needs}`, T(`${tr(BUILDINGS[k.needs].name)}: funcionando`, `${tr(BUILDINGS[k.needs].name)}: working`), 'good');
  } else {
    resChip = waste
      ? chip('🗑', T(`${k.weReceive ? 'recibimos' : 'enviamos'} ${doc.amount} t/mes`, `we ${k.weReceive ? 'take in' : 'send out'} ${doc.amount} t/month`), resTone)
      : chip('⚡', T(`${k.weReceive ? 'vendemos' : 'compramos'} ${doc.amount} MW`, `we ${k.weReceive ? 'sell' : 'buy'} ${doc.amount} MW`), resTone);
    today = waste
      ? chip('🗑', T(`${bal.wasteGen} de ${bal.wasteCap} t/mes`, `${bal.wasteGen} of ${bal.wasteCap} t/month`), bal.wasteGen > bal.wasteCap ? 'bad' : '')
      : chip('⚡', T(`${bal.energyDemand} de ${bal.energyProd} MW`, `${bal.energyDemand} of ${bal.energyProd} MW`), bal.energyProd < bal.energyDemand ? 'bad' : '');
  }
  const rel = state.relations[doc.city];
  const unit = tr(k.unitShort);
  const roundNote =
    doc.round > 1
      ? `<p class="note-typed">${T(
          `Contrapropuesta, ronda ${doc.round} de 3. Ustedes pidieron ${money(doc.prevAsk)} por ${unit}.`,
          `Counterproposal, round ${doc.round} of 3. You asked for ${money(doc.prevAsk)} per ${unit}.`,
        )}${doc.noCounter ? ` <b>${T('Esta es nuestra última oferta.', 'This is our final offer.')}</b>` : ''}</p>`
      : '';
  return docShell(
    doc,
    state,
    `${ficha([
      { label: T('Cada mes', 'Every month'), chips: [chip('💰', `${signedMoney(total)}${perMonth()}`, tone(total)), resChip, chip('⏳', T(`${doc.months} meses`, `${doc.months} months`))] },
      { label: T('Hoy', 'Today'), chips: [today, chip('🤝', `${esc(n.name)}: ${relationLabel(rel)}`, rel >= 60 ? 'good' : rel < 35 ? 'bad' : '')] },
    ])}
    ${dateLine(doc, state, n.name)}
    ${subject(tr(k.title))}
    ${roundNote}
    <p>${k.text(n.name, doc.amount, money(doc.price), getLang())}</p>
    <dl class="fields">
      <dt>${T('Cantidad', 'Quantity')}</dt><dd>${doc.amount} ${tr(k.unit)}</dd>
      <dt>${T('Precio', 'Price')}</dt><dd>${money(doc.price)} ${T('por', 'per')} ${unit}</dd>
    </dl>
    ${signature(doc, state)}
    ${counterOpen ? counterForm(doc) : ''}`,
  );
}

function policyDoc(doc, state) {
  const p = POLICIES[doc.policy];
  const h = honor(state);
  const side = (e) => {
    const c = effectChips(e, state);
    return c.length ? c : [none()];
  };
  const top = ficha([
    { label: T('Si aprueba', 'If approved'), chips: side(p.approve), title: tr(p.approveText) },
    { label: T('Si rechaza', 'If rejected'), chips: side(p.reject), title: tr(p.rejectText) },
  ]);
  if (p.petition) {
    return docShell(
      doc,
      state,
      `${top}
      <p class="date-line">${gameDate(state, doc.month, doc.day)}</p>
      <p>${h.title}:</p>
      <p class="subject">${tr(p.title).replace(/^(Petición|Petition): /, '').replace(/^./, (c) => c.toUpperCase())}</p>
      <p>${tr(p.body)}</p>
      <p>${T('Firmamos los vecinos,', 'Signed by your neighbors,')}</p>
      <div class="hand-sigs"><span>${esc(doc.signer.name)}</span><span>${T(`y ${doc.signatures} firmas más`, `and ${doc.signatures} more signatures`)}</span></div>
      <p class="from-hand">${esc(tr(doc.from))}</p>`,
      'petition',
    );
  }
  return docShell(
    doc,
    state,
    `${top}
    <h2 class="doc-title">${doc.ours ? T('Memorando', 'Memorandum') : T('Comunicación oficial', 'Official communication')}</h2>
    <dl class="memo-head">
      <dt>${T('Para:', 'To:')}</dt><dd>${h.office}</dd>
      <dt>${T('De:', 'From:')}</dt><dd>${esc(tr(doc.from))}</dd>
      <dt>${T('Fecha:', 'Date:')}</dt><dd>${gameDate(state, doc.month, doc.day)}</dd>
      <dt>${T('Asunto:', 'Subject:')}</dt><dd><b>${tr(p.title)}</b></dd>
    </dl>
    <p>${tr(p.body)}</p>
    ${signature(doc, state)}`,
  );
}

function letterDoc(doc, state) {
  const k = doc.contract && TRADE_KINDS[doc.contract.kind];
  const c = doc.contract;
  const total = k ? c.amount * c.price * (k.weReceive ? 1 : -1) : 0;
  const onFile = [
    ...(k ? [chip('💰', `${signedMoney(total)}${perMonth()}`, tone(total)), chip('⏳', T(`${c.months} meses`, `${c.months} months`))] : []),
    ...effectChips(doc.effects, state),
  ];
  return docShell(
    doc,
    state,
    `${ficha([{ label: T('Al archivar', 'On filing'), chips: onFile }])}
    ${doc.ours ? '' : dateLine(doc, state, sender(doc, state).city || T('Ciudad', 'City'))}
    ${subject(esc(tr(doc.title)))}
    <div class="letter-body">${paragraphs(tr(doc.body))}</div>
    ${signature(doc, state)}`,
  );
}

// Oferta de crédito que llega sola (v0.4): portada atractiva y la verdad en la letra pequeña
function loanOfferDoc(doc, state) {
  const f = offerFigures(doc);
  const pct = (v) => `${(v * 100).toLocaleString(T('es-CO', 'en-US'), { maximumFractionDigits: 1 })}%`;
  const clauses = [
    ['law', T(
      'El crédito se rige por las leyes de la República y por el reglamento general de crédito de la entidad, que el deudor declara conocer y aceptar.',
      'This loan is governed by the laws of the Republic and by the lender\'s general credit regulations, which the borrower declares to know and accept.',
    )],
    ['debit', T(
      'Las cuotas se debitarán automáticamente de la cuenta principal del municipio en cada cierre mensual.',
      "Payments will be debited automatically from the town's main account at each month-end close.",
    )],
    ['mora', T('Los intereses de mora se liquidarán a la máxima tasa permitida por la ley.', 'Late interest will be charged at the highest rate allowed by law.')],
    ['assign', T('La entidad podrá ceder o endosar este crédito a terceros sin aviso previo.', 'The lender may assign or transfer this loan to third parties without prior notice.')],
    ['disburse', doc.waits
      ? T(
          'El desembolso queda sujeto a la verificación documental de la entidad, que podrá tomar hasta sesenta (60) días contados desde la firma.',
          'Disbursement is subject to the lender\'s document review, which may take up to sixty (60) days from signing.',
        )
      : T('El desembolso se realizará el mismo día de la firma, en la cuenta principal del municipio.', "The money will be disbursed on the day of signing, into the town's main account.")],
    ['fee', doc.fee >= 0.05
      ? T(
          `Del desembolso se descontará una comisión de estructuración y seguro equivalente al ${pct(doc.fee)} del monto aprobado (${money(f.fee)}).`,
          `A structuring and insurance fee equal to ${pct(doc.fee)} of the approved amount (${money(f.fee)}) will be deducted from the disbursement.`,
        )
      : doc.fee > 0
        ? T(`Comisión de apertura del ${pct(doc.fee)}, descontada del desembolso.`, `Origination fee of ${pct(doc.fee)}, deducted from the disbursement.`)
        : T('El crédito no tiene comisión de apertura.', 'The loan has no origination fee.')],
    ['prepay', doc.prepay
      ? T(`El pago anticipado del crédito causará una penalidad del ${pct(doc.prepay)} sobre el saldo.`, `Paying the loan off early incurs a ${pct(doc.prepay)} penalty on the balance.`)
      : T('El municipio podrá prepagar el crédito sin penalidad.', 'The town may pay the loan off early with no penalty.')],
    ['rate', doc.stepUp
      ? T(
          `La tasa indicada es promocional y rige durante las primeras ${doc.stepUp.after} cuotas. A partir de la cuota ${doc.stepUp.after + 1}, la tasa será la tasa ${I('rate')} vigente más ${doc.stepUp.jump.toFixed(1)} puntos, sin superar la usura.`,
          `The rate shown is promotional and applies to the first ${doc.stepUp.after} payments. From payment ${doc.stepUp.after + 1} on, the rate becomes the current ${I('rate')} rate plus ${doc.stepUp.jump.toFixed(1)} points, up to the usury limit.`,
        )
      : T('La tasa pactada es fija durante todo el plazo.', 'The agreed rate is fixed for the whole term.')],
    ['system', doc.balloon
      ? T(
          `Las cuotas mensuales cubren solo intereses. El capital completo (${money(doc.amount)}) se paga en la última cuota, la número ${doc.term}.`,
          `Monthly payments cover interest only. The full principal (${money(doc.amount)}) is paid with the last payment, number ${doc.term}.`,
        )
      : T('Cuotas mensuales fijas de capital e intereses (sistema francés).', 'Fixed monthly payments of principal and interest (French system).')],
  ];
  if (doc.accel) {
    clauses.push(['accel', T(
      'Cláusula aceleratoria: si la tesorería del municipio cierra un mes con saldo negativo, la entidad podrá exigir de inmediato la totalidad del saldo adeudado.',
      "Acceleration clause: if the town's treasury closes a month with a negative balance, the lender may immediately demand the entire outstanding balance.",
    )]);
  }
  // Orden propio de cada oferta: la trampa no siempre está en el mismo renglón
  const key = (k) => ((k.charCodeAt(0) * 31 + k.charCodeAt(1) * 7 + (doc.order || 0)) * 2654435761) % 1000;
  const items = clauses.sort((a, b) => key(a[0]) - key(b[0])).map(([k, t]) => `<li data-clause="${k}">${t}</li>`).join('');
  return docShell(
    doc,
    state,
    `${dateLine(doc, state, T('Ciudad', 'City'))}
    ${subject(T('Crédito preaprobado para su municipio', 'Pre-approved loan for your town'))}
    <p>${T(
      `${esc(state.cityName)} tiene un crédito <b>preaprobado</b>. Sin filas ni trámites:`,
      `${esc(state.cityName)} has a <b>pre-approved</b> loan. No lines, no paperwork:`,
    )}</p>
    <div class="offer-hero">
      <div><small>${T('Monto', 'Amount')}</small><b>${money(doc.amount)}</b></div>
      <div><small>${T('Tasa', 'Rate')}</small><b>${doc.rate.toFixed(2)}% ${T('E.A.', 'APR')}</b></div>
      <div><small>${T('Plazo', 'Term')}</small><b>${T(`${doc.term} meses`, `${doc.term} months`)}</b></div>
      <div><small>${T('Cuota mensual', 'Monthly payment')}</small><b>${money(f.payment)}</b></div>
    </div>
    <p>${T('Para aceptarlo basta su firma (sello APROBADO).', 'To accept, just sign it (APPROVED stamp).')}</p>
    ${signature(doc, state)}
    <section class="fine-print"><h5>${T('Condiciones generales del crédito', 'General loan terms')}</h5><ol>${items}</ol></section>`,
  );
}

// Plan de salvamento del Ministerio (v0.4)
function rescueDoc(doc, state) {
  const conds = doc.conditions.map((c) => `<li>${RESCUE_CONDITIONS[c.key].text(c)}</li>`).join('');
  const condChip = (c) =>
    ({
      freeze: () => chip('🚧', T(`sin licencias ${c.months} meses`, `no permits for ${c.months} months`), 'bad'),
      austerity: () => chip('💸', T(`austeridad: 😊 −6/mes · ${c.months} meses`, `austerity: 😊 −6/month · ${c.months} months`), 'bad'),
      tax: () => chip('🧾', T('impuestos +15%', 'taxes +15%'), 'bad'),
      noCredit: () => chip('🚫', T(`sin créditos ${c.months} meses`, `no loans for ${c.months} months`), 'bad'),
    })[c.key]();
  return docShell(
    doc,
    state,
    `${ficha([
      { label: T('Si firma', 'If signed'), chips: [chip('💰', `+${money(doc.amount)}`, 'good'), chip('😊', '−4', 'bad'), ...doc.conditions.map(condChip)] },
      { label: T('Si rechaza', 'If rejected'), chips: [chip('⏳', T('no vuelve en 4 meses', 'not offered again for 4 months')), chip('⚠', T('riesgo de intervención', 'risk of takeover'), 'bad')] },
    ])}
    ${dateLine(doc, state, I('capital'))}
    ${subject(T('Plan de salvamento fiscal', 'Fiscal bailout plan'))}
    <p>${T(
      `${esc(state.cityName)} está en riesgo de intervención. Para evitarla, el ${esc(doc.lender)} le ofrece:`,
      `${esc(state.cityName)} is at risk of a ${I('takeover', 'en').replace(/^./, (c) => c.toLowerCase())}. To prevent it, the ${esc(doc.lender)} offers you:`,
    )}</p>
    <dl class="fields">
      <dt>${T('Monto', 'Amount')}</dt><dd><b>${money(doc.amount)}</b></dd>
      <dt>${T('Tasa', 'Rate')}</dt><dd><b>${doc.rate.toFixed(2)}% ${T('E.A.', 'APR')}</b> ${T('(compensada)', '(subsidized)')}</dd>
      <dt>${T('Plazo', 'Term')}</dt><dd>${T(`${doc.term} meses, con ${doc.grace} de gracia a capital`, `${doc.term} months, with ${doc.grace} months' grace on principal`)}</dd>
      <dt>${T('Desembolso', 'Disbursement')}</dt><dd>${T('Inmediato, al firmar', 'Immediate, on signing')}</dd>
    </dl>
    <h4>${T('Condiciones de obligatorio cumplimiento', 'Mandatory conditions')}</h4>
    <ol class="conditions">${conds}</ol>
    ${signature(doc, state)}`,
  );
}

// Sobre sin remitente (v0.5): nadie firma, nadie radica, nadie sabe nada
function bribeDoc(doc, state) {
  const h = honor(state);
  const lang = getLang();
  const c = doc.contractor !== undefined ? state.contractors[doc.contractor] : null;
  const notes = {
    kickback: () => doc.reconstruction ? T(
      `${h.title}:<br><br>${esc(c?.name || '')} está listo para reconstruir lo que dañó la tragedia, rápido y sin licitación. Como muestra de buena voluntad, <b>${money(doc.amount)} en efectivo</b>.<br><br>Nadie revisa contratos en medio de una emergencia.`,
      `${h.title}:<br><br>${esc(c?.name || '')} is ready to rebuild what the disaster destroyed, fast and with no bidding. As a token of goodwill, <b>${money(doc.amount)} in cash</b>.<br><br>Nobody checks contracts in the middle of an emergency.`,
    ) : T(
      `${h.title}:<br><br>${esc(c?.name || '')} le hace llegar <b>${money(doc.amount)} en efectivo</b> «para lo que la Alcaldía necesite». Sin factura ni recibo.<br><br>Cuando llegue nuestra próxima licencia, acuérdese de los amigos.`,
      `${h.title}:<br><br>${esc(c?.name || '')} sends you <b>${money(doc.amount)} in cash</b> "for whatever City Hall needs". No invoice, no receipt.<br><br>When our next permit arrives, remember your friends.`,
    ),
    council: () => T(
      `${h.title}:<br><br>La bancada mayoritaria ${deI('council')} no está contenta con su gestión. Por <b>${money(doc.amount)}</b> en «auxilios» para nuestros barrios, sin mucho papeleo, podríamos cambiar de opinión… y decirlo en público.`,
      `${h.title}:<br><br>The council majority isn't happy with your administration. For <b>${money(doc.amount)}</b> in "grants" for our neighborhoods, without much paperwork, we could change our minds… and say so in public.`,
    ),
    press: () => T(
      `${h.title}:<br><br>Las últimas noticias no le hicieron ningún favor. Por <b>${money(doc.amount)}</b>, la próxima edición de El Heraldo puede hablar de otra cosa.`,
      `${h.title}:<br><br>The latest news did you no favors. For <b>${money(doc.amount)}</b>, the next issue of the Herald could talk about something else.`,
    ),
    banker: () => T(
      `${h.title}:<br><br>Sé que los bancos le cierran las puertas. Como gerente de ${esc(doc.bankName)} le apruebo <b>${money(doc.loan)} al ${doc.rate.toFixed(2)}% E.A.</b> a 36 meses, sin comité de crédito.<br><br>A cambio, ${money(doc.amount)} para mí, descontados del desembolso. Nadie tiene por qué enterarse.`,
      `${h.title}:<br><br>I know the banks are shutting you out. As manager of ${esc(doc.bankName)} I'll approve <b>${money(doc.loan)} at ${doc.rate.toFixed(2)}% APR</b> over 36 months, no credit committee.<br><br>In exchange, ${money(doc.amount)} for me, taken out of the disbursement. Nobody needs to find out.`,
    ),
    audit: () => T(
      `${h.title}:<br><br>Trabajo en ${entityName(doc.entity, lang)}. Su expediente pasa por mi escritorio. Por <b>${money(doc.amount)}</b>, ese expediente se puede extraviar y la investigación quedaría archivada.<br><br>Piénselo rápido.`,
      `${h.title}:<br><br>I work at ${entityName(doc.entity, lang)}. Your case file goes across my desk. For <b>${money(doc.amount)}</b>, that file could get lost and the investigation would be closed.<br><br>Think fast.`,
    ),
  };
  const gives = {
    kickback: () => [chip('💰', `+${money(doc.amount)}`, 'good')],
    council: () => [chip('💰', signedMoney(-doc.amount), 'bad'), chip('😊', `+3 · +3${perMonth()} · ${T('6 meses', '6 months')}`, 'good')],
    press: () => [chip('💰', signedMoney(-doc.amount), 'bad'), chip('😊', '+5', 'good')],
    banker: () => [chip('🏦', T(`crédito ${money(doc.loan)}`, `${money(doc.loan)} loan`)), chip('💰', `+${money(doc.loan - doc.amount)}`, 'good')],
    audit: () => [chip('💰', signedMoney(-doc.amount), 'bad'), chip('📁', T('se archiva la investigación', 'investigation closed'), 'good')],
  }[doc.bribe]();
  const top = ficha([
    { label: T('Si acepta', 'If accepted'), chips: [...gives, chip('⚖', T(`corrupción +${bribePoints(state, doc.bribe)}`, `corruption +${bribePoints(state, doc.bribe)}`), 'bad'), chip('📁', T('prueba en su expediente', 'evidence in your file'), 'bad')] },
    { label: T('Si rechaza', 'If rejected'), chips: [chip('📣', T('se denuncia', 'it gets reported'), 'good')] },
  ]);
  return docShell(
    doc,
    state,
    `${top}
    <p class="confidential">${T('Personal y confidencial', 'Personal and confidential')}</p>
    <div class="bribe-note">${notes[doc.bribe]()}</div>
    <p class="bribe-sign">${doc.style === 'hand' ? T('Un amigo', 'A friend') : '—'}</p>
    <p class="memo-line">${T(
      `Llegó sin remitente. Aceptarlo es delito: sube ${bribePoints(state, doc.bribe)} puntos su medidor de corrupción y la prueba nunca se borra.`,
      `No sender. Accepting it is a crime: it adds ${bribePoints(state, doc.bribe)} points to your corruption meter and the evidence is never erased.`,
    )}<span>— ${T('Secretaría privada', 'Private office')}</span></p>`,
    'bribe',
  );
}

// ---------------------------------------------------------------------------
// Gestión del riesgo (v0.7)
// ---------------------------------------------------------------------------
/** Despacho de cuadrillas: el plano va en el <canvas> (lo dibuja ui.js). */
export function emergencyHTML(state, { timed }) {
  const e = state.emergency;
  const d = DISASTERS[e.kind];
  return `<div class="title-card emergency">
    <div class="em-siren" aria-hidden="true"></div>
    <h2>${disasterIcon(e.kind, 'ico ico-lg')} ${T(`¡${tr(d.name)} en ${esc(state.cityName)}!`, `${tr(d.name)} in ${esc(state.cityName)}!`)}</h2>
    <p class="em-help">${T(
      `Toque los sectores en rojo para enviar ${tr(d.crew)}. El número dice cuánta gente hay: vaya primero a los más altos.`,
      `Tap the red sectors to send ${tr(d.crew)}. The number shows how many people are there: go to the highest first.`,
    )}</p>
    <div class="em-bar">
      <span class="em-crews" data-crews></span>
      ${timed ? '<span class="em-time"><i data-time></i></span>' : ''}
    </div>
    <canvas class="em-map" width="400" height="400" aria-label="${T('Plano con los sectores afectados', 'Map with the affected sectors')}"></canvas>
    <div class="title-actions"><button class="btn-sign" data-dispatch>${T('Despachar', 'Dispatch')}</button></div>
  </div>`;
}

export function emergencyResultHTML(state, rep) {
  const d = DISASTERS[rep.kind];
  const good = rep.savedW / Math.max(1, rep.totalW) >= 0.55;
  const chips = [
    chip('🚑', T(`${rep.saved} de ${rep.total} sectores atendidos`, `${rep.saved} of ${rep.total} sectors reached`), good ? 'good' : 'bad'),
    ...(rep.victims ? [chip('🏚', T(`${num(rep.victims)} damnificados`, `${num(rep.victims)} people homeless`), 'bad')] : []),
    ...rep.damaged.map((b) => chip(`b_${b.type}`, T(`${tr(BUILDINGS[b.type].name)} dañado`, `${tr(BUILDINGS[b.type].name)} damaged`), 'bad')),
    ...(rep.burned ? [chip('🔥', T(`${rep.burned} sectores de bosque quemados`, `${rep.burned} forest sectors burned`), 'bad')] : []),
    chip('😊', signed(rep.approval), tone(rep.approval)),
    ...(rep.mood ? [chip('🗳', T(`${signed(rep.mood)} hasta las elecciones`, `${signed(rep.mood)} until the election`), tone(rep.mood), rep.mood > 0 ? T('La gente recuerda la buena respuesta', 'People remember the good response') : T('La gente no olvida a los damnificados', 'People do not forget the victims'))] : []),
    ...(rep.money ? [chip('💰', signedMoney(rep.money), 'bad')] : []),
  ];
  return `<div class="title-card emergency em-result">
    <h2>${disasterIcon(rep.kind, 'ico ico-lg')} ${good ? T('La respuesta salvó vidas', 'The response saved lives') : T('El balance de la tragedia', 'The toll of the disaster')}</h2>
    <div class="ficha"><div class="ficha-row"><span class="chips">${chips.join('')}</span></div></div>
    <p>${T(
      `En su bandeja: la ayuda ${deI('nation')}` + (rep.damaged.length ? ' y el plan de reconstrucción.' : '.') + ' Y alguien que quiere hacer negocio con la tragedia.',
      'In your inbox: national aid' + (rep.damaged.length ? ' and the rebuilding plan.' : '.') + ' And someone who wants to profit from the tragedy.',
    )}</p>
    <div class="title-actions"><button class="btn-sign" data-close>${T('Volver al despacho', 'Back to the office')}</button></div>
  </div>`;
}

const ALERT_LEVEL = { 2: { es: 'AMARILLA', en: 'YELLOW', c: '#c9a032' }, 1: { es: 'NARANJA', en: 'ORANGE', c: '#c8641e' } };

function alertDoc(doc, state) {
  const d = DISASTERS[doc.disaster];
  const volcano = doc.disaster === 'erupcion';
  const lvl = volcano ? ALERT_LEVEL[doc.stage] || ALERT_LEVEL[1] : null;
  const ready = !doc.cost;
  const top = ficha([
    {
      label: T('Si aprueba', 'If approved'),
      chips: ready
        ? [chip('✅', T('el plan ya está activado', 'the plan is already active'))]
        : [chip('💰', signedMoney(-doc.cost), 'bad'), chip('🚒', T('+1 cuadrilla', '+1 crew'), 'good'), chip('🛡', T('menos daños', 'less damage'), 'good')],
    },
    { label: T('Si rechaza', 'If rejected'), chips: [chip('🎲', T('se corre el riesgo', 'you take the risk'))] },
  ], T('Puede que no pase nada. Puede que sí.', 'Nothing may happen. Or it may.'));
  return docShell(
    doc,
    state,
    `${top}
    ${dateLine(doc, state, I('capital'))}
    ${subject(`${disasterIcon(doc.disaster)} ${T('Alerta', 'Alert')}: ${tr(d.name)}${lvl ? ` · <span class="alert-level" style="--lvl:${lvl.c}">${tr(lvl)}</span>` : ''}`)}
    <p>${esc(tr(doc.text))}</p>
    <p>${T('Recomendamos activar el plan municipal de contingencia: albergues, rutas de evacuación y cuadrillas listas.', 'We recommend activating the municipal contingency plan: shelters, evacuation routes and crews on standby.')}</p>
    ${signature(doc, state)}`,
  );
}

function rebuildDoc(doc, state) {
  const list = damagedBuildings(state);
  const gain = list.reduce((s, b) => s + ((b.savedMonthly?.money || 0) - (b.monthly?.money || 0)), 0);
  const top = ficha([
    {
      label: T('Si aprueba', 'If approved'),
      chips: [chip('💰', signedMoney(-doc.cost), 'bad'), ...list.map((b) => chip(`b_${b.type}`, `${tr(BUILDINGS[b.type].name)} ${sectorName(b.x, b.y)}`, 'good')), chip('😊', '+2', 'good')],
    },
    { label: T('Si rechaza', 'If rejected'), chips: [chip('🏚', T('siguen sin funcionar', 'they stay out of service'), 'bad'), ...(gain > 0 ? [chip('💰', `−${money(gain)}${perMonth()}`, 'bad')] : [])] },
  ], state.prep?.seguro ? T('El seguro ya pagó el 60%.', 'Insurance already paid 60%.') : '');
  return docShell(
    doc,
    state,
    `${top}
    <h2 class="doc-title">${T('Memorando', 'Memorandum')}</h2>
    <dl class="memo-head">
      <dt>${T('Para:', 'To:')}</dt><dd>${honor(state).office}</dd>
      <dt>${T('De:', 'From:')}</dt><dd>${esc(tr(doc.from))}</dd>
      <dt>${T('Fecha:', 'Date:')}</dt><dd>${gameDate(state, doc.month, doc.day)}</dd>
      <dt>${T('Asunto:', 'Subject:')}</dt><dd><b>${T('Reconstrucción de las obras dañadas', 'Rebuilding the damaged projects')}</b></dd>
    </dl>
    <p>${T(
      `${list.length} obra(s) quedaron fuera de servicio. Mientras no se reparen, no producen nada. Costo de la reconstrucción: <b>${money(doc.cost)}</b>.`,
      `${list.length} project(s) are out of service. Until they are repaired, they produce nothing. Rebuilding cost: <b>${money(doc.cost)}</b>.`,
    )}</p>
    ${signature(doc, state)}`,
  );
}

function aidDoc(doc, state) {
  const d = DISASTERS[doc.disaster];
  const top = ficha([
    { label: T('Si acepta', 'If accepted'), chips: [chip('💰', `+${money(doc.amount)}`, 'good'), chip('🔎', T(`${I('audit')} revisa sus cuentas`, `${I('audit')} audits your books`))] },
    { label: T('Si rechaza', 'If rejected'), chips: [chip('😊', '−1', 'bad')] },
  ]);
  return docShell(
    doc,
    state,
    `${top}
    ${dateLine(doc, state, I('capital'))}
    ${subject(T(`Ayuda para la emergencia: ${tr(d.name).toLowerCase()}`, `Emergency aid: ${tr(d.name).toLowerCase()}`))}
    <p>${T(
      `${Icap('nation')} pone a disposición del municipio <b>${money(doc.amount)}</b> para atender la emergencia y reconstruir. Como todo recurso público, ${I('audit')} vigilará cada ${tr({ es: '{peso}', en: '{peso}' })}.`,
      `${Icap('nation')} makes <b>${money(doc.amount)}</b> available to the town to handle the emergency and rebuild. Like all public funds, ${I('audit')} will check every ${tr({ es: '{peso}', en: '{peso}' })}.`,
    )}</p>
    ${signature(doc, state)}`,
  );
}

// ---------------------------------------------------------------------------
// Plan de Desarrollo (v0.8)
// ---------------------------------------------------------------------------
const scoreChips = () => [
  chip('🗳', T(`+${KEPT} por promesa cumplida`, `+${KEPT} per promise kept`), 'good'),
  chip('🗳', T(`${signed(BROKEN)} por promesa incumplida`, `${signed(BROKEN)} per promise broken`), 'bad'),
];

function planDoc(doc, state) {
  const sel = doc.sel || [];
  const top = ficha([{ label: T('En las elecciones', 'At the election'), chips: scoreChips() }], T('Escoja las que crea que puede cumplir.', 'Pick the ones you think you can keep.'));
  const cards = state.plan.offer
    .map((id) => {
      const p = PROMISES[id];
      const on = sel.includes(id);
      return `<button type="button" class="promise ${on ? 'on' : ''}" data-promise="${id}" aria-pressed="${on}">
        <span class="pr-ico">${glyph(p.icon)}</span><b>${esc(tr(p.name))}</b><span>${esc(p.text(p.goal(state), getLang()))}</span>
        <i class="pr-check" aria-hidden="true">${on ? glyph('check') : ''}</i></button>`;
    })
    .join('');
  return docShell(
    doc,
    state,
    `${top}
    <h2 class="doc-title">${T('Plan de Desarrollo', 'Development Plan')}</h2>
    <dl class="memo-head">
      <dt>${T('Para:', 'To:')}</dt><dd>${honor(state).office}</dd>
      <dt>${T('De:', 'From:')}</dt><dd>${esc(tr(doc.from))}</dd>
      <dt>${T('Fecha:', 'Date:')}</dt><dd>${gameDate(state, doc.month, doc.day)}</dd>
    </dl>
    <p>${T('Marque las <b>tres promesas</b> de campaña que van al Plan. Se miden al final del periodo.', 'Tick the <b>three campaign promises</b> that go into the Plan. They are measured at the end of the term.')}</p>
    <div class="promises">${cards}</div>
    <p class="pr-count">${T(`${sel.length} de 3 marcadas`, `${sel.length} of 3 ticked`)}</p>
    ${signature(doc, state)}`,
  );
}

/** Ventana con el avance de las promesas (botón del tablero). */
export function planPanelHTML(state) {
  const list = planStatus(state);
  const rows = list
    .map((x) => {
      const p = PROMISES[x.id];
      return `<li class="${x.ok ? 'good' : 'bad'}"><span class="pr-ico">${glyph(p.icon)}</span>
        <div><b>${esc(tr(p.name))}</b><span>${esc(p.text(state.plan.goals[x.id], getLang()))}</span><small>${esc(x.now(getLang()))}</small></div>
        <em>${x.ok ? T('va bien', 'on track') : T('en riesgo', 'at risk')}</em></li>`;
    })
    .join('');
  return `<div class="title-card plan-panel">
    <h2>${glyph('plan', 'ico ico-lg')} ${T('Plan de Desarrollo', 'Development Plan')}</h2>
    <ul class="plan-list">${rows}</ul>
    <div class="ficha"><div class="ficha-row"><span class="ficha-label">${T('En las elecciones', 'At the election')}</span><span class="chips">${scoreChips().join('')}</span></div></div>
    <div class="title-actions"><button class="btn-sign" data-close>${T('Volver al despacho', 'Back to the office')}</button></div>
  </div>`;
}

function ribbonDoc(doc, state) {
  const def = BUILDINGS[doc.type];
  const top = ficha([
    { label: T('Si asiste', 'If you attend'), chips: [chip('💰', signedMoney(-doc.cost), 'bad'), chip('😊', T('+1, o +2 si corta bien', '+1, or +2 with a clean cut'), 'good'), chip('✂', T('cortar la cinta', 'cut the ribbon'))] },
    { label: T('Si no va', 'If you skip it'), chips: [chip('·', T('va la secretaría', 'the staff goes instead'), 'muted')] },
  ]);
  return docShell(
    doc,
    state,
    `${top}
    <div class="invite">
      <p class="inv-pre">${T('La Secretaría de Gobierno tiene el honor de invitarle a la', 'The Government Department is honored to invite you to the')}</p>
      <p class="inv-title">${T('Inauguración', 'Opening ceremony')}</p>
      <p class="inv-what">${glyph(`b_${doc.type}`, 'ico ico-lg')} ${esc(tr(def.name))}</p>
      <p class="inv-pre">${T(`Sector ${sectorName(doc.x, doc.y)} · ${gameDate(state, doc.month, doc.day)} · 10:00 a. m.`, `Sector ${sectorName(doc.x, doc.y)} · ${gameDate(state, doc.month, doc.day)} · 10:00 a.m.`)}</p>
      <p class="inv-pre">${T('Banda municipal, discursos y la cinta con los colores del municipio.', 'Town band, speeches and a ribbon in the town colors.')}</p>
    </div>
    ${signature(doc, state)}`,
    'doc-invite',
  );
}

/** Cortar la cinta: las tijeras van y vienen; hay que tocar cuando estén en el centro. */
export function ribbonHTML(state, doc, { timed }) {
  return `<div class="title-card ribbon-game">
    <h2>${glyph('scissors', 'ico ico-lg')} ${T('Inauguración', 'Opening ceremony')}: ${esc(tr(BUILDINGS[doc.type].name))}</h2>
    <p class="em-help">${timed ? T('Toque cuando las tijeras estén sobre la marca dorada.', 'Tap when the scissors are over the gold mark.') : T('Toque para cortar la cinta.', 'Tap to cut the ribbon.')}</p>
    <div class="rb-stage" data-cut role="button" tabindex="0" aria-label="${T('Cortar la cinta', 'Cut the ribbon')}">
      <div class="rb-building">${glyph(`b_${doc.type}`, 'ico')}</div>
      <div class="rb-ribbon" style="--ribbon:${ribbonCSS(flagOf(state))}"><i class="rb-left"></i><i class="rb-right"></i><b class="rb-mark"></b></div>
      <div class="rb-scissors" data-scissors>${glyph('scissors', 'ico')}</div>
    </div>
    <div class="title-actions"><button class="btn-sign" data-cut>${glyph('scissors')} ${T('¡Cortar!', 'Cut!')}</button></div>
  </div>`;
}

/** Una pregunta de la rueda de prensa. */
export function pressHTML(state, i, { timed }) {
  const pr = state.press;
  const q = pr.questions[i];
  return `<div class="title-card press">
    ${pressCrowdSVG(state, tr(q.outlet))}
    <h2>${glyph('mic', 'ico ico-lg')} ${T('Rueda de prensa', 'Press conference')}</h2>
    <p class="press-topic">${T(`Tema: ${tr(PRESS_TOPIC[pr.topic])}`, `Topic: ${tr(PRESS_TOPIC[pr.topic])}`)} · ${T(`pregunta ${i + 1} de ${pr.questions.length}`, `question ${i + 1} of ${pr.questions.length}`)}</p>
    ${timed ? '<div class="em-bar"><span class="em-time"><i data-time></i></span></div>' : ''}
    <blockquote class="press-q"><cite>${esc(q.who)} · ${esc(tr(q.outlet))}</cite>${esc(tr(q.q))}</blockquote>
    <div class="press-answers">${q.a.map((a, k) => `<button type="button" class="btn press-a" data-answer="${k}">${esc(tr(a.t))}</button>`).join('')}</div>
  </div>`;
}

export function pressResultHTML(state, rep) {
  const chips = [
    chip('😊', signed(rep.approval), rep.approval > 0 ? 'good' : rep.approval < 0 ? 'bad' : ''),
    ...(rep.lies ? [chip('⚖', T('mintió con sobres en el expediente: la integridad baja', 'you lied with envelopes in the case file: integrity drops'), 'bad')] : []),
  ];
  const good = rep.approval >= 2;
  return `<div class="title-card press">
    <h2>${glyph('mic', 'ico ico-lg')} ${good ? T('La prensa quedó convencida', 'The press was convinced') : rep.approval < 0 ? T('Eso no salió bien', 'That did not go well') : T('Salió sin sobresaltos', 'It went without a hitch')}</h2>
    <div class="ficha"><div class="ficha-row"><span class="chips">${chips.join('')}</span></div></div>
    <p>${T('Mañana sale en el periódico.', 'It will be in tomorrow’s paper.')}</p>
    <div class="title-actions"><button class="btn-sign" data-close>${T('Volver al despacho', 'Back to the office')}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Papeles (v0.9): cuentas de cobro, directorio y Concejo
// ---------------------------------------------------------------------------
const center = (seal) => tr(seal.center);

function invoiceDoc(doc, state) {
  const w = shownOf(state, doc);
  const top = ficha(
    [
      { label: T('Si paga', 'If you pay'), chips: [chip('💰', signedMoney(-doc.amount), 'bad')] },
      { label: T('Si rechaza', 'If you refuse'), chips: [chip('⚖', T('si es legítima, demanda', 'if genuine, a lawsuit'), 'bad', T('Si la cuenta es de verdad, el acreedor demanda y hay que pagar con intereses.', 'If the invoice is genuine, the creditor sues and you pay with interest.'))] },
    ],
    T(`Compare firma, sello, fecha y ${I('taxId')} con el Directorio antes de pagar.`, `Check signature, seal, date and ${I('taxId')} against the Directory before paying.`),
  );
  const fakeDate = invoiceDate(state, doc, getLang());
  const date = fakeDate ? `${I('capital')}, ${fakeDate}` : `${I('capital')}, ${gameDate(state, doc.month, doc.day)}`;
  return docShell(
    doc,
    state,
    `${top}
    <header class="inv-head"><b>${esc(tr(w.name))}</b>${w.nit ? `<span>${I('taxId')} ${w.nit}</span>` : ''}</header>
    <h2 class="doc-title">${I('invoice')} N.º ${doc.folio}</h2>
    <p class="date-line">${esc(date)}</p>
    <dl class="inv-body">
      <dt>${T('El Municipio de', 'The Town of')}</dt><dd>${esc(state.cityName)}</dd>
      <dt>${T('Debe a', 'Owes')}</dt><dd>${esc(tr(w.name))}</dd>
      <dt>${T('La suma de', 'The sum of')}</dt><dd><b>${money(doc.amount)}</b></dd>
      <dt>${T('Por concepto de', 'For')}</dt><dd>${esc(tr(doc.concept))}</dd>
    </dl>
    <div class="sign inv-sign">
      <div class="sign-ink">${esc(w.signer.split(' ').slice(0, 2).join(' '))}</div>
      <div class="sign-name">${esc(w.signer)}</div><div class="sign-role">${esc(tr(w.role))}</div>
      <div class="sign-seal">${sealSVG(w.seal.text, w.seal.color, 124, center(w.seal))}</div>
    </div>`,
    'doc-invoice',
  );
}

/** Directorio: firmas, sellos y NIT de verdad, para comparar las cuentas de cobro. */
export function directoryHTML(state) {
  const card = (who, extra = '') => `<li class="dir-card">
      <div class="dir-seal">${sealSVG(who.seal.text, who.seal.color, 96, center(who.seal))}</div>
      <div class="dir-info"><b>${esc(tr(who.name))}</b>${who.nit ? `<span>${I('taxId')} ${who.nit}</span>` : ''}${extra}
        <span class="dir-sig">${esc(who.signer.split(' ').slice(0, 2).join(' '))}</span>
        <small>${esc(who.signer)} · ${esc(tr(who.role))}</small></div></li>`;
  const contractors = state.contractors.map((c, i) => card(issuerOf(state, { issuer: 'contractor', contractor: i }))).join('');
  const neighbors = Object.keys(state.neighbors).map((id) => card(issuerOf(state, { issuer: 'neighbor', issuerCity: id }))).join('');
  const gob = card(issuerOf(state, { issuer: 'gobernacion' }));
  return `<div class="title-card directory">
    <h2>${glyph('directory', 'ico ico-lg')} ${T('Directorio', 'Directory')}</h2>
    <p class="em-help">${T(`Firmas, sellos y ${I('taxId')} registrados en la Alcaldía.`, `Signatures, seals and ${I('taxId')} numbers on file at City Hall.`)}</p>
    <h3>${I('gobShort')}</h3><ul class="dir-list">${gob}</ul>
    <h3>${T('Municipios vecinos', 'Neighboring towns')}</h3><ul class="dir-list">${neighbors}</ul>
    <h3>${T('Contratistas', 'Contractors')}</h3><ul class="dir-list">${contractors}</ul>
    <div class="title-actions"><button class="btn-sign" data-close>${T('Volver al despacho', 'Back to the office')}</button></div>
  </div>`;
}

const PARTY = {
  gob: { es: 'Gobierno', en: 'Government' },
  ind: { es: 'Independiente', en: 'Independent' },
  opp: { es: 'Oposición', en: 'Opposition' },
};

/**
 * Sesión del Concejo. sel: índice del concejal tocado (panel para negociar). shown: cuántos votos
 * se ven ya (animación de la votación); null = todavía no se vota.
 */
export function councilHTML(state, doc, { sel = null, shown = null } = {}) {
  const s = doc.session;
  const seats = state.papers.council;
  const n = seats.length;
  const r = s.result;
  const what =
    doc.kind === 'proposal'
      ? `${glyph(`b_${doc.type}`)} ${esc(tr(BUILDINGS[doc.type].name))} · ${money(doc.cost)}`
      : `${glyph('taxes')} ${esc(tr(POLICIES[doc.policy].title))}`;
  const seatHTML = seats
    .map((c, i) => {
      const a = Math.PI - (Math.PI * (i + 0.5)) / n;
      const x = 50 + Math.cos(a) * 42;
      const y = 88 - Math.sin(a) * 74;
      const st = s.seats[i];
      const voted = r && shown !== null && i < shown ? (r.votes[i] ? 'v-yes' : 'v-no') : '';
      const mark = voted ? (r.votes[i] ? glyph('check') : '✕') : st.deal ? glyph('handshake') : st.stance === 'yes' ? glyph('check') : st.stance === 'no' ? '✕' : '?';
      const can = !r && c.party !== 'opp' && st.stance !== 'yes' && !st.deal;
      return `<button type="button" class="seat p-${c.party} s-${st.deal ? 'deal' : st.stance} ${voted} ${sel === i ? 'sel' : ''}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%"
        data-seat="${i}" ${can ? '' : 'aria-disabled="true"'} title="${esc(c.name)} · ${tr(PARTY[c.party])}">${mark}</button>`;
    })
    .join('');
  const count = (f) => s.seats.filter(f).length;
  const sure = count((x) => x.deal || x.stance === 'yes');
  const maybe = count((x) => !x.deal && x.stance === 'maybe');
  const sc = sel !== null ? seats[sel] : null;
  const panel = sc
    ? `<div class="seat-panel"><b>${esc(sc.name)}</b> · ${tr(PARTY[sc.party])}
        <p>${T(
          `${sc.female ? `La ${I('memberF')}` : `El ${I('member')}`} votaría sí a cambio de un contrato para su gente. Es "${I('deal')}": su integridad baja ${DEAL_CORRUPTION} puntos.`,
          `This ${I('member')} would vote yes in exchange for a contract for their people. It's ${I('deal')}: your integrity drops ${DEAL_CORRUPTION} points.`,
        )}</p>
        <div class="row"><button type="button" class="btn" data-deal="${sel}">${glyph('handshake')} ${T('Hacer el trato', 'Make the deal')}</button>
        <button type="button" class="btn" data-unsel>${T('Mejor no', 'Better not')}</button></div></div>`
    : '';
  const tally =
    r && shown !== null && shown >= n
      ? `<p class="council-result ${r.passed ? 'good' : 'bad'}">${r.passed ? T(`Aprobado: ${r.yes} a ${r.no}`, `Passed: ${r.yes} to ${r.no}`) : T(`Negado: ${r.yes} a ${r.no}`, `Rejected: ${r.yes} to ${r.no}`)}</p>`
      : `<p class="council-count">${T(`${sure} a favor · ${maybe} indecisos · ${n - sure - maybe} en contra — se necesitan ${MAJORITY}`, `${sure} for · ${maybe} undecided · ${n - sure - maybe} against — ${MAJORITY} needed`)}</p>`;
  const actions = r
    ? shown !== null && shown >= n
      ? `<button class="btn-sign" data-done>${T('Continuar', 'Continue')}</button>`
      : ''
    : `<button class="btn-sign" data-vote>${T('Llamar a votación', 'Call the vote')}</button><button class="btn" data-withdraw>${T('Retirar el proyecto', 'Withdraw the project')}</button>`;
  return `<div class="title-card council">
    <h2>${glyph('council', 'ico ico-lg')} ${T(`Sesión ${deI('council')}`, `${I('councilShort')} session`)}</h2>
    <p class="council-what">${what}</p>
    <div class="hemicycle">${seatHTML}<div class="podium">${glyph('megaphone')}</div></div>
    <div class="council-legend"><span class="p-gob">${tr(PARTY.gob)}</span><span class="p-ind">${tr(PARTY.ind)}</span><span class="p-opp">${tr(PARTY.opp)}</span></div>
    ${tally}
    ${r ? '' : `<p class="em-help">${T(`Toque a un ${I('member')} de gobierno o independiente que no esté decidido para negociar su voto.`, 'Tap an undecided government or independent member to negotiate their vote.')}</p>`}
    ${panel}
    <div class="title-actions">${actions}</div>
  </div>`;
}

export function renderDoc(doc, state, counterOpen) {
  switch (doc.kind) {
    case 'invoice':
      return invoiceDoc(doc, state);
    case 'plan':
      return planDoc(doc, state);
    case 'ribbon':
      return ribbonDoc(doc, state);
    case 'bribe':
      return bribeDoc(doc, state);
    case 'loanoffer':
      return loanOfferDoc(doc, state);
    case 'rescue':
      return rescueDoc(doc, state);
    case 'proposal':
      return proposalDoc(doc, state, counterOpen);
    case 'trade':
      return tradeDoc(doc, state, counterOpen);
    case 'policy':
      return policyDoc(doc, state);
    case 'alert':
      return alertDoc(doc, state);
    case 'rebuild':
      return rebuildDoc(doc, state);
    case 'aid':
      return aidDoc(doc, state);
    default:
      return letterDoc(doc, state);
  }
}

function counterForm(doc) {
  const buttons = `<div class="row"><button class="btn" type="submit">${T('Sellar y enviar', 'Seal and send')}</button>
      <button class="btn" type="button" id="counter-cancel">${T('Cancelar', 'Cancel')}</button></div>`;
  if (doc.kind === 'trade') {
    const k = TRADE_KINDS[doc.tradeKind];
    const suggestion = Math.round((doc.price * (k.weReceive ? 1.2 : 0.8)) / 5) * 5;
    const total = suggestion * doc.amount * (k.weReceive ? 1 : -1);
    return `<form class="counter-slip" autocomplete="off">
      <h4>${T('Formulario de contraoferta', 'Counteroffer form')}</h4>
      <label>${k.weReceive ? T('Pedimos', 'We ask') : T('Ofrecemos pagar', 'We offer to pay')} ${T('por', 'per')} ${tr(k.unitShort)}: $
        <input type="number" inputmode="numeric" name="price" min="5" step="5" value="${suggestion}"></label>
      <p>${T('Total mensual', 'Monthly total')}: <b id="counter-total">${signedMoney(total)} / ${T('mes', 'month')}</b></p>
      ${buttons}
    </form>`;
  }
  const suggestion = Math.round((doc.cost * 0.85) / 1000) * 1000;
  return `<form class="counter-slip" autocomplete="off">
    <h4>${T('Formulario de contraoferta', 'Counteroffer form')}</h4>
    <label>${T('El Despacho ofrece pagar', 'The Office offers to pay')}: $
      <input type="number" inputmode="numeric" name="price" min="1000" step="1000" value="${suggestion}"></label>
    <p>${T('Cotizado', 'Quoted')}: ${money(doc.cost)} · <b id="counter-total">${Math.round((1 - suggestion / doc.cost) * 100)}% ${T('menos', 'less')}</b></p>
    ${buttons}
  </form>`;
}

// ---------------------------------------------------------------------------
// Contenedores: en qué llega cada documento
// ---------------------------------------------------------------------------
export function containerHTML(doc, state) {
  const h = honor(state);
  const s = sender(doc, state);
  switch (doc.container) {
    case 'manila':
      return `<div class="ct ct-manila">
        <div class="ct-peek"></div>
        <div class="ct-body"><span class="ct-stamp">${T('CORRESPONDENCIA<br>RECIBIDA', 'MAIL<br>RECEIVED')}</span>
          <span class="ct-hand">${T('Licencia', 'Permit')} · ${esc(s.name.split(' ').slice(0, 2).join(' '))}</span></div>
        <div class="ct-flap"><span class="ct-button"></span></div><span class="ct-button low"></span><i class="ct-string"></i></div>`;
    case 'folder':
      return `<div class="ct ct-folder" style="--folder:${doc.folderColor}">
        <div class="ct-peek"></div>
        <div class="ct-cover"><div class="ct-emboss">${crestSVG(state.crest, { size: 34 })}</div>
          <span class="ct-label">${h.sign}</span></div></div>`;
    case 'plain':
      return `<div class="ct ct-envelope ct-plain">
        <div class="ct-peek"></div>
        <div class="ct-body"><span class="ct-conf">${T('Personal y confidencial', 'Personal and confidential')}</span>
          <span class="ct-typed">${h.title}</span></div>
        <div class="ct-flap"></div></div>`;
    case 'small':
      return `<div class="ct ct-small">
        <div class="ct-peek"></div>
        <div class="ct-body"><span class="ct-postage"></span><span class="ct-hand">${h.title}<br>${esc(state.cityName)}</span></div>
        <div class="ct-flap"></div></div>`;
    default:
      return `<div class="ct ct-envelope" style="--wax:${doc.wax}">
        <div class="ct-peek"></div>
        <div class="ct-body">${s.crest ? `<span class="ct-crest">${crestSVG(s.crest, { size: 22 })}</span>` : ''}
          <span class="ct-from">${esc(s.name)}</span>
          <span class="ct-typed">${h.title}<br>${esc(cityHallOf(state.cityName))}</span></div>
        <div class="ct-flap"><span class="ct-wax"></span></div></div>`;
  }
}

// ---------------------------------------------------------------------------
// Periódico mensual
// ---------------------------------------------------------------------------
export function reportHTML(report, state) {
  const headline = tr(report.news.find((n) => n.headline)?.headline) || T(`Un mes más en ${state.cityName}`, `Another month in ${state.cityName}`);
  // v0.5: las 4 noticias que más pesan a la vista; el resto, plegado
  const ranked = report.news.map((n, i) => ({ n, i })).sort((a, b) => (b.n.weight || 0) - (a.n.weight || 0) || a.i - b.i);
  const li = ({ n }) => `<li class="${n.tone}">${esc(tr(n.text))}</li>`;
  const more = ranked.slice(4);
  const items =
    ranked.slice(0, 4).map(li).join('') +
    (more.length ? `<li class="np-more"><details><summary>${T(`${more.length} noticias más`, `${more.length} more stories`)}</summary><ul>${more.map(li).join('')}</ul></details></li>` : '');
  const fin = report.finance.map(([l, v]) => `<tr><td>${tr(l)}</td><td class="${v < 0 ? 'bad' : ''}">${signedMoney(v)}</td></tr>`).join('');
  const net = report.finance.reduce((s, [, v]) => s + v, 0);
  const b = report.before;
  const a = report.after;
  const ind = (label, from, to, f, upIsGood = true) => {
    const d = to - from;
    const cls = Math.abs(d) < 0.5 ? '' : d > 0 === upIsGood ? 'good' : 'bad';
    const arrow = Math.abs(d) < 0.5 ? '=' : d > 0 ? '▲' : '▼';
    return `<tr><td>${label}</td><td>${f(from)} → <b>${f(to)}</b> <span class="${cls}">${arrow}</span></td></tr>`;
  };
  const pct = (v) => `${Math.round(v)}%`;
  const round = (v) => `${Math.round(v)}`;

  return `<div class="newspaper">
    <header class="np-head">
      <div class="np-meta"><span>${T('Edición N.º', 'Issue No.')} ${report.month}</span><span>${gameDate(state, report.month, 28)}</span><span>${T('Precio', 'Price')}: ${money(500)}</span></div>
      <h1>${T(`El Heraldo de ${esc(state.cityName)}`, `The ${esc(state.cityName)} Herald`)}</h1>
      <div class="np-sub">${T(`Balance del mes ${report.month} de la administración · Fundado en 1923`, `Month ${report.month} of the administration in review · Founded in 1923`)}</div>
    </header>
    <h2 class="np-headline">${esc(headline)}</h2>
    <div class="np-cols">
      <section><h3>${T('Noticias', 'News')}</h3><ul class="np-news">${items}</ul></section>
      <aside class="np-box">
        <h3>${T('Tesorería municipal', 'Town treasury')}</h3>
        <table>${fin}<tr class="total"><td>${T('Neto del mes', 'Net for the month')}</td><td class="${net < 0 ? 'bad' : 'good'}">${signedMoney(net)}</td></tr></table>
        <h3>${T('Indicadores', 'Indicators')}</h3>
        <table>
          ${ind(T('Tesorería', 'Treasury'), b.money, a.money, money)}
          ${ind(T('Población', 'Population'), b.pop, a.pop, num)}
          ${ind(T('Aprobación', 'Approval'), b.approval, a.approval, pct)}
          ${ind(T('Contaminación', 'Pollution'), b.pollution, a.pollution, round, false)}
        </table>
      </aside>
    </div>
    <div class="np-foot"><button class="btn-sign" data-close>${state.status ? T('Ver el desenlace', 'See the outcome') : T(`Comenzar el mes ${state.month}`, `Start month ${state.month}`)}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Pantalla de inicio (configuración de la partida)
// ---------------------------------------------------------------------------
export function langPicker() {
  const cur = getLang();
  return `<div class="lang-pick" role="group" aria-label="${T('Idioma', 'Language')}">${Object.entries(LANGS)
    .map(([k, label]) => `<button type="button" class="pill ${k === cur ? 'on' : ''}" data-lang="${k}" aria-pressed="${k === cur}">${label}</button>`)
    .join('')}</div>`;
}

// Aviso de analítica (pantalla de inicio y Opciones). Si cambia lo que se mide, actualizarlo.
export function privacyHTML() {
  return `<p class="privacy-note">${T(
    'Este sitio usa Google Analytics y Vercel Analytics para contar visitas y ver cómo se juega (dificultad elegida, meses jugados, si se gana o se pierde), de forma anónima: nunca se envía el nombre de su municipio ni datos personales.',
    'This site uses Google Analytics and Vercel Analytics to count visits and see how the game is played (difficulty chosen, months played, wins and losses), anonymously: your town name and personal data are never sent.',
  )}</p>`;
}

export function creditHTML() {
  return `<span class="credit-v">v${VERSION}</span> · ${T('Creado por', 'Created by')} ${AUTHOR}`;
}

/** Lo que dice el campo del nombre cuando está vacío. */
export const mayorHint = (she) => (she ? T('Nombre de la alcaldesa (opcional)', "Mayor's name (optional)") : T('Nombre del alcalde (opcional)', "Mayor's name (optional)"));

export function setupHTML(saved, defaults) {
  const diffs = Object.entries(DIFFICULTIES)
    .map(
      ([k, d]) => `<label class="choice ${k === defaults.difficulty ? 'on' : ''}">
        <input type="radio" name="difficulty" value="${k}" ${k === defaults.difficulty ? 'checked' : ''}>
        <b>${tr(d.label)}</b><small>${tr(d.desc)}</small><em>${T('Meta', 'Target')}: ${d.electionTarget}% · ${T('Caja', 'Cash')}: <span data-cash="${d.money}">${money(d.money)}</span></em></label>`,
    )
    .join('');
  const durs = DURATIONS.map(
    (d) => `<label class="pill ${d.months === defaults.months ? 'on' : ''}">
      <input type="radio" name="months" value="${d.months}" ${d.months === defaults.months ? 'checked' : ''}>
      <b>${tr(d.label)}</b><small>${tr(d.desc)}</small></label>`,
  ).join('');
  return `<div class="title-card setup">
    ${langPicker()}
    <div class="title-seal">⚖</div>
    <h1>CITY HALL</h1>
    <p class="subtitle">${T('Despacho del Alcalde', "The Mayor's Office")}</p>
    <p class="intro">${T(
      `Usted acaba de posesionarse. Cada mes llegan documentos a su escritorio: licencias de construcción,
      convenios con municipios vecinos, decretos y peticiones de la gente. Revise el plano, negocie, pida créditos, decida y selle.`,
      `You have just taken office. Every month, documents land on your desk: building permits,
      agreements with neighboring towns, decrees and petitions from the people. Check the map, negotiate, take out loans, decide and stamp.`,
    )}</p>
    <p class="save-note"><b>💾 ${T('Su partida se guarda sola', 'Your game saves itself')}</b> ${T(
      'en este navegador. Si cierra el juego, vuelva a abrirlo en el mismo navegador y dispositivo y le aparecerá «Continuar». En otro navegador, en otro equipo o en modo incógnito no la va a encontrar, y si borra los datos del navegador se pierde.',
      'in this browser. If you close the game, open it again in the same browser and device and you will see “Continue”. In another browser, on another device or in private mode it won’t be there, and clearing your browser data deletes it.',
    )}</p>
    ${saved
      ? `<button class="btn-sign continue" data-continue>${T(
          `Continuar en ${esc(saved.cityName)} · mes ${saved.month} de ${saved.maxMonths}`,
          `Continue in ${esc(saved.cityName)} · month ${saved.month} of ${saved.maxMonths}`,
        )}</button><div class="or">${T(
          'o empiece una gestión nueva (reemplaza la partida guardada)',
          'or start a new term (it replaces the saved game)',
        )}</div>`
      : ''}
    <form class="setup-form" autocomplete="off">
      <div class="field-row">
        <label class="name-field">${T('Municipio', 'Town')}
          <span class="name-wrap"><input id="city-name" name="city" maxlength="28" value="${esc(defaults.city)}"><button type="button" class="dice" data-dice title="${T('Nombre al azar', 'Random name')}">🎲</button></span></label>
      </div>
      <div class="field-row">
        <label class="name-field">${T('Su nombre', 'Your name')}
          <span class="name-wrap"><input id="mayor-name" name="mayor" maxlength="40" placeholder="${mayorHint(defaults.honorific === 'alcaldesa')}" value="${esc(defaults.mayor || '')}"><button type="button" class="dice" data-mayor-dice title="${T('Nombre al azar', 'Random name')}">🎲</button></span></label>
        <div class="field-col"><span class="field-label">${T('Trato', 'Title')}</span>
          <div class="pills">
            <label class="pill ${defaults.honorific === 'alcalde' ? 'on' : ''}"><input type="radio" name="honorific" value="alcalde" ${defaults.honorific === 'alcalde' ? 'checked' : ''}><b>${T('Señor Alcalde', 'Mr. Mayor')}</b></label>
            <label class="pill ${defaults.honorific === 'alcaldesa' ? 'on' : ''}"><input type="radio" name="honorific" value="alcaldesa" ${defaults.honorific === 'alcaldesa' ? 'checked' : ''}><b>${T('Señora Alcaldesa', 'Madam Mayor')}</b></label>
          </div></div>
      </div>
      <span class="field-label">${T('País', 'Country')} <small class="field-hint">${T('Define la moneda, los nombres de las entidades y de la gente, y la geografía del municipio.', 'Sets the currency, the names of institutions and people, and the town’s geography.')}</small></span>
      <div class="countries">${countryPicker(defaults.country)}</div>
      <span class="field-label">${T('Bandera y escudo', 'Flag and crest')}</span>
      <div class="flag-summary">${flagSummaryHTML(defaults.flag, defaults.crests[defaults.crestIdx ?? 0])}</div>
      <span class="field-label">${T('Duración del periodo', 'Length of term')}</span>
      <div class="pills">${durs}</div>
      <span class="field-label">${T('Dificultad', 'Difficulty')}</span>
      <div class="choices">${diffs}</div>
      <label class="tut-toggle"><span class="switch"><input type="checkbox" name="tutorial" ${defaults.tutorial ? 'checked' : ''}><i></i></span>
        <span><b>${T('Recorrido guiado', 'Guided tour')}</b><small>${T('Le muestran el despacho paso a paso en un municipio de práctica. Recomendado la primera vez.', "You'll be shown around the office step by step in a practice town. Recommended the first time.")}</small></span></label>
      <button class="btn-sign" type="submit">${T('Asumir el cargo', 'Take office')}</button>
    </form>
    <p class="credit">${creditHTML()}</p>
    ${privacyHTML()}
  </div>`;
}

/** v0.6.0: dónde queda el municipio. Cambia instituciones, nombres, moneda y tipos de municipio. */
function countryPicker(sel) {
  return COUNTRY_IDS.map((id) => {
    const c = COUNTRIES[id];
    return `<label class="cty ${id === sel ? 'on' : ''}" title="${esc(tr(c.name))}${c.sub ? ` (${esc(tr(c.sub))})` : ''}">
      <input type="radio" name="country" value="${id}" ${id === sel ? 'checked' : ''}>${countryFlagSVG(id, 40)}
      <b>${esc(tr(c.name))}</b>${c.sub ? `<small>${esc(tr(c.sub))}</small>` : ''}</label>`;
  }).join('');
}

/** En el inicio: la bandera y el escudo como quedaron, y el botón que abre el editor. */
export function flagSummaryHTML(flag, crest) {
  return `<span class="fs-preview">${flagSVG(flag, { w: 78, crest })}${crestSVG(crest, { size: 34 })}</span>
    <button type="button" class="btn fs-open" data-flag-open>${T('Personalizar bandera y escudo', 'Customize flag and crest')}</button>`;
}

/** La ventana del editor (se monta encima del inicio). */
export function flagDialogHTML() {
  return `<div class="flag-dialog-card" role="dialog" aria-modal="true" aria-label="${T('Bandera y escudo del municipio', 'Town flag and crest')}">
    <h3>${T('Bandera y escudo del municipio', 'Town flag and crest')}</h3>
    <div class="flag-maker" data-flag-maker></div>
    <div class="fd-actions"><button type="button" class="btn-sign" data-flag-done>${T('Listo', 'Done')}</button></div></div>`;
}

/**
 * v0.6.0: editor de la bandera del municipio: hasta 3 colores de la paleta, el diseño (cada botón es la
 * bandera en miniatura con los colores escogidos) y el escudo del municipio (que sale en las cartas y,
 * si el jugador quiere, en la bandera). crests: los escudos para escoger, ya teñidos.
 */
export function flagMakerHTML(flag, slot, crests, crestIdx) {
  const crest = crests[crestIdx];
  const slots = [0, 1, 2]
    .map((i) => {
      const c = flag.colors[i];
      const label = c ? tr(PALETTE.find((p) => p.c === c)?.name || '') : T('Agregar un tercer color', 'Add a third color');
      return `<button type="button" class="fm-slot ${i === slot ? 'on' : ''} ${c ? '' : 'empty'}" data-slot="${i}" style="${c ? `background:${c}` : ''}" title="${esc(label)}" aria-label="${T(`Color ${i + 1}`, `Color ${i + 1}`)}: ${esc(label)}">${c ? '' : '+'}</button>`;
    })
    .join('');
  const designs = LAYOUTS.map(
    (l) => `<button type="button" class="fm-design ${l.id === flag.layout ? 'on' : ''}" data-layout="${l.id}" title="${esc(tr(l.name))}" aria-label="${esc(tr(l.name))}">${flagSVG({ ...flag, layout: l.id, crest: false }, { w: 48 })}</button>`,
  ).join('');
  const crestBtns = crests
    .map((c, i) => `<button type="button" class="fm-crest ${i === crestIdx ? 'on' : ''}" data-crest="${i}" aria-label="${T(`Escudo ${i + 1}`, `Crest ${i + 1}`)}">${crestSVG(c, { size: 30 })}</button>`)
    .join('');
  return `<div class="fm-top">
      <div class="fm-preview">${flagSVG(flag, { w: 150, crest })}</div>
      <div class="fm-controls">
        <div class="fm-row"><span class="fm-sub">${T('Colores', 'Colors')}</span><span class="fm-slots">${slots}</span>${flag.colors.length > 2 ? `<button type="button" class="fm-drop" data-drop title="${T('Quitar el tercer color', 'Remove the third color')}">✕ ${T('3.er color', '3rd color')}</button>` : ''}
          <button type="button" class="dice" data-flag-dice title="${T('Bandera al azar', 'Random flag')}">🎲</button></div>
        <div class="fm-palette">${PALETTE.map((p) => `<button type="button" class="fm-sw" data-color="${p.c}" style="background:${p.c}" title="${esc(tr(p.name))}" aria-label="${esc(tr(p.name))}"></button>`).join('')}</div>
      </div>
    </div>
    <div class="fm-sub">${T('Diseño', 'Design')}</div>
    <div class="fm-designs">${designs}</div>
    <div class="fm-sub">${T('Escudo del municipio', 'Town crest')} <small>${T('(sale en las cartas)', '(it goes on your letters)')}</small></div>
    <div class="fm-crests">${crestBtns}<button type="button" class="dice" data-crest-dice title="${T('Otros escudos', 'Other crests')}">🎲</button>
      <button type="button" class="pill fm-oncrest ${flag.crest ? 'on' : ''}" data-crest-toggle aria-pressed="${flag.crest ? 'true' : 'false'}"><b>${flag.crest ? '✓ ' : ''}${T('En la bandera', 'On the flag')}</b></button></div>`;
}

export function optionsHTML(settings, inGame) {
  const scales = [
    [0.9, 'A−'],
    [1, 'A'],
    [1.15, 'A+'],
    [1.3, 'A++'],
  ];
  return `<div class="title-card options">
    <h2>${T('Opciones', 'Options')}</h2>
    <div class="opt-row"><span>${T('Idioma', 'Language')}</span>${langPicker()}</div>
    <div class="opt-row"><span>${T('Música', 'Music')}</span>
      <label class="switch"><input type="checkbox" data-opt="music" ${settings.music ? 'checked' : ''}><i></i></label>
      <input type="range" min="0" max="1" step="0.05" value="${settings.musicVolume}" data-opt="musicVolume" aria-label="${T('Volumen de la música', 'Music volume')}"></div>
    <div class="opt-row"><span>${T('Efectos de sonido', 'Sound effects')}</span>
      <label class="switch"><input type="checkbox" data-opt="sfx" ${settings.sfx ? 'checked' : ''}><i></i></label>
      <input type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume}" data-opt="sfxVolume" aria-label="${T('Volumen de los efectos', 'Effects volume')}"></div>
    <div class="opt-row"><span>${T('Tamaño de letra', 'Text size')}</span>
      <div class="pills tight">${scales
        .map(([v, l]) => `<button type="button" class="pill ${settings.textScale === v ? 'on' : ''}" data-scale="${v}">${l}</button>`)
        .join('')}</div></div>
    <div class="opt-row"><span>${T('Reducir animaciones', 'Reduce motion')}</span>
      <label class="switch"><input type="checkbox" data-opt="reduceMotion" ${settings.reduceMotion ? 'checked' : ''}><i></i></label></div>
    <div class="opt-row"><span>${T('Reloj en emergencias y prensa', 'Timer in emergencies and press')}</span>
      <label class="switch"><input type="checkbox" data-opt="emergencyTimer" ${settings.emergencyTimer !== false ? 'checked' : ''}><i></i></label></div>
    <div class="title-actions">
      <button class="btn-sign" data-close>${T('Volver al despacho', 'Back to the office')}</button>
      <button class="btn" data-news>${glyph('news')} ${T('Novedades', "What's new")}</button>
      ${inGame ? `<button class="btn" data-tutorial>${T('Repetir el recorrido guiado', 'Replay the guided tour')}</button><button class="btn" data-menu>${T('Menú principal', 'Main menu')}</button>` : ''}
    </div>
    <p class="credit">${creditHTML()}</p>
    ${privacyHTML()}
  </div>`;
}

// ---------------------------------------------------------------------------
// Gaceta Municipal: notas de las versiones nuevas (data/changelog.js)
// ---------------------------------------------------------------------------
/**
 * opts.mode: 'update' (abrió el juego y hay versión nueva) | 'browse' (desde Opciones)
 * opts.saved: partida guardada que se puede continuar (solo en 'update')
 * opts.confirming: está confirmando que quiere empezar de cero
 */
export function gazetteHTML(entries, { mode = 'browse', saved = null, confirming = false, older = [] } = {}) {
  const latest = entries[0];
  // Índice por versión cuando hay varias ediciones; 'older': las que no se muestran (botón para verlas)
  const index = entries.length > 2
    ? `<nav class="gz-index" aria-label="${T('Ediciones', 'Editions')}">${entries.map((e, i) => `<button type="button" data-jump="${i}" title="${esc(tr(e.title))}">v${e.version}</button>`).join('')}</nav>`
    : '';
  const more = older.length
    ? `<div class="gz-more"><button type="button" class="btn" data-older>${glyph('news')} ${T(`Ver ediciones anteriores (v${older[older.length - 1].version} a v${older[0].version})`, `See earlier editions (v${older[older.length - 1].version} to v${older[0].version})`)}</button></div>`
    : '';
  const editions = entries
    .map(
      (e, i) => `<section class="gz-edition ${i ? 'older' : ''}" data-edition="${i}">
        <h2 class="gz-title"><span>v${e.version}</span> ${esc(tr(e.title))}</h2>
        <p class="gz-lead">${esc(tr(e.lead))}</p>
        <ul class="gz-items">${e.items
          .map((it) => `<li><span class="gz-icon">${glyph(it.icon)}</span><div><b>${esc(tr(it.title))}</b><p>${esc(tr(it.text))}</p></div></li>`)
          .join('')}</ul></section>`,
    )
    .join('');
  let foot;
  if (mode === 'browse') {
    foot = `<button class="btn-sign" data-close>${T('Volver', 'Back')}</button>`;
  } else if (saved && confirming) {
    foot = `<p class="gz-confirm">${T(
      `¿Seguro? Se borrará su partida en <b>${esc(saved.cityName)}</b> (mes ${saved.month} de ${saved.maxMonths}) y no se puede recuperar.`,
      `Are you sure? Your game in <b>${esc(saved.cityName)}</b> (month ${saved.month} of ${saved.maxMonths}) will be deleted and can't be recovered.`,
    )}</p>
      <div class="title-actions"><button class="btn-sign danger" data-fresh-yes>${T('Sí, empezar de cero', 'Yes, start from scratch')}</button>
      <button class="btn" data-fresh-no>${T('No, volver', 'No, go back')}</button></div>`;
  } else if (saved) {
    foot = `<div class="gz-save"><b>💾 ${T('Su partida guardada sigue intacta', 'Your saved game is safe')}</b>
        <p>${T(
          `Puede seguir en ${esc(saved.cityName)} con esta versión. Algunas novedades solo llegan en las partidas nuevas: para estrenar todo, empiece una gestión nueva.`,
          `You can keep playing in ${esc(saved.cityName)} with this version. Some of the new features only come with new games: to try everything, start a new term.`,
        )}</p></div>
      <div class="title-actions"><button class="btn-sign" data-continue>${T(
        `Continuar en ${esc(saved.cityName)} · mes ${saved.month} de ${saved.maxMonths}`,
        `Continue in ${esc(saved.cityName)} · month ${saved.month} of ${saved.maxMonths}`,
      )}</button>
      <button class="btn" data-fresh>${T('Empezar una gestión nueva', 'Start a new term')}</button></div>`;
  } else {
    foot = `<button class="btn-sign" data-close>${T('A trabajar', 'Get to work')}</button>`;
  }
  return `<div class="newspaper gazette">
    <header class="np-head">
      <div class="np-meta"><span>${T('Edición extraordinaria', 'Special edition')}</span><span>${latest ? esc(tr(latest.date)) : ''}</span><span>v${VERSION}</span></div>
      <h1>${T('Gaceta Municipal', 'Municipal Gazette')}</h1>
      <div class="np-sub">${mode === 'update' ? T('Novedades del despacho: llegó una versión nueva', 'News from the office: a new version has arrived') : T('Todas las novedades del despacho', 'Everything new at the office')}</div>
    </header>
    ${index}
    ${editions}
    ${more}
    <div class="np-foot gz-foot">${foot}</div>
  </div>`;
}

// Al terminar el tutorial (recorrido guiado) (si alcanzó a hacer algo en él)
export function practiceEndHTML(state) {
  const city = `<b>${esc(state.cityName)}</b>`;
  return `<div class="title-card practice-end">
    <div class="title-seal">✎</div>
    <h2>${T('Fin del tutorial', 'End of the tutorial')}</h2>
    <p>${T(
      'Villa del Ensayo era un municipio de práctica: lo que firmó, rechazó o pidió prestado allá no cuenta.',
      'Villa del Ensayo was a practice town: whatever you signed, rejected or borrowed there does not count.',
    )}</p>
    <p>${T(`Ahora sí, este es su despacho en ${city}. Cada sello cuenta.`, `Now for real, this is your office in ${city}. Every stamp counts.`)}</p>
    <div class="title-actions"><button class="btn-sign" data-close>${T('Empezar de verdad', 'Start for real')}</button></div>
  </div>`;
}

// v0.8: cómo quedaron las promesas de campaña (solo si hubo elecciones)
function promisesEnding(state) {
  const r = state.plan?.result;
  if (!r) return '';
  const item = (id, ok) => chip(PROMISES[id].icon, esc(tr(PROMISES[id].name)), ok ? 'good' : 'bad', ok ? T('Cumplida', 'Kept') : T('Incumplida', 'Broken'));
  return `<div class="ficha"><div class="ficha-row"><span class="ficha-label">${T('Promesas', 'Promises')}</span><span class="chips">${[
    ...r.kept.map((id) => item(id, true)),
    ...r.broken.map((id) => item(id, false)),
    chip('🗳', T(`${signed(r.bonus)} en las urnas`, `${signed(r.bonus)} at the polls`), r.bonus > 0 ? 'good' : r.bonus < 0 ? 'bad' : ''),
  ].join('')}</span></div></div>`;
}

export function endingHTML(state) {
  const s = state.status;
  return `<div class="title-card ending ${s.win ? 'win' : 'lose'}">
    <div class="title-seal">${s.win ? '★' : '✕'}</div>
    <h2>${esc(tr(s.title))}</h2>
    <p>${esc(tr(s.text))}</p>
    ${promisesEnding(state)}
    <dl class="summary">
      ${state.mayorName ? `<dt>${state.honorific === 'alcaldesa' ? T('Alcaldesa', 'Mayor') : T('Alcalde', 'Mayor')}</dt><dd>${esc(state.mayorName)} · ${esc(state.cityName)}</dd>` : ''}
      <dt>${T('Dificultad', 'Difficulty')}</dt><dd>${tr(DIFFICULTIES[state.difficulty].label)}</dd>
      <dt>${T('Meses de gobierno', 'Months in office')}</dt><dd>${Math.min(state.month - 1, state.maxMonths)} ${T('de', 'of')} ${state.maxMonths}</dd>
      <dt>${T('Población final', 'Final population')}</dt><dd>${num(state.pop)}</dd>
      <dt>${T('Tesorería', 'Treasury')}</dt><dd>${money(state.money)}</dd>
      <dt>${T('Deuda pendiente', 'Outstanding debt')}</dt><dd>${money(state.loans.reduce((a, l) => a + l.balance, 0))}</dd>
      <dt>${T('Obras construidas', 'Projects built')}</dt><dd>${state.buildings.length}</dd>
      <dt>${T('Aprobación', 'Approval')}</dt><dd>${Math.round(state.approval)}%</dd>
      <dt>${T('Integridad', 'Integrity')}</dt><dd>${tr(integrityLevel(state).label)}${dossierOf(state).length ? T(` · ${dossierOf(state).length} sobre(s) en el expediente`, ` · ${dossierOf(state).length} envelope(s) in the case file`) : ''}</dd>
    </dl>
    <button class="btn-sign" data-new>${T('Nueva gestión', 'New term')}</button>
    <p class="credit">${creditHTML()}</p>
  </div>`;
}

export function nameplateHTML(state) {
  return `${crestSVG(state.crest, { size: 46 })}<div class="np-plate"><small>${T('Alcaldía de', 'City Hall of')}</small><b>${esc(state.cityName)}</b></div>`;
}
