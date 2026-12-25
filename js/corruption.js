// Corrupción (v0.5, se publica junto con la v0.4). Sin DOM.
//
// Pedido del dueño: que se pueda ser corrupto, con pros y contras, y que la corrupción se castigue
// tarde o temprano, con un medidor tipo "honor" de Red Dead Redemption 2.
//
// - Sobres sin remitente (documento 'bribe'): dinero, aprobación o un crédito por debajo de la mesa.
//   Aceptar (sello APROBADO) sube el medidor de corrupción y deja una prueba en el expediente.
//   Rechazar = denunciarlo (a veces la prensa lo reconoce).
// - Medidor `state.corruption` 0–100: baja 1 punto por cada mes limpio. Entre más alto, más caros los
//   créditos (riesgo reputacional), la banca de desarrollo no presta, los contratistas mienten más y
//   las obras rinden menos; y la gente murmura. Si es intachable: mejor tasa y contratistas cumplidos.
// - Expediente `state.dossier`: cada soborno deja una prueba { weight, amount, found, closed }. Las
//   pruebas NO se borran nunca: el medidor puede bajar, el expediente no.
// - Investigaciones: según el medidor y las pruebas sin descubrir, la Contraloría (multa), la
//   Procuraduría (suspensión o destitución) o la Fiscalía (imputación o cárcel) abren una investigación
//   de 3 meses que va encontrando pruebas. Y al final del periodo, aunque gane, la Fiscalía puede llegar.

import { DIFFICULTIES, DURATIONS } from './data/difficulty.js';
import { I, Icap, deI } from './data/countries.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const to1k = (v) => Math.round(v / 1000) * 1000;

/** Medidor de corrupción (partidas viejas: 0) y expediente. */
export const corruptionOf = (state) => state.corruption || 0;
export const dossierOf = (state) => state.dossier || [];

/** Multiplicador de los puntos de cada sobre según dificultad y duración: en partidas cortas y fáciles
 *  la corrupción pesa más; en las largas y difíciles, un poco menos. Tranquilo·1 año = 1,82;
 *  Normal·2 años = 1; Pesadilla·4 años ≈ 0,72. */
export function corruptionScale(state) {
  const d = DIFFICULTIES[state.difficulty]?.corruption ?? 1;
  const m = DURATIONS.find((x) => x.months === state.maxMonths)?.corruption ?? 1;
  return d * m;
}

/** Puntos que sube el medidor al aceptar un sobre de este tipo en esta partida. */
export const bribePoints = (state, kind) => Math.round(BRIBES[kind].corruption * corruptionScale(state));

/** Nivel del medidor, de intachable a corrupto. */
export function integrityLevel(state) {
  const c = corruptionOf(state);
  if (c < 10) return { key: 'intachable', label: { es: 'Intachable', en: 'Spotless' }, tone: 'good' };
  if (c < 30) return { key: 'respetable', label: { es: 'Respetable', en: 'Respectable' }, tone: '' };
  if (c < 50) return { key: 'cuestionada', label: { es: 'Cuestionada', en: 'Questioned' }, tone: '' };
  if (c < 75) return { key: 'sospechosa', label: { es: 'Sospechosa', en: 'Suspicious' }, tone: 'bad' };
  return { key: 'corrupta', label: { es: 'Corrupta', en: 'Corrupt' }, tone: 'bad' };
}

/** Intachable de verdad: medidor bajo, expediente vacío y ya rechazó (denunció) algún sobre. */
export const spotless = (state) => corruptionOf(state) < 10 && !dossierOf(state).length && (state.refusedBribes || 0) > 0;

/** Puntos que los bancos le suman a la tasa por riesgo reputacional (negativo si es intachable). */
export const ratePremium = (state) => (spotless(state) ? -0.5 : Math.round((corruptionOf(state) / 20) * 10) / 10);

/** Multiplicador de la probabilidad de que un contratista mienta. */
export const liarFactor = (state) => (spotless(state) ? 0.85 : 1 + corruptionOf(state) / 100);

/** Qué tanto rinden las obras nuevas: los contratistas saben que nadie revisa. */
export const qualityFactor = (state) => 1 - corruptionOf(state) / 250;

