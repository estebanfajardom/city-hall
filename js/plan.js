// Plan de Desarrollo (v0.8): promesas de campaña, inauguraciones y ruedas de prensa.
// Sin DOM: se puede probar desde Node. Solo en partidas con tipo de municipio (state.map.biome):
// el tutorial y las partidas viejas no tienen nada de esto.
//
//  - Promesas: al crear la partida se sortean 6 (con su propio Rng) entre las que tienen sentido en
//    ese municipio. En el mes 1 llega el documento 'plan' y el jugador elige 3. Cuentan al final:
//    en las elecciones, +KEPT de aprobación por cada una cumplida y BROKEN por cada una incumplida.
//    state.plan = { offer, picks, goals, pop0, dossier0, taxMax, blackouts, trades, result }
//  - Inauguraciones: el mes después de terminar una obra buena llega la invitación ('ribbon').
//    Asistir cuesta poco y da aprobación; si corta la cinta bien, sale en la foto del periódico.
//  - Rueda de prensa: después de un escándalo (obra abandonada, crédito con financiera,
//    investigación, alerta ambiental) o un desastre, el mes siguiente empieza con 3 preguntas con
//    reloj. Cada respuesta suma o resta; mentir cuando hay sobres en el expediente sube la corrupción.
import { Rng } from './rng.js';
import { BUILDINGS, PROTECTED } from './data/buildings.js';
import { person } from './data/names.js';
import { entityName } from './corruption.js';
import { sectorName, tileAt } from './map.js';
import { clamp } from './economy.js';
import { bi, pick, tr } from './i18n.js';

export const KEPT = 2;
export const BROKEN = -3;
const AIR = 25; // contaminación máxima para "aire limpio"

const scale = (s) => (s.maxMonths || 24) / 24;
const builtOf = (s) => s.buildings.length;
const loggedOf = (s) => s.map.tiles.filter((t) => t.logged).length;
const onProtected = (s) => s.buildings.filter((b) => PROTECTED[tileAt(s.map, b.x, b.y)?.terrain]).length;
const NATURE = ['paramo', 'manglar', 'selva', 'bosque'];

/**
 * Cada promesa: icon, name, goal(state) (se fija al firmar), text(goal, l) para el documento,
 * check(state, plan) → { ok, now(l) } con el avance (sirve en cualquier momento y al final).
 * when(state): si tiene sentido ofrecerla en este municipio.
 */
