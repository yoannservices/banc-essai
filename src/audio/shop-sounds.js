/* Sons d'atelier synthétisés : pose, cliquet, clic de la clé dynamométrique, cran de distribution, huile versée, purge, tampon. */
import { EngineSound } from './engine-sound.js';

export class Sound {
  constructor() { this.ctx = null; this.vol = 0.7; this.pouring = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const c = this.ctx = new AudioContext(); this.master = c.createGain(); this.master.gain.value = this.vol; this.master.connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
      this.engine = new EngineSound(c, this.master);
      if (this.pending) { this.engine.setEngine(...this.pending); this.pending = null; }
    } catch { this.ctx = null; /* pas d'audio : le jeu continue */ }
  }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  setEngine(E, fx) { if (this.engine) this.engine.setEngine(E, fx); else this.pending = [E, fx]; }
  hit(freq, dur, gain = 0.3, type = 'lowpass', q = 1, delay = 0) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  tone(freq, dur, gain = 0.2, type = 'sine', delay = 0) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  pose() { this.hit(260, 0.18, 0.5); this.tone(180, 0.12, 0.12, 'triangle'); this.hit(2400, 0.05, 0.12, 'bandpass', 3, 0.01); }
  tick() { this.hit(3600, 0.03, 0.18, 'bandpass', 6); }
  clic() { this.hit(5200, 0.025, 0.5, 'bandpass', 4); this.tone(2600, 0.05, 0.12, 'square'); }
  notch() { this.hit(1800, 0.05, 0.25, 'bandpass', 5); }
  remove() { this.hit(700, 0.12, 0.3); }
  stamp() { this.hit(180, 0.25, 0.8); this.hit(900, 0.08, 0.3, 'bandpass', 2); }
  error() { this.tone(160, 0.15, 0.12, 'square'); }
  pour(on, freq = 500) {
    const c = this.ctx; if (!c) return;
    if (on && !this.pouring) {
      const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 3; const g = c.createGain(); g.gain.value = 0;
      const lfo = c.createOscillator(); lfo.frequency.value = 7; const lg = c.createGain(); lg.gain.value = 0.08; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      s.connect(f); f.connect(g); g.connect(this.master); s.start(); g.gain.setTargetAtTime(0.1, c.currentTime, 0.05); this.pouring = { s, g, lfo };
    } else if (!on && this.pouring) { const p = this.pouring; p.g.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => { try { p.s.stop(); p.lfo.stop(); } catch { /* déjà arrêté */ } }, 300); this.pouring = null; }
  }
  hiss() { this.hit(6000, 0.6, 0.15, 'highpass', 0.7); }
}
