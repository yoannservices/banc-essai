/* V12 6,5 L à 60° atmosphérique (type Lamborghini L539, Aventador S). Données pures.
   Sourcé : 740 ch à 8 400 tr/min, 690 N·m à 5 500 tr/min, alésage 95 × course 76,4 mm (6 498 cm³), V à 60°,
   ordre d'allumage 1-12-4-9-2-11-6-7-3-10-5-8 (celui du V12 de l'Aventador, différent de l'ancien V12 Bizzarrini).
   Plausible (non sourcé) : numérotation (1 à 6 sur un banc de l'avant vers l'arrière, 12 à 7 sur l'autre : 1 et 12 sur le même maneton),
   entraxe, longueur de bielle, décalage des bancs, zone rouge 8 500 tr/min, ralenti, couples de serrage, capacités d'huile et de liquide. */
import { standardSteps, nm, deg } from './steps.js';

const bore = 0.095, stroke = 0.0764, pitch = 0.108;
const xs = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => k * pitch);

export default {
  id: 'v12',
  name: 'V12 6,5 L à 60°',
  title: 'V12 atmosphérique à 60°',
  desc: 'Deux six en ligne à 60° sur un même vilebrequin : une explosion tous les 60°, 48 soupapes, quatre arbres à cames.',
  layout: {
    type: 'V',
    bore, stroke, rod: 0.14, pitch,
    banks: [{ angle: -30, offset: -0.0115, intake: 1 }, { angle: 30, offset: 0.0115, intake: -1 }],
    pins: xs.map((x, i) => ({ x, phase: [0, 120, 240, 240, 120, 0][i] })), // manetons à 120°, deux bielles par maneton
    cyl: [...[0, 1, 2, 3, 4, 5].map((p) => ({ bank: 0, pin: p })), ...[5, 4, 3, 2, 1, 0].map((p) => ({ bank: 1, pin: p }))], // 7 à l'arrière, 12 à l'avant
    valvesPerCyl: 4, camsPerBank: 2,
    timing: 'chaine', turbos: 0,
  },
  firing: [1, 12, 4, 9, 2, 11, 6, 7, 3, 10, 5, 8],
  idle: 900, redline: 8500,
  power: { ch: 740, rpm: 8400 },
  torque: { nm: 690, rpm: 5500 },
  oil: { min: 16, max: 19 },       // carter sec
  coolant: { liters: 20 },
  reward: 10000,
  steps: standardSteps({
    paliers: [nm(40), deg(90)],
    bielles: [nm(35), deg(90)],
    culasse: [nm(40), deg(90), deg(90)],
    volant: [nm(60), deg(90)],
    pompeHuile: 10, carter: 10, cames: 10, tendeur: 25, cacheCulbuteurs: 10,
    admission: 10, echappement: 25, injection: 10, bougies: 20, pompeEau: 10,
    demarreur: 45, alternateur: 25,
  }, { turbos: 0, timing: 'chaine' }),
};