export const PROMISES = {
  obras: {
    icon: 'crane',
    name: { es: 'Más obras', en: 'More public works' },
    goal: (s) => Math.max(4, Math.round(8 * scale(s))),
    text: (g, l) => pick(l, `Terminar al menos ${g} obras.`, `Finish at least ${g} projects.`),
    check: (s, p) => ({ ok: builtOf(s) >= p.goals.obras, now: (l) => pick(l, `${builtOf(s)} de ${p.goals.obras} obras`, `${builtOf(s)} of ${p.goals.obras} projects`) }),
  },
  aire: {
    icon: 'pollution',
    name: { es: 'Aire limpio', en: 'Clean air' },
    goal: () => AIR,
    text: (g, l) => pick(l, `Terminar con la contaminación en ${g} o menos.`, `End the term with pollution at ${g} or less.`),
    check: (s, p) => ({ ok: Math.round(s.pollution) <= p.goals.aire, now: (l) => pick(l, `contaminación ${Math.round(s.pollution)} (máx. ${p.goals.aire})`, `pollution ${Math.round(s.pollution)} (max ${p.goals.aire})`) }),
  },
  deuda: {
    icon: 'bank',
    name: { es: 'Cero deudas', en: 'Debt free' },
    goal: () => 0,
    text: (g, l) => pick(l, 'Entregar la Alcaldía sin créditos y con la caja en positivo.', 'Hand over City Hall with no loans and cash in the black.'),
    check: (s) => ({
      ok: !s.loans.length && s.money >= 0,
      now: (l) => (s.loans.length ? pick(l, `${s.loans.length} crédito(s) vigente(s)`, `${s.loans.length} active loan(s)`) : s.money < 0 ? pick(l, 'caja en rojo', 'cash in the red') : pick(l, 'sin deudas', 'no debt')),
    }),
  },
  crecer: {
    icon: 'people',
    name: { es: 'Un municipio que crece', en: 'A growing town' },
    goal: (s) => Math.round((s.pop * (1 + 0.25 * scale(s))) / 100) * 100,
    text: (g, l) => pick(l, `Llegar a ${g.toLocaleString('es-CO')} habitantes.`, `Reach ${g.toLocaleString('en-US')} residents.`),
    check: (s, p) => ({ ok: s.pop >= p.goals.crecer, now: (l) => pick(l, `${s.pop.toLocaleString('es-CO')} de ${p.goals.crecer.toLocaleString('es-CO')}`, `${s.pop.toLocaleString('en-US')} of ${p.goals.crecer.toLocaleString('en-US')}`) }),
  },
  impuestos: {
    icon: 'taxes',
    name: { es: 'Bajar los impuestos', en: 'Lower taxes' },
    goal: () => 0.9,
    text: (g, l) => pick(l, 'Terminar con los impuestos al menos un 10% más bajos, sin haberlos subido nunca.', 'End the term with taxes at least 10% lower, never having raised them.'),
    check: (s, p) => {
      const top = Math.max(p.taxMax || 1, s.taxRate);
      const rate = Math.round(s.taxRate * 100);
      return {
        ok: top <= 1 + 1e-9 && s.taxRate <= p.goals.impuestos + 1e-9,
        now: (l) => (top > 1 + 1e-9 ? pick(l, 'los impuestos subieron', 'taxes went up') : pick(l, `tarifa al ${rate}% (meta: 90%)`, `rate at ${rate}% (target: 90%)`)),
      };
    },
  },
  luz: {
    icon: 'energy',
    name: { es: 'Luz para todos', en: 'Power for everyone' },
    goal: (s) => Math.max(2, Math.round(3 * scale(s))),
    text: (g, l) => pick(l, `Como mucho ${g} meses con apagones, y terminar sin déficit.`, `At most ${g} months with blackouts, and end with no shortfall.`),
    check: (s, p) => ({
      ok: (p.blackouts || 0) <= p.goals.luz && !p.short,
      now: (l) => pick(l, `${p.blackouts || 0} mes(es) con apagones (máx. ${p.goals.luz})`, `${p.blackouts || 0} month(s) with blackouts (max ${p.goals.luz})`),
    }),
  },
  vecinos: {
    icon: 'handshake',
    name: { es: 'Buenos vecinos', en: 'Good neighbors' },
    goal: (s) => Math.max(5, Math.round(11 * scale(s))),
    text: (g, l) => pick(l, `Firmar al menos ${g} convenios con los municipios vecinos.`, `Sign at least ${g} agreements with neighboring towns.`),
    check: (s, p) => ({ ok: (p.trades || 0) >= p.goals.vecinos, now: (l) => pick(l, `${p.trades || 0} de ${p.goals.vecinos} convenios`, `${p.trades || 0} of ${p.goals.vecinos} agreements`) }),
  },
  limpias: {
    icon: 'justice',
    name: { es: 'Manos limpias', en: 'Clean hands' },
    goal: () => 0,
    text: (g, l) => pick(l, 'No aceptar ni un sobre en todo el periodo.', 'Never take a single envelope during the term.'),
    check: (s, p) => {
      const n = (s.dossier || []).length - (p.dossier0 || 0);
      return { ok: n <= 0, now: (l) => (n > 0 ? pick(l, 'aceptó sobres', 'envelopes taken') : pick(l, 'ningún sobre', 'no envelopes')) };
    },
  },
  verde: {
    icon: 'tree',
    name: { es: 'Proteger la naturaleza', en: 'Protect nature' },
    when: (s) => s.map.tiles.some((t) => NATURE.includes(t.terrain)),
    goal: () => 0,
    text: (g, l) => pick(l, 'Ni páramo, ni manglar, ni selva para obras, y ningún bosque talado al final.', 'No projects on páramo, mangrove or rainforest, and no felled forest at the end.'),
    check: (s) => {
      const cut = loggedOf(s);
      const built = onProtected(s);
      return {
        ok: !cut && !built,
        now: (l) => (built ? pick(l, `${built} obra(s) en ecosistemas protegidos`, `${built} project(s) on protected land`) : cut ? pick(l, `${cut} sector(es) talado(s)`, `${cut} sector(s) felled`) : pick(l, 'naturaleza intacta', 'nature intact')),
      };
    },
  },
  riesgo: {
    icon: 'shield',
    name: { es: 'Municipio preparado', en: 'A town that is ready' },
    when: (s) => !!s.risk,
    goal: () => 2,
    text: (g, l) => pick(l, `Adoptar al menos ${g} medidas de prevención de desastres.`, `Adopt at least ${g} disaster-prevention measures.`),
    check: (s, p) => {
      const n = Object.keys(s.prep || {}).length;
      return { ok: n >= p.goals.riesgo, now: (l) => pick(l, `${n} de ${p.goals.riesgo} medidas`, `${n} of ${p.goals.riesgo} measures`) };
    },
  },
  barrios: {
    icon: 'megaphone',
    name: { es: 'Escuchar a los barrios', en: 'Listen to the neighborhoods' },
    goal: (s) => Math.max(3, Math.round(5 * scale(s))),
    text: (g, l) => pick(l, `Aprobar al menos ${g} peticiones de la comunidad.`, `Approve at least ${g} community petitions.`),
    check: (s, p) => ({ ok: (p.petitions || 0) >= p.goals.barrios, now: (l) => pick(l, `${p.petitions || 0} de ${p.goals.barrios} peticiones`, `${p.petitions || 0} of ${p.goals.barrios} petitions`) }),
  },
};

