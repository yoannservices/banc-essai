/* Montage : état, pose, dépose, serrage, distribution, fluides, guide. Pur, sans three.
   Le guide montre le bon geste mais rien n'empêche une erreur : seules les contraintes physiques (needs / before) bloquent. */

export const TOL = 0.05;               // tolérance de serrage ±5 %
export const NOTCH = 15;               // un cran de distribution = 15°
export const TIMING_START = { crank: 3, cam: -5 }; // décalage de départ des repères (crans), le même à chaque partie

export function newAssembly(E) {
  const steps = {};
  for (const s of E.steps) steps[s.id] = emptyStep(s);
  return { engine: E.id, steps, timing: { ...TIMING_START }, belt: null, oil: 0, coolant: 0, bled: false };
}
const emptyStep = (s) => ({ parts: Array(s.qty).fill(null), tq: s.bolts ? Array.from({ length: s.bolts.total }, () => []) : [], seq: [] });

export const placedCount = (st, id) => st.steps[id].parts.filter(Boolean).length;
export const isFull = (E, st, id) => {
  const s = E.step[id];
  if (s.fluid === 'huile') return st.oil >= E.oil.min && st.oil <= E.oil.max;
  if (s.fluid === 'liquide') return st.coolant >= E.coolant.liters * 0.95 && st.bled;
  return placedCount(st, id) === s.qty;
};
const hasAny = (E, st, id) => { const s = E.step[id]; if (s.fluid === 'huile') return st.oil > 0; if (s.fluid === 'liquide') return st.coolant > 0; return placedCount(st, id) > 0; };

/* peut-on travailler sur cette étape (poser, verser) ? */
export function canWork(E, st, id) {
  const s = E.step[id];
  for (const d of s.needs) if (!isFull(E, st, d)) return { ok: false, why: `Il faut d'abord : ${E.step[d].name.toLowerCase()}.` };
  for (const d of s.before) if (hasAny(E, st, d)) return { ok: false, why: `Impossible : ${E.step[d].name.toLowerCase()} déjà posé(e)s.` };
  return { ok: true };
}
/* peut-on déposer cette étape ? rien de posé ne doit dépendre d'elle */
export function canRemove(E, st, id) {
  if (!hasAny(E, st, id)) return { ok: false, why: 'Rien à déposer.' };
  for (const t of E.steps) if (t.needs.includes(id) && hasAny(E, st, t.id)) return { ok: false, why: `Dépose d'abord : ${t.name.toLowerCase()}.` };
  for (const d of E.step[id].before) if (hasAny(E, st, d)) return { ok: false, why: `Dépose d'abord : ${E.step[d].name.toLowerCase()}.` };
  return { ok: true };
}

export function place(E, st, id, i, orient = 0) {
  const s = E.step[id], w = canWork(E, st, id);
  if (!w.ok) return w;
  if (s.fluid) return { ok: false, why: 'Un fluide se verse.' };
  if (!(i >= 0 && i < s.qty) || st.steps[id].parts[i]) return { ok: false, why: 'Emplacement occupé.' };
  if (s.timing && st.belt) return { ok: false, why: 'Déjà posée.' };
  st.steps[id].parts[i] = { o: s.orient ? orient : 0 };
  if (s.timing) st.belt = { ...st.timing };
  return { ok: true };
}
/* « Monter les identiques » : copie le sens du premier exemplaire posé (même s'il est faux) */
export function placeSeries(E, st, id) {
  const s = E.step[id], P = st.steps[id].parts, first = P.find(Boolean);
  if (!s.series || !first) return { ok: false, why: 'Pose d’abord un exemplaire à la main.' };
  let n = 0; for (let i = 0; i < s.qty; i++) if (!P[i] && place(E, st, id, i, first.o).ok) n++;
  return { ok: n > 0, n };
}
export function remove(E, st, id) {
  const r = canRemove(E, st, id); if (!r.ok) return r;
  const s = E.step[id];
  if (s.fluid === 'huile') st.oil = 0; else if (s.fluid === 'liquide') { st.coolant = 0; st.bled = false; } else st.steps[id] = emptyStep(s);
  if (s.timing) st.belt = null;
  return { ok: true };
}

