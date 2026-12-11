/* Interface « fiche d'atelier » : écrans (titre, établi, pause, réglages, résultat) et HUD (fiche de montage, consigne,
   clé dynamométrique, pupitre du banc). Un seul accent (orange atelier), deux polices (Archivo Narrow, Space Mono). */
import * as THREE from 'three';
import { Q, save as saveQ } from '../../../../assets/quality.js';
import { ROSTER, resolve } from '../engines/index.js';
import * as A from '../logic/assembly.js';
import { curve } from '../logic/dyno.js';
import { save, isUnlocked, owns, TOOLS, COVERS } from '../core/save.js';
import { fmt, money } from '../core/util.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ORDER = { centre: 'du palier central vers les extérieurs', spirale: 'en spirale, du centre vers l’extérieur', croix: 'en croix' };
const passTxt = (p) => (p.nm !== undefined ? `${p.nm} N·m` : `+${p.deg}°`);
const KEYS = [['Glisser', 'tourner autour du moteur'], ['Molette', 'zoom'], ['Clic', 'poser une pièce sur un emplacement'], ['Maintenir le clic', 'serrer une vis, verser un fluide'], ['R', 'changer le sens de la pièce'], ['A / E', 'retourner le moteur sur le pied'], ['C', 'vues prédéfinies'], ['G', 'afficher ou masquer le guide'], ['Espace', 'démarreur (banc)'], ['Z / S', 'accélérer / lâcher (banc)'], ['Échap', 'pause']];
export const SYM = {
  nostart: ['Le démarreur entraîne le moteur, mais il ne démarre pas.', ['calage de la distribution (repères)', 'allumage : bougies et bobines']],
  nedemarrepas: ['Le démarreur entraîne le moteur, mais il ne démarre pas.', ['calage de la distribution (repères)', 'allumage : bougies et bobines']],
  seized: ['Le démarreur force : le vilebrequin est bloqué.', ['chapeaux de paliers : ordre et couple de serrage']],
  bloque: ['Le démarreur force : le vilebrequin est bloqué.', ['chapeaux de paliers : ordre et couple de serrage']],
  knock: ['Claquement sourd au rythme du moteur.', ['chapeaux de bielles : couple de serrage']],
  claquement: ['Claquement sourd au rythme du moteur.', ['chapeaux de bielles : couple de serrage']],
  misfire: ['Raté d’allumage : un cylindre ne tire pas.', ['bougies', 'bobines d’allumage']],
  bluesmoke: ['Fumée bleue à l’échappement : le moteur brûle de l’huile.', ['segments : présence et coupes tiercées']],
  whitesmoke: ['Fumée blanche et vapeur au joint de culasse.', ['joint de culasse : sens', 'vis de culasse : ordre et couples']],
  leak: ['Suintement : une pièce fuit.', ['vis mal serrées sur une pièce']],
  rough: ['Le moteur tourne mal et manque de puissance.', ['sens des pistons (flèche)', 'allumage']],
  serrage: ['Pression d’huile nulle : le moteur a serré.', ['niveau d’huile (jauge entre MIN et MAX)']],
  casse: ['Casse en charge : une bielle a lâché.', ['chapeaux de bielles : couple de serrage']],
  surchauffe: ['Surchauffe : arrêt de sécurité.', ['liquide de refroidissement : niveau et purge', 'culasse']],
  hot: ['Température d’eau trop haute.', ['liquide de refroidissement', 'culasse']],
};

