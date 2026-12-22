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
import { VERSION, AUTHOR } from './version.js';
import { offerFigures, RESCUE_CONDITIONS } from './offers.js';
import { BRIBES, bribePoints, integrityLevel, entityName, dossierOf } from './corruption.js';

const honor = (state) =>
  state.honorific === 'alcaldesa'
    ? { title: T('Señora Alcaldesa', 'Madam Mayor'), office: T('Despacho de la Alcaldesa', "Mayor's Office"), sign: T('PARA FIRMA DE LA ALCALDESA', "FOR THE MAYOR'S SIGNATURE") }
    : { title: T('Señor Alcalde', 'Mr. Mayor'), office: T('Despacho del Alcalde', "Mayor's Office"), sign: T('PARA FIRMA DEL ALCALDE', "FOR THE MAYOR'S SIGNATURE") };

const cityHallOf = (name) => T(`Alcaldía de ${name}`, `City Hall of ${name}`);
const perMonth = () => T('/mes', '/month');
const tPerMonth = () => T('t/mes', 't/month');

// ---------------------------------------------------------------------------
// Efectos de una obra, en filas legibles
// ---------------------------------------------------------------------------
export function effectRows(monthly = {}, onBuild = {}) {
  const rows = [];
  const add = (label, text, good) => rows.push(`<li class="${good ? 'good' : 'bad'}"><span>${label}</span><b>${text}</b></li>`);
  if (monthly.money) add(T('Flujo de caja', 'Cash flow'), `${signedMoney(monthly.money)}${perMonth()}`, monthly.money > 0);
  if (monthly.energy) {
    add(monthly.energy > 0 ? T('Genera energía', 'Generates energy') : T('Consume energía', 'Uses energy'), `${num(Math.abs(monthly.energy))} MW`, monthly.energy > 0);
  }
  if (monthly.wasteCap) add(T('Capacidad para basura', 'Waste capacity'), `+${num(monthly.wasteCap)} ${tPerMonth()}`, true);
  if (monthly.waste) add(T('Genera basura', 'Generates waste'), `${num(monthly.waste)} ${tPerMonth()}`, false);
  if (monthly.pollution) add(T('Contaminación', 'Pollution'), signed(monthly.pollution), monthly.pollution < 0);
  if (monthly.approval) add(T('Satisfacción ciudadana', 'Public satisfaction'), signed(monthly.approval), monthly.approval > 0);
  if (monthly.growth) add(T('Crecimiento poblacional', 'Population growth'), `+${(monthly.growth * 100).toFixed(1)}%${perMonth()}`, true);
  if (onBuild.pop) add(T('Nuevos habitantes', 'New residents'), `+${num(onBuild.pop)}`, true);
  if (onBuild.approval) add(T('Reacción al anunciarla', 'Reaction to the announcement'), signed(onBuild.approval), onBuild.approval > 0);
  return rows.join('');
}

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
        <div class="lh-sub">NIT 900.${String(s.logo).padStart(3, '0')}.${(s.logo * 7) % 1000}-${s.logo % 9} · ${T('Ingeniería y construcción', 'Engineering and construction')}</div></div></header>`;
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
        <div class="lh-dept">${T('República<br>Departamento<br>del Litoral', 'Republic<br>Department<br>of the Coast')}</div></header>`;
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

function salutation(state) {
  const h = honor(state);
  return `<p class="to">${h.title}<br>${esc(state.cityName)}<br>${T('E. S. D.', 'City Hall')}</p>`;
}

