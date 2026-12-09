/* Atelier : sol béton, murs, établi acier, panneau à outils, pied rotatif, chariot, éclairage chaud. */
import * as THREE from 'three';
import { mats, mesh, box, cylY, cylX, latheY, grain, alongY, textTex, compact } from './parts.js';

function concrete() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#7d7a74'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = 100 + Math.random() * 40; g.fillStyle = `rgba(${v},${v - 2},${v - 6},.25)`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  for (let i = 0; i < 26; i++) { const v = 70 + Math.random() * 30; g.fillStyle = `rgba(${v},${v - 4},${v - 10},.08)`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 80, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(40,38,35,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 1); g.lineTo(512, 1); g.moveTo(1, 0); g.lineTo(1, 512); g.stroke(); // joints de dalle
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function pegboard() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#4a4d4f'; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#2a2c2d'; for (let y = 12; y < 512; y += 24) for (let x = 12; x < 1024; x += 24) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
  // silhouettes peintes des outils
  g.fillStyle = 'rgba(214,206,186,.85)';
  const wrench = (x, y, l) => { g.save(); g.translate(x, y); g.fillRect(-5, 0, 10, l); g.beginPath(); g.arc(0, 0, 13, 0, 7); g.arc(0, l, 11, 0, 7); g.fill(); g.restore(); };
  for (let i = 0; i < 9; i++) wrench(80 + i * 46, 70, 150 + i * 14);
  g.fillRect(560, 60, 24, 220); g.fillRect(540, 60, 64, 40); g.fillRect(640, 60, 18, 180); g.fillRect(700, 70, 120, 26); g.fillRect(860, 60, 30, 260);
  g.font = '700 26px "Archivo Narrow", Arial'; g.fillText('CLÉS PLATES', 100, 470); g.fillText('DOUILLES', 560, 470); g.fillText('MESURE', 840, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildGarage(scene) {
  const m = mats(), G = new THREE.Group(); scene.add(G);
  const floorM = new THREE.MeshStandardMaterial({ map: concrete(), roughness: 0.92, metalness: 0 });
  const floor = mesh(new THREE.PlaneGeometry(16, 12).rotateX(-Math.PI / 2), floorM); floor.castShadow = false; G.add(floor);
  // murs en parpaings peints, bande basse grise
  const wallT = grain(196, 18, 3000, 256, 3); wallT.repeat.set(6, 2);
  const wallM = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.95, bumpMap: wallT, bumpScale: 1.5 }), lowM = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: 0.9 });
  const back = mesh(new THREE.PlaneGeometry(16, 5), wallM, 0, 2.5, -4); back.castShadow = false; G.add(back);
  const left = mesh(new THREE.PlaneGeometry(12, 5), wallM, -8, 2.5, 2); left.rotation.y = Math.PI / 2; left.castShadow = false; G.add(left);
  const right = mesh(new THREE.PlaneGeometry(12, 5), wallM, 8, 2.5, 2); right.rotation.y = -Math.PI / 2; right.castShadow = false; G.add(right);
  G.add(mesh(box(16, 1, 0.02), lowM, 0, 0.5, -3.99), mesh(box(0.02, 1, 12), lowM, -7.99, 0.5, 2), mesh(box(0.02, 1, 12), lowM, 7.99, 0.5, 2));
  const ceil = mesh(new THREE.PlaneGeometry(16, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3936, roughness: 1 }), 0, 4.6, 2); ceil.castShadow = false; G.add(ceil);
  for (let i = -3; i <= 3; i++) G.add(mesh(box(0.16, 0.3, 12), m.dark, i * 2.4, 4.45, 2)); // poutres
  // établi acier + panneau à outils
  const bench = new THREE.Group(); bench.position.set(1.2, 0, -3.55); G.add(bench);
  const steelBlue = new THREE.MeshStandardMaterial({ color: 0x3d4a52, roughness: 0.55, metalness: 0.6 });
  bench.add(mesh(box(3, 0.05, 0.75), new THREE.MeshStandardMaterial({ color: 0x8c8f91, metalness: 0.8, roughness: 0.4 }), 0, 0.92, 0));
  for (const x of [-1.42, 1.42]) for (const z of [-0.32, 0.32]) bench.add(mesh(box(0.05, 0.9, 0.05), steelBlue, x, 0.45, z));
  bench.add(mesh(box(2.9, 0.7, 0.04), steelBlue, 0, 0.5, -0.3));
  for (let i = 0; i < 4; i++) { bench.add(mesh(box(0.6, 0.16, 0.6), steelBlue, -0.95, 0.75 - i * 0.18, 0.04)); bench.add(mesh(box(0.3, 0.02, 0.02), m.steel, -0.95, 0.75 - i * 0.18, 0.35)); }
  const vise = new THREE.Group(); vise.position.set(1.1, 0.95, 0.15); bench.add(vise);
  vise.add(mesh(box(0.22, 0.1, 0.12), steelBlue), mesh(box(0.06, 0.06, 0.3), steelBlue, 0, 0.02, 0.18), mesh(cylX(0.012, 0.3, 10), m.steel, 0, 0.02, 0.32).rotateY(Math.PI / 2));
  const board = mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshStandardMaterial({ map: pegboard(), roughness: 0.8 }), 1.2, 1.85, -3.96); board.castShadow = false; G.add(board);
  // quelques vraies clés accrochées sur leurs silhouettes
  for (let i = 0; i < 9; i++) { const l = (150 + i * 14) / 512 * 1.5, w = new THREE.Group(); w.position.set(1.2 - 1.5 + (80 + i * 46) / 1024 * 3, 1.85 + 0.75 - 70 / 512 * 1.5 - l / 2, -3.94); w.add(mesh(box(0.025, l, 0.006), m.steel), mesh(cylY(0.033, 0.006, 6).rotateX(Math.PI / 2), m.steel, 0, l / 2, 0), mesh(cylY(0.028, 0.006, 12).rotateX(Math.PI / 2), m.steel, 0, -l / 2, 0)); G.add(w); }
  // étagère, bidons d'huile, pneus
  const shelf = new THREE.Group(); shelf.position.set(-5.4, 0, -3.6); G.add(shelf);
  for (let i = 0; i < 4; i++) shelf.add(mesh(box(2, 0.03, 0.5), steelBlue, 0, 0.3 + i * 0.55, 0));
  for (const x of [-0.98, 0.98]) shelf.add(mesh(box(0.04, 2, 0.5), steelBlue, x, 1, 0));
  const canM = new THREE.MeshStandardMaterial({ color: 0x7a2b20, roughness: 0.5, metalness: 0.3 });
  for (let i = 0; i < 5; i++) shelf.add(mesh(box(0.2, 0.3, 0.12), canM, -0.7 + i * 0.32, 0.47, 0));
  for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(0.3, 0.1, 12, 32), m.rubber, 6.6, 0.1 + i * 0.2, -3.2); t.rotation.x = Math.PI / 2; G.add(t); }
  const sign = mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshStandardMaterial({ map: textTex('ATELIER  N° 3', { w: 512, h: 128, bg: '#2b2e30', fg: '#d8d0bc', font: '700 64px "Archivo Narrow", Arial' }), roughness: 0.7 }), -1.6, 3.2, -3.97); G.add(sign);

  // pied rotatif : base en H sur roulettes, colonne, tête qui tourne autour de X
  const stand = new THREE.Group(); stand.position.set(0, 0, 0); G.add(stand);
  const red = new THREE.MeshStandardMaterial({ color: 0x8e2a22, roughness: 0.5, metalness: 0.4 });
  stand.add(mesh(box(0.08, 0.06, 1.0), red, 0.55, 0.08, 0), mesh(box(0.9, 0.06, 0.08), red, 0.6, 0.08, 0));
  for (const z of [-0.48, 0.48]) stand.add(mesh(cylY(0.04, 0.03, 16).rotateX(Math.PI / 2), m.rubber, 0.55, 0.04, z));
  stand.add(mesh(cylY(0.04, 0.03, 16).rotateX(Math.PI / 2), m.rubber, 1.0, 0.04, 0));
  stand.add(mesh(box(0.09, 0.85, 0.09), red, 0.6, 0.5, 0), mesh(box(0.32, 0.08, 0.08), red, 0.47, 0.93, 0));
  stand.add(mesh(cylX(0.05, 0.12, 20), m.dark, 0.34, 0.95, 0));
  const head = new THREE.Group(); head.position.set(0.28, 0.95, 0); stand.add(head);
  head.add(mesh(cylX(0.08, 0.02, 24), m.dark));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, arm = mesh(box(0.012, 0.03, 0.18), m.dark, -0.02, Math.cos(a) * 0.09, Math.sin(a) * 0.09); arm.rotation.x = a; head.add(arm); }
  const crank = mesh(cylX(0.01, 0.18, 8), m.steel, 0.38, 0.95, 0.18); crank.rotation.y = Math.PI / 2; stand.add(crank);
  const holder = new THREE.Group(); head.add(holder); // l'arrière du bloc vient contre la tête

  // chariot à pièces
  const cart = new THREE.Group(); cart.position.set(-0.45, 0, 1.15); cart.rotation.y = 0.35; G.add(cart); // z = 1,15 : le W16 tourné à 90° sur le pied balaie jusqu’à z = 0,53
  cart.add(mesh(box(1.1, 0.03, 0.6), steelBlue, 0, 0.82, 0), mesh(box(1.1, 0.03, 0.6), steelBlue, 0, 0.3, 0));
  for (const x of [-0.53, 0.53]) for (const z of [-0.28, 0.28]) { cart.add(mesh(box(0.03, 0.8, 0.03), steelBlue, x, 0.45, z)); cart.add(mesh(cylY(0.035, 0.025, 12).rotateX(Math.PI / 2), m.rubber, x, 0.035, z)); }
  cart.add(mesh(box(1.1, 0.04, 0.012), steelBlue, 0, 0.85, 0.3), mesh(box(1.1, 0.04, 0.012), steelBlue, 0, 0.85, -0.3));
  cart.add(mesh(cylX(0.012, 0.5, 10), m.steel, 0.66, 0.9, 0).rotateY(Math.PI / 2));
  const tray = new THREE.Group(); tray.position.y = 0.84; cart.add(tray);
  // tapis caoutchouc sur le chariot
  tray.add(mesh(box(1.04, 0.004, 0.54), m.rubber, 0, 0, 0));

  // éclairage : lampes d'atelier chaudes
  scene.add(new THREE.HemisphereLight(0xffe2c0, 0x2a2622, 0.55));
  const key = new THREE.SpotLight(0xffd7a8, 60, 12, 0.75, 0.55, 1.6); key.position.set(0.6, 3.6, 1.6); key.target.position.set(0, 0.9, 0); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02; key.shadow.camera.near = 1; key.shadow.camera.far = 8; scene.add(key, key.target);
  const benchL = new THREE.SpotLight(0xffd2a0, 50, 12, 0.8, 0.6, 1.6); benchL.position.set(-3.6, 3.6, 1.2); benchL.target.position.set(-3.8, 0.8, 0); benchL.castShadow = true; benchL.shadow.mapSize.set(1024, 1024); benchL.shadow.bias = -0.0002; benchL.shadow.normalBias = 0.02; scene.add(benchL, benchL.target);
  const fill = new THREE.PointLight(0xffc890, 6, 9, 1.5); fill.position.set(2.5, 2.8, 2.5); scene.add(fill);
  for (const [x, z] of [[0.6, 1.6], [-3.6, 1.2], [3.5, -2.2]]) { // abat-jour émaillés
    const l = new THREE.Group(); l.position.set(x, 3.75, z); G.add(l);
    l.add(mesh(latheY([[0.02, 0.12], [0.06, 0.1], [0.22, -0.02], [0.24, -0.04], [0.2, -0.03], [0.05, 0.08]], 24), new THREE.MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide })));
    l.add(mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1d0 }), 0, -0.01, 0));
    l.add(mesh(cylY(0.004, 0.6, 6), m.dark, 0, 0.42, 0));
  }
  compact(G);
  benchL.castShadow = false; // une seule lumière à ombres à la fois : celle de la zone où l'on travaille (main.js)
  return { G, stand, head, holder, cart, tray, key, benchL };
}
