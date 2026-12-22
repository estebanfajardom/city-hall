// Recorrido guiado: la secretaria (o el secretario) muestra el despacho paso a paso.
// Ilumina una parte de la pantalla y deja una nota al lado. Algunos pasos esperan a que el
// jugador haga algo (tomar un sobre, sellar). El avance vive en state.tutorial = { step }.
import { crestSVG } from './crest.js';
import { esc } from './format.js';
import { sfx } from './sfx.js';
import { T } from './i18n.js';

const honor = (s) => (s.honorific === 'alcaldesa' ? T('Señora Alcaldesa', 'Madam Mayor') : T('Señor Alcalde', 'Mr. Mayor'));
const isLicense = (s) => s.desk && s.desk.kind === 'proposal';
const isOffer = (s) => s.desk && s.desk.kind === 'loanoffer';
const isBribe = (s) => s.desk && s.desk.kind === 'bribe';

// target: selectores en orden de preferencia; se usa el primero que se vea completo en pantalla.
// wait: el paso termina cuando el jugador cumple la condición (no hay botón "Siguiente").
// skip: el paso no aplica en esta situación.
// reveal: elemento que se desplaza a la vista al mostrar el paso (si está fuera de la pantalla).
const STEPS = [
  {
    title: (s) => T(`Bienvenid${s.honorific === 'alcaldesa' ? 'a' : 'o'} a su despacho`, 'Welcome to your office'),
    text: (s) => {
      const sec = s.staff.secretary;
      return T(
        `Soy ${esc(sec.name)}, ${sec.female ? 'su secretaria' : 'su secretario'} privad${sec.female ? 'a' : 'o'}. Le muestro la oficina en un minuto.<br><br><b>Esto es un tutorial</b> en un municipio de práctica: nada de lo que haga aquí cuenta.`,
        `I'm ${esc(sec.name)}, your private secretary. Let me show you around; it'll take a minute.<br><br><b>This is a tutorial</b> in a practice town: nothing you do here counts.`,
      );
    },
  },
  {
    target: ['#ledger'],
    title: () => T('La libreta de la Tesorería', 'The Treasury ledger'),
    text: (s) =>
      T(
        `El pulso de ${esc(s.cityName)}: dinero, deuda, aprobación y más. La rayita negra es la meta (${s.rules.electionTarget}%): llegue a ella al final y gana las elecciones.`,
        `The pulse of ${esc(s.cityName)}: money, debt, approval and more. The little black line is the target (${s.rules.electionTarget}%): reach it by the end and you win the election.`,
      ),
  },
  {
    target: ['#board .map-paper', '[data-open="map"]'],
    title: (s) => T(`El plano de ${esc(s.cityName)}`, `The map of ${esc(s.cityName)}`),
    text: () =>
      T(
        'Cada sector tiene su terreno; páselo con el cursor (o tóquelo). La misma obra puede ser un éxito aquí y un desastre allá.',
        'Every sector has its own ground; hover over it (or tap it). The same project can be a success here and a disaster there.',
      ),
  },
  {
    target: ['#inbox .tray-box', '#inbox'],
    title: () => T('La bandeja de entrada', 'The inbox'),
    text: () => T('Aquí llega la correspondencia del mes. Tome el primer sobre.', "This month's mail arrives here. Take the first envelope."),
    hint: () => T('Haga clic en la bandeja', 'Click the tray'),
    wait: (s) => !!s.desk,
    skip: (s) => !s.desk && !s.inbox.length,
  },
  {
    target: ['#workspace'],
    title: () => T('Sobre su escritorio', 'On your desk'),
    text: () =>
      T(
        'Licencias en sobre de manila, convenios con lacre, peticiones a mano. Aquí nadie lo apresura.',
        'Permits in manila envelopes, agreements with a wax seal, petitions by hand. Nobody is rushing you here.',
      ),
    skip: (s) => !s.desk,
  },
  {
    target: ['#stamps'],
    title: () => T('Los sellos', 'The stamps'),
    text: () =>
      T(
        'Toda decisión se sella: se aprueba o se rechaza (las cartas solo se archivan). Selle este documento.',
        'Every decision gets stamped: approve or reject (letters are just filed). Stamp this document.',
      ),
    hint: () => T('Golpee el sello', 'Bring down the stamp'),
    wait: (s, snap) => s.outbox > snap.outbox,
    skip: (s) => !s.desk,
  },
  {
    target: ['#outbox .tray-box'],
    title: () => T('Despachado', 'Done'),
    text: () =>
      T(
        'Lo sellado sale por aquí y no vuelve. Firmar es fácil; deshacer, no.',
        "Whatever you stamp leaves here and never comes back. Signing is easy; undoing isn't.",
      ),
  },
  {
    target: ['#inbox .tray-box', '#inbox'],
    title: () => T('El siguiente sobre', 'The next envelope'),
    text: () => T('Tome otro documento de la bandeja.', 'Take another document from the tray.'),
    hint: () => T('Haga clic en la bandeja', 'Click the tray'),
    wait: (s) => !!s.desk,
    skip: (s) => !s.desk && !s.inbox.length,
  },
  {
    target: ['#workspace .ficha', '#workspace'],
    title: () => T('La ficha', 'The summary card'),
    text: () =>
      T(
        'Arriba de cada documento va la ficha: lo que cuesta y lo que da. <b>Verde</b> le ayuda, <b>rojo</b> le cuesta. El resto del papel es para quien quiera los detalles.',
        'On top of every document there is a summary card: what it costs and what it gives. <b>Green</b> helps you, <b>red</b> costs you. The rest of the paper is for whoever wants the details.',
      ),
    skip: () => !document.querySelector('#workspace .ficha'),
  },
  {
    target: ['#board .map-paper', '#workspace .fields'],
    title: () => T('Desconfíe del estudio de suelos', "Don't trust the soil study"),
    text: () =>
      T(
        'El círculo rojo marca dónde quieren construir. Compare el terreno que dice el contratista con el del plano: algunos mienten.',
        'The red circle marks where they want to build. Compare the ground the contractor claims with the map: some of them lie.',
      ),
    skip: (s) => !isLicense(s),
  },
  {
    target: ['#actions'],
    title: () => T('Negociar', 'Negotiate'),
    text: () =>
      T(
        '¿Precio alto? Mande una contraoferta. ¿Sitio malo? Reubique la obra (+10%). Sin abusar.',
        "Price too high? Send a counteroffer. Bad site? Relocate the project (+10%). Don't overdo it.",
      ),
    skip: () => !document.querySelector('#actions .btn'),
  },
  {
    target: ['#stamps'],
    title: () => T('Decida', 'Decide'),
    text: () =>
      T(
        'Apruebe, rechace o negocie esta licencia. Ojo: el terreno que dice no es el del plano.',
        'Approve, reject or negotiate this permit. Careful: the ground it claims is not what the map shows.',
      ),
    hint: () => T('Selle la licencia', 'Stamp the permit'),
    wait: (s, snap) => s.outbox > snap.outbox,
    skip: (s) => !isLicense(s),
  },
  {
    target: ['#inbox .tray-box', '#inbox'],
    title: () => T('Una carta del banco', 'A letter from the bank'),
    text: () => T('Llegó correspondencia de una entidad financiera. Tómela de la bandeja.', 'Mail has arrived from a lender. Take it from the tray.'),
    hint: () => T('Haga clic en la bandeja', 'Click the tray'),
    wait: (s) => !!s.desk,
    skip: (s) => (!s.desk && !s.inbox.length) || isOffer(s),
  },
  {
    target: ['[data-clause="rate"]', '#workspace .fine-print', '#workspace'],
    reveal: '[data-clause="rate"]',
    title: () => T('Lea la letra pequeña', 'Read the fine print'),
    text: () =>
      T(
        'Luce divina, pero la letra pequeña dice que <b>la tasa es promocional</b> y después se dispara. Otras esconden peores trampas; algunas son buenas de verdad. Léalas antes de firmar.',
        'It looks wonderful, but the fine print says <b>the rate is promotional</b> and shoots up later. Others hide worse traps; some are genuinely good. Read them before you sign.',
      ),
    hint: () => T('Firme o rechace la oferta', 'Sign or reject the offer'),
    wait: (s, snap) => s.outbox > snap.outbox,
    skip: (s) => !isOffer(s),
  },
  {
    target: ['#inbox .tray-box', '#inbox'],
    title: () => T('Un sobre sin remitente', 'An envelope with no sender'),
    text: () => T('Llegó algo sin remitente ni radicado. Ábralo con cuidado.', 'Something arrived with no sender and no filing number. Open it carefully.'),
    hint: () => T('Haga clic en la bandeja', 'Click the tray'),
    wait: (s) => !!s.desk,
    skip: (s) => (!s.desk && !s.inbox.length) || isBribe(s),
  },
  {
    target: ['#ledger .stat-integrity', '#workspace'],
    title: () => T('Dinero fácil', 'Easy money'),
    text: () =>
      T(
        'Efectivo por debajo de la mesa: dinero hoy, pero baja su <b>integridad</b> (aquí) y la prueba <b>nunca se borra</b>. Créditos más caros, obras peores y, tarde o temprano, multa, destitución o cárcel.',
        'Cash under the table: money today, but your <b>integrity</b> drops (here) and the evidence is <b>never erased</b>. Pricier loans, worse public works and, sooner or later, a fine, removal or prison.',
      ),
    skip: (s) => !isBribe(s),
  },
  {
    target: ['#phone', '[data-open="bank"]'],
    title: () => T('El teléfono de Hacienda', 'The Treasury phone'),
    text: () =>
      T(
        '¿Le falta dinero? Levante el teléfono y compare seis bancos. Cuide el semáforo: en rojo solo prestan los agiotistas.',
        'Short on money? Pick up the phone and compare six banks. Watch the traffic light: on red, only loan sharks lend.',
      ),
  },
  {
    target: ['[data-open="options"]'],
    title: () => T('Opciones', 'Options'),
    text: () =>
      T(
        'Idioma, música, letra y animaciones. Aquí también puede repetir este recorrido.',
        'Language, music, text size and animations. You can replay this tour here too.',
      ),
  },
  {
    target: ['#end-month', '#nameplate'],
    title: () => T('El cierre del mes', 'Closing the month'),
    text: (s) =>
      T(
        `Con la bandeja vacía, firme el cierre del mes y lea El Heraldo. Eso es todo, ${honor(s)}: al cerrar esta nota empieza su gestión de verdad.`,
        `When the inbox is empty, sign the month-end close and read the Herald. That's all, ${honor(s)}: when you close this note, your real term begins.`,
      ),
    last: true,
  },
];

