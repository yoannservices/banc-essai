// Banc d'Essai : tests de la logique pure (node test/logic.mjs). Aucun three, aucun navigateur.
import assert from 'node:assert/strict';
import { ROSTER, resolve, engineById, firingAngles, cylAngle } from '../src/engines/index.js';
import { standardSteps, nm, deg } from '../src/engines/steps.js';
import * as A from '../src/logic/assembly.js';
import { diagnose, effects, FAULTS } from '../src/logic/faults.js';
import { Bench, verdict, curve, peak, firingEvents } from '../src/logic/dyno.js';
import { clean } from '../src/core/save.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

/* montage scripté, avec erreurs volontaires (mut) */
function build(E, mut = {}) {
  const st = A.newAssembly(E);
  for (const s of E.steps) {
    if (mut.skip?.includes(s.id)) continue;
    if (s.fluid === 'huile') { A.pour(E, st, 'huile', mut.oil ?? (E.oil.min + E.oil.max) / 2); continue; }
    if (s.fluid === 'liquide') { if (!mut.noCoolant) A.pour(E, st, 'liquide', E.coolant.liters); if (!mut.noBleed && !mut.noCoolant) A.bleed(E, st); continue; }
    if (s.timing && !mut.noTiming) { while (st.timing.crank) A.turn(E, st, 'crank', -Math.sign(st.timing.crank)); while (st.timing.cam) A.turn(E, st, 'cam', -Math.sign(st.timing.cam)); }
    for (let i = 0; i < s.qty; i++) {
      if (mut.missing?.[s.id]?.includes(i)) continue;
      const r = A.place(E, st, s.id, i, mut.orient?.[s.id] ?? (s.orient ? s.orient.good : 0));
      assert.ok(r.ok, `${s.id}[${i}] : ${r.why}`);
    }
    if (s.bolts && !mut.loose?.includes(s.id)) {
      let order = s.bolts.order ? s.bolts.order.slice() : [...Array(s.bolts.total).keys()];
      if (mut.reverse?.includes(s.id)) order.reverse();
      s.bolts.passes.forEach((p, k) => { for (const b of order) if (A.boltInfo(E, st, s.id, b).placed) A.tighten(E, st, s.id, b, (mut.torque?.[s.id] ?? 1) * (p.nm ?? p.deg)); });
    }
  }
  return st;
}
/* banc : démarreur, ralenti, mesure pleine charge, puis ralenti jusqu'à 45 s */
function bench(E, st) {
  const faults = diagnose(E, st), fx = effects(E, faults), b = new Bench(E, fx), dt = 1 / 30;
  b.setStarter(true);
  for (let t = 0; t < 45; t += dt) {
    if (t > 4 && b.state === 'lancement') b.setStarter(false);
    if (t > 7 && b.state === 'marche' && !b.result) b.measure();
    b.step(dt, 0);
  }
  return { faults, fx, b, v: verdict(E, fx, b), codes: faults.map((f) => f.code) };
}

const E = engineById('l3');

