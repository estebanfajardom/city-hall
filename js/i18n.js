// Idioma del juego: español (es) o inglés (en).
//
// Sin diccionarios de claves: la traducción vive junto al texto original.
//   T('Hola', 'Hello')     texto de interfaz en el idioma actual
//   tr(valor)              valor que puede ser string o { es, en } (datos y textos guardados)
//   bi((l) => ...)         crea { es, en } llamando la función con cada idioma. Se usa para los
//                          textos que quedan guardados en la partida (noticias, cartas, notas...),
//                          así cambiar de idioma a mitad de partida también traduce lo ya generado.
//   pick(l, es, en)        como T, pero con el idioma explícito (dentro de bi)
let lang = 'es';

export const LANGS = { es: 'Español', en: 'English' };
export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'es';
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  return lang;
}

export const T = (es, en) => (lang === 'en' ? en : es);
export const pick = (l, es, en) => (l === 'en' ? en : es);

// v0.6.0: los textos de datos pueden traer marcas del país ({council}, {Prosecutor}, $8.000) que
// data/countries.js reemplaza con las instituciones y la moneda de la partida.
let filter = null;
export const setTextFilter = (f) => (filter = f);

export function tr(v, l = lang) {
  if (v == null) return '';
  if (typeof v === 'object' && ('es' in v || 'en' in v)) {
    const s = v[l] ?? v.es ?? '';
    return filter && typeof s === 'string' ? filter(s, l) : s;
  }
  return v;
}

export const bi = (f) => ({ es: f('es'), en: f('en') });

// Idioma sugerido la primera vez: el del navegador (español si no se sabe).
export function defaultLang() {
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  return !nav || nav.toLowerCase().startsWith('es') ? 'es' : 'en';
}
