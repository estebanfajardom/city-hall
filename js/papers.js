// Papeles (v0.9): cuentas de cobro falsificadas y sesiones del Concejo.
// Sin DOM: se puede probar desde Node. Solo en partidas con `state.papers` (las que tienen tipo de
// municipio); el tutorial y las partidas viejas no lo tienen.
//
//  - Cuentas de cobro ('invoice'): de un contratista, de un municipio vecino o de la Gobernación.
//    Las de verdad se pagan (rechazarlas termina en demanda: se paga más y con costas). Algunas son
//    falsas y traen inconsistencias que se ven comparando con el Directorio (ui: botón del tablero):
//      firma  otro nombre de pila con los mismos apellidos que el representante de verdad
//      sello  el nombre mal escrito (y en fácil y normal, otro color de tinta)
//      fecha  un día que no existe (31 de abril, 30 de febrero…)
//      nit    el NIT de la empresa no coincide
//    Pagar una falsa: la plata se pierde, sale en el periódico y la prensa pregunta (v0.8).
//    Rechazarla: la Fiscalía captura a los falsificadores y la gente lo aplaude.
//  - Concejo: las obras grandes (≥ BIG) y las subidas de impuestos necesitan sus votos. 9 concejales
//    (gobierno, independientes, oposición) con una postura que depende de la aprobación y del proyecto.
//    Se puede negociar con los de gobierno e independientes ("un contrato para su gente"): votan sí,
//    pero cada trato sube la corrupción. Con 5 votos pasa.
import { Rng } from './rng.js';
import { BUILDINGS } from './data/buildings.js';
import { POLICIES } from './data/policies.js';
import { person, monthName } from './data/names.js';
import { I, Icap } from './data/countries.js';
import { money } from './format.js';
import { clamp } from './economy.js';
import { queuePress } from './plan.js';
import { bi, pick, tr } from './i18n.js';

export const nitOf = (logo) => `900.${String(logo).padStart(3, '0')}.${(logo * 7) % 1000}-${logo % 9}`;

/** Al crear la partida (con su propio Rng): secretario de Hacienda departamental y Concejo. */
export function setupPapers(state, seed) {
  const rng = new Rng((seed ^ 0xc0c0a) >>> 0);
  const gob = person(rng);
  const parties = rng.shuffle(['gob', 'gob', 'gob', 'ind', 'ind', 'ind', 'opp', 'opp', 'opp']);
  // ±1 concejal para el gobierno o la oposición
  const swing = rng.int(-1, 1);
  if (swing > 0) parties[parties.indexOf('ind')] = 'gob';
  if (swing < 0) parties[parties.indexOf('ind')] = 'opp';
  const order = { gob: 0, ind: 1, opp: 2 };
  parties.sort((a, b) => order[a] - order[b]);
  const seats = parties.map((party) => {
    const p = person(rng);
    return { name: p.short, female: p.female, party, lean: Math.round(((party === 'gob' ? 0.26 : party === 'opp' ? -0.26 : 0) + rng.range(-0.1, 0.1)) * 100) / 100 };
  });
  return { gob: { name: gob.name, female: gob.female }, council: seats, scams: 0, caught: 0, suits: [] };
}

// ---------------------------------------------------------------------------
// Quién emite cada cuenta y cómo se ve lo de verdad (lo mismo que muestra el Directorio)
// ---------------------------------------------------------------------------
export const SEAL_COLOR = { contractor: '#7a2a1f', neighbor: '#2c3f73', gobernacion: '#1f5136' };
const FAKE_COLOR = '#4b3a8c';

/** { name, signer, role, seal: { text, color, center }, nit } de verdad para un emisor. */
export function issuerOf(state, doc) {
  if (doc.issuer === 'contractor') {
    const c = state.contractors[doc.contractor];
    return {
      name: c.name,
      signer: c.rep,
      role: { es: 'Representante legal', en: 'Legal representative' },
      seal: { text: c.name, color: SEAL_COLOR.contractor, center: { es: 'GERENCIA', en: 'MANAGEMENT' } },
      nit: nitOf(c.logo),
    };
  }
  if (doc.issuer === 'neighbor') {
    const n = state.neighbors[doc.issuerCity];
    return {
      name: bi((l) => pick(l, `Alcaldía de ${n.name}`, `City Hall of ${n.name}`)),
      signer: n.mayor.name,
      role: n.mayor.female ? { es: 'Alcaldesa', en: 'Mayor' } : { es: 'Alcalde', en: 'Mayor' },
      seal: { text: `Alcaldía de ${n.name}`, color: SEAL_COLOR.neighbor, center: { es: 'DESPACHO', en: 'OFFICE' } },
    };
  }
  const g = state.papers.gob;
  return {
    name: { es: '{GobName}', en: '{GobName}' },
    signer: g.name,
    role: g.female ? { es: 'Secretaria de Hacienda {regionAdj}', en: '{RegionAdj} Treasury Secretary' } : { es: 'Secretario de Hacienda {regionAdj}', en: '{RegionAdj} Treasury Secretary' },
    seal: { text: I('gobName', 'es'), color: SEAL_COLOR.gobernacion, center: { es: 'HACIENDA', en: 'TREASURY' } },
  };
}

