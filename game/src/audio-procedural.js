// audio-procedural.js — every sound is synthesised: piston engine, prop wash,
// fjord wind, ring chimes, flare radio blips, stall horn and the touchdown
// ski-scrape. No audio files, starts on the first user gesture.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { return false; }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }
  function blip(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    start: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    update(throttle, speed, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speed * 0.0011) : 0, t, 0.15);
    },
    ring() { blip(880, 0.28, 'sine', 0.14); setTimeout(() => blip(1318, 0.34, 'sine', 0.12), 90); },
    drop() { blip(420, 0.4, 'triangle', 0.12, 180); },
    rescue() { [659, 784, 988, 1318].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'sine', 0.13), i * 110)); },
    radio() { blip(1560, 0.07, 'square', 0.05); setTimeout(() => blip(1560, 0.07, 'square', 0.05), 130); },
    stall() { blip(1180, 0.16, 'square', 0.06); },
    scrape() { blip(140, 0.5, 'sawtooth', 0.1, 70); },
    touchdown() { blip(96, 0.4, 'sine', 0.2, 54); setTimeout(() => blip(784, 0.3, 'sine', 0.1), 160); },
    crash() { blip(70, 0.9, 'sawtooth', 0.22, 34); },
    medal() { [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => blip(f, 0.36, 'triangle', 0.12), i * 120)); },
  };
}
