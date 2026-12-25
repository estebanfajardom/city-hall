// Utilidades de formato compartidas (sin DOM). Los números siguen el idioma del juego,
// salvo que se pase el idioma explícito (textos bilingües generados con bi()).
import { getLang } from './i18n.js';
import { onCountry } from './data/countries.js';

const NF = {
  es: new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }),
};
const nf = (l) => NF[l || getLang()] || NF.es;

export const num = (n, l) => nf(l).format(n);
// v0.6.0: el símbolo de la moneda es el del país de la partida ($, €, S/, R$). El euro va después
// del número en español (8.000 €) y antes en inglés (€8,000).
let CUR = { sym: '$' };
onCountry((c) => (CUR = c.currency));
export const money = (n, l) => {
  const v = nf(l).format(Math.abs(Math.round(n)));
  const sign = n < 0 ? '-' : '';
  return CUR.after && (l || getLang()) !== 'en' ? `${sign}${v} ${CUR.sym}` : `${sign}${CUR.sym}${v}`;
};
export const signedMoney = (n, l) => `${n > 0 ? '+' : ''}${money(n, l)}`;
export const signed = (n, l) => `${n > 0 ? '+' : ''}${nf(l).format(n)}`;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// Texto plano con párrafos separados por línea en blanco -> HTML seguro.
export const paragraphs = (text) =>
  esc(text)
    .split(/\n\n+/)
    .map((p) => `<p>${p}</p>`)
    .join('');