/** Al crear la partida: 6 promesas para escoger (Rng propio para no mover el resto del sorteo). */
export function planOffer(state, seed) {
  const rng = new Rng((seed ^ 0x9a1a5ed) >>> 0);
  const ids = Object.keys(PROMISES).filter((id) => !PROMISES[id].when || PROMISES[id].when(state));
  const offer = rng.shuffle(ids).slice(0, 6);
  return { offer, picks: null, goals: {}, result: null };
}

/** Firmar el plan: fija las metas con lo que hay hoy. picks: 3 ids de la oferta. */
export function signPlan(state, picks) {
  const p = state.plan;
  const valid = (picks || []).filter((id) => p.offer.includes(id));
  p.picks = [...new Set(valid)].slice(0, 3);
  for (const id of p.offer) if (p.picks.length < 3 && !p.picks.includes(id)) p.picks.push(id);
  p.goals = Object.fromEntries(p.picks.map((id) => [id, PROMISES[id].goal(state)]));
  p.pop0 = state.pop;
  p.dossier0 = (state.dossier || []).length;
  p.taxMax = state.taxRate;
  p.blackouts = 0;
  p.trades = 0;
  p.petitions = 0;
  return p.picks;
}

/** Avance de cada promesa: [{ id, ok, now }]. */
export function planStatus(state) {
  const p = state.plan;
  if (!p?.picks) return [];
  return p.picks.map((id) => ({ id, ...PROMISES[id].check(state, p) }));
}

/** Cada cierre de mes (economy.js): lo que hay que ir anotando. */
export function planMonth(state, bal) {
  const p = state.plan;
  if (!p?.picks) return;
  p.taxMax = Math.max(p.taxMax || 1, state.taxRate);
  if (bal.deficit > 0) p.blackouts = (p.blackouts || 0) + 1;
  p.short = bal.deficit > 0;
}

/** En las elecciones: cuánto suman las promesas. Deja el resultado en state.plan.result. */
export function planResult(state) {
  const list = planStatus(state);
  if (!list.length || state.plan.result) return 0; // una sola vez
  const kept = list.filter((x) => x.ok).length;
  const bonus = kept * KEPT + (list.length - kept) * BROKEN;
  state.plan.result = { kept: list.filter((x) => x.ok).map((x) => x.id), broken: list.filter((x) => !x.ok).map((x) => x.id), bonus };
  return bonus;
}

/** Noticia de mitad de periodo: cómo van las promesas. */
export function planMidterm(state, push) {
  const p = state.plan;
  if (!p?.picks || state.month !== Math.floor((state.maxMonths || 24) / 2)) return;
  const list = planStatus(state);
  const ok = list.filter((x) => x.ok).length;
  push(
    ok >= 2 ? 'good' : 'neutral',
    (l) => pick(l, 'Mitad de periodo: así van las promesas', 'Midterm: how the promises are going'),
    (l) =>
      pick(
        l,
        `${ok} de 3 promesas de campaña van por buen camino. ${list.map((x) => `${tr(PROMISES[x.id].name, l)}: ${x.now(l)}.`).join(' ')}`,
        `${ok} of 3 campaign promises are on track. ${list.map((x) => `${tr(PROMISES[x.id].name, l)}: ${x.now(l)}.`).join(' ')}`,
      ),
    4,
  );
}

