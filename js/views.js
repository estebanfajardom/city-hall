// Plantillas HTML: documentos (con su presentación), contenedores, periódico y pantallas.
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

const honor = (state) =>
  state.honorific === 'alcaldesa'
    ? { title: 'Señora Alcaldesa', of: 'de la Alcaldesa', short: 'alcaldesa' }
    : { title: 'Señor Alcalde', of: 'del Alcalde', short: 'alcalde' };

// ---------------------------------------------------------------------------
// Efectos de una obra, en filas legibles
// ---------------------------------------------------------------------------
export function effectRows(monthly = {}, onBuild = {}) {
  const rows = [];
  const add = (label, text, good) => rows.push(`<li class="${good ? 'good' : 'bad'}"><span>${label}</span><b>${text}</b></li>`);
  if (monthly.money) add('Flujo de caja', `${signedMoney(monthly.money)}/mes`, monthly.money > 0);
  if (monthly.energy) add(monthly.energy > 0 ? 'Genera energía' : 'Consume energía', `${num(Math.abs(monthly.energy))} MW`, monthly.energy > 0);
  if (monthly.wasteCap) add('Capacidad para basura', `+${num(monthly.wasteCap)} t/mes`, true);
  if (monthly.waste) add('Genera basura', `${num(monthly.waste)} t/mes`, false);
  if (monthly.pollution) add('Contaminación', signed(monthly.pollution), monthly.pollution < 0);
  if (monthly.approval) add('Satisfacción ciudadana', signed(monthly.approval), monthly.approval > 0);
  if (monthly.growth) add('Crecimiento poblacional', `+${(monthly.growth * 100).toFixed(1)}%/mes`, true);
  if (onBuild.pop) add('Nuevos habitantes', `+${num(onBuild.pop)}`, true);
  if (onBuild.approval) add('Reacción al anunciarla', signed(onBuild.approval), onBuild.approval > 0);
  return rows.join('');
}

export function shortEffects(m = {}) {
  const parts = [];
  if (m.money) parts.push(`${signedMoney(m.money)}/mes`);
  if (m.energy) parts.push(`${signed(m.energy)} MW`);
  if (m.wasteCap) parts.push(`+${num(m.wasteCap)} t basura`);
  if (m.waste) parts.push(`genera ${num(m.waste)} t`);
  if (m.pollution) parts.push(`contaminación ${signed(m.pollution)}`);
  if (m.approval) parts.push(`aprobación ${signed(m.approval)}`);
  return parts.join(', ') || 'sin efectos mensuales';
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
    return { type: 'neighbor', name: `Alcaldía de ${n.name}`, city: n.name, crest: n.crest, office: n.mayor.female ? 'Despacho de la Alcaldesa' : 'Despacho del Alcalde' };
  }
  if (doc.ours) return { type: 'ours', name: `Alcaldía de ${state.cityName}`, unit: doc.from, crest: state.crest };
  return { type: 'external', name: doc.from };
}

function letterhead(doc, state) {
  const s = sender(doc, state);
  switch (doc.letterhead) {
    case 'contractor':
      return `<header class="lh lh-contractor">${logoSVG(s.name, s.logo, 48)}
        <div><div class="lh-name">${esc(s.name)}</div>
        <div class="lh-sub">NIT 900.${String(s.logo).padStart(3, '0')}.${(s.logo * 7) % 1000}-${s.logo % 9} · Ingeniería y construcción</div></div></header>`;
    case 'calligraphic':
      return `<header class="lh lh-calli">${crestSVG(s.crest, { size: 44 })}
        <div class="lh-script">${esc(s.name)}</div><div class="lh-rule"></div><div class="lh-sub">${s.office || esc(s.unit || 'Despacho')}</div></header>`;
    case 'modern':
      return `<header class="lh lh-modern">${crestSVG(s.crest || state.crest, { size: 34 })}
        <div><div class="lh-name">${esc(s.name)}</div><div class="lh-sub">${esc(s.unit || doc.from || '')}</div></div></header>`;
    case 'classic':
      if (!s.crest) {
        return `<header class="lh lh-classic lh-nocrest"><div><div class="lh-name">${esc(s.name)}</div>
          <div class="lh-sub">Correspondencia oficial</div></div></header>`;
      }
      return `<header class="lh lh-classic">${crestSVG(s.crest, { size: 40 })}
        <div class="lh-center"><div class="lh-name">${s.type === 'ours' || s.type === 'neighbor' ? 'Alcaldía Municipal' : esc(s.name)}</div>
        <div class="lh-big">${esc(s.city || (s.type === 'ours' ? state.cityName : ''))}</div>
        <div class="lh-sub">${s.type === 'ours' ? esc(s.unit || 'Despacho') : s.office}</div></div>
        <div class="lh-dept">República<br>Departamento<br>del Litoral</div></header>`;
    default:
      return '';
  }
}