/* ---------- serrage ---------- */
export const partOfBolt = (E, id, b) => Math.floor(b / E.step[id].bolts.per);
export function boltInfo(E, st, id, b) {
  const s = E.step[id], tq = st.steps[id].tq[b], pass = tq.length;
  const placed = !!st.steps[id].parts[partOfBolt(E, id, b)];
  return { placed, pass, done: pass >= s.bolts.passes.length, target: s.bolts.passes[pass] || null, values: tq };
}
export function tighten(E, st, id, b, value) {
  const s = E.step[id]; if (!s.bolts) return { ok: false };
  const info = boltInfo(E, st, id, b);
  if (!info.placed) return { ok: false, why: 'La pièce n’est pas posée.' };
  if (info.done) return { ok: false, why: 'Vis déjà serrée à fond.' };
  st.steps[id].tq[b].push(Math.round(value * 10) / 10); st.steps[id].seq.push(b);
  const t = info.target, aim = t.nm ?? t.deg;
  return { ok: true, good: Math.abs(value - aim) <= aim * TOL };
}
/* « Serrer les identiques » (vis sans ordre imposé) : recopie les valeurs de la première vis serrée à fond */
export function tightenSeries(E, st, id) {
  const s = E.step[id]; if (!s.bolts || s.bolts.order) return { ok: false, why: 'Serrage ordonné : vis par vis.' };
  const S = st.steps[id], ref = S.tq.find((v) => v.length === s.bolts.passes.length);
  if (!ref) return { ok: false, why: 'Serre d’abord une vis à fond à la main.' };
  let n = 0;
  for (let b = 0; b < s.bolts.total; b++) if (S.tq[b].length === 0 && boltInfo(E, st, id, b).placed) { for (const v of ref) { S.tq[b].push(v); S.seq.push(b); } n++; }
  return { ok: n > 0, n };
}
/* serrage correct ? couples dans la tolérance, toutes les passes, et pour un ordre imposé : chaque passe dans l'ordre, passe après passe.
   Seules comptent les vis des pièces posées : une pièce absente est un autre défaut (bougie absente = raté, pas « vis desserrées »). */
export function boltsOk(E, st, id) {
  const s = E.step[id]; if (!s.bolts) return true;
  const S = st.steps[id], P = s.bolts.passes, on = (b) => !!S.parts[partOfBolt(E, id, b)];
  for (let b = 0; b < s.bolts.total; b++) {
    if (!on(b)) continue;
    if (S.tq[b].length !== P.length) return false;
    for (let p = 0; p < P.length; p++) { const aim = P[p].nm ?? P[p].deg; if (Math.abs(S.tq[b][p] - aim) > aim * TOL) return false; }
  }
  if (!s.bolts.order) return true;
  const order = s.bolts.order.filter(on), count = {}, events = S.seq.map((b) => ({ b, p: (count[b] = (count[b] ?? -1) + 1) }));
  let k = 0;
  for (let p = 0; p < P.length; p++) for (const b of order) { const e = events[k++]; if (!e || e.b !== b || e.p !== p) return false; }
  return true;
}
/* prochaine vis à serrer selon le guide (ordre imposé ou première libre) */
export function nextBolt(E, st, id) {
  const s = E.step[id]; if (!s.bolts) return null;
  const S = st.steps[id];
  if (s.bolts.order) {
    for (let p = 0; p < s.bolts.passes.length; p++) for (const b of s.bolts.order) if (S.tq[b].length === p && boltInfo(E, st, id, b).placed) {
      if (s.bolts.order.some((o) => S.tq[o].length < p)) return null; // passe précédente pas finie
      return b;
    }
    return null;
  }
  for (let b = 0; b < s.bolts.total; b++) if (!boltInfo(E, st, id, b).done && boltInfo(E, st, id, b).placed) return b;
  return null;
}
export const boltsDone = (E, st, id) => { const s = E.step[id]; return !s.bolts || st.steps[id].tq.every((v) => v.length === s.bolts.passes.length); };

