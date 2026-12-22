// Interfaz del despacho: conecta el DOM con las reglas de game.js.
// Escena: pared del fondo (room.js) + escritorio con plano, carpeta de trabajo y bandejas.
import * as G from './game.js';
import { Rng } from './rng.js';
import { drawMap, eventToTile, sectorName, siteContext } from './map.js';
import { TERRAIN } from './data/terrain.js';
import { DIFFICULTIES } from './data/difficulty.js';
import { BUILDINGS } from './data/buildings.js';
import { TRADE_KINDS } from './data/cities.js';
import { cityName as randomCityName } from './data/names.js';
import { computeBalance } from './economy.js';
import { debtIndicators, lightName, restrictions } from './banking.js';
import { pressure } from './pressure.js';
import { integrityLevel, corruptionOf, entityName } from './corruption.js';
import { renderDoc, reportHTML, shortEffects, containerHTML, setupHTML, optionsHTML, endingHTML, nameplateHTML, creditHTML, practiceEndHTML, gazetteHTML } from './views.js';
import { CHANGELOG, newerThan } from './data/changelog.js';
import { VERSION } from './version.js';
import { bankHTML } from './bankview.js';
import { roomSVG, updateClock } from './room.js';
import { money, signedMoney, num, esc } from './format.js';
import * as Save from './save.js';
import { loadSettings, saveSettings } from './settings.js';
import { setBusVolume } from './audio.js';
import { music } from './music.js';
import { sfx } from './sfx.js';
import { initTutorial, resumeTutorial, refreshTutorial } from './tutorial.js';
import { T, tr, setLang, getLang, defaultLang } from './i18n.js';
import { track, endCause } from './analytics.js';

const $ = (sel) => document.querySelector(sel);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Las animaciones nunca bloquean el juego: si el navegador las pausa, se sigue igual.
const play = (el, frames, opts) => {
  const a = el.animate(frames, opts);
  return Promise.race([a.finished.catch(() => {}), wait(opts.duration + 150)]).then(() => a);
};
const mobile = () => window.matchMedia('(max-width: 900px)').matches;

let state = null; // partida en juego (null en la pantalla de inicio)
// Tutorial (recorrido guiado): mientras dura, `state` es la partida de práctica de siempre
// (G.tutorialGame: municipio ficticio, igual para todos) y la partida de verdad espera aquí intacta.
// Al terminar (o saltar) el recorrido se bota la de práctica.
let real = null;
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
  setLang(settings.lang || defaultLang());
  applyStaticText();
  applySettings();
  bindOnce();
  initTutorial({
    getState: () => state,
    save: () => persist(),
    onDone: (result, step) => {
      settings.tutorialDone = true;
      saveSettings(settings);
      track('tutorial_end', { result, step });
      if (real) endPractice();
    },
  });
  setInterval(() => updateClock(document), 20000);
  showSetup();
  // ¿Versión nueva? A quien ya jugaba se le muestra la Gaceta con las novedades (y si tiene partida
  // guardada, se le pregunta si la continúa o empieza de cero). Quien llega por primera vez no la ve.
  const returning = Save.load() || settings.tutorialDone || settings.seenVersion;
  const fresh = newerThan(settings.seenVersion || '0.3.0');
  if (settings.seenVersion !== VERSION) {
    settings.seenVersion = VERSION;
    saveSettings(settings);
    if (returning && fresh.length) showNews('update', () => showSetup(), fresh);
  }
}

/** Gaceta Municipal. mode 'update': versión nueva al abrir el juego · 'browse': desde Opciones. */
function showNews(mode, onBack, entries = CHANGELOG) {
  const saved = mode === 'update' ? Save.load() : null;
  const canContinue = saved && !saved.status ? saved : null;
  let confirming = false;
  const draw = () =>
    openModal('news', gazetteHTML(entries.length ? entries : CHANGELOG.slice(0, 1), { mode, saved: canContinue, confirming }), (root) => {
      root.querySelector('[data-close]')?.addEventListener('click', () => {
        sfx.paper();
        onBack();
      });
      root.querySelector('[data-continue]')?.addEventListener('click', () => {
        closeModal();
        track('game_resume', { difficulty: canContinue.difficulty, month: canContinue.month });
        startWith(canContinue);
      });
      root.querySelector('[data-fresh]')?.addEventListener('click', () => {
        confirming = true;
        sfx.click();
        draw();
      });
      root.querySelector('[data-fresh-no]')?.addEventListener('click', () => {
        confirming = false;
        sfx.click();
        draw();
      });
      root.querySelector('[data-fresh-yes]')?.addEventListener('click', () => {
        Save.clear();
        sfx.paper();
        showSetup();
      });
    });
  sfx.newspaper();
  draw();
}