let hooks = null; // { getState, save, onDone }
let layer = null;
let timer = null;
let snap = null;
let shownStep = -1;
let hidden = false;

export function initTutorial(h) {
  hooks = h;
  layer = document.createElement('div');
  layer.id = 'tutorial';
  layer.className = 'hidden';
  layer.innerHTML = '<div class="tut-spot"></div><div class="tut-card" role="dialog" aria-live="polite"></div>';
  document.body.appendChild(layer);
  layer.addEventListener('click', (e) => {
    if (e.target.closest('[data-tut-next]')) next();
    else if (e.target.closest('[data-tut-skip]')) finish('skip');
  });
  window.addEventListener('resize', () => place());
}

/** Arranca (o retoma) el recorrido de la partida actual, si tiene uno pendiente. */
export function resumeTutorial() {
  const s = hooks.getState();
  stopTicking();
  if (!s || !s.tutorial) return layer.classList.add('hidden');
  shownStep = -1;
  snap = { outbox: s.outbox };
  layer.classList.remove('hidden');
  timer = setInterval(tick, 200);
  tick();
}

/** Vuelve a escribir la nota actual (por ejemplo, al cambiar de idioma). */
export function refreshTutorial() {
  if (!timer) return;
  shownStep = -1;
  tick();
}

export function startTutorial() {
  const s = hooks.getState();
  if (!s) return;
  s.tutorial = { step: 0 };
  hooks.save();
  resumeTutorial();
}

