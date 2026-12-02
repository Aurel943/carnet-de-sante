# Consignes pour Claude

## Git : toujours fusionner et pousser

Après chaque modification, sans attendre qu'on le demande :

1. vérifier (`npm run lint`, `npm run build`, et les tests de parcours si l'interface a changé) ;
   pour un petit changement, seulement la partie concernée (`PARCOURS=jour npm run parcours` ; parties : jour, texte,
   gestes, repas, seance, objectif) ; le parcours complet (`npm run parcours`, une dizaine de minutes) pour un
   changement large ou qui touche plusieurs écrans ;
2. committer ;
3. fusionner dans `main` (les branches de travail éventuelles y sont fusionnées) ;
4. pousser `main` sur GitHub (`git push origin main`), ce qui met aussi le site à jour.

Le propriétaire suit l'avancement sur https://github.com/Aurel943/carnet-de-sante et sur le site
https://aurel943.github.io/carnet-de-sante/ : rien ne doit rester seulement en local.

## Projet

- Appli web sans framework (Vite), en français, emballée pour iOS avec Capacitor (`ios/`).
- Design : langage visuel d'Apple (iOS 26) défini dans `src/styles.css`, avec une identité propre :
  pas de boutons ni de liens en bleu système. Actions principales en capsules graphite (`--tint`),
  secondaires en capsules grises (`--field`), icônes d'onglets aux couleurs de chaque section.
- Âme d'Arden (« ardeur », l'arc comme la courbe du jour) : fond ivoire chaud le jour (`#f4f1eb`) et nuit
  bleutée en sombre (`#0b0d12`), jamais le gris d'iOS ; police SF Pro Display (`--serif`, la police des titres d'iOS ; Inter hors appareils Apple) pour ce qui parle
  (grands titres, titre du jour, titres de cartes), SF Pro pour l'interface, SF Pro Rounded pour les
  chiffres ; ciel vivant (`#sky`) derrière les grands titres, qui suit l'heure et l'état du jour ;
  puces et icônes tirées de l'arc (bouts ronds, point-curseur au bout).
- Icônes : une bibliothèque dessinée pour Arden (`src/icones.js`, traits arrondis comme l'arc, jamais les SF Symbols). Une mesure garde
  la même icône partout (tuiles, moniteur, titres, fiches, repères des courbes). Les titres de cartes reçoivent leur pastille tout seuls
  (`icFor()`, d'après le titre) : toute nouvelle carte ou mesure s'y ajoute. États en symboles (`stIco` : coche, trait, flèches,
  attention), explications en puces (`bul()` : ✓ ce qui va bien, ↓ ce qui tire vers le bas, → le conseil, « Pourquoi ? » à déplier),
  repères des jours sous les courbes (`marks: dayMarks(...)` : étiquettes du check-in, séances, nuits courtes). Le texte reste toujours.
  Aliments : vignette `thumb()` partout où un aliment est listé (photo du produit scanné ; produit scanné sans photo :
  l'arc du rafraîchissement, `public/produit-sans-photo.png`, régénéré par `npm run icones` ; aliment courant : icône de
  famille `f_…` choisie par `foodFam()` dans `src/foods.js`) ; un nouveau mot d'aliment courant s'ajoute à `FAM`.
- Ce qui défile de côté (`.seg`, `.scroll`, `#favs`, `.chips.scr`) reçoit tout seul un fondu sur le bord où il reste
  quelque chose à voir (classes `ef-l` / `ef-r` posées par `main.js`) : utiliser ces classes pour tout nouveau menu
  horizontal plutôt que de laisser des catégories coupées sans indice. Un `.seg` qui déborde (classe `ovf`) devient une
  rangée de pastilles qui va jusqu'au bord de la carte : un segment à capsule commune ne défile jamais.
- Voix : tutoiement, phrases courtes, jamais culpabilisantes. Le Résumé répond dans l'ordre à « comment
  je vais » (titre du jour), « que faire » (jauges + plan), « que noter » (une action principale).
  Chaque carte commence par sa conclusion (`<p class="vd">`) ; les cartes pour experts portent la classe
  `adv` et restent repliées derrière « Analyse détaillée ».
- Dynamic Type : toutes les tailles de texte sont en `rem` (jamais en px), pour suivre la taille choisie
  dans les Réglages d'iOS (lue par `dynType()` dans `src/main.js`). Restent en px, comme dans les applis
  d'Apple : texte des SVG (jauges, graphiques), barre d'onglets, frise de la semaine. Les colonnes de
  libellés sont en `rem` aussi. `?dt=1.35` force une taille (simulateur, `npm run parcours`).
- Mouvement : les écrans glissent (View Transitions, `vt()` dans `src/main.js`), une jauge touchée
  s'agrandit jusqu'à sa page, les chiffres des jauges défilent ; gestes : glisser pour changer de jour,
  tirer pour synchroniser (appli iOS), tic haptique en parcourant un graphique. Ressorts à l'appui
  (`cubic-bezier(.25,1.6,.4,1)`). Tout s'arrête avec « Réduire les animations » ; les captures App Store
  sont faites dans ce mode pour montrer les valeurs finales.
- Barre d'onglets sur iPhone, dans l'ordre des jauges : Résumé · Dépense · Énergie · Sommeil · Plus (+ le bouton
  Noter). Nutrition et Tendances n'ont pas d'onglet : elles s'ouvrent depuis le Résumé (carte Nutrition, carte
  « Tes 7 derniers jours ») ou depuis Plus, l'onglet d'origine reste allumé et « ‹ » y ramène. La nutrition reste mise en avant
  (carte sur le Résumé juste après le moniteur de santé, « Repas » en premier dans Noter).
- Noter (bouton +) : quatre gestes du quotidien en tuiles (Repas, Séance, Check-in, Poids), puis « Plus rarement »
  en liste (Mensurations, Rendez-vous médical). N'y ajouter que ce qui n'existe nulle part ailleurs : pas de doublon
  avec les pages (scan dans Repas, eau dans Hydratation, synchro dans la capsule Santé, respiration sur Énergie).
  Tout ce qui se note s'ouvre en feuille (`openSheet`), y compris Mensurations (`openMeas()`) et le dossier médical
  (`openMed()`) ; une entrée notée se modifie en touchant sa ligne (la suppression est dans la feuille, avec « Annuler »).
- Retour : un seul geste partout, le bouton rond en haut à gauche (`#abback` sur Nutrition, `#dback` sur Tendances,
  `#subback` dans Plus), jamais une capsule « ‹ Page » dans le contenu.
- Résumé sans redite : la phrase du jour indique la jauge dont elle parle (`k` de `dayStory`) et `planFor()` retire
  sa ligne du plan ; une seule action principale par écran (la carte check-in se cache tant que le plan la propose) ;
  le moniteur montre en grande tuile ce qui sort de la normale, le reste en pastilles cochées ; une seule fenêtre à
  l'ouverture (`briefDue()` : pas de célébration pendant le briefing).
- Accessibilité : les jauges portent leur valeur en `aria-label` (`gauge()`), les graphiques se lisent par la phrase
  `.vd` de leur carte (`setFig`), zones à toucher d'au moins 44 pt (`::before`/`::after` agrandis, sans changer le
  dessin), texte coloré assez contrasté en clair (couleur de section foncée par `color-mix`, ex. `--ok-t`). Un « ? »
  du lexique reste collé à son mot (`.glw`). Nombres : toujours `fx` / `f2` / `r0` (vrai signe moins, jamais « -0 »),
  eau en litres (réglage) et en cl (ajouts).