// ---------------------------------------------------------------------------
// Inauguraciones
// ---------------------------------------------------------------------------
/** Cuando termina una obra buena (economy.js): la más costosa del mes recibe invitación. */
export function noteRibbon(state, b) {
  if (!state.plan) return;
  if (!state.ribbon || (b.cost || 0) > (state.ribbon.cost || 0)) state.ribbon = { type: b.type, x: b.x, y: b.y, cost: b.cost };
}

export const RIBBON_COST = 2000;

/**
 * Asistir a la inauguración. cut: 0..1 qué tan bien cortó la cinta (1 = justo en el centro).
 * Devuelve { approval, quality: 'perfect'|'ok'|'botched' } y deja la foto para el periódico.
 */
export function cutRibbon(state, doc, cut = 0.5) {
  const quality = cut >= 0.8 ? 'perfect' : cut >= 0.35 ? 'ok' : 'botched';
  const approval = quality === 'perfect' ? 2 : 1;
  state.money -= doc.cost || 0;
  state.approval = clamp(state.approval + approval, 0, 100);
  const name = BUILDINGS[doc.type].name;
  const where = sectorName(doc.x, doc.y);
  const she = state.honorific === 'alcaldesa';
  const who = (l) => (l === 'en' ? 'The mayor' : she ? 'La alcaldesa' : 'El alcalde');
  const news = {
    perfect: {
      tone: 'good',
      headline: bi((l) => pick(l, `${who(l)} corta la cinta: ${tr(name, l).toLowerCase()} abierto al público`, `${who(l)} cuts the ribbon: ${tr(name, l).toLowerCase()} open to the public`)),
      text: bi((l) => pick(l, `Corte limpio, aplausos y foto de primera página en ${where}.`, `A clean cut, applause and a front-page photo in ${where}.`)),
    },
    ok: {
      tone: 'neutral',
      headline: null,
      text: bi((l) => pick(l, `${who(l)} inauguró ${tr(name, l).toLowerCase()} en ${where}.`, `${who(l)} opened the ${tr(name, l).toLowerCase()} in ${where}.`)),
    },
    botched: {
      tone: 'neutral',
      headline: bi((l) => pick(l, 'Las tijeras no cortaban', 'The scissors would not cut')),
      text: bi((l) =>
        pick(
          l,
          `En la inauguración de ${tr(name, l).toLowerCase()} (${where}) la cinta se resistió tres veces. Las redes no perdonan, pero la obra ya funciona.`,
          `At the opening of the ${tr(name, l).toLowerCase()} (${where}) the ribbon held out three times. Social media shows no mercy, but the project is running.`,
        ),
      ),
    },
  }[quality];
  (state.newsQueue ||= []).push({ ...news, weight: quality === 'ok' ? 1 : 2 });
  return { approval, quality };
}

// ---------------------------------------------------------------------------
// Rueda de prensa
// ---------------------------------------------------------------------------
const PRESS_PRIORITY = { investigation: 5, disaster: 4, failed: 3, fraud: 3, loan: 2, pollution: 1 };
const PRESS_GAP = 3; // meses mínimos entre ruedas de prensa

/** Algo dio de qué hablar: la prensa lo pregunta el mes siguiente (si no hubo una hace poco). */
export function queuePress(state, topic, data = {}) {
  if (!state.plan) return;
  if (state.pressLast && state.month - state.pressLast < PRESS_GAP) return;
  const cur = state.pressNext;
  if (cur && PRESS_PRIORITY[cur.topic] >= PRESS_PRIORITY[topic]) return;
  state.pressNext = { topic, ...data };
}

const OUTLETS = [
  { es: 'Radio Cóndor', en: 'Radio Cóndor' },
  { es: 'El Vigía', en: 'El Vigía' },
  { es: 'Noticiero Regional', en: 'Regional News' },
  { es: 'Diario del Valle', en: 'Diario del Valle' },
  { es: 'Canal 7', en: 'Channel 7' },
  { es: 'La Voz del Pueblo', en: 'La Voz del Pueblo' },
];