/** Rumores: cuánto baja el objetivo de aprobación cuando el medidor está alto. */
export const rumorPenalty = (state) => Math.max(0, (corruptionOf(state) - 40) / 10);

/** Aplica la calidad a los efectos mensuales de una obra (solo lo bueno se reduce). */
export function scaleMonthly(monthly, q) {
  if (q >= 1) return monthly;
  const out = { ...monthly };
  for (const k of ['money', 'energy', 'wasteCap', 'approval', 'growth']) {
    if (out[k] > 0) out[k] = k === 'growth' ? Math.round(out[k] * q * 10000) / 10000 : Math.round(out[k] * q * 10) / 10;
  }
  if (out.money > 0) out.money = Math.round(out.money);
  return out;
}

// ---------------------------------------------------------------------------
// Sobres
// ---------------------------------------------------------------------------
// corruption: cuánto sube el medidor · weight: peso de la prueba en el expediente
export const BRIBES = {
  kickback: { corruption: 12, weight: 2 },
  council: { corruption: 10, weight: 2 },
  press: { corruption: 8, weight: 1 },
  banker: { corruption: 12, weight: 2 },
  audit: { corruption: 15, weight: 4 },
};

// Las tres entidades (los ids quedan como en Colombia); el nombre es el del país de la partida
const ENTITY = { contraloria: 'audit', procuraduria: 'discipline', fiscalia: 'prosecutor' };
export const entityName = (key, l) => I(ENTITY[key] || 'prosecutor', l);

/**
 * Sobres de este mes (se llama desde generateMonthDocs). Nunca en el mes 1.
 * deps: { newDoc, dress, debtLight, noCreditOpen }
 */
export function bribeDocs(state, rng, deps) {
  if (state.month < 2 || state.month > state.maxMonths) return [];
  const inv = state.investigation;
  // Con una investigación abierta, alguien ofrece "extraviar" el expediente
  if (inv && !inv.offered && rng.chance(0.5)) {
    inv.offered = true;
    return [makeBribe(state, rng, deps, 'audit')];
  }
  // En partidas de 1 año llegan más sobres: hay menos meses para caer en la tentación (y para pagarla)
  if (!rng.chance((state.maxMonths || 24) <= 12 ? 0.3 : 0.2)) return [];
  const badNews = (state.lastReport?.news || []).some((n) => n.tone === 'bad' && n.headline);
  const options = [
    ['kickback', 3],
    ['council', 2],
    ['press', badNews ? 3 : 0],
    ['banker', deps.debtLight !== 'verde' || deps.noCreditOpen ? 3 : 0],
  ].filter(([, w]) => w > 0);
  return [makeBribe(state, rng, deps, rng.weighted(options))];
}

export function makeBribe(state, rng, { newDoc, dress }, kind) {
  const cm = state.rules.costMult || 1;
  const extra = { bribe: kind };
  if (kind === 'kickback') {
    const ci = rng.int(0, state.contractors.length - 1);
    extra.contractor = ci;
    extra.amount = to1k(rng.range(20000, 55000) * cm);
  } else if (kind === 'council') {
    extra.amount = to1k(rng.range(12000, 30000) * cm);
  } else if (kind === 'press') {
    extra.amount = to1k(rng.range(8000, 20000) * cm);
  } else if (kind === 'banker') {
    const bank = rng.pick(state.banks.filter((b) => b.type !== 'financiera'));
    extra.bankName = bank.name;
    extra.loan = to1k(rng.range(60000, 140000));
    extra.amount = to1k(extra.loan * rng.range(0.08, 0.12)); // la "comisión de éxito"
    extra.rate = Math.round(Math.max(3, state.ibr + rng.range(0, 1.5)) * 100) / 100;
  } else if (kind === 'audit') {
    extra.entity = state.investigation?.entity || 'contraloria';
    extra.amount = to1k(rng.range(20000, 40000) * cm);
    extra.sting = rng.chance(0.25); // el funcionario trabaja con la Fiscalía
  }
  const doc = newDoc(state, 'bribe', { from: { es: 'Sin remitente', en: 'No sender' }, ...extra });
  return dress(rng, doc, { container: 'plain', style: kind === 'kickback' || kind === 'audit' ? 'hand' : 'typed', letterhead: 'none', signer: null });
}

