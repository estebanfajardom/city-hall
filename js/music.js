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
};

const TEMPO = { calm: 68, uneasy: 76, tense: 92 };
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

class MusicEngine {
  constructor() {
    this.enabled = false;
    this.stress = 0;
    this.mood = 'calm';
    this.timer = null;
    this.setSeed(1);
  }

  setSeed(seed) {
    this.rng = new Rng(seed);
    this.root = 50 + this.rng.int(0, 7); // tónica entre D3 y A3
    this.pickProgression();
  }

  pickProgression() {
    this.prog = this.rng.pick(PROGRESSIONS[this.mood]);
    this.bar = 0;
    this.patterns = this.prog.map(() => this.makePattern());
  }

  makePattern() {
    const density = this.mood === 'calm' ? 0.35 : this.mood === 'uneasy' ? 0.45 : 0.55;
    const steps = [];
    for (let i = 0; i < 8; i++) steps.push(i === 0 || this.rng.chance(density));
    return steps;
  }

  setStress(s) {
    this.stress = Math.max(0, Math.min(1, s));
  }

  start() {
    const a = audio();
    if (!a || this.timer) return;
    this.enabled = true;
    this.next = a.ctx.currentTime + 0.2;
    this.step = 0;
    this.melodyNote = 2;
    this.timer = setInterval(() => this.tick(), 90);
  }

  stop() {
    this.enabled = false;
    clearInterval(this.timer);
    this.timer = null;
  }

  tick() {
    const a = audio();
    if (!a) return;
    while (this.next < a.ctx.currentTime + 0.3) {
      this.schedule(this.step, this.next);
      this.next += 60 / TEMPO[this.mood] / 2; // corcheas
      this.step = (this.step + 1) % 8;
      if (this.step === 0) this.advanceBar();
    }
  }

  advanceBar() {
    this.bar += 1;
    if (this.bar >= this.prog.length * 2) {
      // Cada ciclo se revisa el ánimo (con histéresis para no saltar de un lado a otro)
      const s = this.stress;
      const mood = s > 0.62 ? 'tense' : s > 0.32 ? 'uneasy' : s < 0.25 ? 'calm' : this.mood === 'tense' ? 'uneasy' : this.mood;
      this.mood = mood;
      this.pickProgression();
    }
  }

  chord() {
    const [deg, q] = this.prog[Math.floor(this.bar / 2) % this.prog.length];
    return QUALITY[q].map((i) => this.root + deg + i);
  }

  schedule(step, t) {
    const a = audio();
    const beat = 60 / TEMPO[this.mood] / 2;
    const notes = this.chord();
    const chordIdx = Math.floor(this.bar / 2) % this.prog.length;
    const tense = this.mood === 'tense';

    if (step === 0 && this.bar % 2 === 0) {
      this.pad(a, notes, t, beat * 16, tense ? 0.5 : this.mood === 'uneasy' ? 0.75 : 1);
      this.bass(a, notes[0] - 24, t, beat * 6);
    }
    if (step === 4 && this.mood !== 'calm') this.bass(a, notes[0] - 24, t, beat * 3, 0.6);

    // Arpegio de "piano" según el patrón del compás
    if (this.patterns[chordIdx][step]) {
      const n = notes[(step + this.bar) % notes.length] + 12;
      this.piano(a, n, t, 0.11 + this.rng.next() * 0.05);
    }

    // Melodía ocasional (caminata aleatoria sobre la escala)
    if ((step === 2 || step === 6) && this.rng.chance(this.mood === 'calm' ? 0.35 : 0.25)) {
      const scale = SCALES[this.mood];
      this.melodyNote = Math.max(0, Math.min(scale.length * 2 - 1, this.melodyNote + this.rng.int(-2, 2)));
      const oct = Math.floor(this.melodyNote / scale.length);
      const n = this.root + 24 + scale[this.melodyNote % scale.length] + oct * 12;
      this.piano(a, n, t, 0.09);
    }

    // Tensión: pulso grave en corcheas y tic-tac
    if (this.stress > 0.45) {
      const amt = Math.min(1, (this.stress - 0.45) / 0.4);
      this.pulse(a, this.root - 12, t, beat * 0.9, 0.05 * amt);
      if (step % 2 === 0) this.tickTock(a, t, 0.04 * amt, step % 4 === 0);
    }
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
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.045, t + 1.4);
    out.gain.setValueAtTime(0.045, t + dur - 1);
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

  piano(a, n, t, vel) {
    const g = a.ctx.createGain();
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.8);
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
    o1.stop(t + 1.9);
    o2.stop(t + 1.9);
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
