/* W16 8,0 L quadriturbo (type Bugatti Chiron). Données pures.
   Architecture : deux VR8 à 90° sur un vilebrequin commun ; dans chaque VR8, deux rangées de 4 cylindres à 15° en quinconce,
   sous une seule culasse. Quatre rangées : -52,5°, -37,5°, +37,5°, +52,5°.
   Sourcé : 1 500 ch, 1 600 N·m de 2 000 à 6 000 tr/min, alésage 86 × course 86 mm (7 993 cm³), V à 90° entre les VR8, 15° dans un VR8,
   entraxe 73 mm (communiqué Bugatti), 4 turbos, 64 soupapes, explosions tous les 45° (communiqué Bugatti) ; ordre d'allumage 1-14-9-4-7-12-15-6-13-8-3-16-11-2-5-10
   (sources secondaires concordantes : presse auto et wiki, pas de document Bugatti),
   circuit haute température de 37 L. Chez VW, deux bielles par maneton entre deux paliers, décalage des bancs 13 mm (SSP 248, W8 et W12).
   Plausible (non sourcé) : régime de puissance (6 700 tr/min, souvent cité), numérotation (1 à 8 sur un VR8, 9 à 16 sur l'autre,
   le cylindre k et le k+8 sur le même maneton : cela donne exactement 90° entre eux pour tous les manetons avec l'ordre ci-dessus),
   rangée de chaque cylindre, calage des 8 manetons (déduit de l'ordre d'allumage), longueur de bielle, zone rouge, ralenti, couples de serrage, huile (carter sec), chaîne de distribution.
   Non représenté : le désaxage des cylindres des VR (12,5 mm chez VW). */
import { standardSteps, nm, deg } from './steps.js';

const bore = 0.086, stroke = 0.086, pitch = 0.073, R = 7.5; // R : demi-angle d'un VR8 (15° / 2)
const xs = [...Array(8).keys()].map((k) => (k - 3.5) * pitch);
const side = (k) => (k % 2 ? 1 : -1);               // rangée : -1 extérieure du banc 0 / intérieure du banc 1, +1 l'inverse
const tdc = [0, 225, 90, 135, 270, 315, 180, 45];  // PMH (° vilebrequin) des cylindres 1 à 8, tirés de l'ordre d'allumage
const mod = (a) => ((a % 360) + 360) % 360;

export default {
  id: 'w16',
  name: 'W16 8,0 L quadriturbo',
  title: 'W16 quadriturbo',
  desc: 'Deux VR8 à 90° : quatre rangées de cylindres, une explosion tous les 45°, 64 soupapes et quatre turbos.',
  layout: {
    type: 'W',
    bore, stroke, rod: 0.142, pitch,
    banks: [{ angle: -45, offset: -0.0065, intake: 1 }, { angle: 45, offset: 0.0065, intake: -1 }], // un banc = un VR8 = une culasse
    // 8 manetons, deux bielles par maneton (k et k+8) ; le calage compense la rangée du cylindre
    pins: xs.map((x, k) => ({ x, phase: mod(-45 + side(k) * R - tdc[k]) })),
    cyl: [0, 1].flatMap((b) => xs.map((_, k) => ({ bank: b, pin: k, angle: (b ? 45 : -45) + side(k) * R }))),
    valvesPerCyl: 4, camsPerBank: 2,
    timing: 'chaine', turbos: 4,
  },
  firing: [1, 14, 9, 4, 7, 12, 15, 6, 13, 8, 3, 16, 11, 2, 5, 10],
  idle: 700, redline: 7000,
  power: { ch: 1500, rpm: 6700 },
  torque: { nm: 1600, rpm: 4000 },  // plateau réel de 2 000 à 6 000 tr/min ; milieu du plateau
  oil: { min: 20, max: 23 },        // carter sec
  coolant: { liters: 37 },          // circuit haute température (communiqué Bugatti)
  reward: 20000,
  steps: standardSteps({
    paliers: [nm(50), deg(90)],
    bielles: [nm(40), deg(90)],
    culasse: [nm(40), deg(90), deg(90)],
    volant: [nm(80), deg(90)],
    pompeHuile: 10, carter: 10, cames: 10, tendeur: 25, cacheCulbuteurs: 10,
    admission: 10, echappement: 25, injection: 10, bougies: 30, pompeEau: 10,
    demarreur: 45, alternateur: 25, turbos: 30,
  }, { turbos: 4, timing: 'chaine' }),
};