/** ¿Se puede aceptar? (los que cuestan dinero piden fondos) */
export function canTakeBribe(state, doc) {
  const pays = doc.bribe === 'council' || doc.bribe === 'press' || doc.bribe === 'audit';
  return !pays || state.money >= doc.amount;
}

/**
 * Aceptar el sobre. effects(): aplica efectos con applyEffects de economy.js (se pasa desde game.js
 * para no crear un ciclo de imports). makeLoan(): crea el crédito "por debajo de la mesa".
 */
export function takeBribe(state, doc, { applyEffects, makeLoan, T, money }) {
  const def = BRIBES[doc.bribe];
  state.corruption = clamp(corruptionOf(state) + bribePoints(state, doc.bribe), 0, 100);
  state.cleanMonths = 0;
  state.dossier = dossierOf(state);
  const evidence = { month: state.month, kind: doc.bribe, weight: def.weight, amount: doc.amount, found: false, closed: false };
  state.dossier.push(evidence);
  switch (doc.bribe) {
    case 'kickback':
      state.money += doc.amount;
      return { text: T(`Entraron ${money(doc.amount)} a la caja, sin factura.`, `${money(doc.amount)} went into the treasury, no receipt.`), tone: 'bad' };
    case 'council':
      state.money -= doc.amount;
      applyEffects(state, { approval: 3, mod: { stat: 'approval', value: 3, months: 6, label: { es: 'Respaldo del concejo', en: 'Council backing' } } });
      return { text: T(`Los ${I('members')} ahora hablan maravillas de su gestión.`, `The ${I('members')} now sing the praises of your administration.`), tone: 'bad' };
    case 'press':
      state.money -= doc.amount;
      applyEffects(state, { approval: 5 });
      return { text: T('La próxima edición de El Heraldo hablará de otra cosa.', 'The next issue of the Herald will talk about something else.'), tone: 'bad' };
    case 'banker':
      makeLoan(state, doc);
      return { text: T(`${doc.bankName} desembolsó el crédito «preferencial».`, `${doc.bankName} disbursed the "preferential" loan.`), tone: 'bad' };
    case 'audit':
      state.money -= doc.amount;
      if (doc.sting) {
        // Era una trampa: el funcionario grababa todo
        evidence.found = true;
        state.investigation = { entity: 'fiscalia', monthsLeft: 2, opened: state.month };
        return { text: T('El funcionario recibió el sobre… y le tomó una foto.', 'The official took the envelope… and took a picture of it.'), tone: 'bad' };
      }
      state.investigation = null;
      return { text: T('El expediente «se extravió». La investigación quedó archivada.', 'The case file "got lost". The investigation was closed.'), tone: 'bad' };
    default:
      return null;
  }
}

/** Rechazar = denunciar. A veces la prensa lo cuenta y la gente lo valora. */
export function refuseBribe(state, doc, rng, { applyEffects, T }) {
  state.refusedBribes = (state.refusedBribes || 0) + 1;
  if (doc.bribe === 'audit' && doc.sting) {
    state.investigation = null; // el funcionario trabajaba con la Fiscalía: usted pasó la prueba
    return { text: T(`Usted denunció el ofrecimiento. Era una prueba ${deI('prosecutor')}: la investigación se cerró.`, `You reported the offer. It was a sting by ${I('prosecutor')}: the investigation was closed.`), tone: 'good' };
  }
  if (rng.chance(0.5)) {
    applyEffects(state, { approval: 1 });
    return { text: T('Usted denunció el sobre. La prensa destaca su transparencia.', 'You reported the envelope. The press praises your transparency.'), tone: 'good' };
  }
  return { text: T('Usted devolvió el sobre y dejó constancia del ofrecimiento.', 'You returned the envelope and put the offer on record.'), tone: 'good' };
}

// ---------------------------------------------------------------------------
// Cierre de mes: el medidor baja, las investigaciones avanzan, se abren otras
// ---------------------------------------------------------------------------
/**
 * push(tone, headline(l), text(l), weight) como en simulateMonth. pick/money para textos bilingües.
 * Devuelve { fine } (multas que se descuentan de la caja este mes).
 */