/** Lo que muestra el documento: lo de verdad, salvo lo que el falsificador cambió. */
export function shownOf(state, doc) {
  const real = issuerOf(state, doc);
  const f = doc.fake || {};
  return {
    ...real,
    signer: f.signer || real.signer,
    seal: { ...real.seal, text: f.sealText || real.seal.text, color: f.sealColor || real.seal.color },
    nit: f.nit || real.nit,
    date: f.date || null, // { day, month } imposible; null = la fecha normal del documento
  };
}

const CONCEPTS = {
  contractor: [
    { es: 'Interventoría de obras públicas', en: 'Public works supervision' },
    { es: 'Estudios de suelos complementarios', en: 'Additional soil studies' },
    { es: 'Mantenimiento de vías terciarias', en: 'Rural road maintenance' },
    { es: 'Mantenimiento del alumbrado público', en: 'Street lighting maintenance' },
  ],
  neighbor: [
    { es: 'Cuota del acueducto regional', en: 'Regional water system fee' },
    { es: 'Aporte al hospital regional', en: 'Contribution to the regional hospital' },
    { es: 'Uso de la planta de asfalto compartida', en: 'Use of the shared asphalt plant' },
  ],
  gobernacion: [
    { es: 'Estampilla pro-desarrollo {regionAdj}', en: '{RegionAdj} development stamp tax' },
    { es: 'Cuota de la corporación ambiental', en: 'Environmental agency fee' },
    { es: 'Cofinanciación de la vía {regionAdj}', en: 'Co-funding of the {regionAdj} highway' },
  ],
};

// Días que no existen (mes 0 = enero)
const BAD_DATES = [
  [1, 30], [1, 31], [3, 31], [5, 31], [8, 31], [10, 31],
];

// Cambia el nombre de pila: mismos apellidos, otra persona
function fakeSigner(rng, real) {
  const parts = real.split(' ');
  for (let i = 0; i < 12; i++) {
    const other = person(rng).name.split(' ')[0];
    if (other !== parts[0]) return [other, ...parts.slice(1)].join(' ');
  }
  return `${parts[0]}o ${parts.slice(1).join(' ')}`;
}

// Un error de ortografía que se nota si se compara: dos letras cambiadas o una tilde que falta
function misspell(rng, text) {
  const accents = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
  const acc = [...text].findIndex((ch) => accents[ch]);
  if (acc >= 0 && rng.chance(0.4)) return text.slice(0, acc) + accents[text[acc]] + text.slice(acc + 1);
  const words = text.split(' ');
  const idx = words.map((w, i) => [w, i]).filter(([w]) => /^[A-Za-zÁÉÍÓÚáéíóúñÑ]{5,}$/.test(w));
  if (!idx.length) return `${text}.`;
  const [w, i] = rng.pick(idx);
  const k = rng.int(1, w.length - 3);
  words[i] = w.slice(0, k) + w[k + 1] + w[k] + w.slice(k + 2);
  return words.join(' ') === text ? `${text}.` : words.join(' ');
}

function fakeNit(rng, logo) {
  const real = nitOf(logo);
  for (let i = 0; i < 10; i++) {
    const n = nitOf((logo + rng.int(1, 998)) % 1000);
    if (n !== real) return n;
  }
  return `${real}1`;
}

/** Cuántas inconsistencias trae una falsa: más en lo fácil. */
const tellCount = (state, rng) => (state.difficulty === 'facil' ? 2 : state.difficulty === 'normal' ? (rng.chance(0.4) ? 2 : 1) : 1);

export const INVOICE_CHANCE = 0.3;
export const FORGED_CHANCE = 0.4;

/**
 * Documentos del mes (documents.js → generateMonthDocs): cuentas de cobro y demandas pendientes.
 * helpers: { newDoc, dress } de documents.js.
 */
