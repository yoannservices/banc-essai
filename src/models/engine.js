/* Moteur paramétrique : cotes déduites des données (bancs, manetons, cylindres), emplacements de chaque pièce,
   mouvement (vilebrequin, pistons, bielles, arbres à cames). Aucune hypothèse « en ligne » : tout passe par les bancs.
   Un cylindre peut avoir son propre angle (rangées d'un VR / W) : il vit alors dans un repère tourné de (angle - angle du banc).
   Rendu : les pièces posées sont dessinées par lots instanciés (une géométrie + une matière = un appel de dessin) ; les maillages
   d'origine restent dans la scène comme « mandataires » invisibles (matière HIDE) pour viser, survoler et serrer (main.js). */
import * as THREE from 'three';
import { FACTORY, mats, compact } from './parts.js';
import { cylAngle, cylX } from '../engines/index.js';
import { NOTCH } from '../logic/assembly.js';

const R = Math.PI / 180, mod = (a, m) => ((a % m) + m) % m, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function dims(E) {
  const L = E.L, B = L.bore, r = L.stroke / 2, chH = B * 0.42, D = { r, chH };
  D.multi = L.banks.length > 1;
  D.Rj = Math.min(0.034, Math.max(0.022, B * 0.33)); D.Rp = D.Rj * 0.88; D.Rcw = r + 0.016; D.webT = 0.012;
  // bielles côte à côte sur un maneton : largeur bornée par l'écart des cylindres qui le partagent
  const span = L.pins.map((_, p) => { const xs = L.cyl.filter((c) => c.pin === p).map((c) => cylX(L, c)).sort((a, b) => a - b); let g = 1; for (let i = 1; i < xs.length; i++) g = Math.min(g, xs[i] - xs[i - 1]); return { n: xs.length, w: xs.length ? xs[xs.length - 1] - xs[0] : 0, g }; });
  const gap = Math.min(...span.map((s) => s.g));
  D.rodW = Math.min(0.02, gap < 1 ? gap - 0.0012 : 0.02);
  D.pinLen = Math.max(...span.map((s) => s.w)) + D.rodW + 0.003;
  D.deck = r + L.rod + chH + 0.001;
  D.grooves = [chH - 0.0062, chH - 0.0098, chH - 0.0138];
  D.x0 = L.journals[0] - 0.026; D.x1 = L.journals[L.journals.length - 1] + 0.026;
  D.cw = r + 0.07; D.yb = -0.055; D.yt = 0.048;
  // cylindres : angle absolu a, angle dans le banc rel, décalage zc du centre de l'alésage au plan de joint (repère du banc)
  D.cyls = L.cyl.map((c, i) => { const a = cylAngle(L, c) * R, rel = a - L.banks[c.bank].angle * R; return { n: i + 1, i, bank: c.bank, x: cylX(L, c), a, rel, zc: D.deck * Math.tan(rel), pin: c.pin }; });
  D.zmax = Math.max(...D.cyls.map((c) => Math.abs(c.zc)));
  D.bw = B / 2 + 0.022 + D.zmax;
  D.cylsOf = (b) => D.cyls.filter((c) => c.bank === b);
  D.bx = L.banks.map((_, b) => { const xs = D.cylsOf(b).map((c) => c.x); return [Math.min(...xs) - B / 2 - 0.02, Math.max(...xs) + B / 2 + 0.02]; });
  D.colX = (b) => { const xs = [...new Set(D.cylsOf(b).map((c) => c.x))].sort((a, c) => a - c), p = Math.min(L.pitch, xs.length > 1 ? xs[1] - xs[0] : L.pitch) / 2, out = [xs[0] - p]; for (let i = 1; i < xs.length; i++) out.push((xs[i] + xs[i - 1]) / 2); out.push(xs[xs.length - 1] + p); return out; };
  D.camOff = 0.055; D.camPulley = 0.052; D.crankSprocket = D.camPulley / 2;
  D.hw = Math.max(D.bw + 0.012, L.camsPerBank > 1 ? D.camOff + 0.024 : 0);
  D.headH = 0.125; D.camY = 0.105; D.portY = 0.036; D.headBoltY = 0.07;
  D.camZ = (b) => { const s = L.banks[b].intake || 1; return L.camsPerBank > 1 ? [s * D.camOff, -s * D.camOff] : [0]; };
  D.camBank = (k) => Math.floor(k / L.camsPerBank);
  // vis de culasse : rangée 0 (-z) puis rangée 1 (+z), colonnes de l'avant vers l'arrière
  D.headBoltPos = (b) => { const cols = D.colX(b), z = B / 2 + 0.011 + D.zmax, out = []; for (const s of [-1, 1]) for (const x of cols) out.push([x, 0, s * z]); return out; };
  // soupapes : par cylindre, admission puis échappement ; siège dans la culasse, pointe sous la came (inclinaison bornée : rangée éloignée d'un VR)
  const vpc = L.valvesPerCyl, nIn = Math.ceil(vpc / 2);
  D.valveSpec = (i) => {
    const c = D.cyls[Math.floor(i / vpc)], k = i % vpc, intake = k < nIn, s = L.banks[c.bank].intake || 1, side = intake ? s : -s;
    const nSide = intake ? nIn : vpc - nIn, kk = intake ? k : k - nIn, dx = nSide > 1 ? (kk - (nSide - 1) / 2) * B * 0.4 : 0;
    const zs = side * B * 0.21 + c.zc, cz = L.camsPerBank > 1 ? side * D.camOff : side * 0.02, seat = [c.x + dx, D.deck + 0.006, zs];
    const tipY = D.deck + D.camY - 0.0175, dy = tipY - seat[1], tilt = clamp(Math.atan2(cz - zs, dy), -0.42, 0.42), tz = zs + Math.tan(tilt) * dy;
    return { c, intake, side, seat, tilt, len: dy / Math.cos(tilt), headR: intake ? B * 0.19 : B * 0.165, tip: [seat[0], D.camY - 0.0175, tz], cam: c.bank * L.camsPerBank + (L.camsPerBank > 1 ? (intake ? 0 : 1) : 0) };
  };
  D.valves = (c) => { const out = []; for (let k = 0; k < vpc; k++) out.push(D.valveSpec(c.i * vpc + k)); return out; };
  // calage : angle vilebrequin (degrés) de l'explosion de chaque cylindre
  const f0 = E.fire[0], c0 = L.cyl[f0.cyl - 1], first = mod(cylAngle(L, c0) - L.pins[c0.pin].phase, 360);
  D.fireAbs = Object.fromEntries(E.fire.map((e) => [e.cyl, e.angle + first]));
  // cames : angle des bossages pour que la levée soit maxi au bon moment (came à demi-vitesse)
  D.lobes = (k) => {
    const out = [];
    for (let i = 0; i < D.cyls.length * vpc; i++) { const v = D.valveSpec(i); if (v.cam !== k) continue; const peak = D.fireAbs[v.c.n] + (v.intake ? 470 : 260); out.push({ x: v.seat[0], a: (90 - peak / 2) * R }); }
    return out;
  };
  // repère du banc <-> repère moteur (u = z, v = y)
  D.toW = (b, Z, Y) => { const t = L.banks[b].angle * R; return { z: Y * Math.sin(t) + Z * Math.cos(t), y: Y * Math.cos(t) - Z * Math.sin(t) }; };
  D.toB = (b, z, y) => { const t = L.banks[b].angle * R; return { Y: y * Math.cos(t) + z * Math.sin(t), Z: -y * Math.sin(t) + z * Math.cos(t) }; };
  // encombrement d'une culasse avec son cache et ses bobines (repère du banc) : sert à placer plénums et tubulures sans chevauchement
  D.headTop = D.deck + D.headH + 0.05;
  const outsideHeads = (z, y, pad) => L.banks.every((_, b) => { const p = D.toB(b, z, y), dz = Math.max(0, Math.abs(p.Z) - D.hw), dy = Math.max(0, D.deck - p.Y, p.Y - D.headTop); return Math.hypot(dz, dy) > pad; });
  // plénum d'admission d'un banc (repère du banc, Y depuis l'axe du vilebrequin)
  D.rP = 0.04;
  D.plenum = (b) => {
    const s = L.banks[b].intake || 1;
    if (!D.multi) return { Y: D.deck + D.portY + 0.075, Z: s * (D.hw + 0.1) };
    const t = L.banks[b].angle, sg = Math.sign(t) || 1, port = D.toW(b, s * D.hw, D.deck + D.portY), z = sg * (D.rP + 0.009);
    let y = port.y + 0.03; while (y < 1 && !outsideHeads(z, y, D.rP + 0.008)) y += 0.004;
    return D.toB(b, z, y);
  };
  // turbos : sur le côté échappement de leur banc, répartis le long du banc ; origine = centre de la turbine (repère du banc)
  D.turbo = (i) => {
    // plusieurs turbos par banc : compresseurs tournés vers le milieu du banc, turbines et descentes vers les extrémités
    const nb = L.banks.length, b = i % nb, k = Math.floor(i / nb), per = Math.ceil(L.turbos / nb), s = -(L.banks[b].intake || 1), [x0, x1] = D.bx[b], cx = (x0 + x1) / 2;
    const d = per > 1 && k > (per - 1) / 2 ? -1 : 1, sp = Math.min(0.27, (x1 - x0) / per);
    return { b, k, s, d, x: per > 1 ? cx + (k - (per - 1) / 2) * sp : cx - 0.045, Y: D.deck + D.portY - 0.15, Z: s * (D.hw + 0.12) };
  };
  D.turbosOf = (b) => { const out = []; for (let i = 0; i < L.turbos; i++) { const t = D.turbo(i); if (t.b === b) out.push(t); } return out; };
  // plans de distribution et d'accessoires, poulies
  D.xT = D.x0 - 0.035; D.xA = D.x0 - 0.075; D.damperR = 0.064; D.flyR = 0.135;
  const s0 = L.banks[0].intake || 1;
  D.timingLayout = () => {
    const crank = { u: 0, v: 0, r: D.crankSprocket }, cams = [];
    L.banks.forEach((bk, b) => { for (const z of D.camZ(b)) { const p = D.toW(b, z, D.deck + D.camY); cams.push({ u: p.z, v: p.y, r: D.camPulley }); } });
    const by = (f) => cams.reduce((p, c) => (f(c) < f(p) ? c : p));
    const near = (cam, rr, sign, extra) => { const du = cam.u - crank.u, dv = cam.v - crank.v, l = Math.hypot(du, dv), nu = -dv / l, nv = du / l, k = Math.sign(nu) === sign ? 1 : -1, rl = (crank.r + cam.r) / 2, off = rl - rr + extra; return { u: du * 0.5 + nu * k * off, v: dv * 0.5 + nv * k * off, r: rr }; };
    const tens = near(by((c) => c.u), 0.028, -1, 0.008), idler = near(by((c) => -c.u), 0.022, 1, 0.004);
    return { circles: [crank, ...cams, tens, idler], tens, idler };
  };
  // accessoires. En ligne : pompe à eau sur la face avant côté admission, sous la distribution (son corps ne traverse pas la chaîne),
  // alternateur plus bas sur le flanc. En V / W : pompe au centre (devant le V), alternateur bas sur le flanc, sous les collecteurs
  // d'échappement qui partent vers l'arrière.
  const pump = D.multi ? { x: D.xA + 0.012, y: D.damperR + 0.062, z: 0, r: 0.042 } : { x: D.xA + 0.012, y: 0.06, z: s0 * (D.crankSprocket + 0.094), r: 0.042 };
  const alt = D.multi ? { x: D.xA - 0.014, y: -0.07, z: s0 * (D.cw + 0.085), r: 0.03 } : { x: D.xA - 0.014, y: -0.05, z: s0 * (D.cw + 0.075), r: 0.03 };
  { const mu = (pump.z + alt.z) / 2, mv = (pump.y + alt.y) / 2, du = alt.z - pump.z, dv = alt.y - pump.y, l = Math.hypot(du, dv); let nu = -dv / l, nv = du / l; if (Math.sign(nu) !== s0) { nu = -nu; nv = -nv; } const off = (pump.r + alt.r) / 2 - 0.028 + 0.01; D.acc = { pump, alt, tens: { y: mv + nv * off, z: mu + nu * off, r: 0.028 } }; }
  // encombrement global (repère moteur) : centre et rayon pour cadrer la caméra
  { const pts = [[D.xA - 0.04, D.yb - 0.12, 0], [D.x1 + 0.03, D.yb - 0.12, 0], [D.x0, 0, D.cw + 0.14], [D.x0, 0, -(D.cw + 0.14)]];
    L.banks.forEach((_, b) => { for (const Z of [-D.hw - 0.1, D.hw + 0.1]) for (const Y of [D.deck, D.headTop + 0.03]) { const p = D.toW(b, Z, Y); pts.push([D.x0, p.y, p.z]); } });
    for (let i = 0; i < L.turbos; i++) { const t = D.turbo(i), p = D.toW(t.b, t.Z * 1.25, t.Y); pts.push([t.x, p.y, p.z]); }
    const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])));
    D.center = lo.map((v, k) => (v + hi[k]) / 2); D.radius = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2; }
  return D;
}

