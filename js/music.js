// Música generativa (sin archivos, sin derechos de autor).
// Compone en vivo con Web Audio: pads, un "piano" suave, bajo y, cuando la partida se
// complica, un pulso grave y un tic-tac. El ánimo depende de `stress` (0 = tranquilo,
// 1 = crisis) y la tonalidad y los patrones salen de una semilla distinta en cada partida.
import { audio } from './audio.js';
import { Rng } from './rng.js';

const QUALITY = {
  maj: [0, 4, 7],
  m: [0, 3, 7],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  maj9: [0, 4, 7, 11, 14],
  sus: [0, 5, 7, 10],
  m9: [0, 3, 7, 10, 14],
  dim: [0, 3, 6],
};

// Progresiones por ánimo: [grado en semitonos desde la tónica, calidad]
const PROGRESSIONS = {
  calm: [
    [[0, 'maj7'], [9, 'm7'], [5, 'maj7'], [7, 'sus']],
    [[0, 'maj9'], [4, 'm7'], [5, 'maj7'], [2, 'm7']],
    [[5, 'maj7'], [0, 'maj7'], [9, 'm7'], [7, 'sus']],
    [[0, 'maj7'], [2, 'm7'], [4, 'm7'], [5, 'maj9']],
  ],
  uneasy: [
    [[0, 'm9'], [5, 'sus'], [3, 'maj7'], [10, 'maj']],
    [[0, 'm7'], [8, 'maj7'], [5, 'm7'], [7, 'sus']],
    [[0, 'm7'], [3, 'maj7'], [10, 'sus'], [5, 'm7']],
  ],
  tense: [
    [[0, 'm'], [1, 'maj'], [0, 'm'], [8, 'maj']],
    [[0, 'm'], [6, 'dim'], [5, 'm'], [1, 'maj']],
    [[0, 'm'], [8, 'maj'], [1, 'maj'], [7, 'maj']],
  ],
};

const SCALES = {
  calm: [0, 2, 4, 7, 9], // pentatónica mayor
  uneasy: [0, 2, 3, 5, 7, 9, 10], // dórico
  tense: [0, 1, 3, 5, 7, 8, 10], // frigio
  crisis: [0, 1, 3, 5, 6, 8, 10], // locrio
};
PROGRESSIONS.crisis = PROGRESSIONS.tense;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, x) => a + (b - a) * clamp01(x);

// Cuatro ánimos que se tienen que distinguir sin prestar atención. El tempo no es fijo: dentro de
// cada ánimo sube con el estrés, y al entrar en crisis pega un salto (como cuando se acaba el
// tiempo en los juegos de plataformas). [bpm con el mínimo estrés del ánimo, bpm con el máximo]
export const TEMPO = { calm: [64, 70], uneasy: [78, 92], tense: [104, 128], crisis: [150, 176] };
const RANGE = { calm: [0, 0.32], uneasy: [0.32, 0.62], tense: [0.62, 0.85], crisis: [0.85, 1] };
export const MOODS = Object.keys(TEMPO);
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

class MusicEngine {
  constructor() {
    this.enabled = false;
    this.stress = 0;
    this.mood = 'calm';
    this.tempo = TEMPO.calm[0];
    this.timer = null;
    this.setSeed(1);
  }

  setSeed(seed) {
    this.rng = new Rng(seed);
    this.root = 50 + this.rng.int(0, 7); // tónica entre D3 y A3
    this.pickProgression();
  }

  // En crisis los acordes cambian cada compás (el doble de rápido) y todo sube medio tono.
  get barsPerChord() {
    return this.mood === 'crisis' ? 1 : 2;
  }
  get key() {
    return this.root + (this.mood === 'crisis' ? 1 : 0);
  }

  pickProgression() {
    this.prog = this.rng.pick(PROGRESSIONS[this.mood]);
    this.bar = 0;
    this.patterns = this.prog.map(() => this.makePattern());
  }

  makePattern() {
    const density = { calm: 0.35, uneasy: 0.45, tense: 0.6, crisis: 1 }[this.mood];
    const steps = [];
    for (let i = 0; i < 8; i++) steps.push(i === 0 || this.rng.chance(density));
    return steps;
  }

  /** `now`: cambiar de ánimo ya (p. ej. al final de la partida) en vez de esperar al próximo acorde. */
  setStress(s, now = false) {
    this.stress = clamp01(s);
    if (now) this.checkMood();
  }

  // Con histéresis para no saltar de un lado a otro cuando el estrés ronda un límite.
  targetMood() {
    const s = this.stress;
    if (s >= 0.85) return 'crisis';
    if (this.mood === 'crisis' && s > 0.78) return 'crisis';
    if (s > 0.62) return 'tense';
    if (this.mood === 'tense' && s > 0.52) return 'tense';
    if (s > 0.32) return 'uneasy';
    if (s < 0.25) return 'calm';
    // Entre 0,25 y 0,32 se queda como está, salvo si venía de tensa o crisis: baja a inquieta
    return this.mood === 'tense' || this.mood === 'crisis' ? 'uneasy' : this.mood;
  }