- Check-in : humeur, vitalité (jamais « énergie », réservé au score), stress, courbatures ; cadrans neutres tant que
  rien n'est choisi.
- Ne pas supposer que tout le monde fait de la muscu ou vise des protéines : `trackMu()` / `trackProt()` (objectif
  choisi à l'accueil ou dans Réglages, interrupteurs) décident ; classes `mu-only` / `prot-only` pour masquer, et tout
  nouveau contenu sur la muscu ou les protéines doit en tenir compte. L'objectif pose aussi `goal-<objectif>` sur la
  racine pour mettre en avant ce qui compte (cartes « Ta nuit » et « Ton poids », zones cardiaques dépliées…).
- Mini-lexique : tout nouveau terme technique visible s'ajoute à `GLOSS` (`src/glossaire.js`), avec une phrase simple ;
  le « ? » se pose tout seul sur titres, libellés, légendes et en-têtes de tableau.
- Séance notée et entraînement de la montre : toujours passer par `dayTrain(d).pair` (séance → entraînement, rapprochés
  par `pairDay()`), jamais par « le premier entraînement du jour », pour ne rien afficher ni compter deux fois.
- Code : `src/etat.js` (état, données, caches), `src/moteur.js` (scores et analyses, calculs seuls, jamais de DOM),
  `src/graphiques.js` (SVG), `src/glossaire.js`, `src/haptique.js` ; le reste (vues, événements) dans `src/main.js`.
  Un nouveau calcul va dans `moteur.js` ; une variable modifiée par plusieurs modules ne peut pas être un `let` exporté.
- Âge de forme (Plus, carte dans Tendances) : `fitAge()` dans `src/moteur.js`. Jamais « âge biologique » (promesse
  médicale, risque à la validation App Store) ; toujours la confiance et la fourchette, et un message plutôt qu'un chiffre
  quand les données manquent. Un nouveau repère s'ajoute à `FA_W` (poids) et `FA_HOW` (comment l'obtenir).
