// Ventana de Hacienda: comparador de créditos y créditos vigentes.
import { debtIndicators, quoteAll, usuryRate, bankingRate, lightName } from './banking.js';
import { TERM_OPTIONS } from './data/banks.js';
import { loanStep } from './finance.js';
import { prepayCost } from './game.js';
import { money, esc } from './format.js';
import { T, tr } from './i18n.js';

const pct = (v, d = 1) => `${(v * 100).toFixed(d)}%`;
const SYSTEM = () => ({
  frances: T('Cuota fija (francés)', 'Fixed payment (French)'),
  aleman: T('Abono constante a capital (alemán)', 'Constant principal (German)'),
});
const months = (n) => T(`${n} meses`, `${n} months`);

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
      <h4>${T('Semáforo de endeudamiento', 'Debt traffic light')}: <span class="tag-${ind.light}">${lightName(ind.light)}</span></h4>
      ${bar(T('Solvencia (intereses / ahorro operacional)', 'Solvency (interest / operating savings)'), ind.solvency, 0.4, 0.6)}
      ${bar(T('Sostenibilidad (deuda / ingresos corrientes)', 'Sustainability (debt / current revenue)'), ind.sustainability, 0.8, 1)}
      <p class="small">${T('Ingresos corrientes anuales', 'Annual current revenue')}: ${money(ind.income)} · ${T('Ahorro operacional', 'Operating savings')}: ${money(ind.savings)} · ${T('Deuda', 'Debt')}: ${money(ind.debt)}</p>
    </div></div>`;
}

function offerCard(q, badges, confirmId) {
  if (!q.available) {
    return `<article class="offer off"><header><b>${esc(q.bank.name)}</b><small>${tr(q.type.kind)}</small></header>
      <p class="reason">✕ ${tr(q.reason)}</p><p class="pitch">${tr(q.type.pitch)}</p></article>`;
  }
  const warn = [];
  if (q.partial) warn.push(T(`Solo le aprueba ${money(q.approved)} de los ${money(q.requested)} que pidió.`, `It only approves ${money(q.approved)} of the ${money(q.requested)} you asked for.`));
  if (q.surcharge) warn.push(T(`Recargo de ${q.surcharge} puntos porque el crédito deja el semáforo en amarillo.`, `${q.surcharge}-point surcharge because the loan turns the traffic light yellow.`));
  if (q.concentration) {
    warn.push(
      T(
        `Ya le debe ${money(q.owed)} a este banco (presta hasta ${money(q.limit)} en total): cobra 1 punto más por concentración.`,
        `You already owe this bank ${money(q.owed)} (it lends up to ${money(q.limit)} in total): it charges 1 extra point for concentration.`,
      ),
    );
  }
  if (q.mood?.kind === 'tight') {
    warn.push(T(`Endureció sus condiciones: +${q.mood.delta.toFixed(1)} puntos por ${q.mood.months} mes(es) más.`, `It tightened its terms: +${q.mood.delta.toFixed(1)} points for ${q.mood.months} more month(s).`));
  }
  if (q.cappedByUsury) warn.push(T('La tasa quedó topada justo debajo de la usura.', 'The rate was capped just below the usury limit.'));
  if (q.scandal) warn.push(T('Riesgo de escándalo de prensa mientras el crédito esté vivo.', 'Risk of a press scandal while the loan is outstanding.'));
  if (q.lightAfter !== 'verde' && !q.surcharge) {
    warn.push(T(`Después de este crédito el semáforo queda en ${lightName(q.lightAfter)}.`, `After this loan the traffic light turns ${lightName(q.lightAfter)}.`));
  }
  const payment =
    q.grace > 0
      ? `${money(q.firstPayment)} <small>${T(`los primeros ${q.grace} meses (solo intereses), luego ${money(q.maxPayment)}`, `for the first ${q.grace} months (interest only), then ${money(q.maxPayment)}`)}</small>`
      : q.system === 'aleman'
        ? `${money(q.firstPayment)} <small>${T(`bajando hasta ${money(q.lastPayment)}`, `going down to ${money(q.lastPayment)}`)}</small>`
        : money(q.firstPayment);
  const rows = q.schedule
    .map((r) => `<tr><td>${r.n}</td><td>${money(r.payment)}</td><td>${money(r.interest)}</td><td>${money(r.capital)}</td><td>${money(r.balance)}</td></tr>`)
    .join('');
  const confirming = confirmId === q.bank.id;
  return `<article class="offer ${badges.length ? 'featured' : ''}" data-bank="${q.bank.id}">
    <header><b>${esc(q.bank.name)}</b><small>${tr(q.type.kind)}</small>
      <div class="badges">${badges.map((b) => `<span class="badge">${b}</span>`).join('')}${
        q.mood?.kind === 'promo' ? `<span class="badge promo">${T(`Campaña: ${q.mood.delta.toFixed(1)} pts · ${q.mood.months} m`, `Campaign: ${q.mood.delta.toFixed(1)} pts · ${q.mood.months} mo`)}</span>` : ''
      }</div></header>
    <dl>
      <dt>${T('Monto aprobado', 'Approved amount')}</dt><dd><b>${money(q.approved)}</b></dd>
      <dt>${T('Tasa', 'Rate')}</dt><dd><b>${q.rateEA.toFixed(2)}% ${T('E.A.', 'APR')}</b> <small>(${q.rateMV.toFixed(2)}% ${T('mes vencido', 'monthly')})</small></dd>
      <dt>${T('Plazo', 'Term')}</dt><dd>${months(q.term)}${q.grace ? T(` · ${q.grace} de gracia a capital`, ` · ${q.grace} months' grace on principal`) : ''}</dd>
      <dt>${T('Sistema', 'System')}</dt><dd>${SYSTEM()[q.system]}</dd>
      <dt>${T('Cuota mensual', 'Monthly payment')}</dt><dd>${payment}</dd>
      <dt>${T('Comisión', 'Fee')}</dt><dd>${q.fee ? money(q.fee) : T('Sin comisión', 'No fee')}</dd>
      <dt>${T('Le llega a caja', 'Cash you receive')}</dt><dd><b>${money(q.net)}</b> ${q.disburse === 'now' ? T('hoy', 'today') : T('al cierre del mes', "at month's end")}</dd>
      <dt>${T('Intereses totales', 'Total interest')}</dt><dd>${money(q.totalInterest)}</dd>
      <dt>${T('Costo total del crédito', 'Total cost of the loan')}</dt><dd><b>${money(q.totalCost)}</b></dd>
      <dt>${T('Prepago', 'Prepayment')}</dt><dd>${q.prepay ? T(`Penalidad del ${pct(q.prepay, 0)} del saldo`, `${pct(q.prepay, 0)} penalty on the balance`) : T('Sin penalidad', 'No penalty')}</dd>
    </dl>
    ${warn.length ? `<ul class="warn">${warn.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}
    <p class="pitch">${tr(q.type.pitch)}</p>
    <details><summary>${T('Ver tabla de amortización', 'See amortization table')}</summary>
      <div class="amort"><table><thead><tr><th>#</th><th>${T('Cuota', 'Payment')}</th><th>${T('Interés', 'Interest')}</th><th>${T('Capital', 'Principal')}</th><th>${T('Saldo', 'Balance')}</th></tr></thead><tbody>${rows}</tbody></table></div></details>
    <div class="offer-actions">
      ${confirming
        ? `<button class="btn-sign" data-take="${q.bank.id}">${T('Firmar el pagaré', 'Sign the promissory note')}</button><button class="btn" data-cancel-take>${T('Cancelar', 'Cancel')}</button>`
        : `<button class="btn" data-ask="${q.bank.id}">${T('Solicitar este crédito', 'Apply for this loan')}</button>`}
    </div>
  </article>`;
}

