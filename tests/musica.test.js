// Prueba que la música cambie de ánimo cuando cambia el estrés, que lo haga pronto y que entre
// peor vaya la partida, más rápido suene. (En Node no hay Web Audio: se prueba la lógica, no el sonido.)
import { music, TEMPO, MOODS } from '../js/music.js';

const assert = (cond, msg) => {
  if (!cond) {
    console.error('FALLA:', msg);
    process.exit(1);
  }
};

// Compases que tarda en llegar a `mood` (máximo `limit`)
function barsUntil(mood, limit = 8) {
  for (let i = 1; i <= limit; i++) {
    music.advanceBar();
    if (music.mood === mood) return i;
  }
  return Infinity;
}

for (const seed of [1, 2, 3, 99, 12345]) {
  music.setSeed(seed);
  music.setStress(0, true);
  assert(music.mood === 'calm', `semilla ${seed}: no arrancó tranquila`);

  music.setStress(0.45);
  assert(barsUntil('uneasy') <= 2, `semilla ${seed}: no pasó a inquieta en 2 compases`);
  music.setStress(0.7);
  assert(barsUntil('tense') <= 2, `semilla ${seed}: no pasó a tensa en 2 compases`);
  music.setStress(0.58); // histéresis: un poco más abajo del límite sigue tensa
  barsUntil('none', 4);
  assert(music.mood === 'tense', `semilla ${seed}: salió de tensa con 0,58 (debería aguantar)`);
  music.setStress(0.95);
  assert(barsUntil('crisis') <= 2, `semilla ${seed}: no pasó a crisis en 2 compases`);
  music.setStress(0.8); // histéresis de crisis
  barsUntil('none', 4);
  assert(music.mood === 'crisis', `semilla ${seed}: salió de crisis con 0,8 (debería aguantar)`);
  music.setStress(0.3); // de crisis a la franja de histéresis (0,25–0,32): tiene que bajar
  assert(barsUntil('uneasy') <= 2, `semilla ${seed}: de crisis con 0,3 no bajó a inquieta`);
  music.setStress(0.1);
  assert(barsUntil('calm') <= 2, `semilla ${seed}: no volvió a tranquila en 2 compases`);
  // Desde cualquier ánimo, cualquier estrés termina en el ánimo que le toca (sin quedarse pegado)
  for (const from of [0, 0.45, 0.7, 0.95]) {
    for (let s = 0; s <= 1.0001; s += 0.05) {
      music.setStress(from, true);
      music.setStress(s);
      barsUntil('none', 4);
      const settled = music.targetMood() === music.mood;
      assert(settled, `semilla ${seed}: de ${from} a ${s.toFixed(2)} quedó en ${music.mood}`);
    }
  }
  music.setStress(0.7, true);
  assert(music.mood === 'tense', `semilla ${seed}: setStress(…, true) no cambió de una`);
}

// Entre más estrés, más rápido: el tempo nunca baja al subir el estrés, y en crisis pega un salto.
music.setStress(0, true);
let prev = 0;
for (let s = 0; s <= 1.0001; s += 0.01) {
  music.setStress(s, true);
  const bpm = music.targetTempo();
  assert(bpm >= prev - 1e-9, `el tempo baja al subir el estrés (${s.toFixed(2)}: ${prev} → ${bpm})`);
  prev = bpm;
}
assert(TEMPO.crisis[0] - TEMPO.tense[1] >= 20, 'la crisis no pega un salto de tempo claro');
assert(TEMPO.crisis[1] >= 2.5 * TEMPO.calm[0], 'al borde de la quiebra no suena bastante más rápido que en calma');
assert(MOODS.length === 4, 'deberían ser 4 ánimos');
console.log(`Música: 4 ánimos, cambio en ≤ 2 compases, tempo ${TEMPO.calm[0]} → ${TEMPO.crisis[1]} bpm según el estrés.`);
console.log('OK');