ok('registre : 6 moteurs, tous jouables, puissance du registre = celle de la fiche', () => {
  assert.equal(ROSTER.length, 6); assert.deepEqual(ROSTER.map((r) => r.id), ['l3', 'l4', 'l6', 'v8', 'v12', 'w16']);
  for (const r of ROSTER) { const X = engineById(r.id); assert.ok(X, r.id); assert.equal(X.id, r.id); assert.equal(X.power.ch, r.ch, r.id); }
});
ok('l3 : comptes déduits des données', () => {
  assert.deepEqual([E.n.cyl, E.n.pin, E.n.journal, E.n.bank, E.n.valve, E.n.cam, E.n.headBolts], [3, 3, 4, 1, 12, 2, 8]);
  assert.ok(Math.abs(E.displacement - 0.999) < 0.002, 'cylindrée ' + E.displacement);
});
ok('l3 : explosions tous les 240°', () => {
  const a = E.fire.map((e) => e.angle); assert.deepEqual(E.fire.map((e) => e.cyl), [1, 2, 3]); assert.deepEqual(a, [0, 240, 480]);
});
ok('V8 fictif à vilebrequin plat-croisé : 2 bancs, explosions tous les 90°', () => {
  const x = [-1.5, -0.5, 0.5, 1.5].map((k) => k * 0.1);
  const layout = { bore: 0.092, stroke: 0.093, rod: 0.15, pitch: 0.1, banks: [{ angle: -45, offset: -0.011, intake: 1 }, { angle: 45, offset: 0.011, intake: -1 }],
    pins: x.map((v, i) => ({ x: v, phase: [0, 90, 270, 180][i] })), cyl: [0, 1, 2, 3, 0, 1, 2, 3].map((p, i) => ({ bank: i < 4 ? 0 : 1, pin: p })), valvesPerCyl: 4, camsPerBank: 2, timing: 'chaine', turbos: 0 };
  const fa = firingAngles(layout, [1, 5, 4, 8, 6, 3, 7, 2]);
  assert.deepEqual(fa.map((e) => e.angle), [0, 90, 180, 270, 360, 450, 540, 630]);
  const V = resolve({ id: 'v8test', layout, firing: [1, 5, 4, 8, 6, 3, 7, 2], idle: 650, redline: 7000, power: { ch: 450, rpm: 7000 }, torque: { nm: 530, rpm: 4500 }, oil: { min: 7, max: 8 }, coolant: { liters: 12 },
    steps: standardSteps({ paliers: [nm(40), deg(90)], bielles: [nm(40), deg(90)], culasse: [nm(40), deg(90), deg(90)], volant: [nm(80), deg(90)], pompeHuile: 10, carter: 10, cames: 10, tendeur: 25, cacheCulbuteurs: 10, admission: 20, echappement: 25, injection: 10, bougies: 25, pompeEau: 10, demarreur: 45, alternateur: 23, turbos: 30 }, { turbos: 2, timing: 'chaine' }) });
  assert.deepEqual([V.n.journal, V.step.joint.qty, V.step.culasse.qty, V.step.cames.qty, V.step.turbos.qty, V.n.headBolts], [5, 2, 2, 4, 2, 10]);
  const r = bench(V, build(V)); assert.ok(r.v.ok, 'V8 fictif monté juste : ' + r.v.sym);
  assert.ok(Math.abs(r.b.result.ch - 450) / 450 < 0.03);
});
ok('ordres de serrage : centre vers l’extérieur, spirale, croix', () => {
  assert.deepEqual(E.step.paliers.bolts.order, [2, 3, 4, 5, 0, 1, 6, 7]);
  assert.deepEqual(E.step.culasse.bolts.order.slice(0, 4), [1, 5, 2, 6]);
  assert.equal(new Set(E.step.culasse.bolts.order).size, 8);
  assert.deepEqual(E.step.volant.bolts.order, [0, 3, 1, 4, 2, 5]);
});

ok('montage correct : démarre, aucun défaut, puissance visée ±3 %', () => {
  const st = build(E); assert.ok(A.allPlaced(E, st)); assert.equal(A.guide(E, st).kind, 'bench');
  const r = bench(E, st); assert.deepEqual(r.faults, []);
  assert.ok(r.v.ok, 'symptômes : ' + r.v.sym);
  assert.ok(Math.abs(r.b.result.ch - E.power.ch) / E.power.ch < 0.03, 'mesuré ' + r.b.result.ch);
  assert.ok(Math.abs(r.b.result.nm - E.torque.nm) / E.torque.nm < 0.03);
  assert.ok(r.b.temp > 80 && r.b.temp < 100, 'température ' + r.b.temp);
});
ok('guide suivi à la lettre : moteur réussi', () => {
  const st = A.newAssembly(E);
  for (let k = 0; k < 2000; k++) {
    const g = A.guide(E, st); if (g.kind === 'bench') break;
    if (g.kind === 'place') assert.ok(A.place(E, st, g.step, g.index, g.orient).ok);
    else if (g.kind === 'bolt') A.tighten(E, st, g.step, g.bolt, g.target.nm ?? g.target.deg);
    else if (g.kind === 'turn') assert.ok(A.turn(E, st, g.which, g.d).ok);
    else if (g.kind === 'pour') A.pour(E, st, g.step === 'huile' ? 'huile' : 'liquide', 0.1);
    else if (g.kind === 'bleed') assert.ok(A.bleed(E, st).ok);
  }
  assert.equal(A.guide(E, st).kind, 'bench'); assert.ok(bench(E, st).v.ok);
});
ok('montage en série : copie le premier exemplaire, même faux', () => {
  const st = build(E, { skip: E.steps.map((s) => s.id).filter((id) => !['bloc', 'coussinets', 'vilebrequin', 'segments'].includes(id)) });
  assert.equal(A.placedCount(st, 'segments'), 3);
  const st2 = A.newAssembly(E); for (const id of ['bloc']) A.place(E, st2, id, 0);
  A.place(E, st2, 'coussinets', 0); assert.equal(A.placeSeries(E, st2, 'coussinets').n, 3);
  A.place(E, st2, 'segments', 1, 1); A.placeSeries(E, st2, 'segments'); assert.ok(st2.steps.segments.parts.every((p) => p.o === 1));
  assert.equal(A.tightenSeries(E, st2, 'paliers').ok, false, 'jamais pour un serrage ordonné');
});
ok('contraintes physiques seulement : segments après pistons impossible, banc accessible sans bougies ni fluides', () => {
  const st = build(E, { skip: ['segments', 'bougies', 'bobines', 'huile', 'liquide'] });
  assert.equal(A.canWork(E, st, 'segments').ok, false);
  assert.deepEqual(A.benchMissing(E, st), []);
});

