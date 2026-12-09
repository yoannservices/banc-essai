/* Son moteur calculé, sans fichier. Un tampon stéréo de 4 cycles de 720° est synthétisé à partir des explosions (ordre
   d'allumage, angles réels, cylindre mort = impulsion absente), bouclé, et lu à une vitesse proportionnelle au régime.
   Tout le timbre se déduit des données du moteur, jamais de son identifiant :
   - chaque banc a son propre collecteur : amplitude, timbre et retard légèrement différents, et sa place gauche / droite.
     Un V8 à vilebrequin croisé (intervalles 90-180-270-180 dans chaque banc) fait donc entendre son rythme irrégulier ;
   - cylindrée unitaire : grosses cylindrées = impulsions plus graves et plus longues ;
   - cylindrée totale : résonance principale d'échappement ; nombre de cylindres : formant haut et brillance ;
   - turbos : impulsions amorties par les turbines, son plus sourd, sifflement avec temps de réponse, décharge au lâcher.
   Couches ajoutées : admission, distribution, démarreur, claquement de bielle. */
import { firingEvents } from '../logic/dyno.js';
import { cylAngle } from '../engines/index.js';

const REF = 1200; // régime auquel le tampon est écrit (tr/min)
const CYC = 4;    // cycles par tampon : petites variations d'un cycle à l'autre, le son ne boucle pas mécaniquement
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* timbre déduit des données */
export function voice(E) {
  const n = E.n.cyl, unit = E.displacement / n, big = Math.sqrt(unit / 0.333), tb = E.L.turbos || 0;
  return {
    big, tb,
    ring: 170 / big / (tb ? 1.8 : 1),              // fréquence propre d'une impulsion au régime REF (Hz) ; turbines : impulsions étalées, plus graves
    tau: 0.0045 * big * (tb ? 1.6 : 1),            // décroissance d'une impulsion (s)
    f1: 40 + 110 / Math.sqrt(E.displacement),      // résonance principale d'échappement (Hz)
    f2: 240 + 32 * n,                              // formant haut (Hz)
    bright: (0.7 + 0.05 * n) / (1 + 0.5 * tb),     // ouverture du passe-bas ; les turbines mangent les aigus
    asym: tb ? 0.45 : 1,                           // écart entre collecteurs de bancs, en partie lissé par les turbines
  };
}

