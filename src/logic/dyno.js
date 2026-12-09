/* Banc d'essai : courbe de couple, simulation pas à pas (déterministe, aucun tirage aléatoire), verdict. Pur, sans three. */
export const CH = 735.5; // W par cheval-vapeur
export const chOf = (nm, rpm) => nm * rpm * 2 * Math.PI / 60 / CH;

/* couple de base (N·m) : monte jusqu'au couple maxi, redescend jusqu'au régime de puissance maxi (où la puissance vaut la cible),
   puis chute plus vite jusqu'à la zone rouge : la puissance culmine au régime visé. */
export function baseTorque(E, rpm) {
  const Tn = E.torque.nm, rT = E.torque.rpm, rP = E.power.rpm, red = E.redline, idle = E.idle;
  const TP = E.power.ch * CH / (rP * 2 * Math.PI / 60);
  if (rpm <= rT) { const u = Math.max(0, (rT - rpm) / (rT - idle)); return Tn * (1 - 0.3 * u * u); }
  if (rpm <= rP) { const u = (rpm - rT) / (rP - rT); return Tn + (TP - Tn) * u * u; }
  const u = (rpm - rP) / Math.max(1, red - rP); return TP * (1 - 0.35 * u - 0.25 * u * u);
}
export const torqueAt = (E, fx, rpm) => baseTorque(E, rpm) * (1 - fx.loss);

/* grille de mesure : pas de 100 tr/min, plus le régime de puissance maxi s'il tombe entre deux pas (ex. 6 650) */
export const nextRpm = (E, r) => (r < E.power.rpm && r + 100 > E.power.rpm ? E.power.rpm : Math.floor(r / 100) * 100 + 100);

/* courbe mesurée (pleine charge) de 1 000 tr/min à la zone rouge */
export function curve(E, fx) {
  const pts = [];
  for (let r = 1000; r <= E.redline; r = nextRpm(E, r)) { const nm = torqueAt(E, fx, r); pts.push({ rpm: r, nm, ch: chOf(nm, r) }); }
  return pts;
}
export function peak(pts) {
  let p = pts[0], t = pts[0];
  for (const x of pts) { if (x.ch > p.ch) p = x; if (x.nm > t.nm) t = x; }
  return { ch: p.ch, rpmCh: p.rpm, nm: t.nm, rpmNm: t.rpm };
}

/* événements d'allumage d'un cycle de 720° pour le son : cylindre mort = explosion absente */
export const firingEvents = (E, fx) => E.fire.map((e) => ({ ...e, dead: fx.dead.includes(e.cyl) }));

export const SWEEP = 650;  // montée en régime pendant la mesure, tr/min par seconde
const CRANK = 220;         // régime de lancement au démarreur
const CATCH = 0.9;         // secondes de démarreur avant que le moteur parte