/* chaque défaut du tableau : son symptôme */
/* chaque défaut du tableau : son symptôme, pour chaque moteur */
const casesOf = (E) => [
  ['distribution mal calée', { noTiming: true }, 'nostart', (r) => r.b.panne?.why === 'nedemarrepas' && r.v.sym.includes('nostart')], // panne : la fiche « Refusé » s'affiche
  ['chapeaux de paliers dans le désordre', { reverse: ['paliers'] }, 'seized', (r) => r.b.rpm === 0 && r.b.panne?.why === 'bloque' && r.v.sym.includes('seized')],
  ['chapeaux de paliers sous-serrés', { torque: { paliers: 0.8 } }, 'seized', (r) => r.v.sym.includes('seized')],
  ['chapeaux de bielles mal serrés', { torque: { bielles: 0.7 } }, 'knock', (r) => r.b.panne?.why === 'casse' && r.b.events.includes('claquement')],
  ['culasse serrée dans le désordre', { reverse: ['culasse'] }, 'headleak', (r) => r.v.sym.includes('whitesmoke') && r.v.sym.includes('hot') && r.fx.loss >= 0.15],
  ['culasse sur-serrée', { torque: { culasse: 1.2 } }, 'headleak', (r) => r.v.sym.includes('leak')],
  ['joint de culasse à l’envers', { orient: { joint: 1 } }, 'headleak', (r) => r.v.sym.includes('whitesmoke')],
  ['pistons à l’envers', { orient: { pistons: 1 } }, 'rough', (r) => r.v.sym.includes('rough') && r.b.result && r.b.result.ch < E.power.ch * 0.95],
  ['segments oubliés', { skip: ['segments'] }, 'bluesmoke', (r) => r.v.sym.includes('bluesmoke') && r.b.result.ch < E.power.ch * 0.95],
  ['segments mal tiercés', { orient: { segments: 1 } }, 'bluesmoke', (r) => r.v.sym.includes('bluesmoke')],
  ['bougie du cylindre 2 absente', { missing: { bougies: [1] } }, 'misfire', (r) => r.fx.dead.join() === '2' && firingEvents(E, r.fx).filter((e) => e.dead).length === 1],
  ['bobine du cylindre 3 absente', { missing: { bobines: [2] } }, 'misfire', (r) => r.fx.dead.join() === '3' && r.v.sym.includes('misfire')],
  ['pas d’huile', { skip: ['huile'] }, 'oilseize', (r) => r.b.panne?.why === 'serrage'],
  ['trop peu d’huile', { oil: E.oil.min * 0.6 }, 'oilseize', (r) => r.b.panne?.why === 'serrage'],
  ['pas de liquide', { noCoolant: true }, 'overheat', (r) => r.b.panne?.why === 'surchauffe'],
  ['liquide non purgé', { noBleed: true }, 'overheat', (r) => r.b.panne?.why === 'surchauffe'],
  ['vis du carter oubliées', { loose: ['carter'] }, 'leak', (r) => r.v.sym.includes('leak') && r.b.result && r.b.result.ch < E.power.ch && !r.v.ok],
];
for (const [name, mut, code, check] of casesOf(E)) ok('défaut : ' + name + ' -> ' + code, () => {
  const r = bench(E, build(E, mut));
  assert.ok(r.codes.includes(code), `codes ${r.codes}`);
  assert.ok(check(r), `symptôme absent (état ${r.b.state}, panne ${r.b.panne?.why}, sym ${r.v.sym})`);
  assert.equal(r.v.ok, false);
});
ok('une seule erreur = un seul défaut, sur chaque moteur', () => {
  for (const r of ROSTER) { const X = engineById(r.id); for (const [name, mut] of casesOf(X)) { const f = diagnose(X, build(X, mut)); assert.equal(f.length, 1, `${r.id} / ${name} : ${f.map((x) => x.id + '@' + x.step).join(', ')}`); } }
});
ok('chaque défaut du catalogue est couvert par un test', () => {
  const seen = new Set(casesOf(E).map((c) => c[2])); for (const k in FAULTS) assert.ok(seen.has(FAULTS[k].code), k);
});

