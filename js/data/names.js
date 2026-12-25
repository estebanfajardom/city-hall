// Generadores de nombres aleatorios: personas, empresas, municipios, bancos, medios, lemas.
// Todo es ficticio. Los nombres propios quedan en su idioma también en la versión en inglés.
//
// v0.6.0: cada país usa una "cultura" de nombres (data/countries.js → culture). Los países que
// comparten nombres comparten cultura: México, Chile y Perú usan 'latam'. Colombia ('co') es la de
// siempre y sortea exactamente igual que antes, para no mover las partidas ni las pruebas.
import { getLang } from '../i18n.js';
import { onCountry } from './countries.js';

// ---------------------------------------------------------------------------
// Colombia (las listas de siempre)
// ---------------------------------------------------------------------------
const CO_CITY = (rng) => {
  const p = rng.pick(['San', 'Santa', 'Villa', 'Puerto', 'Nueva', 'Valle de', 'Alto de', 'El']);
  if (p === 'San') return `San ${rng.pick(['Aurelio', 'Bartolomé', 'Cristóbal', 'Ignacio', 'Telmo', 'Fermín', 'Benito', 'Lázaro', 'Anselmo', 'Rafael'])}`;
  if (p === 'Santa') return `Santa ${rng.pick(['Rosalía', 'Lucía', 'Bárbara', 'Isabel', 'Clara', 'Rita', 'Marta', 'Cecilia'])}`;
  if (p === 'El') return `El ${rng.pick(['Remanso', 'Palmar', 'Mirador', 'Cedral', 'Encanto', 'Naranjal'])}`;
  if (p === 'Villa' || p === 'Valle de' || p === 'Alto de')
    return `${p} ${rng.pick(['del Rosal', 'Esperanza', 'Granada', 'los Robles', 'Mirador', 'Palmar', 'Encanto', 'Arrayanes', 'Guaduales', 'Cedral', 'Remanso', 'Naranjal'])}`.replace('de del', 'del');
  if (p === 'Puerto') return `Puerto ${rng.pick(['Aurelio', 'Esperanza', 'Granada', 'Palmar', 'Rosal'])}`;
  return `Nueva ${rng.pick(['Granada', 'Esperanza', 'Aurora', 'Florencia'])}`;
};

const HISP_NEIGHBORS = {
  puerto: ['Puerto Salitre', 'Bahía Ceniza', 'Puerto Albatros', 'Ensenada Gris', 'Puerto Carbonero', 'Bahía de los Pelícanos'],
  sierra: ['San Ventura de la Sierra', 'Peñas Altas', 'Villa de los Riscos', 'Alto del Cóndor', 'Santa Rita del Páramo', 'Cumbre Fría'],
  valle: ['Valleluz', 'Campo Dorado', 'Villa Trigal', 'Llano Manso', 'Vega Florida', 'San Isidro del Llano'],
  llanero: ['Hato Grande', 'Villa Sabana', 'Puerto Garza', 'Llano Bravo', 'Morichal Alto', 'Esteros del Sol'],
  minero: ['Veta Honda', 'Socavón', 'Cerro Plata', 'Mina Vieja', 'San Lorenzo de la Veta', 'Piedra Negra'],
  costero: ['Playa Brava', 'Caleta Azul', 'Punta Corales', 'Bahía Serena', 'Arenas Blancas', 'Caleta del Sol'],
};

const HISP_OUTLETS = [
  { es: 'Radio Cóndor', en: 'Radio Cóndor' },
  { es: 'El Vigía', en: 'El Vigía' },
  { es: 'Noticiero Regional', en: 'Regional News' },
  { es: 'Diario del Valle', en: 'Diario del Valle' },
  { es: 'Canal 7', en: 'Channel 7' },
  { es: 'La Voz del Pueblo', en: 'La Voz del Pueblo' },
];

const LATIN_MOTTOS = ['Labor omnia vincit', 'Fide et labore', 'Pro bono publico', 'Concordia res parvae crescunt', 'Ex labore fructus', 'Per aspera ad astra', 'Unitas et progressus'];
const HISP_MOTTOS = [...LATIN_MOTTOS, 'Trabajo y concordia', 'Tierra de esperanza', 'Fe, trabajo y progreso', 'Nobleza y lealtad', 'Lux in tenebris'];