export class UI {
  constructor(g) {
    this.g = g; this.scr = $('#screen'); this.hud = $('#hud');
    this.hud.innerHTML = `<aside id="fiche"></aside><div id="consigne"></div><div id="top"></div><div id="wrench" hidden><canvas width="220" height="220"></canvas><p></p></div>
      <div id="toast" aria-live="polite"></div><div id="tip"></div><div id="labels"></div><aside id="pupitre" hidden></aside>`;
    this.fiche = $('#fiche'); this.cons = $('#consigne'); this.top = $('#top'); this.wr = $('#wrench'); this.wc = this.wr.querySelector('canvas'); this.lab = $('#labels'); this.pup = $('#pupitre');
    const click = (e) => {
      const el = e.target.closest('[data-do]'); if (!el || el.disabled) return;
      const [k, ...a] = el.dataset.do.split(':'), G = this.g;
      ({ play: () => G.play(), choose: () => G.choose(a[0]), title: () => G.toTitle(), etabli: () => G.toEtabli(), resume: () => G.resume(), pause: () => G.pause(),
        settings: () => this.settings(), keys: () => this.keys(), back: () => (G.paused ? this.pauseMenu() : G.mode === 'titre' ? this.title() : this.close()),
        select: () => G.select(a[0]), orient: () => G.setOrient(+a[0]), series: () => G.series(), seriesBolts: () => G.seriesBolts(), remove: () => G.removeStep(a[0]),
        turn: () => G.turnTiming(a[0], +a[1]), bleed: () => G.bleed(), bench: () => G.toBench(), shop: () => G.toShop(), measure: () => G.measure(), cut: () => G.cut(),
        guide: () => G.toggleGuide(), view: () => G.nextView(), tools: () => this.tools(), buy: () => G.buy(a[0]), cover: () => G.setCover(a[0]) })[k]?.();
    };
    for (const root of [this.scr, this.hud]) root.addEventListener('click', click);
    // boutons à maintenir : démarreur, verser
    const hold = (e, on) => { const el = e.target.closest('[data-hold]'); if (!el) return; const [k, a] = el.dataset.hold.split(':'); if (k === 'starter') this.g.starter(on); if (k === 'pour') (on ? this.g.pourStart(a) : this.g.stopHolds()); };
    this.hud.addEventListener('pointerdown', (e) => hold(e, true)); addEventListener('pointerup', () => { if (this.g.bn?.starter) this.g.starter(false); }); // verser : arrêté par main.js
    this.scr.addEventListener('input', (e) => { const t = e.target; if (t.dataset.q) this.setQ(t.dataset.q, t.value); else if (t.dataset.opt) this.g.setOpt(t.dataset.opt, t.type === 'checkbox' ? t.checked : t.value); });
    this.scr.addEventListener('change', (e) => { const t = e.target; if (t.dataset.q) this.setQ(t.dataset.q, t.value); });
    this.hud.addEventListener('input', (e) => { if (e.target.id === 'gaz') this.g.throttle = this.g.pedal = e.target.value / 100; });
  }
  setQ(k, v) { Q[k] = k === 'mode' || k === 'dist' ? v : v === '1'; saveQ(); dispatchEvent(new CustomEvent('gamesettings', { detail: { ...Q } })); }
  show(html, cls = '') { this.tip(''); this.scr.className = 'on' + (cls ? ' s-' + cls : ''); this.scr.innerHTML = html; this.hud.hidden = true; }
  close() { this.tip(''); this.scr.className = ''; this.scr.innerHTML = ''; this.hud.hidden = !(this.g.mode === 'atelier' || this.g.mode === 'banc'); }

