/* 4 cylindres en ligne 2,0 L 16 soupapes atmosphérique (type Mazda MZR LF, Mazda3 2,0 L). Données pures.
   Sourcé : 150 ch à 6 500 tr/min, 187 N·m à 4 000 tr/min (Mazda3 2,0 L, LF-VD), alésage 87,5 × course 83,1 mm (1 999 cm³),
   16 soupapes, deux arbres à cames, chaîne de distribution (Wikipedia, Mazda L engine),
   ordre d'allumage 1-3-4-2 (manuel d'atelier Ford Duratec HE 2.0, référence Haltech Mazda LF).
   Plausible (non sourcé) : entraxe 96 mm, longueur de bielle, zone rouge, ralenti, couples de serrage, capacités d'huile et de liquide. */
import { standardSteps, nm, deg } from './steps.js';

const bore = 0.0875, stroke = 0.0831, pitch = 0.096;
const xs = [-1.5, -0.5, 0.5, 1.5].map((k) => k * pitch);

export default {
  id: 'l4',
  name: '4 cylindres 2,0 L 16 soupapes',
  title: 'Quatre cylindres 16 soupapes',
  desc: 'Le moteur de berline par excellence : 4 soupapes par cylindre, deux arbres à cames, chaîne de distribution.',
  layout: {
    type: 'ligne',
    bore, stroke, rod: 0.1548, pitch,
    banks: [{ angle: 0, intake: 1 }],
    pins: xs.map((x, i) => ({ x, phase: [0, 180, 180, 0][i] })), // vilebrequin plat : 1 et 4 ensemble, 2 et 3 à 180°
    cyl: xs.map((_, i) => ({ bank: 0, pin: i })),
    valvesPerCyl: 4, camsPerBank: 2,
    timing: 'chaine', turbos: 0,
  },
  firing: [1, 3, 4, 2],
  idle: 750, redline: 6800,
  power: { ch: 150, rpm: 6500 },
  torque: { nm: 187, rpm: 4000 },
  oil: { min: 3.9, max: 4.6 },
  coolant: { liters: 6.5 },
  reward: 2500,
  steps: standardSteps({
    paliers: [nm(25), deg(90)],
    bielles: [nm(25), deg(90)],
    culasse: [nm(20), nm(50), deg(90)],
    volant: [nm(50), deg(90)],
    pompeHuile: 10, carter: 10, cames: 12, tendeur: 10, cacheCulbuteurs: 10,
    admission: 20, echappement: 40, injection: 22, bougies: 15, pompeEau: 10,
    demarreur: 40, alternateur: 45,
  }, { turbos: 0, timing: 'chaine' }),
};
