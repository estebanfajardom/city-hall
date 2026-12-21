import { getLang } from '../i18n.js';

// Municipios vecinos por arquetipo. El nombre, el alcalde y el escudo de cada uno se sortean
// al crear la partida (ver generateNeighbors en game.js) y quedan en state.neighbors[id].
// desc es { es, en }.
// `trades` = qué tipo de convenios proponen, desde NUESTRO punto de vista.
export const NEIGHBOR_TYPES = {
  puerto: {
    desc: {
      es: 'Puerto industrial: produce más basura de la que puede enterrar y siempre necesita energía.',
      en: 'Industrial port: makes more garbage than it can bury and always needs energy.',
    },
    features: { coastal: true, river: false, mountains: false, mineral: true, fertile: false, forest: false },
    trades: ['importar_basura', 'vender_energia'],
  },
  sierra: {
    desc: { es: 'Pueblo de montaña con represa propia y cañadas de sobra.', en: 'Mountain town with its own dam and plenty of ravines.' },
    features: { coastal: false, river: true, mountains: true, mineral: true, fertile: false, forest: true },
    trades: ['exportar_basura', 'comprar_energia'],
  },
  valle: {
    desc: { es: 'Comarca agrícola que crece rápido.', en: 'Fast-growing farming district.' },
    features: { coastal: false, river: true, mountains: false, mineral: false, fertile: true, forest: false },
    trades: ['importar_basura', 'vender_energia', 'exportar_basura'],
  },
};

// weReceive: true = ellos nos pagan a nosotros; false = nosotros les pagamos.
// Textos: title es { es, en }; text(c, a, p, l) y short(a, l) reciben el idioma (por defecto el actual).
export const TRADE_KINDS = {
  importar_basura: {
    resource: 'waste',
    unit: { es: 't/mes', en: 't/month' },
    unitShort: { es: 'tonelada', en: 'ton' },
    base: 230,
    weReceive: true,
    title: { es: 'Propuesta de convenio: recibir residuos', en: 'Agreement proposal: take in waste' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} asks to send ${a} tons of solid waste a month to our territory for final disposal. In return, it would pay ${p} per ton.`
        : `El municipio de ${c} solicita enviar ${a} toneladas mensuales de residuos sólidos a nuestro territorio para su disposición final. A cambio, pagaría ${p} por tonelada.`,
    short: (a, l = getLang()) => (l === 'en' ? `We take ${a} t of garbage` : `Recibimos ${a} t de basura`),
  },
  exportar_basura: {
    resource: 'waste',
    unit: { es: 't/mes', en: 't/month' },
    unitShort: { es: 'tonelada', en: 'ton' },
    base: 260,
    weReceive: false,
    title: { es: 'Propuesta de convenio: enviar nuestros residuos', en: 'Agreement proposal: send out our waste' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} offers to take ${a} tons of our waste a month in its landfills. It would charge ${p} per ton.`
        : `El municipio de ${c} ofrece recibir ${a} toneladas mensuales de nuestros residuos en sus rellenos. Cobraría ${p} por tonelada.`,
    short: (a, l = getLang()) => (l === 'en' ? `We send ${a} t of garbage` : `Enviamos ${a} t de basura`),
  },
  vender_energia: {
    resource: 'energy',
    unit: { es: 'MW', en: 'MW' },
    unitShort: { es: 'MW', en: 'MW' },
    base: 300,
    weReceive: true,
    title: { es: 'Solicitud de compra de energía', en: 'Request to buy energy' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} asks to buy ${a} MW of electricity from us. It would pay ${p} per MW each month.`
        : `El municipio de ${c} solicita comprarnos ${a} MW de energía eléctrica. Pagaría ${p} por MW cada mes.`,
    short: (a, l = getLang()) => (l === 'en' ? `We sell ${a} MW` : `Vendemos ${a} MW`),
  },
  comprar_energia: {
    resource: 'energy',
    unit: { es: 'MW', en: 'MW' },
    unitShort: { es: 'MW', en: 'MW' },
    base: 340,
    weReceive: false,
    title: { es: 'Oferta de venta de energía', en: 'Offer to sell energy' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} offers to sell us ${a} MW of its surplus electricity at ${p} per MW each month.`
        : `El municipio de ${c} ofrece vendernos ${a} MW de su excedente eléctrico a ${p} por MW cada mes.`,
    short: (a, l = getLang()) => (l === 'en' ? `We buy ${a} MW` : `Compramos ${a} MW`),
  },
};

export const relationLabel = (v, l = getLang()) =>
  l === 'en'
    ? v < 25 ? 'Hostile' : v < 45 ? 'Tense' : v < 65 ? 'Cordial' : 'Allied'
    : v < 25 ? 'Hostil' : v < 45 ? 'Tensa' : v < 65 ? 'Cordial' : 'Aliada';