ok('démontage jusqu’à la pièce fautive puis remontage : réussi', () => {
  const st = build(E, { orient: { pistons: 1 } });
  assert.equal(A.canRemove(E, st, 'pistons').ok, false);
  // dépose en ordre inverse tant que les pistons ne sont pas libres
  for (let k = 0; k < 60 && !A.canRemove(E, st, 'pistons').ok; k++) for (const s of [...E.steps].reverse()) if (A.canRemove(E, st, s.id).ok && s.id !== 'pistons') { A.remove(E, st, s.id); break; }
  assert.ok(A.remove(E, st, 'pistons').ok);
  assert.ok(A.placedCount(st, 'vilebrequin') === 1 && A.placedCount(st, 'segments') === 3, 'le bas moteur reste en place');
  for (let k = 0; k < 2000; k++) {
    const g = A.guide(E, st); if (g.kind === 'bench') break;
    if (g.kind === 'place') A.place(E, st, g.step, g.index, g.orient); else if (g.kind === 'bolt') A.tighten(E, st, g.step, g.bolt, g.target.nm ?? g.target.deg);
    else if (g.kind === 'turn') A.turn(E, st, g.which, g.d); else if (g.kind === 'pour') A.pour(E, st, g.step === 'huile' ? 'huile' : 'liquide', 0.1); else if (g.kind === 'bleed') A.bleed(E, st);
  }
  assert.ok(bench(E, st).v.ok);
});
ok('courbe : puissance maxi au régime visé', () => {
  const p = peak(curve(E, effects(E, []))); assert.equal(p.rpmCh, E.power.rpm); assert.ok(p.rpmNm >= 3000 && p.rpmNm <= 4300);
});
ok('sauvegarde : données inconnues ignorées', () => {
  const s = clean({ money: 50, done: ['l3', 'zz'], current: { engine: 'l3', state: { engine: 'l3', steps: { bloc: { parts: [{ o: 0 }], tq: [], seq: [] }, inconnu: {} }, timing: { crank: 99, cam: 0 }, oil: 'x' } }, opt: { vol: 9 } });
  assert.equal(s.money, 50); assert.deepEqual(s.done, ['l3']); assert.equal(s.opt.vol, 0.7);
  assert.equal(s.current.state.steps.bloc.parts[0].o, 0); assert.ok(!('inconnu' in s.current.state.steps)); assert.equal(s.current.state.oil, 0);
  assert.ok(Math.abs(s.current.state.timing.crank) <= 12);
  assert.deepEqual(clean({ current: { engine: 'zz' } }).current, null); // moteur inconnu
  assert.equal(clean({ current: { engine: 'w16' } }).current.state.steps.turbos.parts.length, 4); // moteur connu, état vide reconstruit
});