// Respuestas: s = cuánto suma (+1 convence, 0 pasa, −1 hunde); sg = si la respuesta al desastre fue
// buena; lie = es mentira si hay sobres en el expediente sin descubrir.
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const A = (es, en, s, more = {}) => ({ t: { es, en }, s, ...more });
const QUESTIONS = {
  failed: (d) => [
    {
      q: (l) => pick(l, `¿Quién responde por la obra abandonada en ${d.where}?`, `Who answers for the abandoned project in ${d.where}?`),
      a: [A('Yo respondo: revisaremos cada contrato.', 'I do: we will review every contract.', 1), A('Fue culpa del contratista, no de la Alcaldía.', "It was the contractor's fault, not City Hall's.", 0), A('Esa obra no era tan importante.', "That project wasn't that important.", -1)],
    },
    {
      q: (l) => pick(l, '¿Se perdió dinero de los contribuyentes?', "Was taxpayers' money lost?"),
      a: [A('Recuperamos una parte y vamos por el resto.', 'We got part of it back and we are going after the rest.', 1), A('Las cifras se publicarán a su debido tiempo.', 'The figures will be published in due course.', 0), A('Siguiente pregunta.', 'Next question.', -1)],
    },
    {
      q: (l) => pick(l, '¿Qué garantías hay de que no vuelva a pasar?', 'What guarantees are there that it will not happen again?'),
      a: [A('Revisaremos el terreno de cada obra antes de firmar.', 'We will check the ground of every project before signing.', 1), A('Estamos estudiando cambios.', 'We are studying changes.', 0), A('Confiamos en nuestros contratistas.', 'We trust our contractors.', -1)],
    },
  ],
  loan: (d) => [
    {
      q: (l) => pick(l, `¿Por qué se endeudó con ${d.bank}, una financiera?`, `Why did you borrow from ${d.bank}, a loan shark?`),
      a: [A('Era urgente, y lo explicaremos con cifras.', 'It was urgent, and we will explain it with figures.', 1), A('Muchos municipios lo hacen.', 'Many towns do it.', 0), A('Las cuentas de la Alcaldía no son asunto suyo.', "City Hall's accounts are none of your business.", -1)],
    },
    {
      q: (l) => pick(l, '¿Cuánto nos va a costar esa tasa?', 'How much will that rate cost us?'),
      a: [A('Lo pagaremos antes de tiempo si la caja lo permite.', 'We will pay it off early if the budget allows.', 1), A('Es una tasa de mercado.', "It's a market rate.", 0), A('Usted no entiende de finanzas.', "You don't understand finance.", -1)],
    },
    {
      q: (l) => pick(l, '¿Volvería a hacerlo?', 'Would you do it again?'),
      a: [A('No: buscaremos mejores condiciones.', 'No: we will look for better terms.', 1), A('Si hace falta, sí.', 'If need be, yes.', 0), A('No le debo explicaciones a nadie.', "I don't owe anyone an explanation.", -1)],
    },
  ],
  investigation: (d) => [
    {
      q: (l) => pick(l, `${cap(entityName(d.entity, l))} abrió una investigación. ¿Qué tiene que decir?`, `${cap(entityName(d.entity, l))} has opened an investigation. What do you have to say?`),
      a: [A('Colaboraremos en todo con la investigación.', 'We will cooperate fully with the investigation.', 1), A('Es persecución política: aquí no hay nada.', "It's political persecution: there's nothing here.", 1, { lie: true }), A('No voy a hablar de eso.', "I won't talk about that.", -1)],
    },
    {
      q: (l) => pick(l, '¿Ha recibido dinero de algún contratista?', 'Have you received money from any contractor?'),
      a: [A('Jamás. Que revisen lo que quieran.', 'Never. Let them check whatever they want.', 1, { lie: true }), A('Mis abogados responderán.', 'My lawyers will answer.', 0), A('¿Y usted quién es para preguntarme eso?', 'And who are you to ask me that?', -1)],
    },
    {
      q: (l) => pick(l, '¿Va a apartarse del cargo mientras lo investigan?', 'Will you step aside while you are investigated?'),
      a: [A('No: sigo trabajando y respondo ante la justicia.', 'No: I keep working and I will answer to the courts.', 1), A('Lo estoy pensando.', "I'm thinking about it.", 0), A('Esta rueda de prensa se acabó.', 'This press conference is over.', -1)],
    },
  ],
  disaster: (d) => [
    {
      q: (l) => pick(l, `¿Llegó tarde la ayuda a los damnificados de ${tr(d.name, l).toLowerCase()}?`, `Was help late for the victims of the ${tr(d.name, l).toLowerCase()}?`),
      a: [A('Fuimos primero a donde más gente había. No vamos a descansar.', 'We went first where most people were. We will not rest.', 1), A('La naturaleza no avisa.', 'Nature gives no warning.', 0), A('Hicimos un trabajo perfecto.', 'We did a perfect job.', -1, { sg: 0 })],
    },
    {
      q: (l) => pick(l, '¿El municipio estaba preparado?', 'Was the town prepared?'),
      a: [A('Aprendimos, y vamos a invertir en prevención.', 'We learned, and we will invest in prevention.', 1), A('Ningún municipio está preparado para algo así.', 'No town is ready for something like this.', 0), A('Pregúntele a la administración anterior.', 'Ask the previous administration.', -1)],
    },
    {
      q: (l) => pick(l, '¿Habrá contratos de reconstrucción a dedo?', 'Will rebuilding contracts be handed out to friends?'),
      a: [A('Todo irá por licitación pública y con veeduría.', 'Everything goes to public tender, with citizen oversight.', 1), A('La urgencia obliga a ir rápido.', 'The emergency forces us to move fast.', 0), A('Eso no es asunto de la prensa.', "That's no business of the press.", -1)],
    },
  ],
  // v0.9: pagaron una cuenta falsa
  fraud: () => [
    {
      q: (l) => pick(l, '¿Cómo pagó la Alcaldía una cuenta falsificada?', 'How did City Hall pay a forged invoice?'),
      a: [A('Fue un error, y respondo por él.', 'It was a mistake, and I take responsibility.', 1), A('Las firmas parecían de verdad.', 'The signatures looked real.', 0), A('Eso le pasa a cualquiera.', 'That could happen to anyone.', -1)],
    },
    {
      q: (l) => pick(l, '¿Se va a recuperar el dinero?', 'Will the money be recovered?'),
      a: [A('Ya pusimos la denuncia ante la Fiscalía.', 'We have already filed a complaint with prosecutors.', 1), A('Lo estamos evaluando.', 'We are looking into it.', 0), A('Es poco dinero.', "It's not much money.", -1)],
    },
    {
      q: (l) => pick(l, '¿Qué va a cambiar en el Despacho?', 'What will change in the Office?'),
      a: [A('Cada cuenta se comparará con el directorio antes de pagar.', 'Every invoice will be checked against the directory before paying.', 1), A('Vamos a revisar los procesos.', 'We will review our processes.', 0), A('Nada: fue un caso aislado.', 'Nothing: it was an isolated case.', -1)],
    },
  ],
  pollution: () => [
    {
      q: (l) => pick(l, 'Los hospitales reportan más casos respiratorios. ¿Qué va a hacer?', 'Hospitals report more respiratory cases. What will you do?'),
      a: [A('Vamos a frenar las fuentes de contaminación.', 'We will rein in the sources of pollution.', 1), A('Estamos midiendo la calidad del aire.', 'We are measuring air quality.', 0), A('La prensa exagera.', 'The press is exaggerating.', -1)],
    },
    {
      q: (l) => pick(l, '¿Va a cerrar las industrias que más contaminan?', 'Will you shut down the worst polluters?'),
      a: [A('Les exigiremos filtros y metas, con plazos.', 'We will demand filters and targets, with deadlines.', 1), A('El empleo también importa.', 'Jobs matter too.', 0), A('Ni lo sueñe.', 'Dream on.', -1)],
    },
    {
      q: (l) => pick(l, '¿Qué les dice a las familias afectadas?', 'What do you say to the families affected?'),
      a: [A('Que tienen razón y que vamos a actuar.', 'That they are right and we will act.', 1), A('Que tengan paciencia.', 'To be patient.', 0), A('Que se muden si no les gusta.', "To move if they don't like it.", -1)],
    },
  ],
};

