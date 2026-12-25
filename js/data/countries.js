// Países (v0.6.0 "Banderas, países y ceremonias"). El jugador escoge dónde queda su municipio al
// crear la partida; queda en state.country (las partidas viejas y el tutorial son Colombia).
//
// No hay un estándar internacional para nombrar las instituciones locales: cada país tiene las
// suyas (Argentina tiene intendente, Concejo Deliberante y CUIT; Chile, alcalde, Concejo Municipal
// y RUT). Por eso el país se arma en dos capas:
//   - culture   los nombres de personas, pueblos, empresas, bancos y medios (data/names.js). Esa sí
//               se comparte por región: México, Chile y Perú usan la misma ('latam').
//   - inst      una tabla corta con las instituciones, el registro tributario y la moneda de cada país.
// Agregar un país es agregar una entrada aquí.
//
//   biomes      los tipos de municipio que existen en ese país (ids de data/biomes.js) con lo que
//               cambia: nombre, descripción y parámetros del mapa (sin páramo, sin manglar, sin selva…)
//               y risks: los desastres posibles si no son los de Colombia (risk.js → BY_BIOME)
//   suffixes    tipos de sociedad para las empresas contratistas
//   flag        bandera del país para el selector (flags.js → countryFlagSVG)
import { getLang, setTextFilter } from '../i18n.js';
import { BIOMES } from './biomes.js';

const N = (es, en) => ({ es, en });

// Instituciones de Colombia: el juego nació aquí y son las de siempre
const CO_INST = {
  letterhead: N('República<br>Departamento<br>del Litoral', 'Republic<br>Department<br>of the Coast'),
  capital: N('Bogotá', 'Bogotá'), rate: N('IBR', 'IBR'),
  gob: N('la Gobernación', 'the State Government'),
  gobName: N('Gobernación del Departamento', 'State Government'),
  gobShort: N('Gobernación', 'State Government'),
  takeover: N('Intervención de la Gobernación', 'State takeover'),
  regionAdj: N('departamental', 'state'),
  audit: N('la Contraloría', 'the Comptroller’s Office'),
  auditShort: N('Contraloría', 'Comptroller'),
  discipline: N('la Procuraduría', 'the Inspector General’s Office'),
  disciplineShort: N('Procuraduría', 'Inspector General'),
  prosecutor: N('la Fiscalía', 'the Attorney General’s Office'),
  prosecutorShort: N('Fiscalía', 'Attorney General'),
  council: N('el Concejo', 'the Council'),
  councilShort: N('Concejo', 'Council'),
  member: N('concejal', 'council member'),
  memberF: N('concejala', 'council member'),
  members: N('concejales', 'council members'),
  taxId: N('NIT', 'tax ID'),
  nation: N('la Nación', 'the national government'),
  ministry: N('Ministerio de Hacienda', 'Ministry of Finance'),
  propertyTax: N('impuesto predial', 'property tax'),
  invoice: N('Cuenta de cobro', 'Invoice'),
  deal: N('mermelada', 'pork-barrel politics'),
  debtRule: N(
    'Inspirado en la Ley 358 de 1997: si los intereses consumen más del 40% del ahorro operacional o la deuda supera el 80% de los ingresos, los bancos serios dejan de prestar.',
    "Inspired by Colombia's Law 358 of 1997: if interest eats up more than 40% of operating savings, or debt exceeds 80% of revenue, serious banks stop lending.",
  ),
};

const GENERIC_DEBT = N(
  'Inspirado en las reglas de endeudamiento municipal de varios países: si los intereses consumen más del 40% del ahorro operacional o la deuda supera el 80% de los ingresos, los bancos serios dejan de prestar.',
  'Inspired by municipal borrowing rules used in several countries: if interest eats up more than 40% of operating savings, or debt exceeds 80% of revenue, serious banks stop lending.',
);

const B = (name, blurb, mods = {}) => ({ name, blurb, ...mods });
const noPeaks = { paramo: 0 };
const temperate = { paramo: 0, mangrove: 0, jungle: false };
const inland = (neighbors) => ({ sea: 0, beach: 0, mangrove: 0, neighbors: () => neighbors });