/* ---------- les 5 autres moteurs ---------- */
const SPEC = { // vérifié sur le web (voir l'en-tête de chaque fichier moteur)
  l4: { cyl: 4, L: 1.999, bore: 87.5, stroke: 83.1, pitch: 96, firing: '1-3-4-2', ch: 150, rpm: 6500, nm: 187, banks: 1, cams: 2, turbos: 0 },
  l6: { cyl: 6, L: 2.996, bore: 85, stroke: 88, pitch: 91, firing: '1-5-3-6-2-4', ch: 272, rpm: 6650, nm: 315, banks: 1, cams: 2, turbos: 0 },
  v8: { cyl: 8, L: 5.038, bore: 93, stroke: 92.7, pitch: 100, firing: '1-5-4-8-6-3-7-2', ch: 450, rpm: 7000, nm: 529, banks: 2, cams: 4, turbos: 0 },
  v12: { cyl: 12, L: 6.498, bore: 95, stroke: 76.4, pitch: 108, firing: '1-12-4-9-2-11-6-7-3-10-5-8', ch: 740, rpm: 8400, nm: 690, banks: 2, cams: 4, turbos: 0 },
  w16: { cyl: 16, L: 7.993, bore: 86, stroke: 86, pitch: 73, firing: '1-14-9-4-7-12-15-6-13-8-3-16-11-2-5-10', ch: 1500, rpm: 6700, nm: 1600, banks: 2, cams: 4, turbos: 4 },
};
const md = (a, m) => ((a % m) + m) % m;
const bankGaps = (X, b) => { const a = X.fire.filter((e) => X.L.cyl[e.cyl - 1].bank === b).map((e) => e.angle); return a.map((v, i) => md((a[i + 1] ?? a[0] + 720) - v, 720)); };
const rot = (a, b) => a.length === b.length && a.some((_, k) => a.every((v, i) => v === b[(i + k) % b.length])); // b à rotation près