const HISP_BANKS = {
  fomento: ['Banco de Fomento Territorial', 'Financiera para el Desarrollo Local', 'Banco Nacional de Obras Públicas'],
  comercial: ['Banco Continental', 'Banco Mercantil del Centro', 'Banco del Pacífico Unido', 'Banco Unión de Comercio'],
  regional: ['Banco Regional del Sur', 'Banco Agrario y Ganadero', 'Banco Popular de la Montaña', 'Caja Rural del Valle'],
  cooperativa: ['Cooperativa Financiera Solidaria', 'Caja Popular Mutualista', 'Cooperativa Multiactiva El Progreso', 'Cootrasol Financiera'],
  tesoreria: ['Mesa de Tesorería — Banco Continental', 'Línea de Liquidez Interbancaria', 'Banca Corporativa Express'],
  financiera: ['Inversiones Rápidas El Dorado', 'Crediágil Corporativo', 'Capital Inmediato', 'Finanzas Relámpago'],
};
const HISP_LENDERS = ['Atlántica Capital', 'CrediMunicipios', 'Fondo Inversor del Sur', 'Banco Global Express', 'Grupo Financiero Horizonte', 'Unión Crediticia del Norte', 'Prestamás Corporativo', 'Banco Internacional de Inversión Local'];

const CULTURES = {
  co: {
    f: ['Remedios', 'Clemencia', 'Amparo', 'Luz Marina', 'Gloria', 'Esperanza', 'Beatriz', 'Rosalba', 'Teresa', 'Marta Lucía', 'Inés', 'Carmenza', 'Natalia', 'Paola', 'Diana', 'Valentina', 'Alejandra', 'Sofía', 'Mercedes', 'Aurora'],
    m: ['Bernardo', 'Isaías', 'Hernando', 'Jairo', 'Rodrigo', 'Álvaro', 'Gustavo', 'Fabio', 'Orlando', 'Ignacio', 'Camilo', 'Andrés', 'Mauricio', 'Germán', 'Julián', 'Óscar', 'Wilson', 'Fernando', 'Efraín', 'Rafael'],
    last: ['Oquendo', 'Quintero', 'Mejía', 'Rojas', 'Restrepo', 'Valencia', 'Arango', 'Cárdenas', 'Londoño', 'Pineda', 'Salazar', 'Zapata', 'Ospina', 'Bermúdez', 'Cifuentes', 'Ramírez', 'Galeano', 'Montoya', 'Echeverri', 'Villegas', 'Patiño', 'Toro', 'Escobar', 'Uribe', 'Sierra', 'Lozano', 'Duque', 'Henao', 'Correa', 'Velásquez'],
    surnames: 2,
    coType: ['Constructora', 'Ingeniería', 'Obras Civiles', 'Consorcio', 'Grupo', 'Desarrollos', 'Inversiones', 'Ingenieros Asociados', 'Proyectos y Montajes', 'Infraestructura'],
    coName: ['Andina', 'del Valle', 'El Roble', 'Tres Ríos', 'Cordillera', 'del Litoral', 'La Ceiba', 'Horizonte', 'Piedra Azul', 'San Jorge', 'Guadual', 'El Cóndor', 'Altiplano', 'Bahía', 'Los Samanes', 'Santa Inés'],
    city: CO_CITY,
    neighbors: HISP_NEIGHBORS,
    banks: {
      fomento: ['Banco de Fomento Territorial', 'Financiera para el Desarrollo Local', 'Banco Nacional de Obras Públicas'],
      comercial: ['Banco Andino de Comercio', 'Banco Continental', 'Banco del Pacífico Unido', 'Banco Mercantil del Centro'],
      regional: ['Banco Regional del Sur', 'Banco Agrario y Ganadero', 'Banco Cafetero del Occidente', 'Banco Popular de la Montaña'],
      cooperativa: ['Cooperativa Financiera Solidaria', 'Confiar Cooperativa', 'Cooperativa Multiactiva El Progreso', 'Cootrasol Financiera'],
      tesoreria: ['Mesa de Tesorería — Banco Andino', 'Línea de Liquidez Interbancaria', 'Banca Corporativa Express'],
      financiera: ['Inversiones Rápidas El Dorado', 'Crediágil Corporativo', 'Capital Inmediato S.A.S.', 'Finanzas Relámpago'],
    },
    lenders: ['Atlántica Capital S.A.', 'CrediMunicipios S.A.S.', 'Fondo Inversor del Caribe', 'Banco Global Express', 'Grupo Financiero Horizonte', 'Unión Crediticia del Norte', 'Prestamás Corporativo', 'Banco Internacional de Inversión Local'],
    mottos: HISP_MOTTOS,
    outlets: HISP_OUTLETS,
  },

  // México, Chile y Perú: nombres que se oyen en toda Hispanoamérica
  latam: {
    f: ['María José', 'Guadalupe', 'Catalina', 'Fernanda', 'Rosa', 'Verónica', 'Patricia', 'Daniela', 'Ximena', 'Carmen', 'Lucía', 'Gabriela', 'Alejandra', 'Isabel', 'Mónica', 'Rocío', 'Teresa', 'Valeria', 'Leticia', 'Silvia'],
    m: ['José Luis', 'Juan Carlos', 'Jorge', 'Miguel Ángel', 'Francisco', 'Ricardo', 'Héctor', 'Raúl', 'Alejandro', 'Eduardo', 'Arturo', 'Sergio', 'Manuel', 'Gonzalo', 'Rodrigo', 'Víctor', 'Ernesto', 'Enrique', 'Javier', 'Óscar'],
    last: ['Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Rodríguez', 'Sánchez', 'Ramírez', 'Flores', 'Torres', 'Rivera', 'Gómez', 'Díaz', 'Reyes', 'Morales', 'Muñoz', 'Rojas', 'Castillo', 'Vargas', 'Quispe', 'Mamani', 'Huamán', 'Silva', 'Contreras', 'Fuentes', 'Navarro', 'Espinoza', 'Cruz', 'Mendoza'],
    surnames: 2,
    coType: ['Constructora', 'Ingeniería', 'Grupo', 'Desarrollos', 'Infraestructura', 'Obras y Proyectos', 'Inmobiliaria', 'Consorcio', 'Edificaciones', 'Servicios Integrales'],
    coName: ['del Norte', 'Sierra Alta', 'Los Pinos', 'Mirador', 'Tres Ríos', 'Altamira', 'del Pacífico', 'Cumbres', 'Valle Verde', 'San Miguel', 'La Palma', 'Horizonte', 'Cordillera', 'El Faro', 'Piedra Blanca', 'Santa Fe'],
    city: CO_CITY,
    neighbors: HISP_NEIGHBORS,
    banks: HISP_BANKS,
    lenders: HISP_LENDERS,
    mottos: HISP_MOTTOS,
    outlets: HISP_OUTLETS,
  },

  // Argentina: un solo apellido, mucha inmigración italiana y pueblos con nombre de prócer
  rio: {
    f: ['Agustina', 'Florencia', 'Micaela', 'Valeria', 'Silvina', 'Graciela', 'Mariana', 'Lorena', 'Carolina', 'Romina', 'Norma', 'Susana', 'Paula', 'Natalia', 'Celeste', 'Julieta'],
    m: ['Facundo', 'Martín', 'Gustavo', 'Diego', 'Pablo', 'Sergio', 'Hernán', 'Leandro', 'Matías', 'Gastón', 'Rubén', 'Walter', 'Claudio', 'Mauricio', 'Ezequiel', 'Nicolás'],
    last: ['Fernández', 'Rossi', 'Gómez', 'Ferrari', 'Romero', 'Bianchi', 'Álvarez', 'Benítez', 'Russo', 'Sosa', 'Acosta', 'Giménez', 'Lombardi', 'Medina', 'Herrera', 'Aguirre', 'Pereyra', 'Colombo', 'Ruiz', 'Ríos'],
    surnames: 1,
    coType: ['Constructora', 'Ingeniería', 'Obras Civiles', 'Grupo', 'Desarrollos', 'Infraestructura', 'Emprendimientos', 'Consorcio'],
    coName: ['del Plata', 'Pampa Húmeda', 'El Ombú', 'Tres Arroyos', 'Cordillera', 'del Litoral', 'Los Talas', 'Horizonte', 'Piedra Mora', 'San Jorge', 'El Caldén', 'Patagónica'],
    city: (rng) => {
      const p = rng.pick(['General', 'Coronel', 'Villa', 'San', 'Puerto', 'Colonia']);
      if (p === 'General') return `General ${rng.pick(['Ocampo', 'Arenales', 'Lemos', 'Iriarte', 'Saavedra', 'Lavalleja'])}`;
      if (p === 'Coronel') return `Coronel ${rng.pick(['Brandsen', 'Lemos', 'Arnold', 'Moldes', 'Granada'])}`;
      if (p === 'Villa') return `Villa ${rng.pick(['Albarracín', 'Esperanza', 'del Parque', 'Los Aromos', 'Ramallo Sur'])}`;
      if (p === 'San') return `San ${rng.pick(['Aurelio', 'Telmo de los Llanos', 'Fermín', 'Benito', 'Cristóbal'])}`;
      if (p === 'Puerto') return `Puerto ${rng.pick(['Esperanza', 'Gaboto Sur', 'Albatros', 'Ceibo'])}`;
      return `Colonia ${rng.pick(['Esperanza', 'Valdense Norte', 'Santa Rosa', 'Los Álamos'])}`;
    },
    neighbors: HISP_NEIGHBORS,
    banks: HISP_BANKS,
    lenders: HISP_LENDERS,
    mottos: HISP_MOTTOS,
    outlets: [
      { es: 'Radio Pampa', en: 'Radio Pampa' },
      { es: 'El Vigía', en: 'El Vigía' },
      { es: 'Noticiero Regional', en: 'Regional News' },
      { es: 'Diario del Litoral', en: 'Diario del Litoral' },
      { es: 'Canal 7', en: 'Channel 7' },
      { es: 'La Voz del Pueblo', en: 'La Voz del Pueblo' },
    ],
  },

  es: {
    f: ['Montserrat', 'Lucía', 'Pilar', 'Carmen', 'Nuria', 'Ainhoa', 'Begoña', 'Rocío', 'Marta', 'Elena', 'Inmaculada', 'Cristina', 'Raquel', 'Laura', 'Sara', 'Amparo', 'Consuelo', 'Itziar'],
    m: ['Javier', 'Jordi', 'Íñigo', 'Pablo', 'Álvaro', 'Sergio', 'Xavier', 'Alberto', 'Ramón', 'Joaquín', 'Ignacio', 'Antonio', 'Manuel', 'Francisco', 'Borja', 'Rubén', 'Andrés', 'Xabier'],
    last: ['García', 'Fernández', 'González', 'Martínez', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz', 'Hernández', 'Díaz', 'Moreno', 'Muñoz', 'Álvarez', 'Romero', 'Navarro', 'Torres', 'Domínguez', 'Iglesias', 'Ortega', 'Castro', 'Serrano', 'Garrido', 'Rubio', 'Molina', 'Delgado', 'Vidal', 'Prieto'],
    surnames: 2,
    coType: ['Construcciones', 'Ingeniería', 'Obras y Servicios', 'Grupo', 'Promociones', 'Infraestructuras', 'Contratas', 'Edificaciones'],
    coName: ['del Levante', 'Ibérica', 'El Olivar', 'Tres Ríos', 'Cantábrica', 'del Sur', 'La Encina', 'Horizonte', 'Peña Blanca', 'San Jorge', 'Almenara', 'Meseta'],
    city: (rng) => {
      const p = rng.pick(['Villanueva de', 'Torre de', 'Castillo de', 'San', 'Santa', 'Puebla de', 'Fuente']);
      if (p === 'San') return `San ${rng.pick(['Aurelio', 'Martín del Monte', 'Bartolomé', 'Fermín', 'Telmo'])}`;
      if (p === 'Santa') return `Santa ${rng.pick(['Eulalia del Río', 'Lucía', 'Bárbara', 'Cecilia', 'Clara'])}`;
      if (p === 'Fuente') return rng.pick(['Fuentealba', 'Fuente del Olmo', 'Fuenteclara', 'Fuente Vieja']);
      return `${p} ${rng.pick(['los Olivos', 'Almenara', 'la Vega', 'Robledo', 'Peñarrubia', 'Valdecruces', 'la Sierra', 'Albar'])}`;
    },
    neighbors: {
      puerto: ['Puerto Salinas', 'Cala Mayor', 'Puerto del Faro', 'Ensenada Gris', 'Puerto Albatros', 'Bahía de Poniente'],
      sierra: ['Peñas Altas', 'San Ventura de la Sierra', 'Villa de los Riscos', 'Alto del Águila', 'Navaluz', 'Cumbre Fría'],
      valle: ['Vega Florida', 'Campo Dorado', 'Villa Trigal', 'Valdeluz', 'Huerta Mayor', 'San Isidro de la Vega'],
      llanero: ['Las Dehesas', 'Villar del Cereal', 'Campos de Albar', 'Llano Manso', 'Pozo del Sol', 'Tierra Llana'],
      minero: ['Veta Honda', 'Minas del Cerro', 'Cerro Plata', 'Mina Vieja', 'San Lorenzo de la Veta', 'Piedra Negra'],
      costero: ['Playa Brava', 'Cala Azul', 'Punta Coral', 'Bahía Serena', 'Arenas Blancas', 'Cala del Sol'],
    },
    banks: {
      fomento: ['Instituto de Crédito Municipal', 'Banco de Obras Públicas', 'Fondo de Cooperación Local'],
      comercial: ['Banco Mercantil Ibérico', 'Banco Continental', 'Banco del Levante', 'Banco Atlántico de Comercio'],
      regional: ['Caja Rural del Sur', 'Caja de Ahorros de la Meseta', 'Banco Agrario y Ganadero', 'Caja Provincial de la Montaña'],
      cooperativa: ['Cooperativa de Crédito Solidaria', 'Caja Popular El Progreso', 'Cooperativa Agraria de Crédito', 'Caja Laboral del Valle'],
      tesoreria: ['Mesa de Tesorería — Banco Mercantil', 'Línea de Liquidez Interbancaria', 'Banca Corporativa Express'],
      financiera: ['Inversiones Rápidas El Dorado', 'Crediágil Corporativo', 'Capital Inmediato S.L.', 'Finanzas Relámpago'],
    },
    lenders: ['Atlántica Capital S.A.', 'CrediMunicipios S.L.', 'Fondo Inversor del Sur', 'Banco Global Express', 'Grupo Financiero Horizonte', 'Unión Crediticia del Norte', 'Prestamás Corporativo', 'Banco Internacional de Inversión Local'],
    mottos: HISP_MOTTOS,
    outlets: [
      { es: 'Radio Comarca', en: 'Radio Comarca' },
      { es: 'El Vigía', en: 'El Vigía' },
      { es: 'Telediario Regional', en: 'Regional News' },
      { es: 'Diario de la Vega', en: 'Diario de la Vega' },
      { es: 'Canal 7', en: 'Channel 7' },
      { es: 'La Voz del Pueblo', en: 'La Voz del Pueblo' },
    ],
  },

  us: {
    f: ['Linda', 'Karen', 'Michelle', 'Jennifer', 'Patricia', 'Susan', 'Emily', 'Sarah', 'Megan', 'Rachel', 'Diane', 'Brenda', 'Ashley', 'Heather', 'Denise', 'Gloria', 'Maria', 'Lauren', 'Kimberly', 'Ruth'],
    m: ['Robert', 'James', 'Michael', 'William', 'Richard', 'Thomas', 'Kevin', 'Brian', 'Gary', 'Dennis', 'Douglas', 'Raymond', 'Carl', 'Walter', 'Frank', 'José', 'Marcus', 'Gregory', 'Steven', 'Daniel'],
    last: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Garcia', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Martin', 'Jackson', 'Thompson', 'White', 'Harris', 'Clark', 'Lewis', 'Walker', 'Hall', 'Young', 'King', 'Wright', 'Hill', 'Scott', 'Green', 'Baker', 'Nelson'],
    surnames: 1,
    company: (rng, suffixes, last) => {
      const name = rng.chance(0.3) ? rng.pick(last) : rng.pick(['Ridgeway', 'Summit', 'Blue Rock', 'Three Rivers', 'Granite', 'Eagle', 'Northstar', 'Keystone', 'Pioneer', 'Lakeside', 'Ironwood', 'Redwood']);
      return `${name} ${rng.pick(['Construction', 'Engineering', 'Builders', 'Contracting', 'Infrastructure', 'Development', 'Civil Works', 'Group'])} ${rng.pick(suffixes)}`;
    },
    city: (rng) => {
      const n = rng.pick(['Cedar', 'Willow', 'Ashford', 'Granger', 'Clayton', 'Hollis', 'Maple', 'Harmon', 'Bramble', 'Elkhorn', 'Fairmont', 'Oakdale']);
      return rng.pick([`Port ${n}`, `Fort ${n}`, `${n} Falls`, `${n} Springs`, `${n} City`, `New ${n}`, `${n} Creek`, `Mount ${n}`, `Lake ${n}`]);
    },
    neighbors: {
      puerto: ['Port Saltry', 'Ashen Bay', 'Port Albatross', 'Gray Inlet', 'Coalport', 'Pelican Bay'],
      sierra: ['Eagle Ridge', 'High Rock', 'Cliffside', 'Hawk Peak', 'Cold Summit', 'Pinecrest'],
      valle: ['Goldfield', 'Wheatland', 'Meadowbrook', 'Fairvale', 'Greenvale', 'Harvest Valley'],
      llanero: ['Big Ranch', 'Prairie View', 'Buffalo Flats', 'Heron Crossing', 'Sunfield', 'Long Plains'],
      minero: ['Deep Vein', 'Silver Hill', 'Old Mine', 'Blackstone', 'Copperton', 'Shaft Creek'],
      costero: ['Rough Beach', 'Blue Cove', 'Coral Point', 'Serene Bay', 'White Sands', 'Sunny Cove'],
    },
    banks: {
      fomento: ['Municipal Development Bank', 'Public Works Finance Authority', 'Community Infrastructure Fund'],
      comercial: ['First Continental Bank', 'Union Commerce Bank', 'Pacific Trust Bank', 'Midland Merchants Bank'],
      regional: ['Southern Regional Bank', 'Farmers & Ranchers Bank', 'Mountain State Bank', 'Valley Savings Bank'],
      cooperativa: ['Community Credit Union', 'Mutual Savings Cooperative', 'Progress Federal Credit Union', 'Workers Credit Union'],
      tesoreria: ['Treasury Desk — First Continental', 'Interbank Liquidity Line', 'Corporate Banking Express'],
      financiera: ['QuickCapital Partners', 'FastFund Lending', 'Instant Capital LLC', 'Lightning Finance'],
    },
    lenders: ['Atlantic Capital Inc.', 'MuniLend LLC', 'Gulf Investment Fund', 'Global Express Bank', 'Horizon Financial Group', 'Northern Credit Union', 'LoanMax Corporate', 'International Local Investment Bank'],
    mottos: [...LATIN_MOTTOS, 'Industry and liberty', 'Strength in unity', 'Onward and upward'],
    outlets: [
      { es: 'The Daily Ledger', en: 'The Daily Ledger' },
      { es: 'Channel 7 News', en: 'Channel 7 News' },
      { es: 'Radio KXRT', en: 'KXRT Radio' },
      { es: 'The Courier', en: 'The Courier' },
      { es: 'Valley Gazette', en: 'Valley Gazette' },
      { es: 'Metro Public Radio', en: 'Metro Public Radio' },
    ],
  },

  br: {
    f: ['Ana Paula', 'Maria Aparecida', 'Fernanda', 'Juliana', 'Patrícia', 'Luciana', 'Adriana', 'Camila', 'Beatriz', 'Renata', 'Simone', 'Cláudia', 'Larissa', 'Tatiane', 'Rosângela', 'Francisca', 'Vanessa', 'Gabriela'],
    m: ['João Pedro', 'José Carlos', 'Luiz Fernando', 'Marcelo', 'Rodrigo', 'Paulo', 'Antônio', 'Francisco', 'Carlos Eduardo', 'Ricardo', 'Thiago', 'Gustavo', 'Sérgio', 'Márcio', 'Rogério', 'Fábio', 'André', 'Leandro'],
    last: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Ferreira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Carvalho', 'Araújo', 'Ribeiro', 'Gomes', 'Barbosa', 'Rocha', 'Martins', 'Cardoso', 'Teixeira', 'Moura', 'Cavalcanti', 'Barros', 'Freitas', 'Mendes'],
    surnames: 2,
    coType: ['Construtora', 'Engenharia', 'Obras Civis', 'Consórcio', 'Grupo', 'Empreendimentos', 'Incorporadora', 'Infraestrutura'],
    coName: ['Ipê', 'Três Rios', 'Serra Azul', 'Horizonte', 'Litoral', 'Jequitibá', 'São Jorge', 'Pedra Branca', 'Cerrado', 'Aroeira', 'Mantiqueira', 'Planalto'],
    city: (rng) => {
      const p = rng.pick(['São', 'Santa', 'Vila', 'Porto', 'Nova', 'Bom Jesus', 'Serra']);
      if (p === 'São') return `São ${rng.pick(['Aurélio', 'Bento do Sul', 'Cristóvão da Serra', 'Fermino', 'Lázaro'])}`;
      if (p === 'Santa') return `Santa ${rng.pick(['Rosália', 'Luzia do Norte', 'Bárbara do Oeste', 'Clara', 'Rita'])}`;
      if (p === 'Bom Jesus') return `Bom Jesus ${rng.pick(['do Vale', 'da Lapa Nova', 'dos Campos'])}`;
      if (p === 'Serra') return `Serra ${rng.pick(['Dourada', 'Bonita', 'do Mar Alto'])}`;
      return `${p} ${rng.pick(['Esperança', 'Aurora', 'Granada', 'Palmeiras', 'Florença'])}`;
    },
    neighbors: {
      puerto: ['Porto Salgado', 'Baía Cinzenta', 'Porto Albatroz', 'Enseada Cinza', 'Porto Carvoeiro', 'Baía dos Pelicanos'],
      sierra: ['São Ventura da Serra', 'Pedras Altas', 'Vila dos Penhascos', 'Alto do Gavião', 'Santa Rita da Serra', 'Cume Frio'],
      valle: ['Vale Dourado', 'Campo Dourado', 'Vila Trigal', 'Várzea Mansa', 'Vargem Florida', 'São Isidro do Vale'],
      llanero: ['Fazenda Grande', 'Vila Savana', 'Porto Garça', 'Campo Bravo', 'Buritizal', 'Pantaninho'],
      minero: ['Veio Fundo', 'Morro da Prata', 'Mina Velha', 'São Lourenço da Mina', 'Pedra Preta', 'Cava Funda'],
      costero: ['Praia Brava', 'Enseada Azul', 'Ponta dos Corais', 'Baía Serena', 'Areias Brancas', 'Enseada do Sol'],
    },
    banks: {
      fomento: ['Banco de Desenvolvimento Municipal', 'Caixa de Obras Públicas', 'Fundo de Infraestrutura Local'],
      comercial: ['Banco Continental', 'Banco Mercantil do Centro', 'Banco do Atlântico Unido', 'Banco Comercial do Planalto'],
      regional: ['Banco Regional do Sul', 'Banco Agrário e Pecuário', 'Banco do Sertão', 'Banco Popular da Serra'],
      cooperativa: ['Cooperativa de Crédito Solidária', 'CrediProgresso Cooperativa', 'Cooperativa Mútua do Vale', 'Coopertrab Financeira'],
      tesoreria: ['Mesa de Tesouraria — Banco Continental', 'Linha de Liquidez Interbancária', 'Banca Corporativa Express'],
      financiera: ['Investimentos Rápidos Eldorado', 'CrediÁgil Corporativo', 'Capital Imediato Ltda.', 'Finanças Relâmpago'],
    },
    lenders: ['Atlântica Capital S.A.', 'CrediMunicípios Ltda.', 'Fundo Investidor do Nordeste', 'Banco Global Express', 'Grupo Financeiro Horizonte', 'União Creditícia do Norte', 'Emprestamais Corporativo', 'Banco Internacional de Investimento Local'],
    mottos: [...LATIN_MOTTOS, 'Ordem e trabalho', 'Terra de esperança', 'Fé, trabalho e progresso'],
    outlets: [
      { es: 'Rádio Cidade', en: 'Rádio Cidade' },
      { es: 'O Vigia', en: 'O Vigia' },
      { es: 'Jornal Regional', en: 'Jornal Regional' },
      { es: 'Folha do Vale', en: 'Folha do Vale' },
      { es: 'TV Canal 4', en: 'TV Channel 4' },
      { es: 'A Voz do Povo', en: 'A Voz do Povo' },
    ],
  },

  // Unión Europea (genérico): una mezcla de nombres de varios países europeos
  eu: {
    f: ['Anna', 'Sophie', 'Giulia', 'Marie', 'Elena', 'Katarina', 'Ingrid', 'Chiara', 'Hanna', 'Claire', 'Lena', 'Agnieszka', 'Ana', 'Eva', 'Martina', 'Isabelle'],
    m: ['Lukas', 'Marco', 'Jean', 'Pieter', 'Tomasz', 'Andreas', 'Luca', 'Henrik', 'Mathieu', 'Stefan', 'Jakob', 'Paolo', 'Nikolaos', 'Jan', 'Daniel', 'Mikkel'],
    last: ['Müller', 'Rossi', 'Dubois', 'Janssen', 'Kowalski', 'Schmidt', 'Bianchi', 'Martin', 'De Vries', 'Novak', 'Fischer', 'Romano', 'Lefebvre', 'Nielsen', 'Papadopoulos', 'Weber', 'Costa', 'Horvat', 'Lindqvist', 'Moreau', 'Esposito', 'Wagner', 'Peeters', 'Nowak'],
    surnames: 1,
    company: (rng, suffixes, last) => {
      const name = rng.chance(0.3) ? rng.pick(last) : rng.pick(['Alpina', 'Danubia', 'Nordbau', 'Tre Fiumi', 'Rheinland', 'Mistral', 'Baltica', 'Adriatica', 'Helvetia', 'Iberia', 'Flandria', 'Carpathia']);
      return `${name} ${rng.pick(['Bau', 'Costruzioni', 'Construction', 'Infrastruktur', 'Ingegneria', 'Bouw', 'Travaux Publics', 'Engineering'])} ${rng.pick(suffixes)}`;
    },
    city: (rng) =>
      rng.pick(['Altenberg', 'Valmont', 'Rivabella', 'Nordhavn', 'Sankt Ilse', 'Montclair-sur-Lac', 'Bellaterra', 'Neustadt am See', 'Lindendorp', 'Castelvecchio', 'Brzozów Nowy', 'Saint-Aurèle', 'Weidenhof', 'Porto Lindo', 'Hollandsveld', 'Kalnai']),
    neighbors: {
      puerto: ['Porthaven', 'Saltmarsch', 'Porto Albatro', 'Grauhafen', 'Kohlenhafen', 'Pelikaanbaai'],
      sierra: ['Hochfels', 'Valcresta', 'Rocca Alta', 'Adlerhorn', 'Kaltberg', 'Montfroid'],
      valle: ['Goldau', 'Campodoro', 'Weizenfeld', 'Vallmansa', 'Bloemendal', 'Saint-Isidore-du-Val'],
      llanero: ['Großhof', 'Pusztavár', 'Weidenau', 'Champlat', 'Prato Lungo', 'Sonnenfeld'],
      minero: ['Tiefgrube', 'Silberberg', 'Altmine', 'Saint-Laurent-des-Mines', 'Schwarzstein', 'Miniera Vecchia'],
      costero: ['Wildstrand', 'Calablu', 'Punta Corallo', 'Baie Sereine', 'Weißsand', 'Sonnenbucht'],
    },
    banks: {
      fomento: ['Municipal Development Bank', 'Public Works Credit Institute', 'Local Cohesion Fund'],
      comercial: ['Continental Bank AG', 'Banca Mercantile Unita', 'Banque du Commerce', 'Hanseatic Trade Bank'],
      regional: ['Regionalbank Süd', 'Cassa Rurale del Lago', 'Banque Rurale du Midi', 'Bergbank'],
      cooperativa: ['Genossenschaftsbank Fortschritt', 'Cooperativa di Credito Solidale', 'Caisse Mutuelle du Val', 'Spółdzielczy Bank Ludowy'],
      tesoreria: ['Treasury Desk — Continental Bank', 'Interbank Liquidity Line', 'Corporate Banking Express'],
      financiera: ['QuickKapital GmbH', 'Credito Lampo', 'Instant Capital SARL', 'Blitz Finanz'],
    },
    lenders: ['Atlantic Capital S.A.', 'CivitasCredit B.V.', 'Fondo Investitori del Sud', 'Global Express Bank', 'Horizon Financial Group', 'Nordic Credit Union', 'Prestito Più', 'International Local Investment Bank'],
    mottos: LATIN_MOTTOS,
    outlets: [
      { es: 'Radio Libertà', en: 'Radio Libertà' },
      { es: 'Le Courrier du Val', en: 'Le Courrier du Val' },
      { es: 'Der Talbote', en: 'Der Talbote' },
      { es: 'Kanal 7', en: 'Kanal 7' },
      { es: 'La Voce del Borgo', en: 'La Voce del Borgo' },
      { es: 'Noticias Regionales', en: 'Regional News' },
    ],
  },
};

