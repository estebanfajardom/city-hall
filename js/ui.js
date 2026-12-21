// Interfaz del despacho: conecta el DOM con las reglas de game.js.
// Escena: pared del fondo (room.js) + escritorio con plano, carpeta de trabajo y bandejas.
import * as G from './game.js';
import { Rng } from './rng.js';
import { drawMap, eventToTile, sectorName, siteContext } from './map.js';
import { TERRAIN } from './data/terrain.js';
import { BUILDINGS } from './data/buildings.js';
import { TRADE_KINDS } from './data/cities.js';
import { cityName as randomCityName } from './data/names.js';
import { computeBalance } from './economy.js';
import { debtIndicators } from './banking.js';
import { renderDoc, reportHTML, shortEffects, containerHTML, setupHTML, optionsHTML, endingHTML, nameplateHTML } from './views.js';
import { bankHTML } from './bankview.js';
import { roomSVG, updateClock } from './room.js';
import { money, signedMoney, num, esc } from './format.js';
import * as Save from './save.js';
import { loadSettings, saveSettings } from './settings.js';
import { setBusVolume } from './audio.js';
import { music } from './music.js';
import { sfx } from './sfx.js';

const $ = (sel) => document.querySelector(sel);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Las animaciones nunca bloquean el juego: si el navegador las pausa, se sigue igual.
const play = (el, frames, opts) => {
  const a = el.animate(frames, opts);
  return Promise.race([a.finished.catch(() => {}), wait(opts.duration + 150)]).then(() => a);
};
const mobile = () => window.matchMedia('(max-width: 900px)').matches;

let state = null; // partida en juego (null en la pantalla de inicio)
let backdrop = null; // partida de muestra para pintar el despacho detrás del menú
let settings = loadSettings();
let hover = null;
let pickMode = false;
let counterOpen = false;
let busy = false;
let modalKind = null;
let bankForm = { amount: 50000, term: 24 };
let bankConfirm = null;
let audioUnlocked = false;

export function boot() {
  applySettings();
  bindOnce();
  setInterval(() => updateClock(document), 20000);
  showSetup();
}

// ---------------------------------------------------------------------------
// Preferencias y audio
// ---------------------------------------------------------------------------
function applySettings() {
  document.documentElement.style.setProperty('--text-scale', settings.textScale);
  document.body.classList.toggle('reduce-motion', settings.reduceMotion);
  sfx.enabled = settings.sfx;
  if (audioUnlocked) {
    setBusVolume('music', settings.musicVolume * 0.8);
    setBusVolume('sfx', settings.sfxVolume);
    if (settings.music) music.start();
    else music.stop();
  }
}

// El navegador solo deja sonar audio después de un gesto del jugador.
function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  applySettings();
}

const motion = () => !settings.reduceMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 0 = todo tranquilo · 1 = me está llevando el demonio. Mueve la música. */
function stress(s) {
  const b = computeBalance(s);
  const target = s.rules.electionTarget;
  let v = 0;
  v += Math.max(0, (target - s.approval) / 35);
  if (s.money < 0) v += 0.4;
  else if (s.money < 30000) v += 0.15;
  if (b.net < 0) v += 0.1;
  v += b.blackout * 1.5 + b.overflowRatio;
  v += Math.max(0, (s.pollution - 40) / 60);
  const light = debtIndicators(s).light;
  if (light === 'amarillo') v += 0.1;
  if (light === 'rojo') v += 0.3;
  if (s.month > s.maxMonths - 3 && s.approval < target) v += 0.15;
  return Math.max(0, Math.min(1, v));
}

// ---------------------------------------------------------------------------
// Inicio de partida
// ---------------------------------------------------------------------------
function paintRoom(s) {
  const office = $('#office').style;
  office.setProperty('--wood-a', s.decor.wood.a);
  office.setProperty('--wood-b', s.decor.wood.b);
  office.setProperty('--leather', s.decor.leather);
  office.setProperty('--trim', s.decor.wall.trim);
  $('#room').innerHTML = roomSVG(s);
  updateClock(document);
  $('#nameplate').innerHTML = nameplateHTML(s);
}

function startWith(s) {
  state = s;
  pickMode = false;
  counterOpen = false;
  hover = null;
  bankConfirm = null;
  document.body.classList.remove('backdrop');
  music.setSeed(s.music.seed);
  paintRoom(s);
  renderAll();
  if (state.status) showEnding();
  else if (state.phase === 'report' && state.lastReport) showReport(state.lastReport);
}

