// EMBERFALL — synthesized sound. No audio files: every effect is a short
// WebAudio oscillator or filtered-noise burst, started on first input.
const Audio = {
  ctx: null,

  ensure() {
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch (e) { /* audio is optional; the game plays silent */ }
  },

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(vol || 0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  },

  noise(dur, vol, lowFreq) {
    if (!this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = lowFreq || 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.15, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.ctx.destination);
      src.start(t0);
    } catch (e) { /* ignore */ }
  },

  chop() { this.noise(0.08, 0.2, 900); this.tone(140, 0.07, 'triangle', 0.1, 90); },
  pickup() { this.tone(620, 0.09, 'sine', 0.12, 940); },
  craft() { this.tone(330, 0.12, 'triangle', 0.14, 520); this.tone(520, 0.16, 'sine', 0.1, 780); },
  eat() { this.tone(420, 0.1, 'sine', 0.12, 600); },
  hurt() { this.tone(180, 0.25, 'sawtooth', 0.16, 70); this.noise(0.15, 0.12, 500); },
  hit() { this.noise(0.06, 0.18, 1600); },
  wolfDie() { this.tone(300, 0.3, 'sawtooth', 0.1, 90); },
  wolfGrowl() { this.tone(90, 0.5, 'sawtooth', 0.07, 60); },
  dawn() { this.tone(523, 0.3, 'sine', 0.08, 784); },
};