// pièces dont la forme dépend de l'exemplaire (banc, came, turbo)
const PER = { headGasket: 1, head: 1, cam: 1, valveCover: 1, intake: 1, exhaust: 1, fuelRail: 1, turbo: 1 };
// petites pièces : pas d'ombre projetée (presque invisible, mais un appel de dessin de plus par lot)
const NOSHADOW = new Set(['valve', 'rings', 'plug', 'coil', 'mainShell', 'rodCap']);

/* lots instanciés : chaque maillage d'une pièce posée devient un mandataire invisible (matière HIDE) ; un InstancedMesh par
   couple géométrie + matière le dessine. Si main.js change la matière d'un mandataire (survol : matière de surbrillance),
   il se dessine lui-même et sort du lot tant qu'il n'a pas retrouvé HIDE. */
const HIDE = new THREE.MeshBasicMaterial({ visible: false }); HIDE.userData.noLod = true;
class Batcher {
  constructor(root) { this.g = new THREE.Group(); this.g.name = 'lots'; root.add(this.g); this.root = root; this.map = new Map(); this.inv = new THREE.Matrix4(); this.m = new THREE.Matrix4(); this.n = 0; }
  add(o, shadow) {
    const mat = o.material, key = o.geometry.id + ':' + mat.id; let b = this.map.get(key);
    if (!b) { b = { geo: o.geometry, mat, list: [], im: null, cap: 0, shadow: false }; this.map.set(key, b); }
    if (shadow && !b.shadow) { b.shadow = true; if (b.im) b.im.castShadow = true; }
    b.list.push(o); o.userData.lot = b; o.material = HIDE; o.castShadow = false; this.n++;
  }
  remove(o) { const b = o.userData.lot; if (!b) return; const k = b.list.indexOf(o); if (k >= 0) { b.list[k] = b.list[b.list.length - 1]; b.list.pop(); this.n--; } o.userData.lot = null; }
  sync() {
    this.root.updateMatrixWorld(true); this.inv.copy(this.root.matrixWorld).invert();
    for (const b of this.map.values()) {
      if (b.list.length > b.cap) {
        if (b.im) { this.g.remove(b.im); b.im.dispose(); }
        b.cap = Math.ceil(b.list.length * 1.25) + 2; b.im = new THREE.InstancedMesh(b.geo, b.mat, b.cap);
        b.im.frustumCulled = false; b.im.castShadow = b.shadow; b.im.receiveShadow = true; this.g.add(b.im);
      }
      if (!b.im) continue;
      let n = 0; for (const o of b.list) if (o.material === HIDE) b.im.setMatrixAt(n++, this.m.multiplyMatrices(this.inv, o.matrixWorld));
      b.im.count = n; b.im.visible = n > 0; b.im.instanceMatrix.needsUpdate = true;
    }
  }
}

