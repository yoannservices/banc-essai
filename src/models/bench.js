/* Banc d'essai : bâti, frein dynamométrique, arbre de transmission, extraction des gaz, pupitre à cadrans (CanvasTexture), fumées. */
import * as THREE from 'three';
import { mats, mesh, box, cylX, cylY, latheX, compact } from './parts.js';

export const BENCH_POS = new THREE.Vector3(-3.8, 0, 0);

function dialCanvas(label, unit, max, step, red) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  let last = 0;
  const draw = (v) => {
    last = v; const g = c.getContext('2d'); g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#16181a'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
    g.fillStyle = '#ebe5d6'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill();
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, ang = (x) => a0 + (a1 - a0) * Math.min(1, Math.max(0, x / max));
    if (red !== undefined) { g.strokeStyle = '#b5401e'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 96, ang(red), a1); g.stroke(); }
    g.strokeStyle = '#1c1d1f'; g.fillStyle = '#1c1d1f'; g.font = '700 19px "Space Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const div = unit.startsWith('x1000') ? 1000 : 1, wide = g.measureText(String(Math.round(max / div))).width + 10;
    const every = Math.max(1, Math.ceil(wide / ((a1 - a0) * 68 * step / max))); // un libellé sur « every » : écart sur l'arc (rayon 68) >= largeur du plus long
    for (let x = 0; x <= max + 1e-6; x += step / 2) {
      const a = ang(x), big = Math.abs(x / step - Math.round(x / step)) < 1e-6, r0 = big ? 86 : 92;
      g.lineWidth = big ? 3 : 1.5; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102); g.stroke();
      if (big && Math.round(x / step) % every === 0) g.fillText(String(Math.round(x / div)), 128 + Math.cos(a) * 68, 128 + Math.sin(a) * 68);
    }
    // nom et unité sous les libellés extrêmes (y = 176 environ), entre les deux bouts du cadran
    g.font = '700 17px "Archivo Narrow", Arial'; g.fillText(label, 128, 198); g.font = '400 15px "Archivo Narrow", Arial'; g.fillText(unit, 128, 218);
    const a = ang(v); g.strokeStyle = '#b5401e'; g.lineWidth = 4; g.beginPath(); g.moveTo(128 - Math.cos(a) * 14, 128 - Math.sin(a) * 14); g.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.stroke();
    g.fillStyle = '#1c1d1f'; g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill();
    t.needsUpdate = true;
  };
  // échelle selon le moteur (main.js : zone rouge et couple maxi du moteur au banc)
  const setRange = (m, s, r) => { max = m; step = s; red = r; draw(last); };
  draw(0); return { t, draw, setRange };
}

function monitorCanvas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const draw = (E, pts, live) => {
    const g = c.getContext('2d'); g.fillStyle = '#101412'; g.fillRect(0, 0, 512, 288);
    const X = (r) => 40 + (r / E.redline) * 450, maxCh = E.power.ch * 1.25, maxNm = E.torque.nm * 1.4, Y1 = (v) => 250 - (v / maxCh) * 220, Y2 = (v) => 250 - (v / maxNm) * 220;
    g.strokeStyle = 'rgba(160,200,170,.15)'; g.lineWidth = 1; for (let r = 1000; r <= E.redline; r += 1000) { g.beginPath(); g.moveTo(X(r), 20); g.lineTo(X(r), 250); g.stroke(); }
    g.setLineDash([6, 6]); g.strokeStyle = 'rgba(230,220,190,.5)'; g.beginPath(); g.moveTo(40, Y1(E.power.ch)); g.lineTo(490, Y1(E.power.ch)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#9fb8a6'; g.font = '16px "Space Mono", monospace'; g.fillText(`visé ${E.power.ch} ch`, 50, Y1(E.power.ch) - 8); g.fillText('tr/min', 440, 275);
    const line = (key, Y, col) => { g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.rpm), Y(p[key])) : g.moveTo(X(p.rpm), Y(p[key])))); g.stroke(); };
    if (pts.length > 1) { line('ch', Y1, '#e2a33a'); line('nm', Y2, '#8fc7a0'); }
    g.fillStyle = '#e2a33a'; g.fillText('puissance (ch)', 50, 24); g.fillStyle = '#8fc7a0'; g.fillText('couple (N·m)', 220, 24);
    if (live) { g.fillStyle = '#e8e2d2'; g.font = '700 20px "Space Mono", monospace'; g.fillText(live, 330, 52); }
    t.needsUpdate = true;
  };
  return { t, draw };
}

