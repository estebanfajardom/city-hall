// Íconos propios del juego (v0.7): dibujados a mano en código, con trazo de tinta y colores planos,
// para que se vean igual en todos los equipos (los emojis cambian según el sistema) y peguen con el
// papel y el plano.
//
// Cada ícono es una lista de figuras sobre una cuadrícula de 24×24:
//   [d, relleno, grosor = 1.3, color del trazo = tinta]   (relleno null = sin relleno; grosor 0 = sin trazo)
// Se dibujan como SVG en el HTML (iconSVG, glyph) y con Path2D en el lienzo del plano (drawIcon).
// Sin DOM al importar: los tests lo cargan desde Node.

const INK = '#3b2a1a';
const C = {
  gold: '#d4a537',
  goldD: '#a87b1e',
  green: '#6b8f3e',
  greenD: '#4a6b2a',
  greenL: '#a9c483',
  red: '#b5402a',
  brick: '#b86a4a',
  blue: '#4f7fa8',
  blueD: '#35577a',
  sky: '#a9c8dc',
  gray: '#9a9184',
  grayL: '#cfc8ba',
  brown: '#8a5a35',
  brownL: '#c29a6b',
  paper: '#f4ecd8',
  white: '#fffaf0',
  orange: '#e08a2e',
  dark: '#3a3632',
  sand: '#e3cf98',
  skin: '#e2b48c',
};

