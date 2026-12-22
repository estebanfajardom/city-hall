// Tipos de municipio (v0.6 "Tierra"). Se sortea uno al crear la partida y queda en map.biome.
// Cambia el mapa (mar o no, relieve, bosques, terrenos propios), los recursos, los vecinos y, desde
// la v0.7, los desastres naturales posibles. Las partidas viejas y el tutorial no tienen biome: usan
// el mapa clásico de siempre.
//
//   sea          1 = siempre hay mar, 0 = nunca, entre 0 y 1 = probabilidad
//   mont, hill   fracción de la tierra que es montaña / colina [mín, máx]
//   forest       fracción de llanuras y colinas con bosque [mín, máx]; jungle: el bosque es selva
//   valley       el relieve sube a lado y lado de un eje (valle entre cordilleras)
//   rivers       [mín, máx] ríos
//   wet          probabilidad de humedal junto a los ríos (clásico 0,25)
//   beach        probabilidad de que la tierra junto al mar sea playa
//   mangrove     probabilidad de que el humedal junto al mar sea manglar
//   desert       probabilidad de que la llanura lejos del agua sea desierto
//   paramo       fracción de lo más alto que es páramo
//   volcano      probabilidad de que haya un volcán
//   oil          [mín, máx] sectores con crudo (pozo petrolero)
//   neighbors    (map) => 3 arquetipos de vecinos (data/cities.js)
//   weight       qué tan seguido sale
//   blurb        una línea para la carta de bienvenida
export const BIOMES = {
  caribe: {
    name: { es: 'Costa Caribe', en: 'Caribbean coast' },
    icon: '🏖️',
    blurb: { es: 'Costa Caribe: playas para el turismo, manglares y salida al mar.', en: 'Caribbean coast: beaches for tourism, mangroves and access to the sea.' },
    weight: 2,
    sea: 1,
    mont: [0.03, 0.07],
    hill: [0.08, 0.14],
    forest: [0.08, 0.16],
    rivers: [1, 2],
    wet: 0.25,
    beach: 0.6,
    mangrove: 0.45,
    neighbors: () => ['puerto', 'costero', 'valle'],
  },
  pacifico: {
    name: { es: 'Costa Pacífica', en: 'Pacific coast' },
    icon: '🌴',
    blurb: { es: 'Costa Pacífica: selva, manglares y lluvia todo el año. Madera y pesca de sobra.', en: 'Pacific coast: rainforest, mangroves and rain all year. Plenty of timber and fish.' },
    weight: 1.5,
    sea: 1,
    mont: [0.07, 0.12],
    hill: [0.12, 0.18],
    forest: [0.38, 0.52],
    jungle: true,
    rivers: [2, 3],
    wet: 0.35,
    beach: 0.2,
    mangrove: 0.75,
    volcano: 0.08,
    neighbors: () => ['puerto', 'costero', 'sierra'],
  },
  andino: {
    name: { es: 'Valle andino', en: 'Andean valley' },
    icon: '⛰️',
    blurb: { es: 'Valle andino: un río entre dos cordilleras. Buena tierra, pero sin mar.', en: 'Andean valley: a river between two mountain ranges. Good land, but no sea.' },
    weight: 2,
    sea: 0,
    valley: true,
    mont: [0.16, 0.24],
    hill: [0.16, 0.22],
    forest: [0.1, 0.18],
    rivers: [1, 2],
    wet: 0.2,
    paramo: 0.25,
    volcano: 0.06,
    neighbors: () => ['sierra', 'valle', 'minero'],
  },
  montana: {
    name: { es: 'Alta montaña', en: 'High mountains' },
    icon: '🏔️',
    blurb: { es: 'Alta montaña: minas, canteras y páramos que conviene cuidar. Sin mar.', en: 'High mountains: mines, quarries and páramos worth protecting. No sea.' },
    weight: 1.5,
    sea: 0,
    mont: [0.28, 0.36],
    hill: [0.2, 0.26],
    forest: [0.08, 0.14],
    rivers: [1, 2],
    wet: 0.15,
    paramo: 0.35,
    volcano: 0.18,
    neighbors: () => ['sierra', 'minero', 'valle'],
  },
  llanura: {
    name: { es: 'Llanos', en: 'Plains' },
    icon: '🐂',
    blurb: { es: 'Los Llanos: tierra plana, ríos anchos y petróleo bajo los pastos.', en: 'The Plains: flat land, wide rivers and oil under the pastures.' },
    weight: 1.5,
    sea: 0,
    mont: [0, 0],
    hill: [0.03, 0.06],
    forest: [0.06, 0.12],
    rivers: [2, 3],
    wet: 0.45,
    oil: [2, 4],
    neighbors: () => ['llanero', 'valle', 'minero'],
  },
  arido: {
    name: { es: 'Desierto', en: 'Desert' },
    icon: '🌵',
    blurb: { es: 'Tierra árida: desierto, sol y viento. El agua vale oro.', en: 'Arid land: desert, sun and wind. Water is worth gold.' },
    weight: 1,
    sea: 0.6,
    mont: [0.03, 0.07],
    hill: [0.1, 0.16],
    forest: [0, 0.03],
    rivers: [1, 1],
    wet: 0.1,
    beach: 0.5,
    mangrove: 0.2,
    desert: 0.85,
    oil: [0, 2],
    neighbors: (map) => [map.tiles.some((t) => t.terrain === 'mar') ? 'puerto' : 'llanero', 'minero', 'valle'],
  },
};

/** Sortea el tipo de municipio de una partida nueva. */
export function pickBiome(rng) {
  return rng.weighted(Object.entries(BIOMES).map(([id, b]) => [id, b.weight]));
}
