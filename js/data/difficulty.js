// Niveles de dificultad. Se copian al estado (`state.rules`) al crear la partida,
// así que cambiar estos valores solo afecta partidas nuevas.
//
//   money, approval, oldLandfill   condiciones iniciales
//   landfillDecay   t/mes de capacidad que pierde el vertedero viejo cada mes
//   liarChance      probabilidad de que un contratista mienta si el sitio es malo
//   floodChance     probabilidad mensual de creciente en humedales
//   flex            margen extra de negociación de los vecinos (+ = más flexibles)
//   rateAdj         puntos porcentuales extra en las tasas de los bancos
//   costMult        multiplicador de presupuestos de obra
//   taxPerCitizen   recaudo mensual por habitante
//   growthBonus     crecimiento poblacional extra por mes (más demanda de servicios)
//   electionTarget  aprobación mínima para ganar las elecciones
//   bankruptcy      saldo de tesorería que dispara la intervención
//   revocation      aprobación que dispara la revocatoria
//   corruption      multiplicador de los puntos de corrupción de cada sobre (v0.5; se lee de aquí,
//                   no de state.rules). Pedido del dueño: en lo fácil la corrupción pesa más.
//   label, desc     { es, en }: léalos con tr() de i18n.js
export const DIFFICULTIES = {
  facil: {
    label: { es: 'Tranquilo', en: 'Relaxed' },
    desc: {
      es: 'Para conocer el despacho. Más dinero, contratistas más honestos y bancos más amables.',
      en: 'To get to know the office. More money, more honest contractors and friendlier banks.',
    },
    money: 300000,
    approval: 60,
    oldLandfill: 90,
    landfillDecay: 3,
    liarChance: 0.35,
    floodChance: 0.08,
    flex: 0.08,
    rateAdj: -1.5,
    costMult: 0.9,
    taxPerCitizen: 1.2,
    growthBonus: 0,
    electionTarget: 45,
    bankruptcy: -90000,
    revocation: 10,
    corruption: 1.3,
  },
  normal: {
    label: { es: 'Normal', en: 'Normal' },
    desc: {
      es: 'La experiencia pensada: hay que decidir con criterio, pero se perdonan errores.',
      en: 'The intended experience: you have to think things through, but mistakes are forgiven.',
    },
    money: 220000,
    approval: 55,
    oldLandfill: 75,
    landfillDecay: 4,
    liarChance: 0.55,
    floodChance: 0.12,
    flex: 0,
    rateAdj: 0,
    costMult: 1,
    taxPerCitizen: 1.1,
    growthBonus: 0,
    electionTarget: 50,
    bankruptcy: -60000,
    revocation: 12,
    corruption: 1,
  },
  dificil: {
    label: { es: 'Difícil', en: 'Hard' },
    desc: {
      es: 'Menos dinero, más mentiras, obras más caras y una ciudad que crece rápido. Hay que planear.',
      en: 'Less money, more lies, pricier works and a fast-growing city. You need a plan.',
    },
    money: 180000,
    approval: 52,
    oldLandfill: 70,
    landfillDecay: 5,
    liarChance: 0.7,
    floodChance: 0.15,
    flex: -0.05,
    rateAdj: 1.5,
    costMult: 1.08,
    taxPerCitizen: 1.05,
    growthBonus: 0.001,
    electionTarget: 52,
    bankruptcy: -40000,
    revocation: 15,
    corruption: 0.9,
  },
  pesadilla: {
    label: { es: 'Pesadilla', en: 'Nightmare' },
    desc: {
      es: 'Arcas casi vacías, vecinos duros y bancos desconfiados. Cada firma cuenta.',
      en: 'Nearly empty coffers, tough neighbors and wary banks. Every signature counts.',
    },
    money: 140000,
    approval: 50,
    oldLandfill: 60,
    landfillDecay: 6,
    liarChance: 0.8,
    floodChance: 0.18,
    flex: -0.08,
    rateAdj: 3,
    costMult: 1.15,
    taxPerCitizen: 1.0,
    growthBonus: 0.0015,
    electionTarget: 54,
    bankruptcy: -25000,
    revocation: 18,
    corruption: 0.85,
  },
};

// corruption: multiplicador de los puntos de corrupción (en partidas cortas cada sobre pesa más, para
// que la justicia alcance a llegar antes del final).
export const DURATIONS = [
  { months: 12, label: { es: '1 año', en: '1 year' }, desc: { es: 'Partida corta', en: 'Short game' }, corruption: 1.4 },
  { months: 24, label: { es: '2 años', en: '2 years' }, desc: { es: 'Recomendada', en: 'Recommended' }, corruption: 1 },
  { months: 36, label: { es: '3 años', en: '3 years' }, desc: { es: 'Partida larga', en: 'Long game' }, corruption: 0.9 },
  { months: 48, label: { es: '4 años', en: '4 years' }, desc: { es: 'Periodo constitucional completo', en: 'Full constitutional term' }, corruption: 0.85 },
];
