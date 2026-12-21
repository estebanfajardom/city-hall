// Productos de crédito para el municipio, inspirados en cómo se endeudan de verdad
// los municipios colombianos:
//
// - Tasas expresadas en E.A. (efectiva anual) = referencia (IBR del juego) + margen del banco.
// - Banca de desarrollo con "tasa compensada" para inversión pública (más barata, más exigente).
// - Crédito de tesorería: liquidez de corto plazo (máx. 6 meses).
// - Semáforo de endeudamiento (Ley 358 de 1997), simplificado:
//     solvencia      = intereses anuales / ahorro operacional   (verde ≤ 40%, rojo > 60%)
//     sostenibilidad = saldo de la deuda / ingresos corrientes  (verde ≤ 80%, rojo > 100%)
//   En verde se presta libremente; en amarillo pocos bancos prestan y cobran recargo;
//   en rojo solo prestan financieras no bancarias.
// - Tasa de usura: ningún producto puede superarla (1,5 × interés bancario corriente).
// - Sistemas de amortización: francés (cuota fija) y alemán (abono constante a capital,
//   cuotas decrecientes, común en banca de desarrollo).
//
// Rangos: se sortea un valor dentro de cada rango al crear la partida.
//   spread     puntos sobre la IBR
//   capIncome  tope del préstamo como fracción de los ingresos corrientes anuales
//   capFixed   tope fijo en pesos (en lugar de capIncome)
//   terms      plazos ofrecidos (meses)
//   grace      meses de gracia a capital (solo se pagan intereses)
//   fee        comisión de apertura (se descuenta del desembolso)
//   prepay     penalidad por prepago (fracción del saldo)
//   disburse   'now' = hoy · 'next' = al cierre del mes
//   lights     semáforos en los que presta
//   yellowSurcharge  puntos extra si el crédito deja el semáforo en amarillo
//   scandal    probabilidad mensual de escándalo de prensa mientras el crédito esté vivo
export const BANK_TYPES = {
  fomento: {
    kind: 'Banca de desarrollo',
    spread: [-1, 1],
    capIncome: [0.7, 1.0],
    terms: [24, 36, 48, 60],
    grace: 6,
    system: 'aleman',
    fee: 0.005,
    prepay: 0,
    disburse: 'next',
    lights: ['verde'],
    minApproval: 35,
    minAmount: 20000,
    pitch: 'Tasa compensada para inversión pública: la más barata del mercado, con 6 meses de gracia. Solo presta a municipios con las finanzas sanas y desembolsa al cierre del mes.',
  },
  comercial: {
    kind: 'Banco comercial',
    spread: [3, 5.5],
    capIncome: [1.0, 1.4],
    terms: [12, 24, 36, 48],
    grace: 0,
    system: 'frances',
    fee: 0.015,
    prepay: 0.03,
    disburse: 'now',
    lights: ['verde', 'amarillo'],
    yellowSurcharge: 2.5,
    minAmount: 20000,
    pitch: 'Mucho músculo financiero y desembolso inmediato. Cobra comisión de apertura y castiga el prepago.',
  },
  regional: {
    kind: 'Banco regional',
    spread: [2, 4],
    capIncome: [0.5, 0.8],
    terms: [12, 24, 36],
    grace: 3,
    system: 'frances',
    fee: 0.01,
    prepay: 0.02,
    disburse: 'now',
    lights: ['verde'],
    approvalDiscount: true,
    minAmount: 15000,
    pitch: 'Conoce la región: mejora la tasa si la alcaldía es popular y da 3 meses de gracia.',
  },
  cooperativa: {
    kind: 'Cooperativa financiera',
    spread: [4, 6.5],
    capFixed: [60000, 100000],
    terms: [6, 12, 18, 24],
    grace: 0,
    system: 'frances',
    fee: 0,
    prepay: 0,
    disburse: 'now',
    lights: ['verde', 'amarillo'],
    yellowSurcharge: 1.5,
    minAmount: 5000,
    pitch: 'Sin comisiones y sin castigo por prepagar, pero presta montos pequeños y a corto plazo.',
  },
  tesoreria: {
    kind: 'Crédito de tesorería',
    spread: [6, 9],
    capIncome: [0.2, 0.3],
    terms: [3, 6],
    grace: 0,
    system: 'frances',
    fee: 0.005,
    prepay: 0,
    disburse: 'now',
    lights: ['verde', 'amarillo'],
    yellowSurcharge: 2,
    minAmount: 5000,
    pitch: 'Para tapar huecos de caja: rápido y a máximo 6 meses. Sale caro si se usa para financiar obras.',
  },
  financiera: {
    kind: 'Financiera no bancaria',
    spread: [18, 24],
    capFixed: [60000, 120000],
    terms: [3, 6, 9, 12],
    grace: 0,
    system: 'frances',
    fee: 0.03,
    prepay: 0.05,
    disburse: 'now',
    lights: ['verde', 'amarillo', 'rojo'],
    scandal: 0.07,
    minAmount: 5000,
    pitch: 'Le presta aunque esté quebrado. La tasa roza la usura y, si la prensa se entera, habrá escándalo.',
  },
};

export const TERM_OPTIONS = [3, 6, 12, 24, 36, 48, 60];