export const PRESS_TOPIC = {
  failed: { es: 'la obra abandonada', en: 'the abandoned project' },
  loan: { es: 'el crédito con la financiera', en: 'the loan-shark loan' },
  investigation: { es: 'la investigación', en: 'the investigation' },
  disaster: { es: 'el desastre', en: 'the disaster' },
  pollution: { es: 'la contaminación', en: 'pollution' },
  fraud: { es: 'la cuenta falsa', en: 'the forged invoice' },
};

/** Al empezar el mes (game.js → startMonth): arma la rueda de prensa pendiente. */
export function startPress(state, rng) {
  const next = state.pressNext;
  state.pressNext = null;
  if (!next || !state.plan) return null;
  const outlets = rng.shuffle(OUTLETS);
  const qs = QUESTIONS[next.topic](next).map((x, i) => ({
    who: person(rng).name,
    outlet: outlets[i % outlets.length],
    q: bi(x.q),
    a: rng.shuffle(x.a.map((a, k) => ({ ...a, k }))),
  }));
  state.press = { topic: next.topic, good: !!next.good, questions: qs, month: state.month };
  state.pressLast = state.month;
  return state.press;
}

/** Segundos para contestar cada pregunta (si el reloj está prendido). */
export const PRESS_SECONDS = 12;