/** Guarda la partida de verdad (en el tutorial, solo le copia el avance del recorrido; nunca la de práctica). */
function persist() {
  if (real) {
    real.tutorial = state?.tutorial ? { ...state.tutorial } : null;
    Save.save(real);
  } else if (state) Save.save(state);
}

/** Arma la partida de práctica para la partida real `r` (que ya tiene `r.tutorial`). */
function enterPractice(r) {
  real = r;
  state = G.tutorialGame({ honorific: r.honorific, months: r.maxMonths });
  state.tutorial = { ...r.tutorial };
}

function practiceFlag() {
  let el = $('#practice-flag');
  if (!el) {
    el = document.createElement('div');
    el.id = 'practice-flag';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.innerHTML = `<b>${T('Tutorial', 'Tutorial')}</b> ${T('Nada de lo que haga durante el tutorial cuenta', 'Nothing you do during the tutorial counts')}`;
  el.classList.toggle('hidden', !real);
  document.body.classList.toggle('practice', !!real);
}

/** Recorrido desde Opciones a mitad de partida: también en la partida de práctica. */
function replayTutorial() {
  if (!state || real || state.status) return;
  state.tutorial = { step: 0 };
  enterPractice(state);
  persist();
  pickMode = false;
  counterOpen = false;
  hover = null;
  bankConfirm = null;
  practiceFlag();
  music.setSeed(state.music.seed);
  paintRoom(state);
  renderAll();
  resumeTutorial();
}

function endPractice() {
  state = real;
  real = null;
  state.tutorial = null;
  Save.save(state);
  pickMode = false;
  counterOpen = false;
  hover = null;
  bankConfirm = null;
  practiceFlag();
  renderAll();
  music.setSeed(state.music.seed);
  paintRoom(state);
  // Siempre se avisa: el despacho cambia del municipio de práctica al de verdad
  openModal('practice-end', practiceEndHTML(state), (root) =>
    root.querySelector('[data-close]').addEventListener('click', () => {
      sfx.paper();
      closeModal();
    }),
  );
}

// ---------------------------------------------------------------------------
// Idioma: textos fijos del HTML (data-i18n="es|en") y cambio en caliente
// ---------------------------------------------------------------------------
function applyStaticText() {
  const pickText = (v) => {
    const [es, en] = v.split('|');
    return T(es, en);
  };
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = pickText(el.dataset.i18n)));
  document.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', pickText(el.dataset.i18nLabel)));
  document.title = T('City Hall — Despacho del Alcalde', "City Hall — The Mayor's Office");
  $('#credit').innerHTML = creditHTML();
}

// Cambia el idioma y redibuja todo lo visible. Los textos guardados en la partida
// están en los dos idiomas, así que también se traducen.
function changeLanguage(lang, redrawModal) {
  if (lang === settings.lang) return;
  settings.lang = setLang(lang);
  saveSettings(settings);
  track('language_change', { lang });
  sfx.click();
  applyStaticText();
  const s = state || backdrop;
  if (s) paintRoom(s);
  if (state) renderAll();
  practiceFlag();
  refreshTutorial();
  redrawModal();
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

/** 0 = todo tranquilo · 1 = me está llevando el demonio. Mueve la música (ver pressure.js). */
const stress = pressure;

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
  // Recorrido pendiente: se juega en la partida de práctica y la real queda aparte
  real = null;
  if (s.tutorial && !s.status) enterPractice(s);
  else state = s;
  practiceFlag();
  pickMode = false;
  counterOpen = false;
  hover = null;
  bankConfirm = null;
  document.body.classList.remove('backdrop');
  music.setSeed(state.music.seed);
  paintRoom(state);
  renderAll();
  if (state.status) showEnding();
  else if (state.phase === 'report' && state.lastReport) showReport(state.lastReport);
  resumeTutorial();
}

