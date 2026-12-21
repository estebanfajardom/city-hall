// Utilidades de formato compartidas (sin DOM). Los números siguen el idioma del juego,
// salvo que se pase el idioma explícito (textos bilingües generados con bi()).
import { getLang } from './i18n.js';

const NF = {
  es: new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }),
};
const nf = (l) => NF[l || getLang()] || NF.es;

export const num = (n, l) => nf(l).format(n);
export const money = (n, l) => `${n < 0 ? '-' : ''}$${nf(l).format(Math.abs(Math.round(n)))}`;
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