// Ayudas para escribir figuras
const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
function gear(cx, cy, r, teeth = 8) {
  const pts = [];
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2;
    const rr = i % 4 < 2 ? r : r * 0.78;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

const tree = [
  [rect(11, 14, 2, 7), C.brown],
  ['M6 14C3.4 13.6 3.4 9.4 6.4 8.8C6.4 4.6 11 3 13 5.2C15.6 3 19.8 5 18.6 8.8C21.2 9.6 20.8 14 18 14Z', C.green],
];
const fire = [
  ['M12 21.5C7 21.5 5 18 5 15C5 11 8.5 9.5 8.5 5.5C11 7 12 9 12 11C13 9.5 13.5 7.5 13 3C17 6 19 10.5 19 15C19 18.5 16.5 21.5 12 21.5Z', C.orange],
  ['M12 21C9.8 21 9 19.3 9 18C9 16 11 15 11.5 13C13.5 14.5 15 16 15 18C15 19.8 13.8 21 12 21Z', C.gold, 0],
];
const ruin = [
  ['M5 11L12 5L19 11V20.5H5Z', C.brownL],
  ['M3.5 12L12 4.5L20.5 12', null, 1.8],
  ['M12 7L10.8 11L13 13.5L11.5 17.5', null, 1.2],
  [rect(14, 15, 3, 5.5), C.brown],
];
const stone = [
  ['M4 18.5L6 11L11 7L17 8L20.5 13L19 18.5Z', C.gray],
  ['M11 7L12.5 12L20.5 13M12.5 12L9 18.5M6 11L12.5 12', null, 1],
];
const palm = (x = 0) => [
  [`M${8 + x} 20Q${9.5 + x} 13 ${13 + x} 7.5`, null, 2, C.brown],
  [`M${13 + x} 7.5Q${9 + x} 5 ${5.5 + x} 8M${13 + x} 7.5Q${16 + x} 4 ${20 + x} 6M${13 + x} 7.5Q${16 + x} 8.5 ${17.5 + x} 12M${13 + x} 7.5Q${10 + x} 9 ${8.5 + x} 12.5`, null, 2.2, C.greenD],
];

export const ICONS = {
  // ---- Fichas -----------------------------------------------------------
  money: [
    ['M8.5 8H15.5L18 11C21 15 19.5 21 12 21C4.5 21 3 15 6 11Z', C.gold],
    ['M9 8L12 4.8L15 8', null, 1.3],
    ['M14 12.6C13 11.6 10.2 11.7 10.2 13.2C10.2 15.1 14 14.6 14 16.6C14 18 11.2 18.1 10 17M12 11V19', null, 1.1],
  ],
  approval: [
    [circle(12, 12, 9), C.gold],
    [circle(9, 10, 1.1), INK, 0],
    [circle(15, 10, 1.1), INK, 0],
    ['M8 14Q12 18 16 14', null, 1.4],
  ],
  trash: [
    ['M6.5 8H17.5L16.3 20.5H7.7Z', C.gray],
    [rect(5, 5.8, 14, 2.2), C.grayL],
    ['M10 5.8V4.4H14V5.8', null, 1.2],
    ['M10 11V18M14 11V18', null, 1],
  ],
  time: [
    ['M7.5 3.5C7.5 9 11 10 11 12C11 14 7.5 15 7.5 20.5H16.5C16.5 15 13 14 13 12C13 10 16.5 9 16.5 3.5Z', C.paper],
    ['M9 6.5H15L12 10Z', C.gold, 0],
    ['M9.5 19.8Q12 15.5 14.5 19.8Z', C.gold, 0],
    ['M6 3.5H18M6 20.5H18', null, 1.7],
  ],
  people: [
    [circle(15.5, 7.8, 3), C.grayL],
    ['M10 20C10 14.5 21 14.5 21 20Z', C.blue],
    [circle(9, 9.2, 3.2), C.skin],
    ['M3 21C3 15 15 15 15 21Z', C.red],
  ],
  energy: [['M13.5 2.5L5.5 13.5H11L9.5 21.5L18.5 9.5H13Z', C.gold]],
  taxes: [
    ['M6 3H18V21L16 19.5L14 21L12 19.5L10 21L8 19.5L6 21Z', C.paper],
    ['M9 7.5H15M9 11H15M9 14.5H13', null, 1],
  ],
  handshake: [
    ['M2.5 10L6 8L8.5 14L5 16Z', C.blue],
    ['M21.5 10L18 8L15.5 14L19 16Z', C.red],
    ['M6.5 9L11 7.5L13.5 9L17.5 8.8L16 14.5L12.5 17.5C11.5 18.2 10.4 17.4 10.8 16.6L8.6 14.8Z', C.skin],
    ['M11 12.4L13.2 14.4M12.6 11.2L14.8 13.2', null, 1],
  ],
  megaphone: [
    ['M8 14L9.6 19.5H11.8L10.7 14.6Z', C.gray],
    ['M3.5 10H7L16 5V19L7 14H3.5Z', C.red],
    ['M19 8.5L21 7.5M19.4 12H22M19 15.5L21 16.5', null, 1.2],
  ],
  folder: [
    ['M3 6.5H9.5L11 8.5H21V19.5H3Z', C.goldD],
    [rect(3, 10, 18, 9.5), C.gold],
  ],
  spend: [
    [rect(3, 7, 18, 10), C.greenL],
    [circle(12, 12, 2.6), '#d7e6bf'],
    ['M5.5 9.5H7.5M16.5 14.5H18.5', null, 1],
  ],
  pollution: [
    [rect(15.5, 13, 3.5, 8), C.brick],
    ['M4 14C1.6 14 1.6 10 4.6 10C4.6 6.5 9 5.5 10.5 8C12 5 17.5 6 17 9.5C20.5 9.5 20.5 14 17.5 14Z', '#7d766b'],
  ],
  ruin,
  stone,
  shield: [
    ['M12 3L19.5 5.5V11C19.5 16 16 19.5 12 21C8 19.5 4.5 16 4.5 11V5.5Z', C.blue],
    ['M12 5.5V18.5M7.5 10.5H16.5', null, 1.2, C.white],
  ],
  forbidden: [
    [circle(12, 12, 8.5), null, 2.4, C.red],
    ['M6 6L18 18', null, 2.4, C.red],
  ],
  barrier: [
    [rect(3, 8, 18, 6), C.gold, 0],
    ['M6.5 8H9.5L6.5 14H3.5ZM12.5 8H15.5L12.5 14H9.5ZM18.5 8H21V9L18.5 14H15.5Z', C.red, 0],
    [rect(3, 8, 18, 6), null, 1.3],
    ['M6 14V20.5M18 14V20.5', null, 1.6],
    [circle(12, 5.4, 1.6), C.orange],
  ],
  firetruck: [
    [rect(2.5, 9, 19, 8), C.red],
    [rect(15, 10.5, 4.5, 3), C.sky],
    ['M3.5 7.5H13.5M3.5 7.5V9M13.5 7.5V9M6 7.5V9M8.5 7.5V9M11 7.5V9', null, 1],
    [rect(16, 7.4, 2.2, 1.6), C.blue],
    [circle(7, 17.5, 2), C.dark],
    [circle(17, 17.5, 2), C.dark],
  ],
  rescue: [
    [circle(12, 12, 9), C.white],
    ['M10 6H14V10H18V14H14V18H10V14H6V10H10Z', C.red],
  ],
  ballot: [
    ['M9 4H15V12H9Z', C.paper],
    ['M10.3 8L11.7 9.5L14 6.5', null, 1.2, C.greenD],
    [rect(4, 11, 16, 9.5), C.brownL],
    ['M8 11H16', null, 2],
  ],
  fire,
  search: [
    ['M14.5 14.5L20.5 20.5', null, 3],
    [circle(10, 10, 6), C.sky],
    ['M7.5 8.5Q8.5 6.8 10.5 6.6', null, 1, C.white],
  ],
  pin: [
    ['M12 21.5C12 21.5 5.5 14 5.5 9.5A6.5 6.5 0 1 1 18.5 9.5C18.5 14 12 21.5 12 21.5Z', C.red],
    [circle(12, 9.5, 2.4), C.white],
  ],
  bank: [
    ['M3 9L12 3.5L21 9Z', C.grayL],
    [rect(3.5, 9, 17, 1.4), C.grayL],
    [rect(5, 10.4, 2.2, 8), C.paper],
    [rect(9, 10.4, 2.2, 8), C.paper],
    [rect(12.8, 10.4, 2.2, 8), C.paper],
    [rect(16.8, 10.4, 2.2, 8), C.paper],
    [rect(3, 18.4, 18, 2.6), C.grayL],
  ],
  dice: [
    ['M6.5 4.5H17.5Q19.5 4.5 19.5 6.5V17.5Q19.5 19.5 17.5 19.5H6.5Q4.5 19.5 4.5 17.5V6.5Q4.5 4.5 6.5 4.5Z', C.white],
    [circle(8.6, 8.6, 1.3), INK, 0],
    [circle(12, 12, 1.3), INK, 0],
    [circle(15.4, 15.4, 1.3), INK, 0],
  ],
  tree,
  pine: [
    [rect(11, 15, 2, 5.5), C.brown],
    ['M12 2.5L17 9H14.5L19 15H5L9.5 9H7Z', C.greenD],
  ],
  check: [
    ['M6 4H18Q20 4 20 6V18Q20 20 18 20H6Q4 20 4 18V6Q4 4 6 4Z', C.green],
    ['M8 12.5L11 15.5L16.5 9', null, 2.4, C.white],
  ],
  warning: [
    ['M12 3L21.5 20H2.5Z', C.gold],
    ['M12 9V14.5', null, 2],
    [circle(12, 17.2, 1.1), INK, 0],
  ],
  justice: [
    ['M12 4V19.5', null, 1.6],
    ['M7.5 20.5H16.5', null, 2],
    ['M4.5 7H19.5', null, 1.6],
    ['M4.5 7L2.5 13M4.5 7L6.5 13M19.5 7L17.5 13M19.5 7L21.5 13', null, 0.9],
    ['M2.3 13Q4.5 16.3 6.7 13Z', C.gold],
    ['M17.3 13Q19.5 16.3 21.7 13Z', C.gold],
    [circle(12, 4, 1.3), C.gold],
  ],
  wood: [
    [rect(3.5, 9, 14.5, 8), C.brownL],
    ['M3.5 9A2.3 4 0 0 0 3.5 17', null, 1.3],
    [ell(18, 13, 3, 4), C.sand],
    [ell(18, 13, 1.3, 1.6), null, 0.9],
  ],
  ore: [
    ['M10.8 6H13.2L13.6 21H10.4Z', C.brown],
    ['M3.5 8.5Q12 1.5 20.5 8.5Q12 5.2 3.5 8.5Z', C.gray],
  ],
  oil: [
    ['M4 20.5H20', null, 1.8],
    ['M9 20.5L12 10.5L15 20.5', null, 1.4],
    ['M3.5 9L20 12.2', null, 2.4, C.dark],
    ['M2.5 7L5.5 7.6L5 12L2.2 11Z', C.dark],
    [circle(18.5, 15.3, 2.3), C.gray],
    ['M3.8 11.6V20.5', null, 1],
    [circle(12, 10.6, 1), C.gold],
  ],
  salt: [
    ['M3.5 19.5L9 9L12 13L14.5 10L20.5 19.5Z', '#e6ebee'],
    ['M9 9L10 14M14.5 10L14 14.5', null, 0.9, C.gray],
    ['M2.5 20.8H21.5', null, 1.6, C.blue],
  ],
  radar: [
    ['M5 6A9 9 0 0 0 18 19Z', C.grayL],
    ['M9.5 15L7.5 21H13', null, 1.5],
    ['M11.5 12.5L16 8', null, 1.2],
    ['M17 3.5A4 4 0 0 1 20.5 7M17 6A1.8 1.8 0 0 1 18.5 7.5', null, 1.2, C.red],
  ],
  wall: [
    [rect(3, 5.5, 18, 13), C.brick],
    ['M3 9.8H21M3 14.1H21M8 5.5V9.8M15 5.5V9.8M11.5 9.8V14.1M5.5 14.1V18.5M18 14.1V18.5M11.5 14.1V18.5', null, 1],
    ['M2 21Q5 19.6 8 21T14 21T20 21', null, 1.3, C.blue],
  ],
  crane: [
    [rect(4.5, 19.3, 5.5, 2), C.gray],
    ['M7 19.5V4M4 5H20.5', null, 1.8, C.goldD],
    ['M7 8.5L10.5 5M7 12.5L14 5', null, 1, C.goldD],
    ['M17.5 5V12', null, 1],
    [rect(16, 12, 3, 2.5), C.gold],
  ],
  // v0.8: Plan de Desarrollo, inauguraciones y rueda de prensa
  scissors: [
    ['M10.6 13.5L15.6 2.8L16.9 3.6L12.6 14.6Z', C.grayL],
    ['M13.4 13.5L8.4 2.8L7.1 3.6L11.4 14.6Z', C.grayL],
    [circle(7.6, 18, 3.2), C.red],
    [circle(16.4, 18, 3.2), C.red],
    [circle(7.6, 18, 1.4), C.paper, 1],
    [circle(16.4, 18, 1.4), C.paper, 1],
    [circle(12, 11.6, 0.9), C.dark, 0],
  ],
  mic: [
    ['M7 11.5C7 16 17 16 17 11.5', null, 1.3],
    ['M12 15.5V19.5M8.5 21H15.5', null, 1.5],
    [rect(9.2, 9.6, 5.6, 4.6), C.dark],
    [circle(12, 7, 4.3), C.grayL],
    ['M8.3 5.8H15.7M7.8 8H16.2', null, 0.9],
    [rect(9, 10.4, 6, 1.4), C.red, 0.9],
  ],
  plan: [
    [rect(4.5, 4, 15, 18), C.brownL],
    [rect(6.5, 6.6, 11, 13.4), C.paper, 1],
    [rect(9, 2.6, 6, 3.4), C.gray],
    ['M8.4 10.2L9.6 11.4L11.6 9.1M8.4 14.8L9.6 16L11.6 13.7', null, 1.3, C.greenD],
    ['M13 10.4H15.8M13 15H15.8', null, 1],
  ],
  // v0.9: Papeles
  directory: [
    [rect(5, 3, 14, 18), C.blueD],
    [rect(7, 3, 12, 18), C.blue],
    ['M5 6.5H3.5M5 10H3.5M5 13.5H3.5M5 17H3.5', null, 1.4],
    [rect(9.5, 6.5, 7, 4), C.paper, 1],
    ['M10.5 8.5H15.5', null, 0.9],
  ],
  council: [
    ['M2.5 19.5A9.5 9.5 0 0 1 21.5 19.5', null, 1.3],
    [circle(4.2, 16.6, 1.6), C.blue],
    [circle(6.8, 12.2, 1.6), C.blue],
    [circle(11.9, 10.3, 1.6), C.grayL],
    [circle(17, 12.2, 1.6), C.orange],
    [circle(19.8, 16.6, 1.6), C.orange],
    [rect(9.5, 15, 5, 4.5), C.brownL],
    ['M8.5 21.5H15.5', null, 1.4],
  ],
  map: [
    ['M3 6L9 4L15 6L21 4V18L15 20L9 18L3 20Z', C.paper],
    ['M9 4V18M15 6V20', null, 1],
    ['M5 13Q8 10 11 13T17 11', null, 1.3, C.red],
  ],
  gear: [
    [gear(12, 12, 9), C.gray],
    [circle(12, 12, 3), C.paper],
  ],
  news: [
    [rect(3, 5, 18, 14), C.paper],
    [rect(5.5, 7.5, 6, 4.5), C.grayL],
    ['M13.5 8H18.5M13.5 10.5H18.5M5.5 14.5H18.5M5.5 16.8H15', null, 1],
  ],
  none: [['M7 12H17', null, 1.6]],

  // ---- Obras ---------------------------------------------------------------
  b_vertedero: [
    ['M2.5 20Q12 7.5 21.5 20Z', C.brownL],
    [circle(9, 16, 1.2), C.red, 0],
    [rect(13, 15.2, 2.4, 1.5), C.blue, 0],
    [rect(10.5, 13, 1.8, 1.4), C.gray, 0],
    ['M12 10V3.5', null, 1.2],
    ['M12 3.5L16.5 5L12 6.5Z', C.red],
  ],
  b_incineradora: [
    [rect(14, 3.5, 3, 7), C.brown],
    [rect(4.5, 10, 15, 10.5), C.gray],
    ['M9 20.5V16.5A3 3 0 0 1 15 16.5V20.5Z', C.orange],
    ['M12 20Q10.5 18.5 12 16.8Q13.5 18.5 12 20Z', C.gold, 0],
  ],
  b_reciclaje: [
    ['M12 5L19 17H5Z', null, 2.4, C.green],
    ['M14.3 7.5L17.4 8.3L15.6 11Z', C.green, 0],
    ['M15.4 18.6L13 20.4L12.6 17.2Z', C.green, 0],
    ['M5.3 12.5L6.3 9.4L8.6 11.6Z', C.green, 0],
  ],
  b_termica: [
    [rect(16, 5.5, 3, 15), C.red],
    ['M16 9H19M16 13H19', null, 1, C.white],
    ['M4.5 20.5Q7 13 5 7H13Q11 13 13.5 20.5Z', C.grayL],
    [circle(8, 4, 2), C.grayL],
    [circle(11.2, 3.2, 1.6), C.grayL],
  ],
  b_hidro: [
    ['M12 3C12 3 5.5 10.5 5.5 14.5A6.5 6.5 0 0 0 18.5 14.5C18.5 10.5 12 3 12 3Z', C.blue],
    ['M12.8 9.5L9.8 14.5H12L11.2 18.5L14.4 13.3H12.2Z', C.gold, 0.8],
  ],
  b_eolico: [
    ['M11.3 10L10.5 21H13.5L12.7 10Z', C.white],
    ['M12 9L10.9 2.5L13.1 2.8ZM12 9L18.2 11.8L17 13.6ZM12 9L6.2 12.8L5.4 10.9Z', C.white],
    [circle(12, 9, 1.4), C.grayL],
  ],
  b_mina: [
    ['M3.5 20.5V12A8.5 8.5 0 0 1 20.5 12V20.5Z', C.brownL],
    ['M7.5 20.5V14A4.5 4.5 0 0 1 16.5 14V20.5Z', C.dark],
    ['M6.5 20.5V12.8H17.5V20.5', null, 1.6, C.brown],
  ],
  b_puerto: [
    [circle(12, 4.8, 1.8), null, 1.6],
    ['M12 6.6V20M8 9.5H16', null, 1.8],
    ['M4.8 13.5Q5.8 20 12 20.5Q18.2 20 19.2 13.5', null, 1.8],
    ['M4.8 13.5L3.4 16.2L6.4 15.8ZM19.2 13.5L20.6 16.2L17.6 15.8Z', INK, 0],
  ],
  b_fabrica: [
    ['M3 20.5V11L7.5 8V11L12 8V11L16.5 8V5H19.5V20.5Z', C.brick],
    [rect(5.5, 14, 2.5, 2.5), C.gold, 0],
    [rect(10.5, 14, 2.5, 2.5), C.gold, 0],
    [rect(15.5, 14, 2.5, 2.5), C.gold, 0],
  ],
  b_hospital: [
    [rect(4, 6.5, 16, 14), C.white],
    ['M10.5 9H13.5V12H16.5V15H13.5V18H10.5V15H7.5V12H10.5Z', C.red],
  ],
  b_escuela: [
    [rect(5, 11, 14, 9.5), C.brick],
    ['M3.5 11L12 4.8L20.5 11Z', C.brown],
    [rect(10.5, 15, 3, 5.5), C.paper],
    [circle(12, 8.6, 1.2), C.gold],
    [rect(6.5, 13.5, 2.5, 2.5), C.sky],
    [rect(15, 13.5, 2.5, 2.5), C.sky],
  ],
  b_hotel: [
    [rect(6, 4, 12, 16.5), C.sky],
    [rect(6, 4, 12, 3), C.red],
    ['M8.5 9.5H10M14 9.5H15.5M8.5 12.5H10M14 12.5H15.5M8.5 15.5H10M14 15.5H15.5', null, 1.6, C.gold],
    [rect(10.5, 17, 3, 3.5), C.brown],
  ],
  b_granja: [
    ['M4 11L12 5L20 11V20.5H4Z', C.red],
    [rect(9.5, 14, 5, 6.5), C.white],
    ['M9.5 14L14.5 20.5M14.5 14L9.5 20.5', null, 1],
    [rect(10.6, 8.5, 2.8, 2.5), C.white],
  ],
  b_barrio: [
    [rect(11, 11.5, 10, 9), C.paper],
    ['M10 11.5L16 6L22 11.5Z', C.red],
    [rect(3, 13.5, 9, 7), C.sand],
    ['M2 13.5L7.5 9L13 13.5Z', C.red],
    [rect(6.5, 16.5, 2, 4), C.brown, 0],
    [rect(16, 14, 2.2, 2.2), C.sky, 0],
  ],
  b_depuradora: [
    ['M3 12V17A9 3.5 0 0 0 21 17V12', C.grayL],
    [ell(12, 12, 9, 3.5), C.blue],
    ['M12 3C12 3 9.5 6 9.5 7.3A2.5 2.5 0 0 0 14.5 7.3C14.5 6 12 3 12 3Z', C.sky],
  ],
  b_parque: [
    ...tree,
    ['M3 20.5H9M4 20.5V18.5H8V20.5', null, 1.1, C.brown],
  ],
  b_aserradero: [
    [circle(16, 7.5, 4.5), C.grayL],
    [circle(16, 7.5, 1), INK, 0],
    ['M16 3V2M20.5 7.5H21.5M16 12V13M11.5 7.5H10.5', null, 1.2],
    [rect(3, 13, 13.5, 7), C.brownL],
    [ell(16.5, 16.5, 2.4, 3.5), C.sand],
  ],
  b_cantera: [
    ['M2.5 20.5L6 13L10 11L13 15L16.5 12L21.5 20.5Z', C.gray],
    ['M10 11L11.5 16L16.5 12M6 13L11.5 16', null, 1],
    ['M15 3.5L20 8.5', null, 2, C.brown],
    ['M13.5 6Q16.5 2 21 4Q17.5 4.2 13.5 6Z', C.dark],
  ],
  b_pesca: [
    ['M3 12Q10 4.5 17 12Q10 19.5 3 12Z', C.blue],
    ['M16.5 12L21.5 8V16Z', C.blue],
    [circle(7, 11, 1), INK, 0],
    ['M9.5 9.5Q11 12 9.5 14.5', null, 1],
  ],
  b_pozo: null, // = oil (más abajo)
  b_salinas: null, // = salt
  b_solar: [
    [circle(19, 4, 2.2), C.gold],
    ['M5 8.5H21L19 16H3Z', C.blueD],
    ['M10.3 8.5L8.3 16M15.6 8.5L13.6 16M4 12.2H20', null, 0.8, C.white],
    ['M11 16V20.5M8 20.5H14', null, 1.5],
  ],

  // ---- Tipos de municipio ------------------------------------------------
  m_caribe: [
    ['M2 16.5Q12 14.5 22 16.5V21H2Z', C.sand],
    ['M2 18.5Q5 17.5 8 18.5T14 18.5T22 18.5V21H2Z', C.blue],
    ...palm(),
  ],
  m_pacifico: [
    [rect(2, 19.5, 20, 1.5), C.greenD],
    ...palm(1),
    ['M3.5 3L2.5 6M6.5 2L5.5 5M4.5 8L3.5 11', null, 1.2, C.blue],
  ],
  m_andino: [
    [rect(1.5, 18.5, 21, 2.5), C.green],
    ['M1.5 18.5L8 7L12.5 14L16 9L22.5 18.5Z', C.gray],
    ['M8 7L6.4 9.8L8 9L9.6 9.8Z', C.white],
    ['M12 20.5Q13.5 18 12.5 15', null, 1.4, C.blue],
  ],
  m_montana: [
    ['M2 20L12 4L22 20Z', C.gray],
    ['M12 4L9 8.8L10.8 8L12 9.5L13.4 8L15 8.8Z', C.white],
  ],
  m_llanura: [
    [circle(17, 10, 3), C.gold],
    [rect(2, 14, 20, 7), '#c9bd73'],
    ['M5 14V12M7 14V11.5M14 14V12M16 14V11.5', null, 1, C.greenD],
    ['M2 17.8Q8 16.3 12 17.8T22 17.8', null, 1.3, C.blue],
  ],
  m_arido: [
    ['M3 21H21', null, 1.5, C.goldD],
    ['M10 21V6A2 2 0 0 1 14 6V21Z', C.green],
    ['M10 14H7.2A1.6 1.6 0 0 1 5.6 12.4V9A1.2 1.2 0 0 1 8 9V11.5H10Z', C.green],
    ['M14 12H16.5V8A1.2 1.2 0 0 1 18.9 8V11.6A2 2 0 0 1 16.9 13.6H14Z', C.green],
  ],

  // ---- Desastres -----------------------------------------------------------
  d_huracan: [
    [circle(12, 12, 3.2), null, 2, C.blue],
    ['M12 8.8C12 4.5 15.5 3 19 3.5M12 15.2C12 19.5 8.5 21 5 20.5', null, 2.2, C.blue],
  ],
  d_tsunami: [
    ['M2 20.5C2 12 7 5 14 5C18 5 20.5 7.5 20 10.5C18.5 9 15.5 9 14.5 11.5C13.5 14.5 16 16.5 19.5 16.5C17.5 19 14 20.5 10 20.5Z', C.blue],
    ['M14.5 5.6Q18.2 6 19.6 9', null, 1.2, C.white],
  ],
  d_terremoto: [
    ...ruin,
    ['M2 21.5L6 20L8 21.5L11 20L13 21.5L16 20L18 21.5L22 20', null, 1.2],
  ],
  d_erupcion: [
    [circle(10, 5.5, 2.3), C.gray],
    [circle(14.2, 4.4, 2.7), C.gray],
    ['M2 20.5L9 9H15L22 20.5Z', C.brown],
    ['M9.8 9L11 13.5L12 11L13 14.5L14.2 9Z', C.orange, 0],
  ],
  d_inundacion: [
    ['M5 12C2.5 12 2.5 8 5.5 8C5.5 4.5 10 3.5 11.5 6C13 3 18.5 4 18 7.5C21.5 7.5 21.5 12 18.5 12Z', C.grayL],
    ['M7 14L6 16.5M11 14L10 16.5M15 14L14 16.5', null, 1.3, C.blue],
    ['M2 20Q5 18.6 8 20T14 20T22 20V22H2Z', C.blue],
  ],
  d_deslizamiento: [
    ['M2 20.5V7L22 20.5Z', C.brownL],
    [circle(14, 13.2, 1.7), C.gray],
    [circle(18.2, 16.6, 1.4), C.gray],
    [circle(10, 11.5, 1.2), C.gray],
    ['M4.5 10L8 12.5M6 14.5L9 16.5', null, 1.1],
  ],
  d_incendio: fire,
  d_vendaval: [['M3 5H21M5 8.5H19M7 12H16.5M8.5 15.5H14.5M10.5 19H13', null, 2, C.gray]],
  d_sequia: [
    [circle(12, 8, 4), C.gold],
    ['M12 1.5V2.8M5.5 8H4.2M19.8 8H18.5M7.4 3.4L8.3 4.3M16.6 3.4L15.7 4.3', null, 1.3, C.goldD],
    [rect(3, 15.5, 18, 5.5), C.sand],
    ['M8 15.5L9 18L8 21M15 15.5L14 18.5L15.5 21M11.5 18H13', null, 1],
  ],
};
ICONS.b_pozo = ICONS.oil;
ICONS.b_salinas = ICONS.salt;

// Emoji → ícono (fichas y textos que todavía traen emoji)
const GLYPHS = {
  '💰': 'money', '😊': 'approval', '🗑': 'trash', '⏳': 'time', '👥': 'people', '⚡': 'energy', '🧾': 'taxes',
  '🤝': 'handshake', '📣': 'megaphone', '📁': 'folder', '💸': 'spend', '🏭': 'pollution', '🏚': 'ruin', '🪨': 'stone',
  '🛡': 'shield', '🚫': 'forbidden', '🚧': 'barrier', '🚒': 'firetruck', '🚑': 'rescue', '🗳': 'ballot', '🔥': 'fire',
  '🔎': 'search', '📍': 'pin', '🏦': 'bank', '🏛': 'bank', '🎲': 'dice', '🌳': 'tree', '🌲': 'pine', '✅': 'check',
  '⚠': 'warning', '⚖': 'justice', '🪵': 'wood', '⛏': 'ore', '🛢': 'oil', '🧂': 'salt', '📡': 'radar', '🧱': 'wall',
  '🏗': 'crane', '🗺': 'map', '⚙': 'gear', '📰': 'news', '·': 'none', '✂': 'scissors', '🎤': 'mic', '📋': 'plan',
};
const clean = (s) => String(s).replace(/\uFE0F/g, '');

export const iconName = (s) => (ICONS[s] ? s : GLYPHS[clean(s)] || null);

function svgOf(name, cls = 'ico') {
  const shapes = ICONS[name];
  const body = shapes
    .map(([d, fill, sw = 1.3, stroke = INK]) => `<path d="${d}" fill="${fill || 'none'}"${sw ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`)
    .join('');
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
}
const cache = new Map();
/** SVG del ícono (nombre propio o emoji conocido). Si no hay ícono, devuelve el texto tal cual. */
export function glyph(s, cls = 'ico') {
  const name = iconName(s);
  if (!name) return String(s);
  const k = `${name}|${cls}`;
  if (!cache.has(k)) cache.set(k, svgOf(name, cls));
  return cache.get(k);
}
export const buildingIcon = (type, cls) => (ICONS[`b_${type}`] ? glyph(`b_${type}`, cls) : null);
export const biomeIcon = (id, cls) => (ICONS[`m_${id}`] ? glyph(`m_${id}`, cls) : '');
export const disasterIcon = (kind, cls) => (ICONS[`d_${kind}`] ? glyph(`d_${kind}`, cls) : '');

// Lienzo: Path2D con caché (solo en el navegador)
const paths = new Map();
/** Dibuja el ícono centrado en (x, y) con lado `size`. Devuelve false si no existe. */
export function drawIcon(ctx, name, x, y, size) {
  const shapes = ICONS[name];
  if (!shapes || typeof Path2D === 'undefined') return false;
  if (!paths.has(name)) paths.set(name, shapes.map(([d, fill, sw = 1.3, stroke = INK]) => ({ p: new Path2D(d), fill, sw, stroke })));
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const s of paths.get(name)) {
    if (s.fill) {
      ctx.fillStyle = s.fill;
      ctx.fill(s.p);
    }
    if (s.sw) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = s.sw;
      ctx.stroke(s.p);
    }
  }
  ctx.restore();
  return true;
}
