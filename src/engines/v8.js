/* V8 5,0 L à 90°, vilebrequin croisé (type Ford Coyote Gen 3, Mustang GT européenne 2018). Données pures.
   Sourcé : 450 ch à 7 000 tr/min, 529 N·m à 4 600 tr/min (fiche technique Ford Europe), alésage 93 × course 92,7 mm (5 038 cm³),
   entraxe 100 mm, ordre d'allumage 1-5-4-8-6-3-7-2 (cylindres 1 à 4 sur le banc droit, en avance ; 5 à 8 sur le banc gauche).
   Plausible (non sourcé) : longueur de bielle (150,7 mm, souvent citée), décalage des bancs, zone rouge, ralenti,
   couples de serrage, capacités d'huile et de liquide. */
import { standardSteps, nm, deg } from './steps.js';

const bore = 0.093, stroke = 0.0927, pitch = 0.100;
const xs = [-1.5, -0.5, 0.5, 1.5].map((k) => k * pitch);

export default {
  id: 'v8',
  name: 'V8 5,0 L',
  title: 'V8 à vilebrequin croisé',
  desc: 'Deux bancs de quatre à 90°, manetons à 90° : le grondement irrégulier de chaque banc, 32 soupapes, quatre arbres à cames.',
  layout: {
    type: 'V',
    bore, stroke, rod: 0.1507, pitch,
    // deux bielles côte à côte par maneton : banc droit (1-4) en avance, banc gauche (5-8) en retard
    banks: [{ angle: -45, offset: -0.0115, intake: 1 }, { angle: 45, offset: 0.0115, intake: -1 }],
    pins: xs.map((x, i) => ({ x, phase: [0, 90, 270, 180][i] })), // vilebrequin croisé
    cyl: [0, 1, 2, 3, 0, 1, 2, 3].map((p, i) => ({ bank: i < 4 ? 0 : 1, pin: p })),
    valvesPerCyl: 4, camsPerBank: 2,
    timing: 'chaine', turbos: 0,
  },
  firing: [1, 5, 4, 8, 6, 3, 7, 2],
  idle: 650, redline: 7500,
  power: { ch: 450, rpm: 7000 },
  torque: { nm: 529, rpm: 4600 },
  oil: { min: 6.6, max: 7.6 },
  coolant: { liters: 13.5 },
  reward: 6500,
  steps: standardSteps({
    paliers: [nm(40), deg(90)],
    bielles: [nm(30), deg(90)],
    culasse: [nm(40), deg(90), deg(90)],
    volant: [nm(70), deg(90)],
    pompeHuile: 10, carter: 10, cames: 10, tendeur: 25, cacheCulbuteurs: 10,
    admission: 10, echappement: 25, injection: 10, bougies: 15, pompeEau: 25,
    demarreur: 25, alternateur: 48,
  }, { turbos: 0, timing: 'chaine' }),
};