function showSetup() {
  state = null;
  const saved = Save.load();
  const canContinue = saved && !saved.status ? saved : null;
  backdrop = canContinue || G.newGame({ seed: 20261 });
  document.body.classList.add('backdrop');
  paintRoom(backdrop);
  clearDesk();
  const dice = new Rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const defaults = { city: randomCityName(dice), honorific: dice.chance(0.5) ? 'alcalde' : 'alcaldesa', months: 24, difficulty: 'normal' };

  openModal('setup', setupHTML(canContinue, defaults) + '<button class="corner-opt" data-options>⚙ Opciones</button>', (root) => {
    root.addEventListener('change', (e) => {
      const input = e.target;
      if (input.type !== 'radio') return;
      root.querySelectorAll(`input[name="${input.name}"]`).forEach((r) => r.closest('label').classList.toggle('on', r.checked));
      sfx.click();
    });
    root.querySelector('[data-dice]').addEventListener('click', () => {
      root.querySelector('#city-name').value = randomCityName(dice);
      sfx.click();
    });
    root.querySelector('[data-options]').addEventListener('click', () => showOptions(false));
    root.querySelector('[data-continue]')?.addEventListener('click', () => {
      closeModal();
      startWith(canContinue);
    });
    root.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const s = G.newGame({
        cityName: String(f.get('city') || '').trim() || defaults.city,
        honorific: f.get('honorific'),
        months: Number(f.get('months')),
        difficulty: f.get('difficulty'),
      });
      Save.save(s);
      sfx.pen();
      closeModal();
      startWith(s);
    });
  });
}

function clearDesk() {
  for (const id of ['#ledger', '#doc-holder', '#inbox', '#actions', '#stamps', '#outbox', '#contracts', '#map-info']) $(id).innerHTML = '';
  const c = $('#map');
  c.getContext('2d').clearRect(0, 0, c.width, c.height);
}

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------
function bindOnce() {
  const canvas = $('#map');
  document.addEventListener('pointerdown', unlockAudio, { capture: true });

  canvas.addEventListener('mousemove', (e) => {
    if (!state || e.pointerType === 'touch') return;
    const t = eventToTile(canvas, state.map, e);
    if (t !== hover) {
      hover = t;
      renderMap();
    }
  });
  canvas.addEventListener('mouseleave', () => {
    if (!state || mobile()) return;
    hover = null;
    renderMap();
  });
  canvas.addEventListener('click', (e) => {
    if (!state) return;
    const t = eventToTile(canvas, state.map, e);
    if (!t) return;
    if (!pickMode) {
      hover = t; // en pantallas táctiles el toque muestra la ficha del sector
      return renderMap();
    }
    const r = G.relocate(state, t.x, t.y);
    toast(r.msg, r.ok ? 'good' : 'bad');
    if (r.ok) {
      sfx.pen();
      pickMode = false;
      Save.save(state);
      toggleMap(false);
      renderAll();
    } else sfx.nope();
  });

  $('#tools').addEventListener('click', onToolClick);
  $('#tools').addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act="take"]')) {
      e.preventDefault();
      takeDoc();
    }
  });
  $('#end-month').addEventListener('click', endMonth);
  $('#ledger').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (!b || !state) return;
    sfx.click();
    if (b.dataset.open === 'bank') openBank();
    else if (b.dataset.open === 'options') showOptions(true);
    else if (b.dataset.open === 'map') toggleMap();
  });
  $('#board').addEventListener('click', (e) => {
    if (e.target.closest('[data-close-map]')) {
      if (pickMode) {
        pickMode = false;
        renderAll();
      }
      toggleMap(false);
    }
  });
  $('#room').addEventListener('click', (e) => {
    if (state && e.target.closest('#phone')) openBank();
  });
  $('#room').addEventListener('keydown', (e) => {
    if (state && e.target.closest('#phone') && (e.key === 'Enter' || e.key === ' ')) openBank();
  });

  const holder = $('#doc-holder');
  holder.addEventListener('submit', onCounterSubmit);
  holder.addEventListener('input', onCounterInput);
  holder.addEventListener('click', (e) => {
    if (e.target.closest('#counter-cancel')) {
      counterOpen = false;
      renderDesk();
      renderTools();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (pickMode) {
      pickMode = false;
      toggleMap(false);
      renderAll();
    } else if (modalKind === 'bank' || modalKind === 'options-game') closeModal();
  });
  window.addEventListener('resize', () => state && renderMap());
}

