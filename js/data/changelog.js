// Notas de cada versión: se muestran como "Gaceta Municipal" dentro del juego (views.js → gazetteHTML).
// Al publicar una versión: agregar su entrada ARRIBA (la más nueva primero), con la misma versión que
// js/version.js. Quien ya jugaba ve las entradas más nuevas que la última que vio
// (settings.seenVersion) apenas abre el juego; también se pueden leer desde Opciones → Novedades.
// Tono: el de un periódico oficial con humor, tratando al jugador de "usted". Todo en es y en.
export const CHANGELOG = [
  {
    version: '0.4.1',
    date: { es: 'Diciembre de 2026', en: 'December 2026' },
    title: { es: 'Fe de erratas', en: 'Corrections' },
    lead: {
      es: 'Dos arreglos que nos reportaron los jugadores. Gracias por escribirnos.',
      en: 'Two fixes reported by our players. Thank you for writing in.',
    },
    items: [
      {
        icon: '🎻',
        title: { es: 'Música sin cortes', en: 'Music without stutters' },
        text: {
          es: 'Si cambiaba de pestaña y volvía, la música sonaba entrecortada. Ahora se pausa mientras usted no está y retoma limpia al volver.',
          en: 'If you switched tabs and came back, the music stuttered. Now it pauses while you are away and picks up cleanly when you return.',
        },
      },
      {
        icon: '🏦',
        title: { es: 'Las cuotas, a la vista', en: 'Payments in plain sight' },
        text: {
          es: 'Las cuotas siempre se descontaron solas al cerrar el mes, pero no se veían. Ahora la tabla de créditos muestra la cuota de cada mes y aclara cuándo un crédito está en gracia (solo intereses, por eso el saldo no baja). Prepagar sigue siendo opcional.',
          en: "Loan payments were always taken out automatically at month's end, but you couldn't see them. Now the loans table shows each month's payment and says when a loan is in its grace period (interest only, which is why the balance doesn't drop). Prepaying is still optional.",
        },
      },
    ],
  },
  {
    version: '0.4.0',
    date: { es: 'Diciembre de 2026', en: 'December 2026' },
    title: { es: 'Dinero fácil', en: 'Easy money' },
    lead: {
      es: 'Los bancos ya no son los mismos de siempre y empiezan a llegar sobres sin remitente. Compare, lea, desconfíe… y cuídese de la Fiscalía.',
      en: "The banks aren't the same old banks anymore, and envelopes with no sender are starting to arrive. Compare, read, be suspicious… and watch out for the prosecutors.",
    },
    items: [
      {
        icon: '🏦',
        title: { es: 'Cada gestión, otros bancos', en: 'Every term, different banks' },
        text: {
          es: 'Las condiciones de cada banco se sortean al empezar: quién desembolsa de inmediato y quién al cierre del mes, quién da meses de gracia, quién cobra comisión o castiga el prepago. Las tasas ahora se cruzan, así que el más barato ya no es siempre el mismo.',
          en: "Each bank's terms are drawn at the start: who disburses right away and who at month's end, who gives grace months, who charges a fee or penalizes prepayment. Rates now overlap, so the cheapest bank is no longer always the same one.",
        },
      },
      {
        icon: '📈',
        title: { es: 'El mercado se mueve', en: 'The market moves' },
        text: {
          es: 'Durante la partida, los bancos lanzan campañas con tasas más bajas, endurecen sus condiciones o suspenden los créditos a municipios por un tiempo. El Heraldo le avisa.',
          en: 'During the game, banks launch campaigns with lower rates, tighten their terms or suspend lending to towns for a while. The Herald will let you know.',
        },
      },
      {
        icon: '⚖',
        title: { es: 'Cada banco tiene un tope', en: 'Every bank has a limit' },
        text: {
          es: 'Si ya le debe mucho a un mismo banco, le presta menos y le cobra un punto más. Repartir la deuda entre varios ahora tiene sentido.',
          en: 'If you already owe a lot to one bank, it lends you less and charges one more point. Spreading your debt across several banks now makes sense.',
        },
      },
      {
        icon: '✉',
        title: { es: 'Créditos preaprobados… y la letra pequeña', en: 'Pre-approved loans… and the fine print' },
        text: {
          es: 'Cuando a la Alcaldía le va bien, le llegan ofertas de crédito que lucen divinas. Algunas son buenas de verdad; otras esconden en sus condiciones una tasa que se dispara, una cuota globo, una cláusula aceleratoria o un desembolso que nunca llega. Lea antes de firmar.',
          en: 'When City Hall is doing well, loan offers that look wonderful start arriving. Some really are good; others hide in their terms a rate that shoots up, a balloon payment, an acceleration clause or a disbursement that never comes. Read before you sign.',
        },
      },
      {
        icon: '🛟',
        title: { es: 'Plan de salvamento', en: 'Bailout plan' },
        text: {
          es: 'Si la Alcaldía está a punto de quebrar, el Ministerio de Hacienda le ofrece un crédito barato e inmediato. A cambio pone condiciones: congelar las obras, austeridad, subir impuestos o prohibirle endeudarse. Le salva la partida, pero le amarra las manos.',
          en: "If City Hall is about to go bust, the Ministry of Finance offers a cheap, immediate loan. In exchange it sets conditions: freezing public works, austerity, raising taxes or banning new debt. It saves your game, but it ties your hands.",
        },
      },
      {
        icon: '✉',
        title: { es: 'Sobres sin remitente', en: 'Envelopes with no sender' },
        text: {
          es: 'Contratistas con efectivo, concejales que piden «auxilios», un periodista que puede callar una noticia, un gerente que se salta el comité de crédito… Aceptar trae beneficios inmediatos. Rechazar es denunciar.',
          en: 'Contractors with cash, council members asking for "grants", a journalist who can bury a story, a bank manager who skips the credit committee… Accepting brings immediate rewards. Rejecting means reporting it.',
        },
      },
      {
        icon: '⚖',
        title: { es: 'Integridad', en: 'Integrity' },
        text: {
          es: 'Un medidor nuevo en la libreta. Cada sobre aceptado la baja; cada mes limpio la sube un poco. Con un Despacho corrupto los créditos cuestan más, los contratistas mienten más, las obras rinden menos y la gente murmura. Si es intachable, los bancos le cobran menos. En partidas cortas y en Tranquilo cada sobre pesa más.',
          en: 'A new meter in the ledger. Every envelope you accept lowers it; every clean month raises it a little. With a corrupt Office, loans cost more, contractors lie more, public works perform worse and people talk. If you are spotless, banks charge you less. In short games and on Relaxed, every envelope weighs more.',
        },
      },
      {
        icon: '🗂',
        title: { es: 'El expediente', en: 'The case file' },
        text: {
          es: 'Cada sobre deja una prueba que nunca se borra. La Contraloría cobra multas, la Procuraduría puede destituirlo y la Fiscalía, meterlo a la cárcel… a veces cuando su periodo ya terminó.',
          en: 'Every envelope leaves evidence that is never erased. The Comptroller collects fines, the Inspector General can remove you from office and the prosecutors can send you to prison… sometimes after your term has ended.',
        },
      },
      {
        icon: '🎓',
        title: { es: 'El tutorial enseña a desconfiar', en: 'The tutorial teaches suspicion' },
        text: {
          es: 'En Villa del Ensayo ahora también llegan una oferta de crédito con trampa y un sobre sin remitente, para aprender a leer la letra pequeña y a decir que no sin arriesgar nada.',
          en: 'Villa del Ensayo now also gets a loan offer with a catch and an envelope with no sender, so you can learn to read the fine print and to say no without risking anything.',
        },
      },
      {
        icon: '📰',
        title: { es: 'Esta gaceta', en: 'This gazette' },
        text: {
          es: 'Cada vez que haya una versión nueva, aquí le contamos qué cambió. También la puede leer desde Opciones.',
          en: "Every time there's a new version, we'll tell you here what changed. You can also read it from Options.",
        },
      },
    ],
  },
  {
    version: '0.3.0',
    date: { es: 'Diciembre de 2026', en: 'December 2026' },
    title: { es: 'El despacho bilingüe', en: 'The bilingual office' },
    lead: {
      es: 'Un municipio más grande, un recorrido guiado y el juego completo en inglés.',
      en: 'A bigger town, a guided tour and the whole game in English.',
    },
    items: [
      {
        icon: '🗺',
        title: { es: 'Plano de 12×12', en: '12×12 map' },
        text: {
          es: 'Mar en cualquier costado, uno o dos ríos, cordilleras, islas y bahías: no hay dos municipios iguales.',
          en: 'Sea on any side, one or two rivers, mountain ranges, islands and bays: no two towns are alike.',
        },
      },
      {
        icon: '🎓',
        title: { es: 'Tutorial en Villa del Ensayo', en: 'Tutorial in Villa del Ensayo' },
        text: {
          es: 'La secretaria le muestra el despacho en un municipio de práctica: nada de lo que haga allá cuenta.',
          en: "The secretary shows you around the office in a practice town: nothing you do there counts.",
        },
      },
      {
        icon: '🌎',
        title: { es: 'Español e inglés', en: 'Spanish and English' },
        text: {
          es: 'Todo el juego en los dos idiomas, y se puede cambiar en cualquier momento.',
          en: 'The whole game in both languages, and you can switch at any time.',
        },
      },
      {
        icon: '🎵',
        title: { es: 'Música con urgencia', en: 'Music with urgency' },
        text: {
          es: 'Entre peor vaya la partida, más rápido suena. Al borde de la quiebra, suena la alarma.',
          en: 'The worse things go, the faster it plays. On the brink of bankruptcy, the alarm goes off.',
        },
      },
    ],
  },
  {
    version: '0.2.0',
    date: { es: 'Diciembre de 2026', en: 'December 2026' },
    title: { es: 'Primera gestión pública', en: 'First public term' },
    lead: {
      es: 'El despacho abre sus puertas: documentos, bancos, vecinos y elecciones.',
      en: 'The office opens its doors: documents, banks, neighbors and elections.',
    },
    items: [
      {
        icon: '🖋',
        title: { es: 'El despacho en primera persona', en: 'The office in first person' },
        text: {
          es: 'Sobres de manila, lacre, carpetas, sellos y un periódico cada mes.',
          en: 'Manila envelopes, wax seals, folders, stamps and a newspaper every month.',
        },
      },
      {
        icon: '🏦',
        title: { es: 'Créditos a la colombiana', en: 'Colombian-style loans' },
        text: {
          es: 'Seis tipos de banco, tasas E.A., usura y semáforo de endeudamiento.',
          en: 'Six kinds of banks, APR rates, a usury cap and a debt traffic light.',
        },
      },
      {
        icon: '🎚',
        title: { es: 'Dificultad y duración', en: 'Difficulty and length' },
        text: {
          es: 'De Tranquilo a Pesadilla, y periodos de 12 a 48 meses.',
          en: 'From Relaxed to Nightmare, and terms from 12 to 48 months.',
        },
      },
    ],
  },
];

/** -1, 0 o 1 comparando versiones '0.4.0'. */
export function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

/** Entradas más nuevas que `since` (la última versión que vio el jugador). */
export const newerThan = (since) => CHANGELOG.filter((e) => compareVersions(e.version, since) > 0);