let C = CULTURES.co;
let SUFFIXES = ['S.A.S.', 'Ltda.', 'S.A.', '& Cía.', 'Hnos.'];
let cultureId = 'co';
onCountry((c) => {
  cultureId = CULTURES[c.culture] ? c.culture : 'co';
  C = CULTURES[cultureId];
  SUFFIXES = c.suffixes;
});
export const culture = () => cultureId;

export function person(rng) {
  const female = rng.chance(0.5);
  const first = rng.pick(female ? C.f : C.m);
  const a = rng.pick(C.last);
  if (C.surnames === 1) return { name: `${first} ${a}`, short: `${first} ${a}`, female };
  let b = rng.pick(C.last);
  if (b === a) b = rng.pick(C.last);
  return { name: `${first} ${a} ${b}`, short: `${first} ${a}`, female };
}

/** v0.6.0: nombre del alcalde o la alcaldesa (nombre y primer apellido), sorteado en la cultura del país. */
export function mayorName(rng, female) {
  return `${rng.pick(female ? C.f : C.m)} ${rng.pick(C.last)}`;
}

export function companyName(rng) {
  if (C.company) return C.company(rng, SUFFIXES, C.last);
  const type = rng.pick(C.coType);
  let name = rng.pick(C.coName);
  if (rng.chance(0.3)) name = rng.pick(C.last);
  return `${type} ${name} ${rng.pick(SUFFIXES)}`;
}

/** Nombre de municipio al azar (el de la partida, o el de otra cultura para la pantalla de inicio). */
export const cityName = (rng, cult = cultureId) => (CULTURES[cult] || C).city(rng);
/** Cultura de nombres de un país sin cambiar el país en curso. */
export const cultureOf = (c) => (CULTURES[c] ? c : 'co');

export const neighborNames = (id) => C.neighbors[id];
export const bankNames = (type) => C.banks[type];
export const offerLenders = () => C.lenders;
export const mottos = () => C.mottos;
export const outlets = () => C.outlets;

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
