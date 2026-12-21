// Contexto de audio compartido: bus de música (con reverberación) y bus de efectos.
let ctx = null;
let master = null;
let musicBus = null;
let sfxBus = null;
let reverb = null;

function makeImpulse(ac, seconds = 2.8, decay = 2.5) {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export function audio() {
  if (!ctx) {
    const C = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!C) return null;
    ctx = new C();
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -14;
    master.ratio.value = 3;
    master.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.5;
    musicBus.connect(master);

    const conv = ctx.createConvolver();
    conv.buffer = makeImpulse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    conv.connect(wet).connect(musicBus);
    reverb = conv;

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.8;
    sfxBus.connect(master);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    });
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
  return { ctx, music: musicBus, sfx: sfxBus, reverb };
}

export function setBusVolume(bus, v) {
  const a = audio();
  if (!a) return;
  const node = bus === 'music' ? a.music : a.sfx;
  node.gain.setTargetAtTime(v, a.ctx.currentTime, 0.2);
}

export function noiseBuffer(ac, seconds) {
  const buf = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * seconds)), ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
