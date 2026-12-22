// Generadores de nombres aleatorios: personas, empresas, municipios, bancos, lemas.
// Todo es ficticio. Los nombres propios quedan en español también en la versión en inglés.
import { getLang } from '../i18n.js';

const F_FIRST = ['Remedios', 'Clemencia', 'Amparo', 'Luz Marina', 'Gloria', 'Esperanza', 'Beatriz', 'Rosalba', 'Teresa', 'Marta Lucía', 'Inés', 'Carmenza', 'Natalia', 'Paola', 'Diana', 'Valentina', 'Alejandra', 'Sofía', 'Mercedes', 'Aurora'];
const M_FIRST = ['Bernardo', 'Isaías', 'Hernando', 'Jairo', 'Rodrigo', 'Álvaro', 'Gustavo', 'Fabio', 'Orlando', 'Ignacio', 'Camilo', 'Andrés', 'Mauricio', 'Germán', 'Julián', 'Óscar', 'Wilson', 'Fernando', 'Efraín', 'Rafael'];
const LAST = ['Oquendo', 'Quintero', 'Mejía', 'Rojas', 'Restrepo', 'Valencia', 'Arango', 'Cárdenas', 'Londoño', 'Pineda', 'Salazar', 'Zapata', 'Ospina', 'Bermúdez', 'Cifuentes', 'Ramírez', 'Galeano', 'Montoya', 'Echeverri', 'Villegas', 'Patiño', 'Toro', 'Escobar', 'Uribe', 'Sierra', 'Lozano', 'Duque', 'Henao', 'Correa', 'Velásquez'];

export function person(rng) {
  const female = rng.chance(0.5);
  const first = rng.pick(female ? F_FIRST : M_FIRST);
  const a = rng.pick(LAST);
  let b = rng.pick(LAST);
  if (b === a) b = rng.pick(LAST);
  return { name: `${first} ${a} ${b}`, short: `${first} ${a}`, female };
}

const CO_TYPE = ['Constructora', 'Ingeniería', 'Obras Civiles', 'Consorcio', 'Grupo', 'Desarrollos', 'Inversiones', 'Ingenieros Asociados', 'Proyectos y Montajes', 'Infraestructura'];
const CO_NAME = ['Andina', 'del Valle', 'El Roble', 'Tres Ríos', 'Cordillera', 'del Litoral', 'La Ceiba', 'Horizonte', 'Piedra Azul', 'San Jorge', 'Guadual', 'El Cóndor', 'Altiplano', 'Bahía', 'Los Samanes', 'Santa Inés'];
const CO_SUFFIX = ['S.A.S.', 'Ltda.', 'S.A.', '& Cía.', 'Hnos.'];

export function companyName(rng) {
  const type = rng.pick(CO_TYPE);
  let name = rng.pick(CO_NAME);
  if (rng.chance(0.3)) name = rng.pick(LAST);
  return `${type} ${name} ${rng.pick(CO_SUFFIX)}`;
}

const CITY_PREFIX = ['San', 'Santa', 'Villa', 'Puerto', 'Nueva', 'Valle de', 'Alto de', 'El'];
const CITY_SAINT_M = ['Aurelio', 'Bartolomé', 'Cristóbal', 'Ignacio', 'Telmo', 'Fermín', 'Benito', 'Lázaro', 'Anselmo', 'Rafael'];
const CITY_SAINT_F = ['Rosalía', 'Lucía', 'Bárbara', 'Isabel', 'Clara', 'Rita', 'Marta', 'Cecilia'];
const CITY_NOUN = ['del Rosal', 'Esperanza', 'Granada', 'los Robles', 'Mirador', 'Palmar', 'Encanto', 'Arrayanes', 'Guaduales', 'Cedral', 'Remanso', 'Naranjal'];

