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
//   spread     puntos sobre la IBR. Los rangos se cruzan a propósito (v0.4): según la partida, el
//              regional puede salir más caro que el comercial, o la cooperativa más barata que ambos.
//   capIncome  tope de lo que el banco le presta al municipio EN TOTAL (sumando sus créditos vivos),
//              como fracción de los ingresos corrientes anuales
//   capFixed   tope fijo en pesos (en lugar de capIncome)
//   terms      plazos ofrecidos (meses)
//   grace      meses de gracia a capital (solo se pagan intereses)
//   fee        comisión de apertura (se descuenta del desembolso)
//   prepay     penalidad por prepago (fracción del saldo)
//   disburse   'now' = hoy · 'next' = al cierre del mes
//   lights     semáforos en los que presta
//   yellowSurcharge  puntos extra si el crédito deja el semáforo en amarillo
//   scandal    probabilidad mensual de escándalo de prensa mientras el crédito esté vivo
//   minApproval  aprobación ciudadana mínima para prestar
//
// grace, fee, prepay, disburse y minApproval son los valores de siempre (los usan las partidas
// guardadas antes de la v0.4). `vary` dice entre qué opciones se sortean en cada partida nueva:
// así ningún banco es el mejor en todo y cada partida obliga a comparar de nuevo.
// [valor, peso] = opción con peso; un número suelto = peso 1.
export const BANK_TYPES = {
  fomento: {
    kind: { es: 'Banca de desarrollo', en: 'Development bank' },
    spread: [-1, 2.5],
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
    vary: {
      disburse: [['next', 3], ['now', 1]],
      grace: [3, 6, 6, 9],
      fee: [0, 0.005, 0.01],
      minApproval: [30, 35, 40, 45],
    },
    pitch: {
      es: 'Tasa compensada para inversión pública. Solo presta a municipios con las finanzas sanas y con el respaldo de la gente.',
      en: 'Subsidized rate for public investment. It only lends to towns with healthy finances and the backing of their people.',
    },
  },
  comercial: {
    kind: { es: 'Banco comercial', en: 'Commercial bank' },
    spread: [2, 6],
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
    vary: {
      disburse: [['now', 3], ['next', 1]],
      grace: [0, 0, 3],
      fee: [0.01, 0.015, 0.025],
      prepay: [0, 0.03, 0.05],
    },
    pitch: {
      es: 'Mucho músculo financiero: es el que más presta.',
      en: 'Plenty of financial muscle: it lends the most.',
    },
  },
  regional: {
    kind: { es: 'Banco regional', en: 'Regional bank' },
    spread: [1.5, 5],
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
    vary: {
      disburse: [['now', 1], ['next', 1]],
      grace: [0, 3, 6],
      fee: [0, 0.01, 0.02],
      prepay: [0, 0.02],
    },
    pitch: {
      es: 'Conoce la región: mejora la tasa si la alcaldía es popular y la empeora si no lo es.',
      en: "Knows the region: it improves the rate if City Hall is popular, and worsens it if it isn't.",
    },
  },
  cooperativa: {
    kind: { es: 'Cooperativa financiera', en: 'Credit union' },
    spread: [2.5, 6.5],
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
    vary: {
      disburse: [['now', 2], ['next', 1]],
      grace: [0, 0, 2],
      fee: [0, 0, 0.005],
    },
    pitch: {
      es: 'Presta montos pequeños y a corto plazo, con pocos cobros adicionales.',
      en: 'It lends small amounts for short terms, with few extra charges.',
    },
  },
  tesoreria: {
    kind: { es: 'Crédito de tesorería', en: 'Treasury credit line' },
    spread: [5, 9],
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
    vary: {
      fee: [0.005, 0.01],
    },
    pitch: {
      es: 'Para cubrir faltantes de caja: rápido y a máximo 6 meses. Resulta caro si se usa para financiar obras.',
      en: 'To plug cash gaps: fast and for 6 months at most. Expensive if used to fund public works.',
    },
  },
  financiera: {
    kind: { es: 'Financiera no bancaria', en: 'Non-bank lender' },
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
    vary: {
      fee: [0.03, 0.05],
      prepay: [0.05, 0.1],
    },
    pitch: {
      es: 'Le presta aunque esté quebrado. La tasa roza la usura y, si la prensa se entera, habrá escándalo.',
      en: "Lends to you even when you're broke. The rate borders on usury and, if the press finds out, there'll be a scandal.",
    },
  },
};

export const TERM_OPTIONS = [3, 6, 12, 24, 36, 48, 60];