const subject = (text) => `<p class="subject"><b>${T('Asunto:', 'Subject:')}</b> ${text}</p>`;
const consequences = (p) =>
  `<div class="consequences"><div><h5>${T('Si se aprueba', 'If approved')}</h5><p>${tr(p.approveText)}</p></div><div><h5>${T('Si se rechaza', 'If rejected')}</h5><p>${tr(p.rejectText)}</p></div></div>`;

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
    `${dateLine(doc, state, T('Ciudad', 'City'))}
    ${salutation(state)}
    ${subject(T('Solicitud de licencia de construcción', 'Building permit application'))}
    <p>${T(
      `Por medio de la presente, ${esc(tr(doc.from))} solicita licencia para adelantar la siguiente obra en jurisdicción del municipio:`,
      `${esc(tr(doc.from))} hereby applies for a permit to carry out the following project within the town's jurisdiction:`,
    )}</p>
    <dl class="fields">
      <dt>${T('Obra', 'Project')}</dt><dd>${def.icon} <b>${tr(def.name)}</b></dd>
      <dt>${T('Ubicación', 'Location')}</dt><dd><span class="sector-tag">${T('Sector', 'Sector')} ${sectorName(doc.x, doc.y)}</span>${doc.relocated ? ` <em>${T('(reubicada)', '(relocated)')}</em>` : ''}</dd>
      <dt>${T('Estudio de suelos', 'Soil study')}</dt><dd>${soil}</dd>
      <dt>${T('Presupuesto', 'Budget')}</dt><dd><b>${money(doc.cost)}</b>${doc.round > 1 ? ` <em>${T('(renegociado)', '(renegotiated)')}</em>` : ''}</dd>
    </dl>
    <p class="desc">${tr(def.desc)}</p>
    <h4>${T('Ficha técnica (en condiciones ideales)', 'Technical sheet (under ideal conditions)')}</h4>
    <ul class="effects">${effectRows(def.monthly, def.onBuild)}</ul>
    ${doc.note ? `<p class="note-typed">${esc(tr(doc.note))}</p>` : ''}
    ${signature(doc, state)}
    <div class="postit">${tr(def.hint)}<span>— ${T('Asesor técnico', 'Technical advisor')}</span></div>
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
      ? T(`Hoy generamos ${bal.wasteGen} t/mes de basura y podemos disponer de ${bal.wasteCap} t/mes.`, `We currently generate ${bal.wasteGen} t/month of waste and can dispose of ${bal.wasteCap} t/month.`)
      : T(`Hoy producimos ${bal.energyProd} MW y consumimos ${bal.energyDemand} MW.`, `We currently produce ${bal.energyProd} MW and consume ${bal.energyDemand} MW.`);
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
    `${dateLine(doc, state, n.name)}
    ${salutation(state)}
    ${subject(tr(k.title))}
    ${roundNote}
    <p>${T('Reciba un cordial saludo.', 'Warm regards.')} ${k.text(n.name, doc.amount, money(doc.price), getLang())}</p>
    <dl class="fields">
      <dt>${T('Cantidad', 'Quantity')}</dt><dd>${doc.amount} ${tr(k.unit)}</dd>
      <dt>${T('Precio', 'Price')}</dt><dd>${money(doc.price)} ${T('por', 'per')} ${unit}</dd>
      <dt>${T('Total mensual', 'Monthly total')}</dt><dd class="${total >= 0 ? 'good' : 'bad'}"><b>${signedMoney(total)}</b> ${T('para nuestras arcas', 'for our coffers')}</dd>
      <dt>${T('Duración', 'Duration')}</dt><dd>${T(`${doc.months} meses (valor total ${signedMoney(total * doc.months)})`, `${doc.months} months (total value ${signedMoney(total * doc.months)})`)}</dd>
    </dl>
    ${signature(doc, state)}
    <div class="memo"><b>${T('Nota del Despacho', 'Note from the Office')}</b>${situation} ${T(`Relación con ${n.name}`, `Relations with ${n.name}`)}: <b>${relationLabel(state.relations[doc.city])}</b>.</div>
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
      <p class="subject">${tr(p.title).replace(/^(Petición|Petition): /, '')}</p>
      <p>${tr(p.body)}</p>
      <p>${T('Firmamos los vecinos,', 'Signed by your neighbors,')}</p>
      <div class="hand-sigs"><span>${esc(doc.signer.name)}</span><span>${T(`y ${doc.signatures} firmas más`, `and ${doc.signatures} more signatures`)}</span></div>
      <p class="from-hand">${esc(tr(doc.from))}</p>
      <div class="memo memo-typed"><b>${T('Concepto de la Secretaría', "Secretary's assessment")}</b>
        ${consequences(p)}</div>`,
      'petition',
    );
  }
  return docShell(
    doc,
    state,
    `<h2 class="doc-title">${doc.ours ? T('Memorando', 'Memorandum') : T('Comunicación oficial', 'Official communication')}</h2>
    <dl class="memo-head">
      <dt>${T('Para:', 'To:')}</dt><dd>${h.office}</dd>
      <dt>${T('De:', 'From:')}</dt><dd>${esc(tr(doc.from))}</dd>
      <dt>${T('Fecha:', 'Date:')}</dt><dd>${gameDate(state, doc.month, doc.day)}</dd>
      <dt>${T('Asunto:', 'Subject:')}</dt><dd><b>${tr(p.title)}</b></dd>
    </dl>
    <p>${tr(p.body)}</p>
    ${consequences(p)}
    ${signature(doc, state)}`,
  );
}

