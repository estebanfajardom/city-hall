// El tutorial es siempre la misma partida de práctica, aparte de la de verdad, y tiene que seguir
// enseñando lo que enseña. Si un cambio en la generación rompe esto, buscar otra semilla para
// TUTORIAL en js/game.js (que cumpla todo lo de abajo) y ajustar el texto de AGENTS.md.
import { tutorialGame, TUTORIAL, newGame } from '../js/game.js';
import { evaluateSite } from '../js/data/buildings.js';

const assert = (cond, msg) => {
  if (!cond) {
    console.error('FALLA:', msg);
    process.exit(1);
  }
};

const a = tutorialGame({ honorific: 'alcalde', months: 24 });
const b = tutorialGame({ honorific: 'alcaldesa', months: 12 });
const same = (x) => JSON.stringify({ map: x.map, inbox: x.inbox.map((d) => ({ ...d, body: undefined })), money: x.money });
assert(same(a) === same(b), 'el tutorial no es igual para todos (cambia con el trato o la duración)');
assert(a.cityName === TUTORIAL.cityName && a.difficulty === 'normal', 'el tutorial no es el municipio de práctica');

const kinds = a.inbox.map((d) => d.kind).join(',');
assert(kinds === 'letter,proposal,loanoffer,bribe,trade,proposal,policy', `orden de documentos del tutorial inesperado: ${kinds}`);
const lic = a.inbox[1];
const tile = a.map.tiles.find((t) => t.x === lic.x && t.y === lic.y);
assert(lic.claimedTerrain !== tile.terrain, 'la primera licencia del tutorial debería mentir en el estudio de suelos');
assert(evaluateSite(lic.type, a.map, lic.x, lic.y).bad > 0, 'la licencia mentirosa debería tener un problema real en el sitio');
// La oferta de crédito del tutorial: tasa promocional que se dispara (trampa en la letra pequeña)
const offer = a.inbox[2];
assert(offer.stepUp && offer.traps.join() === 'variable' && !offer.accel && !offer.balloon && !offer.waits, 'la oferta del tutorial debería tener solo la trampa de la tasa promocional');
assert(offer.fee < 0.05, 'la oferta del tutorial no debería esconder además una comisión enorme');
// El sobre del tutorial: un contratista ofrece efectivo (soborno)
assert(a.inbox[3].bribe === 'kickback', 'el sobre del tutorial debería ser el de un contratista');
const honest = a.inbox[5];
const t2 = a.map.tiles.find((t) => t.x === honest.x && t.y === honest.y);
assert(honest.claimedTerrain === t2.terrain, 'la segunda licencia del tutorial debería ser honesta');

// Una partida normal no se parece a la del tutorial
const real = newGame({ seed: 777 });
assert(JSON.stringify(real.map) !== JSON.stringify(a.map), 'la partida real salió con el plano del tutorial');
console.log(`Tutorial: ${TUTORIAL.cityName}, igual para todos; carta → licencia mentirosa → oferta de crédito con trampa → sobre sin remitente → convenio → licencia honesta → petición.`);
console.log('OK');