export class EngineSound {
  constructor(ctx, out) {
    this.ctx = ctx; const c = ctx, sr = c.sampleRate;
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(out);
    // chaîne d'échappement : résonances, puis saturation douce (bornée), puis passe-bas
    this.exG = c.createGain(); this.exG.gain.value = 0;
    this.res1 = c.createBiquadFilter(); this.res1.type = 'peaking'; this.res1.frequency.value = 110; this.res1.Q.value = 1.4; this.res1.gain.value = 7;
    this.res2 = c.createBiquadFilter(); this.res2.type = 'peaking'; this.res2.frequency.value = 420; this.res2.Q.value = 2; this.res2.gain.value = 4;
    this.shaper = c.createWaveShaper(); { const n = 1024, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; k[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } this.shaper.curve = k; }
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.7;
    this.mix = c.createGain(); this.mix.gain.value = 0.62;
    this.exG.connect(this.res1); this.res1.connect(this.res2); this.res2.connect(this.shaper); this.shaper.connect(this.lp); this.lp.connect(this.mix); this.mix.connect(this.out);
    // bruits : admission, distribution, souffle de turbo
    const nb = c.createBuffer(1, sr * 2, sr), d = nb.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    this.noiseBuf = nb;
    const noise = (f, q, type = 'bandpass') => { const src = c.createBufferSource(); src.buffer = nb; src.loop = true; const bp = c.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q; const g = c.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(g); g.connect(this.out); src.start(); return { bp, g }; };
    this.intake = noise(400, 0.9); this.mech = noise(4800, 2.5); this.whoosh = noise(2600, 1.2);
    // démarreur : moteur électrique + pignon
    this.st = c.createOscillator(); this.st.type = 'sawtooth'; this.st.frequency.value = 95; this.stG = c.createGain(); this.stG.gain.value = 0;
    const stF = c.createBiquadFilter(); stF.type = 'lowpass'; stF.frequency.value = 900; this.st.connect(stF); stF.connect(this.stG); this.stG.connect(this.out); this.st.start();
    // turbos : deux sifflements légèrement désaccordés (battement quand il y en a plusieurs)
    this.tuG = c.createGain(); this.tuG.gain.value = 0; this.tuG.connect(this.out);
    this.tu = [0, 1].map(() => { const o = c.createOscillator(); o.type = 'sine'; o.connect(this.tuG); o.start(); return o; });
    this.src = null; this.knockSrc = null; this.crankSrc = null; this.turbos = 0; this.v = null; this.boost = 0; this.lastT = 0; this.lastTh = 0;
  }
  /* tampon de CYC cycles : impulsions d'échappement aux angles d'allumage, un collecteur par banc */
  cycle(E, events, combustion = true) {
    const c = this.ctx, sr = c.sampleRate, n = Math.round((120 / REF) * sr), N = n * CYC, buf = c.createBuffer(2, N, sr), chL = buf.getChannelData(0), chR = buf.getChannelData(1), V = this.v;
    const len = Math.min(N, Math.round(sr * 0.07)); let s = 3; const rnd = () => { s = (s * 16807) % 2147483647; return (s / 2147483647) * 2 - 1; };
    for (let cy = 0; cy < CYC; cy++) events.forEach((e, k) => {
      if (combustion && e.dead) return;
      const cd = E.L.cyl[e.cyl - 1], odd = (cd.bank % 2) * V.asym, pan = clamp(Math.sin(cylAngle(E.L, cd) * Math.PI / 180) * 1.6, -0.8, 0.8);
      const gL = Math.sqrt((1 - pan) / 2), gR = Math.sqrt((1 + pan) / 2);
      const amp = (combustion ? 1 : 0.35) * (1 - 0.22 * odd) * (1 + 0.04 * Math.sin(k * 2.3) + 0.035 * rnd());
      const f = combustion ? V.ring * (1 - 0.12 * odd) * (1 + 0.03 * Math.cos(k * 1.7)) : 70, tau = combustion ? V.tau : 0.006;
      const bass = combustion ? 0.7 * clamp(V.big - 0.8, 0, 1) : 0, nz = combustion ? (V.tb ? 0.12 : 0.3) : 0.1, atk = V.tb && combustion ? 0.0025 : 0;
      const t0 = Math.round(((cy * 720 + e.angle + 9 * odd) / 720) * n); // retard du collecteur du second banc
      for (let i = 0; i < len; i++) {
        const t = i / sr, j = (t0 + i) % N, env = Math.exp(-t / tau) * (atk ? 1 - Math.exp(-t / atk) : 1);
        const v = amp * (env * Math.sin(2 * Math.PI * f * t) + bass * Math.exp(-t / (tau * 2.6)) * Math.sin(2 * Math.PI * f * 0.42 * t) + nz * rnd() * Math.exp(-t / (tau * 0.45)));
        chL[j] += v * gL; chR[j] += v * gR;
      }
    });
    // normalisation sur la somme des bancs : même intensité quel que soit le nombre de cylindres
    let pk = 0, e2 = 0; for (let i = 0; i < N; i++) { const m = (chL[i] + chR[i]) / 2; pk = Math.max(pk, Math.abs(chL[i]), Math.abs(chR[i])); e2 += m * m; }
    const rms = Math.sqrt(e2 / N), g = rms > 0 ? Math.min(0.3 / rms, 0.98 / pk) : 0;
    for (let i = 0; i < N; i++) { chL[i] *= g; chR[i] *= g; }
    return buf;
  }
  knockBuf() { // claquement métallique une fois par tour
    const c = this.ctx, sr = c.sampleRate, n = Math.round((60 / REF) * sr), b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] = Math.exp(-t / 0.004) * (Math.sin(2 * Math.PI * 2300 * t) * 0.7 + Math.sin(2 * Math.PI * 3900 * t) * 0.3); }
    return b;
  }
  loop(buf, dest) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = 0.2; s.connect(dest); s.start(); return s; }
  /* (re)calcule les tampons pour ce moteur et ces défauts */
  setEngine(E, fx) {
    for (const k of ['src', 'crankSrc', 'knockSrc']) if (this[k]) { try { this[k].stop(); } catch { /* déjà arrêté */ } this[k] = null; }
    const V = this.v = voice(E), ev = firingEvents(E, fx);
    this.src = this.loop(this.cycle(E, ev, true), this.exG);
    this.crankG = this.crankG || (() => { const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.res1); return g; })();
    this.crankSrc = this.loop(this.cycle(E, ev, false), this.crankG);
    this.knockG = this.knockG || (() => { const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.out); return g; })();
    if (fx.knock) this.knockSrc = this.loop(this.knockBuf(), this.knockG);
    this.turbos = V.tb; this.boost = 0;
    this.res1.frequency.value = V.f1; this.res2.frequency.value = V.f2;
    this.redline = E.redline;
  }
  /* p : { rpm, load (0..1), throttle, state, knock, on } */
  update(p) {
    const t = this.ctx.currentTime, dt = clamp(t - this.lastT, 0, 0.1), k = 0.05, rate = Math.max(0.05, p.rpm / REF), run = p.state === 'marche' || p.state === 'mesure', crank = p.state === 'lancement', V = this.v || { bright: 1, tb: 0 };
    this.lastT = t;
    const set = (param, v, tc = k) => param.setTargetAtTime(v, t, tc);
    set(this.out.gain, p.on ? 1 : 0, 0.15);
    if (this.src) set(this.src.playbackRate, rate, 0.03);
    if (this.crankSrc) set(this.crankSrc.playbackRate, Math.max(0.05, (crank ? p.rpm : 0) / REF), 0.05);
    if (this.knockSrc) set(this.knockSrc.playbackRate, rate, 0.03);
    const load = run ? 0.25 + 0.75 * Math.max(p.load, p.throttle) : 0, red = this.redline || 6500;
    set(this.exG.gain, run ? (0.35 + 0.45 * load) * (V.tb ? 0.8 : 1) : 0);
    if (this.crankG) set(this.crankG.gain, crank ? 0.5 : 0);
    if (this.knockG) set(this.knockG.gain, run && p.knock ? 0.1 + 0.14 * load : 0);
    set(this.lp.frequency, Math.min(16000, (450 + p.rpm * 0.25 + load * 2000) * V.bright));
    set(this.intake.g.gain, run ? 0.02 + 0.1 * p.throttle * Math.min(1, p.rpm / (red * 0.75)) + 0.08 * p.load : 0);
    set(this.intake.bp.frequency, 250 + p.rpm * 0.08);
    set(this.mech.g.gain, run ? 0.006 + 0.02 * Math.min(1, p.rpm / red) : 0);
    set(this.stG.gain, crank ? 0.09 : 0, 0.03); set(this.st.frequency, crank ? 70 + p.rpm * 0.25 : 60);
    // turbos : pression visée selon régime et charge, atteinte avec un temps de réponse ; au-delà de 4, la seconde paire entre à 55 % du régime maxi
    let goal = 0;
    if (this.turbos && run) { goal = clamp((p.rpm - 0.25 * red) / (0.45 * red), 0, 1) * load; if (this.turbos >= 4 && p.rpm < 0.55 * red) goal *= 0.6; }
    const prev = this.boost; this.boost += (goal - this.boost) * (1 - Math.exp(-dt / (goal > this.boost ? 0.7 : 0.25)));
    if (this.turbos && prev > 0.4 && this.lastTh - p.throttle > 0.4 && p.throttle < 0.3) this.blowOff(prev);
    this.lastTh = p.throttle;
    const b = this.boost, tg = b * (0.012 + 0.004 * Math.min(4, this.turbos));
    set(this.tuG.gain, tg); set(this.tu[0].frequency, 1400 + b * 6200); set(this.tu[1].frequency, (1400 + b * 6200) * (this.turbos > 1 ? 1.013 : 1));
    set(this.whoosh.g.gain, b * 0.035 * Math.sqrt(Math.min(4, this.turbos))); set(this.whoosh.bp.frequency, 1800 + b * 2400);
  }
  blowOff(b) { // soupape de décharge au lâcher d'accélérateur
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.8; const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * b, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55); f.frequency.setTargetAtTime(900, t, 0.25);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t, 0.3); s.stop(t + 0.6);
  }
  bang() { // casse ou serrage : choc unique
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; const g = c.createGain();
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7); s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + 0.8);
  }
}