export function papersDocs(state, rng, { newDoc, dress }) {
  const out = [];
  if (!state.papers) return out;
  for (const suit of state.papers.suits.splice(0)) out.push(lawsuit(state, rng, suit, { newDoc, dress }));
  if (state.month < 3 || !rng.chance(INVOICE_CHANCE)) return out;
  const r = rng.next();
  const cities = Object.keys(state.neighbors);
  const issuer = r < 0.5 ? 'contractor' : r < 0.75 && cities.length ? 'neighbor' : 'gobernacion';
  const doc = newDoc(state, 'invoice', {
    issuer,
    contractor: issuer === 'contractor' ? rng.int(0, state.contractors.length - 1) : undefined,
    issuerCity: issuer === 'neighbor' ? rng.pick(cities) : undefined, // no `city`: la vista lo tomaría por un convenio
    amount: Math.round((rng.int(5, 13) * 1000 * (state.rules.costMult || 1)) / 500) * 500,
    concept: rng.pick(CONCEPTS[issuer]),
    forged: rng.chance(FORGED_CHANCE),
  });
  if (doc.forged) {
    const real = issuerOf(state, doc);
    const kinds = ['firma', 'sello', 'fecha', ...(issuer === 'contractor' ? ['nit'] : [])];
    const tells = rng.shuffle(kinds).slice(0, tellCount(state, rng));
    const fake = {};
    if (tells.includes('firma')) fake.signer = fakeSigner(rng, real.signer);
    if (tells.includes('sello')) {
      fake.sealText = misspell(rng, real.seal.text);
      if (state.difficulty === 'facil' || state.difficulty === 'normal') fake.sealColor = FAKE_COLOR;
    }
    if (tells.includes('fecha')) {
      const [month, day] = rng.pick(BAD_DATES);
      fake.date = { month, day };
    }
    if (tells.includes('nit')) fake.nit = fakeNit(rng, state.contractors[doc.contractor].logo);
    doc.tells = tells;
    doc.fake = fake;
  }
  out.push(
    dress(rng, doc, {
      container: issuer === 'contractor' ? 'manila' : 'envelope',
      style: 'print',
      letterhead: 'none',
      signer: { name: shownOf(state, doc).signer, role: issuerOf(state, doc).role }, // lo que dice el papel
    }),
  );
  return out;
}

/** Fecha que muestra la cuenta: la imposible de la falsificación, o la de siempre. */
export function invoiceDate(state, doc, l) {
  const d = doc.fake?.date;
  if (!d) return null;
  const year = state.startYear + Math.floor((doc.month - 1) / 12);
  return l === 'en' ? `${monthName(d.month, l)} ${d.day}, ${year}` : `${d.day} de ${monthName(d.month, l)} de ${year}`;
}

function lawsuit(state, rng, suit, { newDoc, dress }) {
  const total = Math.round((suit.amount * 1.25) / 500) * 500;
  return dress(
    rng,
    newDoc(state, 'letter', {
      from: { es: 'Juzgado Administrativo del Circuito', en: 'Administrative Court' },
      title: { es: 'Fallo: {invoice} no pagada', en: 'Ruling: unpaid invoice' },
      body: bi((l) =>
        pick(
          l,
          `${tr(suit.name, 'es')} demandó al municipio por una cuenta que era legítima: ${tr(suit.concept, 'es').toLowerCase()}. El juzgado ordena pagar el valor con intereses y costas: ${money(total, 'es')}.`,
          `${tr(suit.name, 'en')} sued the town over an invoice that was legitimate: ${tr(suit.concept, 'en').toLowerCase()}. The court orders payment with interest and costs: ${money(total, 'en')}.`,
        ),
      ),
      effects: { money: -total, approval: -1 },
    }),
    { container: 'envelope', style: 'typed', letterhead: 'classic', signer: { name: person(rng).name, role: { es: 'Juez administrativo', en: 'Administrative judge' } } },
  );
}

