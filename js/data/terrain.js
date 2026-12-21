// Tipos de terreno del plano. `buildable: false` = ahí no se puede construir nada.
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
};
