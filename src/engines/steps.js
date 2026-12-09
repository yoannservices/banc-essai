/* Liste type des étapes de montage, commune à tous les moteurs (données pures, sans three).
   Un moteur appelle standardSteps(couples) et peut ensuite retirer, modifier ou ajouter des étapes.
   Format d'une étape : voir README.md, « Format des données d'un moteur ». */

// passes : { nm } = couple en N·m, { deg } = serrage angulaire en degrés
export const nm = (v) => ({ nm: v });
export const deg = (v) => ({ deg: v });

/* t : couples par étape, ex. { paliers: [nm(30), deg(90)], culasse: [nm(40), deg(90), deg(90)], carter: 10 }.
   Un nombre seul = une passe en N·m. turbos : nombre de turbos (0 = pas d'étape turbo). */
export function standardSteps(t, { turbos = 0, timing = 'courroie' } = {}) {
  const P = (k) => (Array.isArray(t[k]) ? t[k] : [nm(t[k])]);
  const chain = timing === 'chaine';
  const steps = [
    { id: 'bloc', name: 'Bloc moteur', part: 'block', qty: 1, needs: [], hint: 'Pose le bloc sur le pied rotatif.' },
    { id: 'coussinets', name: 'Coussinets de paliers', part: 'mainShell', qty: 'journal', needs: ['bloc'], series: true, hint: 'Un demi-coussinet dans chaque palier du bloc, ergot dans son encoche.' },
    { id: 'vilebrequin', name: 'Vilebrequin', part: 'crank', qty: 1, needs: ['coussinets'], hint: 'Pose le vilebrequin huilé sur les coussinets.' },
    { id: 'paliers', name: 'Chapeaux de paliers', part: 'mainCap', qty: 'journal', needs: ['vilebrequin'], series: true,
      bolts: { per: 2, passes: P('paliers'), order: 'centre' }, fault: { bolts: 'paliers' },
      hint: 'Serre du palier central vers les paliers extérieurs, passe par passe.' },
    { id: 'segments', name: 'Segments', part: 'rings', qty: 'cyl', needs: [], before: ['pistons'], series: true, optional: true,
      orient: { choices: ['Coupes tiercées à 120°', 'Coupes alignées'], good: 0 }, fault: { orient: 'segments', missing: 'segments' },
      hint: 'Trois segments par piston, coupes décalées de 120° (tiercées).' },
    { id: 'pistons', name: 'Pistons et bielles', part: 'piston', qty: 'cyl', needs: ['vilebrequin'], series: true,
      orient: { choices: ['Flèche vers la distribution', 'Flèche vers le volant'], good: 0 }, fault: { orient: 'piston' },
      hint: 'La flèche gravée sur la calotte pointe vers la distribution.' },
    { id: 'bielles', name: 'Chapeaux de bielles', part: 'rodCap', qty: 'cyl', needs: ['pistons'], series: true,
      bolts: { per: 2, passes: P('bielles') }, fault: { bolts: 'bielles' }, hint: 'Chaque chapeau sur sa bielle, numéros du même côté.' },
    { id: 'pompeHuile', name: 'Pompe à huile', part: 'oilPump', qty: 1, needs: ['vilebrequin'], bolts: { per: 4, passes: P('pompeHuile') }, fault: { bolts: 'vis' }, hint: 'Crépine vers le fond du carter.' },
    { id: 'carter', name: "Carter d'huile", part: 'oilPan', qty: 1, needs: ['pompeHuile', 'bielles', 'paliers'], bolts: { per: 10, passes: P('carter') }, fault: { bolts: 'vis' }, hint: 'Pâte à joint sur le plan, puis le carter.' },
    { id: 'joint', name: 'Joint de culasse', part: 'headGasket', qty: 'bank', needs: ['bloc', 'pistons'], series: true,
      orient: { choices: ['Repère « HAUT » vers la culasse', 'Repère vers le bloc'], good: 0 }, fault: { orient: 'culasse' },
      hint: 'Le repère « HAUT » (pièce n°) se lit côté culasse.' },
    { id: 'culasse', name: 'Culasse', part: 'head', qty: 'bank', needs: ['joint'], series: true,
      bolts: { per: 'headBolts', passes: P('culasse'), order: 'spirale' }, fault: { bolts: 'culasse' },
      hint: 'Vis neuves, du centre vers l’extérieur en spirale, toutes les vis à chaque passe.' },
    { id: 'soupapes', name: 'Soupapes et ressorts', part: 'valve', qty: 'valve', needs: ['culasse'], series: true, hint: 'Soupape, ressort, coupelle et clavettes.' },
    { id: 'cames', name: 'Arbres à cames', part: 'cam', qty: 'cam', needs: ['soupapes'], series: true,
      bolts: { per: 4, passes: P('cames') }, fault: { bolts: 'vis' }, hint: 'Admission côté collecteur d’admission, chapeaux serrés en croix.' },
    { id: 'distribution', name: chain ? 'Chaîne de distribution' : 'Courroie de distribution', part: 'timing', qty: 1, needs: ['cames', 'vilebrequin'], timing: true,
      bolts: { per: 1, passes: P('tendeur') }, fault: { timing: 'distribution', bolts: 'vis' },
      hint: 'Aligne le repère du vilebrequin et ceux des arbres à cames, puis pose ' + (chain ? 'la chaîne.' : 'la courroie.') },
    { id: 'cacheCulbuteurs', name: 'Cache-culbuteurs', part: 'valveCover', qty: 'bank', needs: ['cames'], series: true, bolts: { per: 8, passes: P('cacheCulbuteurs') }, fault: { bolts: 'vis' }, hint: 'Joint neuf dans la gorge du cache.' },
    { id: 'admission', name: "Collecteur d'admission", part: 'intake', qty: 'bank', needs: ['culasse'], series: true, bolts: { per: 'cylBank', passes: P('admission') }, fault: { bolts: 'vis' }, hint: 'Joints neufs, papillon vers l’avant.' },
    { id: 'echappement', name: "Collecteur d'échappement", part: 'exhaust', qty: 'bank', needs: ['culasse'], series: true, bolts: { per: 'cylBank', passes: P('echappement') }, fault: { bolts: 'vis' }, hint: 'Joint métallique, écrous en cuivre.' },
    { id: 'injection', name: "Rampe d'injection", part: 'fuelRail', qty: 'bank', needs: ['admission'], series: true, bolts: { per: 2, passes: P('injection') }, fault: { bolts: 'vis' }, hint: 'Joints toriques huilés sur les injecteurs.' },
    { id: 'bougies', name: 'Bougies', part: 'plug', qty: 'cyl', needs: ['culasse'], series: true, optional: true,
      bolts: { per: 1, passes: P('bougies') }, fault: { missing: 'allumage', bolts: 'vis' }, hint: 'Une bougie par cylindre, au fond de chaque puits.' },
    { id: 'bobines', name: "Bobines d'allumage", part: 'coil', qty: 'cyl', needs: ['culasse', 'cacheCulbuteurs'], series: true, optional: true, fault: { missing: 'allumage' }, hint: 'Une bobine crayon sur chaque bougie.' },
    { id: 'pompeEau', name: 'Pompe à eau', part: 'waterPump', qty: 1, needs: ['bloc'], bolts: { per: 3, passes: P('pompeEau') }, fault: { bolts: 'vis' }, hint: 'Joint torique neuf.' },
    { id: 'volant', name: 'Volant moteur', part: 'flywheel', qty: 1, needs: ['vilebrequin'], bolts: { per: 6, passes: P('volant'), order: 'croix' }, fault: { bolts: 'vis' }, hint: 'Vis neuves, serrage en croix.' },
    { id: 'demarreur', name: 'Démarreur', part: 'starter', qty: 1, needs: ['volant'], bolts: { per: 2, passes: P('demarreur') }, fault: { bolts: 'vis' }, hint: 'Pignon face à la couronne du volant.' },
    { id: 'alternateur', name: 'Alternateur', part: 'alternator', qty: 1, needs: ['bloc'], bolts: { per: 2, passes: P('alternateur') }, fault: { bolts: 'vis' }, hint: 'Poulie alignée avec celle du vilebrequin.' },
    { id: 'courroie', name: "Courroie d'accessoires", part: 'accBelt', qty: 1, needs: ['alternateur', 'pompeEau', 'distribution'], hint: 'Courroie striée autour du vilebrequin, de la pompe à eau et de l’alternateur.' },
  ];
  if (turbos > 0) steps.push({ id: 'turbos', name: turbos > 1 ? 'Turbocompresseurs' : 'Turbocompresseur', part: 'turbo', qty: turbos, needs: ['echappement'], series: true, bolts: { per: 4, passes: P('turbos') }, fault: { bolts: 'vis' }, hint: 'Arrivée d’huile raccordée avant la pose.' });
  steps.push(
    { id: 'huile', name: 'Huile moteur', part: 'oilFill', qty: 1, needs: ['carter', 'cacheCulbuteurs'], fluid: 'huile', optional: true, fault: { fluid: 'huile' }, hint: 'Verse par le bouchon du cache-culbuteurs, vérifie la jauge entre MIN et MAX.' },
    { id: 'liquide', name: 'Liquide de refroidissement', part: 'coolantFill', qty: 1, needs: ['culasse', 'pompeEau', 'courroie'], fluid: 'liquide', optional: true, fault: { fluid: 'liquide' }, hint: 'Remplis le vase d’expansion, puis purge l’air par la vis de purge.' },
  );
  return steps;
}
