/* Banc d'Essai : atelier (montage pièce par pièce sur pied rotatif), banc d'essai (démarrage, mesure, verdict).
   Logique pure dans src/logic et src/engines ; ici : scène, gestes, caméra, son, sauvegarde. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROSTER, engineById } from './engines/index.js';
import * as A from './logic/assembly.js';
import { diagnose, effects } from './logic/faults.js';
import { Bench, verdict } from './logic/dyno.js';
import { save, persist, isUnlocked, owns, TOOLS, COVERS } from './core/save.js';
import { Input } from './core/input.js';
import { clamp, damp, RAD } from './core/util.js';
import { EngineModel } from './models/engine.js';
import { mats } from './models/parts.js';
import { buildGarage } from './models/garage.js';
import { buildBench, Smoke } from './models/bench.js';
import { Sound } from './audio/shop-sounds.js';
import { UI } from './ui/ui.js';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].find((m) => m * p >= v) * p; }; // graduation ronde au-dessus de v
const VIEWS = [['trois-quarts', [0.55, 0.32, 0.7]], ['distribution', [-0.95, 0.18, 0.12]], ['admission', [0.04, 0.22, 0.95]], ['dessus', [0.1, 1.0, 0.2]], ['échappement', [0.04, 0.22, -0.95]], ['dessous', [0.25, -0.6, 0.45]]];
// débit (L/s) proportionnel à la capacité : le plein prend le même temps sur tous les moteurs (≈ 9 s d'huile, 5,5 s de liquide)
const TARGETS = new Set(['pignon', 'poulie', 'bouchon', 'remplissage', 'purge']); // cibles de clic nommées dans parts.js
const POUR = { huile: (E) => E.oil.max / 9, liquide: (E) => E.coolant.liters / 5.5 };

class Game {
  constructor() {
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x1b1a18);
    const pm = new THREE.PMREMGenerator(renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.45;
    this.cam = new THREE.PerspectiveCamera(45, 1, 0.02, 60);
    this.controls = new OrbitControls(this.cam, canvas); this.controls.enableDamping = true; this.controls.dampingFactor = 0.12; this.controls.minDistance = 0.35; this.controls.maxDistance = 4; this.controls.enablePan = false;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: null };
    this.controls.addEventListener('start', () => { this.camGoal = null; }); // le joueur reprend la main : on n'impose plus la vue
    this.garage = buildGarage(this.scene); this.bench = buildBench(this.scene); this.smoke = new Smoke(this.scene);
    this.snd = new Sound(); this.snd.vol = save.opt.vol; this.input = new Input(canvas); this.ui = new UI(this);
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2(); this.mode = 'titre'; this.paused = false; this.t = 0;
    this.orient = {}; this.sel = null; this.hold = null; this.view = 0; this.standGoal = 0; this.throttle = 0; this.theta = 0;
    this.ghostHover = mats().ghost.clone(); this.ghostHover.opacity = 0.55; this.ghostHover.userData.noLod = true;
    this.trayItems = []; this.ver = 0; this.applyCover();
    this.resize(); addEventListener('resize', () => this.resize());
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => this.snd.init(), { capture: true });
    addEventListener('pagehide', () => persist());
    document.addEventListener('visibilitychange', () => { if (document.hidden && (this.mode === 'atelier' || this.mode === 'banc')) this.pause(); });
    this.bindPointer(); this.bindKeys();
    this.cam.position.set(2.2, 1.7, 2.6); this.controls.target.set(0, 1, 0);
    window.__pauseOpen = () => this.paused;
    window.__menuOpen = () => this.paused || ['titre', 'etabli', 'resultat'].includes(this.mode);
    this.ui.title(); this.last = performance.now(); requestAnimationFrame((n) => this.loop(n));
    window.__be = this; // état du jeu pour les tests en console
    window.GameLoader?.ready();
  }
  resize() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }

  /* ---------- écrans ---------- */
  play() { this.mode = 'etabli'; this.ui.etabli(); }
  toTitle() { this.leaveEngine(); this.mode = 'titre'; this.paused = false; this.ui.title(); }
  toEtabli() { this.leaveEngine(); this.mode = 'etabli'; this.paused = false; this.ui.etabli(); }
  leaveEngine() { this.endBench(); this.persistNow(); }
  choose(id) {
    const E = engineById(id); if (!E || !isUnlocked(save, id)) return;
    if (!save.current || save.current.engine !== id) save.current = { engine: id, state: A.newAssembly(E) };
    this.E = E; this.st = save.current.state; this.orient = {};
    if (this.model) this.model.root.parent?.remove(this.model.root);
    this.model = new EngineModel(E); this.mountOnStand(); this.model.sync(this.st);
    this.sel = null; this.mode = 'atelier'; this.paused = false; this.view = 0; this.standGoal = 0; this.garage.head.rotation.x = 0;
    this.frame(true); this.changed(false); this.ui.atelier(); this.persistNow();
  }
  shadowsAt(bench) { this.garage.key.castShadow = !bench; this.garage.benchL.castShadow = bench; }
  mountOnStand() { this.shadowsAt(false); const r = this.model.root; this.garage.holder.add(r); r.position.set(-(this.model.D.x1 + 0.06), 0, 0); r.rotation.set(0, 0, 0); }
  engineCenter(v = V3()) { return this.model.root.localToWorld(v.set(...this.model.D.center)); }
  zoomK() { return this.model.D.radius / 0.445; } // vues réglées sur le 3 cylindres
  frame(snap = false) { // caméra sur la vue courante ; au banc, cadrée à gauche du pupitre (vue 0 : moteur et pupitre ensemble)
    if (this.mode === 'banc') { this.camGoal = this.benchView(this.view ? VIEWS[this.view][1] : null); return; }
    const c = this.engineCenter(), [, d] = VIEWS[this.view]; this.camGoal = { target: c, pos: c.clone().add(V3(...d).multiplyScalar(this.zoomK())) };
    if (snap) { this.controls.target.copy(c); this.cam.position.copy(this.camGoal.pos); this.camGoal = null; }
  }
  nextView() { this.view = (this.view + 1) % VIEWS.length; this.frame(); this.ui.toast('Vue : ' + (this.mode === 'banc' && !this.view ? 'banc et pupitre' : VIEWS[this.view][0])); }
  pause() { if (this.mode !== 'atelier' && this.mode !== 'banc') return; this.paused = true; this.stopHolds(true); this.clearHover(); if (this.bn) this.bn.setStarter(false); this.snd.engine?.update({ rpm: 0, load: 0, throttle: 0, state: 'arret', on: false }); this.ui.pauseMenu(); }
  resume() { this.paused = false; this.ui.close(); }

  /* ---------- montage ---------- */
  changed(animate = true) {
    this.model.sync(this.st, animate); this.ver++; this.g = A.guide(this.E, this.st); this.diag = null;
    this.refreshGhosts(); this.refreshTray(); this.ui.refresh(); this.persistSoon();
  }
  select(id) { if (this.mode !== 'atelier') return; this.sel = this.sel === id ? null : id; this.refreshGhosts(); this.refreshTray(); this.ui.refresh(); if (id && this.sel) this.focusStep(id); }
  focusStep(id) { // recadre doucement sur l'étape choisie
    const s = this.E.step[id]; if (s.fluid) return;
    const p = this.model.slotWorld(id, Math.floor(s.qty / 2)); this.camGoal = { target: p.lerp(this.engineCenter(), 0.4), pos: null };
  }
  setOrient(k) { if (!this.sel) return; const s = this.E.step[this.sel]; if (!s.orient) return; this.orient[this.sel] = k; this.refreshGhosts(); this.ui.refresh(); }
  cycleOrient() { if (!this.sel) return; const s = this.E.step[this.sel]; if (!s.orient) return; const o = this.orient[this.sel]; this.setOrient(o === undefined ? 0 : (o + 1) % s.orient.choices.length); this.snd.notch(); }
  refreshGhosts() {
    if (!this.model) return; const id = this.sel, s = id && this.E.step[id];
    const can = !!s && !s.fluid && this.mode === 'atelier' && A.canWork(this.E, this.st, id).ok && !(s.timing && this.st.belt);
    this.model.showGhosts(id, this.st, s?.orient ? (this.orient[id] ?? 0) : 0, can);
  }
  refreshTray() { // pièces de l'étape choisie posées sur le chariot
    const tray = this.garage.tray; for (const o of this.trayItems) tray.remove(o); this.trayItems = [];
    const id = this.sel, s = id && this.E.step[id]; if (!s || s.fluid) return;
    const free = []; for (let i = 0; i < s.qty; i++) if (!this.st.steps[id].parts[i]) free.push(i);
    let x = -0.46; const box = new THREE.Box3(), size = V3(), ctr = V3();
    for (const i of free.slice(0, 6)) {
      const o = this.model.template(id, i, s.orient ? (this.orient[id] ?? 0) : 0).clone(); o.position.set(0, 0, 0);
      const holder = new THREE.Group(); holder.add(o); box.setFromObject(o); box.getSize(size); box.getCenter(ctr);
      if (x + size.x > 0.5 && this.trayItems.length) break;
      o.position.set(-ctr.x, -box.min.y + 0.003, -ctr.z); holder.position.set(x + size.x / 2, 0, 0); x += size.x + 0.03;
      tray.add(holder); this.trayItems.push(holder);
    }
  }
  placeAt(id, i) {
    const s = this.E.step[id], o = s.orient ? this.orient[id] : 0;
    if (s.orient && o === undefined) { this.ui.toast('Choisis d’abord le sens (touche R).'); this.snd.error(); return; }
    const r = A.place(this.E, this.st, id, i, o);
    if (!r.ok) { this.ui.toast(r.why); this.snd.error(); return; }
    this.snd.pose(); this.changed();
  }
  series() { const r = A.placeSeries(this.E, this.st, this.sel); if (!r.ok) { this.ui.toast(r.why || 'Rien à poser.'); return; } this.snd.pose(); this.snd.pose(); this.ui.toast(`${r.n} pièce${r.n > 1 ? 's' : ''} posée${r.n > 1 ? 's' : ''} comme la première.`); this.changed(); }
  seriesBolts() { const r = A.tightenSeries(this.E, this.st, this.sel); if (!r.ok) { this.ui.toast(r.why || 'Rien à serrer.'); return; } for (let k = 0; k < 4; k++) this.snd.hit(3600, 0.03, 0.15, 'bandpass', 6, k * 0.08); this.snd.clic(); this.ui.toast(`${r.n} vis serrée${r.n > 1 ? 's' : ''} comme la première.`); this.changed(false); }
  removeStep(id) { this.prog?.clear(); const r = A.remove(this.E, this.st, id); if (!r.ok) { this.ui.toast(r.why); this.snd.error(); return; } this.snd.remove(); this.changed(false); }
  turnTiming(which, d) {
    const r = A.turn(this.E, this.st, which, d); if (!r.ok) { this.ui.toast(r.why); this.snd.error(); return; }
    this.snd.notch(); this.model.sync(this.st); this.g = A.guide(this.E, this.st); this.ui.refresh(); this.persistSoon();
  }
  bleed() { const r = A.bleed(this.E, this.st); if (!r.ok) { this.ui.toast(r.why); return; } this.snd.hiss(); this.ui.toast('Purge faite : l’air est sorti du circuit.'); this.changed(false); }
  pourStart(what) {
    const id = this.E.steps.find((s) => s.fluid === what).id, w = A.canWork(this.E, this.st, id); if (!w.ok) { this.ui.toast(w.why); return; }
    this.hold = { kind: 'pour', what }; this.snd.pour(true, what === 'huile' ? 420 : 700);
  }
  stopHolds(cancel = false) { // cancel : pause en plein geste, la vis reste à sa passe (rien d'enregistré)
    if (!this.hold) return; const h = this.hold; this.hold = null; this.snd.pour(false); this.controls.enabled = true;
    if (h.kind === 'bolt' && cancel) { const bm = this.model.boltMesh(h.step, h.b); if (bm) bm.rotation.y = this.st.steps[h.step].tq[h.b].length * 0.9; }
    else if (h.kind === 'bolt') {
      if (h.v < h.aim) { // approche au cliquet, ou clé relâchée avant le clic : rien d'enregistré, on reprend où on en était
        this.prog.set(h.key, h.v); if (h.approach && h.v >= h.limit) this.ui.toast('Approche faite. Reclique : clé dynamométrique.'); this.ui.wrench(null); return;
      }
      this.prog.delete(h.key);
      const r = A.tighten(this.E, this.st, h.step, h.b, h.v);
      if (r.ok) { this.changed(false); this.ui.wrenchResult(h, r.good); }
    } else if (h.kind === 'pour') this.changed(false);
    this.ui.wrench(null);
  }
  startBolt(ref) {
    const info = A.boltInfo(this.E, this.st, ref.step, ref.b);
    if (info.done) { this.ui.toast('Vis déjà serrée. Pour la refaire : dépose la pièce.'); this.snd.error(); return false; }
    const t = info.target, aim = t.nm ?? t.deg;
    const key = `${this.E.id}:${ref.step}:${ref.b}:${info.pass}`, v = (this.prog ??= new Map()).get(key) || 0; // shortcut: approche gardée en mémoire seulement, perdue au rechargement
    const approach = info.pass === 0 && t.nm !== undefined && v < aim * 0.7, limit = approach ? aim * 0.7 : aim;
    this.hold = { kind: 'bolt', step: ref.step, b: ref.b, key, v, approach, limit, aim, unit: t.nm !== undefined ? 'N·m' : '°', rate: aim / 1.6, pass: info.pass, passes: this.E.step[ref.step].bolts.passes.length, nextTick: v };
    return true;
  }

  /* ---------- panneau à outils ---------- */
  buy(id) {
    const t = TOOLS.find((x) => x.id === id); if (!t || owns(id) || save.money < t.price) return;
    save.money -= t.price; save.tools.push(id); this.persistNow(); this.snd.stamp(); this.ui.tools(); this.ui.toast(`${t.name} : au panneau.`);
  }
  setCover(k) { if (!COVERS[k] || (k !== 'noir' && !owns('peinture'))) return; save.cover = k; this.applyCover(); this.persistNow(); this.ui.tools(); }
  applyCover() { mats().cover.color.setHex(COVERS[save.cover][1]); }

  /* ---------- banc ---------- */
  toBench() {
    const miss = A.benchMissing(this.E, this.st);
    if (miss.length) { this.ui.toast('Il manque : ' + miss.slice(0, 4).map((s) => s.name.toLowerCase()).join(', ') + (miss.length > 4 ? '…' : '.'), 4); this.snd.error(); return; }
    this.clearHover(); this.sel = null; this.refreshGhosts(); this.refreshTray();
    this.faults = diagnose(this.E, this.st); this.fx = effects(this.E, this.faults); this.bn = new Bench(this.E, this.fx); this.seen = new Set(); this.resultShown = false; this.throttle = this.pedal = 0; this.theta = 0;
    const r = this.model.root; this.shadowsAt(true); this.bench.mount.add(r); r.position.set(-(this.model.D.x1 + 0.03), 0, 0); r.rotation.set(0, 0, 0);
    // arbre jusqu'au frein, gaine d'extraction sur la sortie du collecteur
    r.updateMatrixWorld(true); const fly = r.localToWorld(V3(this.model.D.x1 + 0.03, 0, 0)), stub = this.bench.dyno.localToWorld(V3(-0.28, 0, 0)), sh = this.bench.shaft;
    sh.position.copy(this.bench.G.worldToLocal(fly.clone().lerp(stub, 0.5))); sh.scale.set(Math.max(0.05, stub.x - fly.x), 1, 1);
    const ex = this.model.named('sortie')[0]; if (ex) { this.bench.connectExhaust(ex.getWorldPosition(V3())); }
    this.snd.setEngine(this.E, this.fx); this.mode = 'banc'; this.view = 0;
    { const D = this.bench.dials, tq = nice(this.E.torque.nm * 1.2); D[0].setRange?.(Math.ceil((this.E.redline + 500) / 1000) * 1000, 1000, this.E.redline); D[1].setRange?.(tq, tq / 10); } // échelles du pupitre selon le moteur (si bench.js le permet)
    this.ui.banc(); this.camGoal = this.benchView(); this.persistNow();
  }
  /* vue du banc : objets cadrés dans la partie de l'écran que le HUD laisse libre (à gauche du pupitre), quelle que soit la taille
     du moteur ou de la fenêtre. Sans direction : moteur, cadrans et écran du pupitre ensemble, vus d'en haut à l'avant ; avec une
     direction (VIEWS) : le moteur seul. Recherche par itérations : distance selon l'encombrement, cible recentrée. */
  benchView(view = null) {
    const pts = [], c = this.model.D.center, rr = this.model.D.radius * 0.75, desk = this.bench.desk;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) pts.push(this.model.root.localToWorld(V3(c[0] + dx * rr, c[1] + dy * rr, c[2] + dz * rr)));
    desk.updateMatrixWorld(true); // repère du pupitre (bench.js) : cadrans sur le plan incliné vers y 1,0, écran 0,72 × 0,41 m à y 1,45
    if (!view) for (const [x, y, z] of [[-0.66, 1.08, -0.16], [0.66, 1.08, -0.16], [-0.66, 0.93, 0.08], [0.66, 0.93, 0.08], [-0.39, 1.68, -0.2], [0.39, 1.68, -0.2], [-0.39, 1.22, -0.2], [0.39, 1.22, -0.2]]) pts.push(desk.localToWorld(V3(x, y, z)));
    const W = innerWidth, H = innerHeight, rect = (el) => (el && !el.hidden ? el.getBoundingClientRect() : null), pup = rect(this.ui.pup), top = rect(this.ui.cons);
    const F = { l: 16, r: pup && pup.left > W * 0.4 ? pup.left - 16 : W - 16, t: (top ? top.bottom : 0) + 12, b: H - 16 };
    const cam = this.cam.clone(), dir = V3(...(view || [-0.25, 0.9, 1])).normalize(), tgt = new THREE.Box3().setFromPoints(pts).getCenter(V3()), q = V3(), right = V3(), up = V3();
    let d = 3;
    for (let k = 0; k < 40; k++) {
      cam.position.copy(tgt).addScaledVector(dir, d); cam.position.y = Math.max(0.15, cam.position.y); cam.lookAt(tgt); cam.updateMatrixWorld(); // vue de dessous : pas sous le sol
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { q.copy(p).project(cam); const x = (q.x * 0.5 + 0.5) * W, y = (-q.y * 0.5 + 0.5) * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const mpp = (2 * d * Math.tan((cam.fov * RAD) / 2)) / H; right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
      tgt.addScaledVector(right, ((x0 + x1) / 2 - (F.l + F.r) / 2) * mpp).addScaledVector(up, -((y0 + y1) / 2 - (F.t + F.b) / 2) * mpp);
      d *= 0.5 + 0.5 * Math.max((x1 - x0) / (F.r - F.l), (y1 - y0) / (F.b - F.t));
    }
    this.controls.maxDistance = Math.max(4, d + 1);
    const pos = tgt.clone().addScaledVector(dir, d); pos.y = Math.max(0.15, pos.y);
    return { target: tgt, pos };
  }
  endBench() { if (this.bn) { this.bn = null; this.snd.engine?.update({ rpm: 0, load: 0, throttle: 0, state: 'arret', on: false }); } }
  toShop() { if (this.mode !== 'banc' && this.mode !== 'resultat') return; this.endBench(); this.mountOnStand(); this.controls.maxDistance = 4; this.mode = 'atelier'; this.paused = false; this.frame(); this.ui.atelier(); this.changed(false); }
  starter(on) { if (!this.bn || this.paused) return; this.bn.setStarter(on); }
  measure() { if (!this.bn) return; if (!this.bn.measure()) this.ui.toast(this.bn.state === 'mesure' ? 'Mesure en cours.' : 'Démarre d’abord le moteur.'); else this.ui.toast('Mesure pleine charge : montée en régime jusqu’à la zone rouge.'); }
  cut() { if (this.bn) this.bn.stop(); }
  benchStep(dt) {
    const b = this.bn; if (!b) return;
    const goal = this.input.held('KeyW') ? 1 : this.input.held('KeyS') ? 0 : this.throttle; // pédale : Z enfonce en 1,5 s, relâcher remonte en 0,6 s
    const th = this.pedal = goal > this.pedal ? Math.min(goal, this.pedal + dt / 1.5) : Math.max(goal, this.pedal - dt / 0.6);
    b.step(dt, th); if (this.ui.throttleEl) this.ui.throttleEl.value = Math.round(th * 100);
    for (const e of b.events) if (!this.seen.has(e)) { this.seen.add(e); this.ui.toast(this.ui.symText(e), 5); if (e === 'serrage' || e === 'casse') this.snd.engine?.bang(); }
    const run = b.state === 'marche' || b.state === 'mesure';
    this.theta += Math.min(b.rpm, 420) * 6 * dt; this.model.setCrank(this.theta); // rotation visible bridée (au-delà, l'œil ne suit plus)
    const amp = run ? 0.0008 + (this.fx.rough ? 0.0016 : 0) : b.state === 'lancement' ? 0.0005 : 0;
    this.model.root.position.y = Math.sin(this.t * 2 * Math.PI * Math.max(8, b.rpm / 60)) * amp;
    if (run) {
      const ex = this.model.named('sortie')[0];
      if (this.fx.smoke && ex && Math.random() < dt * 12) this.smoke.emit(ex.getWorldPosition(V3()), this.fx.smoke === 'bleue' ? 0x8a9cb8 : 0xe8e8e8, 1, 0.04, 0.3);
      if (this.fx.leak && Math.random() < dt * 3) { const f = this.faults.find((x) => x.code === 'leak' || x.code === 'headleak'); const o = f && this.model.partObj(f.step === 'joint' ? 'culasse' : f.step, 0); if (o) this.smoke.emit(o.getWorldPosition(V3()), f.code === 'headleak' ? 0xf0f0f0 : 0x4a3418, 1, 0.12, f.code === 'headleak' ? 0.25 : -0.5); }
    }
    this.snd.engine?.update({ rpm: b.rpm, load: b.load, throttle: th, state: b.state, knock: this.fx.knock, on: true });
    this.dialT = (this.dialT || 0) - dt;
    if (this.dialT <= 0) {
      this.dialT = 0.06; const D = this.bench.dials;
      D[0].draw(b.rpm); D[1].draw(b.nm); D[2].draw(b.temp); D[3].draw(b.oilP);
      this.bench.mon.draw(this.E, b.pts, b.state === 'mesure' ? `${Math.round(b.rpm)} tr/min` : b.result ? `${Math.round(b.result.ch)} ch` : '');
      this.ui.benchRead(b);
    }
    if (this.mode === 'resultat') return;
    if (!this.resultShown && (b.result || b.state === 'panne')) { this.resultShown = true; setTimeout(() => this.showResult(), b.state === 'panne' ? 1600 : 900); }
  }
  showResult() {
    if (!this.bn) return;
    const v = verdict(this.E, this.fx, this.bn); let gain = 0;
    if (v.ok) {
      const first = !save.done.includes(this.E.id); gain = first ? this.E.reward : Math.round(this.E.reward * 0.2);
      save.money += gain; if (first) save.done.push(this.E.id); save.current = null; this.persistNow(); this.snd.stamp();
    }
    this.mode = 'resultat'; this.bn.stop(); this.ui.result(v, this.bn, gain);
  }

  /* ---------- pointeur ---------- */
  /* objet visé : le premier maillage du moteur sous le curseur (pièces posées, fantômes, vis), pour qu'une vis cachée derrière
     une pièce ou un fantôme ne se serre pas à travers. Renvoie une vis (userData.ref), un fantôme (userData.ghost), une cible nommée ou null. */
  pick(e) {
    if (!this.model || this.mode !== 'atelier' || this.paused) return null;
    const r = canvas.getBoundingClientRect(); this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.cam); this.model.boltMeshes(); // pose userData.ref sur les vis
    const list = []; this.model.root.traverseVisible((n) => { if (n.isMesh && !n.isInstancedMesh) list.push(n); }); // lots instanciés exclus : leurs mandataires sont dans la liste
    const h = this.ray.intersectObjects(list, false)[0]; if (!h) return null;
    // l'étape en cours (choisie ou guidée) se vise même au fond d'un puits : son emplacement ou sa vis à serrer, sauf vis bien visible devant
    if (!h.object.userData.ref) {
      const cur = new Set([this.sel, this.g?.step]), mine = this.ray.intersectObjects(list, false).find(({ object: { userData: u } }) =>
        (u.ghost && cur.has(u.ghost.step)) || (u.ref && cur.has(u.ref.step) && !A.boltInfo(this.E, this.st, u.ref.step, u.ref.b).done));
      if (mine) return mine.object;
    }
    for (let n = h.object; n && n !== this.model.root; n = n.parent) if (n.userData.ref || n.userData.ghost || TARGETS.has(n.name)) return n;
    const near = this.ray.intersectObjects(list, false).find((x) => x.object.userData.ref && x.distance < h.distance + 0.015); if (near) return near.object; // tête de vis à demi noyée dans sa pièce
    // pignon et poulie sont percés : un clic sur le nez, le moyeu ou l'écrou du centre vise la roue dentée qui l'entoure
    for (const t of [...this.model.named('pignon'), ...this.model.named('poulie')]) {
      const g = t.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const p = t.worldToLocal(h.point.clone()), b = g.boundingBox; if (p.y >= b.min.y && p.y <= b.max.y && p.z >= b.min.z && p.z <= b.max.z && p.x >= b.min.x - 0.05 && p.x <= b.max.x + 0.05) return t;
    }
    return null;
  }
  bindPointer() {
    let down = null;
    canvas.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, b: e.button };
      const o = this.pick(e); if (!o || e.button !== 0) return;
      let ok = false;
      if (o.userData.ref) ok = this.startBolt(o.userData.ref);
      else if (o.name === 'bouchon') { this.pourStart('huile'); ok = !!this.hold; }
      else if (o.name === 'remplissage') { this.pourStart('liquide'); ok = !!this.hold; }
      if (ok) { this.controls.enabled = false; canvas.setPointerCapture(e.pointerId); down = null; }
    }, { capture: true }); // avant OrbitControls : maintenir sur une vis ne fait pas tourner la caméra
    addEventListener('pointerup', (e) => {
      if (this.hold) { this.stopHolds(); return; }
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || e.target !== canvas) { down = null; return; }
      const btn = down.b; down = null;
      const o = this.pick(e); if (!o) return;
      if (o.userData.ghost && btn === 0) this.placeAt(o.userData.ghost.step, o.userData.ghost.i);
      else if (o.name === 'pignon') this.turnTiming('crank', btn === 2 ? -1 : 1);
      else if (o.name === 'poulie') this.turnTiming('cam', btn === 2 ? -1 : 1);
      else if (o.name === 'purge') this.bleed();
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointermove', (e) => { this.lastMove = e; });
  }
  clearHover() { const h = this.hovered; if (!h) return; if (h.userData.ghost) h.material = mats().ghost; else if (h.userData.mat) { h.material = h.userData.mat; h.userData.mat = null; } this.hovered = null; canvas.style.cursor = ''; this.ui.tip(''); }
  hover() {
    const e = this.lastMove; if (!e || this.hold) return; this.lastMove = null;
    const o = this.pick(e);
    if (this.hovered && this.hovered !== o) { const h = this.hovered; if (h.userData.ghost) h.material = mats().ghost; else if (h.userData.mat) { h.material = h.userData.mat; h.userData.mat = null; } this.hovered = null; }
    canvas.style.cursor = o ? 'pointer' : '';
    if (o && o !== this.hovered) { this.hovered = o; if (o.userData.ghost) o.material = this.ghostHover; else { o.userData.mat = o.material; o.material = this.model.hl; } }
    this.ui.tip(o ? this.describe(o) : '', e.clientX, e.clientY);
  }
  describe(o) {
    if (o.userData.ref) { const { step, b } = o.userData.ref, s = this.E.step[step], i = A.boltInfo(this.E, this.st, step, b), n = s.bolts.order ? s.bolts.order.indexOf(b) + 1 : b + 1; return `${s.name} · vis ${n} · ` + (i.done ? 'serrée' : `passe ${i.pass + 1}/${s.bolts.passes.length} : ${i.target.nm !== undefined ? i.target.nm + ' N·m' : '+' + i.target.deg + '°'}`) + (i.done ? '' : ' · maintenir le clic'); }
    if (o.userData.ghost) { const s = this.E.step[o.userData.ghost.step]; return `${s.name} · emplacement ${o.userData.ghost.i + 1} · clic pour poser`; }
    return { pignon: 'Pignon de vilebrequin · clic : un cran, clic droit : retour', poulie: `${this.E.L.timing === 'chaine' ? 'Pignon' : 'Poulie'} d’arbre à cames · clic : un cran, clic droit : retour`, bouchon: 'Bouchon de remplissage d’huile · maintenir pour verser', remplissage: 'Goulot du circuit de refroidissement · maintenir pour remplir', purge: 'Vis de purge · clic pour purger' }[o.name] || '';
  }
  bindKeys() {
    const I = this.input, act = () => !this.paused && this.mode === 'atelier';
    I.on('Escape', () => { if (this.paused) this.resume(); else if (this.mode === 'atelier' || this.mode === 'banc') this.pause(); else if (this.mode === 'etabli') this.toTitle(); });
    I.on('Tab', () => { if (this.paused) this.resume(); else this.pause(); });
    I.on('KeyR', () => { if (act()) this.cycleOrient(); });
    I.on('KeyC', () => { if (!this.paused && (this.mode === 'atelier' || this.mode === 'banc')) this.nextView(); });
    I.on('KeyG', () => { if (act()) this.toggleGuide(); });
    I.on('Space', () => { if (this.mode === 'banc' && !this.paused) this.starter(true); });
    I.on('up:Space', () => { if (this.mode === 'banc') this.starter(false); });
  }
  toggleGuide() { save.opt.guide = !save.opt.guide; this.persistSoon(); this.ui.refresh(); this.ui.toast(save.opt.guide ? 'Guide affiché.' : 'Guide masqué : à toi de jouer.'); }
  setOpt(k, v) { if (k === 'vol') { save.opt.vol = +v; this.snd.setVol(+v); } else if (k === 'sens') save.opt.sens = +v; else if (k === 'guide') save.opt.guide = v === '1' || v === true; this.persistSoon(); }

  persistSoon() { clearTimeout(this.pt); this.pt = setTimeout(() => persist(), 400); }
  persistNow() { clearTimeout(this.pt); persist(); }

  /* ---------- boucle ---------- */
  loop(now) {
    requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    if (!this.paused) this.update(dt);
    this.controls.rotateSpeed = 0.7 * save.opt.sens;
    if (this.camGoal) { const k = 1 - Math.exp(-5 * dt); this.controls.target.lerp(this.camGoal.target, k); if (this.camGoal.pos) this.cam.position.lerp(this.camGoal.pos, k); if (this.controls.target.distanceTo(this.camGoal.target) + (this.camGoal.pos ? this.cam.position.distanceTo(this.camGoal.pos) : 0) < 0.004) this.camGoal = null; }
    if (this.mode === 'titre' || this.mode === 'etabli') { const a = this.t * 0.06; this.controls.target.lerp(V3(-1.2, 0.9, 0), 0.02); this.cam.position.lerp(V3(Math.cos(a) * 3.6 - 1.2, 1.7, Math.sin(a) * 1.6 + 2.6), 0.02); }
    this.controls.update(); this.smoke.update(dt);
    renderer.render(this.scene, this.cam);
  }
  update(dt) {
    if (this.model) this.model.update(dt);
    if (this.mode === 'atelier' && this.model) {
      // pied rotatif : A / E (touches physiques Q / E)
      const turn = (this.input.held('KeyE') ? 1 : 0) - (this.input.held('KeyQ') ? 1 : 0); if (turn) { this.standGoal += turn * 90 * RAD * dt; }
      const h = this.garage.head; h.rotation.x = damp(h.rotation.x, this.standGoal, 8, dt);
      this.hover();
      const H = this.hold;
      if (H?.kind === 'bolt') {
        const speed = H.approach ? (owns('visseuse') ? 4 : 2) : H.v > H.aim * 0.85 ? 0.55 : 1;
        H.v = Math.min(H.limit, H.v + H.rate * dt * speed);
        if (H.v >= H.nextTick) { this.snd.tick(); H.nextTick += H.aim * 0.08; }
        const bm = this.model.boltMesh(H.step, H.b); if (bm) bm.rotation.y += dt * 3;
        this.ui.wrench(H);
        if (H.v >= H.limit) { if (!H.approach) this.snd.clic(); this.stopHolds(); } // l'outil s'arrête seul
      } else if (H?.kind === 'pour') {
        A.pour(this.E, this.st, H.what, POUR[H.what](this.E) * dt); this.ui.fluid();
      }
      this.ui.labels();
    }
    if (this.mode === 'banc' || (this.mode === 'resultat' && this.bn)) this.benchStep(dt); // après le verdict, le moteur coupé ralentit et le son s'éteint
  }
}

new Game();