export function corruptionMonth(state, rng, { push, pick, money }) {
  const out = { fine: 0 };
  if (state.corruption === undefined && !state.dossier) return out; // partida vieja sin nada que ver
  // El medidor baja un punto por cada mes limpio
  state.cleanMonths = (state.cleanMonths || 0) + 1;
  if (state.cleanMonths > 1) state.corruption = Math.max(0, corruptionOf(state) - 1);

  const dossier = dossierOf(state);
  const open = dossier.filter((e) => !e.closed);
  const inv = state.investigation;
  if (inv) {
    // La investigación va encontrando pruebas
    // (en partidas cortas o fáciles buscan más rápido: corruptionScale)
    const find = clamp(0.35 * corruptionScale(state), 0.3, 0.55);
    for (const e of open) if (!e.found && rng.chance(find)) e.found = true;
    inv.monthsLeft -= 1;
    // Si la Fiscalía ya tiene pruebas para la cárcel, no espera el plazo: llega con la orden de captura
    const enough = inv.entity === 'fiscalia' && prisonCase(state, foundWeight(open));
    if (inv.monthsLeft <= 0 || enough) resolve(state, inv, push, pick, money, out);
    return out;
  }
  // ¿Se abre una investigación?
  const unfound = open.filter((e) => !e.found).reduce((s, e) => s + e.weight, 0);
  const heat = corruptionOf(state) / 100 + unfound * 0.06;
  // Un Despacho "Corrupto" (≥75) llama mucho más la atención
  // (y en partidas cortas o fáciles los organismos de control reaccionan antes: corruptionScale)
  if (!open.length || !rng.chance(clamp(heat * 0.3 * corruptionScale(state), 0, corruptionOf(state) >= 75 ? 0.6 : 0.45))) return out;
  const total = open.reduce((s, e) => s + e.weight, 0);
  // Con el medidor muy alto (≥60) investiga la Fiscalía aunque haya pocas pruebas: así un alcalde muy
  // corrupto puede terminar preso a mitad de partida también en las partidas cortas
  const entity = total >= 8 || corruptionOf(state) >= 60 || open.some((e) => e.kind === 'audit') ? 'fiscalia' : total >= 4 ? 'procuraduria' : 'contraloria';
  // En partidas de 1 año la investigación dura 2 meses, para que alcance a terminar antes del final
  state.investigation = { entity, monthsLeft: (state.maxMonths || 24) <= 12 ? 2 : 3, opened: state.month };
  for (const e of open) if (!e.found && rng.chance(0.4)) e.found = true;
  const what = {
    contraloria: { es: 'un posible detrimento patrimonial', en: 'possible misuse of public funds' },
    procuraduria: { es: 'presuntas faltas disciplinarias', en: 'alleged disciplinary misconduct' },
    fiscalia: { es: 'presuntos delitos contra la administración pública', en: 'alleged crimes against public administration' },
  }[entity];
  push(
    'bad',
    (l) => pick(l, `${cap(entityName(entity, l))} investiga a la Alcaldía`, `${cap(entityName(entity, l))} investigates City Hall`),
    (l) =>
      pick(
        l,
        `${cap(entityName(entity, l))} abrió una investigación por ${what.es} en la administración de ${state.cityName}. Tiene tres meses para recoger pruebas.`,
        `${cap(entityName(entity, l))} opened an investigation into ${what.en} in the ${state.cityName} administration. It has three months to gather evidence.`,
      ),
    6,
  );
  return out;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const foundWeight = (entries) => entries.filter((e) => e.found).reduce((s, e) => s + e.weight, 0);
/** ¿Alcanzan las pruebas halladas para la cárcel? Muchas, o algunas si el Despacho ya es "Corrupto". */
const prisonCase = (state, w) => w >= 7 || (w >= 4 && corruptionOf(state) >= 75);

function resolve(state, inv, push, pick, money, out) {
  state.investigation = null;
  const open = dossierOf(state).filter((e) => !e.closed);
  const found = open.filter((e) => e.found);
  const w = found.reduce((s, e) => s + e.weight, 0);
  const who = (l) => cap(entityName(inv.entity, l));
  for (const e of found) e.closed = true; // lo ya sancionado no se vuelve a sancionar
  if (w < 2) {
    push(
      'good',
      (l) => pick(l, `${who(l)} archiva la investigación`, `${who(l)} closes the investigation`),
      (l) => pick(l, `${who(l)} no encontró pruebas suficientes y archivó el caso contra la Alcaldía.`, `${who(l)} found insufficient evidence and closed the case against City Hall.`),
      5,
    );
    return;
  }
  if (inv.entity === 'contraloria') {
    const fine = Math.max(15000, to1k(found.reduce((s, e) => s + (e.amount || 0), 0) * 1.5));
    out.fine += fine;
    state.approval = clamp(state.approval - 4, 0, 100);
    push(
      'bad',
      (l) => pick(l, 'Hallazgo fiscal contra la Alcaldía', 'Fiscal finding against City Hall'),
      (l) =>
        pick(
          l,
          `${Icap('audit', l)} encontró dineros sin justificar y ordenó devolver ${money(fine, l)} a las arcas públicas.`,
          `${Icap('audit', l)} found unaccounted-for money and ordered ${money(fine, l)} returned to the public coffers.`,
        ),
      6,
    );
  } else if (inv.entity === 'procuraduria') {
    if (w >= 6) {
      state.sanction = 'removal';
      return;
    }
    state.approval = clamp(state.approval - 8, 0, 100);
    push(
      'bad',
      (l) => pick(l, `${Icap('discipline', l)} sanciona a la Alcaldía`, `${Icap('discipline', l)} sanctions City Hall`),
      (l) =>
        pick(
          l,
          `${Icap('discipline', l)} encontró faltas disciplinarias y le impuso una suspensión temporal. La oposición pide su renuncia.`,
          `${Icap('discipline', l)} found disciplinary misconduct and imposed a temporary suspension. The opposition demands your resignation.`,
        ),
      6,
    );
  } else {
    if (prisonCase(state, w)) {
      state.sanction = 'prison';
      return;
    }
    state.approval = clamp(state.approval - 10, 0, 100);
    push(
      'bad',
      (l) => pick(l, `${Icap('prosecutor', l)} imputa cargos`, `${Icap('prosecutor', l)} files charges`),
      (l) =>
        pick(
          l,
          `${Icap('prosecutor', l)} le imputó cargos por delitos contra la administración pública. Por ahora sigue en el cargo, pero la ciudad entera habla del tema.`,
          `${Icap('prosecutor', l)} charged you with crimes against public administration. For now you stay in office, but the whole town is talking about it.`,
        ),
      6,
    );
  }
}

/** Finales por corrupción: destitución, cárcel o, al terminar el periodo, la Fiscalía que llega tarde. */
export function corruptionEnding(state, rng) {
  if (state.sanction === 'removal') {
    return {
      over: true,
      win: false,
      cause: 'removal',
      title: { es: 'Destitución', en: 'Removed from office' },
      text: {
        es: '{Discipline} lo destituyó y lo inhabilitó para ejercer cargos públicos. Sale del Despacho escoltado y con su nombre en todos los periódicos.',
        en: '{Discipline} removed you from office and barred you from public service. You leave the Office under escort, with your name in every newspaper.',
      },
    };
  }
  if (state.sanction === 'prison') {
    return {
      over: true,
      win: false,
      cause: 'prison',
      title: { es: 'Capturado en el Despacho', en: 'Arrested in the Office' },
      text: {
        es: 'Llegaron agentes con una orden de captura: {prosecutor} tenía pruebas suficientes en el expediente. El periodo termina tras las rejas.',
        en: 'Agents arrived with an arrest warrant: {prosecutor} had enough evidence in the case file. Your term ends behind bars.',
      },
    };
  }
  return null;
}

/** Al terminar el periodo: ¿las pruebas que nadie encontró aparecen después? */
export function lateJustice(state, rng) {
  if (!rng) return false;
  const w = dossierOf(state)
    .filter((e) => !e.closed)
    .reduce((s, e) => s + e.weight, 0);
  return w >= 4 && rng.chance(Math.min(0.85, w * 0.1 * corruptionScale(state)));
}
