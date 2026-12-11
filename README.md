# Montage de moteurs – Banc d’Essai

Jeu web 3D (2026-12-08). Dans un garage calme, on monte un moteur pièce par pièce sur un pied rotatif. On serre à la clé dynamométrique, on fait le plein d'huile et de liquide, puis on passe le moteur au banc : démarrage, mesure pleine charge, courbe de couple et de puissance, verdict. Un moteur validé rapporte une prime et ouvre le suivant.

Six moteurs jouables, débloqués l'un après l'autre : 3 cylindres 1,0 L, 4 cylindres 2,0 L, 6 cylindres en ligne 3,0 L, V8 5,0 L, V12 6,5 L à 60°, W16 8,0 L quadriturbo (`src/engines/<id>.js`). Un moteur de plus s'ajoute par un simple fichier de données (voir « Format des données d'un moteur »).

Ouvrir avec le serveur du site : `npx --yes http-server . -p 5180 -c-1` depuis `web\`, puis http://localhost:5180/loisirs/montage-moteurs-banc-essai/.

## Contenu

- **Écran titre**, puis **établi** : 6 fiches techniques. Le premier moteur est ouvert ; chaque moteur validé au banc ouvre le suivant.
- **Panneau à outils** (depuis l'établi), payé avec les primes, du confort seulement : visseuse sans fil (approche trois fois plus rapide jusqu'à 85 % de la valeur), clé dynamométrique électronique (lecture au dixième et écart en %), peintures de cache-culbuteurs (noir, rouge, bleu, bronze).
- **Atelier** :
  - La fiche de montage liste les étapes du moteur (27 pour le 3 cylindres, plus l'étape turbos sur le W16) : bloc, coussinets, vilebrequin, chapeaux de paliers, segments, pistons et bielles, chapeaux de bielles, pompe à huile, carter, joint de culasse, culasse, 12 soupapes, 2 arbres à cames, courroie ou chaîne de distribution (selon `timing`), cache-culbuteurs, collecteurs, rampe d'injection, bougies, bobines, pompe à eau, volant, démarreur, alternateur, courroie d'accessoires, huile, liquide.
  - Choisir une étape pose ses pièces sur le chariot et affiche les emplacements libres en fantômes. Un clic sur un fantôme pose la pièce.
  - Certaines pièces ont un sens à choisir (touche R) : pistons (flèche), segments (coupes tiercées), joint de culasse (repère « HAUT »).
  - **Serrage** : maintenir le clic sur une vis (seul l'objet le plus proche sous le curseur compte : une vis cachée par une pièce ou un fantôme ne se serre pas à travers). La clé monte, ralentit près de la cible et fait un clic au couple visé. On relâche à la bonne valeur (tolérance ±5 %). Une pause en plein serrage annule le geste : rien n'est enregistré. Les passes multiples (N·m puis +90°) se font une par une. Une vis serrée à fond reçoit un point de peinture.
  - **En série** : après le premier exemplaire posé à la main, « Monter les identiques » pose les autres avec le même sens, même s'il est faux. « Serrer les identiques » recopie les valeurs de la première vis serrée. Ce bouton n'existe jamais pour un serrage dans un ordre imposé (paliers, culasse, volant).
  - **Distribution** : le pignon de vilebrequin (+3 crans) et les poulies (ou pignons, sur une chaîne) d'arbres à cames (-5 crans) partent décalés. Clic : un cran, clic droit : un cran en arrière (ou les boutons de la fiche) ; un clic au centre (moyeu, écrou) compte aussi. On aligne chaque repère blanc sous son pointeau, puis on pose la courroie ou la chaîne.
  - **Fluides** : maintenir le clic sur le bouchon d'huile (ou sur le bouton) pour verser, la jauge affiche MIN et MAX. Le débit suit la capacité : le plein prend le même temps sur tous les moteurs (environ 9 s d'huile, 5,5 s de liquide). Le circuit de refroidissement se remplit par le goulot, puis on le purge par la vis de purge.
  - **Démontage** : bouton « Déposer » d'une étape, possible seulement si rien de posé ne dépend d'elle (ordre inverse). Les vis de la pièce déposée repartent desserrées.
  - **Guide** (touche G, réglable) : il surligne l'étape suivante, la vis suivante avec les numéros d'ordre de serrage, le bon sens et l'écart des repères. Il n'empêche aucune erreur.
- **Banc d'essai** : démarreur à maintenir (Espace ou bouton), accélérateur (Z / S ou curseur ; le clavier reste actif après usage du curseur), « Lancer la mesure » (montée en régime pleine charge jusqu'à la zone rouge), cadrans du pupitre en `CanvasTexture` (régime, couple, eau, huile, échelles selon le moteur) et écran de courbe. Fumées et fuites visibles. Un moteur bloqué ou qui ne démarre pas s'arrête en panne : fiche « Refusé » avec ses pistes.
- **Fiche d'essai** : courbe mesurée et courbe constructeur en pointillés, puissance et couple maxi, rendement, symptômes constatés avec des pistes. Tampon « Validé » ou « Refusé ».
- **Sauvegarde** automatique (montage en cours, argent, moteurs validés, outils, teinte), **pause** (Échap, Tab), **réglages** (qualité d'image, ombres, volume, rotation de caméra, guide), écran des commandes.

## Touches (AZERTY, `event.code`)

| Action | Touche |
|---|---|
| Tourner autour du moteur | glisser (clic gauche) |
| Zoom | molette |
| Poser une pièce | clic sur un fantôme |
| Serrer, verser | maintenir le clic |
| Sens de la pièce | R |
| Retourner le moteur sur le pied | A / E (codes `KeyQ` / `KeyE`) |
| Vues prédéfinies | C |
| Guide | G |
| Démarreur (banc) | Espace (maintenir) |
| Accélérer / lâcher (banc) | Z / S (codes `KeyW` / `KeyS`), progressif : enfoncé en 1,5 s, relâché en 0,6 s |
| Pause | Échap ou Tab |

## Arborescence

```
index.html  style.css  README.md  CLAUDE.md  docs/PLAN.md  test/logic.mjs
src/main.js              jeu : scène, modes (titre, établi, atelier, banc, résultat), gestes, caméra, boucle
src/core/   save.js (sauvegarde banc-essai.v1 relue avec contrôle, outils TOOLS, teintes COVERS)  input.js  util.js
src/engines/ index.js (registre ROSTER, resolve(), angles d'allumage)  steps.js (étapes types)  l3.js l4.js l6.js v8.js v12.js w16.js
src/logic/  assembly.js (pose, dépose, serrage, distribution, fluides, guide)  faults.js (défauts -> effets)  dyno.js (courbe, banc pas à pas, verdict)
src/models/ parts.js (pièces modélisées par code, matières)  engine.js (cotes, emplacements, mouvement)  garage.js  bench.js (banc, pupitre, fumées)
src/audio/  engine-sound.js (son moteur calculé)  shop-sounds.js (sons d'atelier)
src/ui/     ui.js (écrans et HUD)
```

`src/logic` et `src/engines` n'importent jamais `three` : ils sont testés sans navigateur.

## Tester

- `node test/logic.mjs` (60 tests), à relancer après toute modification de `src/logic` ou `src/engines`. Les tests vérifient :
  - les comptes, la cylindrée et les explosions tous les 240° du 3 cylindres ; pour les 5 autres moteurs : cotes sourcées, explosions régulières, montage juste, guide suivi, chaque défaut ;
  - un V8 fictif à 2 bancs (explosions tous les 90°, monté juste et validé) : c'est la preuve que rien ne suppose un moteur en ligne ;
  - les ordres de serrage ;
  - le montage correct (démarre, aucun défaut, 75 ch ±3 %), le montage en suivant le guide à la lettre, le montage en série ;
  - le fait que seules les contraintes physiques bloquent ;
  - chaque défaut du tableau et son symptôme ; une seule erreur donne un seul défaut (sur chaque moteur) ; puis le démontage jusqu'à la pièce fautive suivi du remontage ;
  - la sauvegarde corrompue ou inconnue.
- Dans le navigateur, la console donne `__be`, l'objet du jeu. Exemples : `__be.g` (geste suivant du guide), `__be.st` (état du montage), `__be.placeAt(étape, i)`, `__be.toBench()`, `__be.measure()`.
- Vérifié le 2026-12-08 en Chrome sans fenêtre (CDP) :
  - les écrans titre, établi, atelier, pause, réglages, banc et résultat, avec `document.querySelector('.hk-card, .hk-foot, .hk-scrim, #hk-pause, #q-panel.on') === null` sur chacun ;
  - un vrai clic sur un fantôme pose la pièce ; un clic maintenu sur une vis serre (la caméra ne tourne pas) ;
  - le montage complet guidé, puis le banc : 75,0 ch à 6 200 tr/min, « Validé », prime et sauvegarde ;
  - le défaut « pas d'huile » : serrage au banc, « Refusé », retour à l'atelier, correction, puis « Validé » ;
  - l'audio : le contexte tourne, signal non nul pendant la mesure, nul 2,5 s après le verdict ;
  - un V8 fictif à 2 bancs construit en 3D depuis ses données (culasses inclinées à ±45°, courroie sur les 4 poulies, turbos) : aucune erreur ; les accessoires et les turbos se chevauchent encore ;
  - la reprise d'un montage en cours après rechargement de la page ;
  - environ 650 appels de dessin, ombres comprises, avec le moteur complet (maillages fixes fusionnés par matière, une seule lumière à ombres selon la zone) ;
  - aucune erreur en console.
- Vérifié le 2026-12-08 (corrections) en Chrome sans fenêtre, vrais événements souris et clavier : C fait bouger la caméra à l'atelier et au banc (l3, w16, six vues) ; au banc, moteur, cadrans et écran visibles hors du pupitre (l3, w16, 1536 × 864) ; un clic sur une vis cachée par un fantôme pose le fantôme sans serrer ; pause en plein serrage : 0 passe enregistrée ; centre du pignon et de la poulie : un cran (clic droit : retour) ; touche C et Espace après le curseur d'accélérateur ; distribution décalée : « Refusé » avec pistes ; à 1280 × 650, tous les boutons des écrans dans l'écran, aucun texte sous 14 px, voile complet, `.hk-card…` à `null`.
- **Pas vérifié** :
  - le son à l'oreille ;
  - les images/s sur la Radeon R7 M460 : le Chrome sans fenêtre affiche 60 images/s, ce qui n'est pas représentatif ; à mesurer avec `node .claude/fps-bench.mjs banc-essai bas,moyen,haut` une fois le jeu inscrit ;
  - la manette ;
  - l'affichage sur mobile.

## Fiche technique

### Moteur l3 (données `src/engines/l3.js`)

Type VW EA211 1.0 MPI (CHYB). Trois cylindres en ligne, 12 soupapes, deux arbres à cames en tête, courroie de distribution.

| Donnée | Valeur | Source |
|---|---|---|
| Puissance | 75 ch à 6 200 tr/min | sourcé (fiche EA211, Wikipédia) |
| Couple | 95 N·m (3 000 à 4 300 tr/min, pic placé à 3 500) | sourcé |
| Alésage × course | 74,5 × 76,4 mm, 999 cm³ | sourcé (calcul cohérent avec 999 cm³) |
| Ordre d'allumage | 1-2-3, manetons à 0/120/240° | plausible |
| Bielle, entraxe | 140,5 mm, 82 mm | plausible |
| Ralenti, zone rouge | 800, 6 500 tr/min | plausible |
| Huile | 3,4 à 4,0 L | plausible |
| Liquide | 5,0 L | plausible |
| Paliers | 30 N·m + 90°, du centre vers l'extérieur | plausible |
| Bielles | 30 N·m + 90° | plausible |
| Culasse | 40 N·m + 90° + 90°, spirale depuis le centre, 8 vis | plausible |
| Volant | 60 N·m + 90°, en croix | plausible |
| Autres | pompe à huile 10, carter 10, cames 10, tendeur 25, cache 10, admission 20, échappement 25, rampe 10, bougies 25, pompe à eau 10, démarreur 45, alternateur 23 N·m | plausible |
| Prime | 1 500 € | jeu |

### Défauts (déterministes, `src/logic/faults.js`)

| Défaut | Détection | Effet au banc |
|---|---|---|
| Distribution mal calée | repères ≠ 0 au moment de poser la courroie | le démarreur tourne, le moteur ne démarre pas |
| Chapeaux de paliers | ordre, passes ou couple faux | vilebrequin bloqué |
| Chapeaux de bielles | couple faux | claquement, puis casse au-delà de 60 % de la zone rouge en charge |
| Culasse (vis ou joint à l'envers) | ordre, passes, couple, sens du joint | fuite, fumée blanche, -15 %, surchauffe |
| Piston à l'envers | sens | tourne mal, -12 % |
| Segments | absents ou coupes alignées | fumée bleue, -18 % |
| Bougie ou bobine absente | par cylindre | cylindre mort : explosion absente du son, -1/n de puissance |
| Huile | sous le MIN | serrage après 6 s de marche |
| Liquide | sous 95 % ou non purgé | surchauffe, arrêt à 120 °C |
| Vis desserrées ailleurs | couple faux sur une autre pièce | suintement, -3 % par pièce |

La puissance mesurée vaut la puissance visée moins les pertes cumulées. Le moteur est validé si la mesure va jusqu'au bout, sans aucun symptôme, avec au moins 95 % de la puissance visée.

### Banc (`src/logic/dyno.js`)

- La courbe monte jusqu'au couple maxi, redescend jusqu'au régime de puissance maxi (la puissance y vaut la cible), puis chute jusqu'à la zone rouge.
- La mesure monte de 1 000 tr/min à la zone rouge à 650 tr/min/s, avec un point tous les 100 tr/min.
- Le démarreur entraîne le moteur à 220 tr/min ; le moteur part après 0,9 s.
- La température tend vers 90 °C, plus haut avec un défaut.

### Son (`src/audio/engine-sound.js`)

- Un tampon stéréo de 4 cycles de 720° est écrit : une impulsion d'échappement par explosion, aux angles réels, et rien pour un cylindre mort. Il tourne en boucle et sa vitesse de lecture suit le régime.
- Tout le timbre vient des données, jamais de l'identifiant : un collecteur par banc (timbre, retard, place gauche / droite : le rythme irrégulier d'un V8 croisé s'entend), cylindrée unitaire (impulsions plus graves), cylindrée totale (résonance d'échappement), nombre de cylindres (brillance), turbos (son amorti, sifflement, décharge au lâcher).
- Couches ajoutées : admission, distribution, démarreur, claquement de bielle.
- Sons d'atelier : pose, cliquet, clic de la clé, cran de distribution, huile versée, purge, tampon.

### Caméras

- Atelier : orbite autour du moteur (OrbitControls, distance de 0,35 à 4 m, pas de panoramique).
- La touche C fait défiler les vues trois-quarts, distribution, admission, dessus, échappement et dessous. Choisir une étape recadre doucement sur ses emplacements.
- La caméra rejoint chaque vue jusqu'au bout (cible et position) ; glisser ou zoomer reprend la main.
- Banc : vue plongeante de l'avant qui cadre ensemble le moteur, les cadrans et l'écran du pupitre dans la zone laissée libre par le HUD (calcul par itérations, `benchView`, valable pour tous les moteurs et toutes les tailles de fenêtre). C fait défiler les mêmes vues que l'atelier, cadrées à gauche du pupitre et jamais sous le sol ; la vue 0 redevient « banc et pupitre ».

### Sauvegarde

Clé `banc-essai.v1` : `{ money, done: [ids], current: { engine, state } | null, opt: { vol, sens, guide }, tools: [ids], cover: 'noir' | 'rouge' | 'bleu' | 'bronze' }`. L'état d'un montage est `{ engine, steps: { [id]: { parts: [ {o} | null ], tq: [[valeurs par passe] par vis], seq: [vis dans l'ordre de serrage] } }, timing: { crank, cam }, belt, oil, coolant, bled }`. Le fichier est relu avec contrôle : un moteur, une étape ou une valeur inconnus sont ignorés.

### Qualité graphique

`perf.js` est branché (`patch`) et `data-lod="1"` (atelier intérieur de quelques mètres). Les réglages passent par `Q` / `save()` / l'événement `gamesettings` de `assets/quality.js`. Aucune pièce de l'habillage commun du site n'est utilisée.

## Format des données d'un moteur

Un moteur est un fichier `src/engines/<id>.js` qui exporte un objet. Il faut ensuite l'importer dans `src/engines/index.js` et le mettre dans `data` de son entrée `ROSTER`. **Le format est figé** : géométrie, logique et son s'en déduisent.

```js
{
  id: 'l3', name: '3 cylindres 1,0 L', title, desc,
  layout: {
    bore, stroke, rod, pitch,                 // mètres ; pitch = entraxe des cylindres le long du vilebrequin
    banks: [{ angle, intake, offset? }],      // un banc = une culasse. angle : inclinaison autour de l'axe du vilebrequin
                                              // (degrés, 0 = vertical, + vers +z) ; intake : côté admission dans le repère du banc (+1 / -1) ;
                                              // offset : décalage en x des cylindres du banc (bielles côte à côte sur un maneton)
    pins: [{ x, phase }],                     // manetons : position le long du vilebrequin (m), calage (degrés)
    cyl: [{ bank, pin, angle?, dx? }],        // cylindre n° i+1 ; angle / dx : surcharges par cylindre (rangées décalées d'un VR / W)
    journals?: [x...],                        // tourillons ; sinon déduits (extrémités + entre manetons éloignés)
    valvesPerCyl, camsPerBank, timing: 'courroie' | 'chaine', turbos,
  },
  firing: [1, 2, 3],                          // ordre d'allumage (numéros de cylindres)
  idle, redline, power: { ch, rpm }, torque: { nm, rpm },
  oil: { min, max }, coolant: { liters }, reward,
  steps: standardSteps({ paliers: [nm(30), deg(90)], ... }, { turbos, timing }),  // ou une liste écrite à la main
}
```

- **Angles d'allumage** : ils ne s'écrivent pas, ils sont calculés. PMH = angle du cylindre - calage du maneton (mod 360). Entre PMH et PMH+360, on garde celui qui rapproche l'intervalle de 720/n en suivant l'ordre d'allumage. Pour un moteur à allumage régulier, vérifier que `resolve(data).fire` donne des intervalles égaux (test du V8 fictif dans `test/logic.mjs`).
- **Une étape** :
  ```js
  { id, name, part, qty, needs, before?, series?, optional?, orient?, bolts?, fault, hint, timing?, fluid? }
  ```
  - `part` : clé de `FACTORY` (`src/models/parts.js`).
  - `qty` : un nombre ou `'cyl' | 'pin' | 'journal' | 'bank' | 'valve' | 'cam' | 'cylBank'`.
  - `needs` : étapes qui doivent être complètes (support physique seulement).
  - `before` : étapes qui doivent être encore vides (les segments avant les pistons).
  - `orient` : `{ choices: [...], good }`.
  - `bolts` : `{ per, passes: [{ nm } | { deg }], order: null | 'centre' | 'spirale' | 'croix' }`. `per` est un nombre ou `'headBolts' | 'cylBank'`. Une vis j de la pièce i a l'index i × per + j.
  - `fault` : `{ bolts, orient, missing, timing, fluid }`, avec pour valeurs les clés de `FAULTS`.
- **Géométrie** : `dims(E)` dans `src/models/engine.js` déduit tout des données.
  - Chaque banc est un groupe tourné de `angle` autour de X. Les pièces de culasse (joint, culasse, cames, cache, collecteurs, rampe) sont créées une fois par banc, les pistons une fois par cylindre.
  - Le vilebrequin et les flasques à contrepoids se construisent à partir de `pins` ; les bossages des cames se calent sur les angles d'allumage.
  - Les vis de culasse vont sur deux rangées : rangée 0 côté -z, puis rangée 1, colonnes de l'avant vers l'arrière.
  - Pour un V ou un W, il restera à vérifier la place des accessoires et du turbo (`dims().acc`, `slot('turbo')`). Ils sont calculés depuis le banc 0.
- **Turbos** : `standardSteps(..., { turbos: n })` ajoute l'étape `turbos` (n pièces, 4 vis) ; le couple se passe par la clé `turbos`.

## État

- 2026-12-08 : six moteurs jouables, panneau à outils. Le jeu n'est pas inscrit dans le site et n'est pas publié.
- Laissé de côté :
  - la manette ;
  - une vraie vue en coupe.

### 3D (corrections du 2026-12-08)

- V et W : jauge d’huile au fond du V, côté volant.
- Banc : berceau réglé selon le moteur ; cadrans tournés vers le joueur.
- Pignon et poulie de distribution pleins (cibles cliquables au centre).

### Serrage à deux outils

1. Cliquet (approche) : maintenir le clic, il s’arrête seul à 70 % du couple (première passe seulement).
2. Clé dynamométrique : recliquer et maintenir, elle s’arrête seule au couple.

Une vis laissée à l’approche, ou relâchée avant le couple, reste « non serrée » et devient un défaut au banc.

### Serrage à deux outils

1. Cliquet (approche) : maintenir le clic, il s’arrête seul à 70 % du couple (première passe seulement).
2. Clé dynamométrique : recliquer et maintenir, elle s’arrête seule au couple.

Une vis laissée à l’approche, ou relâchée avant le couple, reste « non serrée » et devient un défaut au banc.


## Interface (2026-12-11)
Thème sombre et calme (bloc daté à la fin de la feuille de style).
