export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const smooth = (t) => t * t * (3 - 2 * t);
export const mod = (a, m) => ((a % m) + m) % m;
export const RAD = Math.PI / 180;
export const fmt = (v, d = 0) => v.toFixed(d).replace('.', ',');
export const money = (v) => Math.round(v).toLocaleString('fr-FR') + ' €';