/* fumées et vapeurs : réserve fixe de points */
export class Smoke {
  constructor(scene) {
    this.n = 160; this.p = new Float32Array(this.n * 3).fill(-99); this.v = new Float32Array(this.n * 3); this.l = new Float32Array(this.n); this.i = 0;
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.mat = new THREE.PointsMaterial({ size: 0.18, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.35, depthWrite: false, color: 0xffffff });
    this.o = new THREE.Points(this.g, this.mat); this.o.frustumCulled = false; scene.add(this.o);
  }
  emit(pos, color, n = 1, spread = 0.05, up = 0.4) {
    this.mat.color.set(color);
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n; this.p.set([pos.x + (Math.random() - 0.5) * spread, pos.y, pos.z + (Math.random() - 0.5) * spread], i * 3); this.v.set([(Math.random() - 0.5) * 0.15, up * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 0.15], i * 3); this.l[i] = 2 + Math.random(); }
  }
  update(dt) { for (let i = 0; i < this.n; i++) if (this.l[i] > 0) { this.l[i] -= dt; const k = i * 3; for (let j = 0; j < 3; j++) this.p[k + j] += this.v[k + j] * dt; this.v[k + 1] *= 1 - 0.3 * dt; if (this.l[i] <= 0) this.p[k + 1] = -99; } this.g.attributes.position.needsUpdate = true; }
}