/** Pagar o rechazar una cuenta (game.js → HANDLERS.invoice). */
export function settleInvoice(state, doc, pay) {
  const p = state.papers;
  const who = issuerOf(state, doc);
  if (pay) {
    state.money -= doc.amount;
    if (!doc.forged) return { text: { es: 'Cuenta pagada.', en: 'Invoice paid.' }, tone: 'good' };
    // Pagó una falsa: lo descubren al cierre, sale en el periódico y la prensa pregunta
    p.scams += 1;
    state.approval = clamp(state.approval - 2, 0, 100);
    (state.newsQueue ||= []).push({
      tone: 'bad',
      headline: { es: 'Estafa en la Alcaldía: pagaron una cuenta falsa', en: 'City Hall scammed: a forged invoice was paid' },
      text: bi((l) =>
        pick(
          l,
          `${tr(who.name, l)} asegura que nunca cobró «${tr(doc.concept, l).toLowerCase()}». Los ${money(doc.amount, l)} terminaron en la cuenta de unos falsificadores.`,
          `${tr(who.name, l)} says it never billed for "${tr(doc.concept, l).toLowerCase()}". The ${money(doc.amount, l)} ended up with forgers.`,
        ),
      ),
      weight: 5,
    });
    queuePress(state, 'fraud');
    return { text: { es: 'Cuenta pagada.', en: 'Invoice paid.' }, tone: 'good' }; // el engaño se descubre después
  }
  if (doc.forged) {
    p.caught += 1;
    state.approval = clamp(state.approval + 1, 0, 100);
    (state.newsQueue ||= []).push({
      tone: 'good',
      headline: { es: 'El Despacho frena un cobro falso', en: 'The Office stops a forged invoice' },
      text: bi((l) =>
        pick(
          l,
          `La Alcaldía no pagó una cuenta a nombre de ${tr(who.name, l)} que resultó falsificada. ${Icap('prosecutor', l)} capturó a los responsables.`,
          `City Hall refused an invoice in the name of ${tr(who.name, l)} that turned out to be forged. ${Icap('prosecutor', l)} arrested those responsible.`,
        ),
      ),
      weight: 3,
    });
    return null;
  }
  // Era de verdad: el mes que viene llega la demanda (y el vecino se ofende)
  p.suits.push({ name: who.name, concept: doc.concept, amount: doc.amount });
  if (doc.issuerCity && state.relations[doc.issuerCity] !== undefined) state.relations[doc.issuerCity] = clamp(state.relations[doc.issuerCity] - 3, 0, 100);
  return null;
}

// ---------------------------------------------------------------------------
// Concejo
// ---------------------------------------------------------------------------
export const BIG = 110000; // presupuesto desde el que una obra necesita al Concejo (× costMult)
export const MAJORITY = 5;
export const DEAL_CORRUPTION = 3;

export function needsCouncil(state, doc) {
  if (!state.papers?.council) return false;
  if (doc.kind === 'proposal') return doc.cost >= BIG * (state.rules.costMult || 1);
  if (doc.kind === 'policy') return (POLICIES[doc.policy]?.approve?.taxRate || 0) > 0;
  return false;
}

// Qué tan atractivo es el proyecto para el Concejo
function appeal(state, doc) {
  if (doc.kind === 'policy') return -0.18;
  const m = BUILDINGS[doc.type].monthly || {};
  return clamp((m.approval || 0) * 0.035 - (m.pollution || 0) * 0.02 - (doc.cost / (state.rules.costMult || 1) - BIG) / 900000, -0.3, 0.3);
}

/** Abre la sesión (una vez por documento): la postura de cada concejal. */
export function openSession(state, doc) {
  if (doc.session) return doc.session;
  const base = 0.5 + (state.approval - 50) / 110 + appeal(state, doc);
  const seats = state.papers.council.map((c) => {
    const p = clamp(base + c.lean, 0.03, 0.97);
    return { p: Math.round(p * 100) / 100, stance: p >= 0.62 ? 'yes' : p <= 0.38 ? 'no' : 'maybe', deal: false };
  });
  doc.session = { seats, result: null };
  return doc.session;
}

/** Negociar con un concejal (gobierno o independiente): vota sí, la corrupción sube. */
export function makeDeal(state, doc, i) {
  const s = openSession(state, doc);
  const seat = s.seats[i];
  const c = state.papers.council[i];
  if (!seat || s.result || seat.deal || c.party === 'opp' || seat.stance === 'yes') return false;
  seat.deal = true;
  state.corruption = clamp((state.corruption || 0) + DEAL_CORRUPTION, 0, 100);
  return true;
}

/** Votación. Postura sí → sí; no → no; indeciso → según su probabilidad. Con trato → sí. */
export function councilVote(state, doc, rng) {
  const s = openSession(state, doc);
  if (s.result) return s.result;
  const votes = s.seats.map((x) => x.deal || x.stance === 'yes' || (x.stance === 'maybe' && rng.chance(x.p)));
  const yes = votes.filter(Boolean).length;
  s.result = { votes, yes, no: votes.length - yes, passed: yes >= MAJORITY, deals: s.seats.filter((x) => x.deal).length };
  return s.result;
}
