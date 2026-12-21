// Ventana de Hacienda: comparador de créditos y créditos vigentes.
import { debtIndicators, quoteAll, usuryRate, bankingRate } from './banking.js';
import { TERM_OPTIONS } from './data/banks.js';
import { prepayCost } from './game.js';
import { money, esc } from './format.js';

const pct = (v, d = 1) => `${(v * 100).toFixed(d)}%`;
const SYSTEM = { frances: 'Cuota fija (francés)', aleman: 'Abono constante a capital (alemán)' };

function lightsHTML(ind) {
  const on = (c) => (ind.light === c ? 'on' : '');
  const bar = (label, value, green, red) => {
    const w = Math.min(100, (value / red) * 100);
    const cls = value > red ? 'rojo' : value > green ? 'amarillo' : 'verde';
    return `<div class="ind"><span>${label}</span><div class="ind-bar"><i class="${cls}" style="width:${Number.isFinite(w) ? w : 100}%"></i>
      <b style="left:${(green / red) * 100}%"></b></div><em>${Number.isFinite(value) ? pct(value, 0) : '∞'}</em></div>`;
  };
  return `<div class="semaforo">
    <div class="lights"><i class="rojo ${on('rojo')}"></i><i class="amarillo ${on('amarillo')}"></i><i class="verde ${on('verde')}"></i></div>
    <div class="ind-list">
      <h4>Semáforo de endeudamiento: <span class="tag-${ind.light}">${ind.light.toUpperCase()}</span></h4>
      ${bar('Solvencia (intereses / ahorro operacional)', ind.solvency, 0.4, 0.6)}
      ${bar('Sostenibilidad (deuda / ingresos corrientes)', ind.sustainability, 0.8, 1)}
      <p class="small">Ingresos corrientes anuales: ${money(ind.income)} · Ahorro operacional: ${money(ind.savings)} · Deuda: ${money(ind.debt)}</p>
    </div></div>`;
}

