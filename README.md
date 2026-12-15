# Arden

Application web mobile de suivi santé et forme, en français : trois jauges du jour
(**dépense**, **énergie**, **sommeil**), la phrase du coach, la frise cardiaque de la
journée, et une analyse détaillée par onglet. Les données viennent de l'export
**Apple Santé** (analysé entièrement dans le navigateur) et de ce que tu notes à la main.

Aucune donnée ne quitte l'appareil : tout est stocké localement, sans compte ni serveur.
L'appli fonctionne dans un navigateur, s'installe sur l'écran d'accueil (PWA) et est prête
à être publiée sur l'App Store (voir [docs/APP_STORE.md](docs/APP_STORE.md)).

## Fonctionnalités

**Ton objectif** (choisi à l'accueil, modifiable dans Réglages) : être en forme, perdre du poids, prendre du muscle, endurance ou mieux dormir. Arden n'impose ni la musculation ni les protéines : « Prendre du muscle » allume les deux, « Perdre du poids » les protéines, les autres objectifs aucun des deux. Deux interrupteurs ajustent. Sans musculation, ni Force, ni Records, ni volume par muscle, ni réglages de séries, et « Séance » propose le sport ; la muscu s'allume d'elle-même dès qu'une séance de muscu est notée. Sans objectif de protéines, elles restent visibles dans les repas, sans chiffre à atteindre (ni plan, ni bilan, ni carte de suivi). Les installations faites avant ce choix gardent tout affiché.
L'objectif met aussi en avant ce qui compte pour lui : « Mieux dormir » place la carte « Ta nuit » (durée, score, phases, horaires) en tête du Résumé, sort la carte du soir dès 16 h et met le sommeil en tête du plan ; « Perdre du poids » ajoute la carte « Ton poids » (moyenne sur 7 jours, tendance sur 4 semaines, ce qu'il reste vers l'objectif) sous la nutrition et remonte la courbe de poids dans Tendances ; « Endurance » déplie les zones cardiaques et la charge d'entraînement juste sous la jauge Dépense.

**Mini-lexique** : un petit « ? » suit les termes techniques (VFC, SDNN/RMSSD, FC au repos, baisse de FC nocturne, SpO₂, fréquence respiratoire, température au poignet, sommeil paradoxal, profond, léger, 1RM, VO2 max, zones cardiaques, charge d'entraînement, tonnage, stress estimé, métabolisme de base) dans les titres, libellés, légendes et en-têtes de tableau, une fois par terme et par écran ; un toucher l'explique en une phrase.

**Frise de la semaine** : un toucher long sur un jour montre ses chiffres (« Mer. 25 · Dépense 72 · Énergie 81 % · Sommeil 90 ») ; au survol sur ordinateur, et lus par VoiceOver. Une astuce le signale la première fois. **Séance** : la date tient en une ligne, « Aujourd'hui › », un toucher ouvre le calendrier.

Le bouton **+** (Noter) va droit à l'essentiel : **Repas, Séance, Check-in, Poids** en grand, puis « Plus rarement » : **Mensurations** et **Rendez-vous médical**. Rien n'y est en double : le scan est dans la recherche du repas, l'eau dans la tuile Hydratation, le choix muscu / autre sport dans la feuille Séance, la synchro Apple Santé dans la capsule en haut, la respiration guidée sur la page Énergie.

Tout ce qui se note s'ouvre en feuille, **Mensurations** et **Dossier médical** compris, et **se modifie** en touchant sa ligne (supprimer est dans la feuille, avec « Annuler »). Un rendez-vous s'**ajoute au calendrier** de l'appareil (fichier .ics, alerte la veille). Le dossier prépare aussi un **résumé pour ton médecin** : une page sur 3 mois (repères, sommeil, activité, poids, dossier), à imprimer ou à enregistrer en PDF.

**Mes repas** : un repas noté (ton bol du matin…) s'enregistre en entier sous son repas (« Enregistrer ce repas ») et se rajoute d'un toucher depuis la feuille Repas, n'importe quel jour. Réglages → Nutrition les liste.

**Entraînement en cours, même appli fermée** (appli iPhone) : quand ta montre, ton bracelet ou ta bague envoie ton pouls en continu à Apple Santé (signe d'un entraînement), l'iPhone réveille Arden, qui t'envoie « Entraînement en cours ? » ; un toucher ouvre la séance, calée sur l'heure du début. Appli ouverte, c'est la carte « Entraînement en cours sur ta montre » du Résumé. À la fin, « Entraînement enregistré : Course · 32 min · 310 kcal ». Réglages → Rappels → « Entraînements de ta montre » (allumé par défaut), avec l'état de la détection juste dessous (notifications autorisées, réveil par Apple Santé actif, dernier réveil et ce qu'Arden en a conclu).

**Rappels** (appli iPhone, Réglages → Rappels, tous éteints au départ) : heure du coucher (30 min avant l'heure conseillée), check-in du soir (20 h 30, s'il n'est pas fait), pesée du lundi, dossier médical (la veille d'un rendez-vous, 7 jours avant un rappel). Notifications locales programmées sur l'iPhone, sans serveur. **Heure de lever** réglable (Réglages → Objectifs du jour) ; vide, Arden prend celle de tes nuits.

**Widget** (appli iPhone) : les trois jauges du jour sur l'écran d'accueil ou l'écran verrouillé. Petit format (titre et trois arcs nommés), moyen et écran verrouillé ([docs/WIDGET.md](docs/WIDGET.md)).

**Comment Arden calcule** (Plus, et Réglages → Arden) : ce que veulent dire les trois scores, l'âge de forme, la nutrition, en mots simples. Réglages → Arden propose aussi de revoir la présentation et d'écrire sur la page du projet.

**Accessibilité** : VoiceOver lit la valeur des jauges et la conclusion de chaque graphique, les zones à toucher font au moins 44 pt, le texte coloré reste lisible (contraste 4,5:1) en thème clair.

Sur iPhone, la barre d'onglets suit l'ordre des jauges : **Résumé · Dépense · Énergie · Sommeil · Plus**, avec le bouton **+** (Noter) à côté. **Nutrition** s'ouvre depuis sa carte du Résumé ou depuis Plus, **Tendances** depuis la carte « Ta semaine » du Résumé ou depuis Plus ; le bouton « ‹ » ramène à l'onglet d'où l'on vient, qui reste allumé. Sur ordinateur, tous les onglets sont dans la barre latérale.

Chaque mesure a son **icône**, la même partout : tuiles du Résumé, moniteur de santé, titres de cartes (pastille à la couleur de la mesure), fiches et repères sous les courbes. Les états se lisent en symboles (coche dans la normale, flèche plus haut ou plus bas, attention), les explications en puces (✓ ce qui va bien, ↓ ce qui tire vers le bas, → le conseil, « Pourquoi ? » à déplier), et les courbes marquent les jours qui comptent (alcool, malade, séance, nuit courte…), avec leur légende.

| Onglet | Contenu |
| --- | --- |
| **Aujourd'hui** | Titre du jour et sa phrase, jauges dépense / énergie / sommeil (zone de dépense conseillée sur l'arc), plan du jour, action principale, carte du soir avant le coucher, carte **Nutrition** (ce qu'il reste à manger, protéines, dépense en regard, prochain repas à noter en un toucher ou « Comme hier »), moniteur de santé, carte « Ta semaine » qui mène à Tendances, tuiles (stress, VFC, FC au repos, activité, nutrition, hydratation), courbe cardiaque de la journée, activités, check-in (humeur, vitalité, stress, courbatures, étiquettes) |
| **Sommeil** | Score et composantes, hypnogramme de la nuit avec FC et VFC, 14 dernières nuits, tendances, besoin de sommeil et heure de coucher conseillée |
| **Énergie** | Score, moniteur de santé (plage normale personnelle), VFC nocturne, FC nocturne, stress estimé, signes vitaux (SpO₂, respiration, température au poignet…) |
| **Dépense** | Zones cardiaques du jour, **journal d'entraînement** du plus récent au plus ancien (à l'heure de début), puis les 16 dernières semaines ; chaque entraînement ouvre sa **fiche** : heures, FC moyenne et max, calories, distance et allure, dépense, courbe de FC minute par minute (35 derniers jours), zones, **récupération cardiaque** à 1 min estimée par Arden (FC à la fin moins FC une minute après, à partir de la FC minute par minute ; comparée à tes séances du même type), exercices et séries, comparaison avec la séance précédente du même type. En analyse détaillée : charge d'entraînement (ratio 7 j / 28 j), volume par groupe musculaire, 1RM estimé, records |
| **Nutrition** | Ce qu'il reste à manger aujourd'hui (arc des calories, protéines, glucides, lipides), les quatre repas avec ajout en un toucher (« Comme hier », récents), eau, compléments, poids du matin, la semaine ; en analyse détaillée : besoins caloriques réels, protéines sur 14 jours |
| **Tendances** | Ta semaine en un coup d'œil (image à partager), bilan santé sur 30 jours, corrélations observées, mensurations (« Noter » ouvre le formulaire), poids ; en analyse détaillée : la semaine mesure par mesure, rigueur du suivi, bien-être, masse grasse, VO2 max, activité quotidienne |
| **Âge de forme** | L'âge que « fait » ton corps d'après VO2 max, FC au repos, récupération cardiaque, pas, activité, sommeil et tour de taille, comparés aux normes de ton âge et de ton sexe ; fourchette, indice de confiance (repères présents, nombre et fraîcheur des mesures), ce qui te rajeunit ou te vieillit, et ce qui affinerait l'estimation. Carte dans Tendances. Une estimation, pas un diagnostic |
| **Plus** | Nutrition, Tendances, âge de forme, dossier médical (ce qui est prévu d'abord, rappels à leur date ; « Ajouter » ouvre le formulaire) ; puis **Réglages**, groupés comme sur iPhone, chaque groupe avec une phrase qui dit à quoi il sert : tes données (Apple Santé, sauvegarde et confidentialité), profil, objectifs du jour, nutrition (avec **Calculer pour moi**, compléments et favoris), musculation, étiquettes du check-in, et « Avancé » pour le calcul de la VFC |

**Calculer pour moi** (Réglages → Nutrition) propose calories et protéines, avec le détail du calcul, appliqué seulement si tu acceptes. La dépense vient, du plus fiable au plus approché : de ta dépense réelle (repas notés et pente du poids sur 3 semaines, gardée seulement si elle concorde à 20 % près avec la suivante), du métabolisme de base plus les calories actives de la montre, de la dépense Apple, ou du métabolisme de base × 1,45. Puis −450 kcal pour perdre (environ 0,4 kg par semaine) ou +300 pour prendre, vers le poids visé, sans jamais descendre sous le métabolisme de base. Protéines : 1,6 g par kg.

La tuile **Calories brûlées** donne la dépense depuis minuit, à l'instant présent : métabolisme de
base (formule de Mifflin-St Jeor à partir du poids, de la taille, de l'âge et du sexe, réparti sur
les 24 heures) + calories actives de la montre.

Un toucher sur une tuile (calories brûlées, stress, VFC, FC au repos, pas, nutrition, hydratation) ouvre sa page
de détail : courbe sur 7 jours, 30 jours ou 6 mois, moyenne, minimum, maximum, plage habituelle,
et une explication de ce que la recherche dit de cette mesure.

Les repères (normes de VO2 max par âge et sexe, masse grasse selon l'âge, FC max selon l'âge,
sommeil, pas, activité, protéines) s'appuient sur les recommandations et les grandes études de
cohorte ; ce sont des estimations, pas un diagnostic.

Au premier lancement, un accueil en trois écrans présente l'appli, demande le profil
(facultatif) et propose d'importer Apple Santé, d'explorer **des données de démo** (deux mois
d'un profil fictif) ou de commencer **sans montre**. Sans montre, le Résumé parle de ce qui se note à la main
(repas, poids, séances, humeur) et ne garde qu'une ligne discrète « Tu as une Apple Watch ? » ; la grande carte
d'import propose aussi « Pas de montre ? Commence par tes repas et ton poids ». Nutrition s'utilise entièrement
sans Apple Santé.

Séances : la date tient en une ligne (« Aujourd'hui › ») et l'effort ressenti se note sur dix crans à toucher
(« 7/10 · dur »), pour la muscu comme pour les autres sports. Une séance en cours passe avant tout : « ● Séance en cours
· 26 min » devient l'action principale du Résumé (le point bat, le temps écoulé avance : elle tourne, elle n'est pas en pause).

**Séance notée + Apple Watch = une seule séance.** Une séance notée dans Arden et l'entraînement que la montre a
enregistré en même temps sont rapprochés : la séance est complétée par la montre (durée, FC, calories, zones
cardiaques, dépense), marquée « avec la montre », et l'effort n'est compté qu'une fois. Le rapprochement se fait
par l'heure pour la muscu (les deux se chevauchent, quel que soit le type choisi sur la montre : Musculation,
Entraînement croisé, Autre…), sinon le même jour par type compatible (séance notée après coup, sport). Chaque
entraînement de la montre ne sert qu'à une séance : deux séances le même jour gardent chacune le leur.
Quand la montre a enregistré une séance de musculation (3 min ou plus) qu'aucune séance notée ne complète (sur les trois derniers
jours), le Résumé et Dépense proposent « Noter le détail » : la séance s'ouvre calée sur l'heure et la durée de la
montre, puis se rapproche d'elle toute seule ; « Non merci » la laisse telle quelle. La démo laisse sa dernière séance
de muscu à la seule montre pour montrer cette proposition.

**En direct pendant la séance** (appli iPhone) : en tête de la séance en cours, un bandeau donne le chrono, la
fréquence cardiaque de la montre avec sa zone (« 138 bpm · Z3 tempo · en direct ») et les calories actives depuis le
début. Arden ne relit pas Apple Santé en boucle : le module natif ouvre une requête qu'Apple Santé alimente toute
seule dès qu'une mesure de la montre arrive sur l'iPhone (`HealthSync.startLive` / `stopLive` dans
`ios/App/App/HealthSyncPlugin.swift`), et seuls les chiffres du bandeau changent, sans redessiner l'écran. Le léger
décalage restant vient de la synchronisation montre → iPhone. La requête s'ouvre avec la feuille de la séance et se
referme avec elle. Dans le simulateur (`?ios=1`), une fréquence cardiaque simulée permet de tester.

**Fin de séance, montre et Arden : la montre fait foi.** Arden ne peut pas arrêter l'entraînement de la montre (Apple
ne le permet qu'à l'appli qui l'a lancé), mais les deux se rejoignent :
- quand la montre termine un entraînement qui recouvre la séance en cours, Arden termine la séance tout seul, avec
  l'heure et la durée de la montre, **même sans aucune série notée** (aussi au retour dans l'appli ou après une synchro,
  si elle était fermée). Une séance sans exercice est proposée à compléter (« Ajouter mes exercices » sur le Résumé et
  dans Dépense, ou « Modifier » dans le journal) ; la rouvrir n'affiche ni chrono ni FC en direct, et la fermer
  enregistre les modifications ;
- tant que la montre envoie sa FC, Arden n'affiche pas son propre « Terminer » : « Ta montre enregistre cette séance.
  Arrête l'entraînement sur ta montre : Arden terminera la séance tout seul » (un lien discret « Terminer ici sans
  attendre la montre » reste en bas) ;
- sans montre, « Terminer » enregistre la séance (sans série, Arden demande confirmation).
Dans le simulateur (`npm run sim`, appli iOS cochée), le bouton « Montre : terminer l'entraînement » le simule.

**Démo avec une séance de muscu en cours** (pour voir l'éditeur, « Séance en cours », la progression) :
- sur le site : ajouter `?demo=seance` à l'adresse (`?demo` seul charge la démo normale) ;
- dans l'appli, une fois la démo chargée : toucher « Démo · profil fictif » dans le bandeau, puis « Avec une séance en cours » ;
- dans le simulateur (`npm run sim`) : bouton « Démo avec une séance en cours ».

La séance reprend la dernière séance du profil, commencée il y a 26 minutes : deux exercices faits, le troisième à
moitié, les deux derniers à faire, charges proposées par la progression.

Le texte suit la taille choisie dans les Réglages de l'iPhone (Dynamic Type), jusqu'aux tailles
d'accessibilité ; sur ordinateur, c'est la taille de police du navigateur qui s'applique. Le simulateur
propose les mêmes tailles (« Taille du texte »).

**Gestes et mouvement** : glisser à gauche ou à droite change de jour ; dans l'appli iOS, tirer
l'écran vers le bas synchronise Apple Santé (l'arc du logo se dessine puis tourne). Les écrans
glissent d'un jour à l'autre, une jauge touchée s'agrandit jusqu'à sa page, ses chiffres défilent.
Dans les pages de détail, le grand chiffre suit le doigt sur le graphique, avec un tic haptique par
jour. Le check-in se règle avec des cadrans à tourner du doigt, l'eau monte dans la tuile
Hydratation, le minuteur de repos est un arc qui se vide, et le ciel dérive lentement (étoiles la
nuit). **Respiration guidée** (page Énergie, ou depuis le plan les jours de stress) : 1, 3 ou
5 min à six respirations par minute, guidées par l'arc et les vibrations, notées dans la journée.
Tout le mouvement s'arrête si « Réduire les animations » est activé sur l'iPhone.

Raccourcis clavier sur ordinateur : `←` `→` changer de jour, `1`–`7` onglets, `N` noter, `Échap` fermer.

## Démarrer

Prérequis : Node.js 20 ou plus.

```bash
npm install
```

```bash
npm run dev
```

Puis ouvrir l'URL affichée (par défaut http://localhost:5173).

Autres commandes :

```bash
npm run build     # version de production dans dist/
```

```bash
npm run preview   # sert dist/ localement
```

```bash
npm run lint      # ESLint
```

```bash
npm run aliments  # (ré)importe la table Ciqual de l'ANSES dans src/data/ciqual.json
npm run produits  # (ré)importe les produits de marque d'Open Food Facts dans src/data/produits.json
```

La feuille **Repas** est faite pour noter vite, sans jamais devoir peser : en haut, le repas
(petit-déj, déjeuner, collation, dîner, avec ce qui y est déjà noté) et la recherche ; dessous, deux tuiles,
**Scanner** et **Ajout rapide** (juste les calories, nom et protéines facultatifs), puis « Comme hier » et
une seule liste à la fois, choisie par des pastilles : **Habituels** (les récents de ce repas), **Favoris**,
**Produits** (scannés ou choisis dans la recherche). Chaque ligne a sa vignette (la photo du produit s'il a été scanné, sinon l'icône de sa famille :
fruit, légume, féculent, laitage… d'après le nom, `foodFam()` dans `src/foods.js`), la marque, la portion
prise d'habitude avec ses calories, et un bouton **+** qui l'ajoute en un toucher (la feuille reste ouverte
pour enchaîner, puis « Terminé »). La recherche trouve d'abord une centaine d'**aliments courants**
embarqués (`src/basics.js`, valeurs moyennes pour 100 g) avec une **portion naturelle** (« 1 pomme »,
« 1 pot », « 1 portion ») ; puis la table Ciqual de l'ANSES et les produits de marque, classés ensemble
(la marque compte comme le début du nom : « danone », « lu petit » ; à égalité, l'aliment générique le plus court
et le produit le plus scanné en France alternent), et tes produits. Si rien ne convient, « Chercher sur Open
Food Facts » interroge la base en ligne (seuls les mots tapés partent, filtre « vendu en France »).

La **fiche d'un aliment** commence par une carte produit (photo, nom, marque, contenance, Nutri-Score quand
Open Food Facts le connaît), puis le total en grand et ce qu'il change à la journée (« il te restera… »).
La quantité se règle par des portions concrètes (1 portion, ½ paquet, tout le paquet, l'habitude, 100 g)
ou au gramme près ; dessous, la part des protéines, glucides et lipides de la journée, deux ou trois repères
en puces (`foodHints()` dans `src/moteur.js`, seuils de l'étiquetage européen) et les valeurs
nutritionnelles repliées. Le bouton « Ajouter · 227 kcal au déjeuner » reste sous le pouce. Toucher un
aliment noté permet d'en changer la quantité ou de le supprimer. **Scanner** lit le code-barres avec la
caméra (décodage sur l'appareil) et cherche le produit sur Open Food Facts : seul le numéro du code-barres
est envoyé, puis la photo du produit est téléchargée (sans identifiant) et gardée en petite vignette sur
l'appareil, pour s'afficher hors connexion. Les produits scannés avant les photos sont relus une fois, au
premier passage en ligne. Un produit inconnu se complète une fois et reste mémorisé.

Table Ciqual (3 341 aliments génériques, édition du 3 novembre 2025) : `npm run aliments` la télécharge
depuis le site de l'ANSES et l'écrit dans `src/data/ciqual.json`, à committer, avec les calories, protéines,
glucides, lipides, et aussi les sucres, fibres, sel et graisses saturées (pour les repères de la fiche).
Si ciqual.anses.fr ne répond pas (maintenance), le script prend la copie officielle déposée par l'ANSES sur
Recherche Data Gouv (doi:10.57745/RDMHWY, même licence). En dernier recours : télécharger « Table au format
XML » sur https://ciqual.anses.fr puis `npm run aliments -- chemin/vers/l-archive.zip`, ou le tableur Excel
(`npm run aliments -- chemin/vers/Table_Ciqual_2025_FR_2025_11_03.xlsx`), qui donne exactement la même table.
Les caractères codés du XML (`&apos;`, `&lt;`) sont décodés : noms avec apostrophe et teneurs « < 0,5 » (comptées 0).

Produits de marque (25 000, Open Food Facts, licence ODbL) : `npm run produits` lit l'export complet d'Open Food
Facts (1,6 Go compressé, lu au fil de l'eau, quelques minutes) et écrit `src/data/produits.json`, à committer
(environ 860 Ko une fois compressé, chargé seulement à l'ouverture de la recherche). Ne restent que les produits
vendus en France, avec une marque et des valeurs nutritionnelles complètes et cohérentes (calories en accord
avec la composition), sans doublon (même nom, même marque), rangés selon leur rang parmi les scans faits en France
sur les deux dernières années (un produit très scanné ailleurs passe après). Chaque produit garde ses sucres,
fibres, sel, graisses saturées, sa portion, son paquet et son Nutri-Score ; sa photo arrive à l'ouverture de sa
fiche (seul le code-barres part). `npm run produits -- export.csv.gz` lit un export déjà téléchargé,
`-- --n 30000` change le nombre de produits gardés.

```bash
npm run parcours  # tests de parcours : l'appli parcourue comme sur un iPhone, le matin et le soir
```

Chaque matin, à la première ouverture avant midi, un **briefing** plein écran donne le titre du
jour, les trois jauges et le plan. Le soir, une carte « Ce soir » compte à rebours jusqu'à l'heure de
coucher conseillée. Le lundi, le bilan de la semaine attend sur le Résumé, et Tendances le propose en
image à partager (dessinée sur l'appareil). Un record, une dépense qui entre dans sa zone ou sept
check-ins d'affilée déclenchent une petite célébration.

## Tester comme sur un iPhone

```bash
npm run sim
```

Ouvre le **simulateur iPhone** (`simulateur.html`) : l'appli dans un cadre d'iPhone 16,
16 Pro Max, 13 mini ou SE, avec encoche, barre d'état, barre d'accueil et zones sûres.
Le panneau de gauche change d'appareil, passe en clair ou sombre, saute d'un onglet à
l'autre, charge les données de démo ou revient au premier lancement.
Il est aussi en ligne : `https://<compte>.github.io/carnet-de-sante/simulateur.html`.
La case **Appli iOS (Apple Santé simulé)** montre l'appli comme sur iPhone : connexion directe
à Apple Santé, avec un faux HealthKit qui renvoie les mesures du profil de démo.

## Appli iOS

Le projet Xcode (`ios/`) contient déjà, sur GitHub, la dernière version du site : `npm run build`
compile le site **et** le recopie dans `ios/App/App/public`, et cette copie est versionnée.
Sur le Mac, il suffit donc de récupérer le dépôt et d'ouvrir Xcode :

```bash
git pull
npm install         # la première fois, puis seulement si package.json a changé
open ios/App/App.xcodeproj    # ou : npx cap open ios
```

```bash
npm run captures    # captures d'écran App Store (1320 × 2868) avec les données de démo
```

Tout le parcours de publication (compte développeur, Xcode, fiche App Store, points de
vigilance de la revue d'Apple) est décrit dans [docs/APP_STORE.md](docs/APP_STORE.md).

## Apple Santé

**Dans l'appli iOS**, Apple Santé est lu directement (HealthKit, lecture seule) : on autorise
l'accès une fois, puis les données se mettent à jour à chaque ouverture.

**Sur le web**, on importe le fichier d'export :

1. Sur l'iPhone : app **Santé** → photo de profil en haut à droite → **Exporter toutes les données de santé**.
2. Récupérer le fichier `export.zip` (AirDrop, Fichiers, mail…).
3. Dans l'appli : **Plus → Apple Santé → Choisir le fichier d'export** (le `.zip` tel quel ou le `export.xml` qu'il contient).

Le fichier est lu en flux, minute par minute, sans être envoyé nulle part. Sont conservés
13 mois de résumés quotidiens et le détail des 35 dernières nuits et journées.

## Structure

```
index.html              Structure des vues (onglets, panneaux, formulaires)
src/
  styles.css            Thème clair/sombre (light-dark), mise en page mobile et ordinateur
  utils.js              Utilitaires : DOM, dates, nombres, statistiques
  constants.js          Exercices, sports, repas, groupes musculaires, réglages par défaut
  health-import.js      Analyse de l'export Apple Santé (sommeil, FC, VFC/RMSSD, zones, stress…)
  healthkit.js          Lecture directe d'Apple Santé dans l'appli iOS (conversion vers l'analyseur)
  healthkit-mock.js     HealthKit simulé, pour le simulateur
  demo.js               Données de démo : faux export Apple Santé + saisies, sur 60 jours
  etat.js               État de l'appli et accès aux données (séances, journées, Apple Santé), caches
  moteur.js             Moteur d'interprétation : scores, charge, références, moniteur, bilan (calculs seuls)
  graphiques.js         Graphiques SVG : courbes et barres, jauges en arc, hypnogramme, zones cardiaques
  glossaire.js          Mini-lexique des termes techniques (le « ? »)
  haptique.js           Retours haptiques (appli iOS)
  main.js               Rendu des vues, séance en direct, nutrition, stockage, premier lancement,
                        sauvegarde et gestion des événements
simulateur.html         Simulateur iPhone pour tester sur ordinateur (outil de développement)
confidentialite.html    Politique de confidentialité (exigée par l'App Store)
ios/                    Projet Xcode généré par Capacitor
scripts/                Génération des captures App Store
docs/                   Guide de publication App Store et captures
public/
  manifest.webmanifest  Installation sur l'écran d'accueil (PWA)
  sw.js                 Fonctionnement hors connexion
  icon*.png, icon.svg   Icônes
```

Aucun framework : JavaScript natif, graphiques en SVG générés à la main. Dépendances
d'exécution : [JSZip](https://stuk.github.io/jszip/) (chargée à la demande pour ouvrir le `.zip`),
la police Plus Jakarta Sans intégrée à l'appli, et [Capacitor](https://capacitorjs.com/) pour iOS.

## Installer sur iPhone

Une fois l'appli en ligne (voir ci-dessous), l'ouvrir dans Safari → **Partager** →
**Sur l'écran d'accueil**. Elle s'ouvre alors en plein écran et fonctionne hors connexion.

## Déploiement (GitHub Pages)

Le workflow `.github/workflows/deploy.yml` vérifie (lint + build) chaque push et chaque
pull request, puis publie `dist/` sur GitHub Pages à chaque push sur `main`.
Une seule fois : **Settings → Pages → Build and deployment → Source : GitHub Actions**.

## Données et sauvegarde

- Stockage : `localStorage`, clé `carnet-muscu-v1`, propre à chaque navigateur et appareil.
- **Plus → Données et confidentialité** enregistre une sauvegarde en fichier (séances, nutrition,
  journal, dossier et réglages), la restaure (ou la transfère sur un autre appareil), et efface
  toutes les données. Les données Apple Santé se réimportent depuis l'iPhone.

## Avertissement

Les scores, repères et analyses sont des estimations à partir de tes données ; ils ne
remplacent pas un avis médical.