export class EngineModel {
  constructor(E) {
    this.E = E; const D = this.D = dims(E), L = E.L;
    this.root = new THREE.Group(); this.root.name = 'moteur'; this.root.userData.D = D; // cotes lues par le berceau du banc (bench.js)
    this.crankG = new THREE.Group(); this.root.add(this.crankG);
    this.banks = L.banks.map((bk) => { const g = new THREE.Group(); g.rotation.x = bk.angle * R; this.root.add(g); return g; });
    // repère propre à chaque cylindre (rangée d'un VR / W) : tourné de rel autour de l'axe du vilebrequin
    this.cylG = D.cyls.map((c) => { const o = new THREE.Object3D(); o.rotation.x = c.rel; this.banks[c.bank].add(o); return o; });
    this.pistonN = D.cyls.map((c, i) => { const o = new THREE.Object3D(); o.position.x = c.x; this.cylG[i].add(o); return o; });
    this.rodN = D.cyls.map((c, i) => { const o = new THREE.Object3D(); this.cylG[i].add(o); return o; });
    this.camN = []; L.banks.forEach((_, b) => D.camZ(b).forEach((z) => { const o = new THREE.Object3D(); o.position.set(0, D.deck + D.camY, z); this.banks[b].add(o); this.camN.push(o); }));
    this.tpl = new Map(); this.inst = {}; for (const s of E.steps) this.inst[s.id] = Array(s.qty).fill(null);
    this.ghostG = new THREE.Group(); this.root.add(this.ghostG); this.ghostKey = '';
    this.theta = 0; this.timing = { crank: 0, cam: 0 }; this.anims = [];
    const m = mats(); this.paint = new THREE.MeshStandardMaterial({ color: 0xe0b020, roughness: 0.6 }); this.hl = new THREE.MeshStandardMaterial({ color: 0xff9a3c, emissive: 0x803000, roughness: 0.4, metalness: 0.5 });
    this.dotG = new THREE.SphereGeometry(1, 10, 6); this.m = m;
    this.lots = new Batcher(this.root);
    this.setCrank(0);
  }
  /* ----- emplacements ----- */
  slot(id, i) {
    const s = this.E.step[id], D = this.D, L = this.E.L, c = D.cyls[i];
    switch (s.part) {
      case 'block': return { parent: this.root };
      case 'mainShell': case 'mainCap': return { parent: this.root, pos: [L.journals[i], 0, 0] };
      case 'crank': case 'flywheel': return { parent: this.crankG, pos: s.part === 'flywheel' ? [D.x1 + 0.007, 0, 0] : [0, 0, 0] };
      case 'rings': case 'piston': return { parent: this.pistonN[i], split: s.part === 'piston' ? { rod: this.rodN[i] } : null };
      case 'rodCap': return { parent: this.rodN[i], pos: [0, -L.rod, 0] };
      case 'oilPump': return { parent: this.root, pos: [L.journals[0] + 0.035, -(D.Rcw + 0.008), 0] };
      case 'oilPan': return { parent: this.root, pos: [0, D.yb, 0] };
      case 'headGasket': case 'head': return { parent: this.banks[i], pos: [0, D.deck + (s.part === 'head' ? 0.0016 : 0), 0] };
      case 'valve': { const v = D.valveSpec(i); return { parent: this.banks[v.c.bank], pos: v.seat, rot: [v.tilt, 0, 0] }; }
      case 'cam': { const b = D.camBank(i), k = i % L.camsPerBank; return { parent: this.banks[b], pos: [0, D.deck + D.camY, D.camZ(b)[k]], split: { shaft: this.camN[i] } }; }
      case 'valveCover': return { parent: this.banks[i], pos: [0, D.deck + D.headH + 0.0016, 0] };
      case 'intake': case 'exhaust': case 'fuelRail': return { parent: this.banks[i], pos: [0, D.deck + 0.0016, 0] };
      case 'plug': return { parent: this.banks[c.bank], pos: [c.x, D.deck + 0.05, c.zc] };
      case 'coil': return { parent: this.banks[c.bank], pos: [c.x, D.deck + D.headH + 0.05, c.zc] };
      case 'starter': { const s0 = L.banks[0].intake || 1; return { parent: this.root, pos: [D.x1 - 0.006, -0.055, -s0 * 0.142] }; }
      case 'waterPump': return { parent: this.root, pos: [0, D.acc.pump.y, D.acc.pump.z] };
      case 'alternator': return { parent: this.root, pos: [0, D.acc.alt.y, D.acc.alt.z] };
      case 'turbo': { const t = D.turbo(i); return { parent: this.banks[t.b], pos: [t.x, t.Y, t.Z] }; }
      case 'accBelt': return { parent: this.root, split: { damper: this.crankG } };
      default: return { parent: this.root }; // timing : déjà dans le repère moteur
    }
  }
  template(id, i, o) {
    const s = this.E.step[id], v = s.part === 'valve' ? this.D.valveSpec(i) : null;
    const key = `${s.part}:${PER[s.part] ? i : v ? `${v.intake ? 1 : 0}:${v.len.toFixed(4)}` : 0}:${o}`;
    if (!this.tpl.has(key)) this.tpl.set(key, compact(FACTORY[s.part](this.E, this.D, i, o)));
    return this.tpl.get(key);
  }
  /* crée l'exemplaire i (sens o) ; renvoie { objs, bolts } */
  build(id, i, o, ghost = false) {
    const t = this.template(id, i, o).clone(), sl = this.slot(id, i), objs = [t], bolts = [];
    t.position.set(...(sl.pos || [0, 0, 0])); if (sl.rot) t.rotation.set(...sl.rot);
    t.traverse((n) => { if (n.userData.bolt !== undefined) bolts[n.userData.bolt] = n; });
    if (sl.split) for (const [name, parent] of Object.entries(sl.split)) { const ch = t.getObjectByName(name); if (ch) { t.remove(ch); ch.position.set(0, 0, 0); parent.add(ch); objs.push(ch); } }
    if (ghost) { // fantôme : rattaché au même parent pour suivre le mouvement
      for (const ob of objs) ob.traverse((n) => { if (n.isMesh) { n.material = this.m.ghost; n.castShadow = false; n.userData.ghost = { step: id, i }; n.userData.bolt = undefined; } });
    } else { // vis et maillages sans nom : dessinés par lots ; objets nommés (cibles de clic) laissés tels quels
      const part = this.E.step[id].part, small = NOSHADOW.has(part);
      for (const ob of objs) ob.traverse((n) => {
        if (!n.isMesh || n.isInstancedMesh || (n.name && n.name !== 'vis')) return;
        const g = n.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        this.lots.add(n, !small && n.userData.bolt === undefined && n.castShadow && g.boundingSphere.radius > 0.018);
      });
    }
    sl.parent.add(t);
    return { objs, bolts };
  }
  unbuild(objs) { for (const ob of objs) { ob.traverse((n) => this.lots.remove(n)); ob.parent?.remove(ob); } }
  drop(objs) { for (const o of objs) { const y = o.position.y; this.anims.push({ o, y, t: 0 }); o.position.y = y + 0.06; } }
  /* met la scène en accord avec l'état du montage */
  sync(st, animate = false) {
    const E = this.E;
    for (const s of E.steps) {
      if (s.fluid) continue;
      const P = st.steps[s.id].parts, I = this.inst[s.id];
      for (let i = 0; i < s.qty; i++) {
        const p = P[i], cur = I[i];
        if (cur && (!p || cur.o !== p.o)) { this.unbuild(cur.objs); I[i] = null; }
        if (p && !I[i]) { const b = this.build(s.id, i, p.o); I[i] = { ...b, o: p.o }; if (animate) this.drop(b.objs); }
      }
      // repère de peinture sur les vis serrées à fond, vis à moitié serrée légèrement tournée
      if (s.bolts) for (let b = 0; b < s.bolts.total; b++) {
        const inst = I[Math.floor(b / s.bolts.per)], bm = inst?.bolts[b % s.bolts.per]; if (!bm) continue;
        const n = st.steps[s.id].tq[b].length, done = n >= s.bolts.passes.length;
        bm.rotation.y = n * 0.9;
        if (done && !bm.userData.dot) { const d = new THREE.Mesh(this.dotG, this.paint), bb = bm.geometry.boundingBox || (bm.geometry.computeBoundingBox(), bm.geometry.boundingBox), r = bb.max.x; d.scale.set(r * 0.3, r * 0.12, r * 0.3); d.position.set(r * 0.45, bb.max.y, 0); bm.add(d); bm.userData.dot = d; this.lots.add(d, false); }
        if (!done && bm.userData.dot) { this.lots.remove(bm.userData.dot); bm.remove(bm.userData.dot); bm.userData.dot = null; }
      }
    }
    this.timing = st.belt ? { ...st.belt } : { ...st.timing };
    this.setCrank(this.theta);
  }
  /* fantômes des emplacements libres de l'étape (sens o) */
  showGhosts(id, st, o, can) {
    const key = can ? `${id}:${o}:${st.steps[id].parts.map((p) => (p ? 1 : 0)).join('')}` : '';
    if (key === this.ghostKey) return; this.ghostKey = key; this.clearGhosts();
    if (!can) return;
    const s = this.E.step[id];
    for (let i = 0; i < s.qty; i++) if (!st.steps[id].parts[i]) this.ghosts.push(this.build(id, i, o, true));
  }
  clearGhosts() { for (const g of this.ghosts || []) for (const o of g.objs) o.parent?.remove(o); this.ghosts = []; this.ghostKey = ''; }
  /* angle vilebrequin (degrés) : pistons, bielles, cames */
  setCrank(theta) {
    this.theta = theta; const D = this.D, L = this.E.L, th = (theta + this.timing.crank * NOTCH) * R;
    this.crankG.rotation.x = th;
    D.cyls.forEach((c, i) => {
      const phi = th + L.pins[c.pin].phase * R - c.a, r = D.r, sy = r * Math.cos(phi) + Math.sqrt(L.rod * L.rod - (r * Math.sin(phi)) ** 2);
      this.pistonN[i].position.set(c.x, sy, 0);
      this.rodN[i].position.set(c.x, sy, 0);
      this.rodN[i].rotation.x = Math.atan2(-r * Math.sin(phi), sy - r * Math.cos(phi));
    });
    const cam = theta * R / 2 + this.timing.cam * NOTCH * R; // sans courroie, les cames ne suivent pas le vilebrequin tourné à la main
    for (const n of this.camN) n.rotation.x = cam;
    this.lots.sync();
  }
  update(dt) {
    for (const a of this.anims) { a.t = Math.min(1, a.t + dt / 0.28); const k = 1 - (1 - a.t) ** 3; a.o.position.y = a.y + 0.06 * (1 - k); }
    this.anims = this.anims.filter((a) => a.t < 1);
    this.lots.sync(); // vis tournées par la clé, survol, animation de pose
  }
  /* objets à viser */
  boltMeshes() { const out = []; for (const s of this.E.steps) if (s.bolts) this.inst[s.id].forEach((inst, i) => inst?.bolts.forEach((bm, j) => { if (bm) { bm.userData.ref = { step: s.id, b: i * s.bolts.per + j }; out.push(bm); } })); return out; }
  ghostMeshes() { const out = []; for (const g of this.ghosts || []) for (const o of g.objs) o.traverse((n) => { if (n.isMesh) out.push(n); }); return out; }
  named(name) { const out = []; this.root.traverse((n) => { if (n.name === name && !n.userData.ghost) out.push(n); }); return out; }
  boltMesh(id, b) { const s = this.E.step[id], inst = this.inst[id][Math.floor(b / s.bolts.per)]; return inst?.bolts[b % s.bolts.per] || null; }
  partObj(id, i) { return this.inst[id][i]?.objs[0] || null; }
  slotWorld(id, i, v = new THREE.Vector3()) { const sl = this.slot(id, i); v.set(...(sl.pos || [0, 0, 0])); return sl.parent.localToWorld(v); }
}