function loansHTML(state) {
  if (!state.loans.length) return `<p class="muted">${T('El municipio no tiene créditos vigentes.', 'The town has no outstanding loans.')}</p>`;
  const status = (l) => {
    if (l.status === 'pending') return l.waits > 1 ? T('Desembolso «en verificación»', 'Disbursement "under review"') : T('Desembolso al cierre', "Disbursed at month's end");
    const notes = [];
    if (l.balloon) notes.push(T(`cuota globo en el mes ${l.term}`, `balloon payment at month ${l.term}`));
    else if (l.monthsPaid < l.grace) notes.push(T(`en gracia: solo intereses hasta la cuota ${l.grace}`, `grace period: interest only until payment ${l.grace}`));
    if (l.stepUp) notes.push(T(`tasa promocional hasta la cuota ${l.stepUp.after}`, `promo rate until payment ${l.stepUp.after}`));
    if (l.accel) notes.push(T('cláusula aceleratoria', 'acceleration clause'));
    const text = notes.length ? notes.join(' · ') : T('al día', 'up to date');
    return text[0].toUpperCase() + text.slice(1);
  };
  // Una jugadora creyó que tenía que pagar las cuotas a mano (el saldo no bajaba en los meses de
  // gracia y solo se veía el botón de prepagar): se muestra la cuota y se aclara que se descuenta sola.
  const due = (l) => {
    if (l.status !== 'active') return '—';
    const { interest, capital } = loanStep(l);
    return money(Math.round(interest + capital));
  };
  return `<p class="muted loans-note">${T(
    'Las cuotas se descuentan solas de la tesorería al cerrar cada mes. Prepagar es opcional: salda todo el crédito de una vez.',
    'Payments come out of the treasury automatically when each month closes. Prepaying is optional: it settles the whole loan at once.',
  )}</p>
  <table class="loans"><thead><tr><th>${T('Banco', 'Bank')}</th><th>${T('Saldo', 'Balance')}</th><th>${T('Cuota del mes', 'This month')}</th><th>${T('Tasa', 'Rate')}</th><th>${T('Cuotas', 'Payments')}</th><th>${T('Estado', 'Status')}</th><th></th></tr></thead><tbody>
    ${state.loans
      .map(
        (l) => `<tr><td>${esc(l.bankName)}</td><td data-label="${T('Saldo', 'Balance')}">${money(l.balance)}</td><td data-label="${T('Cuota del mes', 'This month')}">${due(l)}</td><td data-label="${T('Tasa', 'Rate')}">${l.rateEA.toFixed(2)}%</td>
        <td data-label="${T('Cuotas', 'Payments')}">${l.monthsPaid}/${l.term}</td><td data-label="${T('Estado', 'Status')}">${status(l)}</td>
        <td>${l.status === 'active' ? `<button class="btn small" data-prepay="${l.id}">${T('Prepagar', 'Prepay')} ${money(prepayCost(l))}</button>` : ''}</td></tr>`,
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
      if (q === cheapestRate) badges.push(T('Tasa más baja', 'Lowest rate'));
      if (q === lowest) badges.push(T('Cuota más baja', 'Lowest payment'));
      if (q === mostMoney) badges.push(T('Presta más', 'Lends the most'));
      return offerCard(q, badges, confirmId);
    })
    .join('');

  return `<div class="bank">
    <header class="bank-head">
      <div><small>${T('Secretaría de Hacienda', 'Treasury Department')}</small><h2>${T('Oficina de Crédito Público', 'Public Credit Office')}</h2></div>
      <div class="rates"><span>${T('IBR (referencia)', 'IBR (benchmark)')}: <b>${state.ibr.toFixed(2)}% ${T('E.A.', 'APR')}</b></span>
        <span>${T('Interés bancario corriente', 'Standard bank rate')}: <b>${bankingRate(state).toFixed(1)}%</b></span>
        <span>${T('Tasa de usura', 'Usury limit')}: <b>${usuryRate(state).toFixed(1)}%</b></span></div>
      <button class="close-x" data-close aria-label="${T('Cerrar', 'Close')}">✕</button>
    </header>
    ${lightsHTML(ind)}
    <form class="bank-form" autocomplete="off">
      <label>${T('¿Cuánto necesita?', 'How much do you need?')} $ <input type="number" inputmode="numeric" name="amount" min="5000" step="5000" value="${form.amount}"></label>
      <div class="presets">${[25000, 50000, 100000, 200000].map((v) => `<button type="button" class="pill" data-amount="${v}">${money(v)}</button>`).join('')}</div>
      <label>${T('Plazo deseado', 'Desired term')} <select name="term">${TERM_OPTIONS.map((t) => `<option value="${t}" ${t === form.term ? 'selected' : ''}>${months(t)}</option>`).join('')}</select></label>
      <button class="btn" type="submit">${T('Cotizar', 'Get quotes')}</button>
    </form>
    <p class="small">${T(
      'Cada banco ajusta el plazo al más cercano que maneje. Tenga en cuenta que un plazo más largo baja la cuota pero sube los <b>intereses totales</b>, y que lo que importa es el dinero que <b>le llega a caja</b>.',
      'Each bank adjusts the term to the closest one it offers. Careful: a longer term lowers the payment but raises the <b>total interest</b>; and what matters is the <b>cash you actually receive</b>.',
    )}</p>
    <div class="offers">${cards}</div>
    <section class="my-loans"><h3>${T('Créditos vigentes', 'Outstanding loans')}</h3>${loansHTML(state)}</section>
    <details class="glossary"><summary>${T('¿Cómo leer esto?', 'How do I read this?')}</summary>
      <dl>${T(
        `<dt>E.A. (efectiva anual)</dt><dd>Lo que de verdad cuesta el crédito en un año, con intereses sobre intereses. Es la forma de comparar tasas.</dd>
        <dt>IBR</dt><dd>La tasa de referencia del mercado. Los bancos cobran la IBR más un margen. Se mueve cada mes.</dd>
        <dt>Usura</dt><dd>El tope legal: nadie puede cobrar más. Las financieras suelen quedar justo debajo.</dd>
        <dt>Periodo de gracia</dt><dd>Meses en que solo se pagan intereses, sin abonar a la deuda. Alivia la caja al principio, pero encarece un poco el total.</dd>
        <dt>Cuota fija (francés)</dt><dd>Paga lo mismo todos los meses. Al principio casi todo es interés.</dd>
        <dt>Abono constante (alemán)</dt><dd>Abona lo mismo a la deuda cada mes, así que la cuota empieza alta y va bajando. Se pagan menos intereses en total.</dd>
        <dt>Semáforo</dt><dd>Inspirado en la Ley 358 de 1997: si los intereses consumen más del 40% del ahorro operacional o la deuda supera el 80% de los ingresos, los bancos serios dejan de prestar.</dd>`,
        `<dt>APR (effective annual rate)</dt><dd>What the loan really costs over a year, with interest on interest. It's the way to compare rates.</dd>
        <dt>IBR</dt><dd>The market's benchmark rate. Banks charge the IBR plus a margin. It moves every month.</dd>
        <dt>Usury limit</dt><dd>The legal cap: nobody can charge more. Non-bank lenders tend to sit just below it.</dd>
        <dt>Grace period</dt><dd>Months in which you only pay interest, without paying down the debt. It eases cash flow at first, but makes the total a bit more expensive.</dd>
        <dt>Fixed payment (French)</dt><dd>You pay the same every month. At first, almost all of it is interest.</dd>
        <dt>Constant principal (German)</dt><dd>You pay down the same amount of debt every month, so the payment starts high and goes down. You pay less interest overall.</dd>
        <dt>Traffic light</dt><dd>Inspired by Colombia's Law 358 of 1997: if interest eats up more than 40% of operating savings, or debt exceeds 80% of revenue, serious banks stop lending.</dd>`,
      )}
      </dl></details>
  </div>`;
}
