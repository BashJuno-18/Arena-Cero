// Motor de audio 100 % sintetizado con Web Audio (sin archivos externos).
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.ready = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 24;
    comp.ratio.value = 8;
    comp.attack.value = 0.003;
    comp.release.value = 0.28;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    this.noiseBuffer = this._makeNoise(2);
    this._startAmbient();
    this.ready = true;
  }

  now() { return this.ctx ? this.ctx.currentTime : 0; }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.now(), 0.05);
    }
    return this.muted;
  }

  _makeNoise(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _tone({ freq = 440, end = null, dur = 0.15, gain = 0.1, type = 'sine', delay = 0, filter = 0 }) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  _noise({ dur = 0.1, gain = 0.2, type = 'bandpass', freq = 1200, freqEnd = null, q = 1, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
    filter.Q.value = q;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  _startAmbient() {
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 3);
    bus.connect(this.master);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 200;
    lp.Q.value = 3;
    lp.connect(bus);

    const mkOsc = (freq, detune, gain) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g);
      g.connect(lp);
      o.start();
    };
    mkOsc(55, 0, 0.028);
    mkOsc(82.4, 8, 0.018);
    mkOsc(110, -6, 0.008);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 80;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start();

    // Viento metálico
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 380;
    bp.Q.value = 0.5;
    const wg = ctx.createGain();
    wg.gain.value = 0.03;
    wind.connect(bp);
    bp.connect(wg);
    wg.connect(bus);
    wind.start();

    // Pulso lento de "reactor"
    const pulse = ctx.createOscillator();
    pulse.type = 'sine';
    pulse.frequency.value = 36;
    const pg = ctx.createGain();
    pg.gain.value = 0.018;
    pulse.connect(pg);
    pg.connect(bus);
    pulse.start();

    this.ambientBus = bus;
  }

  /* ── Efectos del jugador ───────────────────────────────────── */

  shot() {
    if (!this.ctx || this.muted) return;
    const p = 0.94 + Math.random() * 0.12;
    this._noise({ dur: 0.11, gain: 0.26, type: 'bandpass', freq: 1500 * p, freqEnd: 320, q: 0.7 });
    this._tone({ freq: 210 * p, end: 58, dur: 0.15, gain: 0.2, type: 'triangle' });
    this._tone({ freq: 3400 * p, end: 1300, dur: 0.05, gain: 0.05, type: 'square' });
  }

  enemyShot() {
    if (!this.ctx || this.muted) return;
    const p = 0.9 + Math.random() * 0.15;
    this._noise({ dur: 0.13, gain: 0.18, type: 'bandpass', freq: 850 * p, freqEnd: 220, q: 1.1 });
    this._tone({ freq: 150 * p, end: 48, dur: 0.16, gain: 0.14, type: 'sawtooth', filter: 900 });
  }

  hit() {
    this._tone({ freq: 1900, end: 1300, dur: 0.05, gain: 0.07, type: 'square' });
    this._noise({ dur: 0.04, gain: 0.05, type: 'highpass', freq: 2600 });
  }

  headshot() {
    this._tone({ freq: 2600, end: 1800, dur: 0.07, gain: 0.09, type: 'square' });
    this._tone({ freq: 1300, end: 900, dur: 0.1, gain: 0.06, type: 'triangle' });
  }

  hurt() {
    this._tone({ freq: 120, end: 42, dur: 0.28, gain: 0.28, type: 'sine' });
    this._noise({ dur: 0.18, gain: 0.14, type: 'lowpass', freq: 900, freqEnd: 200, q: 0.8 });
  }

  empty() {
    this._tone({ freq: 2200, end: 1500, dur: 0.035, gain: 0.06, type: 'square' });
  }

  reload() {
    const t = 0.02;
    this._noise({ dur: 0.05, gain: 0.12, type: 'bandpass', freq: 2200, q: 2, delay: t });
    this._tone({ freq: 420, end: 260, dur: 0.06, gain: 0.07, type: 'square', delay: t });
    this._noise({ dur: 0.06, gain: 0.1, type: 'bandpass', freq: 1400, q: 2, delay: t + 0.32 });
    this._tone({ freq: 700, end: 500, dur: 0.05, gain: 0.06, type: 'square', delay: t + 0.34 });
    this._noise({ dur: 0.05, gain: 0.12, type: 'bandpass', freq: 2600, q: 3, delay: t + 1.02 });
    this._tone({ freq: 950, end: 700, dur: 0.07, gain: 0.08, type: 'square', delay: t + 1.05 });
  }

  step() {
    this._noise({ dur: 0.07, gain: 0.035, type: 'lowpass', freq: 420, freqEnd: 120, q: 0.6 });
  }

  kill() {
    this._tone({ freq: 523, dur: 0.1, gain: 0.08, type: 'triangle' });
    this._tone({ freq: 784, dur: 0.12, gain: 0.08, type: 'triangle', delay: 0.09 });
    this._tone({ freq: 1046, dur: 0.2, gain: 0.07, type: 'triangle', delay: 0.19 });
    this._noise({ dur: 0.35, gain: 0.1, type: 'lowpass', freq: 1200, freqEnd: 100, q: 0.6, delay: 0.02 });
  }

  roundStart() {
    this._tone({ freq: 220, end: 440, dur: 0.18, gain: 0.07, type: 'sawtooth', filter: 1400 });
    this._tone({ freq: 440, end: 660, dur: 0.22, gain: 0.06, type: 'sawtooth', filter: 1800, delay: 0.16 });
  }

  gameOver() {
    this._tone({ freq: 300, end: 70, dur: 1.1, gain: 0.16, type: 'sawtooth', filter: 700 });
    this._noise({ dur: 1.0, gain: 0.08, type: 'lowpass', freq: 500, freqEnd: 80, q: 0.7 });
  }

  ui() {
    this._tone({ freq: 880, end: 1200, dur: 0.07, gain: 0.05, type: 'square' });
  }
}