function showSetup(keep = null) {
  state = null;
  real = null; // el avance del recorrido ya quedó guardado en la partida real
  practiceFlag();
  resumeTutorial(); // sin partida: esconde el recorrido
  const saved = Save.load();
  const canContinue = saved && !saved.status ? saved : null;
  backdrop = canContinue || G.newGame({ seed: 20261 });
  document.body.classList.add('backdrop');
  paintRoom(backdrop);
  clearDesk();
  const dice = new Rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const defaults = keep || {
    city: randomCityName(dice),
    honorific: dice.chance(0.5) ? 'alcalde' : 'alcaldesa',
    months: 24,
    difficulty: 'normal',
    tutorial: !settings.tutorialDone,
  };
  // Lo que lleve llenado el jugador, para no perderlo si cambia de idioma
  const current = (root) => {
    const f = new FormData(root.querySelector('form'));
    return {
      city: String(f.get('city') || '') || defaults.city,
      honorific: f.get('honorific'),
      months: Number(f.get('months')),
      difficulty: f.get('difficulty'),
      tutorial: !!f.get('tutorial'),
    };
  };

  openModal('setup', setupHTML(canContinue, defaults) + `<button class="corner-opt" data-options>⚙ ${T('Opciones', 'Options')}</button>`, (root) => {
    root.querySelectorAll('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        const keepNow = current(root);
        changeLanguage(b.dataset.lang, () => showSetup(keepNow));
      }),
    );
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
      track('game_resume', { difficulty: canContinue.difficulty, month: canContinue.month });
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
      if (f.get('tutorial')) s.tutorial = { step: 0 };
      Save.save(s);
      track('game_start', { difficulty: s.difficulty, months: s.maxMonths, lang: getLang(), tutorial: !!s.tutorial });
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
      persist();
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
    out.textContent = `${signedMoney(v * d.amount * (k.weReceive ? 1 : -1))} / ${T('mes', 'month')}`;
  } else {
    out.textContent = `${Math.round((1 - v / d.cost) * 100)}% ${T('menos', 'less')}`;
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
  if (!(v > 0)) return bad(T('Escriba un valor válido.', 'Enter a valid amount.'));
  if (d.kind === 'proposal' && v >= d.cost) return bad(T('Eso no es una contraoferta: es igual o más que lo cotizado.', "That's not a counteroffer: it's equal to or more than the quote."));
  if (d.kind === 'trade') {
    const k = TRADE_KINDS[d.tradeKind];
    if (k.weReceive ? v <= d.price : v >= d.price) {
      return bad(
        k.weReceive
          ? T('Pida más de lo que ofrecen, o simplemente apruebe.', 'Ask for more than they offer, or just approve.')
          : T('Ofrezca pagar menos de lo que piden, o simplemente apruebe.', 'Offer to pay less than they ask, or just approve.'),
      );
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
  persist();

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
    return toast(T('Termine o cancele la reubicación primero (Esc).', 'Finish or cancel the relocation first (Esc).'), 'bad');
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

const INK = () => ({
  approve: T('Aprobado', 'Approved'),
  reject: T('Rechazado', 'Rejected'),
  archive: T('Archivado', 'Filed'),
  counter: T('Contraoferta', 'Counteroffer'),
});

async function stampAndSend(action, payload) {
  busy = true;
  const docEl = $('#doc-holder .doc');
  if (docEl) {
    const s = document.createElement('div');
    s.className = `imprint ink-${action}`;
    s.textContent = INK()[action];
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
  const deciding = state.desk;
  const msg = G.decide(state, action, payload);
  if (!real && action === 'approve' && (deciding?.kind === 'loanoffer' || deciding?.kind === 'rescue')) {
    track('loan_taken', { bank_type: deciding.kind === 'rescue' ? 'rescate' : 'oferta', term: deciding.term, traps: deciding.traps?.length || 0 });
  }
  if (!real && deciding?.kind === 'bribe') track('bribe', { kind: deciding.bribe, accepted: action === 'approve' });
  busy = false;
  counterOpen = false;
  pickMode = false;
  persist();
  renderAll();
  if (motion()) $('#outbox .tray-stack')?.animate([{ transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  if (msg) toast(msg.text, msg.tone);
}

async function endMonth() {
  if (busy || !state || state.desk || state.inbox.length || state.phase !== 'desk') return;
  if (real) {
    sfx.nope();
    return toast(T('Es el tutorial: el mes no se cierra. Termine el tutorial y empieza la partida de verdad.', "It's the tutorial: the month doesn't close. Finish the tutorial to start for real."), 'bad');
  }
  sfx.pen();
  const report = G.endMonth(state);
  persist();
  track('month_end', { difficulty: state.difficulty, month: report.month, approval: Math.round(state.approval) });
  if (state.status) {
    track('game_end', {
      result: state.status.win ? 'win' : 'lose',
      cause: endCause(state),
      difficulty: state.difficulty,
      months: state.maxMonths,
      month: Math.min(state.month - 1, state.maxMonths),
    });
  }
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
    card(
      T('Mes', 'Month'),
      `${Math.min(state.month, state.maxMonths)} / ${state.maxMonths}`,
      state.pending.length ? T(`${state.pending.length} obra(s) en curso`, `${state.pending.length} project(s) underway`) : tr(DIFFICULTIES[state.difficulty]?.label ?? state.rules.label), // las partidas v0.2 guardaron el nombre solo en español
    ),
    card(T('Tesorería', 'Treasury'), money(state.money), T(`${signedMoney(b.net)}/mes estimado`, `${signedMoney(b.net)}/month est.`), state.money < 0 ? 'bad' : ''),
    `<button class="stat stat-btn light-${ind.light}" data-open="bank" title="${T('Crédito público', 'Public credit')}">
      <span class="label">${T('Deuda', 'Debt')}</span><span class="value">${ind.debt ? money(ind.debt) : T('Sin deuda', 'No debt')}</span>
      <span class="sub"><i class="dot"></i>${
        b.debtService
          ? T(`cuotas ${money(b.debtService)}/mes`, `payments ${money(b.debtService)}/month`)
          : pendingLoans
            ? T('desembolso pendiente', 'disbursement pending')
            : T(`semáforo ${lightName(ind.light).toLowerCase()}`, `${lightName(ind.light).toLowerCase()} light`)
      }</span></button>`,
    card(T('Población', 'Population'), num(state.pop), T(`${money(b.taxes)} en impuestos`, `${money(b.taxes)} in taxes`)),
    card(
      T('Aprobación', 'Approval'),
      `${ap}%`,
      T(`Meta: ${target}% al final`, `Target: ${target}% at the end`),
      ap < 35 ? 'bad' : ap >= target ? 'good' : '',
      `<span class="meter"><i style="width:${ap}%"></i><b style="left:${target}%"></b></span>`,
    ),
    integrityCard(),
    card(
      T('Contaminación', 'Pollution'),
      `${Math.round(state.pollution)}`,
      state.pollution > 40 ? T('Nivel preocupante', 'Worrying level') : T('Bajo control', 'Under control'),
      state.pollution > 40 ? 'bad' : '',
    ),
    card(
      T('Energía', 'Energy'),
      `${b.energyProd} / ${b.energyDemand} MW`,
      b.deficit ? T(`Déficit de ${b.deficit} MW`, `${b.deficit} MW short`) : T(`Sobran ${b.energyBalance} MW`, `${b.energyBalance} MW spare`),
      b.deficit ? 'bad' : '',
    ),
    card(
      T('Basura', 'Waste'),
      `${b.wasteGen} / ${b.wasteCap} t`,
      b.wasteOverflow ? T(`Desborde: ${b.wasteOverflow} t`, `Overflow: ${b.wasteOverflow} t`) : T(`Vertedero viejo: ${state.oldLandfill} t`, `Old dump: ${state.oldLandfill} t`),
      b.wasteOverflow ? 'bad' : '',
    ),
    `<div class="ledger-btns">
      <button class="icon-btn map-btn" data-open="map" title="${T('Plano del municipio', 'Town map')}" aria-label="${T('Plano', 'Map')}">🗺</button>
      <button class="icon-btn" data-open="bank" title="${T('Bancos', 'Banks')}" aria-label="${T('Bancos', 'Banks')}">🏦</button>
      <button class="icon-btn" data-open="options" title="${T('Opciones y menú', 'Options and menu')}" aria-label="${T('Opciones', 'Options')}">⚙</button></div>`,
  ].join('');
}

// Medidor de corrupción (v0.5), tipo el honor de RDR2: la barra muestra la integridad (100 − corrupción)
function integrityCard() {
  const lvl = integrityLevel(state);
  const integrity = 100 - corruptionOf(state);
  const inv = state.investigation;
  const sub = inv
    ? T(`Investiga ${entityName(inv.entity, 'es')}`, `Under investigation`)
    : T('Medidor de corrupción', 'Corruption meter');
  return `<div class="stat stat-integrity ${inv ? 'bad' : lvl.tone}" title="${T('Integridad: baja con cada sobre que acepte y sube despacio con cada mes limpio.', 'Integrity: it drops with every envelope you accept and slowly recovers with each clean month.')}">
    <span class="label">${T('Integridad', 'Integrity')}</span><span class="value">${tr(lvl.label)}</span><span class="sub">${sub}</span>
    <span class="meter honor"><i style="width:${integrity}%"></i></span></div>`;
}

function tileInfo(t) {
  const c = siteContext(state.map, t);
  const parts = [`<b>${sectorName(t.x, t.y)}</b>`, tr(TERRAIN[t.terrain].name)];
  if (t.terrain !== 'rio' && t.terrain !== 'mar') {
    if (c.riverside) parts.push(T('ribereño', 'riverside'));
    if (c.coastal) parts.push(T('costero', 'coastal'));
  }
  if (t.mineral) parts.push(T('◆ yacimiento mineral', '◆ mineral deposit'));
  if (t.center) parts.push(T('casco urbano', 'town center'));
  let extra = '';
  if (t.building) {
    const def = BUILDINGS[t.building];
    if (t.underConstruction) extra = `<br>🚧 ${tr(def.name)} ${T('en construcción', 'under construction')}`;
    else {
      const b = state.buildings.find((b) => b.x === t.x && b.y === t.y);
      extra = `<br>${def.icon} ${tr(def.name)}: ${shortEffects(b?.monthly)}${b?.floodRisk ? ` · <span class="bad">${T('inundable', 'floodable')}</span>` : ''}`;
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
  $('#map-title').textContent = T(`Plano de ${state.cityName}`, `Map of ${state.cityName}`);
  $('#map-info').innerHTML = pickMode
    ? T(
        '<b>Reubicación:</b> toque el nuevo sector (Esc para cancelar). La primera vez cuesta 10% más.',
        '<b>Relocation:</b> tap the new sector (Esc to cancel). The first time costs 10% more.',
      )
    : hover
      ? tileInfo(hover)
      : mobile()
        ? T('Toque un sector para consultarlo.', 'Tap a sector to inspect it.')
        : T('Pase el cursor sobre el plano para consultar un sector.', 'Hover over the map to inspect a sector.');
}

function renderContracts() {
  const rows = state.contracts.map((c) => {
    const k = TRADE_KINDS[c.kind];
    const total = c.amount * c.price * (k.weReceive ? 1 : -1);
    return `<li><span>${k.short(c.amount)} · ${esc(state.neighbors[c.city].name)}</span><span class="${total >= 0 ? 'good' : 'bad'}">${signedMoney(total)}${T('/mes', '/mo')} · ${c.monthsLeft} m</span></li>`;
  });
  const mods = state.modifiers.map((m) => `<li><span>${esc(tr(m.label))}</span><span>${m.monthsLeft} m</span></li>`);
  const loans = state.loans.map(
    (l) =>
      `<li><span>🏦 ${esc(l.bankName)}</span><span>${l.status === 'pending' ? T('por desembolsar', 'to be disbursed') : `${money(l.balance)} · ${l.term - l.monthsPaid} m`}</span></li>`,
  );
  const r = restrictions(state);
  const limits = [];
  if (r.freeze) limits.push(`<li class="bad"><span>🛟 ${T('Obras congeladas', 'Works frozen')}</span><span>${r.freeze} m</span></li>`);
  if (r.noCredit) limits.push(`<li class="bad"><span>🛟 ${T('Sin créditos nuevos', 'No new loans')}</span><span>${r.noCredit} m</span></li>`);
  const all = limits.concat(rows, mods, loans);
  $('#contracts').innerHTML = all.length ? all.join('') : `<li class="muted">${T('Ninguno por ahora.', 'None for now.')}</li>`;
}

function renderDesk(arriving = false) {
  const holder = $('#doc-holder');
  if (!state.desk) {
    holder.innerHTML = `<div class="desk-empty">${
      state.inbox.length
        ? `<span>${T('Tome un documento de la bandeja de entrada', 'Take a document from the inbox')}</span>`
        : state.phase === 'desk'
          ? `<span>${T('No quedan documentos este mes.', 'No documents left this month.')}</span><span>${T('Firme el cierre del mes.', 'Sign the month-end close.')}</span>`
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
  `<button class="stamp ${act}" data-act="${act}" ${disabled ? 'disabled' : ''} title="${T('Sellar', 'Stamp')}: ${label}">
     <span class="handle"></span><span class="base">${label}</span></button>`;

function renderActions() {
  const d = state.desk;
  const canCounter = d && (d.kind === 'trade' || d.kind === 'proposal') && !d.noCounter;
  $('#actions').innerHTML =
    d && (d.kind === 'trade' || d.kind === 'proposal')
      ? `${d.kind === 'proposal' ? `<button class="btn ${pickMode ? 'active' : ''}" data-act="relocate">📍 ${pickMode ? T('Cancelar', 'Cancel') : T('Reubicar', 'Relocate')}</button>` : ''}
         <button class="btn ${counterOpen ? 'active' : ''}" data-act="counter" ${canCounter ? '' : 'disabled'}>✉ ${counterOpen ? T('Cerrar', 'Close') : T('Contraoferta', 'Counteroffer')}</button>`
      : '';
  const ink = INK();
  $('#stamps').innerHTML = !d
    ? stampBtn('approve', ink.approve, true) + stampBtn('reject', ink.reject, true)
    : d.kind === 'letter'
      ? stampBtn('archive', ink.archive)
      : stampBtn('approve', ink.approve) + stampBtn('reject', ink.reject);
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
  $('#inbox').innerHTML = `<div class="tray-label">${T('Entrada', 'Inbox')}</div>
    <div class="tray-box ${ready ? 'ready' : ''}" ${ready ? `data-act="take" role="button" tabindex="0" title="${T('Tomar el siguiente documento', 'Take the next document')}"` : ''}>
      <div class="tray-stack">${stack}</div><div class="tray-front"></div></div>
    <div class="tray-count">${n ? T(`${n} pendiente${n > 1 ? 's' : ''}`, `${n} pending`) : T('Vacía', 'Empty')}</div>`;

  renderActions();

  const sheets = Array.from({ length: Math.min(state.outbox, 5) }, (_, i) => `<i style="--i:${i}"></i>`).join('');
  $('#outbox').innerHTML = `<div class="tray-label">${T('Salida', 'Outbox')}</div>
    <div class="tray-box out"><div class="tray-stack">${sheets}</div><div class="tray-front"></div></div>
    <div class="tray-count">${T(`${state.outbox} despachado${state.outbox === 1 ? '' : 's'}`, `${state.outbox} done`)}</div>`;

  const endBtn = $('#end-month');
  const canEnd = !n && !d && state.phase === 'desk';
  endBtn.disabled = !canEnd;
  endBtn.classList.toggle('pulse', canEnd);
}

// ---------------------------------------------------------------------------
// Ventanas modales
// ---------------------------------------------------------------------------
// Cada ventana usa un #modal nuevo: los manejadores de eventos de la ventana anterior se van con
// el elemento viejo. (Antes se reusaba el mismo y se acumulaban: el "volver" de Opciones del menú
// seguía vivo dentro de la partida y vaciaba el despacho.)
function openModal(kind, html, onMount) {
  const old = $('#modal');
  const m = old.cloneNode(false);
  old.replaceWith(m);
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
          if (!real) track('loan_taken', { bank_type: r.loan.type, term: r.loan.term });
          sfx.stamp();
          setTimeout(() => sfx.coins(), 250);
          persist();
          renderAll();
        } else sfx.nope();
      } else if (t.dataset.prepay) {
        const r = G.prepayLoan(state, t.dataset.prepay);
        toast(r.msg, r.ok ? 'good' : 'bad');
        if (r.ok) {
          sfx.coins();
          persist();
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
    root.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => changeLanguage(b.dataset.lang, () => showOptions(inGame))));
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
      if (e.target.closest('[data-news]')) showNews('browse', () => showOptions(inGame));
      if (e.target.closest('[data-tutorial]')) {
        closeModal();
        replayTutorial();
      }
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
      persist();
      sfx.paper();
      renderAll();
    });
  });
}

function showEnding() {
  music.setStress(state.status.win ? 0 : 0.7, true); // perder suena tenso, no a carrera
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
