# Revue UI / UX d'Arden — 2 décembre 2026

> **État : tout est traité** (2 décembre 2026, même jour). Les points ci-dessous restent comme trace de la revue.
> Deux ajouts demandent un passage dans Xcode : les rappels, le résumé PDF et l'écriture du widget passent par de
> nouvelles méthodes du module natif (`HealthSyncPlugin.swift`, à compiler et tester) ; le widget lui-même demande
> de créer sa cible une fois ([WIDGET.md](WIDGET.md)). Choix faits en route : pour le mode sans montre, les pages
> Dépense, Énergie et Sommeil disent ce qui marche déjà et proposent Apple Santé (l'iPhone compte les pas), sans
> changer la barre d'onglets ; les mensurations restent une liste par date (plus de tableau), modifiable ligne par ligne.

**Méthode.** J'ai ouvert l'appli dans un navigateur réglé comme un iPhone (393 × 852) : premier lancement, mode
« sans montre », données de démo le matin, le soir et la nuit, thème clair et sombre, texte agrandi (`?dt=1.35`),
iPhone SE (375 × 667) et ordinateur (1366 × 900). J'ai fait environ 90 captures. J'ai aussi lu le code
pour l'accessibilité (arbre VoiceOver, taille des zones à toucher, contrastes calculés).

Les points sont classés par impact. Chacun dit **où**, **ce qui gêne**, **et quoi faire**.

---

## Ce qui marche déjà très bien

- **Une identité propre et tenue de bout en bout** : l'ivoire chaud, la nuit bleutée, le ciel qui suit l'heure, les
  jauges en arc de 270°, la frise en mini-barres, les icônes à traits ronds. Ça ne ressemble à aucune appli concurrente.
- **La voix** : tutoiement, phrases courtes, jamais culpabilisante. Les états vides sont bien écrits (« Pas encore de
  nuits », « Ta journée commence ici ») et proposent toujours une action.
- **Chaque carte commence par sa conclusion** et l'analyse experte reste repliée : la règle est respectée presque partout.
- **La feuille Repas** est excellente : repas en segments avec leurs kcal, recherche, scan, « Ajout rapide »,
  « Habituels » selon le moment de la journée, ajout en un toucher.
- **Les suppressions proposent « Annuler »** (dossier, mensurations, favoris, séances, aliments) au lieu d'une alerte.
- **La frise de la semaine est bien lue par VoiceOver** (« lundi 30 novembre : Dépense 45 · Énergie 78 % · Sommeil 95 »).
- **L'âge de forme** est bien cadré : fourchette, confiance, ce qui joue et le poids de chaque repère.
- **Le mode sombre** est soigné : jauges plus lumineuses, étoiles, pas de gris d'iOS.

---

## Priorité 1 — à revoir (impact fort)

### 1. Le Résumé dit plusieurs fois la même chose
- **Où :** la carte du plan, sous les jauges.
- **Ce qui gêne :** le matin, la ligne 1 dit « Ta dépense (71) est dans ta zone », puis la ligne 2 « Dépense 71 : tu es
  dans ta zone (60–85) ». La célébration « Dans ta zone » l'avait déjà dit juste avant. Le soir, la ligne 1 dit « Au lit
  vers 23:15, dans 45 min… », la ligne 3 dit « Ce soir : 7 h 55 de sommeil, au lit vers 23:15 », et la carte « Au lit dans
  45 min » le redit juste en dessous. Depuis que la phrase du jour est passée dans le plan, elle double l'une des lignes.
- **Quoi faire :** dédoublonner. Si la phrase du jour parle déjà d'une jauge, cette ligne disparaît du plan. Ou bien la
  phrase redevient un chapeau sous le titre, et le plan ne garde que des actions (« quoi faire »), sans constat.

### 2. Le bouton « Faire mon check-in » apparaît deux fois sur le Résumé
- **Où :** dans le plan, puis dans la carte « Comment tu te sens ? » en bas.
- **Quoi faire :** une seule action principale par écran (c'est la règle du README). Garder celle du plan et faire de la
  carte du bas un simple rappel, ou bien la masquer tant que l'action principale est le check-in.

### 3. Le moniteur de santé prend beaucoup de place pour dire « tout va bien »
- **Où :** Résumé, juste après le plan : 5 grandes tuiles, sur 3 rangées. La 5ᵉ (Température) reste seule sur sa rangée.
- **Ce qui gêne :** environ 420 px, presque un écran d'iPhone SE, pour un message sans action. La nutrition, mise en avant
  d'après les consignes, arrive très bas.
- **Quoi faire :** reprendre la version ordinateur, qui est déjà la bonne : une ligne « Tous tes signes vitaux sont dans
  ta normale » avec 5 à 7 points verts. On ne déplie les tuiles que si une mesure sort de la normale, et seulement celle-là.
  Si les tuiles restent, en faire 4 ou 6 pour éviter la tuile seule.

### 4. VoiceOver ne lit pas la valeur des jauges
- **Où :** `gauge()` / `gaugeSVG()` dans `src/graphiques.js`. Le chiffre est dans un SVG `aria-hidden`.
- **Constat :** l'arbre d'accessibilité donne `button "Dépense vise 60–85"`, `button "Énergie Élevée"`, `button "Sommeil 7 h 14"` :
  le score lui-même (71, 83 %, 99) n'est jamais lu.
- **Quoi faire :** poser sur le bouton `aria-label="Dépense : 71 sur 100, dans ta zone"` (idem pour Énergie en % et
  Sommeil). Les graphiques (`.fig`) n'ont pas non plus d'alternative textuelle : ajouter `role="img"` et un `aria-label`
  qui reprend la conclusion de la carte (`.vd`).
- **Autre point :** la tuile Hydratation est un `role="button"` qui contient des boutons (+25 cl, +50 cl). VoiceOver gère
  mal un bouton dans un bouton : faire de la tuile un conteneur et mettre le lien « voir le détail » sur le titre.

### 5. Plusieurs zones à toucher sont trop petites
Apple demande au moins 44 × 44 pt. Mesures relevées sur le Résumé :

| Élément | Taille |
| --- | --- |
| « ? » du mini-lexique (`.glq`) | **11 × 11 px** |
| « Non merci » (× de la carte séance de la montre) | 28 × 28 px |
| Boutons × (`.x`) : dossier, favoris, mensurations | 32 × 32 px |
| Capsules « Détails › » (`.sechl`) | 79 × 27 px |
| `.btn.small` (« + Déjeuner », « +25 cl », « Comme hier »…) | 32 à 34 px de haut |

- **Quoi faire :** agrandir la zone sensible sans changer le dessin (un `::after` en `inset:-10px`, ou du padding
  compensé par une marge négative). Le « ? » est le plus urgent : on le rate presque toujours au doigt.

### 6. Des couleurs de section servent de texte et manquent de contraste
Rapport de contraste sur une carte claire (`--panel`). Le seuil AA est de 4,5:1 pour le petit texte :

| Couleur | Exemple à l'écran | Rapport |
| --- | --- | --- |
| `--str` ambre | « Stress estimé » | **2,2:1** |
| `--nut` vert | « Nutrition » (tuile) | 2,9:1 |
| `--rec` turquoise | valeurs Énergie | 2,9:1 |
| `--wat` bleu ciel | « Hydratation » | 3,3:1 |
| `--ok` vert | « Normal », « Dans ta normale » | 3,4:1 |
| `--eff` corail | « 1 633 dépensées », « 70 dépense » | 3,4:1 |

- **Quoi faire :** garder ces couleurs pour les arcs, les pastilles et les barres. Pour le texte en thème clair, ajouter des
  variantes plus foncées (`--ok-ink`, `--nut-ink`, …), par exemple `color-mix(in oklab, var(--nut) 70%, black)`. Le
  sombre passe déjà.

### 7. Trois façons différentes de revenir en arrière
- **Nutrition :** bouton rond « ‹ » dans la barre du haut, à côté de la date.
- **Tendances :** capsule grise « ‹ Sommeil » dans le contenu, sans barre de date.
- **Sous-pages de Plus :** capsule grise « ‹ Plus ».
- **Quoi faire :** un seul geste, celui d'iOS : un chevron rond en haut à gauche, toujours au même endroit, avec le nom de
  la page d'origine en accessibilité. Le glissement depuis le bord gauche doit faire la même chose partout.

### 8. Trop d'interruptions au lancement
- **Ce qui gêne :** à l'ouverture, on enchaîne le briefing du matin, puis la célébration plein écran « Dans ta zone », puis
  un toast. La célébration n'a aucun bouton : on ne devine pas qu'il faut toucher l'écran.
- **Quoi faire :** une seule chose à la fois, et au plus une fenêtre par ouverture. La célébration peut s'intégrer au
  briefing, ou devenir une animation de la jauge (l'arc qui brille, une petite vibration) sans recouvrir l'écran. Si elle
  reste plein écran : un « Continuer » visible, et une fermeture toute seule après 2 à 3 s.

### 9. Sans montre, 3 onglets sur 4 sont vides
- **Où :** parcours « Pas de montre ? Commence sans ». Dépense, Énergie et Sommeil n'affichent qu'un état vide avec
  « Importer Apple Santé » et « Essayer avec la démo ».
- **Ce qui gêne :** la barre d'onglets promet trois écrans qui ne serviront jamais à cette personne. Et « Essayer avec la
  démo » ne colle pas avec le choix « sans montre » qu'elle vient de faire.
- **Quoi faire :** l'iPhone seul compte les pas, la distance et les étages, et l'app Santé peut garder des horaires de
  sommeil. Proposer « Connecter Apple Santé » pour l'activité de l'iPhone, même sans montre. Dans Dépense, montrer les
  séances notées et les pas plutôt qu'un mur vide. Sinon, adapter la barre d'onglets à ce mode (Résumé · Nutrition ·
  Tendances · Plus).

---

## Priorité 2 — cohérence d'ensemble

1. **Trois styles de titres de carte.** Pastille et grand titre (Nutrition, Chronologie, Moniteur), petit sur-titre
   (« Ta semaine », « Ton poids »), ou titre gras sans pastille (« Comment tu te sens ? », « Ce qui joue »). En choisir deux
   au plus : un pour les sections, un pour les cartes.
2. **Libellés en capitales par endroits.** On voit « FC MOYENNE », « D'ENTRAÎNEMENT », « MOYENNE 7 J AU 01/12 »,
   « 4 SEMAINES (-0,2 KG/SEM.) », « SDNN, MOYENNE DES 7 DERNIÈRES NUITS », mais ailleurs « Moyenne · jours complets ». Passer
   tout en minuscules (iOS 26 l'a fait aussi) : c'est plus lisible et ça évite « KG ».
3. **« Ta semaine » désigne trois choses différentes.** Une carte du Résumé (7 jours glissants, vers Tendances), une carte
   de Nutrition (semaine calendaire, lundi → dimanche), et le haut de Tendances (« du 25/11 au 01/12 », qui commence un
   mercredi). La frise du haut, elle, va du lundi au dimanche. Choisir une seule définition, ou des noms distincts
   (« 7 derniers jours » / « Cette semaine »).
4. **Unités de l'eau :** « 2 500 ml » dans Réglages, « 0,5 / 2,5 L » et « +25 cl » ailleurs. Tout en L pour le total, en cl
   pour les ajouts.
5. **Signe moins :** « −1 223 » (vrai signe moins) à côté de « -0,8 kg », « -0,1 °C » et « (-0,3) » (trait d'union). Passer
   partout par le formateur qui met `−`.
6. **Température :** le Résumé met en avant 36,15 °C, la page Énergie −0,1 °C. Apple ne mesure qu'un écart au poignet : mettre
   l'écart en avant partout, la valeur en petit.
7. **Deux « Énergie ».** Le check-in demande ton « Énergie » ressentie (en vert), à côté du score Énergie (turquoise).
   Renommer le cadran du check-in (« Forme ressentie », « Vitalité ») pour ne pas mélanger ressenti et score.
8. **Le sommeil visé change de nom** : « Heures de sommeil visées » à l'accueil, « Sommeil de base » dans Réglages.
9. **Deux heures de coucher :** « au lit vers 23:15 » (lede, plan) puis « endors-toi vers 23:30 » (encart). C'est juste,
   mais sans explication on croit à une contradiction : « Au lit à 23:15 pour dormir vers 23:30 ».
10. **Trop de boutons graphite.** Le graphite est réservé à l'action principale. Or Nutrition a quatre « + » noirs (un par
    repas), et le Résumé enchaîne « Faire mon check-in », « Noter mes exercices » et encore « Faire mon check-in ». Mettre
    les « + » de repas en gris (`--field`), et ne garder qu'un graphite par écran.
11. **L'eau ne s'ajoute pas pareil partout** : « +25 cl / +50 cl » sur le Résumé, « − / +25 cl » dans Nutrition. Mettre les
    mêmes boutons, avec « − » en plus dans Nutrition.
12. **Ordre des listes :** le journal d'entraînement va du plus récent au plus ancien, les 14 dernières nuits du plus
    ancien au plus récent. Garder un seul sens, ou bien signaler clairement « aujourd'hui » en bas de la liste des nuits.
13. **Les liens n'ont pas un seul style.** « Détails › » en capsule grise, « Voir les tendances › » en texte violet,
    « Voir le détail › » en capsule, « plus » en texte graphite. Choisir la capsule pour aller vers une page, le texte pour
    déplier sur place.
14. **La troncature « plus » coupe les mots** : « La VFC vari plus », « (zone verte : moyenne ± 1,5 éc plus », « pas des
    prem plus ». Le fondu de 30 px est trop court (`.mkr p.more::after`, `.panel>p.mute.small`). Allonger le fondu et ajouter
    « … » avant « plus », ou utiliser un vrai « Lire la suite ».
15. **Le « ? » du lexique part seul à la ligne** (« Baisse de FC nocturne / ? », « Fréquence respiratoire / ? »,
    « Saturation en oxygène / ? »). Le coller au dernier mot avec une espace insécable, ou le faire flotter à droite.
16. **Mensurations n'ouvre pas une feuille.** Depuis Noter, toutes les entrées ouvrent une feuille ou une alerte, sauf
    Mensurations : on part vers Tendances, avec un formulaire déplié dans la page (et l'onglet Résumé reste allumé). En
    faire une feuille, avec les dernières valeurs en indication.
17. **Les noms changent entre la tuile et sa page** : la tuile « Activité » ouvre une page « Pas ».

---

## Priorité 3 — écran par écran

### Accueil (premier lancement)
- Pas de retour en arrière entre les étapes 2 et 3 : ajouter « ‹ » ou le glissement, et rendre les points touchables.
- Les objectifs n'ont pas d'état choisi clair tant qu'on n'a pas touché, et on ne peut en choisir qu'un. Dire « Choisis-en
  un » ou permettre deux objectifs.
- « Perdre du poids » ne demande ni le poids actuel ni le poids visé, alors que la carte « Ton poids » et le calcul des
  calories en ont besoin. Proposer ces deux champs dès que cet objectif est choisi.
- Écran 3 : dans l'appli iOS, montrer avant la demande d'autorisation d'Apple Santé ce qui sera lu et pourquoi, en une
  phrase (la demande système est plus souvent acceptée avec ce contexte).

### Résumé
- **Carte Nutrition :** « Bilan −1 223 kcal pour l'instant · 759 de base, 874 actives » est trop technique pour le Résumé.
  Garder « Il te reste 2 190 kcal » et mettre le détail dans la page. Les barres Protéines, Mangé et Dépensé sont sur des
  échelles différentes, mais rangées comme si elles se comparaient.
- **Sans profil :** « Renseigne ton profil pour voir ta dépense » n'est pas un lien. En faire un bouton qui ouvre Réglages →
  Profil.
- **Graphique « Ta journée » :** la légende montre « Stress estimé » même quand il n'y a pas de courbe de stress.
- **Titre vide** « Ta journée commence ici » : sur iPhone 15, « ici » passe seul à la ligne. Raccourcir, ou mettre
  `text-wrap: balance` sur les grands titres.
- **La capsule cœur avec un point** (synchro Apple Santé) ne dit pas ce que veut dire le point. Mettre un libellé VoiceOver
  explicite et, au toucher, « Synchronisé il y a 3 min ».

### Dépense
- La phrase du haut (« Dépense de 71, dans ta zone conseillée (60–85). Bien joué. ») est répétée sous la jauge (« zone
  conseillée 60–85 selon ton énergie »). Sous la jauge, n'en garder que « selon ton énergie ».
- « Z1 récupération » passe sur deux lignes : élargir la colonne des libellés (en `rem`), ou écrire « Z1 » avec le nom en dessous.
- Les tuiles « D'ENTRAÎNEMENT 49 min » / « ACTIVES 874 kcal » : un libellé qui commence par « D' » se lit mal. Écrire
  « Entraînement » et « Calories actives ».
- **« 16 dernières semaines » :** la grille n'a ni jours ni mois sur les axes, et la phrase parle des « 28 derniers jours ».
  Ajouter L/M/M… à gauche et le nom des mois en haut, et accorder la phrase avec le titre.
- **Volume muscu :** 7 lignes à « 0 série » alourdissent la carte. Replier les groupes à zéro (« Rien encore : pectoraux,
  épaules… » le dit déjà).

### Énergie
- Le moniteur de santé apparaît deux fois, en deux dessins : tuiles avec mini-arc sur le Résumé, réglettes ici. Garder un
  seul dessin (les réglettes sont plus claires) et faire du Résumé un simple résumé (voir P1-3).
- « Dans ta normale » est répété 6 fois en pastille verte. Quand tout est normal, le dire une fois en tête et ne mettre une
  pastille que sur ce qui sort de la normale.
- « SDNN, MOYENNE DES 7 DERNIÈRES NUITS » dans une carte qui n'est pas pour experts : écrire « Ta VFC, moyenne sur 7 nuits »
  et laisser SDNN dans le lexique.
- Courbe de VFC : la rangée de points de couleur (alcool, écrans, caféine…) est très fine et dense. Grossir les points ou
  regrouper par jour.

### Sommeil
- Hypnogramme : on mélange « REM » sur l'axe et « Paradoxal (REM) » dans la légende. Mettre « Paradoxal » partout.
- La courbe FC et VFC a deux axes (144/43 à gauche, 72/45 à droite) sans unités. Écrire « bpm » et « ms », ou séparer les
  deux courbes.
- 14 dernières nuits : le petit trait vertical dans chaque barre (le besoin ?) n'est pas dans la légende, et la ligne grisée
  du 26/11 n'a pas d'explication.
- L'heure de réveil (« te lever à 07:25 ») vient d'une moyenne. Ajouter un réglage « Heure de lever » pour ceux qui ont un
  réveil fixe.

### Nutrition
- La carte « Ta semaine » fait une moyenne qui compte aujourd'hui, alors que la journée n'est pas finie (« Moyenne : 875 kcal
  par jour noté », tiré vers le bas par les 410 kcal du jour). N'y mettre que les jours terminés.
- La carte eau mélange l'eau, les compléments (« Whey », « ✓ Créatine », sans titre) et le poids du matin. Donner un
  sous-titre à chaque bloc, ou les séparer.
- « 1 633 dépensées » en corail sous l'arc ressemble à une alerte. Le mettre en gris, avec juste la flamme en couleur.

### Tendances
- **Mensurations :** le tableau qui défile de côté, avec un × sur chaque ligne, est peu lisible sur iPhone (la colonne Cuisse
  est coupée) et on peut supprimer une ligne par erreur. Mettre une courbe par mesure, ou une liste par date. La suppression
  doit passer par une feuille de modification. On ne peut pas modifier une mesure, seulement la supprimer.
- **Poids :** « OBJECTIF 75 KG AU RYTHME ACTUEL / 10/01 » est obscur. Écrire « Tu atteindrais 75 kg vers le 10 janvier ».
- La jauge Dépense de la semaine (40, sous la zone 60–85) à côté de « Semaine solide » brouille le message : la zone
  s'applique à une journée d'effort, pas à une moyenne qui compte les jours de repos. Afficher une autre mesure, ou
  expliquer.

### Plus, Réglages, Dossier médical
- **Réglages :** le titre « Musculation » colle à la note de bas de la section Nutrition, sans espace au-dessus.
- **Réglages :** les cases « Répétitions visées 8 à 12 » ont un fond gris, contrairement aux autres valeurs alignées à droite.
- **Réglages, à ajouter :** « Rappels » (voir plus bas), « Aide / Comment Arden calcule », « Revoir la présentation »,
  « Nous écrire », et la version à un endroit visible (elle est aujourd'hui cachée dans Sauvegarde).
- **Dossier :** toute une carte « Ajouter au dossier » pour un seul bouton. Mettre un « + » dans le titre de la page.
- **Dossier :** on ne peut pas modifier une entrée, seulement la supprimer avec le ×. Toucher une ligne devrait l'ouvrir.
- **Dossier :** les « rappels » ne sont visibles que dans l'appli. Voir les notifications plus bas, et « Ajouter au
  calendrier » pour les rendez-vous.

### Feuilles Noter
- **Check-in :** les quatre cadrans affichent « – » et « touche ou tourne » sans dire ce que vaut chaque cran. Mettre un mot
  sous la valeur (« bof », « bien », « top » ; « aucune », « légères »…). « Courbatures » et « Stress » sont teintés de rouge
  avant même d'avoir répondu : rester neutre tant que rien n'est choisi.
- **Poids :** l'alerte demande de retaper le poids, la dernière pesée n'étant qu'une indication grisée. Pré-remplir avec la
  dernière pesée et ajouter des boutons −/+ 0,1 kg : la plupart des pesées changent de quelques centaines de grammes.
- **Séance :** c'est clair. Il manque juste un repère sur la « progression suggérée » (« +2,5 kg au développé couché »).

### Grand texte (Dynamic Type à 1,35)
- Dans la tuile Température du moniteur, le libellé passe sous le mini-arc (« Températur|e ») et « °C » part seul à la
  ligne (« Normal · -0,1 / °C »). Il faut que le mini-arc se place sous le libellé, ou disparaisse, aux grandes tailles.

### Ordinateur
- La colonne de gauche du Résumé finit tôt, ce qui laisse un grand vide sous les jauges. Les tuiles de droite ont des
  hauteurs inégales (« FC au repos » et « Stress estimé » passent sur deux lignes).

---

## À compléter (ce qui manque pour une appli de santé sur iPhone)

1. **Rappels et notifications** (le manque le plus gênant aujourd'hui) : aucune notification n'existe, alors que le dossier
   parle de « rappels », que le sommeil calcule une heure de coucher et que le check-in compte sur l'habitude. Proposer des
   notifications locales, désactivées par défaut et une par une : « Au lit dans 30 min », « Ton check-in du soir », « Rappel
   vaccin dans 7 jours », « Pesée du lundi ». Rester dans la voix d'Arden : jamais de « Tu n'as pas… ».
   (`@capacitor/local-notifications`, à ajouter aussi dans `healthkit-mock.js` pour le simulateur.)
2. **Widgets iOS** (écran d'accueil et écran verrouillé) : les trois jauges en arc sont faites pour ça. C'est la meilleure
   vitrine de l'identité d'Arden, et une raison d'ouvrir l'appli chaque jour. Il faut une extension WidgetKit en Swift, à
   tester dans Xcode.
3. **Modifier, pas seulement supprimer :** entrées du dossier médical, mensurations.
4. **Repas composés / recettes et aliment perso :** enregistrer « Mon bol du matin » (plusieurs aliments) et le rajouter en
   un toucher. « Comme hier » le fait en partie, mais pas d'un jour sur l'autre.
5. **Export pour le médecin :** une page PDF (dossier, tendances sur 3 mois, FC au repos, sommeil, poids), qui va bien avec
   « Dossier médical ».
6. **Accueil :** retour en arrière, poids et poids visé pour « Perdre du poids », explication avant la demande Apple Santé.
7. **Heure de lever** réglable (Réglages → Objectifs du jour).
8. **Aide :** « Comment Arden calcule mes scores » en une page simple, reliée depuis les « Pourquoi ? ». Ça rassure et ça
   aide pour la validation App Store (le côté santé).
9. **Mode sans montre** digne de ce nom (voir P1-9).

---

## Ordre conseillé

1. Les corrections rapides et sûres : aria-label des jauges, zones à toucher, contrastes du texte, troncature « plus »,
   « ? » orphelin, unités et signe moins, espace dans Réglages, légendes manquantes.
2. Alléger le Résumé : dédoublonner le plan, un seul check-in, moniteur compact quand tout va bien, une seule fenêtre au
   lancement.
3. Harmoniser : un seul retour, deux styles de titre de carte, pas de capitales, une seule définition de la semaine,
   Mensurations en feuille.
4. Les ajouts : notifications, puis modification des entrées, accueil complété, mode sans montre, widgets.
