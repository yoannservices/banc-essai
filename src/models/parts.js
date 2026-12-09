/* Pièces modélisées par code, à l'échelle réelle (mètres). Repère moteur : X = axe du vilebrequin (distribution vers -X),
   Y = haut, Z = côté. Les pièces d'un banc sont décrites dans le repère du banc (Y = axe des cylindres).
   Chaque fabrique reçoit (E, D) : moteur résolu et cotes déduites (dims() de engine.js). Les vis portent userData.bolt = j. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const PI = Math.PI;

/* ---------- textures et matières ---------- */
function canvasTex(w, h, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; return t;
}
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const grain = (base, amp, n = 2600, size = 256, blot = 3) => canvasTex(size, size, (g, w, h) => {
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = base + (rnd() - 0.5) * amp * 2; g.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},.55)`; const r = 0.5 + rnd() * blot; g.beginPath(); g.arc(rnd() * w, rnd() * h, r, 0, 7); g.fill(); }
});
// usinage : stries circulaires fines (faces de paliers, volant)
const brushed = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { const v = 110 + rnd() * 60; g.strokeStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.moveTo(0, rnd() * h); g.lineTo(w, rnd() * h); g.stroke(); } });
export function textTex(text, { w = 256, h = 64, bg = null, fg = '#e8e2d2', font = '700 40px "Archivo Narrow", Arial' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

let M = null;
export function mats() {
  if (M) return M;
  const castR = grain(200, 50, 5000, 256, 2.5), aluR = grain(150, 40, 3500), rust = grain(130, 70, 3000, 256, 4), br = brushed();
  const S = (o) => new THREE.MeshStandardMaterial(o), P = (o) => new THREE.MeshPhysicalMaterial(o);
  M = {
    cast: S({ color: 0x5d6064, metalness: 0.55, roughness: 0.85, roughnessMap: castR, bumpMap: castR, bumpScale: 0.6, name: 'fonte' }),
    alu: S({ color: 0xb4b7ba, metalness: 0.75, roughness: 0.55, roughnessMap: aluR, bumpMap: aluR, bumpScale: 0.3, name: 'alu brut' }),
    aluMachined: S({ color: 0xc9ccce, metalness: 0.9, roughness: 0.34, roughnessMap: br, name: 'alu usiné' }),
    steel: S({ color: 0xc9ccd1, metalness: 1, roughness: 0.18, name: 'acier poli' }),
    forged: S({ color: 0x4d5054, metalness: 0.8, roughness: 0.6, roughnessMap: castR, name: 'acier forgé' }),
    dark: S({ color: 0x2f3134, metalness: 0.85, roughness: 0.38, name: 'acier bruni' }),
    zinc: S({ color: 0xa9a48f, metalness: 0.9, roughness: 0.35, name: 'zingué' }),
    brass: S({ color: 0xc28b4e, metalness: 1, roughness: 0.28, name: 'coussinet' }),
    copper: S({ color: 0xb8673e, metalness: 1, roughness: 0.32 }),
    plastic: S({ color: 0x1d1e21, metalness: 0, roughness: 0.62, name: 'plastique' }),
    composite: S({ color: 0x2a2b2e, metalness: 0.05, roughness: 0.7, roughnessMap: aluR, name: 'composite' }),
    rubber: S({ color: 0x18181a, metalness: 0, roughness: 0.85, name: 'caoutchouc' }),
    ceramic: P({ color: 0xf2f0ea, metalness: 0, roughness: 0.18, clearcoat: 0.6, name: 'céramique' }),
    exhaust: S({ color: 0x6e5446, metalness: 0.55, roughness: 0.82, roughnessMap: rust, bumpMap: rust, bumpScale: 0.8, name: 'collecteur' }),
    crinkle: P({ color: 0x26272a, metalness: 0.3, roughness: 0.55, bumpMap: castR, bumpScale: 1.2, clearcoat: 0.25, name: 'peinture granitée' }),
    cover: P({ color: 0x26272a, metalness: 0.3, roughness: 0.55, bumpMap: castR, bumpScale: 1.2, clearcoat: 0.25, name: 'cache-culbuteurs' }), // teinte réglable (main.js : peinture)
    gasket: S({ color: 0x8d9095, metalness: 0.9, roughness: 0.42, name: 'joint multicouche' }),
    bead: S({ color: 0x3a5a3f, metalness: 0, roughness: 0.6, name: 'élastomère' }),
    hole: S({ color: 0x08090a, metalness: 0.2, roughness: 0.9 }),
    mark: S({ color: 0xf2efe6, metalness: 0, roughness: 0.5, emissive: 0x222222 }),
    yellow: S({ color: 0xd8a420, metalness: 0, roughness: 0.5 }),
    filter: P({ color: 0x1f2f4a, metalness: 0.4, roughness: 0.35, clearcoat: 0.8 }),
    ghost: new THREE.MeshBasicMaterial({ color: 0xffb46e, transparent: true, opacity: 0.26, depthWrite: false, depthTest: false }),
    ghostOk: new THREE.MeshBasicMaterial({ color: 0x9fe0a8, transparent: true, opacity: 0.32, depthWrite: false }),
  };
  M.ghost.userData.noLod = M.ghostOk.userData.noLod = true;
  return M;
}

/* ---------- géométrie ---------- */
// profil (u -> z, v -> y) extrudé le long de +X, de 0 à depth
export function alongX(shape, depth, bevel = 0, curve = 16) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: curve });
  g.rotateY(-PI / 2); g.translate(depth, 0, 0); return g;
}
// profil (u -> x, v -> z) extrudé le long de +Y, de 0 à depth
export function alongY(shape, depth, bevel = 0, curve = 16) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: curve });
  g.rotateX(PI / 2); g.translate(0, depth, 0); return g;
}
// révolution autour de X (pts : [rayon, x])
export function latheX(pts, seg = 32, phi0 = 0, phi = PI * 2) { const g = new THREE.LatheGeometry(pts.map(([r, x]) => V2(r, x)), seg, phi0, phi); g.rotateZ(-PI / 2); return g; }
export const latheY = (pts, seg = 32, phi0 = 0, phi = PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg, phi0, phi);
export function cylX(r, len, seg = 24, open = false) { const g = new THREE.CylinderGeometry(r, r, len, seg, 1, open); g.rotateZ(PI / 2); return g; }
export const cylY = (r, len, seg = 24, open = false) => new THREE.CylinderGeometry(r, r, len, seg, 1, open);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export function merge(list) { return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))); }
/* fusionne, par matière, les maillages fixes sans nom d'un groupe (récursif) : beaucoup moins d'appels de dessin.
   Les vis, les objets nommés (repères, cibles de clic, pièces mobiles) et les nœuds à enfants restent séparés. */
export function compact(node) {
  const byMat = new Map();
  for (const c of [...node.children]) {
    if (!c.isMesh) { compact(c); continue; }
    if (c.name || c.userData.bolt !== undefined || c.children.length || Array.isArray(c.material)) continue;
    if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(c);
  }
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const g = merge(list.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); })); if (!g) continue;
    for (const o of list) node.remove(o);
    const mm = new THREE.Mesh(g, mat); mm.castShadow = list.some((o) => o.castShadow); mm.receiveShadow = true; node.add(mm);
  }
  return node;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
export function mesh(g, m, x = 0, y = 0, z = 0, name) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (name) o.name = name; return o; }
export function roundRect(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape(), x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
const circlePath = (x, y, r, P = THREE.Path) => { const p = new P(); p.absarc(x, y, r, 0, PI * 2, true); return p; };
export function gearShape(r, teeth, depth, hole = 0) {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2, k = i % 4, rr = k === 1 || k === 2 ? r : r - depth; const p = [Math.cos(a) * rr, Math.sin(a) * rr]; i ? s.lineTo(...p) : s.moveTo(...p); }
  if (hole) s.holes.push(circlePath(0, 0, hole)); return s;
}
// enveloppe convexe de cercles (courroies)
export function hullOfCircles(cs, pad = 0) {
  const pts = [];
  for (const c of cs) for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2; pts.push([c.u + Math.cos(a) * (c.r + pad), c.v + Math.sin(a) * (c.r + pad)]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
  for (const p of pts) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (hi.length > 1 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
/* courroie : anneau entre l'enveloppe des poulies et la même enveloppe épaissie, extrudé en X. cs : [{ u: z, v: y, r }] */
export function beltGeo(cs, width, thick) {
  const outer = hullOfCircles(cs, thick), inner = hullOfCircles(cs, 0), s = new THREE.Shape(outer.map((p) => V2(...p))), h = new THREE.Path(inner.map((p) => V2(...p)).reverse());
  s.holes.push(h); return alongX(s, width, 0);
}
// hélice (ressorts)
export function springGeo(r, len, turns, wire) {
  const k = 14, pts = []; for (let i = 0; i <= turns * k; i++) { const a = (i / k) * PI * 2, y = Math.min(len, Math.max(0, (i / (turns * k)) * len)); pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * k, wire, 5, false); // 64 ressorts sur le W16 : maillage léger
}
const tube = (pts, r, seg = 40, rad = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rad, false);

/* ---------- visserie ---------- */
const BG = {};
function boltGeo(r) {
  const k = r.toFixed(4); if (BG[k]) return BG[k];
  const head = new THREE.CylinderGeometry(r * 1.7, r * 1.7, r * 1.25, 6); head.translate(0, r * 0.62 + r * 0.25, 0);
  const washer = new THREE.CylinderGeometry(r * 2.1, r * 2.1, r * 0.25, 20); washer.translate(0, r * 0.125, 0);
  const tip = new THREE.CylinderGeometry(r * 0.7, r * 0.7, r * 0.2, 12); tip.translate(0, r * 1.6, 0); // empreinte, légère
  return (BG[k] = merge([head, washer, tip]));
}
/* vis j : tête dans le repère local, direction de vissage = -dir (dir = sortie de la tête) */
export function bolt(group, j, pos, r = 0.005, dir = [0, 1, 0], m) {
  const o = mesh(boltGeo(r), m || mats().dark); o.position.set(...pos);
  o.rotation.order = 'ZXY'; // Y appliqué en premier : rotation.y (serrage, engine.js et main.js) fait tourner la vis sur son axe sans la basculer
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()); o.userData.bolt = j; o.name = 'vis';
  group.add(o); return o;
}

/* =============== BAS MOTEUR =============== */
// polyligne -> bande fermée d'épaisseur t (centrée), pour les parois d'un bloc en V
function strip(pts, t) {
  const n = pts.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
    let nu = -dv / l, nv = du / l;
    if (i > 0 && i < n - 1) { // coin : décalage allongé pour garder l'épaisseur
      const d1 = [pts[i][0] - a[0], pts[i][1] - a[1]], d2 = [b[0] - pts[i][0], b[1] - pts[i][1]], l1 = Math.hypot(...d1), l2 = Math.hypot(...d2);
      const n1 = [-d1[1] / l1, d1[0] / l1], n2 = [-d2[1] / l2, d2[0] / l2], mu = n1[0] + n2[0], mv = n1[1] + n2[1], ml = Math.hypot(mu, mv) || 1, k = 1 / Math.max(0.35, (mu / ml) * n1[0] + (mv / ml) * n1[1]);
      nu = (mu / ml) * k; nv = (mv / ml) * k;
    }
    L.push(V2(pts[i][0] + nu * t / 2, pts[i][1] + nv * t / 2)); Rr.push(V2(pts[i][0] - nu * t / 2, pts[i][1] - nv * t / 2));
  }
  return new THREE.Shape(L.concat(Rr.reverse()));
}
let LINER = null;
const linerMat = () => { if (!LINER) { LINER = mats().steel.clone(); LINER.side = THREE.DoubleSide; LINER.color.set(0x7f8388); LINER.roughness = 0.35; } return LINER; };

/* profil d'un bloc en V ou en W (repère moteur, u = z, v = y) : parois extérieures, fond de V, contour des faces */
function veeOutline(E, D) {
  const L = E.L, th = L.banks.map((b) => b.angle * PI / 180), bw = D.bw, dk = D.deck, cw = D.cw, yb = D.yb;
  const iL = th.indexOf(Math.min(...th)), iR = th.indexOf(Math.max(...th)), W = (b, Z, Y) => { const p = D.toW(b, Z, Y); return [p.z, p.y]; };
  const meet = (b, s) => W(b, s * bw, Math.max(0.02, (s * cw - s * bw * Math.cos(th[b])) / Math.sin(th[b])));
  const pL = meet(iL, -1), pR = meet(iR, 1), oL = W(iL, -bw, dk), oR = W(iR, bw, dk), nL = W(iL, bw, dk), nR = W(iR, -bw, dk);
  // fond de V : intersection des parois intérieures
  const a = W(iL, bw, 0), da = [Math.sin(th[iL]), Math.cos(th[iL])], c = W(iR, -bw, 0), dc = [Math.sin(th[iR]), Math.cos(th[iR])];
  const det = da[0] * -dc[1] + dc[0] * da[1], k = ((c[0] - a[0]) * -dc[1] + dc[0] * (c[1] - a[1])) / det, V = [a[0] + da[0] * k, a[1] + da[1] * k];
  return { left: [[-cw, yb], pL, oL], right: [[cw, yb], pR, oR], valley: [nL, V, nR], face: [[-cw, yb], pL, oL, nL, nR, oR, pR, [cw, yb]], V, nL, nR, pL, pR }; // pL, pR : sur les parois du carter (z = ±cw)
}

export function block(E, D) {
  const m = mats(), g = new THREE.Group(), L = E.L, len = D.x1 - D.x0, cw = D.cw, yb = D.yb, yt = D.yt, O = D.multi ? veeOutline(E, D) : null;
  if (!O) {
    // carter-cylindres : profil en U ouvert en bas (on voit le vilebrequin tant que le carter d'huile n'est pas posé)
    const U = new THREE.Shape([V2(-cw, yb), V2(-cw, yt - 0.03), V2(-cw + 0.03, yt), V2(cw - 0.03, yt), V2(cw, yt - 0.03), V2(cw, yb), V2(cw - 0.011, yb), V2(cw - 0.011, yt - 0.034), V2(cw - 0.038, yt - 0.011), V2(-cw + 0.038, yt - 0.011), V2(-cw + 0.011, yt - 0.034), V2(-cw + 0.011, yb)]);
    g.add(mesh(at(alongX(U, len, 0.002), D.x0, 0, 0), m.cast));
    // faces avant et arrière, avec passage du vilebrequin
    const face = new THREE.Shape([V2(-cw, yb), V2(-cw, yt - 0.03), V2(-cw + 0.03, yt), V2(cw - 0.03, yt), V2(cw, yt - 0.03), V2(cw, yb)]); face.holes.push(circlePath(0, 0, D.Rj + 0.007));
    for (const x of [D.x0 - 0.008, D.x1]) g.add(mesh(at(alongX(face, 0.008, 0.0015), x, 0, 0), m.cast));
  } else {
    // V / W : parois extérieures (carter puis flanc de chaque banc), fond de V, faces pleines (le haut de la face avant ferme le V : carter de distribution)
    for (const p of [O.left, O.right, O.valley]) g.add(mesh(at(alongX(strip(p, 0.011), len, 0.0015, 4), D.x0, 0, 0), m.cast));
    const face = new THREE.Shape(O.face.map((p) => V2(...p))); face.holes.push(circlePath(0, 0, D.Rj + 0.007));
    for (const x of [D.x0 - 0.008, D.x1]) g.add(mesh(at(alongX(face, 0.008, 0.0015), x, 0, 0), m.cast));
  }
  // rails du carter d'huile et nervures latérales
  const ribTop = O ? Math.min(O.pL[1], O.pR[1], yt - 0.03) - 0.004 : yt - 0.03, ribBot = yb + 0.01;
  for (const s of [-1, 1]) {
    g.add(mesh(box(len, 0.008, 0.016), m.cast, D.x0 + len / 2, yb + 0.004, s * (cw + 0.004)));
    if (ribTop - ribBot > 0.01) for (const x of L.journals) g.add(mesh(box(0.012, ribTop - ribBot, 0.008), m.cast, x, (ribTop + ribBot) / 2, s * (cw + 0.003)));
  }
  // paliers (cloisons) : demi-alésage pour les coussinets
  const sad = new THREE.Shape([V2(-cw + 0.011, 0), V2(-D.Rj - 0.0035, 0)]); sad.absarc(0, 0, D.Rj + 0.0035, PI, 0, true); sad.lineTo(cw - 0.011, 0); sad.lineTo(cw - 0.011, yt - 0.012); sad.lineTo(-cw + 0.011, yt - 0.012);
  const sadG = alongX(sad, 0.017); for (const x of L.journals) g.add(mesh(sadG.clone().translate(x - 0.0085, 0, 0), m.cast));
  // fûts de cylindres par banc ; chaque chemise suit l'axe de son cylindre (rangées d'un VR)
  L.banks.forEach((bk, b) => {
    const bg = new THREE.Group(); bg.rotation.x = bk.angle * PI / 180; g.add(bg);
    const [bx0, bx1] = O ? [D.x0, D.x1] : D.bx[b], bl = bx1 - bx0, bw = D.bw, top = D.deck - 0.012, bot = 0.02, h = top - bot, cx = (bx0 + bx1) / 2;
    const deck = new THREE.Shape([V2(bx0, -bw), V2(bx1, -bw), V2(bx1, bw), V2(bx0, bw)]);
    const cyls = D.cylsOf(b);
    for (const c of cyls) deck.holes.push(circlePath(c.x, c.zc, L.bore / 2));
    for (const hb of D.headBoltPos(b)) deck.holes.push(circlePath(hb[0], hb[2], 0.0045));
    bg.add(mesh(at(alongY(deck, 0.012, 0, 32), 0, top, 0), m.cast));
    if (!O) {
      bg.add(mesh(box(bl, h, 0.009), m.cast, cx, bot + h / 2, bw - 0.0045), mesh(box(bl, h, 0.009), m.cast, cx, bot + h / 2, -bw + 0.0045));
      bg.add(mesh(box(0.009, h, bw * 2), m.cast, bx0 + 0.0045, bot + h / 2, 0), mesh(box(0.009, h, bw * 2), m.cast, bx1 - 0.0045, bot + h / 2, 0));
    }
    const liner = cylY(L.bore / 2, h * 0.9, 40, true), dm = top - h * 0.45;
    for (const c of cyls) {
      const ln = mesh(liner, linerMat(), c.x, dm * Math.cos(c.rel), dm * Math.sin(c.rel)); ln.rotation.x = c.rel; bg.add(ln);
      if (!O) for (const s of [-1, 1]) bg.add(mesh(cylY(0.007, h * 0.92, 10), m.cast, c.x, bot + h * 0.5, s * (bw + 0.002))); // bossages de fûts
    }
    for (const hb of D.headBoltPos(b)) bg.add(mesh(cylY(0.0075, h * 0.5, 10), m.cast, hb[0], top - h * 0.25, hb[2] + Math.sign(hb[2]) * 0.002));
    // filtre à huile et jauge côté admission (moteur en ligne)
    if (b === 0 && !O) {
      const sI = bk.intake || 1;
      bg.add(mesh(cylY(0.038, 0.012, 24), m.cast, cx, 0.05, sI * (bw + 0.03)).rotateX(sI * PI / 2));
      const fl = mesh(latheY([[0, 0], [0.036, 0], [0.038, 0.006], [0.038, 0.085], [0.034, 0.092], [0.012, 0.094], [0, 0.094]], 32), m.filter, cx, 0.05, sI * (bw + 0.036)); fl.rotation.x = sI * PI / 2; bg.add(fl);
      const dip = mesh(tube([[bx0 + 0.04, -0.02, sI * (cw - 0.01)], [bx0 + 0.04, D.deck * 0.4, sI * (bw + 0.035)], [bx0 + 0.03, D.deck * 0.95, sI * (bw + 0.03)]], 0.004, 30, 8), m.dark); bg.add(dip);
      const hd = mesh(new THREE.TorusGeometry(0.009, 0.003, 8, 20), m.yellow, bx0 + 0.03, D.deck * 0.95 + 0.012, sI * (bw + 0.03)); hd.name = 'jauge'; bg.add(hd);
    }
  });
  if (O) {
    // V / W : filtre sur le flanc extérieur du banc opposé à l'alternateur, vers l'avant, perpendiculaire à la paroi ; jauge au fond du V, à l'arrière (à l'avant, elle croisait la distribution)
    const s0 = L.banks[0].intake || 1, bF = [...L.banks.keys()].find((b) => Math.sign(L.banks[b].angle) === -s0) ?? 0, so = Math.sign(L.banks[bF].angle) || 1;
    const fg = new THREE.Group(); fg.rotation.x = L.banks[bF].angle * PI / 180; g.add(fg);
    const Yw = Math.max(0.02, (cw - D.bw * Math.cos(L.banks[bF].angle * PI / 180)) / Math.abs(Math.sin(L.banks[bF].angle * PI / 180))) + 0.05, xf = D.x0 + 0.07;
    const base = mesh(cylY(0.038, 0.012, 24), m.cast, xf, Yw, so * (D.bw + 0.004)); base.rotation.x = so * PI / 2; fg.add(base);
    const fl = mesh(latheY([[0, 0], [0.036, 0], [0.038, 0.006], [0.038, 0.085], [0.034, 0.092], [0.012, 0.094], [0, 0.094]], 32), m.filter, xf, Yw, so * (D.bw + 0.01)); fl.rotation.x = so * PI / 2; fg.add(fl);
    const P = D.toW(0, D.plenum(0).Z, D.plenum(0).Y), yTop = Math.max(O.nL[1], P.y + D.rP) + 0.03, xd = D.x1 - 0.012;
    g.add(mesh(tube([[xd, O.V[1] + 0.01, 0], [xd, (O.V[1] + yTop) / 2, 0], [xd, yTop, 0]], 0.004, 20, 8), m.dark));
    const hd = mesh(new THREE.TorusGeometry(0.009, 0.003, 8, 20), m.yellow, xd, yTop + 0.012, 0); hd.name = 'jauge'; g.add(hd);
  }
  // pointeau fixe du repère de vilebrequin, sur la face avant
  const tri = new THREE.ConeGeometry(0.004, 0.01, 3); tri.rotateZ(PI);
  g.add(mesh(tri, m.mark, D.xT - 0.024, D.crankSprocket + 0.011, 0), mesh(box(0.004, 0.03, 0.01), m.cast, D.xT - 0.022, D.crankSprocket + 0.03, 0), mesh(box(D.x0 - D.xT + 0.024, 0.01, 0.01), m.cast, (D.x0 + D.xT - 0.022) / 2, D.crankSprocket + 0.04, 0));
  // supports moteur (en ligne ; en V les flancs des bancs les remplacent)
  if (!O) for (const s of [-1, 1]) g.add(mesh(box(0.05, 0.05, 0.03), m.cast, D.x0 + len * 0.5, 0.0, s * (cw + 0.02)));
  return g;
}

export function mainShell(E, D) { // demi-coussinet supérieur
  const g = new THREE.Group(), r = D.Rj;
  g.add(mesh(latheX([[r + 0.0025, -0.0085], [r, -0.0085], [r, 0.0085], [r + 0.0025, 0.0085], [r + 0.0025, -0.0085]], 32, PI, PI), mats().brass));
  g.add(mesh(box(0.004, 0.003, 0.003), mats().brass, 0, r + 0.003, 0)); // ergot
  return g;
}

export function crank(E, D) {
  const m = mats(), g = new THREE.Group(), L = E.L, r = D.r, pins = L.pins, wt = D.webT, pl = D.pinLen;
  const steel = [], webs = [];
  for (const p of pins) {
    const ph = p.phase * PI / 180, y = r * Math.cos(ph), z = r * Math.sin(ph);
    steel.push(at(cylX(D.Rp, pl, 28), p.x, y, z));
    // flasques : bossage du maneton + contrepoids opposé (enveloppe convexe), tournés au calage du maneton
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * PI; pts.push([Math.cos(a) * (D.Rp + 0.009), r + Math.sin(a) * (D.Rp + 0.009) * 0.6]); }
    for (let i = 0; i <= 20; i++) { const a = PI * (1.08 + (i / 20) * 0.84); pts.push([Math.cos(a) * D.Rcw, Math.sin(a) * D.Rcw]); }
    const hull = hullOfCircles(pts.map(([u, v]) => ({ u, v, r: 0.001 })), 0);
    const wg = alongX(new THREE.Shape(hull.map((q) => V2(...q))), wt, 0.0015, 8); wg.rotateX(ph);
    for (const s of [-1, 1]) webs.push(wg.clone().translate(p.x + s * (pl / 2 + wt / 2) - wt / 2, 0, 0));
    for (let k = 0; k < 2; k++) { const oh = at(cylX(0.0022, 0.0006, 8), p.x + (k - 0.5) * pl * 0.5, y * 1.0 + Math.cos(ph) * D.Rp, z + Math.sin(ph) * D.Rp); steel.push(oh); }
  }
  // tourillons : entre flasques
  const xs = pins.map((p) => p.x).sort((a, b) => a - b), face = pl / 2 + wt;
  const spans = [[xs[0] - face - 0.022, xs[0] - face]];
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 2 * face + 0.004) spans.push([xs[i - 1] + face, xs[i] - face]);
  spans.push([xs[xs.length - 1] + face, xs[xs.length - 1] + face + 0.022]);
  for (const [a, b] of spans) steel.push(at(cylX(D.Rj, b - a, 32), (a + b) / 2, 0, 0));
  // nez (distribution), bride arrière
  steel.push(at(cylX(0.016, spans[0][0] - D.x0 + 0.1, 20), (spans[0][0] + D.x0 - 0.1) / 2, 0, 0));
  const rear = spans[spans.length - 1][1];
  steel.push(at(cylX(0.022, D.x1 - rear + 0.006, 24), (rear + D.x1 + 0.006) / 2, 0, 0));
  g.add(mesh(merge(steel), m.steel), mesh(merge(webs), m.forged));
  g.add(mesh(at(cylX(0.045, 0.01, 32), D.x1 + 0.001, 0, 0), m.steel));
  // pignon de distribution avec repère, poulie damper
  // pignon et poulie pleins : un clic au centre doit toucher la cible (main.js vise les objets nommés)
  const sp = mesh(alongX(gearShape(D.crankSprocket, 22, 0.003), 0.02, 0, 4), m.dark, D.xT - 0.02, 0, 0); sp.name = 'pignon'; g.add(sp);
  g.add(mesh(box(0.004, 0.006, 0.003), m.mark, D.xT - 0.012, D.crankSprocket - 0.002, 0));
  return g;
}

export function mainCap(E, D) {
  const m = mats(), g = new THREE.Group(), w = D.Rj + 0.03, h = D.Rj + 0.028;
  const s = new THREE.Shape([V2(-w, 0), V2(-D.Rj - 0.0035, 0)]); s.absarc(0, 0, D.Rj + 0.0035, PI, 2 * PI, false); s.lineTo(w, 0); s.lineTo(w, -h + 0.008); s.lineTo(w - 0.01, -h); s.lineTo(-w + 0.01, -h); s.lineTo(-w, -h + 0.008);
  g.add(mesh(at(alongX(s, 0.017, 0.001), -0.0085, 0, 0), m.cast));
  g.add(mesh(latheX([[D.Rj + 0.0025, -0.0085], [D.Rj, -0.0085], [D.Rj, 0.0085], [D.Rj + 0.0025, 0.0085], [D.Rj + 0.0025, -0.0085]], 32, 0, PI), m.brass));
  g.add(mesh(box(0.004, 0.012, 0.006), m.cast, 0.0105, -h + 0.012, 0)); // repère de sens
  bolt(g, 0, [0, -h, -(D.Rj + 0.016)], 0.0055, [0, -1, 0]); bolt(g, 1, [0, -h, D.Rj + 0.016], 0.0055, [0, -1, 0]);
  return g;
}

/* segments : trois anneaux, coupe visible ; choix 0 = tiercés (0/120/240°), 1 = alignés */
export function rings(E, D, i, o = 0) {
  const m = mats(), g = new THREE.Group(), R = E.L.bore / 2 - 0.0012, ys = D.grooves;
  ys.forEach((y, k) => {
    const t = k === 2 ? 0.0016 : 0.0011, gap = 0.14, tor = new THREE.TorusGeometry(R, t, 6, 56, PI * 2 - gap);
    tor.rotateX(PI / 2); const o2 = mesh(tor, k === 2 ? m.dark : m.steel, 0, y, 0); o2.rotation.y = (o === 0 ? k * 2 * PI / 3 : 0) + gap / 2; g.add(o2);
  });
  return g;
}

/* piston + bielle (la bielle part dans le nœud de bielle, enfant « rod ») ; o = 0 : flèche vers la distribution (-X) */
export function piston(E, D, i, o = 0) {
  const m = mats(), g = new THREE.Group(), R = E.L.bore / 2 - 0.0004, top = D.chH, ys = D.grooves;
  const pts = [[0, top - 0.0015], [R - 0.012, top - 0.0008], [R - 0.0015, top], [R, top - 0.001]];
  for (const y of ys) pts.push([R, y + 0.0016], [R - 0.0022, y + 0.0011], [R - 0.0022, y - 0.0011], [R, y - 0.0016]);
  pts.push([R, -0.012], [R - 0.0006, -0.026], [R - 0.0045, -0.027], [R - 0.0045, top - 0.012], [0, top - 0.012]);
  g.add(mesh(latheY(pts, 48), m.aluMachined));
  const wp = mesh(cylX(0.0095, E.L.bore * 0.84, 20), m.steel); g.add(wp);
  for (const s of [-1, 1]) g.add(mesh(cylX(0.0128, 0.006, 20), m.aluMachined, s * (R - 0.006), 0, 0));
  // flèche gravée sur la calotte
  const a = new THREE.Shape([V2(-0.012, -0.002), V2(0.004, -0.002), V2(0.004, -0.006), V2(0.014, 0), V2(0.004, 0.006), V2(0.004, 0.002), V2(-0.012, 0.002)]);
  const ar = mesh(at(alongY(a, 0.0006), 0, top - 0.0008, 0), m.mark); ar.rotation.y = o === 0 ? PI : 0; ar.geometry.rotateY(0); g.add(ar);
  // bielle en H
  const rod = new THREE.Group(); rod.name = 'rod'; g.add(rod);
  const Rs = 0.0125, Rb = D.Rp + 0.011, L = E.L.rod, hw = 0.0068, bw = 0.012;
  const s = new THREE.Shape(); s.moveTo(Rb, -L); s.absarc(0, -L, Rb, 0, PI * 0.36, false); s.lineTo(bw, -L + Rb + 0.012); s.lineTo(hw, -Rs * 0.8); s.absarc(0, 0, Rs, -PI * 0.25, PI * 1.25, false);
  s.lineTo(-bw, -L + Rb + 0.012); s.absarc(0, -L, Rb, PI * 0.64, PI, false); s.lineTo(-D.Rp, -L); s.absarc(0, -L, D.Rp, PI, 0, true); s.lineTo(Rb, -L);
  s.holes.push(circlePath(0, 0, 0.0096));
  const slot = new THREE.Path([V2(hw - 0.0028, -Rs - 0.004), V2(bw - 0.003, -L + Rb + 0.01), V2(-bw + 0.003, -L + Rb + 0.01), V2(-hw + 0.0028, -Rs - 0.004)].reverse()); s.holes.push(slot);
  const rw = D.rodW;
  rod.add(mesh(at(alongX(s, rw, 0.0008), -rw / 2, 0, 0), m.forged));
  const web = new THREE.Shape([V2(hw, -Rs), V2(bw, -L + Rb + 0.012), V2(-bw, -L + Rb + 0.012), V2(-hw, -Rs)]);
  rod.add(mesh(at(alongX(web, rw * 0.36), -rw * 0.18, 0, 0), m.forged));
  rod.add(mesh(latheX([[D.Rp + 0.0018, -rw / 2], [D.Rp, -rw / 2], [D.Rp, rw / 2], [D.Rp + 0.0018, rw / 2]], 28, PI, PI), m.brass, 0, -L, 0));
  return g;
}
export function rodCap(E, D) {
  const m = mats(), g = new THREE.Group(), Rb = D.Rp + 0.011, rw = D.rodW;
  const s = new THREE.Shape(); s.moveTo(-Rb - 0.004, 0); s.lineTo(-D.Rp, 0); s.absarc(0, 0, D.Rp, PI, 2 * PI, false); s.lineTo(Rb + 0.004, 0); s.lineTo(Rb + 0.004, -0.008); s.absarc(0, -0.002, Rb, -0.25, -PI + 0.25, true); s.lineTo(-Rb - 0.004, -0.008);
  g.add(mesh(at(alongX(s, rw, 0.0008), -rw / 2, 0, 0), m.forged));
  g.add(mesh(latheX([[D.Rp + 0.0018, -rw / 2], [D.Rp, -rw / 2], [D.Rp, rw / 2], [D.Rp + 0.0018, rw / 2]], 28, 0, PI), m.brass));
  bolt(g, 0, [0, -0.01, -(Rb - 0.002)], 0.0042, [0, -1, 0]); bolt(g, 1, [0, -0.01, Rb - 0.002], 0.0042, [0, -1, 0]);
  return g;
}

export function oilPump(E, D) {
  const m = mats(), g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.03, 0.06).translate(0, -0.015, 0), m.alu));
  g.add(mesh(cylY(0.026, 0.006, 32), m.aluMachined, 0, -0.033, 0));
  // crépine 1,5 cm au-dessus du fond du carter d'huile (yb - 0.11), quelle que soit la course
  const ys = Math.min(-0.045, D.yb - 0.11 + 0.02 + (D.Rcw + 0.008)), f = (ys + 0.007) / -0.09;
  const pick = mesh(tube([[0.02, -0.03, 0.012], [0.03, -0.03 - 0.03 * f, 0.02], [0.07, -0.03 - 0.055 * f, 0.02], [0.1, -0.03 - 0.06 * f, 0.0]], 0.0065, 30, 10), m.zinc); g.add(pick);
  g.add(mesh(cylY(0.032, 0.008, 28), m.zinc, 0.1, ys, 0), mesh(new THREE.CircleGeometry(0.03, 28).rotateX(PI / 2), m.hole, 0.1, ys - 0.0045, 0));
  [[-0.028, -0.022], [0.028, -0.022], [-0.028, 0.022], [0.028, 0.022]].forEach(([x, z], j) => bolt(g, j, [x, -0.03, z], 0.004, [0, -1, 0]));
  return g;
}
export function oilPan(E, D) {
  const m = mats(), g = new THREE.Group(), len = D.x1 - D.x0 + 0.004, w = D.cw + 0.004, d1 = 0.05, d2 = 0.11;
  const prof = new THREE.Shape([V2(-w, 0), V2(w, 0), V2(w - 0.01, -d1), V2(w * 0.55, -d1 - 0.01), V2(w * 0.5, -d2), V2(-w * 0.5, -d2), V2(-w * 0.55, -d1 - 0.01), V2(-w + 0.01, -d1)]);
  prof.holes.push(new THREE.Path([V2(-w + 0.005, -0.004), V2(-w + 0.014, -d1 + 0.004), V2(-w * 0.55 + 0.004, -d1 - 0.006), V2(-w * 0.5 + 0.004, -d2 + 0.004), V2(w * 0.5 - 0.004, -d2 + 0.004), V2(w * 0.55 - 0.004, -d1 - 0.006), V2(w - 0.014, -d1 + 0.004), V2(w - 0.005, -0.004)].reverse()));
  g.add(mesh(at(alongX(prof, len, 0.002), D.x0 - 0.002, 0, 0), m.alu));
  const end = new THREE.Shape(prof.getPoints()); for (const x of [D.x0 - 0.006, D.x0 + len - 0.002]) g.add(mesh(at(alongX(end, 0.004, 0.001), x, 0, 0), m.alu));
  const fl = new THREE.Shape([V2(D.x0 - 0.008, -w - 0.012), V2(D.x0 + len + 0.004, -w - 0.012), V2(D.x0 + len + 0.004, w + 0.012), V2(D.x0 - 0.008, w + 0.012)]);
  fl.holes.push(new THREE.Path([V2(D.x0 + 0.003, -w + 0.006), V2(D.x0 + len - 0.007, -w + 0.006), V2(D.x0 + len - 0.007, w - 0.006), V2(D.x0 + 0.003, w - 0.006)].reverse()));
  g.add(mesh(at(alongY(fl, 0.006), 0, -0.006, 0), m.alu));
  for (let i = 0; i < 6; i++) g.add(mesh(box(0.004, 0.012, w), m.alu, D.x0 + 0.03 + i * (len - 0.06) / 5, -d2 - 0.004, 0)); // ailettes
  g.add(mesh(cylX(0.009, 0.01, 6), m.zinc, D.x1 - 0.01, -d2 + 0.015, 0));
  const xs = [0.12, 0.37, 0.63, 0.88].map((k) => D.x0 + k * len);
  let j = 0; for (const s of [-1, 1]) for (const x of xs) bolt(g, j++, [x, -0.006, s * (w + 0.006)], 0.0035, [0, -1, 0]);
  bolt(g, j++, [D.x0 - 0.003, -0.006, 0], 0.0035, [0, -1, 0]); bolt(g, j++, [D.x0 + len, -0.006, 0], 0.0035, [0, -1, 0]);
  return g;
}

/* =============== HAUT MOTEUR (repère du banc) =============== */
export function headGasket(E, D, b, o = 0) {
  const m = mats(), g = new THREE.Group(), [bx0, bx1] = D.bx[b], bw = D.bw + 0.004;
  const s = new THREE.Shape([V2(bx0, -bw), V2(bx1, -bw), V2(bx1, bw), V2(bx0, bw)]);
  for (const c of D.cylsOf(b)) s.holes.push(circlePath(c.x, c.zc, E.L.bore / 2 + 0.0015));
  for (const hb of D.headBoltPos(b)) s.holes.push(circlePath(hb[0], hb[2], 0.0055));
  const inner = new THREE.Group(); g.add(inner);
  inner.add(mesh(alongY(s, 0.0016, 0, 32), m.gasket));
  for (const c of D.cylsOf(b)) { const t = mesh(new THREE.TorusGeometry(E.L.bore / 2 + 0.003, 0.0009, 6, 40).rotateX(PI / 2), m.steel, c.x, 0.0016, c.zc); inner.add(t); }
  // languette repère et « HAUT »
  inner.add(mesh(box(0.02, 0.0016, 0.012), m.gasket, bx0 + 0.02, 0.0008, bw + 0.006));
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.0125).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: textTex('HAUT  ↑', { fg: '#20242a', bg: '#9ea2a7' }), roughness: 0.5, metalness: 0.4 }));
  lab.position.set(bx0 + 0.045, 0.0018, bw - 0.009); inner.add(lab);
  if (o === 1) { inner.rotation.x = PI; inner.position.y = 0.0016; }
  return g;
}

export function head(E, D, b) {
  const m = mats(), g = new THREE.Group(), [bx0, bx1] = D.bx[b], len = bx1 - bx0, hw = D.hw, H = D.headH, s = E.L.banks[b].intake || 1;
  const slab = new THREE.Shape([V2(-hw, 0), V2(hw, 0), V2(hw, 0.05), V2(hw - 0.006, 0.062), V2(-hw + 0.006, 0.062), V2(-hw, 0.05)]);
  g.add(mesh(at(alongX(slab, len, 0.002), bx0, 0, 0), m.alu));
  // rebords du puits de cames
  const rim = new THREE.Shape([V2(-hw, 0.06), V2(-hw, H), V2(-hw + 0.008, H), V2(-hw + 0.008, 0.06)]), rim2 = new THREE.Shape([V2(hw - 0.008, 0.06), V2(hw - 0.008, H), V2(hw, H), V2(hw, 0.06)]);
  g.add(mesh(at(alongX(rim, len, 0.001), bx0, 0, 0), m.alu), mesh(at(alongX(rim2, len, 0.001), bx0, 0, 0), m.alu));
  g.add(mesh(box(0.01, H - 0.06, hw * 2), m.alu, bx0 + 0.005, 0.06 + (H - 0.06) / 2, 0), mesh(box(0.01, H - 0.06, hw * 2), m.alu, bx1 - 0.005, 0.06 + (H - 0.06) / 2, 0));
  // paliers d'arbres à cames (demi-lunes)
  for (const z of D.camZ(b)) for (const x of D.colX(b)) {
    const sh = new THREE.Shape([V2(z - 0.022, 0.06), V2(z + 0.022, 0.06), V2(z + 0.022, D.camY - 0.001), V2(z + 0.0135, D.camY - 0.001)]); sh.absarc(z, D.camY - 0.001, 0.0135, 0, PI, true); sh.lineTo(z - 0.022, D.camY - 0.001);
    g.add(mesh(at(alongX(sh, 0.014), x - 0.007, 0, 0), m.alu));
  }
  // puits de bougies, poussoirs, bossages des vis
  for (const c of D.cylsOf(b)) {
    g.add(mesh(cylY(0.013, H - 0.062, 20, true), m.alu, c.x, 0.062 + (H - 0.062) / 2, c.zc), mesh(new THREE.CircleGeometry(0.012, 20).rotateX(-PI / 2), m.hole, c.x, 0.063, c.zc));
    for (const v of D.valves(c)) { const tp = v.tip; g.add(mesh(cylY(0.0075, 0.012, 16), m.aluMachined, tp[0], tp[1] - 0.004, tp[2])); }
  }
  for (const [x, , z] of D.headBoltPos(b)) g.add(mesh(cylY(0.0085, 0.006, 16), m.aluMachined, x, D.headBoltY - 0.003, z));
  // conduits : orifices d'admission et d'échappement
  for (const c of D.cylsOf(b)) for (const side of [s, -s]) {
    const o = mesh(new THREE.CircleGeometry(side === s ? 0.014 : 0.012, 24), m.hole, c.x, D.portY, side * (hw + 0.0005)); o.rotation.y = side > 0 ? 0 : PI; o.scale.set(1.25, 1, 1); g.add(o);
  }
  // vis de culasse : rangée 0 côté -z, rangée 1 côté +z, colonnes de l'avant vers l'arrière (index = rangée × colonnes + colonne)
  D.headBoltPos(b).forEach(([x, , z], j) => bolt(g, j, [x, D.headBoltY, z], 0.0055, [0, 1, 0], m.zinc));
  // pointeaux des repères d'arbres à cames, sur la face avant
  const tri = new THREE.ConeGeometry(0.004, 0.01, 3); tri.rotateZ(PI);
  for (const z of D.camZ(b)) g.add(mesh(tri, m.mark, D.xT - 0.024, D.camY + D.camPulley + 0.01, z), mesh(box(bx0 - D.xT + 0.024, 0.008, 0.008), m.alu, (bx0 + D.xT - 0.024) / 2, D.camY + D.camPulley + 0.016, z));
  if (b === 0) { // boîtier de sortie d'eau, goulot de remplissage, vis de purge
    const xb = bx1 - 0.02, ys = H * 0.6;
    g.add(mesh(box(0.04, 0.04, 0.03), m.alu, xb + 0.03, ys, 0));
    const neck = mesh(latheY([[0, 0], [0.018, 0], [0.018, 0.035], [0.022, 0.036], [0.022, 0.05], [0, 0.05]], 24), m.plastic, xb + 0.05, ys + 0.02, 0); neck.name = 'remplissage'; g.add(neck);
    const bl = mesh(cylY(0.004, 0.012, 6), m.copper, xb + 0.03, ys + 0.026, -0.012); bl.name = 'purge'; g.add(bl);
    g.add(mesh(cylX(0.012, 0.05, 16), m.rubber, xb + 0.075, ys - 0.005, 0.03));
  }
  return g;
}

export function valve(E, D, i) {
  const m = mats(), g = new THREE.Group(), c = D.valveSpec(i), r = c.headR, L = c.len;
  g.add(mesh(latheY([[0, 0], [r, 0], [r, 0.0015], [r * 0.45, 0.006], [0.0028, 0.012], [0.0028, L], [0, L]], 28), c.intake ? m.steel : m.dark));
  g.add(mesh(springGeo(0.0105, 0.032, 6, 0.0013), m.dark, 0, L - 0.045, 0));
  g.add(mesh(latheY([[0.003, 0], [0.012, 0.002], [0.012, 0.0045], [0.004, 0.006]], 20), m.steel, 0, L - 0.013, 0));
  g.add(mesh(cylY(0.0075, 0.01, 16), m.aluMachined, 0, L - 0.002, 0)); // poussoir
  return g;
}

/* arbre à cames : « shaft » tourne (enfant envoyé dans le nœud tournant), chapeaux fixes avec 4 vis */
export function cam(E, D, k) {
  const m = mats(), g = new THREE.Group(), b = D.camBank(k), [bx0, bx1] = D.bx[b], shaft = new THREE.Group(); shaft.name = 'shaft'; g.add(shaft);
  shaft.add(mesh(cylX(0.011, bx1 - bx0 + 0.06, 20), m.steel, (bx0 + bx1) / 2 - 0.03, 0, 0));
  for (const x of D.colX(b)) shaft.add(mesh(cylX(0.0133, 0.014, 28), m.steel, x, 0, 0));
  const lobe = new THREE.Shape(); { const n = 48; for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), lift = d < 1.1 ? 0.0085 * (0.5 + 0.5 * Math.cos(d / 1.1 * PI)) : 0, rr = 0.0165 + lift; const p = [Math.cos(a) * rr, Math.sin(a) * rr]; i ? lobe.lineTo(...p) : lobe.moveTo(...p); } }
  const lg = alongX(lobe, 0.014, 0.0006, 4);
  for (const lb of D.lobes(k)) { const o = mesh(lg.clone(), m.steel, lb.x - 0.007, 0, 0); o.geometry.rotateX(lb.a); shaft.add(o); }
  // poulie de distribution avec repère, moyeu hexagonal
  const xp = D.xT - 0.02, pul = mesh(alongX(gearShape(D.camPulley, 44, 0.003), 0.02, 0, 4), m.dark, xp, 0, 0); pul.name = 'poulie'; shaft.add(pul);
  shaft.add(mesh(latheX([[0.012, 0], [D.camPulley - 0.008, 0], [D.camPulley - 0.008, 0.004], [0.012, 0.004]], 40), m.aluMachined, xp - 0.002, 0, 0));
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; shaft.add(mesh(cylX(0.009, 0.022, 18), m.hole, xp + 0.01, Math.cos(a) * D.camPulley * 0.55, Math.sin(a) * D.camPulley * 0.55)); }
  shaft.add(mesh(box(0.004, 0.008, 0.004), m.mark, xp - 0.003, D.camPulley - 0.004, 0));
  shaft.add(mesh(cylX(0.009, 0.006, 6), m.zinc, xp - 0.004, 0, 0));
  // chapeaux
  const cols = D.colX(b), pick = cols.length > 2 ? [cols[1], cols[cols.length - 2]] : [cols[0], cols[cols.length - 1]];
  let j = 0;
  for (const x of pick) {
    const cs = new THREE.Shape([V2(-0.027, 0)]); cs.lineTo(-0.0135, 0); cs.absarc(0, 0, 0.0135, PI, 0, true); [[0.027, 0], [0.027, 0.012], [0.0115, 0.012], [0.0115, 0.02], [-0.0115, 0.02], [-0.0115, 0.012], [-0.027, 0.012]].forEach(([u, v]) => cs.lineTo(u, v)); // oreilles plates : les têtes de vis restent dégagées
    g.add(mesh(at(alongX(cs, 0.014, 0.0008), x - 0.007, 0, 0), m.alu));
    bolt(g, j++, [x, 0.012, -0.019], 0.0035, [0, 1, 0]); bolt(g, j++, [x, 0.012, 0.019], 0.0035, [0, 1, 0]);
  }
  return g;
}

/* chaîne (maillons en acier, géométrie fusionnée le long de l'enveloppe des pignons) ou courroie crantée, selon les données */
function chainGeo(cs, x0, width) {
  const pts = hullOfCircles(cs, 0.0035), n = pts.length, cum = [0];
  for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i % n][0] - pts[i - 1][0], pts[i % n][1] - pts[i - 1][1]));
  const per = cum[n], N = Math.round(per / 0.0095), step = per / N, parts = [], plate = box(0.0014, 0.0068, 0.0108), pin = cylX(0.0019, width, 6), M4 = new THREE.Matrix4(), Q = new THREE.Matrix4();
  let j = 0;
  for (let k = 0; k < N; k++) {
    const d = k * step; while (cum[j + 1] < d) j++;
    const a = pts[j], b = pts[(j + 1) % n], f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1), u = a[0] + (b[0] - a[0]) * f, v = a[1] + (b[1] - a[1]) * f;
    const rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (const dx of [-width / 2 + 0.0007, width / 2 - 0.0007, ...(k % 2 ? [-width / 2 + 0.0024, width / 2 - 0.0024] : [])]) parts.push(plate.clone().applyMatrix4(M4.makeTranslation(x0 + dx, v, u).multiply(Q.makeRotationX(rot))));
    parts.push(pin.clone().translate(x0, v, u));
  }
  return merge(parts);
}
export function timing(E, D) {
  const m = mats(), g = new THREE.Group(), T = D.timingLayout(), chain = E.L.timing === 'chaine';
  if (chain) g.add(mesh(chainGeo(T.circles, D.xT - 0.0095, 0.012), m.dark));
  else g.add(mesh(at(beltGeo(T.circles, 0.019, 0.0045), D.xT - 0.0195, 0, 0), m.rubber));
  // tendeur : bras, galet (patin pour une chaîne), vis ; galet enrouleur
  const t = T.tens, id = T.idler;
  g.add(mesh(latheX([[0.006, 0], [t.r, 0], [t.r, 0.02], [0.006, 0.02]], 32), chain ? m.plastic : m.steel, D.xT - 0.02, t.v, t.u));
  g.add(mesh(box(0.008, 0.05, 0.022), m.alu, D.xT + 0.006, t.v - 0.015 * Math.sign(t.v), t.u * 0.92));
  g.add(mesh(latheX([[0.006, 0], [id.r, 0], [id.r, 0.02], [0.006, 0.02]], 32), chain ? m.plastic : m.steel, D.xT - 0.02, id.v, id.u));
  bolt(g, 0, [D.xT - 0.022, t.v, t.u], 0.005, [-1, 0, 0]);
  g.add(mesh(cylX(0.005, 0.004, 6), m.zinc, D.xT - 0.022, id.v, id.u));
  // axes des galets jusqu'à la face avant (bloc ou fûts, plus en retrait sur un moteur en ligne) : ils ne flottent pas devant le moteur
  const xe = Math.max(D.x0, ...D.bx.map((b) => b[0])) + 0.002;
  for (const p of [t, id]) g.add(mesh(cylX(0.008, xe - D.xT, 16), m.alu, (xe + D.xT) / 2, p.v, p.u));
  return g;
}

export function valveCover(E, D, b) {
  const m = mats(), g = new THREE.Group(), [bx0, bx1] = D.bx[b], len = bx1 - bx0 - 0.004, hw = D.hw - 0.002;
  const p = new THREE.Shape([V2(-hw, 0), V2(hw, 0), V2(hw, 0.024), V2(hw - 0.022, 0.044), V2(-hw + 0.022, 0.044), V2(-hw, 0.024)]);
  p.holes.push(new THREE.Path([V2(-hw + 0.004, 0.0), V2(-hw + 0.004, 0.022), V2(-hw + 0.024, 0.04), V2(hw - 0.024, 0.04), V2(hw - 0.004, 0.022), V2(hw - 0.004, 0)]));
  g.add(mesh(at(alongX(p, len, 0.003), bx0 + 0.002, 0, 0), m.cover));
  const end = new THREE.Shape([V2(-hw, 0), V2(hw, 0), V2(hw, 0.024), V2(hw - 0.022, 0.044), V2(-hw + 0.022, 0.044), V2(-hw, 0.024)]);
  for (const x of [bx0 + 0.002, bx1 - 0.006]) g.add(mesh(at(alongX(end, 0.004, 0.002), x, 0, 0), m.cover));
  if (!D.zmax) for (const z of [-0.022, 0.022]) g.add(mesh(box(len * 0.82, 0.004, 0.003), m.aluMachined, (bx0 + bx1) / 2, 0.046, z)); // nervures polies (pas sur une culasse de VR : bobines sur deux rangées)
  for (const c of D.cylsOf(b)) { g.add(mesh(cylY(0.016, 0.006, 24), m.cover, c.x, 0.046, c.zc), mesh(new THREE.CircleGeometry(0.0115, 24).rotateX(-PI / 2), m.hole, c.x, 0.0495, c.zc)); }
  if (b === 0) { const cz = D.zmax ? -Math.sign(D.cylsOf(b).reduce((p, c) => (c.x < p.x ? c : p)).zc) * 0.04 : -0.04; const cap = mesh(latheY([[0, 0], [0.019, 0], [0.019, 0.004], [0.017, 0.006], [0.017, 0.016], [0, 0.018]], 24), m.plastic, bx0 + 0.035, 0.045, cz); cap.name = 'bouchon'; g.add(cap); for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.add(mesh(box(0.003, 0.01, 0.004), m.plastic, bx0 + 0.035 + Math.cos(a) * 0.018, 0.056, cz + Math.sin(a) * 0.018)); } }
  g.add(mesh(cylX(0.006, 0.03, 12), m.plastic, bx1 - 0.01, 0.03, 0.04));
  const xs = [0.08, 0.36, 0.64, 0.92].map((k) => bx0 + k * (bx1 - bx0));
  let j = 0; for (const s of [-1, 1]) for (const x of xs) bolt(g, j++, [x, 0.005, s * (hw + 0.004)], 0.0032, [0, 1, 0]);
  return g;
}

export function intake(E, D, b) {
  const m = mats(), g = new THREE.Group(), s = E.L.banks[b].intake || 1, [bx0, bx1] = D.bx[b], hw = D.hw, cyls = D.cylsOf(b), rP = D.rP;
  // plénum : côté admission (en ligne) ou dans le V, au-dessus du fond, sans toucher les culasses (D.plenum) ; repère de la culasse
  const P = D.plenum(b), py = P.Y - D.deck - 0.0016, pz = P.Z, len = bx1 - bx0 + 0.02;
  const pl = new THREE.CapsuleGeometry(rP, len - 0.06, 8, 24); pl.rotateZ(PI / 2); g.add(mesh(pl, m.composite, (bx0 + bx1) / 2, py, pz));
  if (!D.multi) g.add(mesh(box(len - 0.05, 0.008, 0.012), m.composite, (bx0 + bx1) / 2, py + rP, pz)); // nervure
  g.add(mesh(box(bx1 - bx0 - 0.008, 0.044, 0.008), m.alu, (bx0 + bx1) / 2, D.portY, s * (hw + 0.004)));
  // tubulures : sortie perpendiculaire à la culasse, puis vers le plénum, entrée sous le plénum
  for (const c of cyls) {
    const p0 = [c.x, D.portY, s * (hw + 0.006)], p1 = [c.x, D.portY + 0.004, s * (hw + 0.04)], dy = p1[1] - py, dz = p1[2] - pz, l = Math.hypot(dy, dz);
    const p3 = [c.x, py + dy / l * rP * 0.5, pz + dz / l * rP * 0.5], p2 = [c.x, (p1[1] + p3[1]) / 2 + 0.008, (p1[2] + p3[2]) / 2];
    g.add(mesh(tube([p0, p1, p2, p3], 0.0145, 30, 16), m.composite));
  }
  // boîtier papillon : à l'avant (en ligne) ; à l'arrière en V / W, l'avant du V étant pris par la distribution
  const d = D.multi ? -1 : 1, xt = D.multi ? bx1 + 0.03 : bx0 - 0.03, ring = latheX([[0.032, 0], [0.04, 0], [0.04, 0.008], [0.032, 0.008]], 28); if (d < 0) ring.rotateY(PI);
  g.add(mesh(cylX(0.03, 0.05, 28), m.alu, xt, py, pz), mesh(ring, m.aluMachined, xt - d * 0.028, py, pz));
  g.add(mesh(new THREE.CircleGeometry(0.029, 28).rotateY(-d * PI / 2), m.hole, xt - d * 0.0285, py, pz));
  g.add(mesh(box(0.03, 0.03, 0.02), m.plastic, xt, py + 0.035, pz));
  const xs = cyls.map((c) => c.x).sort((a, c2) => a - c2), bx = xs.map((x, i) => (i < xs.length - 1 ? (x + xs[i + 1]) / 2 : x + E.L.pitch * 0.45));
  bx.forEach((x, j) => bolt(g, j, [x, D.portY + (j % 2 ? -0.016 : 0.016), s * (hw + 0.008)], 0.004, [0, 0, s]));
  return g;
}

/* collecteur d'échappement : sans turbo, 4 en 1 vers une sortie sous le banc ; avec turbos, tubes vers une rampe, puis
   une descente par turbo jusqu'à la bride de sa turbine (D.turbo) ; la sortie des gaz est alors celle des turbos */
export function exhaust(E, D, b) {
  const m = mats(), g = new THREE.Group(), s = -(E.L.banks[b].intake || 1), [bx0, bx1] = D.bx[b], hw = D.hw, cyls = D.cylsOf(b), cx = (bx0 + bx1) / 2, T = D.turbosOf(b);
  g.add(mesh(box(bx1 - bx0 - 0.006, 0.04, 0.009), m.exhaust, cx, D.portY, s * (hw + 0.0045)));
  if (!T.length) {
    const out = [cx, D.portY - 0.12, s * (hw + 0.07)];
    for (const c of cyls) g.add(mesh(tube([[c.x, D.portY, s * (hw + 0.006)], [c.x, D.portY - 0.004, s * (hw + 0.045)], [(c.x + cx) / 2, D.portY - 0.07, s * (hw + 0.07)], [out[0], out[1] + 0.01, out[2]]], 0.0135, 36, 14), m.exhaust));
    g.add(mesh(cylY(0.026, 0.04, 24), m.exhaust, out[0], out[1] - 0.01, out[2]), mesh(cylY(0.04, 0.008, 24), m.exhaust, out[0], out[1] - 0.034, out[2]));
    const ex = new THREE.Object3D(); ex.name = 'sortie'; ex.position.set(out[0], out[1] - 0.04, out[2]); g.add(ex);
  } else {
    const yl = D.portY - 0.06, zl = s * (hw + 0.065), xs0 = cyls.map((c) => c.x), xa = Math.min(...xs0) - 0.025, xb = Math.max(...xs0) + 0.025;
    g.add(mesh(cylX(0.021, xb - xa, 24), m.exhaust, (xa + xb) / 2, yl, zl));
    for (const x of [xa, xb]) g.add(mesh(new THREE.SphereGeometry(0.021, 16, 10), m.exhaust, x, yl, zl));
    for (const c of cyls) g.add(mesh(tube([[c.x, D.portY, s * (hw + 0.006)], [c.x, D.portY - 0.004, s * (hw + 0.032)], [c.x, yl + 0.016, zl - s * 0.012], [c.x, yl, zl]], 0.0125, 20, 12), m.exhaust));
    for (const t of T) { // descente vers la bride de turbine (haut de la turbine, voir turbo())
      const fy = t.Y - D.deck - 0.0016 + 0.074, fz = t.Z - s * 0.005;
      g.add(mesh(tube([[t.x, yl, zl], [t.x, yl - 0.012, (zl + fz) / 2], [t.x, fy + 0.012, fz], [t.x, fy, fz]], 0.019, 16, 14), m.exhaust));
      g.add(mesh(box(0.05, 0.006, 0.05), m.exhaust, t.x, fy + 0.004, fz));
    }
  }
  const xs = cyls.map((c) => c.x).sort((a, c2) => a - c2), bx = xs.map((x, i) => (i < xs.length - 1 ? (x + xs[i + 1]) / 2 : x + E.L.pitch * 0.45));
  bx.forEach((x, j) => bolt(g, j, [x, D.portY + (j % 2 ? -0.015 : 0.015), s * (hw + 0.009)], 0.004, [0, 0, s], m.copper));
  return g;
}

export function fuelRail(E, D, b) {
  const m = mats(), g = new THREE.Group(), s = E.L.banks[b].intake || 1, [bx0, bx1] = D.bx[b], hw = D.hw, y = D.portY + 0.03, z = s * (hw + 0.03);
  g.add(mesh(cylX(0.009, bx1 - bx0 + 0.02, 20), m.steel, (bx0 + bx1) / 2, y + 0.022, z));
  for (const c of D.cylsOf(b)) {
    const inj = new THREE.Group(); inj.position.set(c.x, y, z); inj.rotation.x = -s * 0.5; g.add(inj);
    inj.add(mesh(cylY(0.0075, 0.03, 16), m.plastic, 0, 0.004, 0), mesh(cylY(0.005, 0.012, 12), m.steel, 0, -0.016, 0), mesh(box(0.012, 0.01, 0.016), m.plastic, 0, 0.016, s * 0.008));
  }
  g.add(mesh(cylX(0.004, 0.04, 10), m.steel, bx0 - 0.02, y + 0.022, z));
  const xs = D.cylsOf(b).map((c) => c.x).sort((a, c2) => a - c2), bp = [xs[0] - E.L.pitch * 0.45, xs[xs.length - 1] + E.L.pitch * 0.45];
  bp.forEach((x, j) => { g.add(mesh(box(0.014, 0.004, 0.024), m.steel, x, y + 0.01, z - s * 0.008)); bolt(g, j, [x, y + 0.012, z - s * 0.012], 0.0035, [0, 1, 0]); });
  return g;
}

export function plug(E, D) {
  const m = mats(), g = new THREE.Group();
  g.add(mesh(latheY([[0, 0], [0.0012, 0], [0.0012, 0.002], [0.007, 0.004], [0.007, 0.019], [0, 0.019]], 16), m.zinc));
  g.add(mesh(latheY([[0.0045, 0.03], [0.006, 0.033], [0.0055, 0.06], [0.003, 0.068], [0.0018, 0.075], [0, 0.075]], 20), m.ceramic));
  g.add(mesh(box(0.0016, 0.004, 0.0016), m.steel, 0.0012, -0.001, 0));
  const hx = bolt(g, 0, [0, 0.02, 0], 0.0048, [0, 1, 0], m.zinc); hx.scale.setScalar(1.05);
  return g;
}
export function coil(E, D) {
  const m = mats(), g = new THREE.Group();
  g.add(mesh(cylY(0.0105, 0.07, 20), m.plastic, 0, -0.035, 0), mesh(cylY(0.0095, 0.03, 16), m.rubber, 0, -0.085, 0));
  g.add(mesh(latheY([[0, 0], [0.016, 0], [0.017, 0.004], [0.017, 0.016], [0.014, 0.022], [0, 0.023]], 24), m.plastic), mesh(box(0.012, 0.014, 0.022), m.plastic, 0, 0.011, -0.022), mesh(box(0.008, 0.006, 0.006), m.zinc, 0, 0.011, -0.034));
  return g;
}
export function waterPump(E, D) {
  const m = mats(), g = new THREE.Group(), P = D.acc.pump, len = D.x0 - P.x + 0.002;
  g.add(mesh(latheX([[0.012, 0], [0.034, 0], [0.04, 0.012], [0.04, len - 0.01], [0.05, len - 0.006], [0.05, len], [0.012, len]], 32), m.alu, P.x, 0, 0));
  g.add(mesh(latheX([[0.01, -0.024], [P.r, -0.024], [P.r - 0.003, -0.021], [P.r, -0.018], [P.r - 0.003, -0.015], [P.r, -0.012], [P.r - 0.003, -0.009], [P.r, -0.006], [P.r, 0], [0.01, 0]], 40), m.dark, P.x, 0, 0));
  g.add(mesh(cylX(0.012, 0.03, 16), m.alu, P.x + len * 0.5, -0.04, 0.0));
  for (let j = 0; j < 3; j++) { const a = j * 2 * PI / 3 + 0.3; bolt(g, j, [P.x + len, Math.cos(a) * 0.046, Math.sin(a) * 0.046], 0.0038, [-1, 0, 0]); }
  return g;
}
export function flywheel(E, D) {
  const m = mats(), g = new THREE.Group(), R = D.flyR;
  g.add(mesh(latheX([[0.02, 0], [R - 0.012, 0], [R - 0.012, 0.004], [R - 0.02, 0.006], [R - 0.02, 0.022], [0.06, 0.022], [0.06, 0.016], [0.02, 0.016]], 64), m.cast));
  g.add(mesh(latheX([[0.075, 0.0225], [R - 0.024, 0.0225]], 64), m.aluMachined));
  g.add(mesh(at(alongX(gearShape(R, 120, 0.004, R - 0.012), 0.012, 0, 2), 0, 0, 0), m.dark));
  for (let i = 0; i < 6; i++) { const a = i * PI / 3; g.add(mesh(cylX(0.004, 0.024, 8), m.hole, 0.011, Math.cos(a) * (R - 0.04), Math.sin(a) * (R - 0.04))); }
  for (let j = 0; j < 6; j++) { const a = (j / 6) * PI * 2; bolt(g, j, [0.017, Math.cos(a) * 0.032, Math.sin(a) * 0.032], 0.0045, [1, 0, 0]); }
  return g;
}
export function starter(E, D) {
  const m = mats(), g = new THREE.Group();
  g.add(mesh(cylX(0.034, 0.1, 28), m.dark, -0.07, 0, 0), mesh(latheX([[0.034, 0], [0.036, 0.004], [0.036, 0.012], [0.02, 0.02], [0, 0.02]], 28), m.alu, -0.13, 0, 0).rotateY(PI));
  g.add(mesh(cylX(0.02, 0.07, 20), m.zinc, -0.04, 0.045, 0), mesh(cylX(0.006, 0.01, 8), m.copper, -0.08, 0.045, 0.01));
  g.add(mesh(cylX(0.024, 0.03, 24), m.alu, 0.0, 0, 0), mesh(alongX(gearShape(0.011, 10, 0.002, 0.004), 0.014, 0, 2), m.steel, 0.015, 0, 0));
  g.add(mesh(box(0.008, 0.07, 0.03), m.alu, -0.012, 0, 0));
  bolt(g, 0, [-0.018, 0.03, 0], 0.005, [-1, 0, 0]); bolt(g, 1, [-0.018, -0.03, 0], 0.005, [-1, 0, 0]);
  return g;
}
export function alternator(E, D) {
  const m = mats(), g = new THREE.Group(), A = D.acc.alt, x = A.x;
  g.add(mesh(cylX(0.055, 0.075, 32), m.alu, x + 0.07, 0, 0));
  for (let i = 0; i < 16; i++) { const a = i * PI / 8; g.add(mesh(box(0.05, 0.004, 0.012), m.hole, x + 0.07, Math.cos(a) * 0.054, Math.sin(a) * 0.054).rotateX(a)); }
  g.add(mesh(latheX([[0.02, 0], [0.05, 0], [0.05, 0.03], [0.02, 0.03]], 32), m.plastic, x + 0.108, 0, 0));
  g.add(mesh(latheX([[0.008, -0.022], [A.r, -0.022], [A.r - 0.003, -0.018], [A.r, -0.014], [A.r - 0.003, -0.010], [A.r, -0.006], [A.r, 0], [0.008, 0]], 32), m.steel, x + 0.026, 0, 0));
  g.add(mesh(cylX(0.012, 0.02, 6), m.zinc, x + 0.002, 0, 0));
  for (const s of [-1, 1]) g.add(mesh(box(0.012, 0.03, 0.025), m.alu, x + 0.07, s * 0.06, 0));
  // patte de fixation jusqu'à la paroi du carter (z = ±cw), au-dessus du plan de joint du carter d'huile
  const zw = Math.sign(A.z) * D.cw - A.z, sw = Math.sign(zw), lw = Math.abs(zw) - 0.032;
  g.add(mesh(box(0.024, 0.022, lw), m.alu, D.x0 + 0.004, D.yb + 0.014 - A.y, sw * (0.035 + lw / 2)));
  bolt(g, 0, [x + 0.07, 0.072, 0], 0.005, [0, 1, 0]); bolt(g, 1, [x + 0.07, -0.072, 0], 0.005, [0, -1, 0]);
  return g;
}
export function accBelt(E, D) {
  const m = mats(), g = new THREE.Group(), C = D.acc;
  const dg = new THREE.Group(); dg.name = 'damper'; g.add(dg); // poulie damper : part dans le vilebrequin (tourne avec lui)
  const dp = latheX([[0.016, 0], [D.damperR, 0], [D.damperR, 0.004], [D.damperR - 0.003, 0.006], [D.damperR, 0.008], [D.damperR - 0.003, 0.010], [D.damperR, 0.012], [D.damperR - 0.003, 0.014], [D.damperR, 0.016], [D.damperR, 0.022], [0.03, 0.022], [0.03, 0.03], [0.016, 0.03]], 48);
  dg.add(mesh(dp, m.dark, D.xA - 0.011, 0, 0), mesh(at(cylX(0.009, 0.006, 6), D.xA - 0.014, 0, 0), m.zinc));
  dg.add(mesh(latheX([[D.damperR - 0.012, 0], [D.damperR - 0.006, 0], [D.damperR - 0.006, 0.02], [D.damperR - 0.012, 0.02]], 48), m.rubber, D.xA - 0.010, 0, 0));
  g.add(mesh(at(beltGeo([{ u: 0, v: 0, r: D.damperR }, { u: C.pump.z, v: C.pump.y, r: C.pump.r }, { u: C.alt.z, v: C.alt.y, r: C.alt.r }, { u: C.tens.z, v: C.tens.y, r: C.tens.r }], 0.018, 0.004), D.xA - 0.008, 0, 0), m.rubber));
  g.add(mesh(latheX([[0.006, 0], [C.tens.r, 0], [C.tens.r, 0.02], [0.006, 0.02]], 32), m.steel, D.xA - 0.009, C.tens.y, C.tens.z));
  g.add(mesh(cylX(0.006, 0.006, 6), m.zinc, D.xA - 0.012, C.tens.y, C.tens.z));
  // bras du tendeur (derrière la poulie damper) jusqu'à un point de la face avant du bloc, puis entretoise jusqu'à la face
  const T = C.tens, za = Math.min(D.cw - 0.014, Math.max(-D.cw + 0.014, T.z)), ya = Math.min(D.yt - 0.014, Math.max(D.yb + 0.014, T.y)), dz = za - T.z, dy = ya - T.y, xb = D.xA + 0.024;
  g.add(mesh(cylX(0.007, 0.018, 12), m.alu, D.xA + 0.02, T.y, T.z));
  const arm = mesh(box(0.01, 0.018, Math.hypot(dz, dy) + 0.018), m.alu, xb, (T.y + ya) / 2, (T.z + za) / 2); arm.rotation.x = Math.atan2(-dy, dz); g.add(arm);
  g.add(mesh(cylX(0.009, D.x0 + 0.004 - xb, 12), m.alu, (D.x0 + 0.004 + xb) / 2, ya, za));
  return g;
}
/* turbocompresseur (repère du banc, origine = centre de la turbine, axe le long de X) : bride d'entrée en haut (vis), descente
   d'échappement « sortie », tube de suralimentation du compresseur jusqu'au plénum de son banc, par-dessus le cache-culbuteurs */
export function turbo(E, D, i) {
  const m = mats(), g = new THREE.Group(), t = D.turbo(i), s = t.s, d = t.d, P = D.plenum(t.b), X = (x) => d * x;
  const lx = (geo) => (d < 0 ? geo.rotateY(PI) : geo); // pièce de révolution orientée le long de X : retournée (pas de miroir)
  g.add(mesh(new THREE.TorusGeometry(0.05, 0.024, 14, 36, PI * 1.7).rotateY(PI / 2), m.exhaust), mesh(cylX(0.042, 0.04, 28), m.exhaust));
  g.add(mesh(cylX(0.026, 0.045, 20), m.dark, X(0.045), 0, 0), mesh(tube([[X(0.045), 0.026, 0], [X(0.045), 0.06, -s * 0.02], [X(0.03), 0.1, -s * 0.03]], 0.003, 12, 6), m.steel)); // palier central, arrivée d'huile
  g.add(mesh(new THREE.TorusGeometry(0.052, 0.024, 14, 36, PI * 1.7).rotateY(PI / 2).rotateX(PI), m.alu, X(0.092), 0, 0), mesh(cylX(0.046, 0.032, 28), m.alu, X(0.092), 0, 0));
  g.add(mesh(lx(latheX([[0.03, 0], [0.034, 0], [0.034, 0.022], [0.03, 0.022]], 24)), m.aluMachined, X(0.108), 0, 0), mesh(new THREE.CircleGeometry(0.03, 24).rotateY(d * PI / 2), m.hole, X(0.128), 0, 0));
  // bride d'entrée de turbine (reçoit la descente du collecteur)
  g.add(mesh(cylY(0.022, 0.035, 18), m.exhaust, 0, 0.056, -s * 0.005), mesh(box(0.052, 0.008, 0.052), m.exhaust, 0, 0.074, -s * 0.005));
  [[0.018, 0.018], [-0.018, 0.018], [0.018, -0.018], [-0.018, -0.018]].forEach(([x, z], j) => bolt(g, j, [x, 0.078, -s * 0.005 + z], 0.004, [0, 1, 0]));
  // sortie des gaz : coude vers le bas, à l'opposé du compresseur
  const end = [X(-0.075), -0.11, s * 0.015];
  g.add(mesh(tube([[X(-0.02), 0, 0], [X(-0.055), 0, 0], [X(-0.072), -0.04, s * 0.01], end], 0.029, 24, 16), m.exhaust), mesh(cylY(0.04, 0.008, 24), m.exhaust, end[0], end[1], end[2]));
  const ex = new THREE.Object3D(); ex.name = 'sortie'; ex.position.set(end[0], end[1] - 0.006, end[2]); g.add(ex);
  // suralimentation : du haut du compresseur, monte le long du flanc échappement, passe au-dessus du cache, redescend sur le plénum
  const o = [t.x, t.Y, t.Z], yT = D.headTop + 0.05, xc = X(0.092), L = (x, Y, Z) => [x, Y - o[1], Z - o[2]];
  const pts = [[xc, 0.07, s * 0.02], [xc, 0.13, s * 0.03], L(xc, yT - 0.05, s * (D.hw + 0.07)), L(xc, yT, s * (D.hw * 0.5)), L(xc, yT, P.Z * 0.5), L(xc, yT - 0.02, P.Z), L(xc, P.Y + D.rP + 0.02, P.Z), L(xc, P.Y + D.rP * 0.4, P.Z)];
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 90, 0.021, 14, false), m.aluMachined));
  return g;
}

export const FACTORY = { block, mainShell, crank, mainCap, rings, piston, rodCap, oilPump, oilPan, headGasket, head, valve, cam, timing, valveCover, intake, exhaust, fuelRail, plug, coil, waterPump, flywheel, starter, alternator, accBelt, turbo };