for (const id of Object.keys(SPEC)) {
  const X = engineById(id), S = SPEC[id], L = X.L;
  ok(`${id} : cotes, comptes et cylindrée`, () => {
    assert.deepEqual([X.n.cyl, X.n.bank, X.n.cam, X.n.valve, L.turbos], [S.cyl, S.banks, S.cams, S.cyl * 4, S.turbos]);
    assert.deepEqual([Math.round(L.bore * 1e4) / 10, Math.round(L.stroke * 1e4) / 10, Math.round(L.pitch * 1e3)], [S.bore, S.stroke, S.pitch]);
    assert.ok(Math.abs(X.displacement - S.L) < 0.002, 'cylindrée ' + X.displacement);
    assert.deepEqual([X.firing.join('-'), X.power.ch, X.power.rpm, X.torque.nm], [S.firing, S.ch, S.rpm, S.nm]);
    assert.equal(X.n.journal, new Set(L.pins.map((p) => p.x)).size + 1, 'un palier entre chaque maneton');
    assert.ok(X.redline > X.power.rpm && X.idle < X.torque.rpm && X.oil.min < X.oil.max);
  });
  ok(`${id} : explosions régulières tous les ${720 / S.cyl}°, dans l'ordre d'allumage`, () => {
    assert.deepEqual(X.fire.map((e) => e.cyl).join('-'), S.firing);
    assert.deepEqual(X.fire.map((e) => e.angle), X.fire.map((_, i) => i * 720 / S.cyl));
  });
  ok(`${id} : monté juste, démarre, aucun défaut, puissance et couple visés ±3 %, puissance maxi au régime visé`, () => {
    const r = bench(X, build(X)); assert.deepEqual(r.faults, []); assert.ok(r.v.ok, 'symptômes : ' + r.v.sym);
    assert.ok(Math.abs(r.b.result.ch - X.power.ch) / X.power.ch < 0.03, 'mesuré ' + r.b.result.ch);
    assert.ok(Math.abs(r.b.result.nm - X.torque.nm) / X.torque.nm < 0.03, 'couple ' + r.b.result.nm);
    assert.equal(peak(curve(X, effects(X, []))).rpmCh, X.power.rpm);
  });
  ok(`${id} : guide suivi à la lettre, moteur réussi`, () => {
    const st = A.newAssembly(X);
    for (let k = 0; k < 5000; k++) {
      const g = A.guide(X, st); if (g.kind === 'bench') break;
      if (g.kind === 'place') assert.ok(A.place(X, st, g.step, g.index, g.orient).ok);
      else if (g.kind === 'bolt') A.tighten(X, st, g.step, g.bolt, g.target.nm ?? g.target.deg);
      else if (g.kind === 'turn') assert.ok(A.turn(X, st, g.which, g.d).ok);
      else if (g.kind === 'pour') A.pour(X, st, g.step === 'huile' ? 'huile' : 'liquide', 0.5);
      else if (g.kind === 'bleed') assert.ok(A.bleed(X, st).ok);
    }
    assert.equal(A.guide(X, st).kind, 'bench'); assert.ok(bench(X, st).v.ok);
  });
  ok(`${id} : chaque défaut détecté, avec son symptôme`, () => {
    for (const [name, mut, code, check] of casesOf(X)) {
      const r = bench(X, build(X, mut));
      assert.ok(r.codes.includes(code), `${name} : codes ${r.codes}`);
      assert.ok(check(r), `${name} : symptôme absent (état ${r.b.state}, panne ${r.b.panne?.why}, sym ${r.v.sym})`);
      assert.equal(r.v.ok, false, name);
    }
  });
}
ok('l4 et l6 : vilebrequins symétriques, cylindres jumeaux à 360°', () => {
  for (const [id, pairs] of [['l4', [[1, 4], [2, 3]]], ['l6', [[1, 6], [2, 5], [3, 4]]]]) {
    const X = engineById(id), at = Object.fromEntries(X.fire.map((e) => [e.cyl, e.angle]));
    for (const [a, b] of pairs) assert.equal(md(at[b] - at[a], 720), 360, `${id} ${a}-${b}`);
  }
});
ok('v8 croisé : 2 bielles par maneton à 90° d’écart, chaque banc irrégulier (90-180-270-180)', () => {
  const X = engineById('v8'), at = Object.fromEntries(X.fire.map((e) => [e.cyl, e.angle]));
  for (let k = 1; k <= 4; k++) assert.equal(X.L.cyl[k - 1].pin, X.L.cyl[k + 3].pin);
  for (let k = 1; k <= 4; k++) assert.equal(md(at[k + 4] - at[k], 360), 90, 'maneton ' + k);
  for (const b of [0, 1]) assert.ok(rot(bankGaps(X, b), [90, 180, 270, 180]), `banc ${b} : ${bankGaps(X, b)}`);
  assert.deepEqual(X.L.pins.map((p) => p.phase).sort((a, b) => a - b), [0, 90, 180, 270]);
});
ok('v12 à 60° : chaque banc est un six en ligne (120° réguliers), 1 et 12 sur le même maneton', () => {
  const X = engineById('v12');
  assert.equal(X.L.banks[1].angle - X.L.banks[0].angle, 60);
  assert.equal(X.L.cyl[0].pin, X.L.cyl[11].pin);
  for (const b of [0, 1]) assert.deepEqual(bankGaps(X, b), [120, 120, 120, 120, 120, 120]);
});
ok('w16 : deux VR8 à 90°, quatre rangées à 15°, 8 manetons de 2 bielles (k et k+8) à 90° d’écart', () => {
  const X = engineById('w16'), L = X.L, at = Object.fromEntries(X.fire.map((e) => [e.cyl, e.angle]));
  assert.equal(L.banks[1].angle - L.banks[0].angle, 90);
  const rows = {}; for (const c of L.cyl) rows[cylAngle(L, c)] = (rows[cylAngle(L, c)] || 0) + 1;
  assert.deepEqual(rows, { '-52.5': 4, '-37.5': 4, '37.5': 4, '52.5': 4 });
  for (const b of [0, 1]) { const a = L.cyl.filter((c) => c.bank === b).map((c) => cylAngle(L, c)); for (let k = 1; k < 8; k++) assert.equal(Math.abs(a[k] - a[k - 1]), 15, 'quinconce'); }
  assert.equal(L.pins.length, 8); assert.equal(X.n.journal, 9);
  for (let k = 1; k <= 8; k++) { assert.equal(L.cyl[k - 1].pin, L.cyl[k + 7].pin); assert.equal(md(at[k + 8] - at[k], 360), 90, 'maneton ' + k); }
  // sans la compensation de rangée (±7,5°), les manetons sont 8 calages distincts, multiples de 45°
  const throws = L.pins.map((p, k) => md(p.phase - (cylAngle(L, L.cyl[k]) - L.banks[0].angle), 360));
  assert.deepEqual([...new Set(throws)].length, 8); assert.ok(throws.every((t) => t % 45 === 0), String(throws));
  assert.equal(X.step.turbos.qty, 4); assert.equal(X.n.headBolts, 18);
});
console.log(`\n${n} tests réussis`);