/* ---------- distribution ---------- */
export function canTurn(E, st, which) {
  const T = E.steps.find((s) => s.timing);
  if (st.belt) return { ok: false, why: `${T.name} posée : dépose-la pour tourner.` };
  if (which === 'crank' && !isFull(E, st, 'vilebrequin')) return { ok: false, why: 'Vilebrequin absent.' };
  if (which === 'cam' && !(T && T.needs.every((d) => isFull(E, st, d)))) return { ok: false, why: 'Arbres à cames absents.' };
  return { ok: true };
}
export function turn(E, st, which, d) {
  const c = canTurn(E, st, which); if (!c.ok) return c;
  const n = which === 'crank' ? 24 : 24; st.timing[which] = ((st.timing[which] + d + n / 2) % n + n) % n - n / 2; // -12..11 crans
  return { ok: true };
}

/* ---------- fluides ---------- */
export function pour(E, st, what, liters) {
  const id = E.steps.find((s) => s.fluid === what)?.id, w = id && canWork(E, st, id);
  if (!w || !w.ok) return w || { ok: false };
  if (what === 'huile') st.oil = Math.min(E.oil.max * 1.6, st.oil + liters);
  else { st.coolant = Math.min(E.coolant.liters * 1.1, st.coolant + liters); }
  return { ok: true };
}
export function bleed(E, st) { if (st.coolant < E.coolant.liters * 0.5) return { ok: false, why: 'Remplis d’abord le circuit.' }; st.bled = true; return { ok: true }; }

/* ---------- banc ---------- */
export const benchMissing = (E, st) => E.steps.filter((s) => !s.optional && !isFull(E, st, s.id));
export const allPlaced = (E, st) => E.steps.every((s) => isFull(E, st, s.id) && boltsDone(E, st, s.id));

/* ---------- guide ---------- */
// le bon geste suivant : { step, kind: 'place' | 'orient' | 'bolt' | 'turn' | 'pour' | 'bleed' | 'bench', ... }
export function guide(E, st) {
  for (const s of E.steps) {
    if (s.fluid === 'huile') { if (st.oil < (E.oil.min + E.oil.max) / 2 - 0.05) { if (canWork(E, st, s.id).ok) return { step: s.id, kind: 'pour' }; continue; } continue; }
    if (s.fluid === 'liquide') { if (st.coolant < E.coolant.liters - 0.05) { if (canWork(E, st, s.id).ok) return { step: s.id, kind: 'pour' }; continue; } if (!st.bled) return { step: s.id, kind: 'bleed' }; continue; }
    if (s.timing && !st.belt && canWork(E, st, s.id).ok) {
      if (st.timing.crank) return { step: s.id, kind: 'turn', which: 'crank', d: -Math.sign(st.timing.crank) };
      if (st.timing.cam) return { step: s.id, kind: 'turn', which: 'cam', d: -Math.sign(st.timing.cam) };
    }
    const P = st.steps[s.id].parts;
    const free = P.findIndex((p) => !p);
    if (free >= 0) { if (canWork(E, st, s.id).ok) return { step: s.id, kind: 'place', index: free, orient: s.orient ? s.orient.good : 0 }; continue; }
    if (s.bolts && !boltsDone(E, st, s.id)) { const b = nextBolt(E, st, s.id); if (b !== null) return { step: s.id, kind: 'bolt', bolt: b, target: boltInfo(E, st, s.id, b).target }; }
  }
  return { kind: 'bench' };
}