function toggleMap(force) {
  const show = force ?? !$('#board').classList.contains('show');
  $('#board').classList.toggle('show', show);
  if (show && state) renderMap();
}

function onToolClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || !state) return;
  const act = el.dataset.act;
  if (!act) return;
  if (act === 'take') takeDoc();
  else if (act === 'relocate') {
    pickMode = !pickMode;
    counterOpen = false;
    sfx.click();
    if (mobile()) toggleMap(pickMode);
    renderAll();
  } else if (act === 'counter') {
    counterOpen = !counterOpen;
    pickMode = false;
    sfx.paper();
    renderAll();
    if (counterOpen) $('#doc-holder .counter-slip')?.scrollIntoView({ behavior: motion() ? 'smooth' : 'auto', block: 'center' });
  } else stampDoc(act);
}

function onCounterInput(e) {
  if (e.target.name !== 'price' || !state?.desk) return;
  const d = state.desk;
  const v = Number(e.target.value) || 0;
  const out = $('#counter-total');
  if (!out) return;
  if (d.kind === 'trade') {
    const k = TRADE_KINDS[d.tradeKind];
    out.textContent = `${signedMoney(v * d.amount * (k.weReceive ? 1 : -1))} / mes`;
  } else {
    out.textContent = `${Math.round((1 - v / d.cost) * 100)}% menos`;
  }
}

async function onCounterSubmit(e) {
  e.preventDefault();
  if (busy || !state?.desk) return;
  const d = state.desk;
  const v = Math.round(Number(new FormData(e.target).get('price')));
  const bad = (msg) => {
    sfx.nope();
    toast(msg, 'bad');
  };
  if (!(v > 0)) return bad('Escriba un valor válido.');
  if (d.kind === 'proposal' && v >= d.cost) return bad('Eso no es una contraoferta: es igual o más que lo cotizado.');
  if (d.kind === 'trade') {
    const k = TRADE_KINDS[d.tradeKind];
    if (k.weReceive ? v <= d.price : v >= d.price) {
      return bad(k.weReceive ? 'Pida más de lo que ofrecen, o simplemente apruebe.' : 'Ofrezca pagar menos de lo que piden, o simplemente apruebe.');
    }
  }
  await stampAndSend('counter', { price: v });
}

// ---------------------------------------------------------------------------
// Animaciones de documentos
// ---------------------------------------------------------------------------
const OPEN_SOUND = { folder: 'folder', manila: 'envelope', envelope: 'envelope', small: 'envelope' };

async function takeDoc() {
  if (busy || state.desk || !state.inbox.length) return;
  busy = true;
  const from = $('#inbox .tray-stack .ct:last-child');
  const doc = G.takeNext(state);
  counterOpen = false;
  Save.save(state);

  if (motion() && from) {
    sfx.paper();
    const fromRect = from.getBoundingClientRect();
    const ws = $('#workspace').getBoundingClientRect();
    const w = Math.min(380, ws.width * 0.82);
    const h = w / 1.45;
    const left = ws.left + (ws.width - w) / 2;
    const top = ws.top + Math.min(ws.height * 0.22, 150);

    const fly = document.createElement('div');
    fly.className = 'fly';
    fly.innerHTML = containerHTML(doc, state);
    Object.assign(fly.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    $('#fly-layer').appendChild(fly);
    renderTools(); // la bandeja ya no muestra ese sobre

    const sx = fromRect.width / w;
    const dx = fromRect.left - left;
    const dy = fromRect.top - top;
    await play(
      fly,
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}) rotate(-4deg)`, boxShadow: '0 2px 4px rgba(0,0,0,.4)' },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 40}px) scale(${(sx + 1) / 2 + 0.06}) rotate(3deg)`, offset: 0.55 },
        { transform: 'none', boxShadow: '0 14px 30px rgba(0,0,0,.45)' },
      ],
      { duration: 620, easing: 'cubic-bezier(.3,.7,.3,1)' },
    );
    sfx[OPEN_SOUND[doc.container] || 'paper']();
    fly.querySelector('.ct').classList.add('open');
    await wait(520);
    renderDesk(true);
    renderMap();
    renderActions();
    play(fly, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(60px) scale(.94)', opacity: 0 }], {
      duration: 420,
      easing: 'ease-in',
      fill: 'forwards',
    }).then(() => fly.remove());
    await wait(260);
  } else {
    sfx.paper();
    renderAll();
  }
  busy = false;
  renderAll();
}