export const COUNTRIES = {
  co: {
    name: N('Colombia', 'Colombia'),
    culture: 'co',
    currency: { sym: '$', one: N('peso', 'peso'), many: N('pesos', 'pesos') },
    suffixes: ['S.A.S.', 'Ltda.', 'S.A.', '& Cía.', 'Hnos.'],
    inst: CO_INST,
    biomes: { caribe: {}, pacifico: {}, andino: {}, montana: {}, llanura: {}, arido: {} },
  },

  mx: {
    name: N('México', 'Mexico'),
    culture: 'latam',
    currency: { sym: '$', one: N('peso', 'peso'), many: N('pesos', 'pesos') },
    suffixes: ['S.A. de C.V.', 'S. de R.L.', 'S.A.P.I. de C.V.', 'y Asociados'],
    inst: {
      ...CO_INST,
      letterhead: N('República<br>Estado<br>del Litoral', 'Republic<br>State<br>of the Coast'),
      capital: N('Ciudad de México', 'Mexico City'), rate: N('TIIE', 'TIIE'),
      gob: N('el Gobierno del Estado', 'the State Government'),
      gobName: N('Gobierno del Estado', 'State Government'),
      gobShort: N('Gobierno del Estado', 'State Government'),
      takeover: N('Intervención del Gobierno del Estado', 'State takeover'),
      regionAdj: N('estatal', 'state'),
      audit: N('la Auditoría Superior del Estado', 'the State Audit Office'),
      auditShort: N('Auditoría Superior', 'State Auditor'),
      discipline: N('el Congreso del Estado', 'the State Legislature'),
      disciplineShort: N('Congreso del Estado', 'State Legislature'),
      prosecutor: N('la Fiscalía Anticorrupción', 'the Anti-Corruption Prosecutor'),
      prosecutorShort: N('Fiscalía Anticorrupción', 'Anti-Corruption Prosecutor'),
      council: N('el Cabildo', 'the Town Council'),
      councilShort: N('Cabildo', 'Town Council'),
      member: N('regidor', 'council member'),
      memberF: N('regidora', 'council member'),
      members: N('regidores', 'council members'),
      taxId: N('RFC', 'RFC'),
      nation: N('la Federación', 'the federal government'),
      ministry: N('Secretaría de Hacienda', 'Ministry of Finance'),
      propertyTax: N('impuesto predial', 'property tax'),
      invoice: N('Factura', 'Invoice'),
      deal: N('moches', 'kickback politics'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      caribe: B(N('Costa del Caribe', 'Caribbean coast'), N('Costa del Caribe: playas, cenotes y manglares. Turismo a la vista.', 'Caribbean coast: beaches, sinkholes and mangroves. Tourism in sight.'), noPeaks),
      pacifico: B(N('Costa del Pacífico', 'Pacific coast'), N('Costa del Pacífico: selva baja, manglares y lluvias de verano.', 'Pacific coast: lowland jungle, mangroves and summer rains.'), noPeaks),
      andino: B(N('Valle central', 'Central valley'), N('Valle central: buena tierra entre sierras y volcanes. Sin mar.', 'Central valley: good land between ranges and volcanoes. No sea.'), { paramo: 0, volcano: 0.14 }),
      montana: B(N('Sierra Madre', 'Sierra Madre'), N('Sierra Madre: minas, bosques de pino y barrancas. Sin mar.', 'Sierra Madre: mines, pine forests and canyons. No sea.'), { paramo: 0, volcano: 0.12 }),
      llanura: B(N('Llanura del Golfo', 'Gulf plain'), N('Llanura del Golfo: tierra plana, ríos anchos y petróleo.', 'Gulf plain: flat land, wide rivers and oil.')),
      arido: B(N('Desierto del norte', 'Northern desert'), N('Desierto del norte: sol, viento y matorral. El agua vale oro.', 'Northern desert: sun, wind and scrub. Water is worth gold.'), { sea: 0.4 }),
    },
  },

  ar: {
    name: N('Argentina', 'Argentina'),
    culture: 'rio',
    currency: { sym: '$', one: N('peso', 'peso'), many: N('pesos', 'pesos') },
    suffixes: ['S.A.', 'S.R.L.', 'S.A.S.', 'y Cía.'],
    inst: {
      ...CO_INST,
      letterhead: N('República<br>Provincia<br>del Litoral', 'Republic<br>Province<br>of the Coast'),
      capital: N('Buenos Aires', 'Buenos Aires'), rate: N('BADLAR', 'BADLAR'),
      gob: N('la Provincia', 'the Province'),
      gobName: N('Gobierno de la Provincia', 'Provincial Government'),
      gobShort: N('Provincia', 'Province'),
      takeover: N('Intervención de la Provincia', 'Provincial takeover'),
      regionAdj: N('provincial', 'provincial'),
      audit: N('el Tribunal de Cuentas', 'the Court of Accounts'),
      auditShort: N('Tribunal de Cuentas', 'Court of Accounts'),
      discipline: N('el Concejo Deliberante', 'the Deliberative Council'),
      disciplineShort: N('Concejo Deliberante', 'Deliberative Council'),
      prosecutor: N('la Fiscalía', 'prosecutors'),
      prosecutorShort: N('Fiscalía', 'Prosecutor'),
      council: N('el Concejo Deliberante', 'the Deliberative Council'),
      councilShort: N('Concejo Deliberante', 'Deliberative Council'),
      taxId: N('CUIT', 'CUIT'),
      nation: N('la Nación', 'the national government'),
      ministry: N('Ministerio de Economía', 'Ministry of the Economy'),
      propertyTax: N('tasa municipal', 'municipal property rate'),
      invoice: N('Factura', 'Invoice'),
      deal: N('rosca', 'backroom dealing'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      caribe: B(N('Costa atlántica', 'Atlantic coast'), N('Costa atlántica: playas largas, médanos y puerto. Turismo en verano.', 'Atlantic coast: long beaches, dunes and a port. Summer tourism.'), { ...temperate, risks: [['vendaval', 3], ['inundacion', 3]] }),
      andino: B(N('Valle de Cuyo', 'Cuyo valley'), N('Valle de Cuyo: viñedos regados por el deshielo entre la cordillera y la precordillera.', 'Cuyo valley: vineyards watered by snowmelt between the ranges.'), { paramo: 0, volcano: 0.05 }),
      montana: B(N('Cordillera de los Andes', 'The Andes'), N('Cordillera: minas, canteras y volcanes dormidos. Sin mar.', 'The Andes: mines, quarries and sleeping volcanoes. No sea.'), { paramo: 0, volcano: 0.14 }),
      llanura: B(N('La Pampa', 'The Pampas'), N('La Pampa: tierra plana y fértil, ríos anchos y petróleo en el subsuelo.', 'The Pampas: flat, fertile land, wide rivers and oil underground.')),
      arido: B(N('Patagonia', 'Patagonia'), N('Patagonia: estepa, viento y costa fría. El agua vale oro.', 'Patagonia: steppe, wind and a cold coast. Water is worth gold.'), { sea: 0.5, mangrove: 0 }),
    },
  },

  cl: {
    name: N('Chile', 'Chile'),
    culture: 'latam',
    currency: { sym: '$', one: N('peso', 'peso'), many: N('pesos', 'pesos') },
    suffixes: ['SpA', 'S.A.', 'Ltda.', 'E.I.R.L.'],
    inst: {
      ...CO_INST,
      letterhead: N('República<br>Región<br>del Litoral', 'Republic<br>Region<br>of the Coast'),
      capital: N('Santiago', 'Santiago'), rate: N('TAB', 'TAB'),
      gob: N('el Gobierno Regional', 'the Regional Government'),
      gobName: N('Gobierno Regional', 'Regional Government'),
      gobShort: N('Gobierno Regional', 'Regional Government'),
      takeover: N('Intervención del Gobierno Regional', 'Regional takeover'),
      regionAdj: N('regional', 'regional'),
      audit: N('la Contraloría', 'the Comptroller General'),
      auditShort: N('Contraloría', 'Comptroller'),
      discipline: N('el Tribunal Electoral Regional', 'the Regional Electoral Court'),
      disciplineShort: N('Tribunal Electoral', 'Electoral Court'),
      prosecutor: N('la Fiscalía', 'prosecutors'),
      prosecutorShort: N('Fiscalía', 'Prosecutor'),
      council: N('el Concejo Municipal', 'the Municipal Council'),
      councilShort: N('Concejo Municipal', 'Municipal Council'),
      taxId: N('RUT', 'RUT'),
      nation: N('el Gobierno central', 'the central government'),
      ministry: N('Subsecretaría de Desarrollo Regional', 'Regional Development Office'),
      propertyTax: N('contribuciones', 'property tax'),
      invoice: N('Factura', 'Invoice'),
      deal: N('cuoteo', 'patronage'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      pacifico: B(N('Costa del Pacífico', 'Pacific coast'), N('Costa del Pacífico: caletas, bosque húmedo y puerto pesquero.', 'Pacific coast: coves, damp forest and a fishing port.'), { ...temperate, forest: [0.2, 0.32] }),
      andino: B(N('Valle Central', 'Central Valley'), N('Valle Central: fruta y viñedos entre la cordillera y la costa.', 'Central Valley: fruit and vineyards between the Andes and the coast.'), { paramo: 0, volcano: 0.1 }),
      montana: B(N('Cordillera de los Andes', 'The Andes'), N('Cordillera: minas de cobre, canteras y volcanes. Sin mar.', 'The Andes: copper mines, quarries and volcanoes. No sea.'), { paramo: 0, volcano: 0.25 }),
      arido: B(N('Desierto de Atacama', 'Atacama Desert'), N('Atacama: el desierto más seco del mundo, minas y costa. El agua vale oro.', 'Atacama: the driest desert on Earth, mines and coast. Water is worth gold.'), { sea: 0.8, mangrove: 0, oil: [0, 0] }),
    },
  },

  pe: {
    name: N('Perú', 'Peru'),
    culture: 'latam',
    currency: { sym: 'S/ ', one: N('sol', 'sol'), many: N('soles', 'soles') },
    suffixes: ['S.A.C.', 'S.A.', 'S.R.L.', 'E.I.R.L.'],
    inst: {
      ...CO_INST,
      letterhead: N('República<br>Región<br>del Litoral', 'Republic<br>Region<br>of the Coast'),
      capital: N('Lima', 'Lima'), rate: N('TAMN', 'TAMN'),
      gob: N('el Gobierno Regional', 'the Regional Government'),
      gobName: N('Gobierno Regional', 'Regional Government'),
      gobShort: N('Gobierno Regional', 'Regional Government'),
      takeover: N('Intervención del Gobierno Regional', 'Regional takeover'),
      regionAdj: N('regional', 'regional'),
      audit: N('la Contraloría', 'the Comptroller General'),
      auditShort: N('Contraloría', 'Comptroller'),
      discipline: N('el Jurado Nacional de Elecciones', 'the National Elections Board'),
      disciplineShort: N('Jurado Nacional de Elecciones', 'Elections Board'),
      prosecutor: N('la Fiscalía', 'prosecutors'),
      prosecutorShort: N('Fiscalía', 'Prosecutor'),
      council: N('el Concejo Municipal', 'the Municipal Council'),
      councilShort: N('Concejo Municipal', 'Municipal Council'),
      member: N('regidor', 'council member'),
      memberF: N('regidora', 'council member'),
      members: N('regidores', 'council members'),
      taxId: N('RUC', 'RUC'),
      nation: N('el Gobierno central', 'the central government'),
      ministry: N('Ministerio de Economía y Finanzas', 'Ministry of Economy and Finance'),
      propertyTax: N('impuesto predial', 'property tax'),
      invoice: N('Factura', 'Invoice'),
      deal: N('repartija', 'backroom deals'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      arido: B(N('Costa desértica', 'Desert coast'), N('Costa desértica: arena, valles regados y el mar al lado. El agua vale oro.', 'Desert coast: sand, irrigated valleys and the sea next door. Water is worth gold.'), { sea: 1, mangrove: 0.15 }),
      andino: B(N('Valle interandino', 'Inter-Andean valley'), N('Valle interandino: chacras y un río entre dos cordilleras. Sin mar.', 'Inter-Andean valley: small farms and a river between two ranges. No sea.'), { paramo: 0.15 }),
      montana: B(N('Sierra', 'Highlands'), N('La Sierra: minas, canteras y jalcas que conviene cuidar. Sin mar.', 'The Highlands: mines, quarries and moorlands worth protecting. No sea.')),
      pacifico: B(N('Selva amazónica', 'Amazon rainforest'), N('Selva amazónica: ríos enormes, madera y lluvia todo el año. Sin mar.', 'Amazon rainforest: huge rivers, timber and rain all year. No sea.'), { ...inland(['llanero', 'valle', 'sierra']), volcano: 0, oil: [0, 2], risks: [['inundacion', 4], ['deslizamiento', 2], ['incendio', 1]] }),
    },
  },

  es: {
    name: N('España', 'Spain'),
    culture: 'es',
    currency: { sym: '€', after: true, one: N('euro', 'euro'), many: N('euros', 'euros') },
    suffixes: ['S.L.', 'S.A.', 'S.L.U.', 'e Hijos'],
    inst: {
      ...CO_INST,
      letterhead: N('Reino<br>Provincia<br>del Litoral', 'Kingdom<br>Province<br>of the Coast'),
      capital: N('Madrid', 'Madrid'), rate: N('Euríbor', 'Euríbor'),
      gob: N('la Diputación', 'the Provincial Council'),
      gobName: N('Diputación Provincial', 'Provincial Council'),
      gobShort: N('Diputación', 'Provincial Council'),
      takeover: N('Intervención de Hacienda', 'Treasury takeover'),
      regionAdj: N('provincial', 'provincial'),
      audit: N('el Tribunal de Cuentas', 'the Court of Auditors'),
      auditShort: N('Tribunal de Cuentas', 'Court of Auditors'),
      discipline: N('un juzgado', 'a court'),
      disciplineShort: N('Juzgado', 'Court'),
      prosecutor: N('la Fiscalía Anticorrupción', 'the Anti-Corruption Prosecutor'),
      prosecutorShort: N('Fiscalía Anticorrupción', 'Anti-Corruption Prosecutor'),
      council: N('el Pleno', 'the Town Council'),
      councilShort: N('Pleno municipal', 'Town Council'),
      taxId: N('CIF', 'tax ID'),
      nation: N('el Estado', 'the national government'),
      ministry: N('Ministerio de Hacienda', 'Ministry of Finance'),
      propertyTax: N('IBI', 'property tax'),
      invoice: N('Factura', 'Invoice'),
      deal: N('enchufe', 'cronyism'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      caribe: B(N('Costa mediterránea', 'Mediterranean coast'), N('Costa mediterránea: playas, huerta y puerto. Turismo todo el verano.', 'Mediterranean coast: beaches, market gardens and a port. Tourism all summer.'), { ...temperate, volcano: 0, risks: [['inundacion', 4], ['incendio', 3], ['vendaval', 2]] }),
      andino: B(N('Valle del interior', 'Inland valley'), N('Valle del interior: vega fértil junto al río, entre dos sierras. Sin mar.', 'Inland valley: fertile river plain between two ranges. No sea.'), { paramo: 0, volcano: 0, risks: [['inundacion', 3], ['incendio', 2], ['deslizamiento', 1]] }),
      montana: B(N('Pirineo', 'The Pyrenees'), N('Pirineo: canteras, bosques y pastos de alta montaña. Sin mar.', 'The Pyrenees: quarries, forests and high pastures. No sea.'), { paramo: 0, volcano: 0, risks: [['deslizamiento', 3], ['incendio', 3], ['inundacion', 1]] }),
      llanura: B(N('La Meseta', 'The Meseta'), N('La Meseta: llanura de cereal, ríos lentos y cielos enormes.', 'The Meseta: grain plains, slow rivers and huge skies.'), { oil: [0, 0], wet: 0.2 }),
      arido: B(N('Sureste árido', 'Arid southeast'), N('Sureste árido: sol, viento e invernaderos. El agua vale oro.', 'Arid southeast: sun, wind and greenhouses. Water is worth gold.'), { mangrove: 0, oil: [0, 0] }),
    },
  },

  us: {
    name: N('Estados Unidos', 'United States'),
    culture: 'us',
    currency: { sym: '$', one: N('dólar', 'dollar'), many: N('dólares', 'dollars') },
    suffixes: ['LLC', 'Inc.', 'Co.', '& Sons'],
    inst: {
      ...CO_INST,
      letterhead: N('Estado<br>Condado<br>del Litoral', 'State<br>County<br>of the Coast'),
      capital: N('Washington, D.C.', 'Washington, D.C.'), rate: N('SOFR', 'SOFR'),
      gob: N('el Gobierno del Condado', 'the County'),
      gobName: N('Gobierno del Condado', 'County Government'),
      gobShort: N('Condado', 'County'),
      takeover: N('Intervención del Estado', 'State takeover'),
      regionAdj: N('del condado', 'county'),
      audit: N('la Auditoría del Estado', 'the State Auditor'),
      auditShort: N('Auditoría del Estado', 'State Auditor'),
      discipline: N('la Comisión de Ética del Estado', 'the State Ethics Commission'),
      disciplineShort: N('Comisión de Ética', 'Ethics Commission'),
      prosecutor: N('la Fiscalía del Distrito', 'the District Attorney'),
      prosecutorShort: N('Fiscalía del Distrito', 'District Attorney'),
      council: N('el Concejo Municipal', 'the City Council'),
      councilShort: N('Concejo Municipal', 'City Council'),
      taxId: N('EIN', 'EIN'),
      nation: N('el Gobierno federal', 'the federal government'),
      ministry: N('Departamento de Finanzas del Estado', 'State Department of Finance'),
      propertyTax: N('impuesto a la propiedad', 'property tax'),
      invoice: N('Factura', 'Invoice'),
      deal: N('clientelismo', 'pork-barrel politics'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      caribe: B(N('Costa del Golfo', 'Gulf Coast'), N('Costa del Golfo: playas, pantanos y puerto. Turismo y huracanes.', 'Gulf Coast: beaches, bayous and a port. Tourism and hurricanes.'), { paramo: 0, mangrove: 0.3 }),
      pacifico: B(N('Noroeste del Pacífico', 'Pacific Northwest'), N('Noroeste del Pacífico: bosques enormes, lluvia y volcanes en el horizonte.', 'Pacific Northwest: huge forests, rain and volcanoes on the horizon.'), { ...temperate, volcano: 0.1 }),
      montana: B(N('Montañas Rocosas', 'Rocky Mountains'), N('Montañas Rocosas: minas, canteras y bosques de pino. Sin mar.', 'Rocky Mountains: mines, quarries and pine forests. No sea.'), { paramo: 0, volcano: 0.05 }),
      llanura: B(N('Grandes Llanuras', 'Great Plains'), N('Grandes Llanuras: trigo, ganado y petróleo bajo la pradera.', 'Great Plains: wheat, cattle and oil under the prairie.')),
      arido: B(N('Desierto del Suroeste', 'Southwest desert'), N('Desierto del Suroeste: cañones, sol y viento. El agua vale oro.', 'Southwest desert: canyons, sun and wind. Water is worth gold.'), { sea: 0.2, mangrove: 0 }),
    },
  },

  br: {
    name: N('Brasil', 'Brazil'),
    culture: 'br',
    currency: { sym: 'R$ ', one: N('real', 'real'), many: N('reales', 'reais') },
    suffixes: ['Ltda.', 'S.A.', 'ME', 'e Filhos'],
    inst: {
      ...CO_INST,
      letterhead: N('República<br>Estado<br>del Litoral', 'Republic<br>State<br>of the Coast'),
      capital: N('Brasilia', 'Brasília'), rate: N('CDI', 'CDI'),
      gob: N('el Gobierno del Estado', 'the State Government'),
      gobName: N('Gobierno del Estado', 'State Government'),
      gobShort: N('Gobierno del Estado', 'State Government'),
      takeover: N('Intervención del Estado', 'State takeover'),
      regionAdj: N('estatal', 'state'),
      audit: N('el Tribunal de Cuentas del Estado', 'the State Court of Accounts'),
      auditShort: N('Tribunal de Cuentas', 'Court of Accounts'),
      discipline: N('la Cámara Municipal', 'the Municipal Chamber'),
      disciplineShort: N('Cámara Municipal', 'Municipal Chamber'),
      prosecutor: N('el Ministerio Público', 'the Public Prosecutor’s Office'),
      prosecutorShort: N('Ministerio Público', 'Public Prosecutor'),
      council: N('la Cámara Municipal', 'the Municipal Chamber'),
      councilShort: N('Cámara Municipal', 'Municipal Chamber'),
      member: N('vereador', 'councillor'),
      memberF: N('vereadora', 'councillor'),
      members: N('vereadores', 'councillors'),
      taxId: N('CNPJ', 'CNPJ'),
      nation: N('la Unión', 'the federal government'),
      ministry: N('Ministerio de Hacienda', 'Ministry of Finance'),
      propertyTax: N('IPTU', 'property tax (IPTU)'),
      invoice: N('Nota fiscal', 'Invoice'),
      deal: N('toma lá, dá cá', 'pork-barrel politics'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      caribe: B(N('Litoral del Nordeste', 'Northeast coast'), N('Litoral del Nordeste: playas, manglares y puerto. Turismo a la vista.', 'Northeast coast: beaches, mangroves and a port. Tourism in sight.'), { ...noPeaks, risks: [['inundacion', 3], ['vendaval', 2], ['sequia', 1]] }),
      pacifico: B(N('Amazonia', 'Amazonia'), N('Amazonia: ríos enormes, madera y lluvia todo el año. Sin mar.', 'Amazonia: huge rivers, timber and rain all year. No sea.'), { ...inland(['llanero', 'valle', 'minero']), volcano: 0, risks: [['inundacion', 4], ['incendio', 3]] }),
      montana: B(N('Sierras del Sudeste', 'Southeast highlands'), N('Sierras del Sudeste: minas de hierro, canteras y bosque atlántico. Sin mar.', 'Southeast highlands: iron mines, quarries and Atlantic forest. No sea.'), { paramo: 0, volcano: 0, risks: [['deslizamiento', 4], ['inundacion', 3]] }),
      llanura: B(N('Cerrado', 'Cerrado'), N('Cerrado: sabana, soja, ganado y ríos anchos.', 'Cerrado: savanna, soybeans, cattle and wide rivers.'), { oil: [0, 1] }),
      arido: B(N('Sertón', 'Sertão'), N('Sertón: caatinga, sol y sequías largas. El agua vale oro.', 'Sertão: scrubland, sun and long droughts. Water is worth gold.'), { sea: 0, beach: 0, mangrove: 0, oil: [0, 1] }),
    },
  },

  eu: {
    name: N('Unión Europea', 'European Union'),
    sub: N('genérico', 'generic'),
    culture: 'eu',
    currency: { sym: '€', after: true, one: N('euro', 'euro'), many: N('euros', 'euros') },
    suffixes: ['GmbH', 'S.r.l.', 'SARL', 'B.V.', 'S.L.'],
    inst: {
      ...CO_INST,
      letterhead: N('Unión Europea<br>Región<br>del Litoral', 'European Union<br>Region<br>of the Coast'),
      capital: N('Bruselas', 'Brussels'), rate: N('Euríbor', 'Euríbor'),
      gob: N('el Gobierno regional', 'the Regional Government'),
      gobName: N('Gobierno regional', 'Regional Government'),
      gobShort: N('Gobierno regional', 'Regional Government'),
      takeover: N('Intervención del Gobierno regional', 'Regional takeover'),
      regionAdj: N('regional', 'regional'),
      audit: N('el Tribunal de Cuentas', 'the Court of Auditors'),
      auditShort: N('Tribunal de Cuentas', 'Court of Auditors'),
      discipline: N('el Tribunal Administrativo', 'the Administrative Court'),
      disciplineShort: N('Tribunal Administrativo', 'Administrative Court'),
      prosecutor: N('la Fiscalía', 'prosecutors'),
      prosecutorShort: N('Fiscalía', 'Prosecutor'),
      council: N('el Consejo Municipal', 'the Town Council'),
      councilShort: N('Consejo Municipal', 'Town Council'),
      taxId: N('n.º de IVA', 'VAT no.'),
      nation: N('el Estado', 'the national government'),
      ministry: N('Ministerio de Finanzas', 'Ministry of Finance'),
      propertyTax: N('impuesto sobre bienes inmuebles', 'property tax'),
      invoice: N('Factura', 'Invoice'),
      deal: N('clientelismo', 'pork-barrel politics'),
      debtRule: GENERIC_DEBT,
    },
    biomes: {
      caribe: B(N('Costa mediterránea', 'Mediterranean coast'), N('Costa mediterránea: playas, olivos y puerto. Turismo todo el verano.', 'Mediterranean coast: beaches, olive groves and a port. Tourism all summer.'), { ...temperate, volcano: 0.04, risks: [['inundacion', 4], ['incendio', 3], ['terremoto', 1]] }),
      pacifico: B(N('Costa atlántica', 'Atlantic coast'), N('Costa atlántica: acantilados, bosque húmedo y puerto pesquero.', 'Atlantic coast: cliffs, damp forest and a fishing port.'), { ...temperate, volcano: 0, forest: [0.2, 0.34], risks: [['vendaval', 4], ['inundacion', 3], ['deslizamiento', 1]] }),
      andino: B(N('Valle alpino', 'Alpine valley'), N('Valle alpino: un río entre dos montañas, prados y pueblos de piedra. Sin mar.', 'Alpine valley: a river between two mountains, meadows and stone villages. No sea.'), { paramo: 0, volcano: 0, risks: [['deslizamiento', 3], ['inundacion', 3]] }),
      montana: B(N('Alpes', 'The Alps'), N('Alpes: canteras, bosques y glaciares que conviene cuidar. Sin mar.', 'The Alps: quarries, forests and glaciers worth protecting. No sea.'), { paramo: 0, volcano: 0, risks: [['deslizamiento', 4], ['incendio', 2], ['inundacion', 1]] }),
      llanura: B(N('Gran llanura', 'Great plain'), N('Gran llanura: trigo, ríos lentos y algo de gas en el subsuelo.', 'Great plain: wheat, slow rivers and a little gas underground.'), { oil: [0, 1] }),
    },
  },
};

export const COUNTRY_IDS = Object.keys(COUNTRIES);

// ---------------------------------------------------------------------------
// País de la partida en curso (como el idioma: un valor del módulo, lo fija newGame y cada vez que
// se carga o se juega una partida). Las partidas viejas no tienen country: son Colombia.
// ---------------------------------------------------------------------------
let current = COUNTRIES.co;
let currentId = 'co';
const listeners = [];

export function setCountry(id) {
  const c = COUNTRIES[id] ? id : 'co';
  if (c === currentId) return;
  currentId = c;
  current = COUNTRIES[c];
  for (const fn of listeners) fn(current, c);
}
/** Fija el país de la partida que se va a tocar. */
export const useCountry = (state) => setCountry(state?.country || 'co');
export const countryId = () => currentId;
export const country = () => current;
/** Para que names.js y format.js se enteren sin importar este módulo (evita ciclos). */
export function onCountry(fn) {
  listeners.push(fn);
  fn(current, currentId);
}

const raw = (v, l) => v[l] ?? v.es;
/** Institución del país en curso: I('prosecutor') → 'la Fiscalía' / 'the District Attorney'. */
export const I = (key, l = getLang()) => raw(current.inst[key], l);
/** Con mayúscula inicial, para empezar frase. */
export const Icap = (key, l = getLang()) => {
  const s = I(key, l);
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** "de la Fiscalía" / "del Ministerio Público" (en inglés no cambia). */
export const deI = (key, l = getLang()) => {
  const s = I(key, l);
  if (l === 'en') return `of ${s}`;
  return s.startsWith('el ') ? `del ${s.slice(3)}` : `de ${s}`;
};
/** "a la Fiscalía" / "al Ministerio Público". */
export const aI = (key, l = getLang()) => {
  const s = I(key, l);
  if (l === 'en') return `to ${s}`;
  return s.startsWith('el ') ? `al ${s.slice(3)}` : `a ${s}`;
};
/** Unidad de moneda: 'peso'/'pesos', 'euro'/'euros'… */
export const unit = (plural = true, l = getLang()) => raw(plural ? current.currency.many : current.currency.one, l);

// Marcas en los textos de datos (las aplica tr): {council} → 'el Concejo', {Council} → 'El Concejo',
// {pesos} / {peso} → la moneda, y los "$8.000" escritos a mano → '8.000 €' si el país no usa $.
const TOKEN = /\{(\w+)\}/g;
function fillText(s, l) {
  if (s.includes('{')) {
    s = s.replace(TOKEN, (m, k) => {
      const key = k.charAt(0).toLowerCase() + k.slice(1);
      const v = key === 'pesos' ? current.currency.many : key === 'peso' ? current.currency.one : current.inst[key];
      if (!v) return m;
      const t = raw(v, l);
      return k.charAt(0) === k.charAt(0).toUpperCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t;
    });
  }
  const c = current.currency;
  if (c.sym !== '$' && s.includes('$')) s = s.replace(/\$([\d.,]*\d)/g, (_, v) => (c.after && l !== 'en' ? `${v} ${c.sym.trim()}` : `${c.sym}${v}`));
  return s;
}
setTextFilter(fillText);
/** Lo mismo para textos armados en el código. */
export const fill = (s, l = getLang()) => fillText(s, l);

/** Tipo de municipio tal como se ve en este país (nombre, descripción y mapa). */
export function biomeOf(id, c = currentId) {
  const base = BIOMES[id];
  if (!base) return base;
  const o = COUNTRIES[c]?.biomes[id];
  return o ? { ...base, ...o } : base;
}

/** Tipos de municipio que existen en un país, con su peso para el sorteo. */
export function countryBiomes(c = currentId) {
  return Object.keys(COUNTRIES[c].biomes).map((id) => [id, BIOMES[id].weight]);
}
