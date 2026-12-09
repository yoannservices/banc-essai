/* Défauts : lecture déterministe de l'état du montage, effets au banc. Pur, sans three. */
import { boltsOk, placedCount } from './assembly.js';

// code : symptôme testable ; fx : effet au banc ; causes : pistes affichées sur la fiche (sans désigner la pièce)
export const FAULTS = {
  distribution: { code: 'nostart', name: 'Distribution mal calée', sym: 'Le démarreur entraîne le moteur, mais il ne démarre pas.', fx: { start: 'nostart' } },
  paliers: { code: 'seized', name: 'Chapeaux de paliers mal serrés', sym: 'Vilebrequin bloqué : le démarreur force sans faire tourner le moteur.', fx: { start: 'seized' } },
  bielles: { code: 'knock', name: 'Chapeaux de bielles mal serrés', sym: 'Claquement sourd qui suit le régime, puis casse en charge.', fx: { knock: true, breakLoad: true } },
  culasse: { code: 'headleak', name: 'Culasse mal montée', sym: 'Fuite au joint de culasse, fumée blanche, perte de puissance, surchauffe.', fx: { loss: 0.15, smoke: 'blanche', leak: true, heat: 1.3 } },
  piston: { code: 'rough', name: 'Piston monté à l’envers', sym: 'Le moteur tourne mal et manque de puissance.', fx: { loss: 0.12, rough: true } },
  segments: { code: 'bluesmoke', name: 'Segments oubliés ou mal tiercés', sym: 'Fumée bleue à l’échappement, perte de puissance.', fx: { loss: 0.18, smoke: 'bleue' } },
  allumage: { code: 'misfire', name: 'Bougie ou bobine absente', sym: 'Raté d’allumage : un cylindre ne tire pas.', fx: {} },
  huile: { code: 'oilseize', name: 'Huile absente ou insuffisante', sym: 'Pression d’huile nulle : le moteur serre après quelques secondes.', fx: { seizeAfter: 6 } },
  liquide: { code: 'overheat', name: 'Refroidissement vide ou non purgé', sym: 'La température grimpe sans s’arrêter : surchauffe, arrêt.', fx: { heat: 3 } },
  vis: { code: 'leak', name: 'Vis desserrées', sym: 'Suintement et légère perte de puissance.', fx: { loss: 0.03, leak: true } },
};

/* liste des défauts présents : [{ id, step, code, cyl? }] */
export function diagnose(E, st) {
  const out = [], add = (id, step, extra) => { if (!out.some((f) => f.id === id && f.step === step && !extra)) out.push({ id, step, code: FAULTS[id].code, ...extra }); };
  const dead = new Set();
  for (const s of E.steps) {
    const S = st.steps[s.id], f = s.fault;
    if (s.fluid === 'huile') { if (st.oil < E.oil.min) add('huile', s.id); continue; }
    if (s.fluid === 'liquide') { if (st.coolant < E.coolant.liters * 0.95 || !st.bled) add('liquide', s.id); continue; }
    if (f.missing && placedCount(st, s.id) < s.qty) {
      if (f.missing === 'allumage') S.parts.forEach((p, i) => { if (!p) dead.add(i + 1); });
      else add(f.missing, s.id);
    }
    if (f.orient && s.orient && S.parts.some((p) => p && p.o !== s.orient.good)) add(f.orient, s.id);
    if (f.timing && st.belt && (st.belt.crank || st.belt.cam)) add(f.timing, s.id);
    if (f.bolts && S.parts.some(Boolean) && !boltsOk(E, st, s.id)) add(f.bolts, s.id);
  }
  for (const c of [...dead].sort((a, b) => a - b)) out.push({ id: 'allumage', step: 'bougies', code: 'misfire', cyl: c });
  return out;
}

/* effets combinés au banc */
export function effects(E, faults) {
  const fx = { start: 'ok', loss: 0, dead: [], smoke: null, leak: false, knock: false, breakLoad: false, seizeAfter: 0, heat: 1, rough: false };
  for (const f of faults) {
    const d = FAULTS[f.id].fx;
    if (d.start && fx.start !== 'seized') fx.start = d.start;
    fx.loss += d.loss || 0;
    if (d.smoke && fx.smoke !== 'blanche') fx.smoke = d.smoke;
    fx.leak ||= !!d.leak; fx.knock ||= !!d.knock; fx.breakLoad ||= !!d.breakLoad; fx.rough ||= !!d.rough;
    if (d.seizeAfter) fx.seizeAfter = fx.seizeAfter ? Math.min(fx.seizeAfter, d.seizeAfter) : d.seizeAfter;
    fx.heat = Math.max(fx.heat, d.heat || 1);
    if (f.cyl) fx.dead.push(f.cyl);
  }
  if (fx.dead.length >= E.n.cyl) fx.start = fx.start === 'seized' ? 'seized' : 'nostart';
  fx.rough ||= fx.dead.length > 0;
  fx.loss = Math.min(0.95, fx.loss + fx.dead.length / E.n.cyl);
  return fx;
}
