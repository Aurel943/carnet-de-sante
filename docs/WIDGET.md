# Widget d'Arden (écran d'accueil et écran verrouillé)

Le widget montre les trois jauges du jour (Dépense, Énergie, Sommeil) en arcs de 270°, avec le titre du jour.
**Installé** : la cible `ArdenWidget` fait partie du projet Xcode (dossier synchronisé `ios/App/ArdenWidget/`) ;
un `git pull` suffit pour récupérer ses changements.

## Comment ça marche

- `ios/App/ArdenWidget/ArdenWidget.swift` : le widget, en trois formats :
  - petit : titre du jour, bilan calorique du moment (déficit, excédent ou équilibre, avec l'heure du calcul),
    puis trois arcs égaux avec leur nom dessous (le chiffre seul, sans unité) ;
  - moyen : titre, date, trois arcs avec chiffre, unité et nom ;
  - écran verrouillé (rectangulaire) : titre et les trois chiffres en texte.
  Couleurs d'Arden (corail, turquoise, bleu nuit), fond ivoire le jour et nuit bleutée en sombre.
- `HealthSync.widgetUpdate({ day, title, e, r, s, b, bt, k, bd, ac, ts, dk })` dans `ios/App/App/HealthSyncPlugin.swift` : l'appli écrit les
  chiffres du jour dans le groupe d'applis `group.com.aurel943.arden` et demande au widget de se redessiner.
- L'appli l'appelle toute seule quand le Résumé du jour change (`widgetSoon()` dans `src/main.js`), et toutes les
  5 minutes tant qu'elle est ouverte, après avoir relu Apple Santé (la synchro manuelle reste : tirer vers le bas,
  capsule Santé).

## Mise à jour toutes les 5 minutes, appli fermée

iOS ne laisse pas une appli web tourner en arrière-plan : c'est le widget qui se recalcule seul. L'appli lui envoie
aussi `k` (mangé), `bd` (métabolisme de base sur 24 h), `ac` (calories actives), `ts` (heure) et `dk` (jour) ; le
widget prépare une étape toutes les 5 minutes pendant une heure, avec le bilan :
mangé − (base × part de la journée écoulée + calories actives). Les calories actives sont relues dans Apple Santé
à chaque rechargement du widget (environ tous les quarts d'heure, selon le budget qu'iOS lui accorde ; seulement
iPhone déverrouillé, les données de santé étant chiffrées sinon). Après minuit, sans réouverture d'Arden : titre
« Nouvelle journée », jauges vides, bilan reparti de zéro. Les jauges, elles, ne bougent qu'à l'ouverture d'Arden.

Le widget a pour cela l'autorisation HealthKit (`ios/App/ArdenWidgetExtension.entitlements`) et la phrase
`NSHealthShareUsageDescription` dans `ios/App/ArdenWidget/Info.plist`. Si Xcode signale que le profil de signature
ne contient pas HealthKit : cible **ArdenWidget** → *Signing & Capabilities* → **+ Capability → HealthKit**.

## Si la cible était à recréer (nouveau projet)

1. **File → New → Target… → Widget Extension**, nom `ArdenWidget`, sans Live Activity ni Configuration App Intent.
2. Supprimer les fichiers .swift d'exemple créés par Xcode et garder `ArdenWidget.swift` dans la cible.
3. **App Groups** `group.com.aurel943.arden` cochés sur les deux cibles (App et ArdenWidget), même équipe de signature.
4. Cible ArdenWidget : déploiement minimum iOS 17.
