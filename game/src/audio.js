// LILYPAD DUEL — sound. One job: every sound effect, synthesized live
// with WebAudio. No audio files, no network: pure oscillators and noise.
// The context is created lazily on the first user gesture; every call is
// guarded so a headless screenshot run never throws.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // Call from a real key/click gesture; browsers block audio before one.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  // One short oscillator blip with an envelope.
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol || 0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  // A burst of filtered noise (impacts, splashes).
  noise(dur, vol, cutoff) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff || 900;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  hit() {
    this.noise(0.09, 0.24, 1200);
    this.tone(190, 0.1, 'square', 0.12, 70);
  }

  block() {
    this.tone(320, 0.07, 'triangle', 0.12, 240);
    this.noise(0.05, 0.1, 2400);
  }

  jump() {
    this.tone(280, 0.14, 'sine', 0.1, 560);
  }

  dash() {
    this.noise(0.08, 0.1, 1800);
  }

  ko() {
    this.noise(0.5, 0.3, 500);
    this.tone(120, 0.5, 'sawtooth', 0.16, 40);
  }

  super() {
    this.tone(220, 0.4, 'sawtooth', 0.14, 880);
    this.tone(440, 0.4, 'square', 0.07, 1760);
  }

  round() {
    this.tone(523, 0.12, 'triangle', 0.14);
    setTimeout(() => this.tone(659, 0.16, 'triangle', 0.14), 110);
  }

  ui() {
    this.tone(660, 0.06, 'triangle', 0.1);
  }
}