  /* ---------- écrans ---------- */
  title() {
    this.show(`<div class="plate"><p class="kicker">Atelier n° 3 · moteurs à monter</p><h1><small class="genre" style="display:block;font-size:max(14px,.32em);letter-spacing:.04em;line-height:1.6">Montage de moteurs</small>Banc d’Essai</h1>
      <p class="lede">Un moteur en pièces sur le chariot, une clé dynamométrique, un banc. Monte-le pièce par pièce, serre au bon couple, puis fais-le tourner.</p>
      <div class="actions"><button class="btn main" data-do="play">Jouer</button><button class="btn" data-do="settings">Réglages</button><button class="btn" data-do="keys">Commandes</button></div>
      <p class="foot">Atelier : <b>${money(save.money)}</b> · moteurs validés : <b>${save.done.length} / ${ROSTER.length}</b></p></div>`, 'title');
  }
  etabli() {
    const cards = ROSTER.map((r, i) => {
      const open = isUnlocked(save, r.id), E = r.data && resolve(r.data), done = save.done.includes(r.id), cur = save.current?.engine === r.id;
      const spec = E ? `<dl><dt>Cylindrée</dt><dd>${fmt(E.displacement, 1)} L</dd><dt>Cylindres</dt><dd>${E.n.cyl}</dd><dt>Ordre d’allumage</dt><dd>${E.firing.join('-')}</dd><dt>Puissance visée</dt><dd>${E.power.ch} ch à ${E.power.rpm} tr/min</dd><dt>Prime</dt><dd>${money(E.reward)}</dd></dl>` : `<dl><dt>Puissance visée</dt><dd>~${r.ch} ch</dd></dl>`;
      const stamp = done ? '<span class="stamp ok">Validé</span>' : !E ? '<span class="stamp">En préparation</span>' : !open ? '<span class="stamp">Verrouillé</span>' : '';
      const btn = E && open ? `<button class="btn ${cur ? 'main' : ''}" data-do="choose:${r.id}">${cur ? 'Continuer le montage' : done ? 'Remonter ce moteur' : 'Monter ce moteur'}</button>${save.current && !cur ? '<small>Remplace le montage en cours.</small>' : ''}` : `<small>${!E ? 'Fiche technique à venir.' : 'Valide le moteur précédent au banc.'}</small>`;
      return `<article class="card ${open && E ? '' : 'locked'}"><p class="num">Fiche ${String(i + 1).padStart(2, '0')}</p><h3>${esc(r.name)}</h3>${E ? `<p>${esc(E.desc)}</p>` : ''}${spec}${stamp}<footer>${btn}</footer></article>`;
    }).join('');
    // boutons de navigation dans l'en-tête : visibles sans défiler, même sur un écran bas
    this.show(`<div class="etabli"><header><h2>L’établi</h2><p>Choisis le moteur à monter. Chaque moteur validé au banc ouvre le suivant.</p>
      <div class="side"><p class="cash">${money(save.money)}</p><div class="nav"><button class="btn" data-do="title">Écran titre</button><button class="btn" data-do="tools">Panneau à outils</button></div></div></header><div class="cards">${cards}</div></div>`, 'etabli');
  }
  /* panneau à outils : confort seulement, rien qui change le résultat d'un montage */
  tools() {
    const items = TOOLS.map((t) => {
      const has = owns(t.id), can = save.money >= t.price;
      const paint = t.id === 'peinture' ? `<div class="seg"><span>Teinte</span>${Object.entries(COVERS).map(([k, [n]]) => `<button class="chip ${save.cover === k ? 'on' : ''}" data-do="cover:${k}" ${k !== 'noir' && !has ? 'disabled' : ''}>${n}</button>`).join('')}</div>` : '';
      return `<li><div><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p>${paint}</div><footer><span class="price">${money(t.price)}</span>${has ? '<span class="tag">Au panneau</span>' : `<button class="btn ${can ? 'main' : ''}" data-do="buy:${t.id}" ${can ? '' : 'disabled'}>Acheter</button>`}</footer></li>`;
    }).join('');
    this.show(`<div class="sheet tools"><p class="kicker">Atelier · ${money(save.money)} en caisse</p><h2>Panneau à outils</h2>
      <p class="hint">Du confort pour l’atelier. Aucun outil ne change ce qu’on peut réussir ou rater au banc.</p><ul class="toolList">${items}</ul>
      <div class="actions"><button class="btn main" data-do="etabli">Retour à l’établi</button></div></div>`, 'tools');
  }
  pauseMenu() {
    this.show(`<div class="sheet small"><p class="kicker">Pause</p><h2>Atelier en pause</h2><div class="actions col">
      <button class="btn main" data-do="resume">Continuer le travail</button><button class="btn" data-do="settings">Réglages</button><button class="btn" data-do="keys">Commandes</button>
      <button class="btn" data-do="etabli">Retour à l’établi</button><button class="btn" data-do="title">Écran titre</button></div><p class="foot">Le montage est enregistré.</p></div>`, 'pause');
  }
  settings() {
    const pick = (k, cur, opts) => `<fieldset class="pick"><legend>${opts.label}</legend>${opts.v.map(([v, l]) => `<label><input type="radio" name="${k}" data-q="${k}" value="${v}" ${String(cur) === String(v) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>`;
    this.show(`<div class="sheet"><p class="kicker">Réglages</p><h2>Réglages</h2>
      ${pick('mode', Q.mode, { label: 'Qualité de l’image', v: [['auto', 'Auto'], ['haut', 'Haute'], ['moyen', 'Moyenne'], ['bas', 'Basse']] })}
      ${pick('shadows', +Q.shadows, { label: 'Ombres', v: [[1, 'Oui'], [0, 'Non']] })}
      <label class="rule"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${save.opt.vol}" data-opt="vol"></label>
      <label class="rule"><span>Rotation de la caméra</span><input type="range" min="0.3" max="3" step="0.1" value="${save.opt.sens}" data-opt="sens"></label>
      <label class="rule"><span>Guide de montage</span><input type="checkbox" data-opt="guide" ${save.opt.guide ? 'checked' : ''}></label>
      <div class="actions"><button class="btn main" data-do="back">Retour</button></div></div>`, 'settings');
  }
  keys() {
    this.show(`<div class="sheet"><p class="kicker">Commandes</p><h2>Commandes</h2><ul class="keys">${KEYS.map(([k, v]) => `<li><kbd>${k}</kbd><span>${v}</span></li>`).join('')}</ul>
      <p class="foot">Clavier AZERTY. Au banc, le démarreur et l’accélérateur sont aussi sur le pupitre.</p><div class="actions"><button class="btn main" data-do="back">Retour</button></div></div>`, 'keys');
  }

  /* ---------- atelier ---------- */
  atelier() { this.close(); this.hud.hidden = false; this.hud.className = 'shop'; this.pup.hidden = true; this.fiche.hidden = false; this.refresh(); }
  refresh() {
    const G = this.g; if (G.mode !== 'atelier' || !G.E) return;
    const E = G.E, st = G.st, guideOn = save.opt.guide, gd = G.g || {};
    const done = E.steps.filter((s) => A.isFull(E, st, s.id) && A.boltsDone(E, st, s.id)).length;
    const rows = E.steps.map((s, k) => {
      const n = s.fluid ? null : A.placedCount(st, s.id), full = A.isFull(E, st, s.id), bolts = A.boltsDone(E, st, s.id), can = A.canWork(E, st, s.id).ok;
      const any = s.fluid ? (s.fluid === 'huile' ? st.oil > 0 : st.coolant > 0) : n > 0;
      const glyph = full && bolts ? '✓' : full ? '●' : any ? '◐' : can ? '○' : '·';
      const cnt = s.fluid ? (s.fluid === 'huile' ? `${fmt(st.oil, 1)} L` : `${fmt(st.coolant, 1)} L`) : `${n}/${s.qty}`;
      const next = guideOn && gd.step === s.id;
      return `<button class="row ${G.sel === s.id ? 'sel' : ''} ${can || any ? '' : 'dim'} ${next ? 'next' : ''}" data-do="select:${s.id}"><i>${glyph}</i><span>${k + 1}. ${esc(s.name)}</span><em>${cnt}</em></button>`;
    }).join('');
    this.fiche.innerHTML = `<header><p class="kicker">Fiche de montage</p><h2>${esc(E.name)}</h2><p class="prog"><b>${done}</b> / ${E.steps.length} étapes terminées</p></header><div class="rows">${rows}</div>${this.detail()}`;
    const sel = this.fiche.querySelector('.row.sel'); if (sel && this.lastSel !== G.sel) { sel.scrollIntoView({ block: 'nearest' }); } this.lastSel = G.sel;
    this.top.innerHTML = `<span class="cash">${money(save.money)}</span><button class="btn" data-do="guide">${guideOn ? 'Masquer le guide' : 'Afficher le guide'}</button><button class="btn main" data-do="bench">Banc d’essai</button><button class="btn icon" data-do="pause" aria-label="Pause">❚❚</button>`;
    this.cons.innerHTML = guideOn ? `<b>Guide</b> ${esc(this.guideText(gd))}` : '<b>Guide masqué</b> touche G pour l’afficher';
    this.cons.classList.toggle('off', !guideOn);
  }
  guideText(gd) {
    const E = this.g.E, s = gd.step && E.step[gd.step];
    switch (gd.kind) {
      case 'place': return `poser ${s.name.toLowerCase()} (emplacement ${gd.index + 1})` + (s.orient ? ` · sens : ${s.orient.choices[s.orient.good].toLowerCase()}` : '');
      case 'bolt': { const n = s.bolts.order ? s.bolts.order.indexOf(gd.bolt) + 1 : gd.bolt + 1; return `serrer ${s.name.toLowerCase()} · vis ${n} · ${passTxt(gd.target)}`; }
      case 'turn': return `tourner ${gd.which === 'crank' ? 'le vilebrequin' : 'les arbres à cames'} d’un cran ${gd.d > 0 ? '(clic)' : '(clic droit)'} jusqu’au repère`;
      case 'pour': return gd.step === 'huile' ? 'verser l’huile jusqu’au milieu de la jauge' : 'remplir le circuit de refroidissement';
      case 'bleed': return 'purger l’air du circuit (vis de purge)';
      case 'bench': return 'montage complet : passe au banc d’essai';
      default: return '';
    }
  }
  detail() {
    const G = this.g, E = G.E, st = G.st, id = G.sel; if (!id) return '<div class="detail empty"><p>Choisis une étape dans la liste : ses pièces arrivent sur le chariot et leurs emplacements s’affichent sur le moteur.</p></div>';
    const s = E.step[id], w = A.canWork(E, st, id), guideOn = save.opt.guide, P = st.steps[id].parts, n = P.filter(Boolean).length, out = [];
    out.push(`<h3>${esc(s.name)}</h3><p class="hint">${esc(s.hint || '')}</p>`);
    if (!w.ok && !s.fluid && n < s.qty) out.push(`<p class="warn">${esc(w.why)}</p>`);
    if (!s.fluid) out.push(`<p>Posé${s.qty > 1 ? 's' : ''} : <b>${n} / ${s.qty}</b></p>`);
    if (s.orient) { const o = G.orient[id]; out.push(`<div class="seg"><span>Sens (R)</span>${s.orient.choices.map((c, k) => `<button class="chip ${o === k ? 'on' : ''} ${guideOn && k === s.orient.good ? 'tip' : ''}" data-do="orient:${k}">${esc(c)}</button>`).join('')}</div>`); }
    if (s.bolts) {
      const tq = st.steps[id].tq, doneB = tq.filter((v) => v.length === s.bolts.passes.length).length;
      out.push(`<p class="spec">Serrage : <b>${s.bolts.passes.map(passTxt).join(', puis ')}</b>${s.bolts.order ? ` · ${ORDER[s.bolts.kind]}, toutes les vis à chaque passe` : ''}<br>Vis serrées : <b>${doneB} / ${s.bolts.total}</b> · tolérance ±5 %</p>`);
    }
    if (s.timing) {
      const t = st.belt || st.timing, chain = E.L.timing === 'chaine', ok = (v) => (v === 0 ? 'aligné' : `${v > 0 ? '+' : ''}${v} cran${Math.abs(v) > 1 ? 's' : ''}`);
      out.push(`<div class="timing"><div><span>Pignon de vilebrequin</span>${guideOn ? `<em>${ok(t.crank)}</em>` : ''}<button class="chip" data-do="turn:crank:-1" ${st.belt ? 'disabled' : ''}>◀</button><button class="chip" data-do="turn:crank:1" ${st.belt ? 'disabled' : ''}>▶</button></div>
        <div><span>${chain ? 'Pignons' : 'Poulies'} d’arbres à cames</span>${guideOn ? `<em>${ok(t.cam)}</em>` : ''}<button class="chip" data-do="turn:cam:-1" ${st.belt ? 'disabled' : ''}>◀</button><button class="chip" data-do="turn:cam:1" ${st.belt ? 'disabled' : ''}>▶</button></div>
        <p class="hint">Le repère blanc de chaque pignon doit se trouver sous son pointeau${st.belt ? ` · ${chain ? 'chaîne posée' : 'courroie posée'}` : ''}.</p></div>`);
    }
    if (s.fluid) out.push(this.fluidHtml(s));
    const acts = [];
    if (s.series && n > 0 && n < s.qty && w.ok) acts.push('<button class="btn" data-do="series">Monter les identiques</button>');
    if (s.bolts && !s.bolts.order) { const tq = st.steps[id].tq; if (tq.some((v) => v.length === s.bolts.passes.length) && tq.some((v, b) => v.length === 0 && P[Math.floor(b / s.bolts.per)])) acts.push('<button class="btn" data-do="seriesBolts">Serrer les identiques</button>'); }
    if (A.canRemove(E, st, id).ok) acts.push(`<button class="btn ghost" data-do="remove:${id}">Déposer</button>`);
    if (acts.length) out.push(`<div class="actions">${acts.join('')}</div>`);
    return `<div class="detail">${out.join('')}</div>`;
  }
  fluidHtml(s) {
    const E = this.g.E, st = this.g.st;
    if (s.fluid === 'huile') {
      const max = E.oil.max * 1.3, pct = (v) => Math.min(100, (v / max) * 100);
      return `<div class="gauge"><div class="bar"><i style="width:${pct(st.oil)}%"></i><b style="left:${pct(E.oil.min)}%">MIN</b><b style="left:${pct(E.oil.max)}%">MAX</b></div><p>Jauge : <b id="lvl">${fmt(st.oil, 1)} L</b> · ${(() => { const n = Math.ceil(E.oil.max / 5); return n > 1 ? `${n} bidons de 5 L` : 'bidon de 5 L'; })()}</p>
        <button class="btn main" data-hold="pour:huile">Verser (maintenir)</button><p class="hint">Ou maintiens le clic sur le bouchon du cache-culbuteurs.</p></div>`;
    }
    const max = E.coolant.liters * 1.15, pct = (v) => Math.min(100, (v / max) * 100);
    return `<div class="gauge"><div class="bar"><i style="width:${pct(st.coolant)}%"></i><b style="left:${pct(E.coolant.liters)}%">PLEIN</b></div><p>Circuit : <b id="lvl">${fmt(st.coolant, 1)} L</b> · purgé : <b>${st.bled ? 'oui' : 'non'}</b></p>
      <div class="actions"><button class="btn main" data-hold="pour:liquide">Remplir (maintenir)</button><button class="btn" data-do="bleed">Purger</button></div></div>`;
  }
  fluid() { const l = $('#lvl'), st = this.g.st, s = this.g.sel && this.g.E.step[this.g.sel]; if (!l || !s?.fluid) return; const v = s.fluid === 'huile' ? st.oil : st.coolant; l.textContent = `${fmt(v, 1)} L`; const bar = this.fiche.querySelector('.bar i'), max = s.fluid === 'huile' ? this.g.E.oil.max * 1.3 : this.g.E.coolant.liters * 1.15; if (bar) bar.style.width = Math.min(100, (v / max) * 100) + '%'; }
  /* clé dynamométrique : cadran à aiguille, repère de la cible */
  wrench(H) {
    this.wr.hidden = !H; if (!H) return;
    const g = this.wc.getContext('2d'), max = H.aim * 1.4, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2, ang = (v) => a0 + (a1 - a0) * Math.min(1, v / max);
    g.clearRect(0, 0, 220, 220); g.fillStyle = '#ece5d3'; g.beginPath(); g.arc(110, 110, 104, 0, 7); g.fill(); g.strokeStyle = '#1f2326'; g.lineWidth = 3; g.stroke();
    g.lineWidth = 12; g.strokeStyle = 'rgba(196,81,31,.3)'; g.beginPath(); g.arc(110, 110, 82, ang(H.aim * 0.95), ang(H.aim * 1.05)); g.stroke();
    g.fillStyle = '#1f2326'; g.font = '700 14px "Space Mono", monospace'; g.textAlign = 'center';
    for (let k = 0; k <= 4; k++) { const v = (max * k) / 4, a = ang(v); g.lineWidth = 2; g.beginPath(); g.moveTo(110 + Math.cos(a) * 90, 110 + Math.sin(a) * 90); g.lineTo(110 + Math.cos(a) * 100, 110 + Math.sin(a) * 100); g.stroke(); g.fillText(Math.round(v), 110 + Math.cos(a) * 70, 115 + Math.sin(a) * 70); }
    const a = ang(H.v); g.strokeStyle = '#c4511f'; g.lineWidth = 4; g.beginPath(); g.moveTo(110, 110); g.lineTo(110 + Math.cos(a) * 92, 110 + Math.sin(a) * 92); g.stroke();
    const el = owns('cle'); // clé électronique : lecture au dixième et écart à la cible
    if (el) { g.fillStyle = '#1f2326'; g.fillRect(64, 138, 92, 50); g.fillStyle = '#ece5d3'; g.font = '700 24px "Space Mono", monospace'; g.fillText(fmt(H.v, 1), 110, 162); g.font = '14px "Space Mono", monospace'; const d = ((H.v - H.aim) / H.aim) * 100; g.fillText(`${d >= 0 ? '+' : '−'}${fmt(Math.abs(d), 1)} %`, 110, 181); }
    else { g.font = '700 26px "Space Mono", monospace'; g.fillText(`${Math.round(H.v)}`, 110, 160); g.font = '14px "Space Mono", monospace'; g.fillText(H.unit, 110, 180); }
    this.wr.querySelector('p').textContent = (H.approach ? 'Cliquet (approche) · ' : 'Clé dynamométrique · ') + `Passe ${H.pass + 1}/${H.passes} · cible ${H.unit === '°' ? '+' : ''}${H.aim} ${H.unit}` + (el ? ` · lu ${fmt(H.v, 1)} ${H.unit}` : '');
  }
  wrenchResult(h, good) { this.toast(`${h.unit === '°' ? '+' : ''}${owns('cle') ? fmt(h.v, 1) : Math.round(h.v)} ${h.unit} (cible ${h.aim})` + (save.opt.guide ? (good ? ' · bon couple' : ' · hors tolérance') : ''), 2); }
  /* numéros d'ordre de serrage sur les vis (guide) */
  labels() {
    const G = this.g, s = G.sel && G.E.step[G.sel];
    if (!save.opt.guide || !s?.bolts || G.mode !== 'atelier') { if (this.lab.innerHTML) { this.lab.innerHTML = ''; this.labH = ''; } return; }
    const v = new THREE.Vector3(), nb = A.nextBolt(G.E, G.st, s.id), tq = G.st.steps[s.id].tq, html = [];
    (s.bolts.order || [...tq.keys()]).forEach((b, k) => {
      const bm = G.model.boltMesh(s.id, b); if (!bm || !A.boltInfo(G.E, G.st, s.id, b).placed) return; bm.getWorldPosition(v); v.project(G.cam); if (v.z > 1) return;
      const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
      html.push(`<span class="${b === nb ? 'next' : ''} ${tq[b].length === s.bolts.passes.length ? 'ok' : ''}" style="transform:translate(${x.toFixed(0)}px,${(y - 22).toFixed(0)}px)">${k + 1}</span>`);
    });
    const h = html.join(''); if (h !== this.labH) { this.lab.innerHTML = h; this.labH = h; } // gros moteurs : des dizaines de numéros, DOM touché seulement s'il change
  }
  tip(t, x, y) { const el = $('#tip'); if (!t) { el.classList.remove('on'); return; } el.textContent = t; el.style.transform = `translate(${x + 16}px,${y + 14}px)`; el.classList.add('on'); }
  toast(msg, sec = 2.6) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => el.classList.remove('on'), sec * 1000); }
  symText(e) { return SYM[e]?.[0] || e; }

  /* ---------- banc ---------- */
  banc() {
    this.close(); this.hud.hidden = false; this.hud.className = 'bench'; this.fiche.hidden = true; this.wr.hidden = true; this.lab.innerHTML = ''; this.labH = ''; this.cons.innerHTML = '<b>Banc</b> maintiens le démarreur (Espace) jusqu’à ce que le moteur parte, puis lance la mesure.'; this.cons.classList.remove('off');
    this.top.innerHTML = `<span class="cash">${money(save.money)}</span><button class="btn icon" data-do="pause" aria-label="Pause">❚❚</button>`;
    this.pup.hidden = false;
    this.pup.innerHTML = `<header><p class="kicker">Banc d’essai</p><h2>${esc(this.g.E.name)}</h2><p>Visé : ${this.g.E.power.ch} ch à ${this.g.E.power.rpm} tr/min</p></header>
      <dl class="read"><dt>Régime</dt><dd id="r-rpm">0</dd><dt>Couple</dt><dd id="r-nm">0</dd><dt>Eau</dt><dd id="r-t">20 °C</dd><dt>Huile</dt><dd id="r-oil">0 bar</dd><dt>État</dt><dd id="r-st">arrêté</dd></dl>
      <button class="btn main big" data-hold="starter">Démarreur (maintenir)</button>
      <label class="rule"><span>Accélérateur (Z / S)</span><input id="gaz" type="range" min="0" max="100" value="0"></label>
      <div class="actions"><button class="btn" data-do="measure">Lancer la mesure</button><button class="btn" data-do="cut">Couper</button></div>
      <div class="actions"><button class="btn ghost" data-do="shop">Retour à l’atelier</button><button class="btn ghost" data-do="view">Vue (C)</button></div>`;
    this.throttleEl = $('#gaz');
  }
  benchRead(b) {
    const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    set('r-rpm', `${Math.round(b.rpm)} tr/min`); set('r-nm', `${Math.round(b.nm)} N·m`); set('r-t', `${Math.round(b.temp)} °C`); set('r-oil', `${fmt(b.oilP, 1)} bar`);
    set('r-st', { arret: 'arrêté', lancement: 'démarreur', marche: 'en marche', mesure: 'mesure en cours', panne: 'panne' }[b.state]);
    const t = document.getElementById('r-t'); if (t) t.classList.toggle('alarm', b.temp > 105);
  }
  result(v, b, gain) {
    const E = this.g.E, res = b.result, sym = [...new Set(v.sym.concat(b.events.filter((e) => SYM[e])).map((k) => ({ nedemarrepas: 'nostart', bloque: 'seized', claquement: 'knock' }[k] || k)))];
    const list = sym.map((k) => `<li><b>${esc(SYM[k]?.[0] || k)}</b><br><small>Pistes : ${esc((SYM[k]?.[1] || []).join(' · '))}</small></li>`).join('');
    this.show(`<div class="sheet report"><p class="kicker">Fiche d’essai · ${esc(E.name)}</p><h2>${v.ok ? 'Moteur validé' : 'Moteur refusé'}</h2>
      <canvas id="curve" width="560" height="260"></canvas>
      <dl class="read"><dt>Puissance mesurée</dt><dd>${res ? `${fmt(res.ch, 1)} ch à ${res.rpmCh} tr/min` : 'pas de mesure'}</dd><dt>Couple maxi</dt><dd>${res ? `${fmt(res.nm, 1)} N·m à ${res.rpmNm} tr/min` : '—'}</dd><dt>Puissance visée</dt><dd>${E.power.ch} ch</dd><dt>Rendement</dt><dd>${res ? Math.round(v.ratio * 100) + ' %' : '—'}</dd></dl>
      ${sym.length ? `<h3>Constaté au banc</h3><ul class="sym">${list}</ul><p class="hint">Démonte jusqu’à la pièce en cause (dépose dans l’ordre inverse), corrige, remonte.</p>` : ''}
      ${v.ok ? `<p class="gain">Prime : <b>${money(gain)}</b>${(() => { const i = ROSTER.findIndex((r) => r.id === E.id), nx = ROSTER[i + 1]; return nx ? ` · moteur suivant ouvert : ${esc(nx.name)}${nx.data ? '' : ' (fiche à venir)'}` : ''; })()}</p>` : ''}
      <span class="stamp ${v.ok ? 'ok' : ''} hit">${v.ok ? 'Validé' : 'Refusé'}</span>
      <div class="actions">${v.ok ? '<button class="btn main" data-do="etabli">Retour à l’établi</button>' : '<button class="btn main" data-do="shop">Retour à l’atelier</button><button class="btn" data-do="etabli">L’établi</button>'}</div></div>`, 'result');
    const c = $('#curve'), g = c.getContext('2d'), pts = b.pts.length ? b.pts : [], ref = curve(E, { loss: 0, dead: [] });
    const X = (r) => 50 + (r / E.redline) * 490, mC = E.power.ch * 1.25, mN = E.torque.nm * 1.4, Y1 = (x) => 230 - (x / mC) * 200, Y2 = (x) => 230 - (x / mN) * 200;
    g.fillStyle = '#f4efe3'; g.fillRect(0, 0, 560, 260); g.strokeStyle = 'rgba(31,35,38,.15)'; for (let r = 1000; r <= E.redline; r += 1000) { g.beginPath(); g.moveTo(X(r), 20); g.lineTo(X(r), 230); g.stroke(); g.fillStyle = '#5a5f62'; g.font = '14px "Space Mono", monospace'; g.fillText(r / 1000 + 'k', X(r) - 9, 249); }
    const line = (P, k, Y, col, dash) => { g.setLineDash(dash ? [5, 5] : []); g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(X(p.rpm), Y(p[k])) : g.moveTo(X(p.rpm), Y(p[k])))); g.stroke(); };
    line(ref, 'ch', Y1, 'rgba(196,81,31,.35)', true); line(ref, 'nm', Y2, 'rgba(31,35,38,.3)', true);
    if (pts.length > 1) { line(pts, 'ch', Y1, '#c4511f'); line(pts, 'nm', Y2, '#1f2326'); }
    g.setLineDash([]); g.font = '700 14px "Archivo Narrow", Arial'; g.fillStyle = '#c4511f'; g.fillText('Puissance (ch)', 56, 18); g.fillStyle = '#1f2326'; g.fillText('Couple (N·m)', 170, 18); g.fillStyle = '#5a5f62'; g.fillText('pointillés : courbe constructeur', 300, 18);
  }
}