  /** Tempo al que va la música con el estrés actual (sube dentro de cada ánimo). */
  targetTempo() {
    const [lo, hi] = TEMPO[this.mood];
    const [a, b] = RANGE[this.mood];
    return lerp(lo, hi, (this.stress - a) / (b - a));
  }

  checkMood() {
    const mood = this.targetMood();
    if (mood === this.mood) return false;
    if (mood === 'crisis') this.alarmPending = true;
    this.mood = mood;
    this.tempo = this.targetTempo(); // al cambiar de ánimo, el tempo salta de una
    this.pickProgression();
    return true;
  }

  start() {
    const a = audio();
    if (!a || this.timer) return;
    this.enabled = true;
    this.next = a.ctx.currentTime + 0.2;
    this.step = 0;
    this.melodyNote = 2;
    this.timer = setInterval(() => this.tick(), 60);
    // Al cambiar de pestaña el navegador frena los temporizadores (1 vez por segundo) y las notas se
    // atrasan; al volver sonaban todas juntas y luego entrecortado (lo reportó un jugador). Ahora se
    // pausa al esconder la pestaña y se retoma limpio al volver.
    if (!this.onVisibility && typeof document !== 'undefined') {
      this.onVisibility = () => {
        if (!this.enabled) return;
        if (document.hidden) {
          clearInterval(this.timer);
          this.timer = null;
        } else if (!this.timer) {
          const resumed = a.ctx.state === 'running' ? Promise.resolve() : a.ctx.resume();
          resumed.catch(() => {}).finally(() => {
            if (!this.enabled || this.timer || document.hidden) return;
            this.next = a.ctx.currentTime + 0.1;
            this.timer = setInterval(() => this.tick(), 60);
          });
        }
      };
      document.addEventListener('visibilitychange', this.onVisibility);
    }
  }

  stop() {
    this.enabled = false;
    clearInterval(this.timer);
    this.timer = null;
  }

  tick() {
    const a = audio();
    if (!a || a.ctx.state !== 'running') return;
    // Si el reloj se atrasó (pestaña en segundo plano, equipo lento), se saltan las notas perdidas
    // en vez de tocarlas todas de golpe
    if (this.next < a.ctx.currentTime - 0.05) this.next = a.ctx.currentTime + 0.05;
    while (this.next < a.ctx.currentTime + 0.25) {
      this.schedule(this.step, this.next);
      // Dentro de un ánimo el tempo se acerca al objetivo poco a poco (acelerando, no a saltos)
      this.tempo += (this.targetTempo() - this.tempo) * 0.08;
      this.next += 60 / this.tempo / 2; // corcheas
      this.step = (this.step + 1) % 8;
      if (this.step === 0) this.advanceBar();
    }
  }

  advanceBar() {
    this.bar += 1;
    // En cada cambio de acorde se revisa el ánimo; si cambió, arranca de una con progresión
    // nueva. Si no, al terminar el ciclo se elige otra progresión.
    if (this.bar % this.barsPerChord === 0 && this.checkMood()) return;
    if (this.bar >= this.prog.length * this.barsPerChord) this.pickProgression();
  }

  chordIndex() {
    return Math.floor(this.bar / this.barsPerChord) % this.prog.length;
  }

  chord() {
    const [deg, q] = this.prog[this.chordIndex()];
    return QUALITY[q].map((i) => this.key + deg + i);
  }

