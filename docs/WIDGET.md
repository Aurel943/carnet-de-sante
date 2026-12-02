# Widget d'Arden (écran d'accueil et écran verrouillé)

Le widget montre les trois jauges du jour (Dépense, Énergie, Sommeil) en arcs de 270°, avec le titre du jour.
Tout le code est prêt ; il reste à créer **une fois** la cible du widget dans Xcode (quelques clics, impossibles
à faire hors de Xcode sans risquer d'abîmer le projet).

## Ce qui est déjà fait

- `ios/App/widget-source/ArdenWidget.swift` : le widget (petit, moyen, écran verrouillé rectangulaire), aux couleurs
  d'Arden, fond ivoire le jour et nuit bleutée en sombre.
- `HealthSync.widgetUpdate({ day, title, e, r, s })` dans `ios/App/App/HealthSyncPlugin.swift` : l'appli écrit les
  chiffres du jour dans le groupe d'applis `group.com.aurel943.arden` et demande au widget de se redessiner.
- L'appli l'appelle toute seule quand le Résumé du jour change (`widgetSoon()` dans `src/main.js`).

## Dans Xcode (une seule fois)

1. Ouvrir `ios/App/App.xcodeproj`.
2. **File → New → Target… → Widget Extension**. Nom : `ArdenWidget`. Décocher « Include Live Activity » et
   « Include Configuration App Intent ». Accepter « Activate scheme ».
3. Xcode crée un dossier `ArdenWidget` avec des fichiers d'exemple : **supprimer les fichiers .swift** qu'il contient (Move to Trash), puis glisser
   `ios/App/widget-source/ArdenWidget.swift` dans la cible `ArdenWidget` (cocher seulement cette cible).
4. Cible **App** → *Signing & Capabilities* → **+ Capability → App Groups** → `+` → `group.com.aurel943.arden`.
5. Cible **ArdenWidget** → même chose : **App Groups** → cocher `group.com.aurel943.arden`.
6. Cible **ArdenWidget** → *General* → *Minimum Deployments* : iOS 17 (comme l'appli).
7. Lancer l'appli sur l'iPhone, l'ouvrir une fois (elle envoie les chiffres), puis ajouter le widget « Ta journée »
   sur l'écran d'accueil ou l'écran verrouillé.

Sans ces étapes, rien ne change : l'appli continue de fonctionner, l'écriture pour le widget reste sans effet.
