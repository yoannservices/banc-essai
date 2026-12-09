/* Sauvegarde localStorage `banc-essai.v1` : argent, moteurs réussis, montage en cours, réglages, outils achetés. Relue avec contrôle :
   moteur, étape ou outil inconnus ignorés, pour qu'un ajout ne casse pas une ancienne sauvegarde (champs absents = valeurs par défaut). */
import { ROSTER, engineById } from '../engines/index.js';
import { newAssembly } from '../logic/assembly.js';

const KEY = 'banc-essai.v1';
/* panneau à outils : du confort seulement, aucun choix de stratégie, aucun défaut nouveau possible */
export const TOOLS = [
  { id: 'visseuse', name: 'Visseuse sans fil', price: 1200, desc: 'Remplace le cliquet : l’approche des vis va deux fois plus vite.' },
  { id: 'cle', name: 'Clé dynamométrique électronique', price: 900, desc: 'Lecture au dixième et écart à la cible en pourcentage, pendant le serrage.' },
  { id: 'peinture', name: 'Peintures de cache-culbuteurs', price: 600, desc: 'Choix de la teinte des cache-culbuteurs, sur tous les moteurs.' },
];
export const COVERS = { noir: ['Noir granité', 0x26272a], rouge: ['Rouge', 0x7e1d16], bleu: ['Bleu', 0x1d3557], bronze: ['Bronze', 0x6a4a26] };
const fresh = () => ({ money: 0, done: [], current: null, opt: { vol: 0.7, sens: 1, guide: true }, tools: [], cover: 'noir' });
const num = (v, lo, hi, d) => (Number.isFinite(v) && v >= lo && v <= hi ? v : d);

function cleanState(E, raw) {
  const st = newAssembly(E); if (!raw || typeof raw !== 'object' || !raw.steps) return st;
  for (const s of E.steps) {
    const r = raw.steps[s.id]; if (!r || !Array.isArray(r.parts)) continue;
    const S = st.steps[s.id];
    for (let i = 0; i < s.qty; i++) { const p = r.parts[i]; if (p && Number.isInteger(p.o) && p.o >= 0 && p.o < (s.orient ? s.orient.choices.length : 1)) S.parts[i] = { o: p.o }; }
    if (s.bolts && Array.isArray(r.tq) && Array.isArray(r.seq)) {
      const tq = Array.from({ length: s.bolts.total }, (_, b) => (Array.isArray(r.tq[b]) ? r.tq[b].filter((v) => Number.isFinite(v)).slice(0, s.bolts.passes.length) : []));
      // séquence cohérente avec les valeurs, sinon on repart de vis desserrées
      const count = Array(s.bolts.total).fill(0), seq = r.seq.filter((b) => Number.isInteger(b) && b >= 0 && b < s.bolts.total);
      for (const b of seq) count[b]++;
      if (count.every((c, b) => c === tq[b].length)) { S.tq = tq; S.seq = seq; }
    }
  }
  const t = raw.timing || {};
  st.timing = { crank: Math.round(num(t.crank, -12, 11, st.timing.crank)), cam: Math.round(num(t.cam, -12, 11, st.timing.cam)) };
  const T = E.steps.find((s) => s.timing);
  if (T && st.steps[T.id].parts.some(Boolean)) { const b = raw.belt || {}; st.belt = { crank: Math.round(num(b.crank, -12, 11, 0)), cam: Math.round(num(b.cam, -12, 11, 0)) }; }
  st.oil = num(raw.oil, 0, 50, 0); st.coolant = num(raw.coolant, 0, 100, 0); st.bled = raw.bled === true;
  return st;
}

export function clean(raw) {
  const s = fresh(); if (!raw || typeof raw !== 'object') return s;
  s.money = Math.floor(num(raw.money, 0, 1e9, 0));
  if (Array.isArray(raw.done)) s.done = ROSTER.map((r) => r.id).filter((id) => raw.done.includes(id));
  const c = raw.current, E = c && engineById(c.engine);
  if (E) s.current = { engine: E.id, state: cleanState(E, c.state) };
  const o = raw.opt || {};
  s.opt.vol = num(o.vol, 0, 1, 0.7); s.opt.sens = num(o.sens, 0.3, 3, 1); s.opt.guide = o.guide !== false;
  if (Array.isArray(raw.tools)) s.tools = TOOLS.map((t) => t.id).filter((id) => raw.tools.includes(id));
  if (Object.hasOwn(COVERS, raw.cover) && (raw.cover === 'noir' || s.tools.includes('peinture'))) s.cover = raw.cover;
  return s;
}

let raw = null; try { raw = JSON.parse(globalThis.localStorage?.getItem(KEY)); } catch { /* stockage absent ou illisible */ }
export const save = clean(raw);
export const persist = () => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(save)); } catch { /* stockage plein ou interdit */ } };
/* moteurs ouverts : le premier, puis chacun dont le précédent est réussi */
export const owns = (id) => save.tools.includes(id);
export const isUnlocked = (s, id) => { const i = ROSTER.findIndex((r) => r.id === id); return i === 0 || (i > 0 && s.done.includes(ROSTER[i - 1].id)); };