function offerCard(q, badges, confirmId) {
  if (!q.available) {
    return `<article class="offer off"><header><b>${esc(q.bank.name)}</b><small>${q.type.kind}</small></header>
      <p class="reason">✕ ${q.reason}</p><p class="pitch">${q.type.pitch}</p></article>`;
  }
  const warn = [];
  if (q.partial) warn.push(`Solo le aprueba ${money(q.approved)} de los ${money(q.requested)} que pidió.`);
  if (q.surcharge) warn.push(`Recargo de ${q.surcharge} puntos porque el crédito deja el semáforo en amarillo.`);
  if (q.cappedByUsury) warn.push('La tasa quedó topada justo debajo de la usura.');
  if (q.scandal) warn.push('Riesgo de escándalo de prensa mientras el crédito esté vivo.');
  if (q.lightAfter !== 'verde' && !q.surcharge) warn.push(`Después de este crédito el semáforo queda en ${q.lightAfter.toUpperCase()}.`);
  const payment =
    q.grace > 0
      ? `${money(q.firstPayment)} <small>los primeros ${q.grace} meses (solo intereses), luego ${money(q.maxPayment)}</small>`
      : q.system === 'aleman'
        ? `${money(q.firstPayment)} <small>bajando hasta ${money(q.lastPayment)}</small>`
        : money(q.firstPayment);
  const rows = q.schedule
    .map((r) => `<tr><td>${r.n}</td><td>${money(r.payment)}</td><td>${money(r.interest)}</td><td>${money(r.capital)}</td><td>${money(r.balance)}</td></tr>`)
    .join('');
  const confirming = confirmId === q.bank.id;
  return `<article class="offer ${badges.length ? 'featured' : ''}" data-bank="${q.bank.id}">
    <header><b>${esc(q.bank.name)}</b><small>${q.type.kind}</small>
      <div class="badges">${badges.map((b) => `<span class="badge">${b}</span>`).join('')}</div></header>
    <dl>
      <dt>Monto aprobado</dt><dd><b>${money(q.approved)}</b></dd>
      <dt>Tasa</dt><dd><b>${q.rateEA.toFixed(2)}% E.A.</b> <small>(${q.rateMV.toFixed(2)}% mes vencido)</small></dd>
      <dt>Plazo</dt><dd>${q.term} meses${q.grace ? ` · ${q.grace} de gracia a capital` : ''}</dd>
      <dt>Sistema</dt><dd>${SYSTEM[q.system]}</dd>
      <dt>Cuota mensual</dt><dd>${payment}</dd>
      <dt>Comisión</dt><dd>${q.fee ? money(q.fee) : 'Sin comisión'}</dd>
      <dt>Le llega a caja</dt><dd><b>${money(q.net)}</b> ${q.disburse === 'now' ? 'hoy' : 'al cierre del mes'}</dd>
      <dt>Intereses totales</dt><dd>${money(q.totalInterest)}</dd>
      <dt>Costo total del crédito</dt><dd><b>${money(q.totalCost)}</b></dd>
      <dt>Prepago</dt><dd>${q.prepay ? `Penalidad del ${pct(q.prepay, 0)} del saldo` : 'Sin penalidad'}</dd>
    </dl>
    ${warn.length ? `<ul class="warn">${warn.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}
    <p class="pitch">${q.type.pitch}</p>
    <details><summary>Ver tabla de amortización</summary>
      <div class="amort"><table><thead><tr><th>#</th><th>Cuota</th><th>Interés</th><th>Capital</th><th>Saldo</th></tr></thead><tbody>${rows}</tbody></table></div></details>
    <div class="offer-actions">
      ${confirming
        ? `<button class="btn-sign" data-take="${q.bank.id}">Firmar el pagaré</button><button class="btn" data-cancel-take>Cancelar</button>`
        : `<button class="btn" data-ask="${q.bank.id}">Solicitar este crédito</button>`}
    </div>
  </article>`;
}

function loansHTML(state) {
  if (!state.loans.length) return '<p class="muted">El municipio no tiene créditos vigentes.</p>';
  return `<table class="loans"><thead><tr><th>Banco</th><th>Saldo</th><th>Tasa</th><th>Cuotas</th><th>Estado</th><th></th></tr></thead><tbody>
    ${state.loans
      .map(
        (l) => `<tr><td>${esc(l.bankName)}</td><td>${money(l.balance)}</td><td>${l.rateEA.toFixed(2)}%</td>
        <td>${l.monthsPaid}/${l.term}</td><td>${l.status === 'pending' ? 'Desembolso al cierre' : l.monthsPaid < l.grace ? 'En gracia' : 'Al día'}</td>
        <td>${l.status === 'active' ? `<button class="btn small" data-prepay="${l.id}">Prepagar ${money(prepayCost(l))}</button>` : ''}</td></tr>`,
      )
      .join('')}</tbody></table>`;
}

/** form: { amount, term }, confirmId: banco esperando confirmación */
export function bankHTML(state, form, confirmId = null) {
  const ind = debtIndicators(state);
  // Disponibles primero, de la tasa más baja a la más alta (comparar costo total
  // entre plazos distintos engaña: el crédito corto siempre "cuesta" menos).
  const offers = quoteAll(state, form.amount, form.term).sort((a, b) =>
    a.available === b.available ? (a.rateEA ?? 0) - (b.rateEA ?? 0) : a.available ? -1 : 1,
  );
  const avail = offers.filter((q) => q.available);
  const best = (f) => (avail.length > 1 ? avail.reduce((a, b) => (f(b) < f(a) ? b : a)) : null);
  const cheapestRate = best((q) => q.rateEA);
  const lowest = best((q) => q.maxPayment);
  const top = Math.max(0, ...avail.map((q) => q.approved));
  const mostMoney = avail.filter((q) => q.approved === top).length === 1 && avail.some((q) => q.partial) ? best((q) => -q.approved) : null;
  const cards = offers
    .map((q) => {
      const badges = [];
      if (q === cheapestRate) badges.push('Tasa más baja');
      if (q === lowest) badges.push('Cuota más baja');
      if (q === mostMoney) badges.push('Presta más');
      return offerCard(q, badges, confirmId);
    })
    .join('');

  return `<div class="bank">
    <header class="bank-head">
      <div><small>Secretaría de Hacienda</small><h2>Oficina de Crédito Público</h2></div>
      <div class="rates"><span>IBR (referencia): <b>${state.ibr.toFixed(2)}% E.A.</b></span>
        <span>Interés bancario corriente: <b>${bankingRate(state).toFixed(1)}%</b></span>
        <span>Tasa de usura: <b>${usuryRate(state).toFixed(1)}%</b></span></div>
      <button class="close-x" data-close aria-label="Cerrar">✕</button>
    </header>
    ${lightsHTML(ind)}
    <form class="bank-form" autocomplete="off">
      <label>¿Cuánto necesita? $ <input type="number" inputmode="numeric" name="amount" min="5000" step="5000" value="${form.amount}"></label>
      <div class="presets">${[25000, 50000, 100000, 200000].map((v) => `<button type="button" class="pill" data-amount="${v}">${money(v)}</button>`).join('')}</div>
      <label>Plazo deseado <select name="term">${TERM_OPTIONS.map((t) => `<option value="${t}" ${t === form.term ? 'selected' : ''}>${t} meses</option>`).join('')}</select></label>
      <button class="btn" type="submit">Cotizar</button>
    </form>
    <p class="small">Cada banco ajusta el plazo al más cercano que maneje. Ojo: un plazo más largo baja la cuota pero sube los <b>intereses totales</b>; y lo que importa es la plata que <b>le llega a caja</b>.</p>
    <div class="offers">${cards}</div>
    <section class="my-loans"><h3>Créditos vigentes</h3>${loansHTML(state)}</section>
    <details class="glossary"><summary>¿Cómo leer esto?</summary>
      <dl>
        <dt>E.A. (efectiva anual)</dt><dd>Lo que de verdad cuesta el crédito en un año, con intereses sobre intereses. Es la forma de comparar tasas.</dd>
        <dt>IBR</dt><dd>La tasa de referencia del mercado. Los bancos cobran la IBR más un margen. Se mueve cada mes.</dd>
        <dt>Usura</dt><dd>El tope legal: nadie puede cobrar más. Las financieras suelen quedar justo debajo.</dd>
        <dt>Periodo de gracia</dt><dd>Meses en que solo se pagan intereses, sin abonar a la deuda. Alivia la caja al principio, pero encarece un poco el total.</dd>
        <dt>Cuota fija (francés)</dt><dd>Paga lo mismo todos los meses. Al principio casi todo es interés.</dd>
        <dt>Abono constante (alemán)</dt><dd>Abona lo mismo a la deuda cada mes, así que la cuota empieza alta y va bajando. Se pagan menos intereses en total.</dd>
        <dt>Semáforo</dt><dd>Inspirado en la Ley 358 de 1997: si los intereses se comen más del 40% del ahorro operacional o la deuda supera el 80% de los ingresos, los bancos serios dejan de prestar.</dd>
      </dl></details>
  </div>`;
}