function letterDoc(doc, state) {
  return docShell(
    doc,
    state,
    `${doc.ours ? '' : dateLine(doc, state, sender(doc, state).city || T('Ciudad', 'City'))}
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
          `La tasa indicada es promocional y rige durante las primeras ${doc.stepUp.after} cuotas. A partir de la cuota ${doc.stepUp.after + 1}, la tasa será la IBR vigente más ${doc.stepUp.jump.toFixed(1)} puntos, sin superar la usura.`,
          `The rate shown is promotional and applies to the first ${doc.stepUp.after} payments. From payment ${doc.stepUp.after + 1} on, the rate becomes the current IBR plus ${doc.stepUp.jump.toFixed(1)} points, up to the usury limit.`,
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
    ${salutation(state)}
    ${subject(T('Crédito preaprobado para su municipio', 'Pre-approved loan for your town'))}
    <p>${T(
      `Nos complace informarle que ${esc(state.cityName)} tiene un crédito <b>preaprobado</b> con nuestra entidad. Sin filas, sin trámites y con las mejores condiciones del mercado:`,
      `We are pleased to inform you that ${esc(state.cityName)} has a <b>pre-approved</b> loan with us. No lines, no paperwork and the best terms on the market:`,
    )}</p>
    <div class="offer-hero">
      <div><small>${T('Monto', 'Amount')}</small><b>${money(doc.amount)}</b></div>
      <div><small>${T('Tasa', 'Rate')}</small><b>${doc.rate.toFixed(2)}% ${T('E.A.', 'APR')}</b></div>
      <div><small>${T('Plazo', 'Term')}</small><b>${T(`${doc.term} meses`, `${doc.term} months`)}</b></div>
      <div><small>${T('Cuota mensual', 'Monthly payment')}</small><b>${money(f.payment)}</b></div>
    </div>
    <p>${T(
      'Para aceptarlo basta con su firma (sello APROBADO): el desembolso es ágil. Si no le interesa, rechácelo y no lo volveremos a molestar este mes.',
      "To accept, your signature is all it takes (APPROVED stamp): disbursement is quick. If you're not interested, reject it and we won't bother you again this month.",
    )}</p>
    ${signature(doc, state)}
    <section class="fine-print"><h5>${T('Condiciones generales del crédito', 'General loan terms')}</h5><ol>${items}</ol></section>`,
  );
}