function stopTicking() {
  clearInterval(timer);
  timer = null;
}

/** result: 'done' (llegó al final o ya no aplica) | 'skip' (lo saltó). */
function finish(result = 'done') {
  const s = hooks.getState();
  const step = s?.tutorial?.step ?? null;
  if (s) {
    s.tutorial = null;
    hooks.save();
  }
  stopTicking();
  layer.classList.add('hidden');
  sfx.paper();
  hooks.onDone?.(result, step);
}

function next() {
  const s = hooks.getState();
  if (!s?.tutorial) return;
  if (STEPS[s.tutorial.step]?.last) return finish();
  s.tutorial.step += 1;
  snap = { outbox: s.outbox };
  hooks.save();
  sfx.paper();
  tick();
}

function tick() {
  const s = hooks.getState();
  if (!s) {
    stopTicking(); // volvió al menú: el recorrido queda guardado en la partida
    return layer.classList.add('hidden');
  }
  if (!s.tutorial || s.status) return finish();
  // Se aparta mientras haya una ventana abierta (periódico, banco, opciones)
  const modalOpen = !document.getElementById('modal').classList.contains('hidden');
  if (modalOpen !== hidden) {
    hidden = modalOpen;
    layer.classList.toggle('away', hidden);
  }
  if (hidden) return;

  let step = STEPS[s.tutorial.step];
  while (step && !step.last && (step.skip?.(s) || (step.wait && step.wait(s, snap)))) {
    s.tutorial.step += 1;
    snap = { outbox: s.outbox };
    step = STEPS[s.tutorial.step];
  }
  if (!step) return finish();
  if (shownStep !== s.tutorial.step) {
    shownStep = s.tutorial.step;
    hooks.save();
    if (step.reveal) document.querySelector(step.reveal)?.scrollIntoView({ block: 'center' });
    renderCard(s, step);
  }
  place();
}