/**
 * answers[i]: índice de la respuesta elegida en la pregunta i, o null si se acabó el tiempo
 * ("sin comentarios": resta 1). skipped: nadie dio la rueda de prensa (tests, bots): −1 en total.
 */
export function resolvePress(state, answers = [], { skipped = false } = {}) {
  const pr = state.press;
  if (!pr) return null;
  state.press = null;
  const dirty = (state.dossier || []).some((e) => !e.found && !e.closed);
  let score = 0;
  let lies = 0;
  const picks = [];
  if (skipped) score = -1;
  else {
    pr.questions.forEach((q, i) => {
      const a = answers[i] == null ? null : q.a[answers[i]];
      if (!a) {
        score -= 1;
        picks.push(null);
        return;
      }
      score += pr.good && a.sg !== undefined ? a.sg : a.s;
      if (a.lie && dirty) lies += 1;
      picks.push(a.s);
    });
  }
  let approval = clamp(score, -3, 3);
  // Como en los desastres: una rueda de prensa no tumba al alcalde por sí sola
  const floor = Math.floor((state.rules.revocation || 0) + 4);
  if (approval < 0 && state.approval + approval < floor) approval = Math.min(0, Math.floor(floor - state.approval));
  state.approval = clamp(state.approval + approval, 0, 100);
  if (lies) state.corruption = clamp((state.corruption || 0) + 4 * lies, 0, 100);
  const she = state.honorific === 'alcaldesa';
  const who = (l) => (l === 'en' ? 'The mayor' : she ? 'La alcaldesa' : 'El alcalde');
  const topic = PRESS_TOPIC[pr.topic];
  (state.newsQueue ||= []).push({
    tone: approval > 0 ? 'good' : approval < 0 ? 'bad' : 'neutral',
    headline: bi((l) =>
      skipped
        ? pick(l, `${who(l)} cancela la rueda de prensa`, `${who(l)} cancels the press conference`)
        : approval >= 2
          ? pick(l, `${who(l)} convence en rueda de prensa`, `${who(l)} wins over the press`)
          : approval < 0
            ? pick(l, 'Rueda de prensa para el olvido', 'A press conference to forget')
            : pick(l, 'Rueda de prensa sin sobresaltos', 'An uneventful press conference'),
    ),
    text: bi((l) => pick(l, `Las preguntas fueron sobre ${tr(topic, l)}.`, `The questions were about ${tr(topic, l)}.`)),
    weight: Math.abs(approval) >= 2 ? 4 : 2,
  });
  return { topic: pr.topic, score, approval, lies, picks, skipped };
}

/** Para el bot y los tests: la mejor respuesta de cada pregunta (si no se miente). */
export function bestAnswers(state, { honest = true } = {}) {
  const pr = state.press;
  if (!pr) return [];
  return pr.questions.map((q) => {
    let best = 0;
    q.a.forEach((a, i) => {
      const v = (pr.good && a.sg !== undefined ? a.sg : a.s) - (honest && a.lie ? 2 : 0);
      const bv = (pr.good && q.a[best].sg !== undefined ? q.a[best].sg : q.a[best].s) - (honest && q.a[best].lie ? 2 : 0);
      if (v > bv) best = i;
    });
    return best;
  });
}
