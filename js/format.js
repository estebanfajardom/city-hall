// Utilidades de formato compartidas (sin DOM).
const nf = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

export const num = (n) => nf.format(n);
export const money = (n) => `${n < 0 ? '-' : ''}$${nf.format(Math.abs(Math.round(n)))}`;
export const signedMoney = (n) => `${n > 0 ? '+' : ''}${money(n)}`;
export const signed = (n) => `${n > 0 ? '+' : ''}${nf.format(n)}`;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// Texto plano con párrafos separados por línea en blanco -> HTML seguro.
export const paragraphs = (text) =>
  esc(text)
    .split(/\n\n+/)
    .map((p) => `<p>${p}</p>`)
    .join('');