  schedule(step, t) {
    const a = audio();
    const beat = 60 / this.tempo / 2;
    const notes = this.chord();
    const chordIdx = this.chordIndex();
    const mood = this.mood;
    const crisis = mood === 'crisis';
    const dark = mood === 'tense' || crisis;

    // Al entrar en crisis: alarma corta que sube ("¡apúrele!")
    if (this.alarmPending) {
      this.alarmPending = false;
      [0, 3, 6, 9, 12].forEach((d, i) => this.alarm(a, this.key + 36 + d, t + i * 0.075, 0.09));
    }

    if (step === 0 && this.bar % this.barsPerChord === 0) {
      this.pad(a, notes, t, beat * 8 * this.barsPerChord, crisis ? 0.35 : dark ? 0.5 : mood === 'uneasy' ? 0.75 : 1);
      this.bass(a, notes[0] - 24, t, beat * 6);
    }
    if (crisis) {
      // Bajo empujando en cada tiempo, saltando de octava
      if (step % 2 === 0 && step) this.bass(a, notes[0] - (step === 4 ? 24 : 12), t, beat * 1.6, 0.75);
    } else if (step === 4 && mood !== 'calm') this.bass(a, notes[0] - 24, t, beat * 3, 0.6);

    // Arpegio de "piano" según el patrón del compás (en crisis, en todas las corcheas y cortito)
    if (this.patterns[chordIdx][step]) {
      const n = notes[(step + this.bar) % notes.length] + 12;
      this.piano(a, n, t, (crisis ? 0.09 : 0.11) + this.rng.next() * 0.05, crisis ? 0.35 : 1.8);
    }

    // Melodía ocasional (caminata aleatoria sobre la escala)
    if ((step === 2 || step === 6) && this.rng.chance(mood === 'calm' ? 0.35 : 0.25)) {
      const scale = SCALES[mood];
      this.melodyNote = Math.max(0, Math.min(scale.length * 2 - 1, this.melodyNote + this.rng.int(-2, 2)));
      const oct = Math.floor(this.melodyNote / scale.length);
      const n = this.key + 24 + scale[this.melodyNote % scale.length] + oct * 12;
      this.piano(a, n, t, 0.09);
    }

    // Tensión: pulso grave en corcheas y tic-tac, que crecen con el estrés
    if (this.stress > 0.45) {
      const amt = clamp01((this.stress - 0.45) / 0.4);
      this.pulse(a, this.key - 12, t, beat * 0.9, 0.09 * amt);
      if (crisis || step % 2 === 0) this.tickTock(a, t, 0.08 * amt, step % 2 === 0);
    }
    // Latido ("pum-pum"): en tensión dos veces por compás; en crisis en cada tiempo
    if (dark && (crisis ? step % 2 === 0 : step % 4 < 2)) this.heart(a, t, step % 4 === 0 ? 1 : 0.6);
    // Crisis: sirena aguda de medio tono que no para
    if (crisis && step % 2 === 1) this.alarm(a, this.key + 36 + (step % 4 === 1 ? 0 : 1), t, 0.035);
  }

  voiceOut(a, node, sendRev = 0.6) {
    node.connect(a.music);
    const s = a.ctx.createGain();
    s.gain.value = sendRev;
    node.connect(s).connect(a.reverb);
  }

  pad(a, notes, t, dur, bright) {
    const out = a.ctx.createGain();
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700 + 900 * bright;
    f.Q.value = 0.5;
    const attack = Math.min(1.4, dur * 0.35); // acordes cortos (crisis) entran más rápido
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.045, t + attack);
    out.gain.setValueAtTime(0.045, t + Math.max(attack, dur - 1));
    out.gain.linearRampToValueAtTime(0, t + dur + 0.6);
    f.connect(out);
    this.voiceOut(a, out, 0.8);
    for (const n of notes) {
      for (const det of [-7, 7]) {
        const o = a.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = midiHz(n);
        o.detune.value = det;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.7);
      }
    }
  }

  piano(a, n, t, vel, decay = 1.8) {
    const g = a.ctx.createGain();
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    f.connect(g);
    this.voiceOut(a, g, 0.7);
    const o1 = a.ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = midiHz(n);
    const o2 = a.ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = midiHz(n) * 2;
    const g2 = a.ctx.createGain();
    g2.gain.value = 0.25;
    o1.connect(f);
    o2.connect(g2).connect(f);
    o1.start(t);
    o2.start(t);
    o1.stop(t + decay + 0.1);
    o2.stop(t + decay + 0.1);
  }

  bass(a, n, t, dur, vel = 1) {
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12 * vel, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    this.voiceOut(a, g, 0.15);
    const o = a.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = midiHz(n);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  pulse(a, n, t, dur, vel) {
    const g = a.ctx.createGain();
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    f.Q.value = 4;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    f.connect(g);
    this.voiceOut(a, g, 0.2);
    const o = a.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = midiHz(n);
    o.connect(f);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  heart(a, t, vel) {
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.32 * vel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    this.voiceOut(a, g, 0.1);
    const o = a.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(78, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.35);
  }

  alarm(a, n, t, vel) {
    const g = a.ctx.createGain();
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 3200;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.12);
    f.connect(g);
    this.voiceOut(a, g, 0.25);
    const o = a.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = midiHz(n);
    o.connect(f);
    o.start(t);
    o.stop(t + 0.14);
  }

  tickTock(a, t, vel, high) {
    const len = 0.03;
    const buf = a.ctx.createBuffer(1, Math.floor(a.ctx.sampleRate * len), a.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    const f = a.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = high ? 4200 : 2800;
    f.Q.value = 6;
    const g = a.ctx.createGain();
    g.gain.value = vel;
    src.connect(f).connect(g);
    this.voiceOut(a, g, 0.3);
    src.start(t);
  }
}

export const music = new MusicEngine();
