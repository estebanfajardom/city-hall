// Tipos de terreno del plano. `buildable: false` = ahí no se puede construir nada.
export const TERRAIN = {
  mar: { name: 'Mar', color: '#8fb3bf', buildable: false },
  rio: { name: 'Río', color: '#c9cc98', buildable: false },
  pantano: { name: 'Humedal inundable', color: '#a9b48e', buildable: true },
  fertil: { name: 'Vega fértil', color: '#c3c886', buildable: true },
  llanura: { name: 'Llanura', color: '#e0d3a4', buildable: true },
  bosque: { name: 'Bosque', color: '#a3b183', buildable: true },
  colina: { name: 'Colinas', color: '#d2b88b', buildable: true },
  montana: { name: 'Montaña', color: '#b19c80', buildable: true },
};
