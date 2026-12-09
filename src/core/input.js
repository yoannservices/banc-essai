/* Clavier (event.code, positions physiques : sur AZERTY, la touche A envoie KeyQ, Z envoie KeyW) et pointeur. */
export class Input {
  constructor(canvas) {
    this.down = new Set(); this.canvas = canvas; this.mx = 0; this.my = 0; this.handlers = {};
    addEventListener('keydown', (e) => {
      // saisie de texte seulement : un curseur (accélérateur, volume) ou une case gardent le focus sans couper le clavier du jeu
      if (e.target.closest?.('input:not([type=range]):not([type=checkbox]):not([type=radio]), select, textarea') && e.code !== 'Escape') return;
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (!e.repeat) this.handlers[e.code]?.(e);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => { this.down.delete(e.code); this.handlers['up:' + e.code]?.(e); });
    addEventListener('blur', () => this.down.clear());
    canvas.addEventListener('pointermove', (e) => { this.mx = e.clientX; this.my = e.clientY; });
  }
  on(code, fn) { this.handlers[code] = fn; return this; }
  held(code) { return this.down.has(code); }
}