// Plan de salvamento del Ministerio (v0.4)
function rescueDoc(doc, state) {
  const conds = doc.conditions.map((c) => `<li>${RESCUE_CONDITIONS[c.key].text(c)}</li>`).join('');
  return docShell(
    doc,
    state,
    `${dateLine(doc, state, T('Bogotá', 'Bogotá'))}
    ${salutation(state)}
    ${subject(T('Plan de salvamento fiscal', 'Fiscal bailout plan'))}
    <p>${T(
      `La Dirección de Apoyo Fiscal revisó las finanzas de ${esc(state.cityName)} y encontró que el municipio está en riesgo de intervención. Para evitarlo, el ${esc(doc.lender)} le ofrece el siguiente crédito:`,
      `The Fiscal Support Office reviewed the finances of ${esc(state.cityName)} and found the town at risk of a state takeover. To prevent it, the ${esc(doc.lender)} offers you the following loan:`,
    )}</p>
    <dl class="fields">
      <dt>${T('Monto', 'Amount')}</dt><dd><b>${money(doc.amount)}</b></dd>
      <dt>${T('Tasa', 'Rate')}</dt><dd><b>${doc.rate.toFixed(2)}% ${T('E.A.', 'APR')}</b> ${T('(compensada)', '(subsidized)')}</dd>
      <dt>${T('Plazo', 'Term')}</dt><dd>${T(`${doc.term} meses, con ${doc.grace} de gracia a capital`, `${doc.term} months, with ${doc.grace} months' grace on principal`)}</dd>
      <dt>${T('Desembolso', 'Disbursement')}</dt><dd>${T('Inmediato, al firmar', 'Immediate, on signing')}</dd>
    </dl>
    <h4>${T('Condiciones de obligatorio cumplimiento', 'Mandatory conditions')}</h4>
    <ol class="conditions">${conds}</ol>
    ${signature(doc, state)}
    <div class="memo memo-typed"><b>${T('Concepto de Hacienda', 'Treasury assessment')}</b>
      <div class="consequences"><div><h5>${T('Si se aprueba', 'If approved')}</h5><p>${T(
        'El dinero llega hoy y las condiciones empiezan a regir. La oposición dirá que la alcaldía quebró: la aprobación baja 4 puntos.',
        'The money arrives today and the conditions take effect. The opposition will say City Hall went bust: approval drops 4 points.',
      )}</p></div><div><h5>${T('Si se rechaza', 'If rejected')}</h5><p>${T(
        'El Ministerio no volverá a ofrecer el plan en unos meses. Si la caja sigue cayendo, la Gobernación intervendrá.',
        "The Ministry won't offer the plan again for a few months. If the treasury keeps falling, the state government will take over.",
      )}</p></div></div></div>`,
  );
}

// Sobre sin remitente (v0.5): nadie firma, nadie radica, nadie sabe nada
function bribeDoc(doc, state) {
  const h = honor(state);
  const lang = getLang();
  const c = doc.contractor !== undefined ? state.contractors[doc.contractor] : null;
  const notes = {
    kickback: () => T(
      `${h.title}:<br><br>Por medio de este sobre, ${esc(c?.name || '')} le hace llegar <b>${money(doc.amount)} en efectivo</b> «para lo que la Alcaldía necesite». No hay factura ni recibo, y no los habrá.<br><br>Solo le pedimos que, cuando llegue nuestra próxima licencia, se acuerde de los amigos.`,
      `${h.title}:<br><br>With this envelope, ${esc(c?.name || '')} sends you <b>${money(doc.amount)} in cash</b> "for whatever City Hall needs". There is no invoice or receipt, and there won't be.<br><br>All we ask is that, when our next permit arrives, you remember your friends.`,
    ),
    council: () => T(
      `${h.title}:<br><br>La bancada mayoritaria del Concejo ha visto con preocupación su gestión. Sin embargo, por <b>${money(doc.amount)}</b> en «auxilios» para nuestros barrios, entregados sin mucho papeleo, podríamos cambiar de opinión… y decirlo en público durante los próximos meses.`,
      `${h.title}:<br><br>The council majority has been watching your administration with concern. However, for <b>${money(doc.amount)}</b> in "grants" for our neighborhoods, handed over without much paperwork, we could change our minds… and say so in public over the coming months.`,
    ),
    press: () => T(
      `${h.title}:<br><br>Las últimas noticias no le han hecho ningún favor. Le escribo como amigo de la casa editorial: por <b>${money(doc.amount)}</b>, la próxima edición de El Heraldo puede hablar de otra cosa, y su imagen saldría mucho mejor librada.`,
      `${h.title}:<br><br>The latest news has done you no favors. I write as a friend of the publisher: for <b>${money(doc.amount)}</b>, the next issue of the Herald could talk about something else, and your image would come out much better.`,
    ),
    banker: () => T(
      `${h.title}:<br><br>Sé que los bancos le están cerrando las puertas. Como gerente de ${esc(doc.bankName)} puedo aprobarle <b>${money(doc.loan)} al ${doc.rate.toFixed(2)}% E.A.</b> a 36 meses, sin pasar por el comité de crédito.<br><br>A cambio, una «comisión de éxito» de ${money(doc.amount)} para mí, que se descuenta del desembolso. Nadie tiene por qué enterarse.`,
      `${h.title}:<br><br>I know the banks are closing their doors on you. As manager of ${esc(doc.bankName)} I can approve <b>${money(doc.loan)} at ${doc.rate.toFixed(2)}% APR</b> over 36 months, without going through the credit committee.<br><br>In exchange, a ${money(doc.amount)} "success fee" for me, deducted from the disbursement. Nobody needs to find out.`,
    ),
    audit: () => T(
      `${h.title}:<br><br>Trabajo en ${entityName(doc.entity, lang)}. Su expediente pasa por mi escritorio. Por <b>${money(doc.amount)}</b>, ese expediente se puede extraviar y la investigación quedaría archivada.<br><br>Piénselo rápido.`,
      `${h.title}:<br><br>I work at ${entityName(doc.entity, lang)}. Your case file goes across my desk. For <b>${money(doc.amount)}</b>, that file could get lost and the investigation would be closed.<br><br>Think fast.`,
    ),
  };
  const def = BRIBES[doc.bribe];
  return docShell(
    doc,
    state,
    `<p class="confidential">${T('Personal y confidencial', 'Personal and confidential')}</p>
    <div class="bribe-note">${notes[doc.bribe]()}</div>
    <p class="bribe-sign">${doc.style === 'hand' ? T('Un amigo', 'A friend') : '—'}</p>
    <div class="memo memo-typed"><b>${T('Nota de la secretaría privada', 'Note from the private office')}</b>${T(
      `Esto llegó sin remitente y sin radicar. Aceptarlo es un delito: sube su medidor de corrupción ${bribePoints(state, doc.bribe)} puntos y deja una prueba en un expediente que nunca se borra. Si la Contraloría, la Procuraduría o la Fiscalía la encuentran, habrá consecuencias. Si lo rechaza, lo denunciamos.`,
      `This arrived with no sender and no filing number. Accepting it is a crime: it raises your corruption meter by ${bribePoints(state, doc.bribe)} points and leaves evidence in a case file that is never erased. If the Comptroller, the Inspector General or the prosecutors find it, there will be consequences. If you reject it, we report it.`,
    )}</div>`,
    'bribe',
  );
}