function radicado(doc, state) {
  if (doc.ours || doc.style === 'hand') return '';
  return `<div class="radicado"><b>ALCALDÍA DE ${esc(state.cityName.toUpperCase())}</b>
    <span>Radicado N.º ${doc.folio}</span><span>${gameDate(state, doc.month, Math.min(28, doc.day + 1))}</span><span>Folios: ${1 + (doc.folio % 4)}</span></div>`;
}

function signature(doc, state) {
  if (!doc.signer) return '';
  const s = sender(doc, state);
  const seal = s.type === 'neighbor' || s.type === 'ours' ? sealSVG(s.name, doc.wax === '#2c3f73' ? '#2c3f73' : '#4b3a8c', 96) : '';
  return `<div class="sign">
    <div class="sign-close">${doc.style === 'hand' ? 'Agradecemos su atención,' : 'Atentamente,'}</div>
    <div class="sign-ink">${esc(doc.signer.name.split(' ').slice(0, 2).join(' '))}</div>
    <div class="sign-name">${esc(doc.signer.name)}</div><div class="sign-role">${esc(doc.signer.role)}</div>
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

function salutation(state) {
  const h = honor(state);
  return `<p class="to">${h.title}<br>${esc(state.cityName)}<br>E. S. D.</p>`;
}

// ---------------------------------------------------------------------------
// Documentos por tipo
// ---------------------------------------------------------------------------
function proposalDoc(doc, state, counterOpen) {
  const def = BUILDINGS[doc.type];
  const soil = doc.relocated
    ? '<i>Pendiente: la obra fue reubicada por el Despacho.</i>'
    : `«Terreno de ${TERRAIN[doc.claimedTerrain].name.toLowerCase()}, apto para la obra.»`;
  return docShell(
    doc,
    state,
    `${dateLine(doc, state, 'Ciudad')}
    ${salutation(state)}
    <p class="subject"><b>Asunto:</b> Solicitud de licencia de construcción</p>
    <p>Por medio de la presente, ${esc(doc.from)} solicita licencia para adelantar la siguiente obra en jurisdicción del municipio:</p>
    <dl class="fields">
      <dt>Obra</dt><dd>${def.icon} <b>${def.name}</b></dd>
      <dt>Ubicación</dt><dd><span class="sector-tag">Sector ${sectorName(doc.x, doc.y)}</span>${doc.relocated ? ' <em>(reubicada)</em>' : ''}</dd>
      <dt>Estudio de suelos</dt><dd>${soil}</dd>
      <dt>Presupuesto</dt><dd><b>${money(doc.cost)}</b>${doc.round > 1 ? ' <em>(renegociado)</em>' : ''}</dd>
    </dl>
    <p class="desc">${def.desc}</p>
    <h4>Ficha técnica (en condiciones ideales)</h4>
    <ul class="effects">${effectRows(def.monthly, def.onBuild)}</ul>
    ${doc.note ? `<p class="note-typed">${esc(doc.note)}</p>` : ''}
    ${signature(doc, state)}
    <div class="postit">${def.hint}<span>— Asesor técnico</span></div>
    ${counterOpen ? counterForm(doc) : ''}`,
  );
}

function tradeDoc(doc, state, counterOpen) {
  const n = state.neighbors[doc.city];
  const k = TRADE_KINDS[doc.tradeKind];
  const total = doc.amount * doc.price * (k.weReceive ? 1 : -1);
  const bal = computeBalance(state);
  const situation =
    k.resource === 'waste'
      ? `Hoy generamos ${bal.wasteGen} t/mes de basura y podemos disponer de ${bal.wasteCap} t/mes.`
      : `Hoy producimos ${bal.energyProd} MW y consumimos ${bal.energyDemand} MW.`;
  const roundNote =
    doc.round > 1
      ? `<p class="note-typed">Contrapropuesta, ronda ${doc.round} de 3. Ustedes pidieron ${money(doc.prevAsk)} por ${k.unitShort}.${
          doc.noCounter ? ' <b>Esta es nuestra última oferta.</b>' : ''
        }</p>`
      : '';
  return docShell(
    doc,
    state,
    `${dateLine(doc, state, n.name)}
    ${salutation(state)}
    <p class="subject"><b>Asunto:</b> ${k.title}</p>
    ${roundNote}
    <p>Reciba un cordial saludo. ${k.text(n.name, doc.amount, money(doc.price))}</p>
    <dl class="fields">
      <dt>Cantidad</dt><dd>${doc.amount} ${k.unit}</dd>
      <dt>Precio</dt><dd>${money(doc.price)} por ${k.unitShort}</dd>
      <dt>Total mensual</dt><dd class="${total >= 0 ? 'good' : 'bad'}"><b>${signedMoney(total)}</b> para nuestras arcas</dd>
      <dt>Duración</dt><dd>${doc.months} meses (valor total ${signedMoney(total * doc.months)})</dd>
    </dl>
    ${signature(doc, state)}
    <div class="memo"><b>Nota del Despacho</b>${situation} Relación con ${n.name}: <b>${relationLabel(state.relations[doc.city])}</b>.</div>
    ${counterOpen ? counterForm(doc) : ''}`,
  );
}

function policyDoc(doc, state) {
  const p = POLICIES[doc.policy];
  const h = honor(state);
  if (p.petition) {
    return docShell(
      doc,
      state,
      `<p class="date-line">${gameDate(state, doc.month, doc.day)}</p>
      <p>${h.title}:</p>
      <p class="subject">${p.title.replace('Petición: ', '')}</p>
      <p>${p.body}</p>
      <p>Firmamos los vecinos,</p>
      <div class="hand-sigs"><span>${esc(doc.signer.name)}</span><span>y ${doc.signatures} firmas más</span></div>
      <p class="from-hand">${esc(doc.from)}</p>
      <div class="memo memo-typed"><b>Concepto de la Secretaría</b>
        <div class="consequences"><div><h5>Si se aprueba</h5><p>${p.approveText}</p></div><div><h5>Si se rechaza</h5><p>${p.rejectText}</p></div></div></div>`,
      'petition',
    );
  }
  return docShell(
    doc,
    state,
    `<h2 class="doc-title">${doc.ours ? 'Memorando' : 'Comunicación oficial'}</h2>
    <dl class="memo-head">
      <dt>Para:</dt><dd>Despacho ${h.of}</dd>
      <dt>De:</dt><dd>${esc(doc.from)}</dd>
      <dt>Fecha:</dt><dd>${gameDate(state, doc.month, doc.day)}</dd>
      <dt>Asunto:</dt><dd><b>${p.title}</b></dd>
    </dl>
    <p>${p.body}</p>
    <div class="consequences"><div><h5>Si se aprueba</h5><p>${p.approveText}</p></div><div><h5>Si se rechaza</h5><p>${p.rejectText}</p></div></div>
    ${signature(doc, state)}`,
  );
}

function letterDoc(doc, state) {
  return docShell(
    doc,
    state,
    `${doc.ours ? '' : dateLine(doc, state, sender(doc, state).city || 'Ciudad')}
    <p class="subject"><b>Asunto:</b> ${esc(doc.title)}</p>
    <div class="letter-body">${paragraphs(doc.body)}</div>
    ${signature(doc, state)}`,
  );
}

export function renderDoc(doc, state, counterOpen) {
  switch (doc.kind) {
    case 'proposal':
      return proposalDoc(doc, state, counterOpen);
    case 'trade':
      return tradeDoc(doc, state, counterOpen);
    case 'policy':
      return policyDoc(doc, state);
    default:
      return letterDoc(doc, state);
  }
}

function counterForm(doc) {
  if (doc.kind === 'trade') {
    const k = TRADE_KINDS[doc.tradeKind];
    const suggestion = Math.round((doc.price * (k.weReceive ? 1.2 : 0.8)) / 5) * 5;
    const total = suggestion * doc.amount * (k.weReceive ? 1 : -1);
    return `<form class="counter-slip" autocomplete="off">
      <h4>Formulario de contraoferta</h4>
      <label>${k.weReceive ? 'Pedimos' : 'Ofrecemos pagar'} por ${k.unitShort}: $
        <input type="number" inputmode="numeric" name="price" min="5" step="5" value="${suggestion}"></label>
      <p>Total mensual: <b id="counter-total">${signedMoney(total)} / mes</b></p>
      <div class="row"><button class="btn" type="submit">Sellar y enviar</button>
      <button class="btn" type="button" id="counter-cancel">Cancelar</button></div>
    </form>`;
  }
  const suggestion = Math.round((doc.cost * 0.85) / 1000) * 1000;
  return `<form class="counter-slip" autocomplete="off">
    <h4>Formulario de contraoferta</h4>
    <label>El Despacho ofrece pagar: $
      <input type="number" inputmode="numeric" name="price" min="1000" step="1000" value="${suggestion}"></label>
    <p>Cotizado: ${money(doc.cost)} · <b id="counter-total">${Math.round((1 - suggestion / doc.cost) * 100)}% menos</b></p>
    <div class="row"><button class="btn" type="submit">Sellar y enviar</button>
    <button class="btn" type="button" id="counter-cancel">Cancelar</button></div>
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
        <div class="ct-body"><span class="ct-stamp">CORRESPONDENCIA<br>RECIBIDA</span>
          <span class="ct-hand">Licencia · ${esc(s.name.split(' ').slice(0, 2).join(' '))}</span></div>
        <div class="ct-flap"><span class="ct-button"></span></div><span class="ct-button low"></span><i class="ct-string"></i></div>`;
    case 'folder':
      return `<div class="ct ct-folder" style="--folder:${doc.folderColor}">
        <div class="ct-peek"></div>
        <div class="ct-cover"><div class="ct-emboss">${crestSVG(state.crest, { size: 34 })}</div>
          <span class="ct-label">PARA FIRMA ${h.of.toUpperCase()}</span></div></div>`;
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
          <span class="ct-typed">${h.title}<br>Alcaldía de ${esc(state.cityName)}</span></div>
        <div class="ct-flap"><span class="ct-wax"></span></div></div>`;
  }
}

