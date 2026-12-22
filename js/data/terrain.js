// Tipos de terreno del plano. `buildable: false` = ahí no se puede construir nada.
// `like` (v0.6): para las obras de siempre, el terreno nuevo cuenta como ese (la playa como llanura,
// la selva como bosque...). Las reglas que necesitan el terreno real usan `real` (ver buildings.js).
// Los nombres son { es, en }: léalos con tr() de i18n.js.
export const TERRAIN = {
  mar: { name: { es: 'Mar', en: 'Sea' }, color: '#8fb3bf', buildable: false },
  rio: { name: { es: 'Río', en: 'River' }, color: '#c9cc98', buildable: false },
  pantano: { name: { es: 'Humedal inundable', en: 'Floodable wetland' }, color: '#a9b48e', buildable: true },
  fertil: { name: { es: 'Vega fértil', en: 'Fertile bottomland' }, color: '#c3c886', buildable: true },
  llanura: { name: { es: 'Llanura', en: 'Plain' }, color: '#e0d3a4', buildable: true },
  bosque: { name: { es: 'Bosque', en: 'Forest' }, color: '#a3b183', buildable: true },
  colina: { name: { es: 'Colinas', en: 'Hills' }, color: '#d2b88b', buildable: true },
  montana: { name: { es: 'Montaña', en: 'Mountain' }, color: '#b19c80', buildable: true },
  // v0.6: solo en partidas con tipo de municipio (map.biome)
  playa: { name: { es: 'Playa', en: 'Beach' }, color: '#eedfb2', buildable: true, like: 'llanura' },
  manglar: { name: { es: 'Manglar', en: 'Mangrove' }, color: '#93ad86', buildable: true, like: 'pantano' },
  selva: { name: { es: 'Selva', en: 'Rainforest' }, color: '#8fa676', buildable: true, like: 'bosque' },
  paramo: { name: { es: 'Páramo', en: 'Páramo (high moor)' }, color: '#bdb69a', buildable: true, like: 'montana' },
  desierto: { name: { es: 'Desierto', en: 'Desert' }, color: '#ecd9a3', buildable: true, like: 'llanura' },
  volcan: { name: { es: 'Volcán', en: 'Volcano' }, color: '#a08b7b', buildable: false },
};