export function buildBench(scene) {
  const m = mats(), G = new THREE.Group(); G.position.copy(BENCH_POS); scene.add(G);
  const blue = new THREE.MeshStandardMaterial({ color: 0x2d3e4a, roughness: 0.5, metalness: 0.6 }), grey = new THREE.MeshStandardMaterial({ color: 0x7c8287, roughness: 0.45, metalness: 0.7 });
  // bâti : longerons, traverses, supports moteur
  for (const z of [-0.32, 0.32]) G.add(mesh(box(1.9, 0.1, 0.1), blue, 0.25, 0.42, z));
  for (const x of [-0.65, 0.25, 1.15]) for (const z of [-0.32, 0.32]) G.add(mesh(box(0.1, 0.42, 0.1), blue, x, 0.21, z));
  for (const x of [-0.65, 1.15]) G.add(mesh(box(0.1, 0.1, 0.74), blue, x, 0.42, 0));
  G.add(mesh(box(2.2, 0.02, 1.0), new THREE.MeshStandardMaterial({ color: 0x3b3d3f, roughness: 0.4, metalness: 0.6 }), 0.25, 0.005, 0)); // bac de rétention
  const mount = new THREE.Group(); mount.position.set(-0.1, 0.92, 0); G.add(mount); // le moteur s'y accroche
  // berceau réglé sur le moteur accroché (main.js : mount.add puis position) : une traverse sous chaque bout du carter d'huile,
  // deux plots sous le fond du carter, montants posés au sol hors des longerons ; traverse rentrée vers le milieu tant qu'elle
  // touche une descente de turbo (sortie à t.x - d * 0,075, voir turbo() de parts.js)
  const cradle = new THREE.Group(); G.add(cradle);
  const seat = (D, rx) => {
    cradle.traverse((o) => o.geometry?.dispose()); cradle.clear();
    const top = mount.position.y + D.yb - 0.11, beam = top - 0.045, foot = 0.015; // fond du carter d'huile (oilPan : yb - 0.11)
    const outs = D.bx.flatMap((_, b) => D.turbosOf(b).map((t) => t.x - t.d * 0.075)), mid = (D.x0 + D.x1) / 2;
    for (let xe of [D.x0 + 0.06, D.x1 - 0.06]) {
      while (outs.some((o) => Math.abs(xe - o) < 0.085) && Math.abs(xe - mid) > 0.05) xe += Math.sign(mid - xe) * 0.005;
      const x = mount.position.x + rx + xe;
      cradle.add(mesh(box(0.06, 0.04, 0.86), blue, x, beam, 0));
      for (const s of [-1, 1]) cradle.add(mesh(cylY(0.022, 0.025, 16), m.rubber, x, top - 0.0125, s * 0.035), mesh(box(0.06, beam - 0.02 - foot, 0.06), blue, x, (beam - 0.02 + foot) / 2, s * 0.4), mesh(box(0.14, 0.01, 0.14), blue, x, foot + 0.005, s * 0.4));
    }
  };
  mount.addEventListener('childadded', ({ child }) => { const D = child.userData.D; if (D) queueMicrotask(() => seat(D, child.position.x)); }); // position posée juste après add()
  // frein à courants de Foucault
  const dyno = new THREE.Group(); dyno.position.set(0.95, 0.92, 0); G.add(dyno);
  dyno.add(mesh(cylX(0.28, 0.34, 40), grey));
  for (let i = 0; i < 18; i++) dyno.add(mesh(latheX([[0.28, 0], [0.3, 0], [0.3, 0.008], [0.28, 0.008]], 40), grey, -0.15 + i * 0.018, 0, 0));
  dyno.add(mesh(cylX(0.06, 0.12, 24), m.steel, -0.22, 0, 0), mesh(box(0.5, 0.5, 0.5), blue, 0, -0.55, 0));
  dyno.add(mesh(box(0.08, 0.16, 0.06), m.dark, 0, 0.33, 0.12));
  const shaft = new THREE.Group(); shaft.position.set(0.5, 0.92, 0); G.add(shaft); // arbre : longueur ajustée au montage
  const sh = mesh(cylX(0.022, 1, 20), m.steel); shaft.add(sh);
  const guard = mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8a52a, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide })); shaft.add(guard);
  // extraction : gaine souple vers le mur
  const hoseM = new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.6, metalness: 0.5 });
  let hose = null;
  const connectExhaust = (world) => {
    if (hose) G.remove(hose);
    const p = G.worldToLocal(world.clone()), pts = [p, p.clone().add(new THREE.Vector3(0, -0.15, 0)), new THREE.Vector3(p.x + 0.2, 0.25, -1.4), new THREE.Vector3(p.x + 0.4, 1.2, -3.6)];
    hose = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.045, 14, false), hoseM); G.add(hose);
  };
  // pupitre
  const desk = new THREE.Group(); desk.position.set(1.75, 0, 1.15); desk.rotation.y = -0.85; G.add(desk);
  desk.add(mesh(box(1.4, 0.9, 0.55), blue, 0, 0.45, 0));
  const panel = mesh(box(1.4, 0.06, 0.45), new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.6 }), 0, 1.05, 0.03); panel.rotation.x = 0.6; desk.add(panel); /* face vers l'opérateur (+z du pupitre), bord avant posé sur le bâti (y 0,9), bord arrière sous l'écran */
  const dials = [dialCanvas('RÉGIME', 'x1000 tr/min', 8000, 1000, 6500), dialCanvas('COUPLE', 'N·m', 200, 20), dialCanvas('EAU', '°C', 140, 20, 110), dialCanvas('HUILE', 'bar', 6, 1)];
  dials.forEach((d, i) => { const p = mesh(new THREE.CircleGeometry(0.11, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: d.t }), -0.51 + i * 0.34, 0.032, 0.02); p.castShadow = false; p.userData.noLod = true; panel.add(p); });
  const mon = monitorCanvas(), screen = mesh(new THREE.PlaneGeometry(0.72, 0.405), new THREE.MeshBasicMaterial({ map: mon.t }), 0, 1.45, -0.2); screen.userData.noLod = true; desk.add(screen);
  desk.add(mesh(box(0.78, 0.46, 0.04), m.plastic, 0, 1.45, -0.225), mesh(box(0.05, 0.3, 0.05), m.plastic, 0, 1.17, -0.24));
  compact(G);
  return { G, mount, shaft, sh, guard, dyno, dials, mon, connectExhaust, desk };
}
