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
export const DIFFICULTIES = {
  facil: {
    label: 'Tranquilo',
    desc: 'Para conocer el despacho. Más plata, contratistas más honestos y bancos más amables.',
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
  },
  normal: {
    label: 'Normal',
    desc: 'La experiencia pensada: hay que decidir con cabeza, pero se perdonan errores.',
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
  },
  dificil: {
    label: 'Difícil',
    desc: 'Menos plata, más mentiras, obras más caras y una ciudad que crece rápido. Hay que planear.',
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
  },
  pesadilla: {
    label: 'Pesadilla',
    desc: 'Arcas casi vacías, vecinos duros y bancos desconfiados. Cada firma cuenta.',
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
  },
};

export const DURATIONS = [
  { months: 12, label: '1 año', desc: 'Partida corta' },
  { months: 24, label: '2 años', desc: 'Recomendada' },
  { months: 36, label: '3 años', desc: 'Partida larga' },
  { months: 48, label: '4 años', desc: 'Periodo constitucional completo' },
];