/* état : 'arret' | 'lancement' | 'marche' | 'mesure' | 'panne' ; panne = { why: 'serrage' | 'casse' | 'surchauffe' | 'bloque' | 'nedemarrepas' } */
export class Bench {
  constructor(E, fx) {
    this.E = E; this.fx = fx; this.state = 'arret'; this.rpm = 0; this.temp = 20; this.oilP = 0; this.t = 0; this.run = 0; this.crankT = 0;
    this.starter = false; this.pts = []; this.result = null; this.panne = null; this.events = []; this.load = 0; this.nm = 0;
  }
  setStarter(on) { this.starter = on && (this.state === 'arret' || this.state === 'lancement'); if (this.starter) this.state = 'lancement'; else if (this.state === 'lancement') this.state = 'arret'; }
  stop() { if (this.state !== 'panne') this.state = 'arret'; this.starter = false; }
  measure() { if (this.state !== 'marche') return false; this.state = 'mesure'; this.pts = []; this.rpm = Math.max(this.rpm, 1000); this.mrpm = 1000; this.nextPt = 1000; return true; }
  fail(why) { this.state = 'panne'; this.panne = { why }; this.events.push(why); this.starter = false; }
  /* throttle 0..1 ; renvoie l'état */
  step(dt, throttle = 0) {
    const E = this.E, fx = this.fx; this.t += dt; const running = this.state === 'marche' || this.state === 'mesure';
    if (this.state === 'lancement') {
      // moteur bloqué ou qui ne part pas : l'essai s'arrête en panne, pour que la fiche « Refusé » donne ses pistes
      if (fx.start === 'seized') { this.rpm = Math.max(0, this.rpm - 400 * dt); this.crankT += dt; if (this.crankT > 0.4) this.fail('bloque'); }
      else {
        this.rpm += (CRANK - this.rpm) * Math.min(1, 6 * dt); this.crankT += dt;
        if (fx.start === 'ok' && this.crankT > CATCH) { this.state = 'marche'; this.starter = false; this.rpm = E.idle * 1.4; }
        else if (fx.start === 'nostart' && this.crankT > 2.5) this.fail('nedemarrepas');
      }
    } else if (this.state === 'marche') {
      this.run += dt;
      const goal = E.idle + throttle * (E.redline - E.idle) * 0.97;
      this.rpm += (goal - this.rpm) * Math.min(1, (goal > this.rpm ? 3 : 1.6) * dt);
      if (fx.rough) this.rpm += Math.sin(this.t * 9) * 25 * (1 + fx.dead.length);
      this.load = throttle * 0.3;
    } else if (this.state === 'mesure') {
      this.run += dt; this.mrpm = Math.min(E.redline, this.mrpm + SWEEP * dt); this.rpm = this.mrpm; this.load = 1;
      const nm = torqueAt(E, fx, this.rpm); this.nm = nm;
      while (this.nextPt <= this.mrpm) { const r = this.nextPt, t = torqueAt(E, fx, r); this.pts.push({ rpm: r, nm: t, ch: chOf(t, r) }); this.nextPt = nextRpm(E, r); } // grille fixe (nextRpm) : le régime de puissance maxi est mesuré
      if (fx.breakLoad && this.rpm > E.redline * 0.6) this.fail('casse');
      else if (this.rpm >= E.redline) { this.state = 'marche'; this.result = peak(this.pts); this.load = 0; }
    } else { this.rpm = Math.max(0, this.rpm - (this.state === 'panne' ? 3000 : 1500) * dt); this.load = 0; }
    if (!(this.state === 'mesure')) this.nm = running ? torqueAt(E, fx, Math.max(this.rpm, 1000)) * (0.08 + this.load) : 0;
    // huile : pression si le moteur tourne et qu'il y a de l'huile
    const oilOk = !fx.seizeAfter;
    this.oilP = running ? (oilOk ? 1.2 + 3.3 * Math.min(1, this.rpm / E.redline) : 0) : 0;
    if (running && fx.seizeAfter && this.run > fx.seizeAfter) this.fail('serrage');
    if (running && fx.knock && !this.events.includes('claquement')) this.events.push('claquement');
    // température : tend vers 90 °C (plus avec un défaut de refroidissement ou de culasse), plus vite en charge
    const target = running ? 20 + 70 * fx.heat + this.load * 12 : 20;
    this.temp += (target - this.temp) * Math.min(1, (running ? 0.06 + this.load * 0.04 : 0.01) * dt);
    if (running && this.temp > 120) this.fail('surchauffe');
    return this.state;
  }
}

/* verdict : symptômes constatés et réussite (mesure complète, aucun symptôme, au moins 95 % de la puissance visée) */
export function verdict(E, fx, bench) {
  const sym = [];
  if (fx.start === 'nostart') sym.push('nostart');
  if (fx.start === 'seized') sym.push('seized');
  if (fx.knock) sym.push('knock');
  if (fx.dead.length) sym.push('misfire');
  if (fx.smoke === 'bleue') sym.push('bluesmoke');
  if (fx.smoke === 'blanche') sym.push('whitesmoke');
  if (fx.leak) sym.push('leak');
  if (fx.rough) sym.push('rough');
  if (bench?.panne && !['bloque', 'nedemarrepas'].includes(bench.panne.why)) sym.push(bench.panne.why); // déjà comptés (seized, nostart)
  if (bench && bench.temp > 105) sym.push('hot');
  const res = bench?.result, ratio = res ? res.ch / E.power.ch : 0;
  return { sym, ratio, ok: !!res && !bench.panne && ratio >= 0.95 && sym.length === 0 };
}