async function stampDoc(action) {
  if (busy || !state.desk) return;
  if (pickMode) {
    sfx.nope();
    return toast('Termine o cancele la reubicación primero (Esc).', 'bad');
  }
  if (action === 'approve') {
    const chk = G.canApprove(state, state.desk);
    if (!chk.ok) {
      sfx.nope();
      return toast(chk.msg, 'bad');
    }
  }
  await stampAndSend(action, {});
}

const INK = { approve: 'Aprobado', reject: 'Rechazado', archive: 'Archivado', counter: 'Contraoferta' };

async function stampAndSend(action, payload) {
  busy = true;
  const docEl = $('#doc-holder .doc');
  if (docEl) {
    const s = document.createElement('div');
    s.className = `imprint ink-${action}`;
    s.textContent = INK[action];
    s.style.setProperty('--r', `${(Math.random() * 24 - 12).toFixed(1)}deg`);
    const visible = Math.max(0, $('#workspace').scrollTop);
    s.style.top = `${visible + 60 + Math.random() * 120}px`;
    s.style.left = `${10 + Math.random() * 35}%`;
    docEl.appendChild(s);
    sfx.stamp();
    await wait(motion() ? 650 : 250);
    if (motion()) {
      sfx.paper();
      const out = $('#outbox');
      const r = docEl.getBoundingClientRect();
      const o = out.getBoundingClientRect();
      const tx = o.width ? o.left + o.width / 2 - (r.left + r.width / 2) : 0;
      const ty = o.width ? o.top + o.height / 2 - (r.top + 80) : window.innerHeight;
      const tilt = docEl.style.getPropertyValue('--tilt') || '0deg';
      docEl.style.transformOrigin = '50% 80px';
      await play(
        docEl,
        [{ transform: `rotate(${tilt})`, opacity: 1 }, { transform: `translate(${tx}px, ${ty}px) scale(.12) rotate(${8 + Math.random() * 10}deg)`, opacity: 0.6 }],
        { duration: 520, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' },
      );
    }
  }
  const msg = G.decide(state, action, payload);
  busy = false;
  counterOpen = false;
  pickMode = false;
  Save.save(state);
  renderAll();
  if (motion()) $('#outbox .tray-stack')?.animate([{ transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  if (msg) toast(msg.text, msg.tone);
}

async function endMonth() {
  if (busy || !state || state.desk || state.inbox.length || state.phase !== 'desk') return;
  sfx.pen();
  const report = G.endMonth(state);
  Save.save(state);
  renderAll();
  await wait(motion() ? 450 : 0);
  showReport(report);
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------
function renderAll() {
  if (!state) return;
  renderLedger();
  renderMap();
  renderContracts();
  renderDesk();
  renderTools();
  music.setStress(stress(state));
}

function renderLedger() {
  const b = computeBalance(state);
  const ap = Math.round(state.approval);
  const target = state.rules.electionTarget;
  const ind = debtIndicators(state);
  const card = (label, value, sub = '', cls = '', extra = '') =>
    `<div class="stat ${cls}"><span class="label">${label}</span><span class="value">${value}</span><span class="sub">${sub}</span>${extra}</div>`;
  const pendingLoans = state.loans.filter((l) => l.status === 'pending').length;
  $('#ledger').innerHTML = [
    card('Mes', `${Math.min(state.month, state.maxMonths)} / ${state.maxMonths}`, state.pending.length ? `${state.pending.length} obra(s) en curso` : state.rules.label),
    card('Tesorería', money(state.money), `${signedMoney(b.net)}/mes estimado`, state.money < 0 ? 'bad' : ''),
    `<button class="stat stat-btn light-${ind.light}" data-open="bank" title="Crédito público">
      <span class="label">Deuda</span><span class="value">${ind.debt ? money(ind.debt) : 'Sin deuda'}</span>
      <span class="sub"><i class="dot"></i>${b.debtService ? `cuotas ${money(b.debtService)}/mes` : pendingLoans ? 'desembolso pendiente' : 'semáforo ' + ind.light}</span></button>`,
    card('Población', num(state.pop), `${money(b.taxes)} en impuestos`),
    card('Aprobación', `${ap}%`, `Meta: ${target}% al final`, ap < 35 ? 'bad' : ap >= target ? 'good' : '', `<span class="meter"><i style="width:${ap}%"></i><b style="left:${target}%"></b></span>`),
    card('Contaminación', `${Math.round(state.pollution)}`, state.pollution > 40 ? 'Nivel preocupante' : 'Bajo control', state.pollution > 40 ? 'bad' : ''),
    card('Energía', `${b.energyProd} / ${b.energyDemand} MW`, b.deficit ? `Déficit de ${b.deficit} MW` : `Sobran ${b.energyBalance} MW`, b.deficit ? 'bad' : ''),
    card('Basura', `${b.wasteGen} / ${b.wasteCap} t`, b.wasteOverflow ? `Desborde: ${b.wasteOverflow} t` : `Vertedero viejo: ${state.oldLandfill} t`, b.wasteOverflow ? 'bad' : ''),
    `<div class="ledger-btns">
      <button class="icon-btn map-btn" data-open="map" title="Plano del municipio" aria-label="Plano">🗺</button>
      <button class="icon-btn" data-open="bank" title="Bancos" aria-label="Bancos">🏦</button>
      <button class="icon-btn" data-open="options" title="Opciones y menú" aria-label="Opciones">⚙</button></div>`,
  ].join('');
}

function tileInfo(t) {
  const c = siteContext(state.map, t);
  const parts = [`<b>${sectorName(t.x, t.y)}</b>`, TERRAIN[t.terrain].name];
  if (t.terrain !== 'rio' && t.terrain !== 'mar') {
    if (c.riverside) parts.push('ribereño');
    if (c.coastal) parts.push('costero');
  }
  if (t.mineral) parts.push('◆ yacimiento mineral');
  if (t.center) parts.push('casco urbano');
  let extra = '';
  if (t.building) {
    const def = BUILDINGS[t.building];
    if (t.underConstruction) extra = `<br>🚧 ${def.name} en construcción`;
    else {
      const b = state.buildings.find((b) => b.x === t.x && b.y === t.y);
      extra = `<br>${def.icon} ${def.name}: ${shortEffects(b?.monthly)}${b?.floodRisk ? ' · <span class="bad">inundable</span>' : ''}`;
    }
  }
  return parts.join(' · ') + extra;
}

function renderMap() {
  if (!state) return;
  const d = state.desk;
  drawMap($('#map'), state.map, {
    hover,
    pickMode,
    highlight: d && d.kind === 'proposal' ? { x: d.x, y: d.y } : null,
    iconOf: (type) => BUILDINGS[type].icon,
  });
  $('#board').classList.toggle('picking', pickMode);
  $('#map-title').textContent = `Plano de ${state.cityName}`;
  $('#map-info').innerHTML = pickMode
    ? '<b>Reubicación:</b> toque el nuevo sector (Esc para cancelar). La primera vez cuesta 10% más.'
    : hover
      ? tileInfo(hover)
      : mobile()
        ? 'Toque un sector para consultarlo.'
        : 'Pase el cursor sobre el plano para consultar un sector.';
}

function renderContracts() {
  const rows = state.contracts.map((c) => {
    const k = TRADE_KINDS[c.kind];
    const total = c.amount * c.price * (k.weReceive ? 1 : -1);
    return `<li><span>${k.short(c.amount)} · ${esc(state.neighbors[c.city].name)}</span><span class="${total >= 0 ? 'good' : 'bad'}">${signedMoney(total)}/mes · ${c.monthsLeft} m</span></li>`;
  });
  const mods = state.modifiers.map((m) => `<li><span>${esc(m.label)}</span><span>${m.monthsLeft} m</span></li>`);
  const loans = state.loans.map(
    (l) => `<li><span>🏦 ${esc(l.bankName)}</span><span>${l.status === 'pending' ? 'por desembolsar' : `${money(l.balance)} · ${l.term - l.monthsPaid} m`}</span></li>`,
  );
  const all = rows.concat(mods, loans);
  $('#contracts').innerHTML = all.length ? all.join('') : '<li class="muted">Ninguno por ahora.</li>';
}

function renderDesk(arriving = false) {
  const holder = $('#doc-holder');
  if (!state.desk) {
    holder.innerHTML = `<div class="desk-empty">${
      state.inbox.length
        ? `<span>Tome un documento de la bandeja de entrada</span>`
        : state.phase === 'desk'
          ? '<span>No quedan documentos este mes.</span><span>Firme el cierre del mes.</span>'
          : ''
    }</div>`;
    return;
  }
  holder.innerHTML = renderDoc(state.desk, state, counterOpen);
  if (arriving) {
    $('#workspace').scrollTop = 0;
    holder.querySelector('.doc')?.classList.add('arriving');
  }
  if (counterOpen) holder.querySelector('input[name="price"]')?.focus({ preventScroll: true });
}

const stampBtn = (act, label, disabled = false) =>
  `<button class="stamp ${act}" data-act="${act}" ${disabled ? 'disabled' : ''} title="Sellar: ${label}">
     <span class="handle"></span><span class="base">${label}</span></button>`;

function renderActions() {
  const d = state.desk;
  const canCounter = d && (d.kind === 'trade' || d.kind === 'proposal') && !d.noCounter;
  $('#actions').innerHTML =
    d && (d.kind === 'trade' || d.kind === 'proposal')
      ? `${d.kind === 'proposal' ? `<button class="btn ${pickMode ? 'active' : ''}" data-act="relocate">📍 ${pickMode ? 'Cancelar' : 'Reubicar'}</button>` : ''}
         <button class="btn ${counterOpen ? 'active' : ''}" data-act="counter" ${canCounter ? '' : 'disabled'}>✉ ${counterOpen ? 'Cerrar' : 'Contraoferta'}</button>`
      : '';
  $('#stamps').innerHTML = !d
    ? stampBtn('approve', 'Aprobado', true) + stampBtn('reject', 'Rechazado', true)
    : d.kind === 'letter'
      ? stampBtn('archive', 'Archivado')
      : stampBtn('approve', 'Aprobado') + stampBtn('reject', 'Rechazado');
}

function renderTools() {
  const d = state.desk;
  const n = state.inbox.length;
  const ready = n && !d && !busy;
  // Los sobres se apilan en la bandeja; el de encima (último en el DOM) es el siguiente.
  const shown = state.inbox.slice(0, 4).reverse();
  const stack = shown
    .map((doc, i) => {
      const rot = ((doc.folio * 37) % 7) - 3;
      const off = ((doc.folio * 13) % 9) - 4;
      return `<div class="tray-item" style="--i:${i}; --rot:${rot}deg; --off:${off}px">${containerHTML(doc, state)}</div>`;
    })
    .join('');
  $('#inbox').innerHTML = `<div class="tray-label">Entrada</div>
    <div class="tray-box ${ready ? 'ready' : ''}" ${ready ? 'data-act="take" role="button" tabindex="0" title="Tomar el siguiente documento"' : ''}>
      <div class="tray-stack">${stack}</div><div class="tray-front"></div></div>
    <div class="tray-count">${n ? `${n} pendiente${n > 1 ? 's' : ''}` : 'Vacía'}</div>`;

  renderActions();

  const sheets = Array.from({ length: Math.min(state.outbox, 5) }, (_, i) => `<i style="--i:${i}"></i>`).join('');
  $('#outbox').innerHTML = `<div class="tray-label">Salida</div>
    <div class="tray-box out"><div class="tray-stack">${sheets}</div><div class="tray-front"></div></div>
    <div class="tray-count">${state.outbox} despachado${state.outbox === 1 ? '' : 's'}</div>`;

  const endBtn = $('#end-month');
  const canEnd = !n && !d && state.phase === 'desk';
  endBtn.disabled = !canEnd;
  endBtn.classList.toggle('pulse', canEnd);
}

// ---------------------------------------------------------------------------
// Ventanas modales
// ---------------------------------------------------------------------------
function openModal(kind, html, onMount) {
  const m = $('#modal');
  modalKind = kind;
  m.className = `modal modal-${kind}`;
  m.innerHTML = html;
  m.scrollTop = 0;
  onMount?.(m);
}

function closeModal() {
  const m = $('#modal');
  m.className = 'modal hidden';
  m.innerHTML = '';
  modalKind = null;
}

// Un solo manejador para el banco: el contenido se redibuja sin perder los eventos.
function openBank() {
  if (!state || state.status) return;
  sfx.phone();
  bankConfirm = null;
  const b = computeBalance(state);
  const d = state.desk;
  const need = d && d.kind === 'proposal' && d.cost > state.money ? d.cost - state.money : b.net < 0 ? -b.net * 3 : 50000;
  bankForm.amount = Math.max(10000, Math.ceil(need / 5000) * 5000);
  openModal('bank', '<div class="bank-wrap"></div>', (root) => {
    const wrap = root.querySelector('.bank-wrap');
    const draw = () => {
      const keep = root.scrollTop;
      wrap.innerHTML = bankHTML(state, bankForm, bankConfirm);
      root.scrollTop = keep;
    };
    draw();
    root.onclick = (e) => {
      if (e.target === root || e.target.closest('[data-close]')) return closeModal();
      const t = e.target.closest('[data-amount],[data-ask],[data-take],[data-cancel-take],[data-prepay]');
      if (!t) return;
      if (t.dataset.amount) {
        bankForm.amount = Number(t.dataset.amount);
        bankConfirm = null;
        sfx.click();
      } else if (t.dataset.ask) {
        bankConfirm = t.dataset.ask;
        sfx.paper();
      } else if (t.hasAttribute('data-cancel-take')) {
        bankConfirm = null;
      } else if (t.dataset.take) {
        const r = G.takeLoan(state, t.dataset.take, bankForm.amount, bankForm.term);
        bankConfirm = null;
        toast(r.msg, r.ok ? 'good' : 'bad');
        if (r.ok) {
          sfx.stamp();
          setTimeout(() => sfx.coins(), 250);
          Save.save(state);
          renderAll();
        } else sfx.nope();
      } else if (t.dataset.prepay) {
        const r = G.prepayLoan(state, t.dataset.prepay);
        toast(r.msg, r.ok ? 'good' : 'bad');
        if (r.ok) {
          sfx.coins();
          Save.save(state);
          renderAll();
        } else sfx.nope();
      }
      draw();
    };
    root.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      bankForm.amount = Math.max(1000, Math.round(Number(f.get('amount')) || 0));
      bankForm.term = Number(f.get('term'));
      bankConfirm = null;
      sfx.click();
      draw();
    };
    root.onchange = (e) => {
      if (e.target.name === 'term') root.querySelector('form.bank-form').requestSubmit();
    };
  });
}

function showOptions(inGame) {
  const back = () => (inGame ? closeModal() : showSetup());
  openModal(inGame ? 'options-game' : 'options', optionsHTML(settings, inGame), (root) => {
    root.addEventListener('input', (e) => {
      const key = e.target.dataset.opt;
      if (!key) return;
      settings[key] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
      saveSettings(settings);
      applySettings();
      if (key === 'sfx' || key === 'sfxVolume') sfx.click();
    });
    root.addEventListener('click', (e) => {
      const scale = e.target.closest('[data-scale]');
      if (scale) {
        settings.textScale = Number(scale.dataset.scale);
        saveSettings(settings);
        applySettings();
        root.querySelectorAll('[data-scale]').forEach((b) => b.classList.toggle('on', b === scale));
        if (state) renderMap();
      }
      if (e.target.closest('[data-close]')) back();
      if (e.target.closest('[data-menu]')) {
        closeModal();
        showSetup();
      }
    });
  });
}

function showReport(report) {
  sfx.newspaper();
  openModal('report', reportHTML(report, state), (root) => {
    root.querySelector('[data-close]').addEventListener('click', () => {
      closeModal();
      if (state.status) return showEnding();
      G.startMonth(state);
      Save.save(state);
      sfx.paper();
      renderAll();
    });
  });
}

function showEnding() {
  music.setStress(state.status.win ? 0 : 0.8);
  openModal('ending', endingHTML(state), (root) =>
    root.querySelector('[data-new]').addEventListener('click', () => {
      Save.clear();
      closeModal();
      showSetup();
    }),
  );
}

function toast(text, tone = '') {
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.textContent = text;
  $('#toasts').appendChild(el);
  setTimeout(() => el.classList.add('out'), 3800);
  setTimeout(() => el.remove(), 4300);
}
