// Municipios vecinos por arquetipo. El nombre, el alcalde y el escudo de cada uno se sortean
// al crear la partida (ver generateNeighbors en game.js) y quedan en state.neighbors[id].
// `trades` = qué tipo de convenios proponen, desde NUESTRO punto de vista.
export const NEIGHBOR_TYPES = {
  puerto: {
    desc: 'Puerto industrial: produce más basura de la que puede enterrar y siempre necesita energía.',
    features: { coastal: true, river: false, mountains: false, mineral: true, fertile: false, forest: false },
    trades: ['importar_basura', 'vender_energia'],
  },
  sierra: {
    desc: 'Pueblo de montaña con represa propia y cañadas de sobra.',
    features: { coastal: false, river: true, mountains: true, mineral: true, fertile: false, forest: true },
    trades: ['exportar_basura', 'comprar_energia'],
  },
  valle: {
    desc: 'Comarca agrícola que crece rápido.',
    features: { coastal: false, river: true, mountains: false, mineral: false, fertile: true, forest: false },
    trades: ['importar_basura', 'vender_energia', 'exportar_basura'],
  },
};

// weReceive: true = ellos nos pagan a nosotros; false = nosotros les pagamos.
export const TRADE_KINDS = {
  importar_basura: {
    resource: 'waste',
    unit: 't/mes',
    unitShort: 'tonelada',
    base: 230,
    weReceive: true,
    title: 'Propuesta de convenio: recibir residuos',
    text: (c, a, p) =>
      `El municipio de ${c} solicita enviar ${a} toneladas mensuales de residuos sólidos a nuestro territorio para su disposición final. A cambio, pagaría ${p} por tonelada.`,
    short: (a) => `Recibimos ${a} t de basura`,
  },
  exportar_basura: {
    resource: 'waste',
    unit: 't/mes',
    unitShort: 'tonelada',
    base: 260,
    weReceive: false,
    title: 'Propuesta de convenio: enviar nuestros residuos',
    text: (c, a, p) =>
      `El municipio de ${c} ofrece recibir ${a} toneladas mensuales de nuestros residuos en sus rellenos. Cobraría ${p} por tonelada.`,
    short: (a) => `Enviamos ${a} t de basura`,
  },
  vender_energia: {
    resource: 'energy',
    unit: 'MW',
    unitShort: 'MW',
    base: 300,
    weReceive: true,
    title: 'Solicitud de compra de energía',
    text: (c, a, p) => `El municipio de ${c} solicita comprarnos ${a} MW de energía eléctrica. Pagaría ${p} por MW cada mes.`,
    short: (a) => `Vendemos ${a} MW`,
  },
  comprar_energia: {
    resource: 'energy',
    unit: 'MW',
    unitShort: 'MW',
    base: 340,
    weReceive: false,
    title: 'Oferta de venta de energía',
    text: (c, a, p) => `El municipio de ${c} ofrece vendernos ${a} MW de su excedente eléctrico a ${p} por MW cada mes.`,
    short: (a) => `Compramos ${a} MW`,
  },
};

export const relationLabel = (v) => (v < 25 ? 'Hostil' : v < 45 ? 'Tensa' : v < 65 ? 'Cordial' : 'Aliada');
