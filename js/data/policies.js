// Proyectos de decreto y peticiones ciudadanas: documentos con efecto inmediato al aprobar
// o rechazar.
//
// Efectos soportados (ver applyEffects en economy.js):
//   money, approval, pollution, pop, taxRate, expenses, oldLandfill,
//   relation: { ciudad: delta },
//   mod: { stat, value, months, label }  -> modificador temporal mensual
//        stat: money | wasteCap | wasteGen | energyDemand | energyProd | pollution | approval | growth
//
// petition: true -> la escribe una comunidad, a mano, y llega en un sobre pequeño.
//   `from` acepta {barrio} y {vereda}, que se reemplazan por nombres al azar.
// Los textos son { es, en }: léalos con tr() de i18n.js.
export const POLICIES = {
  impuesto_alza: {
    from: { es: 'Secretaría de Hacienda', en: 'Treasury Department' },
    title: { es: 'Proyecto de acuerdo: alza del 10% en el impuesto predial', en: 'Draft ordinance: 10% property tax increase' },
    body: { es: 'Hacienda advierte que el recaudo no alcanza para las obras que el municipio necesita y propone subir la tarifa del predial. El Concejo ya lo aprobó en segundo debate; solo falta su firma.', en: 'The Treasury warns that revenue isn\'t enough for the works the town needs and proposes raising the property tax rate. The Council already passed it on second reading; it only needs your signature.' },
    approveText: { es: 'Recaudo +10% permanente. Molestia inmediata (-5 de aprobación) y descontento mientras dure.', en: 'Permanent +10% revenue. Immediate annoyance (-5 approval) and discontent while it lasts.' },
    rejectText: { es: 'Todo sigue igual. Hacienda seguirá insistiendo.', en: 'Nothing changes. The Treasury will keep insisting.' },
    approve: { taxRate: 0.1, approval: -5 },
    reject: {},
    cond: (s) => s.taxRate < 1.35,
  },
  impuesto_rebaja: {
    from: { es: 'Bancada ciudadana del Concejo', en: 'Citizens\' caucus of the Council' },
    title: { es: 'Proyecto de acuerdo: alivio tributario del 10%', en: 'Draft ordinance: 10% tax relief' },
    body: { es: 'Varios concejales proponen bajar el predial para aliviar a las familias. Es popular, pero el faltante fiscal lo asume la alcaldía.', en: 'Several council members propose cutting the property tax to help families. It\'s popular, but City Hall pays for the fiscal gap.' },
    approveText: { es: 'Recaudo -10% permanente. Aprobación +4 inmediata y ciudadanos más contentos.', en: 'Permanent -10% revenue. Immediate +4 approval and happier citizens.' },
    rejectText: { es: 'Los concejales lo cuentan en la radio (-1 de aprobación).', en: 'The council members tell everyone on the radio (-1 approval).' },
    approve: { taxRate: -0.1, approval: 4 },
    reject: { approval: -1 },
    cond: (s) => s.taxRate > 0.75,
  },
  festival: {
    from: { es: 'Secretaría de Cultura', en: 'Culture Department' },
    title: { es: 'Solicitud de recursos: Festival de la Cosecha', en: 'Funding request: Harvest Festival' },
    body: { es: 'La fiesta tradicional del pueblo necesita financiación municipal: tarima, orquesta y pólvora (controlada, prometen).', en: 'The town\'s traditional festival needs municipal funding: stage, band and fireworks (controlled, they promise).' },
    approveText: { es: 'Cuesta $15.000. Aprobación +4.', en: 'Costs $15,000. Approval +4.' },
    rejectText: { es: 'Los organizadores se quejan en la emisora local (-1 de aprobación).', en: 'The organizers complain on the local station (-1 approval).' },
    approve: { money: -15000, approval: 4 },
    reject: { approval: -1 },
  },
  sindicato_aseo: {
    from: { es: 'Sindicato de Trabajadores de Aseo', en: 'Sanitation Workers\' Union' },
    title: { es: 'Pliego de peticiones', en: 'List of demands' },
    body: { es: 'Los recolectores de basura exigen un aumento salarial. Si no hay acuerdo, anuncian paro a partir del próximo mes.', en: 'Garbage collectors demand a raise. If there\'s no deal, they\'ll strike starting next month.' },
    approveText: { es: 'Gastos de funcionamiento +$1.500/mes para siempre. Aprobación +1.', en: 'Operating expenses +$1,500/month forever. Approval +1.' },
    rejectText: { es: 'Paro de 2 meses: la capacidad de recolección cae 35 t/mes. Aprobación -3.', en: '2-month strike: collection capacity drops 35 t/month. Approval -3.' },
    approve: { expenses: 1500, approval: 1 },
    reject: { approval: -3, mod: { stat: 'wasteCap', value: -35, months: 2, label: { es: 'Paro de recolectores', en: 'Garbage collectors\' strike' } } },
  },
  separacion_fuente: {
    from: { es: 'Secretaría de Educación', en: 'Education Department' },
    title: { es: 'Programa de separación en la fuente', en: 'Source separation program' },
    body: { es: 'Campaña en colegios y barrios para separar los residuos en casa. Reduce la basura que llega al relleno.', en: 'A campaign in schools and neighborhoods to sort waste at home. Cuts the garbage that reaches the landfill.' },
    approveText: { es: 'Cuesta $8.000. La basura generada baja 7 t/mes durante 12 meses.', en: 'Costs $8,000. Waste generated drops 7 t/month for 12 months.' },
    rejectText: { es: 'Sin cambios.', en: 'No changes.' },
    approve: { money: -8000, mod: { stat: 'wasteGen', value: -7, months: 12, label: { es: 'Separación en la fuente', en: 'Source separation' } } },
    reject: {},
  },
  pico_placa: {
    from: { es: 'Secretaría de Movilidad', en: 'Transportation Department' },
    title: { es: 'Decreto de restricción vehicular', en: 'Driving restriction decree' },
    body: { es: 'Prohibir la circulación de vehículos particulares según el último dígito de la placa, dos días por semana.', en: 'Ban private cars from driving two days a week, based on the last digit of their license plate.' },
    approveText: { es: 'Contaminación -5 durante 12 meses. Los conductores se enojan (-3 de aprobación).', en: 'Pollution -5 for 12 months. Drivers get angry (-3 approval).' },
    rejectText: { es: 'Sin cambios.', en: 'No changes.' },
    approve: { approval: -3, mod: { stat: 'pollution', value: -5, months: 12, label: { es: 'Restricción vehicular', en: 'Driving restriction' } } },
    reject: {},
    cond: (s) => s.pollution > 18,
  },
  ampliar_vertedero: {
    from: { es: 'Empresa Municipal de Aseo', en: 'Municipal Sanitation Company' },
    title: { es: 'Ampliación de emergencia del vertedero municipal', en: 'Emergency expansion of the town dump' },
    body: { es: 'Se puede abrir una celda adicional en el vertedero viejo. Es una solución temporal y nada elegante.', en: 'An extra cell can be opened at the old dump. It\'s a temporary and far from elegant solution.' },
    approveText: { es: 'Cuesta $30.000. El vertedero viejo gana 35 t/mes de capacidad (que se seguirá agotando). Contaminación +3.', en: 'Costs $30,000. The old dump gains 35 t/month of capacity (which will keep running out). Pollution +3.' },
    rejectText: { es: 'Sin cambios.', en: 'No changes.' },
    approve: { money: -30000, oldLandfill: 35, pollution: 3 },
    reject: {},
    cond: (s) => s.oldLandfill < 60,
  },
  racionamiento: {
    from: { es: 'Empresa de Energía Municipal', en: 'Municipal Power Company' },
    title: { es: 'Racionamiento programado de energía', en: 'Scheduled power rationing' },
    body: { es: 'Cortes programados de dos horas diarias por sectores, para evitar apagones descontrolados.', en: 'Scheduled two-hour daily cuts by sector, to avoid uncontrolled blackouts.' },
    approveText: { es: 'Demanda de energía -10 MW durante 4 meses. Aprobación -2.', en: 'Energy demand -10 MW for 4 months. Approval -2.' },
    rejectText: { es: 'Sin cambios.', en: 'No changes.' },
    approve: { approval: -2, mod: { stat: 'energyDemand', value: -10, months: 4, label: { es: 'Racionamiento programado', en: 'Scheduled rationing' } } },
    reject: {},
  },
  concesion_alumbrado: {
    from: 'Inversiones Lumen S.A.',
    title: { es: 'Propuesta de concesión del alumbrado público', en: 'Street lighting concession proposal' },
    body: { es: 'Una empresa privada ofrece pagar por adelantado la concesión del alumbrado durante 12 meses. Cobrará la tarifa directamente a los ciudadanos.', en: 'A private company offers to pay upfront for the street lighting concession for 12 months. It will bill citizens directly.' },
    approveText: { es: 'Recibe $60.000 hoy. Los ciudadanos pagarán más en la factura: descontento durante 12 meses.', en: 'Receive $60,000 today. Citizens will pay more on their bills: discontent for 12 months.' },
    rejectText: { es: 'Sin cambios.', en: 'No changes.' },
    approve: { money: 60000, mod: { stat: 'approval', value: -5, months: 12, label: { es: 'Concesión del alumbrado', en: 'Lighting concession' } } },
    reject: {},
  },

  // --- Peticiones ciudadanas (escritas a mano) ---
  jac_via: {
    petition: true,
    from: { es: 'Junta de Acción Comunal del barrio {barrio}', en: 'Community Action Board of the {barrio} neighborhood' },
    title: { es: 'Petición: arreglo de la vía principal del barrio', en: 'Petition: fix the neighborhood\'s main road' },
    body: { es: 'Respetado señor(a) alcalde(sa): los huecos de la calle principal ya se tragaron dos motos y la buseta no quiere entrar. Le pedimos con todo respeto que mande a pavimentar. Los vecinos ponemos la mano de obra.', en: 'Dear Mayor: the potholes on the main street have already swallowed two motorbikes and the minibus won\'t come in anymore. We respectfully ask you to have it paved. We neighbors will provide the labor.' },
    approveText: { es: 'Cuesta $12.000. Aprobación +3.', en: 'Costs $12,000. Approval +3.' },
    rejectText: { es: 'La junta se siente ignorada (-2 de aprobación).', en: 'The board feels ignored (-2 approval).' },
    approve: { money: -12000, approval: 3 },
    reject: { approval: -2 },
  },
  jac_parque_infantil: {
    petition: true,
    from: { es: 'Madres comunitarias del barrio {barrio}', en: 'Community mothers of the {barrio} neighborhood' },
    title: { es: 'Petición: columpios para el lote baldío', en: 'Petition: swings for the vacant lot' },
    body: { es: 'Los niños del barrio juegan entre escombros. Pedimos unos columpios y un rodadero en el lote de la esquina. Ya lo limpiamos nosotras mismas.', en: 'The neighborhood kids play among rubble. We ask for some swings and a slide in the corner lot. We already cleaned it up ourselves.' },
    approveText: { es: 'Cuesta $6.000. Aprobación +2.', en: 'Costs $6,000. Approval +2.' },
    rejectText: { es: 'Aprobación -1.', en: 'Approval -1.' },
    approve: { money: -6000, approval: 2 },
    reject: { approval: -1 },
  },
  alumbrado_vereda: {
    petition: true,
    from: { es: 'Campesinos de la vereda {vereda}', en: 'Farmers of the {vereda} hamlet' },
    title: { es: 'Petición: alumbrado público para la vereda', en: 'Petition: street lighting for the hamlet' },
    body: { es: 'En la vereda seguimos alumbrando con velas y linternas. Pedimos que lleguen los postes de luz, aunque sea hasta la escuela.', en: 'In the hamlet we still light our way with candles and flashlights. We ask for street lights, even if only as far as the school.' },
    approveText: { es: 'Cuesta $9.000 y aumenta la demanda de energía en 2 MW para siempre. Aprobación +3.', en: 'Costs $9,000 and raises energy demand by 2 MW forever. Approval +3.' },
    rejectText: { es: 'Aprobación -2.', en: 'Approval -2.' },
    approve: { money: -9000, approval: 3, mod: { stat: 'energyDemand', value: 2, months: 999, label: { es: 'Alumbrado veredal', en: 'Hamlet lighting' } } },
    reject: { approval: -2 },
  },
  transporte_escolar: {
    petition: true,
    from: { es: 'Padres de familia de la escuela de la vereda {vereda}', en: 'Parents of the {vereda} hamlet school' },
    title: { es: 'Petición: transporte escolar', en: 'Petition: school transportation' },
    body: { es: 'Nuestros hijos caminan dos horas para llegar a la escuela, y en invierno el camino se vuelve un barrizal. Pedimos una ruta escolar.', en: 'Our children walk two hours to get to school, and in the rainy season the path turns into mud. We ask for a school bus.' },
    approveText: { es: 'Cuesta $4.000/mes durante 6 meses. Aprobación +3.', en: 'Costs $4,000/month for 6 months. Approval +3.' },
    rejectText: { es: 'Aprobación -2.', en: 'Approval -2.' },
    approve: { approval: 3, mod: { stat: 'money', value: -4000, months: 6, label: { es: 'Ruta escolar veredal', en: 'Hamlet school bus' } } },
    reject: { approval: -2 },
  },
  musica_parque: {
    petition: true,
    from: { es: 'Colectivo juvenil del barrio {barrio}', en: 'Youth collective of the {barrio} neighborhood' },
    title: { es: 'Petición: permiso para un concierto en el parque', en: 'Petition: permit for a concert in the park' },
    body: { es: 'Queremos hacer un concierto de bandas del pueblo en el parque principal, un sábado hasta las diez de la noche. Nosotros organizamos todo, solo pedimos el permiso y la tarima.', en: 'We want to hold a concert of local bands in the main park, one Saturday until ten at night. We\'ll organize everything; we only ask for the permit and the stage.' },
    approveText: { es: 'Cuesta $3.000. Aprobación +2, contaminación +1 (ruido y basura).', en: 'Costs $3,000. Approval +2, pollution +1 (noise and litter).' },
    rejectText: { es: 'Los jóvenes se quejan en redes (-1 de aprobación).', en: 'The young people complain on social media (-1 approval).' },
    approve: { money: -3000, approval: 2, pollution: 1 },
    reject: { approval: -1 },
  },
  quebrada_limpieza: {
    petition: true,
    from: { es: 'Vecinos de la quebrada del barrio {barrio}', en: 'Creek-side residents of the {barrio} neighborhood' },
    title: { es: 'Petición: limpieza de la quebrada', en: 'Petition: creek cleanup' },
    body: { es: 'La quebrada está llena de basura y cuando llueve se desborda y se nos mete a las casas. Pedimos una jornada de limpieza y canalización.', en: 'The creek is full of garbage, and when it rains it overflows into our homes. We ask for a cleanup and channeling day.' },
    approveText: { es: 'Cuesta $10.000. Contaminación -3 y aprobación +2.', en: 'Costs $10,000. Pollution -3 and approval +2.' },
    rejectText: { es: 'Aprobación -2.', en: 'Approval -2.' },
    approve: { money: -10000, pollution: -3, approval: 2 },
    reject: { approval: -2 },
  },
};

export const BARRIOS = ['La Esperanza', 'El Carmen', 'San Judas', 'Villa Nueva', 'Los Almendros', 'El Porvenir', 'La Floresta', 'Santa Ana', 'El Bosque', 'Las Brisas'];
export const VEREDAS = ['El Guamo', 'La Palma', 'Alto Bonito', 'Peñitas', 'El Retiro', 'La Cristalina', 'Pueblo Viejo', 'Las Mercedes'];