// ---------------------------------------------------------------------------
// Periódico mensual
// ---------------------------------------------------------------------------
export function reportHTML(report, state) {
  const headline = report.news.find((n) => n.headline)?.headline ?? `Un mes más en ${state.cityName}`;
  const items = report.news.map((n) => `<li class="${n.tone}">${esc(n.text)}</li>`).join('');
  const fin = report.finance.map(([l, v]) => `<tr><td>${l}</td><td class="${v < 0 ? 'bad' : ''}">${signedMoney(v)}</td></tr>`).join('');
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
      <div class="np-meta"><span>Edición N.º ${report.month}</span><span>${gameDate(state, report.month, 28)}</span><span>Precio: $500</span></div>
      <h1>El Heraldo de ${esc(state.cityName)}</h1>
      <div class="np-sub">Balance del mes ${report.month} de la administración · Fundado en 1923</div>
    </header>
    <h2 class="np-headline">${esc(headline)}</h2>
    <div class="np-cols">
      <section><h3>Noticias</h3><ul class="np-news">${items}</ul></section>
      <aside class="np-box">
        <h3>Tesorería municipal</h3>
        <table>${fin}<tr class="total"><td>Neto del mes</td><td class="${net < 0 ? 'bad' : 'good'}">${signedMoney(net)}</td></tr></table>
        <h3>Indicadores</h3>
        <table>
          ${ind('Tesorería', b.money, a.money, money)}
          ${ind('Población', b.pop, a.pop, num)}
          ${ind('Aprobación', b.approval, a.approval, pct)}
          ${ind('Contaminación', b.pollution, a.pollution, round, false)}
        </table>
      </aside>
    </div>
    <div class="np-foot"><button class="btn-sign" data-close>${state.status ? 'Ver el desenlace' : `Comenzar el mes ${state.month}`}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Pantalla de inicio (configuración de la partida)
// ---------------------------------------------------------------------------
export function setupHTML(saved, defaults) {
  const diffs = Object.entries(DIFFICULTIES)
    .map(
      ([k, d]) => `<label class="choice ${k === defaults.difficulty ? 'on' : ''}">
        <input type="radio" name="difficulty" value="${k}" ${k === defaults.difficulty ? 'checked' : ''}>
        <b>${d.label}</b><small>${d.desc}</small><em>Meta: ${d.electionTarget}% · Caja: ${money(d.money)}</em></label>`,
    )
    .join('');
  const durs = DURATIONS.map(
    (d) => `<label class="pill ${d.months === defaults.months ? 'on' : ''}">
      <input type="radio" name="months" value="${d.months}" ${d.months === defaults.months ? 'checked' : ''}>
      <b>${d.label}</b><small>${d.desc}</small></label>`,
  ).join('');
  return `<div class="title-card setup">
    <div class="title-seal">⚖</div>
    <h1>CITY HALL</h1>
    <p class="subtitle">Despacho del Alcalde</p>
    <p class="intro">Usted acaba de posesionarse. Cada mes llegan documentos a su escritorio: licencias de construcción,
      convenios con municipios vecinos, decretos y peticiones de la gente. Revise el plano, negocie, pida créditos, decida y selle.</p>
    ${saved ? `<button class="btn-sign continue" data-continue>Continuar en ${esc(saved.cityName)} · mes ${saved.month} de ${saved.maxMonths}</button><div class="or">o empiece una gestión nueva</div>` : ''}
    <form class="setup-form" autocomplete="off">
      <div class="field-row">
        <label class="name-field">Municipio
          <span class="name-wrap"><input id="city-name" name="city" maxlength="28" value="${esc(defaults.city)}"><button type="button" class="dice" data-dice title="Nombre al azar">🎲</button></span></label>
        <div class="field-col"><span class="field-label">Trato</span>
          <div class="pills">
            <label class="pill ${defaults.honorific === 'alcalde' ? 'on' : ''}"><input type="radio" name="honorific" value="alcalde" ${defaults.honorific === 'alcalde' ? 'checked' : ''}><b>Señor Alcalde</b></label>
            <label class="pill ${defaults.honorific === 'alcaldesa' ? 'on' : ''}"><input type="radio" name="honorific" value="alcaldesa" ${defaults.honorific === 'alcaldesa' ? 'checked' : ''}><b>Señora Alcaldesa</b></label>
          </div></div>
      </div>
      <span class="field-label">Duración del periodo</span>
      <div class="pills">${durs}</div>
      <span class="field-label">Dificultad</span>
      <div class="choices">${diffs}</div>
      <button class="btn-sign" type="submit">Asumir el cargo</button>
    </form>
  </div>`;
}

export function optionsHTML(settings, inGame) {
  const scales = [
    [0.9, 'A−'],
    [1, 'A'],
    [1.15, 'A+'],
    [1.3, 'A++'],
  ];
  return `<div class="title-card options">
    <h2>Opciones</h2>
    <div class="opt-row"><span>Música</span>
      <label class="switch"><input type="checkbox" data-opt="music" ${settings.music ? 'checked' : ''}><i></i></label>
      <input type="range" min="0" max="1" step="0.05" value="${settings.musicVolume}" data-opt="musicVolume" aria-label="Volumen de la música"></div>
    <div class="opt-row"><span>Efectos de sonido</span>
      <label class="switch"><input type="checkbox" data-opt="sfx" ${settings.sfx ? 'checked' : ''}><i></i></label>
      <input type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume}" data-opt="sfxVolume" aria-label="Volumen de los efectos"></div>
    <div class="opt-row"><span>Tamaño de letra</span>
      <div class="pills tight">${scales
        .map(([v, l]) => `<button type="button" class="pill ${settings.textScale === v ? 'on' : ''}" data-scale="${v}">${l}</button>`)
        .join('')}</div></div>
    <div class="opt-row"><span>Reducir animaciones</span>
      <label class="switch"><input type="checkbox" data-opt="reduceMotion" ${settings.reduceMotion ? 'checked' : ''}><i></i></label></div>
    <div class="title-actions">
      <button class="btn-sign" data-close>Volver al despacho</button>
      ${inGame ? '<button class="btn" data-menu>Menú principal</button>' : ''}
    </div>
  </div>`;
}

export function endingHTML(state) {
  const s = state.status;
  return `<div class="title-card ending ${s.win ? 'win' : 'lose'}">
    <div class="title-seal">${s.win ? '★' : '✕'}</div>
    <h2>${esc(s.title)}</h2>
    <p>${esc(s.text)}</p>
    <dl class="summary">
      <dt>Dificultad</dt><dd>${DIFFICULTIES[state.difficulty].label}</dd>
      <dt>Meses de gobierno</dt><dd>${Math.min(state.month - 1, state.maxMonths)} de ${state.maxMonths}</dd>
      <dt>Población final</dt><dd>${num(state.pop)}</dd>
      <dt>Tesorería</dt><dd>${money(state.money)}</dd>
      <dt>Deuda pendiente</dt><dd>${money(state.loans.reduce((a, l) => a + l.balance, 0))}</dd>
      <dt>Obras construidas</dt><dd>${state.buildings.length}</dd>
      <dt>Aprobación</dt><dd>${Math.round(state.approval)}%</dd>
    </dl>
    <button class="btn-sign" data-new>Nueva gestión</button>
  </div>`;
}

export function nameplateHTML(state) {
  return `${crestSVG(state.crest, { size: 46 })}<div class="np-plate"><small>Alcaldía de</small><b>${esc(state.cityName)}</b></div>`;
}
