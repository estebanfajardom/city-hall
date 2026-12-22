// Efectos de sonido sintetizados con Web Audio: sin archivos de audio.
import { audio, noiseBuffer } from './audio.js';

function env(a, peak, attack, decay, t) {
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, t + attack + decay);
  g.connect(a.sfx);
  return g;
}

function noise(a, dur, type, freq, q, peak, t = a.ctx.currentTime, attack = 0.005) {
  const src = a.ctx.createBufferSource();
  src.buffer = noiseBuffer(a.ctx, dur);
  const f = a.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  src.connect(f).connect(env(a, peak, attack, dur, t));
  src.start(t);
}

function tone(a, type, from, to, dur, peak, t = a.ctx.currentTime) {
  const o = a.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(env(a, peak, 0.004, dur, t));
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  enabled: true,

  play(fn) {
    if (!this.enabled) return;
    const a = audio();
    if (a) fn(a, a.ctx.currentTime);
  },

  // Golpe de sello: "thump" grave + chasquido del caucho
  stamp() {
    this.play((a, t) => {
      tone(a, 'sine', 150, 45, 0.18, 0.7, t);
      noise(a, 0.07, 'lowpass', 1400, 0.7, 0.35, t);
    });
  },

  // Papel deslizándose
  paper() {
    this.play((a, t) => noise(a, 0.24, 'bandpass', 3200, 0.8, 0.14, t, 0.03));
  },

  // Sobre abriéndose: rasgado + papel
  envelope() {
    this.play((a, t) => {
      noise(a, 0.18, 'highpass', 2500, 0.7, 0.12, t, 0.02);
      noise(a, 0.3, 'bandpass', 1800, 1.2, 0.1, t + 0.15, 0.05);
    });
  },

  // Carpeta de cuero: golpe sordo + roce
  folder() {
    this.play((a, t) => {
      tone(a, 'sine', 110, 60, 0.12, 0.25, t);
      noise(a, 0.2, 'bandpass', 900, 0.9, 0.1, t + 0.05, 0.02);
    });
  },

  // Teléfono: dos timbres cortos
  phone() {
    this.play((a, t) => {
      for (const d of [0, 0.12]) {
        tone(a, 'triangle', 880, 880, 0.08, 0.06, t + d);
        tone(a, 'triangle', 1320, 1320, 0.08, 0.04, t + d);
      }
    });
  },

  // Monedas: desembolso de un crédito
  coins() {
    this.play((a, t) => {
      for (let i = 0; i < 5; i++) {
        const f = 2400 + Math.random() * 1600;
        tone(a, 'sine', f, f * 0.98, 0.12, 0.05, t + i * 0.06 + Math.random() * 0.02);
      }
    });
  },

  // Pluma firmando: roces rápidos
  pen() {
    this.play((a, t) => {
      for (let i = 0; i < 4; i++) noise(a, 0.09, 'bandpass', 4500 + i * 300, 2, 0.06, t + i * 0.1, 0.02);
    });
  },

  // Periódico desplegándose
  newspaper() {
    this.play((a, t) => {
      noise(a, 0.4, 'bandpass', 1500, 0.6, 0.16, t, 0.06);
      noise(a, 0.25, 'highpass', 3000, 0.6, 0.08, t + 0.2, 0.03);
    });
  },

  // Clic suave de interfaz
  click() {
    this.play((a, t) => tone(a, 'sine', 900, 600, 0.05, 0.05, t));
  },

  // Sirena de emergencia (v0.7): dos tonos que suben y bajan
  siren() {
    this.play((a, t) => {
      for (let i = 0; i < 3; i++) {
        tone(a, 'triangle', 620, 920, 0.42, 0.07, t + i * 0.5);
        tone(a, 'triangle', 920, 620, 0.08, 0.05, t + i * 0.5 + 0.42);
      }
    });
  },

  // Radio: la cuadrilla sale
  dispatch() {
    this.play((a, t) => {
      noise(a, 0.08, 'bandpass', 2200, 3, 0.08, t, 0.01);
      tone(a, 'square', 1200, 1200, 0.05, 0.03, t + 0.09);
    });
  },

  // Error / no se puede
  nope() {
    this.play((a, t) => tone(a, 'triangle', 220, 160, 0.18, 0.08, t));
  },
};
