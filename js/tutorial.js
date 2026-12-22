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
        `Soy ${esc(sec.name)}, ${sec.female ? 'su secretaria' : 'su secretario'} privad${sec.female ? 'a' : 'o'}. Antes de que empiece a firmar, permítame mostrarle la oficina. Es un minuto.<br><br><b>Esto es un tutorial</b> en un municipio de práctica: apruebe, rechace o pida créditos sin miedo, porque nada de esto cuenta. Al terminar pasa a su despacho de verdad.`,
        `I'm ${esc(sec.name)}, your private secretary. Before you start signing, allow me to show you around the office. It'll only take a minute.<br><br><b>This is a tutorial</b> in a practice town: approve, reject or borrow without fear, none of it counts. When we're done you'll move to your real office.`,
      );
    },
  },
  {
    target: ['#ledger'],
    title: () => T('La libreta de la Tesorería', 'The Treasury ledger'),
    text: (s) =>
      T(
        `Aquí está el pulso de ${esc(s.cityName)}: dinero en caja, deuda, población, aprobación, contaminación, energía y basura. La línea negra en la barra de aprobación es la meta (${s.rules.electionTarget}%): llegue a ella al final del periodo y su movimiento gana las elecciones.`,
        `Here is the pulse of ${esc(s.cityName)}: cash on hand, debt, population, approval, pollution, energy and waste. The little black line on the approval bar is the target (${s.rules.electionTarget}%): reach it by the end of your term and your movement wins the election.`,
      ),
  },
  {
    target: ['#board .map-paper', '[data-open="map"]'],
    title: (s) => T(`El plano de ${esc(s.cityName)}`, `The map of ${esc(s.cityName)}`),
    text: () =>
      T(
        'Cada sector tiene su terreno: cordillera, río, mar, humedal, vega fértil, bosque. Páselo con el cursor (o tóquelo) para consultarlo. La misma obra puede ser un éxito en un sitio y un desastre en otro.',
        'Every sector has its own ground: mountains, river, sea, wetland, fertile bottomland, forest. Hover over it (or tap it) to inspect it. The same project can be a success in one place and a disaster in another.',
      ),
  },
  {
    target: ['#inbox .tray-box', '#inbox'],
    title: () => T('La bandeja de entrada', 'The inbox'),
    text: () => T('Cada mes la correspondencia llega aquí. Tome el primer sobre y ábralo sobre el escritorio.', 'Every month the mail arrives here. Take the first envelope and open it on the desk.'),
    hint: () => T('Haga clic en la bandeja', 'Click the tray'),
    wait: (s) => !!s.desk,
    skip: (s) => !s.desk && !s.inbox.length,
  },
  {
    target: ['#workspace'],
    title: () => T('Sobre su escritorio', 'On your desk'),
    text: () =>
      T(
        'Las licencias llegan en sobre de manila; los convenios de otros municipios, con lacre; los memorandos de su gabinete, en carpeta; y las peticiones de la gente, escritas a mano. Léalos con calma: aquí nadie lo apresura.',
        "Permits come in manila envelopes; agreements from other towns, with a wax seal; memos from your cabinet, in a folder; and petitions from the people, handwritten. Read them calmly: nobody's rushing you here.",
      ),
    skip: (s) => !s.desk,
  },
  {
    target: ['#stamps'],
    title: () => T('Los sellos', 'The stamps'),
    text: () =>
      T(
        'Toda decisión se sella. Las cartas solo se archivan; lo demás se aprueba o se rechaza. Selle este documento cuando lo haya leído.',
        'Every decision gets stamped. Letters are just filed; everything else is approved or rejected. Stamp this document once you have read it.',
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
        'Lo sellado sale por esta bandeja y ya no vuelve. Piénselo antes de golpear el sello: firmar es fácil, deshacer no.',
        "Whatever you stamp leaves through this tray and never comes back. Think before you stamp: signing is easy, undoing isn't.",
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
    target: ['#board .map-paper', '#workspace .fields'],
    title: () => T('Desconfíe del estudio de suelos', "Don't trust the soil study"),
    text: () =>
      T(
        'El círculo rojo del plano marca dónde quieren construir. Compare el terreno que declara el contratista con el que muestra el plano: algunos mienten. Los contratistas vuelven una y otra vez, así que irá aprendiendo en quién confiar.',
        "The red circle on the map marks where they want to build. Compare the ground the contractor declares with what the map shows: some of them lie. Contractors come back again and again, so you'll learn whom to trust.",
      ),
    skip: (s) => !isLicense(s),
  },
  {
    target: ['#actions'],
    title: () => T('Negociar', 'Negotiate'),
    text: () =>
      T(
        'Si el precio no le convence, mande una contraoferta: la respuesta llega el mes siguiente. Si el sitio es malo, reubique la obra en el plano (cuesta un 10% más). Eso sí, sin abusar: los vecinos se ofenden.',
        "If the price doesn't convince you, send a counteroffer: the answer arrives next month. If the site is bad, relocate the project on the map (it costs 10% more). Just don't overdo it: the neighbors get offended.",
      ),
    skip: () => !document.querySelector('#actions .btn'),
  },
  {
    target: ['#stamps'],
    title: () => T('Decida', 'Decide'),
    text: () =>
      T(
        'Cuando tenga claro qué hacer con esta licencia, apruébela, recházela o mande una contraoferta. Recuerde: el terreno que dice el contratista no es el que muestra el plano.',
        "Once you know what to do with this permit, approve it, reject it or send a counteroffer. Remember: the ground the contractor declares is not what the map shows.",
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
        'Desconfíe también de los bancos. Esta oferta luce divina: tasa baja, cuota baja, desembolso ágil. Pero las condiciones generales dicen que <b>la tasa es promocional</b> y que después se dispara. Otras ofertas esconden cuotas globo, cobros de todo el saldo si la caja cierra en rojo o desembolsos que nunca llegan. Y algunas son buenas de verdad: por eso hay que leerlas, no rechazarlas todas.',
        "Be suspicious of banks, too. This offer looks wonderful: low rate, low payment, quick disbursement. But the general terms say <b>the rate is promotional</b> and shoots up afterwards. Other offers hide balloon payments, calling in the whole balance if the treasury closes in the red, or disbursements that never arrive. And some are genuinely good: that's why you read them instead of rejecting them all.",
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
        'Un contratista le ofrece efectivo por debajo de la mesa. Si lo acepta, entra dinero hoy, pero baja su <b>integridad</b> (aquí, en la libreta) y queda una prueba en un expediente que <b>nunca se borra</b>. Con un Despacho corrupto los créditos salen más caros, los contratistas mienten más y las obras rinden menos. Y tarde o temprano llegan la Contraloría (multas), la Procuraduría (destitución) o la Fiscalía (cárcel), a veces cuando ya terminó su periodo. Si lo rechaza, lo denunciamos, y un Despacho intachable consigue mejores tasas.',
        'A contractor offers you cash under the table. If you take it, money comes in today, but your <b>integrity</b> drops (here, in the ledger) and evidence goes into a case file that is <b>never erased</b>. With a corrupt Office, loans get pricier, contractors lie more and public works perform worse. And sooner or later the Comptroller (fines), the Inspector General (removal from office) or the prosecutors (prison) show up, sometimes after your term is over. If you reject it, we report it, and a spotless Office gets better rates.',
      ),
    skip: (s) => !isBribe(s),
  },
  {
    target: ['#phone', '[data-open="bank"]'],
    title: () => T('El teléfono de Hacienda', 'The Treasury phone'),
    text: () =>
      T(
        '¿Le falta dinero? Levante el teléfono: seis bancos le cotizan y usted compara tasa, cuota, plazo y costo total. Sus condiciones cambian en cada gestión y durante la partida, así que compare cada vez. Cuide el semáforo de endeudamiento: en rojo solo le prestan los agiotistas.',
        'Short on money? Pick up the phone: six banks will quote you and you compare rate, payment, term and total cost. Their terms change every term and during the game, so compare every time. Watch the debt traffic light: on red, only loan sharks will lend to you.',
      ),
  },
  {
    target: ['[data-open="options"]'],
    title: () => T('Opciones', 'Options'),
    text: () =>
      T(
        'Idioma, música, efectos, tamaño de letra y animaciones. Desde ahí también puede repetir este recorrido cuando quiera.',
        'Language, music, effects, text size and animations. You can also replay this tour from there whenever you want.',
      ),
  },
  {
    target: ['#end-month', '#nameplate'],
    title: () => T('El cierre del mes', 'Closing the month'),
    text: (s) =>
      T(
        `Cuando la bandeja quede vacía, firme el cierre del mes y al otro día El Heraldo le contará cómo le fue. Eso es todo, ${honor(s)}. Al cerrar esta nota termina el tutorial y empieza su gestión de verdad.`,
        `When the inbox is empty, sign the month-end close and the next day the Herald will tell you how it went. That's all, ${honor(s)}. When you close this note the tutorial ends and your term begins for real.`,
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