export function cityName(rng) {
  const p = rng.pick(CITY_PREFIX);
  if (p === 'San') return `San ${rng.pick(CITY_SAINT_M)}`;
  if (p === 'Santa') return `Santa ${rng.pick(CITY_SAINT_F)}`;
  if (p === 'El') return `El ${rng.pick(['Remanso', 'Palmar', 'Mirador', 'Cedral', 'Encanto', 'Naranjal'])}`;
  if (p === 'Villa' || p === 'Valle de' || p === 'Alto de') return `${p} ${rng.pick(CITY_NOUN)}`.replace('de del', 'del');
  if (p === 'Puerto') return `Puerto ${rng.pick(['Aurelio', 'Esperanza', 'Granada', 'Palmar', 'Rosal'])}`;
  return `Nueva ${rng.pick(['Granada', 'Esperanza', 'Aurora', 'Florencia'])}`;
}

// Nombres de vecinos por arquetipo
export const NEIGHBOR_NAMES = {
  puerto: ['Puerto Salitre', 'Bahía Ceniza', 'Puerto Albatros', 'Ensenada Gris', 'Puerto Carbonero', 'Bahía de los Pelícanos'],
  sierra: ['San Ventura de la Sierra', 'Peñas Altas', 'Villa de los Riscos', 'Alto del Cóndor', 'Santa Rita del Páramo', 'Cumbre Fría'],
  valle: ['Valleluz', 'Campo Dorado', 'Villa Trigal', 'Llano Manso', 'Vega Florida', 'San Isidro del Llano'],
  // v0.6: vecinos según la geografía
  llanero: ['Hato Grande', 'Villa Sabana', 'Puerto Garza', 'Llano Bravo', 'Morichal Alto', 'Esteros del Sol'],
  minero: ['Veta Honda', 'Socavón', 'Cerro Plata', 'Mina Vieja', 'San Lorenzo de la Veta', 'Piedra Negra'],
  costero: ['Playa Brava', 'Caleta Azul', 'Punta Corales', 'Bahía Serena', 'Arenas Blancas', 'Caleta del Sol'],
};

export const BANK_NAMES = {
  fomento: ['Banco de Fomento Territorial', 'Financiera para el Desarrollo Local', 'Banco Nacional de Obras Públicas'],
  comercial: ['Banco Andino de Comercio', 'Banco Continental', 'Banco del Pacífico Unido', 'Banco Mercantil del Centro'],
  regional: ['Banco Regional del Sur', 'Banco Agrario y Ganadero', 'Banco Cafetero del Occidente', 'Banco Popular de la Montaña'],
  cooperativa: ['Cooperativa Financiera Solidaria', 'Confiar Cooperativa', 'Cooperativa Multiactiva El Progreso', 'Cootrasol Financiera'],
  tesoreria: ['Mesa de Tesorería — Banco Andino', 'Línea de Liquidez Interbancaria', 'Banca Corporativa Express'],
  financiera: ['Inversiones Rápidas El Dorado', 'Crediágil Corporativo', 'Capital Inmediato S.A.S.', 'Finanzas Relámpago'],
};

// Entidades que mandan ofertas de crédito sin que nadie las pida (v0.4, ver offers.js)
export const OFFER_LENDERS = [
  'Atlántica Capital S.A.',
  'CrediMunicipios S.A.S.',
  'Fondo Inversor del Caribe',
  'Banco Global Express',
  'Grupo Financiero Horizonte',
  'Unión Crediticia del Norte',
  'Prestamás Corporativo',
  'Banco Internacional de Inversión Local',
];

export const MOTTOS = [
  'Labor omnia vincit',
  'Fide et labore',
  'Pro bono publico',
  'Concordia res parvae crescunt',
  'Ex labore fructus',
  'Per aspera ad astra',
  'Unitas et progressus',
  'Trabajo y concordia',
  'Tierra de esperanza',
  'Fe, trabajo y progreso',
  'Nobleza y lealtad',
  'Lux in tenebris',
];

const MONTHS_BY_LANG = {
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export const MONTHS = MONTHS_BY_LANG.es;
export const monthName = (i, l = getLang()) => (MONTHS_BY_LANG[l] || MONTHS_BY_LANG.es)[((i % 12) + 12) % 12];

// Fecha del juego: el mes 1 es enero del año de posesión
export function gameDate(state, month, day = 1, l = getLang()) {
  const m = month - 1;
  const year = state.startYear + Math.floor(m / 12);
  return l === 'en' ? `${monthName(m, l)} ${day}, ${year}` : `${day} de ${monthName(m, l)} de ${year}`;
}
