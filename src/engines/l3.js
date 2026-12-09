/* 3 cylindres en ligne 1,0 L atmosphérique (type VW EA211 1.0 MPI, 75 ch). Données pures.
   Sourcé : 75 ch à 6 200 tr/min, 95 N·m de 3 000 à 4 300 tr/min, 999 cm³ (alésage 74,5 × course 76,4 mm).
   Plausible (non sourcé) : couples de serrage, longueur de bielle, entraxe, capacités d'huile et de liquide. */
import { standardSteps, nm, deg } from './steps.js';

const bore = 0.0745, stroke = 0.0764, pitch = 0.082;
const xs = [-1, 0, 1].map((k) => k * pitch);

export default {
  id: 'l3',
  name: '3 cylindres 1,0 L',
  title: 'Trois cylindres atmosphérique',
  desc: 'Petit moteur de citadine, 12 soupapes, deux arbres à cames et courroie de distribution.',
  layout: {
    type: 'ligne',
    bore, stroke, rod: 0.1405, pitch,
    banks: [{ angle: 0, intake: 1 }],              // angle : inclinaison autour de l'axe du vilebrequin (degrés, 0 = vertical) ; intake : côté admission (+1 = +z local)
    pins: xs.map((x, i) => ({ x, phase: i * 120 })), // manetons : position le long du vilebrequin (m), calage (degrés)
    cyl: xs.map((_, i) => ({ bank: 0, pin: i })),  // cylindre n° i+1 : banc et maneton
    valvesPerCyl: 4, camsPerBank: 2,
    timing: 'courroie', turbos: 0,
  },
  firing: [1, 2, 3],
  idle: 800, redline: 6500,
  power: { ch: 75, rpm: 6200 },
  torque: { nm: 95, rpm: 3500 },
  oil: { min: 3.4, max: 4.0 },     // litres, avec filtre
  coolant: { liters: 5.0 },
  reward: 1500,
  steps: standardSteps({
    paliers: [nm(30), deg(90)],
    bielles: [nm(30), deg(90)],
    culasse: [nm(40), deg(90), deg(90)],
    volant: [nm(60), deg(90)],
    pompeHuile: 10, carter: 10, cames: 10, tendeur: 25, cacheCulbuteurs: 10,
    admission: 20, echappement: 25, injection: 10, bougies: 25, pompeEau: 10,
    demarreur: 45, alternateur: 23,
  }, { turbos: 0, timing: 'courroie' }),
};
