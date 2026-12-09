/* 6 cylindres en ligne 3,0 L atmosphérique (type BMW N52B30, 272 ch). Données pures.
   Sourcé : 272 ch (200 kW) à 6 650 tr/min, 315 N·m à 2 750 tr/min, alésage 85 × course 88 mm (2 996 cm³), entraxe 91 mm,
   ordre d'allumage 1-5-3-6-2-4, zone rouge 7 000 tr/min.
   Plausible (non sourcé) : longueur de bielle (144,35 mm, souvent citée), ralenti, couples de serrage, capacités d'huile et de liquide. */
import { standardSteps, nm, deg } from './steps.js';

const bore = 0.085, stroke = 0.088, pitch = 0.091;
const xs = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => k * pitch);

export default {
  id: 'l6',
  name: '6 cylindres en ligne 3,0 L',
  title: 'Six cylindres en ligne',
  desc: 'Le six en ligne, équilibré de nature : 24 soupapes, deux arbres à cames, chaîne de distribution.',
  layout: {
    type: 'ligne',
    bore, stroke, rod: 0.14435, pitch,
    banks: [{ angle: 0, intake: 1 }],
    pins: xs.map((x, i) => ({ x, phase: [0, 240, 120, 120, 240, 0][i] })), // manetons à 120° : 1-6, 2-5, 3-4 ensemble
    cyl: xs.map((_, i) => ({ bank: 0, pin: i })),
    valvesPerCyl: 4, camsPerBank: 2,
    timing: 'chaine', turbos: 0,
  },
  firing: [1, 5, 3, 6, 2, 4],
  idle: 700, redline: 7000,
  power: { ch: 272, rpm: 6650 },
  torque: { nm: 315, rpm: 2750 },
  oil: { min: 5.5, max: 6.5 },
  coolant: { liters: 8.5 },
  reward: 4000,
  steps: standardSteps({
    paliers: [nm(25), deg(90)],
    bielles: [nm(20), deg(70)],
    culasse: [nm(30), deg(90), deg(90)],
    volant: [nm(40), deg(60)],
    pompeHuile: 10, carter: 10, cames: 10, tendeur: 10, cacheCulbuteurs: 10,
    admission: 15, echappement: 20, injection: 8, bougies: 23, pompeEau: 10,
    demarreur: 47, alternateur: 22,
  }, { turbos: 0, timing: 'chaine' }),
};