function renderCard(s, step) {
  const card = layer.querySelector('.tut-card');
  const sec = s.staff.secretary;
  const n = s.tutorial.step;
  const dots = STEPS.map((_, i) => `<i class="${i < n ? 'past' : i === n ? 'now' : ''}"></i>`).join('');
  card.innerHTML = `
    <div class="tut-orn">❦</div>
    <header class="tut-head">${crestSVG(s.crest, { size: 30 })}
      <div><small>${s.honorific === 'alcaldesa' ? T('Despacho de la Alcaldesa', "Mayor's Office") : T('Despacho del Alcalde', "Mayor's Office")}</small><span>${
        sec.female ? T('Nota de la secretaria', "Secretary's note") : T('Nota del secretario', "Secretary's note")
      }</span></div></header>
    <h3>${step.title(s)}</h3>
    <p>${step.text(s)}</p>
    ${step.wait ? `<p class="tut-hint"><span class="tut-hand">☞</span> ${step.hint()}</p>` : ''}
    <div class="tut-sign">${esc(sec.short)}</div>
    <footer class="tut-foot">
      <button type="button" class="tut-skip" data-tut-skip>${step.last ? '' : T('Saltar recorrido', 'Skip tour')}</button>
      <div class="tut-dots" aria-label="${T(`Paso ${n + 1} de ${STEPS.length}`, `Step ${n + 1} of ${STEPS.length}`)}">${dots}</div>
      ${step.wait ? '' : `<button type="button" class="btn-sign" data-tut-next>${step.last ? T('Empezar a gobernar', 'Start governing') : n === 0 ? T('Muéstreme', 'Show me') : T('Siguiente', 'Next')}</button>`}
    </footer>`;
  card.classList.remove('enter');
  void card.offsetWidth; // reinicia la animación de entrada
  card.classList.add('enter');
  if (!step.wait) card.querySelector('[data-tut-next]')?.focus({ preventScroll: true });
}

function findTarget(step) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const sel of step.target || []) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 4 && r.height > 4 && r.left >= -2 && r.right <= vw + 2 && r.top >= -2 && r.bottom <= vh + 2) return r;
  }
  return null;
}

function place() {
  const s = hooks?.getState();
  if (!s?.tutorial || hidden || !layer || layer.classList.contains('hidden')) return;
  const step = STEPS[s.tutorial.step];
  if (!step) return;
  const spot = layer.querySelector('.tut-spot');
  const card = layer.querySelector('.tut-card');
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const r = findTarget(step);
  const pad = 8;
  const m = 14;
  const cw = card.offsetWidth;
  const ch = card.offsetHeight;
  let x;
  let y;

  if (!r) {
    Object.assign(spot.style, { left: `${vw / 2}px`, top: `${vh / 2}px`, width: '0px', height: '0px' });
    spot.classList.add('none');
    x = (vw - cw) / 2;
    y = (vh - ch) / 2;
  } else {
    spot.classList.remove('none');
    const sr = { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
    Object.assign(spot.style, { left: `${sr.left}px`, top: `${sr.top}px`, width: `${sr.width}px`, height: `${sr.height}px` });
    const fitsX = (v) => v >= m && v + cw <= vw - m;
    const fitsY = (v) => v >= m && v + ch <= vh - m;
    const cy = Math.min(Math.max(m, r.top + r.height / 2 - ch / 2), vh - ch - m);
    const cx = Math.min(Math.max(m, r.left + r.width / 2 - cw / 2), vw - cw - m);
    const options = [
      [sr.left + sr.width + m, cy], // derecha
      [sr.left - cw - m, cy], // izquierda
      [cx, sr.top + sr.height + m], // abajo
      [cx, sr.top - ch - m], // arriba
    ];
    const ok = options.find(([ox, oy]) => fitsX(ox) && fitsY(oy));
    // Si no cabe al lado de nada (objetivo enorme o pantalla chica): abajo o arriba, encima del resto
    [x, y] = ok || [cx, r.top + r.height / 2 < vh / 2 ? vh - ch - m : m];
  }
  card.style.left = `${Math.round(x)}px`;
  card.style.top = `${Math.round(y)}px`;
}
