/* Registre des moteurs et résolution des données (quantités symboliques, ordres de serrage, angles d'allumage). Pur, sans three.
   Ajouter un moteur : créer src/engines/<id>.js (même format que l3.js), l'importer ici et le mettre dans `data` de son entrée. */
import l3 from './l3.js';
import l4 from './l4.js';
import l6 from './l6.js';
import v8 from './v8.js';
import v12 from './v12.js';
import w16 from './w16.js';

// ordre de déblocage ; data absente = moteur affiché verrouillé, « en préparation »
export const ROSTER = [
  { id: 'l3', name: '3 cylindres 1,0 L', ch: 75, data: l3 },
  { id: 'l4', name: '4 cylindres 2,0 L 16 soupapes', ch: 150, data: l4 },
  { id: 'l6', name: '6 cylindres en ligne 3,0 L', ch: 272, data: l6 },
  { id: 'v8', name: 'V8 5,0 L', ch: 450, data: v8 },
  { id: 'v12', name: 'V12 6,5 L à 60°', ch: 740, data: v12 },
  { id: 'w16', name: 'W16 8,0 L quadriturbo', ch: 1500, data: w16 },
];

const mod = (a, m) => ((a % m) + m) % m;
const cache = new Map();

/* angle (degrés, cycle de 720°) de chaque explosion. PMH d'un cylindre : quand le maneton pointe dans l'axe du cylindre,
   soit vilebrequin = angle du cylindre - calage du maneton (mod 360). Entre les deux PMH possibles, on garde celui qui
   rapproche l'intervalle de 720/n en suivant l'ordre d'allumage. */
export function firingAngles(layout, firing) {
  const n = firing.length, ideal = 720 / n, out = [];
  let prev = null;
  for (const num of firing) {
    const c = layout.cyl[num - 1], tdc = mod(cylAngle(layout, c) - layout.pins[c.pin].phase, 360);
    let a = tdc;
    if (prev !== null) {
      const d = (x) => Math.abs(mod(x - prev, 720) - ideal);
      a = d(tdc) <= d(tdc + 360) ? tdc : tdc + 360;
    }
    a = mod(a, 720); out.push({ cyl: num, angle: a }); prev = a;
  }
  const first = out[0].angle; for (const e of out) e.angle = mod(e.angle - first, 720);
  return out; // dans l'ordre d'allumage, premier à 0°
}
export const cylAngle = (L, c) => c.angle ?? L.banks[c.bank].angle;
export const cylX = (L, c) => L.pins[c.pin].x + (c.dx ?? L.banks[c.bank].offset ?? 0);

function journalsOf(L) {
  if (L.journals) return L.journals.slice();
  const xs = [...new Set(L.pins.map((p) => p.x))].sort((a, b) => a - b), h = L.pitch / 2, out = [xs[0] - h];
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > L.pitch * 0.4) out.push((xs[i] + xs[i - 1]) / 2);
  out.push(xs[xs.length - 1] + h);
  return out;
}

function boltOrder(kind, parts, per, E) {
  if (!kind) return null;
  const out = [];
  if (kind === 'centre') {
    const xs = E.L.journals, mid = (xs[0] + xs[xs.length - 1]) / 2;
    const idx = [...Array(parts).keys()].sort((a, b) => Math.abs(xs[a] - mid) - Math.abs(xs[b] - mid) || a - b);
    for (const i of idx) for (let j = 0; j < per; j++) out.push(i * per + j);
  } else if (kind === 'spirale') {
    const cols = per / 2, m = (cols - 1) / 2, cs = [...Array(cols).keys()].sort((a, b) => Math.abs(a - m) - Math.abs(b - m) || a - b);
    for (let i = 0; i < parts; i++) for (const c of cs) out.push(i * per + c, i * per + cols + c);
  } else if (kind === 'croix') {
    for (let i = 0; i < parts; i++) for (let j = 0; j < per / 2; j++) out.push(i * per + j, i * per + j + per / 2);
  } else throw new Error('ordre de serrage inconnu : ' + kind);
  return out;
}

/* moteur prêt à l'emploi : n (comptes), L.journals, étapes avec quantités et ordres résolus, fire (angles d'allumage) */
export function resolve(data) {
  if (cache.has(data)) return cache.get(data);
  const L = { ...data.layout }; L.journals = journalsOf(L);
  const banks = L.banks.length, perBank = L.banks.map((_, b) => L.cyl.filter((c) => c.bank === b));
  const n = { cyl: L.cyl.length, pin: L.pins.length, journal: L.journals.length, bank: banks, valve: L.cyl.length * L.valvesPerCyl, cam: banks * L.camsPerBank, cylBank: Math.max(...perBank.map((a) => a.length)) };
  n.headBolts = 2 * (Math.max(...perBank.map((a) => new Set(a.map((c) => c.pin)).size)) + 1);
  const E = { ...data, L, n };
  E.steps = data.steps.map((s) => {
    const qty = typeof s.qty === 'number' ? s.qty : n[s.qty];
    if (!(qty > 0)) throw new Error(`${data.id}/${s.id} : quantité inconnue ${s.qty}`);
    const r = { needs: [], before: [], series: false, optional: false, orient: null, bolts: null, fault: {}, ...s, qty };
    if (s.bolts) { const per = typeof s.bolts.per === 'number' ? s.bolts.per : n[s.bolts.per]; r.bolts = { ...s.bolts, per, total: per * qty, kind: s.bolts.order || null, order: boltOrder(s.bolts.order, qty, per, E) }; }
    return r;
  });
  E.step = Object.fromEntries(E.steps.map((s) => [s.id, s]));
  for (const s of E.steps) for (const d of [...s.needs, ...s.before]) if (!E.step[d]) throw new Error(`${data.id}/${s.id} : étape inconnue ${d}`);
  E.fire = firingAngles(L, data.firing);
  E.displacement = n.cyl * Math.PI / 4 * L.bore * L.bore * L.stroke * 1000; // litres
  cache.set(data, E);
  return E;
}

export const engineById = (id) => { const r = ROSTER.find((e) => e.id === id); return r && r.data ? resolve(r.data) : null; };
