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
  // v0.6: vecinos según la geografía (data/biomes.js → neighbors)
  llanero: {
    desc: { es: 'Pueblo ganadero de los Llanos: mucha tierra y poca energía.', en: 'Cattle town on the Plains: plenty of land, little energy.' },
    features: { coastal: false, river: true, mountains: false, mineral: false, fertile: true, forest: false },
    trades: ['vender_energia', 'exportar_basura'],
  },
  minero: {
    desc: { es: 'Pueblo minero de la cordillera: sus máquinas gastan mucha energía y no tiene dónde botar la basura.', en: 'Mining town in the mountains: its machines eat up energy and it has nowhere to dump its garbage.' },
    features: { coastal: false, river: true, mountains: true, mineral: true, fertile: false, forest: false },
    trades: ['importar_basura', 'vender_energia'],
  },
  costero: {
    desc: { es: 'Pueblo de pescadores y turistas que cuida su playa.', en: 'Fishing and tourist town that looks after its beach.' },
    features: { coastal: true, river: false, mountains: false, mineral: false, fertile: false, forest: true },
    trades: ['importar_basura', 'vender_energia'],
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
  // v0.6: vender lo que sacamos de la tierra. Pagan bien, pero la obra se agota más rápido.
  // needs: el tipo de obra que tiene que estar funcionando (ver economy.js → recursos).
  vender_madera: {
    resource: 'wood',
    needs: 'aserradero',
    unit: { es: 'cargas/mes', en: 'loads/month' },
    unitShort: { es: 'carga', en: 'load' },
    base: 190,
    weReceive: true,
    title: { es: 'Propuesta de convenio: comprar madera', en: 'Agreement proposal: buying timber' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} wants to buy ${a} loads of timber a month from our sawmill, at ${p} a load. The forest will be cut faster.`
        : `El municipio de ${c} quiere comprarle a nuestro aserradero ${a} cargas de madera al mes, a ${p} la carga. El bosque se talará más rápido.`,
    short: (a, l = getLang()) => (l === 'en' ? `We sell ${a} loads of timber` : `Vendemos ${a} cargas de madera`),
  },
  vender_mineral: {
    resource: 'mineral',
    needs: 'mina',
    unit: { es: 'cargas/mes', en: 'loads/month' },
    unitShort: { es: 'carga', en: 'load' },
    base: 320,
    weReceive: true,
    title: { es: 'Propuesta de convenio: comprar mineral', en: 'Agreement proposal: buying ore' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} wants ${a} loads of ore a month from our mine, at ${p} a load. The seam will run out sooner.`
        : `El municipio de ${c} quiere ${a} cargas de mineral al mes de nuestra mina, a ${p} la carga. La veta se agotará antes.`,
    short: (a, l = getLang()) => (l === 'en' ? `We sell ${a} loads of ore` : `Vendemos ${a} cargas de mineral`),
  },
  vender_crudo: {
    resource: 'oil',
    needs: 'pozo',
    unit: { es: 'barriles/mes', en: 'barrels/month' },
    unitShort: { es: 'barril', en: 'barrel' },
    base: 420,
    weReceive: true,
    title: { es: 'Propuesta de convenio: comprar crudo', en: 'Agreement proposal: buying crude' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} wants ${a} barrels of crude a month from our well, at ${p} a barrel. The well will dry up sooner.`
        : `El municipio de ${c} quiere ${a} barriles de crudo al mes de nuestro pozo, a ${p} el barril. El pozo se secará antes.`,
    short: (a, l = getLang()) => (l === 'en' ? `We sell ${a} barrels` : `Vendemos ${a} barriles`),
  },
  vender_sal: {
    resource: 'salt',
    needs: 'salinas',
    unit: { es: 'cargas/mes', en: 'loads/month' },
    unitShort: { es: 'carga', en: 'load' },
    base: 150,
    weReceive: true,
    title: { es: 'Propuesta de convenio: comprar sal', en: 'Agreement proposal: buying salt' },
    text: (c, a, p, l = getLang()) =>
      l === 'en'
        ? `The town of ${c} wants ${a} loads of salt a month from our salt flats, at ${p} a load.`
        : `El municipio de ${c} quiere ${a} cargas de sal al mes de nuestras salinas, a ${p} la carga.`,
    short: (a, l = getLang()) => (l === 'en' ? `We sell ${a} loads of salt` : `Vendemos ${a} cargas de sal`),
  },
};

export const relationLabel = (v, l = getLang()) =>
  l === 'en'
    ? v < 25 ? 'Hostile' : v < 45 ? 'Tense' : v < 65 ? 'Cordial' : 'Allied'
    : v < 25 ? 'Hostil' : v < 45 ? 'Tensa' : v < 65 ? 'Cordial' : 'Aliada';