export function renderDoc(doc, state, counterOpen) {
  switch (doc.kind) {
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
  const items = report.news.map((n) => `<li class="${n.tone}">${esc(tr(n.text))}</li>`).join('');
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
      <div class="np-meta"><span>${T('Edición N.º', 'Issue No.')} ${report.month}</span><span>${gameDate(state, report.month, 28)}</span><span>${T('Precio', 'Price')}: $500</span></div>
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

export function setupHTML(saved, defaults) {
  const diffs = Object.entries(DIFFICULTIES)
    .map(
      ([k, d]) => `<label class="choice ${k === defaults.difficulty ? 'on' : ''}">
        <input type="radio" name="difficulty" value="${k}" ${k === defaults.difficulty ? 'checked' : ''}>
        <b>${tr(d.label)}</b><small>${tr(d.desc)}</small><em>${T('Meta', 'Target')}: ${d.electionTarget}% · ${T('Caja', 'Cash')}: ${money(d.money)}</em></label>`,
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
        <div class="field-col"><span class="field-label">${T('Trato', 'Title')}</span>
          <div class="pills">
            <label class="pill ${defaults.honorific === 'alcalde' ? 'on' : ''}"><input type="radio" name="honorific" value="alcalde" ${defaults.honorific === 'alcalde' ? 'checked' : ''}><b>${T('Señor Alcalde', 'Mr. Mayor')}</b></label>
            <label class="pill ${defaults.honorific === 'alcaldesa' ? 'on' : ''}"><input type="radio" name="honorific" value="alcaldesa" ${defaults.honorific === 'alcaldesa' ? 'checked' : ''}><b>${T('Señora Alcaldesa', 'Madam Mayor')}</b></label>
          </div></div>
      </div>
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
    <div class="title-actions">
      <button class="btn-sign" data-close>${T('Volver al despacho', 'Back to the office')}</button>
      <button class="btn" data-news>📰 ${T('Novedades', "What's new")}</button>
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
export function gazetteHTML(entries, { mode = 'browse', saved = null, confirming = false } = {}) {
  const latest = entries[0];
  const editions = entries
    .map(
      (e, i) => `<section class="gz-edition ${i ? 'older' : ''}">
        <h2 class="gz-title"><span>v${e.version}</span> ${esc(tr(e.title))}</h2>
        <p class="gz-lead">${esc(tr(e.lead))}</p>
        <ul class="gz-items">${e.items
          .map((it) => `<li><span class="gz-icon">${it.icon}</span><div><b>${esc(tr(it.title))}</b><p>${esc(tr(it.text))}</p></div></li>`)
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
          `Puede seguir en ${esc(saved.cityName)} con esta versión: le llegarán las ofertas de crédito, el plan de salvamento y los movimientos del mercado, pero sus bancos conservan las condiciones de siempre. Para estrenar todo, empiece una gestión nueva.`,
          `You can keep playing in ${esc(saved.cityName)} with this version: you'll get the loan offers, the bailout plan and the market moves, but your banks keep their usual terms. To try everything, start a new term.`,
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
    ${editions}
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

export function endingHTML(state) {
  const s = state.status;
  return `<div class="title-card ending ${s.win ? 'win' : 'lose'}">
    <div class="title-seal">${s.win ? '★' : '✕'}</div>
    <h2>${esc(tr(s.title))}</h2>
    <p>${esc(tr(s.text))}</p>
    <dl class="summary">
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