- Montre (appli iOS) : Arden ne lance ni n'arrête jamais l'entraînement de la montre (lecture seule d'Apple Santé, qui
  n'enregistre l'entraînement qu'à la fin). La montre fait foi : sa fin termine la séance Arden avec ses heures (`watchFinish`,
  puis relecture d'Apple Santé). Tant qu'elle enregistre (`watching()`), on ne peut ni terminer ni abandonner dans Arden : on invite
  à l'arrêter sur la montre ; « Terminer » et « Abandonner » ne reviennent que si la montre se tait 2 min (batterie, montre retirée). Pendant une séance, l'écoute en direct reste ouverte même feuille fermée et repart au
  retour dans l'appli (`liveEnsure`). Sans séance, une FC continue (`hrDenseLate` : 4 mesures en 3 min, jugées par rapport à la
  dernière mesure reçue, qui peut dater de 10 min car la montre envoie ses mesures par paquets) fait proposer « En cours
  sur ta montre » (`probe…`, tous sports, muscu ou non), qui démarre la séance à l'heure du début du pouls continu ; un
  entraînement déjà terminé et arrivé dans Apple Santé n'est pas reproposé ; Arden demande, ne lance rien seul.
  Appli fermée : `WorkoutWatcher` (en natif, fin de `HealthSyncPlugin.swift`, démarré dans `AppDelegate`) se fait réveiller
  par Apple Santé à l'arrivée de mesures de pouls (« background delivery », toutes sources : montre, bracelet, bague),
  applique la même règle et envoie une notification « Entraînement en cours ? » ; à la fin, un entraînement arrivé dans
  Apple Santé donne « Entraînement enregistré » ; réglage « Entraînements de ta montre » (Rappels, allumé par défaut),
  configuration passée par `watchConfig` (`liveCfg()` dans `main.js`), état lisible dans Réglages → Rappels (`watchStatus` :
  notifications, réveil par Apple Santé, dernier réveil et sa conclusion), pour comprendre sur l'iPhone ce qui bloque.
- Module natif `ios/App/App/HealthSyncPlugin.swift` : `query` (lecture par période) et `startLive` / `stopLive` (FC et
  calories en direct pendant une séance, par requête ouverte, jamais par relecture en boucle) ; `notifyAuthorize` /
  `notifySchedule` / `notifyCancel` (rappels locaux, tous éteints au départ, programmés par `remPlan()` dans `main.js`,
  dans la voix d'Arden : une invitation, jamais un reproche ; un emoji en tête de chaque titre : 🌙 coucher, 🙂 check-in,
  ⚖️ pesée, 🩺 💉 🧪 🩹 📋 selon le type au dossier (🦷 dentiste, 👓 ophtalmo, 🩸 prise de sang), 💓 entraînement en cours,
  emoji du sport à la fin) ; `printHtml` (résumé pour le médecin) ; `watchConfig` / `watchStatus` (détection d'un entraînement en cours ou terminé, appli fermée) ; `widgetUpdate`
  (chiffres du widget, cible `ArdenWidget`, code dans `ios/App/ArdenWidget/`, voir `docs/WIDGET.md` : le widget recalcule
  seul son bilan calorique toutes les 5 min et relit les calories actives d'Apple Santé ; appli ouverte, `hkSync` + `widgetSoon`
  toutes les 5 min, synchro manuelle gardée). Toute méthode native
  ajoutée doit aussi exister dans `src/healthkit-mock.js` (simulateur, tests `?ios=1`) ; le Swift n'est pas compilable
  ici : le relire avec soin et le signaler au propriétaire, qui le teste dans Xcode.
- Navigation (comme sur iPhone) : un onglet rouvert depuis une autre partie de l'appli repart de son
  point de départ (aujourd'hui pour les onglets de jour, menu pour Plus) ; toucher l'onglet où l'on est
  déjà y ramène aussi. Entre onglets de jour (Résumé, Sommeil, Énergie, Dépense), le jour choisi est
  gardé. Les raccourcis vers une sous-page de Plus (Noter → Rendez-vous, Importer Apple Santé…) l'ouvrent
  directement.
- Unités des jauges : Dépense et Sommeil sur `/100`, Énergie en `%` ; la jauge Dépense montre sa zone
  conseillée sur l'arc.
- Identité d'Arden (nom de l'appli), à garder distincte des applis concurrentes : scores « Dépense »
  (corail, `--eff`), « Énergie » (turquoise, `--rec`) et « Sommeil » (bleu nuit, `--slp`) ; jauges en
  arc ouvert de 270° (jamais d'anneaux complets) ; frise de la semaine en mini-barres ; logo en arc
  tricolore sur tuile graphite aux couleurs fixes, identique à l'icône App Store (`npm run icones`
  régénère `public/icon.svg` et les icônes PNG du site ; le SVG du logo dans `index.html` s'obtient
  avec `node scripts/icones.mjs --svg`).
- Le site et l'appli iOS doivent toujours être identiques : le propriétaire code sur le site, puis
  ouvre Xcode chez lui après un simple `git pull`, sans rien compiler. `npm run build` compile le site
  **et** le recopie dans `ios/App/App/public` (versionné) : committer ces fichiers avec chaque
  modification. Ne jamais remettre `ios/App/App/public` dans `.gitignore`.
- Après une modification visuelle : régénérer les captures App Store (`npm run captures`).
- Détails : `README.md` et `docs/APP_STORE.md`.
