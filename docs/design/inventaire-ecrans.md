# Inventaire des écrans — appli de suivi de callisthénie

## À propos de ce document

Ce document liste **tous les écrans** de l'application et, pour chacun, **les éléments qu'on y trouve** : textes, données affichées, champs, boutons, états successifs et navigation. Il couvre les écrans existants, ceux ajoutés pour les exercices lestés / assistés par élastique et le suivi par exercice (§8 à §10), le profil (§11) et les paramètres (§12).

Il ne contient **aucune indication de design** (couleurs, tailles, disposition, style), sauf quand une règle visuelle porte du sens. Le design est dans les maquettes `screens/*.dc.html` (direction « Feu & relief »), avec une capture par écran dans `png/` pour les écrans récents.

Les choix qui restent à valider sont signalés par **[À valider]** et regroupés à la fin, dans « Points ouverts ».

### Contexte

- Application **Android** personnelle (React Native + Expo) pour guider et enregistrer des séances de callisthénie (musculation au poids du corps). Une seule personne l'utilise, pendant ses entraînements, souvent avec de la musique en fond.
- Pas de compte ni de connexion : toutes les données sont stockées localement sur le téléphone.
- **Interface en français.**
- L'écran de séance s'utilise pendant l'effort : téléphone posé, coups d'œil rapides, appuis entre deux séries.

### Vocabulaire

| Terme | Sens |
|---|---|
| **Entrainement** (workout) | Un programme réutilisable : une suite ordonnée de blocs. Ex. « Push day ». |
| **Bloc** | Un élément de l'entrainement : soit un **exercice**, soit un **temps de repos** autonome. |
| **Exercice** | Rangé dans une bibliothèque réutilisable. Il a un **type de mesure** et un **type de charge**. |
| **Type de mesure** | **Répétitions** (objectif en reps, ex. pompes) ou **Temps** (objectif en secondes, ex. planche). |
| **Type de charge** | **Poids du corps** (aucune charge), **Lesté** ou **Élastique**. Jamais deux à la fois. La charge se règle série par série, comme les reps. |
| **Lesté** | La série est faite avec un poids ajouté, en kg (décimal accepté, ex. 22,5). |
| **Élastique** | La série est faite avec un élastique d'assistance, choisi dans une liste personnelle. Chaque élastique a un **nom** (ex. « Vert ») et une **résistance** en kg. « Sans élastique » est possible et compte comme le plus difficile. |
| **Série** | Une exécution d'un exercice. Un bloc exercice contient plusieurs séries, chacune avec son propre objectif (ex. 12 / 10 / 8). |
| **Séance** (session) | Une exécution réelle d'un entrainement, enregistrée avec sa date et les valeurs réalisées. |
| **Tentative** | Une série unique d'un exercice, lancée depuis la page de l'exercice, hors de tout workout, avec le record comme objectif. |
| **Record (série)** | La meilleure valeur réalisée pour un exercice **à un numéro de série précis, dans cet entrainement**. Utilisé pendant la séance (§5). La 3ᵉ série a son propre record, distinct de celui de la 1ʳᵉ. |
| **Charge max** | Record de l'exercice : la série la plus difficile. Pour un exercice lesté, c'est le poids le plus élevé. Pour un exercice à élastique, c'est l'élastique le moins résistant, « sans élastique » battant tout élastique. À charge égale, le plus de reps (ou de temps) l'emporte. |
| **Volume max** | Record de l'exercice : le plus de reps (ou de temps), quelle que soit la charge. La charge utilisée est affichée à côté. |
| **Record (exercice sans charge)** | Un seul record par exercice : le volume max, appelé simplement « Record ». |
| **Dernière fois** | La valeur réalisée à la séance précédente du même entrainement, pour la même série du même exercice. |
| **Réalisé** | Un exercice est « réalisé » dès qu'au moins une performance est enregistrée pour lui, en séance ou en tentative. |

### Formats d'affichage des valeurs

| Cas | Format | Exemple |
|---|---|---|
| Charge lestée | `+` poids `kg` | « +32 kg », « +22,5 kg » |
| Charge élastique | `−` résistance `kg`, suivi du nom de l'élastique quand il y a la place | « −15 kg » + « Vert » |
| Sans élastique | Texte | « Sans élastique » |
| Charge max | charge `×` reps (ou temps) | « +32 kg × 3 », « −15 kg × 12 sec » |
| Volume max | reps (ou temps) `·` charge | « 15 reps · +5 kg » |
| Record sans charge | reps ou temps | « 42 reps », « 65 sec » |
| Date d'un record | jour, mois abrégé, année | « 18 nov. 2026 » |

**[À valider]** La charge d'un élastique s'affiche en négatif : c'est une aide, donc « −15 kg » est plus dur que « −25 kg ». Ça rend la lecture cohérente avec les exercices lestés (plus haut = plus dur, dans les records comme dans le graphique). « Sans élastique » vaut 0 kg.

### Carte de navigation

```
Barre d'onglets
├── Onglet « Workouts »  → Accueil (liste des entrainements)
│     ├── Nouvel entrainement (création)
│     └── Détail d'un entrainement
│           ├── Séance (exécution)
│           └── Duplication
├── Onglet « Exercices » → Liste des exercices (§8)
│     ├── Page d'un exercice (§9)
│     │     ├── Feuille « Modifier l'exercice » (§10)
│     │     └── Séance d'une tentative (écran Séance, une seule série)
│     └── Feuille « Nouvel exercice » (§10, variante création)
├── Onglet « Chrono »    → Chrono seul
└── Onglet « Profil »    → Profil (§11)
      └── Paramètres (bouton ⚙, §12)
            ├── Entrainements archivés
            └── Exercices archivés
```

La **modale de sélection d'exercice** s'ouvre depuis les écrans de création et de duplication.

---

## Éléments communs

### Barre d'onglets

Visible sur les quatre écrans d'onglet (Accueil, Exercices, Chrono, Profil), masquée sur tous les autres écrans.

- **Onglet « Workouts »** : icône `dumbbell`, libellé « Workouts ».
- **Onglet « Exercices »** : icône `biceps-flexed`, libellé « Exercices ».
- **Onglet « Chrono »** : icône `timer`, libellé « Chrono ».
- **Onglet « Profil »** : icône `user-round`, libellé « Profil ».
- L'icône est **au-dessus du libellé** (maquette `Onglets`). Côte à côte, chaque onglet ne fait que 80 dp à 390 dp : « Workouts » et « Exercices » sont coupés.
- L'onglet actif est distingué de l'inactif.
- L'appui sur un onglet n'a aucun retour visuel. L'effet d'onde d'Android a été retiré exprès.

### En-tête natif (barre de titre)

Présent sur les écrans Création, Détail, Duplication et Page d'un exercice. Il contient :
- un **bouton retour** vers l'écran précédent ;
- un **titre**, propre à chaque écran (indiqué dans les sections ci-dessous). La page d'un exercice n'a pas de titre dans l'en-tête, mais un bouton crayon à droite.

Absent sur l'Accueil, les Exercices, le Chrono, le Profil et la Séance, qui affichent leur propre titre ou leur propre barre du haut.

### Boîtes de dialogue

L'appli utilise ses propres boîtes de dialogue (`components/ui/dialog.tsx`), dans le style de la modale de sélection d'exercice : voile sombre, boîte centrée avec titre, message et boutons.
- L'action principale est un bouton feu.
- Une action destructive est un bouton en relief au texte rouge-orangé.
- « Annuler » est un simple lien en bas.
- Le bouton « retour » d'Android équivaut à « Annuler » (ou à « OK » s'il n'y a qu'un bouton).

Elles sont listées dans les écrans qui les déclenchent.

### Feuille du bas

Panneau qui monte du bas de l'écran, par-dessus un voile sombre. Elle sert à modifier et à créer un exercice (§10).
- Une poignée en haut.
- Le bouton retour d'Android, un appui sur le voile ou « Annuler » ferment la feuille sans enregistrer.
- Le clavier pousse la feuille vers le haut pour que le champ actif reste visible.

### Sélecteur à options

Rangée de deux ou trois options exclusives (ex. « Répétitions | Temps »). L'option choisie est mise en évidence.

Un champ qui ne peut plus être modifié n'est pas affiché du tout. On ne montre que ce qui est modifiable.

### Clavier

Les écrans qui ont des champs de saisie (Création, Duplication, Séance en mode révision ou récap, Chrono, modale d'exercice, feuille d'exercice) laissent de la place pour que le champ actif reste visible au-dessus du clavier. Tous les champs numériques ouvrent un **pavé numérique**.

---

## 1. Accueil — liste des entrainements

**Accès** : onglet « Workouts ». C'est l'écran de démarrage de l'appli.

**Éléments**
- **Titre** : « Mes entrainements ».
- **Liste des entrainements**, du plus récent au plus ancien.
  - Chaque élément affiche **le nom de l'entrainement** (ex. « Push day », « Full body (2) ») et rien d'autre.
  - Appui → ouvre le **Détail** de cet entrainement.
  - La liste défile quand elle est longue.
  - Les entrainements archivés (§3) n'y figurent pas.
- **État vide** (aucun entrainement) : texte « Aucun entrainement pour l'instant. »
- **Bouton « + Nouvel entrainement »** → ouvre l'écran de **Création**.

La liste se recharge chaque fois qu'on revient sur cet écran, par exemple après avoir créé un entrainement.

---

## 2. Création d'un entrainement

**Accès** : bouton « + Nouvel entrainement » de l'Accueil.
**Titre de l'en-tête** : « Nouvel entrainement ».

L'écran est un formulaire qui défile. Sa construction est identique à celle de l'écran de Duplication (§4).

**Champs généraux**
- **Libellé « Nom de l'entrainement »** + champ texte (exemple affiché quand le champ est vide : « Ex: Push day »).
- **Libellé « Description (optionnel) »** + champ texte sur plusieurs lignes (exemple affiché quand le champ est vide : « Notes, objectifs, contexte... »).

**Liste des blocs**, dans l'ordre de l'entrainement. Elle est vide au départ, et chaque bloc est numéroté selon sa position (1, 2, 3…). Deux types de blocs :

- **Bloc exercice**
  - Titre : numéro + nom de l'exercice (ex. « 1. Pompes »).
  - **Bouton ↑** : remonter le bloc d'un cran.
  - **Bouton ↓** : descendre le bloc d'un cran.
  - **Bouton ✕** : supprimer le bloc.
  - **Une ligne par série** : libellé « Série N », un champ numérique (l'objectif), l'unité (« reps » ou « sec » selon le type d'exercice). S'il y a plus d'une série, chaque ligne a aussi un **bouton ✕** pour supprimer cette série.
  - **Bouton « + Ajouter une série »** : ajoute une série, préremplie avec l'objectif de la dernière série.
  - **Ligne « Repos entre séries »** : champ numérique + unité « sec ».
  - Valeurs par défaut quand on ajoute un exercice : 1 série, objectif 10 reps ou 30 sec selon le type, et le repos entre séries réglé dans Paramètres › Séances (60 sec au départ).
  - **Exercice chargé** : sous chaque ligne de série, alignée sur le champ de l'objectif, une ligne de charge :
    - lesté : champ numérique décimal (« 22,5 ») + « kg ajoutés » ;
    - élastique : menu de choix d'élastique (voir « Choix d'un élastique »).
  - « + Ajouter une série » recopie l'objectif **et la charge** de la dernière série. Charge par défaut d'un nouvel exercice : 0 kg / sans élastique.
- **Bloc repos**
  - Titre : numéro + « Repos » (ex. « 3. Repos »).
  - **Boutons ↑, ↓ et ✕** (mêmes actions que pour un bloc exercice).
  - **Ligne « Durée »** : champ numérique + unité « sec ». Vaut au départ la durée réglée dans Paramètres › Séances (90 sec au départ).
  - Les blocs exercice et repos doivent pouvoir se distinguer l'un de l'autre.

**Actions**
- **Bouton « + Exercice »** → ouvre la **modale de sélection d'exercice** (§7). L'exercice choisi est ajouté en fin de liste.
- **Bouton « + Repos »** → ajoute un bloc repos en fin de liste. Il est grisé et inactif quand la liste est vide ou finit déjà par un repos : **deux repos ne se suivent jamais**. Les boutons ↑ / ↓ refusent aussi un déplacement qui mettrait deux repos côte à côte.
- **Bouton « Enregistrer l'entrainement »** → enregistre l'entrainement et revient à l'écran précédent. S'il manque quelque chose, une boîte explique pourquoi et rien n'est enregistré :
  - « Nom manquant » / « Donne un nom à l'entrainement avant de l'enregistrer. » ;
  - « Aucun exercice » / « Ajoute au moins un exercice à l'entrainement. » ;
  - « Deux repos se suivent » / « Les blocs X et Y sont deux repos d'affilée : supprime l'un des deux. » (cas d'un ancien entrainement, d'avant cette règle).
  - Un second appui pendant l'enregistrement est ignoré. En cas d'échec : « Erreur » / « L'entrainement n'a pas pu être enregistré. »

---

## 3. Détail d'un entrainement

**Accès** : appui sur un entrainement dans l'Accueil.
**Titre de l'en-tête** : le nom de l'entrainement.

**Éléments**
- **Nom de l'entrainement** (repris dans le contenu).
- **Description**, affichée seulement si elle existe.
- **Bouton « Lancer l'entrainement »** → ouvre l'écran **Séance**.
- **Aperçu des blocs**, dans l'ordre, en lecture seule :
  - **Bloc exercice** : nom de l'exercice ; les objectifs de chaque série séparés par des tirets, suivis de l'unité (ex. « 12 - 10 - 8 reps », « 30 - 30 sec ») ; pour un exercice chargé, les charges prévues en dessous (« +10 kg » si toutes pareilles, sinon « +10 - +10 - +12,5 kg » ou « Vert - Vert - Jaune ») ; la ligne « Repos entre séries : 60 sec ».
  - **Bloc repos** : « Repos : 90 sec ».
  - Les deux types doivent pouvoir se distinguer l'un de l'autre.
- **Section « Historique »** :
  - Titre de section « Historique ».
  - **État vide** : « Aucune séance enregistrée pour l'instant. »
  - Sinon, **une entrée dépliable par séance passée**, de la plus récente à la plus ancienne.
    - **En-tête** (toujours visible) : date et heure de la séance (ex. « 10 septembre 2026, 14:32 ») et un indicateur déplié / replié. Un appui déplie ou replie l'entrée.
    - **Contenu déplié** : une ligne par exercice, dans l'ordre de l'entrainement, avec le nom de l'exercice et les valeurs de chaque série séparées par des tirets, suivies de l'unité (ex. « Pompes — 12 - 11 - 9 reps »). Pour un exercice chargé, les charges réalisées en dessous, même écriture que l'aperçu des blocs. Une séance faite avant le passage de l'exercice sur élastique affiche « Élastique inconnu » (§10).
    - Le même exercice peut revenir dans plusieurs blocs : chaque bloc a sa propre ligne, son historique et ses records.
    - Plusieurs entrées peuvent être dépliées en même temps.
- **Bouton « Dupliquer »** → ouvre l'écran **Duplication**.
- **Bouton « Supprimer » ou « Archiver »** (texte rouge-orangé), comme pour un exercice (§9) :
  - **Entrainement jamais réalisé** (aucune séance) : « Supprimer » (icône `trash-2`). Confirmation « Supprimer cet entrainement ? » / « Il n'a jamais été réalisé : il sera supprimé définitivement. », boutons « Annuler » et « Supprimer » (destructif).
  - **Sinon** : « Archiver » (icône `archive`). Confirmation « Archiver cet entrainement ? » / « Son historique est gardé. Tu pourras le restaurer depuis les Paramètres. », boutons « Annuler » et « Archiver » (destructif).
  - Après l'action, retour à l'Accueil. Échec : « Erreur » / « Impossible de supprimer cet entrainement. » (ou « d'archiver »).
  - Un entrainement archivé disparaît de l'Accueil ; ses séances comptent toujours dans le Profil et l'historique des exercices. Il se restaure depuis Paramètres › Archives (§12). Pour effacer aussi son historique : le supprimer depuis Entrainements archivés (§12).

**État de chargement** : texte « Chargement... » le temps de lire les données (séances comprises : le bouton Supprimer / Archiver en dépend).

L'écran se recharge chaque fois qu'on y revient, par exemple après une séance.

---

## 4. Duplication d'un entrainement

**Accès** : bouton « Dupliquer » du Détail.
**Titre de l'en-tête** : « Dupliquer "Nom de l'entrainement" ».

On ne peut pas modifier un entrainement existant. On le duplique, on ajuste la copie, et on l'enregistre comme un **nouvel** entrainement.

**Éléments** : exactement le même formulaire que la **Création** (§2), avec ces différences :
- Le formulaire est **prérempli** avec le contenu de l'entrainement source : nom suivi de « (2) » (ex. « Push day (2) »), description, blocs, séries, objectifs, repos.
- Le bouton final s'intitule **« Créer la copie »**.

**État de chargement** : texte « Chargement... ».

---

## 5. Séance — exécution d'un entrainement

**Accès** : bouton « Lancer l'entrainement » du Détail. Le même écran sert aussi pour une **tentative** (bouton « Faire une tentative » de la page d'un exercice, §9) : il ne contient alors qu'une seule série de cet exercice, avec le record comme objectif.
**En-tête natif masqué** : l'écran a sa propre barre du haut. L'écran reste allumé pendant toute la séance.

L'écran enchaîne les séries de l'entrainement une par une. Pour chaque série, on passe par la **phase Exercice**, puis par la **phase Révision / repos**. Après la dernière série vient la **phase Récap**. Tout se passe sur ce seul écran, sans changer de page.

**Exercice chargé** (lesté ou à élastique) :
- La charge prévue d'une série est celle réalisée la dernière fois sur cette série de ce workout, sinon la charge programmée.
- Phase Exercice : la charge prévue s'affiche en pastille sous l'objectif (« +10 kg », « Vert −15 kg ») et dans la ligne d'objectif (« Objectif : 8 reps · +10 kg »). Le record devient deux pastilles libellées « Charge max » (« +32 kg × 3 ») et « Volume max » (« 15 reps · +5 kg »), limitées à cette série de ce workout.
- Phase Révision : sous la valeur réalisée, un séparateur, le libellé « Lest » ou « Élastique », puis le réglage de la charge réalisée, pré-rempli avec la charge prévue : − / champ / + d'un pas de 1 kg avec « kg ajoutés », ou le menu d'élastique.
- « À suivre » inclut la charge (« Dips — série 2/3 (8 reps · +10 kg) »).
- Récap : chaque série affiche « 8 reps · +10 kg » ; en mode modification, la charge a sa propre ligne sous la valeur. Indicateur de progression : à charge égale, il compare les reps ; si la charge a changé, il porte sur la charge (« ↑ +2,5 kg », « ↓ −10 kg »).

**Tentative** : même écran, une seule série, sans repos. Titres et messages disent « tentative » (« Tentative terminée ! », « Récap de la tentative », « Tentative enregistrée ! », « Arrêter la tentative ? »). Le récap compare la valeur au record. Après l'enregistrement, retour à la page de l'exercice.

### 5.0 Barre du haut (visible dans toutes les phases)

- **Durée totale de la séance** depuis le lancement, au format minutes:secondes (ex. « 12:47 »). Elle avance en continu.
- **Bouton son** : active ou coupe tous les bips de la séance. L'icône change selon l'état (haut-parleur actif ou barré).
- **Bouton ✕ (abandonner)**, aussi déclenché par le bouton retour d'Android (qui ne quitte donc jamais la séance sans prévenir) :
  - S'il n'y a encore eu aucune progression, il quitte immédiatement, sans rien enregistrer.
  - Sinon, il demande confirmation : titre « Arrêter l'entrainement ? », message « Si tu enregistres, les séries restantes prendront les valeurs par défaut (dernière performance ou objectif si première fois). Si tu quittes sans sauvegarder, rien de cette séance ne sera conservé. », et trois boutons :
    - « Arrêter et enregistrer » (bouton feu) : enregistre la séance, les séries restantes prenant les valeurs par défaut, puis quitte ;
    - « Quitter sans sauvegarder » (destructif) : quitte sans rien enregistrer, pas même les séries déjà faites ;
    - « Annuler » (lien) : referme la boîte et reprend la séance.
- **Barre de progression** : proportion des séries terminées.
- **Pourcentage de progression** (ex. « 40% »). Il atteint 100 % dans la phase Récap.

### 5.1 Phase Exercice

**Éléments communs aux deux types d'exercice**
- **Indicateur de série** : « Série 2 / 4 ».
- **Nom de l'exercice**, élément principal (ex. « Pompes »).
- **Objectif** : « Objectif : 12 reps » ou « Objectif : 45 sec ». L'objectif est la valeur réalisée la dernière fois sur cette série, ou l'objectif programmé si c'est la première fois.
- **Mention « (première fois sur cette série) »**, seulement s'il n'y a pas d'historique pour cette série.
- **Record** : une icône trophée suivie de la valeur (ex. « 14 reps »), ou de « — » s'il n'y en a pas encore. Pour les lecteurs d'écran : « Record sur cette série : 14 reps ».

**Exercice de type répétitions**
- **Bouton « Série terminée »** → passe à la phase Révision, avec l'objectif comme valeur réalisée.

**Exercice de type temps** : trois états successifs, toujours sur le même écran.
1. **Prêt** : **bouton « Lancer le chrono »**.
2. **Décompte** : un grand chiffre qui descend jusqu'à 1, une seconde par chiffre, à partir de la durée réglée dans Paramètres › Séances (§12, 5 s par défaut). Ce temps laisse le pratiquant se mettre en position. Un bip court sonne à chacune des 5 dernières secondes, puis un bip différent à 0. Aucun bouton. Avec un décompte de 0 s, le chrono part directement.
3. **Chrono** : le temps écoulé **qui monte**, au format minutes:secondes (ex. « 0:37 »), et un **bouton « Terminé »**. Un bip sonne quand le chrono atteint l'objectif, mais le chrono continue au-delà : il n'y a pas de limite. « Terminé » passe à la phase Révision, avec le temps réalisé.

### 5.2 Phase Révision / repos (entre deux séries)

- **Rappel de la série terminée** : « Résultat — Pompes, série 2 ».
- **Réglage de la valeur réalisée**, modifiable avant de continuer :
  - **Bouton −** et **bouton +** : un appui change la valeur de 1. Un appui maintenu répète le changement en continu, ce qui sert pour les longues durées. La valeur ne descend pas sous 0.
  - **Champ numérique** avec la valeur, modifiable directement au clavier.
  - **Unité** : « reps » ou « sec ».
- **Rappel de la fois précédente**, en bas de la carte : « La dernière fois : 9 reps » (avec la charge pour un exercice chargé : « 9 reps · +10 kg »). Première fois sur cette série : « Objectif : 10 reps · première fois ». Pour une tentative : « Record à battre : … ».
- **Si ce n'est pas la dernière série** :
  - Libellé **« Repos »**.
  - **Compte à rebours du repos** au format minutes:secondes. Il descend jusqu'à 0:00, puis s'arrête et attend : il n'y a pas d'enchaînement automatique. Un bip sonne à la fin du repos.
  - **Aperçu de la série suivante** : « À suivre : Tractions — série 1/3 (8 reps) ».
  - **Bouton « Passer »** pendant le repos, qui devient **« Continuer »** quand le repos est terminé. Les deux mènent à la phase Exercice de la série suivante.
- **Si c'est la dernière série** :
  - Texte **« Séance terminée ! »**.
  - **Bouton « Passer au récap »** → phase Récap.

### 5.3 Phase Récap (fin de séance)

- **Titre** : « Récap de la séance ».
- **Bouton « Modifier »**, qui devient **« Valider »** en mode modification. Il bascule entre le mode affichage et le mode modification.
- **Une carte par bloc d'exercice**, dans l'ordre de l'entrainement. La liste défile quand elle est longue.
  - **Nom de l'exercice.**
  - **Une ligne par série** : libellé « Série N », la valeur réalisée, l'unité (« reps » / « sec »), puis :
    - **en mode affichage**, un **indicateur de progression** par rapport à la dernière fois :
      - **mieux qu'avant** : flèche vers le haut + écart positif (ex. « +2 ») ;
      - **moins bien** : flèche vers le bas + écart négatif (ex. « −1 ») ;
      - **pareil** : « = » ;
      - **première fois** sur cette série : « 1ʳᵉ fois ».
      - Le « mieux » et le « moins bien » doivent se reconnaître immédiatement l'un de l'autre.
    - **en mode modification**, la valeur devient un **champ numérique** modifiable, et l'indicateur de progression est masqué. Il est recalculé quand on valide.
- **Bouton « Enregistrer et terminer »**. Pendant l'enregistrement, son libellé devient « Enregistrement... » et il ne réagit plus, pour éviter un double enregistrement.
  - Succès : boîte « Séance enregistrée ! » / « Bien joué 💪 », bouton « OK », puis retour au Détail de l'entrainement (ou à la page de l'exercice pour une tentative).
  - Échec : boîte « Erreur » / « La séance n'a pas pu être enregistrée. », et on reste sur le récap.

### 5.4 États particuliers

- **Chargement** : texte « Chargement... ».
- **Entrainement sans exercice** : texte « Aucun exercice dans cet entrainement. » (cas où il ne contient que des repos).

---

## 6. Chrono seul

**Accès** : onglet « Chrono ».
Pas d'en-tête natif. L'écran reste allumé tant qu'on est sur cet onglet.

Il s'agit du même chrono que pour les exercices de type temps de la séance, mais sans informations d'exercice, et avec un décompte réglable.

**Éléments permanents**
- **Titre** : « Chrono ».
- **Bouton son** : active ou coupe les bips. L'icône change selon l'état (haut-parleur actif ou barré).

**Zone principale** : quatre états successifs.
1. **Prêt**
   - **Libellé « Décompte »** + **champ numérique** + unité « sec ». À l'ouverture de l'appli, il vaut le décompte réglé dans Paramètres › Séances (§12, 5 s par défaut), et le suit tant qu'on ne le modifie pas ici. Une valeur tapée ici sert jusqu'à la fermeture de l'appli, sans changer le réglage. La valeur 0 est acceptée et lance directement le chrono.
   - **Bouton « Lancer le chrono »**.
2. **Décompte** : un grand chiffre qui descend jusqu'à 1. Un bip court sonne à chacune des 5 dernières secondes, puis un bip différent à 0. Aucun bouton.
3. **Chrono** : le temps écoulé qui monte, **au centième de seconde** (format « 1:23.45 », défilement fluide), et un **bouton « Terminé »**.
   - Au-delà d'une heure, le format devient « 1:02:37.45 ».
   - Les chiffres sont affichés dans une police d'afficheur 7 segments à chasse fixe (DSEG7 Modern), pour que le temps ne bouge pas en défilant. Leur taille diminue au-delà d'une heure, puis au-delà de 10 heures, pour tenir dans le cadran.
4. **Terminé**
   - **Libellé « Temps »** + le temps final au centième (ex. « 1:23.45 »).
   - Deux boutons côte à côte :
     - **« Recommencer »** → retour à l'état Prêt (la valeur du décompte est conservée) ;
     - **« Reprendre »** (bouton feu) → le chrono repart directement, sans décompte, à partir du temps affiché. Quand on l'arrête à nouveau, la ligne de ce chrono est mise à jour dans l'historique (pas de nouvelle ligne).

**Historique (sous la zone principale)**
- **Menu dépliable « Historique (N) »**, où N est le nombre de chronos, avec un indicateur déplié / replié. Il est replié par défaut.
- **Déplié et vide** : « Aucun chrono pour l'instant. »
- **Déplié avec des chronos** : une ligne par chrono, du plus récent au plus ancien, avec :
  - le **numéro** (« #3 ») ;
  - la **durée** au centième (« 1:23.45 ») ;
  - l'**heure** à laquelle il a été arrêté (« 14:32 »).
- La liste défile si elle est longue.
- L'historique ne dure que le temps d'utilisation de l'appli : il est vidé quand on la ferme complètement.

---

## 7. Modale de sélection d'exercice

**Accès** : bouton « + Exercice » des écrans Création et Duplication. Elle s'ouvre par-dessus l'écran, et le bouton retour d'Android la ferme.

**Éléments**
- **Champ de recherche** (exemple affiché quand il est vide : « Rechercher un exercice... »). Le clavier s'ouvre automatiquement à l'ouverture de la modale.
- **Liste des exercices** de la bibliothèque dont le nom contient le texte recherché, sans tenir compte des majuscules ni des accents (« developpe » trouve « Développé »). 20 au maximum, triés par nom dans l'ordre alphabétique français. Sans recherche, ce sont les 20 premiers. Les exercices archivés (§9) ne sont pas proposés.
  - Chaque ligne : **nom de l'exercice** + **type** (« Répétitions » ou « Temps »).
  - Appui → ajoute l'exercice à l'entrainement et ferme la modale.
- **Section de création**, visible dès qu'un texte est saisi, sauf si un exercice porte exactement ce nom (sans tenir compte des majuscules) :
  - Texte « Aucun résultat ? Créer "texte saisi" ».
  - **Choix du type**, deux options exclusives : « Répétitions » (sélectionnée par défaut) et « Temps ». L'option choisie est mise en évidence.
  - **Bouton « Créer et ajouter »** → crée l'exercice dans la bibliothèque, l'ajoute à l'entrainement, ferme la modale.
  - **Type de charge** : sélecteur « Poids du corps » | « Lesté » | « Élastique », « Poids du corps » par défaut (mêmes champs que la feuille « Nouvel exercice », §10).
  - Si le nom est déjà pris (sans tenir compte des majuscules) : « Un exercice porte déjà ce nom. », rien n'est créé.
  - Les lignes de résultat affichent aussi la pastille « Lesté » ou « Élastique ».
- **Clavier ouvert** : la boîte s'arrête juste au-dessus du clavier, et les résultats et la section de création défilent ensemble entre le champ de recherche et « Annuler ».

### Choix d'un élastique

Champ en creux qui affiche l'élastique choisi (« Vert −15 kg », « Sans élastique ») avec un chevron. Un appui ouvre une feuille du bas :
- Titre « Choisir un élastique ».
- Les élastiques non archivés, du plus aidant au moins aidant (nom + « −15 kg »), puis l'option « Sans élastique » (0 kg) en dernier, puisqu'elle n'aide pas du tout. L'option choisie est en relief avec une coche. Un appui choisit et ferme.
- Liste vide : « Aucun élastique pour l'instant. Crée le premier ci-dessous. »
- Bouton « + Nouvel élastique » → formulaire dans la même feuille : titre « Nouvel élastique », explication « La résistance sert à comparer tes élastiques : plus elle est forte, plus l'élastique aide. », champs « Nom » (« Ex: Vert ») et « Résistance » (kg, décimal), bouton « Créer et choisir », lien « Annuler ». Erreurs : « Indique la résistance de l'élastique, en kg. », « Un élastique porte déjà ce nom. »
- **Lien « Annuler »** → ferme la modale sans rien ajouter.

---

## 8. Onglet Exercices — liste des exercices

**Accès** : onglet « Exercices ».
Pas d'en-tête natif : l'écran affiche son propre titre.

**Éléments**
- **Titre** : « Mes exercices ».
- **Champ de recherche** (exemple affiché quand il est vide : « Rechercher un exercice... »).
  - Il filtre la liste au fil de la frappe, sur le nom, sans tenir compte des majuscules ni des accents.
  - Le clavier ne s'ouvre pas automatiquement, contrairement à la modale de sélection.
- **Liste des exercices**, par ordre alphabétique français. Elle défile, avec un léger fondu en bas qui signale la suite. Les exercices archivés (§9) n'y figurent pas.
  - Chaque ligne affiche :
    - le **nom** de l'exercice ;
    - le **type de mesure** : « Répétitions » ou « Temps » ;
    - un **badge de charge** : « Lesté » ou « Élastique », rien si la charge est « Poids du corps » ;
    - un chevron.
  - Aucun record n'est affiché dans la liste : il est sur la page de l'exercice.
  - Appui → ouvre la **page de l'exercice** (§9).
- **Bouton « + Nouvel exercice »**, au-dessus de la barre d'onglets → ouvre la feuille de création (§10).

**État vide** (aucun exercice dans la bibliothèque) :
- Le champ de recherche est masqué.
- Une icône, puis le texte « Aucun exercice pour l'instant. »
- En dessous : « Crée ton premier exercice ici, ou ajoute-le directement en construisant un workout. »
- Le bouton « + Nouvel exercice » reste affiché.

**Aucun résultat de recherche** (non dessiné) : texte « Aucun exercice ne correspond à « texte saisi ». » **[À valider]** On pourrait y ajouter un lien « Créer « texte saisi » » qui ouvre la feuille de création avec le nom prérempli, comme dans la modale de sélection.

La liste se recharge chaque fois qu'on revient sur l'onglet.

---

## 9. Page d'un exercice

**Accès** : appui sur un exercice dans l'onglet Exercices. (**[À valider]** Elle pourrait aussi s'ouvrir depuis le Détail d'un entrainement, en appuyant sur un bloc exercice.)
**En-tête** :
- à gauche, un **bouton retour** ;
- à droite, un **bouton crayon** (« Modifier l'exercice ») → ouvre la feuille de modification (§10).

Pas de titre dans l'en-tête : le nom est repris en grand dans le contenu.

**Infos**
- **Nom de l'exercice**, en grand.
- **Pastille du type de mesure** : « Répétitions » ou « Temps ».
- **Pastille du type de charge** : « Lesté » ou « Élastique ». Aucune pastille si la charge est « Poids du corps ».

**Records** (deux cartes côte à côte pour un exercice chargé, une carte pleine largeur sinon)
- **Carte « Charge max »** (lesté / élastique) :
  - libellé « Charge max », avec une icône trophée ;
  - valeur : charge en grand + reps ou temps (ex. « +32 kg » « × 3 », « −15 kg » « × 4 ») ;
  - pour un élastique, son nom (ex. « Vert ») devant la date ;
  - la **date** (ex. « 18 nov. 2026 ») ;
  - l'**origine** : le nom du workout (ex. « Push day », icône `dumbbell`) ou « Tentative » (icône `target`).
- **Carte « Volume max »** (lesté / élastique) :
  - libellé « Volume max » ;
  - valeur : reps ou temps en grand (ex. « 15 reps ») ;
  - la charge utilisée puis la date (ex. « +5 kg · 2 oct. 2026 », « Jaune −25 kg · 4 nov. ») ;
  - l'origine.
- **Carte « Record »** (exercice sans charge) : libellé « Record », valeur (ex. « 42 reps », « 65 sec »), date et origine.
- **Sans record** : la valeur est « — » et le texte « Pas encore de record » remplace la date et l'origine.

En cas d'égalité, le record garde **la première date** où il a été atteint. **[À valider]**

**Action principale**
- **Bouton « Faire une tentative »** (icône `target`) → lance l'écran **Séance** (§5) pour **une seule série** de cet exercice, avec le record comme objectif. **[À valider]** Pour un exercice chargé, l'objectif est la charge max (même charge, reps ou temps à battre).
- **Ligne sous le bouton** :
  - avec un record : « Objectif : battre +32 kg × 3 ». Pour un élastique : « Objectif : battre −15 kg × 4 (élastique Vert) ». Sans charge : « Objectif : battre 42 reps ».
  - sans record : « Pas encore d'objectif : tu indiqueras ta charge à la fin de la série. » (exercice chargé : la charge se saisit en phase Révision, comme en séance). Pour un exercice sans charge, cette ligne est masquée.

**Graphique « Évolution »**
- **Titre** : « Évolution ⌄ ». Le titre est aussi un **menu** qui choisit la vue du graphique : un appui ouvre, juste sous le titre, une petite liste ; l'option affichée a une coche, chaque option a une ligne d'explication, et un appui à côté ferme le menu. Avec une seule séance en tout, le titre reste un simple « Évolution », sans menu.
  - **« Évolution »** (par défaut) : « La meilleure série de chaque séance ». C'est le graphique décrit ci-dessous.
  - **Vues Records** : seules les séances où le record a été **battu** (strictement : une égalité ne compte pas), sur tout l'historique. Le premier point est la toute première séance, le dernier est le record actuel. Le sélecteur de période est masqué.
    - Exercice sans charge : une vue **« Records »** (« Seulement les séances où tu as battu ton record de reps », « … de temps »).
    - Exercice chargé : **« Records de charge »** (« Chaque point bat le précédent : une charge plus lourde, ou la même avec plus de reps » ; « moins d'aide » pour un élastique) et **« Records de volume »** (« Chaque point bat le précédent : plus de reps, ou autant avec une charge plus lourde »).
    - Une seule courbe monte toujours : la charge en Records de charge, les reps (ou le temps) en Records de volume.
    - Un seul record : le point seul, puis « Ton premier record n'a pas encore été battu : la courbe apparaîtra dès que tu feras mieux. »
  - Quand le titre est long (« Records de volume »), la légende passe sur la ligne suivante.
- **Légende** à droite du titre, non cliquable, dessinée dans la couleur de la courbe des reps : un trait avec un point plein suivi de « Workout », un trait avec un point creux suivi de « Tentative ».
- **Un seul graphique pour toutes les performances** : les séances de workout et les tentatives sont sur les mêmes courbes.
- **Sélecteur de période**, sous le titre : « Semaine » | « 1 mois » | « 6 mois » | « 1 an » | « Max » (sélecteur à options compact). À l'ouverture : « 6 mois » s'il contient au moins deux séances, sinon « Max ». Masqué s'il n'y a qu'une séance en tout.
  - Période sans séance : « Aucune séance sur cette période. »
  - Période avec une seule séance : le point seul, puis « Une seule séance sur cette période : choisis une période plus longue pour voir la courbe. »
- **Beaucoup de points** sur la période : quand deux points seraient à moins de 14 dp l'un de l'autre, on n'en dessine qu'un sur deux (ou un sur trois, etc.), en partant du dernier, qui est toujours affiché. Les points gardent leur taille, la courbe passe par toutes les séances, et le point touché est toujours affiché.
- **Un point par séance ou tentative** où l'exercice a été fait, sur un axe de dates.
  - **[À valider]** Chaque point représente **la meilleure série de la séance selon la règle Charge max** : la plus lourde, puis le plus de reps. Pour un exercice sans charge, c'est la série avec le plus de reps ou de temps.
- **Deux courbes, l'une au-dessus de l'autre**, sur le même axe de dates :
  - **« Reps »** ou **« Temps (sec) »** : les reps (ou le temps) de cette série ;
  - **« Charge (kg) »** pour un exercice lesté, ou **« Aide de l'élastique (kg) »** pour un exercice à élastique : la charge de cette série. Sous la courbe élastique : « Plus la courbe monte, moins l'élastique aide. 0 = sans élastique. »
  - Pour un exercice sans charge, seule la première courbe est affichée, plus haute.
  - L'échelle de chaque courbe (trois graduations rondes) part de sa **plus petite valeur, pas de 0** : on voit bien les écarts autour de 10 reps ou entre 70 et 80 kg. Le 0 (sans lest, sans élastique) n'apparaît que s'il fait partie des valeurs.
- **Les points issus d'une tentative** sont creux, ceux issus d'un workout sont pleins. La différence passe par la forme, pas par la couleur.
- **Axe des dates** : première date, date du milieu, dernière date (ex. « 2 oct. », « 30 oct. », « 18 nov. »). Les points sont espacés régulièrement, un par séance.
- **Appui sur le graphique** : sélectionne le point le plus proche (point grossi, trait vertical en pointillés) et affiche au-dessus du graphique « 18 nov. 2026 — 3 reps · +32 kg · Tentative ». Un second appui sur le même point le désélectionne.
- **Un seul point** : le point est affiché seul, avec sa valeur au-dessus (ex. « 65 sec ») et sa date. En dessous : « Un seul point pour l'instant : la courbe apparaîtra dès la prochaine séance. »
- **Jamais réalisé** : à la place du graphique, une icône, le titre « Pas encore réalisé » et le texte « Fais une tentative ou ajoute-le à un workout : ta progression s'affichera ici. »
- **Réalisé seulement avant le passage sur élastique** (toutes ses séances sont à « élastique inconnu », §10) : titre « Pas encore réalisé sur élastique », texte « Tes séances d'avant le passage sur élastique ne comptent pas : ta progression s'affichera dès ta prochaine séance. »

**Supprimer / archiver** (non dessiné), bouton en relief au texte rouge-orangé en bas de la page, sous le graphique :
- **Exercice jamais utilisé** (dans aucun workout, aucune série réalisée, tentatives comprises) : bouton « Supprimer l'exercice » (icône `trash-2`). Confirmation « Supprimer « Nom » ? » / « Il n'a jamais été utilisé : il sera supprimé définitivement. », boutons « Supprimer » (destructif) et « Annuler ».
- **Sinon** : bouton « Archiver l'exercice » (icône `archive`). Confirmation « Archiver « Nom » ? » / « Cet exercice est utilisé dans N workouts (ou : a déjà été réalisé) : il sera archivé, pas supprimé. Il disparaîtra de ta liste d'exercices et ne sera plus proposé dans un nouveau workout. Tes workouts, ton historique et tes records restent intacts. », boutons « Archiver » (destructif) et « Annuler ».
- Après l'action, retour à l'onglet Exercices. Échec : « Erreur » / « L'exercice n'a pas pu être supprimé. » (ou « archivé »).
- Un exercice archivé continue de fonctionner dans les workouts qui l'utilisent (détail, séance, historique, duplication). Son nom redevient libre : en créer un nouveau du même nom donne un exercice neuf, sans historique. Il se restaure depuis Paramètres › Archives (§12).

**Variantes dessinées** : `Exercice-reps` (Pompes, sans charge), `Exercice-leste` (Dips), `Exercice-elastique` (Muscle-up), `Exercice-un-point` (Planche, mesure en temps, un seul point), `Exercice-jamais` (Pistol squat, lesté, jamais réalisé).

**État de chargement** : texte « Chargement... ».

L'écran se recharge chaque fois qu'on y revient, par exemple après une tentative ou une modification.

---

## 10. Modifier / créer un exercice (feuille du bas)

**Accès** :
- **Modification** : bouton crayon de la page d'un exercice.
- **Création** : bouton « + Nouvel exercice » de l'onglet Exercices et, plus tard, « Créer et ajouter » de la modale de sélection d'exercice.

Les deux variantes utilisent le **même composant**.

**Titre** : « Modifier l'exercice » en modification, « Nouvel exercice » en création.

**Champs**
- **« Nom »** + champ texte (exemple affiché quand il est vide en création : « Ex: Tractions »). Toujours modifiable.
- **« Type de mesure »** : sélecteur « Répétitions » | « Temps ». « Répétitions » par défaut en création.
- **« Type de charge »** : sélecteur « Poids du corps » | « Lesté » | « Élastique ». « Poids du corps » par défaut en création.

**Règle de verrouillage**

Un champ verrouillé **n'est pas affiché**. La feuille ne montre que ce qui peut encore changer.

| Situation | Champs affichés | Texte affiché |
|---|---|---|
| Création, ou exercice **jamais réalisé** | Nom, Type de mesure, Type de charge | Sous le titre, en modification seulement : « Jamais réalisé : tout reste modifiable. » |
| **Déjà réalisé**, charge « Poids du corps » | Nom, Type de charge (modifiable **une seule fois**, vers « Lesté » ou « Élastique ») | Sous la charge, dès qu'on choisit Lesté ou Élastique : « Possible une seule fois : une fois enregistrée, la charge ne pourra plus changer. » |
| **Déjà réalisé**, charge « Lesté » ou « Élastique » | Nom seul | — |

Dans le cas « Déjà réalisé, au poids du corps », revenir sur « Poids du corps » avant d'enregistrer annule le changement, et l'avertissement disparaît.

**Actions**
- **Bouton « Enregistrer »** (« Créer l'exercice » en création).
  - Il ne fait rien si le nom est vide.
  - **[À valider]** Si le nom est déjà pris (sans tenir compte des majuscules), il affiche sous le champ « Un exercice porte déjà ce nom. » et n'enregistre pas.
  - Dans le cas « Déjà réalisé, poids du corps → Lesté / Élastique », il ouvre d'abord la **confirmation** ci-dessous. Sinon, il enregistre, ferme la feuille et recharge la page.
- **Lien « Annuler »** → ferme la feuille sans rien enregistrer.

**Confirmation du passage à une charge** (boîte de dialogue)
- **Titre** : « Passer « Nom » en lesté ? » ou « Passer « Nom » sur élastique ? »
- **Message (lesté)** : « Cet exercice a déjà été réalisé. Ce choix est définitif : tu ne pourras plus revenir à « Poids du corps » ni passer à « Élastique ». Tes N séances passées compteront comme faites à +0 kg. »
- **Message (élastique)** : « Cet exercice a déjà été réalisé. Ce choix est définitif : tu ne pourras plus revenir à « Poids du corps » ni passer à « Lesté ». Tes N séances passées resteront dans l'historique, mais sans compter pour tes records ni le graphique : on ne sait pas quel élastique tu utilisais. »
  - Ces séances sont marquées « élastique inconnu » : elles s'affichent avec « Élastique inconnu » dans l'historique du workout, et ne comptent ni pour les records, ni pour le graphique, ni pour l'objectif « dernière fois » en séance. Elles comptent toujours pour « déjà réalisé » (verrouillage, archivage).
  - Au poids du corps → lesté, rien de tel : le poids du corps vaut bien +0 kg.
- **Boutons** :
  - « Passer en lesté » ou « Passer sur élastique » (bouton feu) : enregistre, ferme la boîte et la feuille ;
  - « Annuler » (lien) : referme la boîte, la feuille reste ouverte avec les choix en cours.

La confirmation n'apparaît qu'à l'enregistrement, pas au moment où l'on touche l'option. On peut ainsi hésiter sans être interrompu.

**Variantes dessinées** : `Edition-libre` (jamais réalisé), `Edition-premiere-charge` (déjà réalisé, au poids du corps), `Edition-confirmation`, `Edition-verrouille` (déjà réalisé avec charge : nom seul).

---

## 11. Profil

**Accès** : onglet « Profil ».
Pas d'en-tête natif : l'écran affiche son propre titre. Il défile si l'écran est petit.

**En-tête**
- **Titre** : « Profil ».
- À droite, **bouton Paramètres** en relief (icône `settings`, sans texte ; pour les lecteurs d'écran : « Paramètres »). Il ouvre la page Paramètres (§12).

**Identité**, centrée sous l'en-tête :
- **Photo de profil** dans un disque en relief, creusé au centre. Sans photo : une flamme feu sur une braise qui « respire » lentement (3,2 s). Pour les lecteurs d'écran : « Pas de photo de profil ».
- **Pseudo** sous la photo, en dégradé feu, sur une ligne (coupé par « … » s'il est trop long).
  - Sans pseudo : le mot « Pseudo » en gris (texte tertiaire), sans autre explication.
- La photo et le pseudo se règlent dans la page Paramètres (§12). Ils sont relus à chaque retour sur l'onglet.

**Flamme des semaines**, sous le pseudo (maquettes `Profil` et `Profil-vide`) :
- **Pastille en relief** : petite flamme, nombre de semaines d'affilée, « semaines d'affilée » (« semaine » à 0 ou 1).
  - Allumée (1 semaine et plus) : flamme en dégradé feu avec une lueur, nombre en dégradé feu.
  - Éteinte (0) : flamme grise, nombre et texte gris.
- Dessous, **la semaine en cours** : une barre de segments, **un par séance de l'objectif** (allumés en dégradé feu à mesure des séances), et **en dessous** « **2 / 3** séances cette semaine » (le même texte flamme éteinte ; sous les segments plutôt qu'à côté, comme dans la maquette, car avec 7 séances la ligne déborde). Au-delà de l'objectif, tous les segments sont allumés et le compte continue (« 4 / 3 »).
- Pour les lecteurs d'écran : « Flamme : 12 semaines d'affilée. Cette semaine : 2 séances sur 3. »
- **Règle** :
  - Une semaine va du **lundi au dimanche**, en heure locale. Elle compte si elle a au moins N **séances d'entrainement** (N = « Séances par semaine », Paramètres › Séances, 3 par défaut).
  - **Séance au feeling** : **6 tentatives en 2 h au plus** comptent aussi comme une séance, **pour la flamme seulement** (pas dans les Statistiques). Une longue séance ne compte qu'une fois : la suivante commence après une pause de plus de 2 h. Les tentatives faites à moins de 2 h d'un entrainement (avant ou après) font partie de cet entrainement et n'ajoutent rien.
  - La flamme = nombre de semaines d'affilée qui ont compté, jusqu'à la semaine dernière. **La semaine en cours ne l'éteint jamais** : elle s'ajoute dès que l'objectif est atteint. Une semaine ratée (finie sous l'objectif) remet à 0.
  - Changer l'objectif recalcule toute la flamme avec le nouvel objectif, semaines passées comprises.
  - La meilleure flamme (la plus longue suite de semaines qui ont compté) est dans la carte « Statistiques ».

**Carte « Activité »**
- **Titre** : « Activité ».
- **Sélecteur d'année**, à droite du titre : flèche ‹, l'année (« 2026 »), flèche ›. On remonte jusqu'à l'année de la première séance ; on ne dépasse pas l'année en cours. Une flèche qui ne mène nulle part est grisée et inactive. Pour les lecteurs d'écran : « Année précédente, 2025 », « Année suivante, 2027 ».
- **Résumé** sous le titre : « 106 jours d'entraînement en 2026 », « 1 jour d'entraînement en 2026 », ou « Aucune séance en 2026 ».
- **Calendrier**, façon GitHub : **une case par jour** de l'année, une colonne par semaine (du lundi au dimanche).
  - À gauche, les jours : « Lun », « Mer », « Ven », « Dim » (une ligne sur deux).
  - Au-dessus, les mois abrégés (« janv. », « févr. », « mars », « avr. », « mai », « juin », « juil. », « août », « sept. », « oct. », « nov. », « déc. »), au-dessus de la semaine qui contient le 1er du mois.
  - La grille est plus large que l'écran : elle **défile horizontalement**, avec un fondu à gauche. À l'ouverture, elle montre la semaine en cours et la suivante (année en cours) ou la fin de l'année (année passée).
  - **Intensité d'une case** : 1 série réalisée = 1 point, en séance comme en tentative. Cinq niveaux, à **paliers fixes** (une case garde le même sens d'une année à l'autre) :

    | Séries dans la journée | Niveau |
    |---|---|
    | 0 | 0 : case éteinte |
    | 1 à 5 | 1 : tentatives, petite séance |
    | 6 à 14 | 2 |
    | 15 à 24 | 3 : séance normale (4 à 6 exercices de 3 séries) |
    | 25 et plus | 4 : grosse journée, case qui brille |

  - Les jours à venir sont grisés. **Aujourd'hui** a un contour gris. Le **jour choisi** a un contour clair.
  - Un jour compte selon l'heure locale : une séance à 0 h 30 compte pour ce jour-là.
  - **Appui sur une case** (passée ou aujourd'hui) : la choisit et affiche son détail. Les cases futures et hors de l'année ne réagissent pas.
- **Détail du jour choisi**, dans un bandeau en creux sous le calendrier : la case du jour, puis « Mer. 9 déc. · 24 séries · Push day ».
  - Plusieurs séances le même jour : les workouts séparés par des virgules, puis les tentatives (« Push day, Pull day, 2 tentatives »).
  - Jour sans séance : « Lun. 7 déc. · Aucune séance ».
  - Par défaut, le jour choisi est le **dernier jour actif** de l'année affichée. Changer d'année revient à ce choix par défaut.
- **Année sans aucune séance** : pas de jour choisi ; le bandeau affiche une petite flamme et « Chaque séance allumera une case. »
- **Légende**, en bas : « Séries par jour » à gauche ; à droite, « 0 », les cinq niveaux, « 25+ ». (La maquette dit « Moins » / « Plus », remplacé car peu parlant.)

L'activité se recharge chaque fois qu'on revient sur l'onglet, par exemple après une séance.

**Carte « Derniers records »**, sous l'activité :
- **Titre** : « Derniers records ».
- Les **3 derniers records battus**, du plus récent au plus ancien, séparés par un filet. Chaque ligne :
  - à gauche, un trophée orange dans un petit creux ;
  - le nom de l'exercice (coupé par « … » s'il est trop long), et dessous le record et sa date : « Charge max · 18 déc. », « Volume max · 9 déc. » ou « Record · 9 déc. » (avec l'année si ce n'est pas l'année en cours) ;
  - à droite, la nouvelle valeur en dégradé feu (« +32 kg × 3 », « −15 kg × 4 », « 42 reps », « 45 sec »), et dessous « avant +30 kg × 3 ».
  - **Appui** → page de l'exercice (§9).
- Ce sont les records de la page d'un exercice (§9), toutes séances et tentatives confondues : **Charge max** et **Volume max** pour un exercice chargé, **Record** sinon.
  - Un record est **battu** quand une séance fait strictement mieux que le record d'avant. La toute première séance d'un exercice n'en bat aucun ; une égalité non plus.
  - Une séance qui bat la charge max et le volume max n'a qu'une ligne, « Charge max ».
  - Les exercices archivés et les séries à charge inconnue (§10) ne comptent pas.
- **Aucun record battu** : un trophée gris, « Aucun record battu pour l'instant. », puis « Dès que tu dépasses une de tes meilleures perfs, elle s'affiche ici. ».
- Rechargée à chaque retour sur l'onglet.

**Carte « Statistiques »**, sous les derniers records :
- **Titre** : « Statistiques ». Dessous : « Depuis le 15 déc. 2025 » (date de la toute première séance ou tentative), ou « Aucune séance pour l'instant ».
- **Six cases en creux**, sur deux colonnes : un libellé gris, puis la valeur en dégradé feu (grise si elle vaut 0), parfois suivie d'une unité grise.

  | Case | Ce qui compte |
  |---|---|
  | Séances | Séances d'entrainement avec au moins une série (pas les tentatives) |
  | Séries | Toutes les séries réalisées, tentatives comprises (comme le calendrier) |
  | Répétitions | Somme des reps des exercices en reps (pas ceux en secondes) |
  | Temps d'entraînement | Durée totale des séances et tentatives : « 45 min » sous l'heure, « 2,5 h » sous 10 h, puis « 65 h ». 0 → « 0 h ». |
  | Records battus | Nombre total de records battus (mêmes règles que la carte « Derniers records ») |
  | Meilleure flamme | Plus longue flamme, en « sem. » |

  - Grands nombres à la française : « 18 240 ».
  - **Durée d'une séance** : du lancement de la séance à l'arrivée sur le récap (le temps passé sur le récap ne compte pas) ; si on arrête en cours, jusqu'à l'arrêt. Elle n'est enregistrée que depuis le schéma v10 : **les séances plus anciennes ne comptent pas dans le temps** (durée inconnue).
- Rechargée à chaque retour sur l'onglet.

**Variantes dessinées** : `Profil` (année active, un jour choisi), `Profil-vide` (aucune séance dans l'année).

---

## 12. Paramètres

**Accès** : bouton ⚙ de l'onglet Profil. Pas de maquette pour l'instant : l'écran reprend les éléments des écrans existants (en-tête avec retour, cartes en relief, champs en creux).
**En-tête** : bouton retour et titre « Paramètres ».

**Pas de bouton « Enregistrer »** : chaque modification s'enregistre seule. Quitter la page (retour ou bouton retour d'Android) ne perd rien.

La page est faite de sections, dans cet ordre : « Général », « Séances », « Profil », « Archives », « Données ».

Tous les réglages sont enregistrés dans la base : ils sont conservés quand on ferme complètement l'appli.

**Textes courts** (demande de l'utilisateur) : pas d'explication sous les réglages, sauf une courte phrase quand le réglage n'est pas évident ; messages des boîtes réduits à l'essentiel.

### Section « Général »

Une carte avec deux réglages.

**Volume des sons**
- Libellé « Volume des sons », précédé d'une icône qui suit le volume : `volume-x` à 0, `volume-1` sous 50 %, `volume-2` au-dessus.
- À droite du libellé, la valeur : « 80 % », ou « Coupé » à 0.
- Dessous, un **curseur** de 0 à 100 %, par pas de 5 %. On fait glisser le bouton ou on touche le rail : la valeur va à l'endroit touché. Pour les lecteurs d'écran : « Volume des sons », réglable par pas de 10 %.
- Le volume est **enregistré au lâcher du curseur**, puis un **bip d'essai** sonne au nouveau volume (sauf à 0). Il se superpose à la musique sans la couper.
- Par défaut : 100 % (le volume d'avant ce réglage).
- Il s'applique à tous les sons de l'appli, y compris sur un écran déjà ouvert (onglet Chrono). Il s'ajoute au bouton son on/off des écrans : le volume règle la force des sons, le bouton dit s'ils sonnent.

**Vibrations**
- Ligne : icône `vibrate`, libellé « Vibrations », et à droite un **interrupteur** (rail creusé, rempli du dégradé feu quand il est activé ; bouton rond en relief qui glisse).
- **Activé par défaut.** Enregistré à chaque changement. À l'activation, une vibration d'essai.
- Le téléphone vibre **avec chaque son de séance** (voir « Sons ») : petite vibration à chacune des 5 dernières secondes du décompte, longue à 0 ; double vibration à l'objectif atteint ; double vibration plus longue en fin de repos. Dans les séances, les tentatives et l'onglet Chrono.
- Indépendant du bouton son on/off des écrans : son coupé, le téléphone vibre quand même.

### Section « Séances »

Une carte avec quatre réglages.

**Séances par semaine**
- Libellé « Séances par semaine », réglage − / champ / + (sans unité). De **1 à 7**, **3 par défaut**, enregistré à chaque changement.
- Dessous : « Pour garder ta flamme. »
- Nombre de séances (d'un entrainement ou au feeling, §11) à faire dans une semaine pour qu'elle compte dans la flamme du Profil (§11). Le Profil suit tout de suite un changement.

**Décompte avant un chrono**
- Libellé « Décompte avant un chrono », puis un réglage − / champ / + (le même que dans la phase Révision d'une séance, en plus petit), suivi de l'unité « s ».
- De **0 à 60 s**, **5 s par défaut**. Un appui sur − ou + change la valeur de 1, un appui maintenu répète ; le champ se modifie aussi au clavier (une valeur trop grande est ramenée à 60).
- Enregistré **à chaque changement**.
- Sous le réglage : « Aussi la valeur de départ du Chrono. »
- Il fixe la durée du décompte des exercices en temps (séances et tentatives, §5.1), et la valeur proposée par l'onglet Chrono (§6). À 0, le chrono part directement.

**Repos entre les séries** et **Durée d'un bloc repos**
- Même réglage − / champ / + suivi de « s », sous les libellés « Repos entre les séries » et « Durée d'un bloc repos ».
- De **0 à 600 s** (10 min), **60 s** et **90 s par défaut** (les valeurs d'avant ce réglage). Un appui sur − ou + passe au **multiple de 5 voisin** (62 → 65 ou 60), un appui maintenu répète ; au clavier, n'importe quelle valeur (trop grande : ramenée à 600).
- Enregistrés **à chaque changement**.
- Sous les deux : « Pour les nouveaux blocs d'un entrainement. »
- Ce sont les valeurs de départ d'un **nouveau** bloc dans la création ou la duplication (§2, §4). Les blocs existants, ceux d'un entrainement dupliqué compris, gardent les leurs.

### Section « Profil »

Une carte avec la photo et le pseudo, tels qu'affichés dans l'onglet Profil.

**Photo**
- À gauche, la **photo de profil** en plus petit (même disque, même flamme sans photo).
- À droite, un bouton **« Choisir une photo »** (icône `image-plus`), qui devient **« Changer la photo »** quand il y en a une.
  - Il ouvre le **sélecteur de photos du téléphone** (galerie seule, pas d'appareil photo), puis un **recadrage carré**. Annuler à l'une de ces étapes ne change rien.
  - La photo est enregistrée dès la fin du recadrage. Elle est **copiée dans l'appli** : la supprimer de la galerie ne l'efface pas du profil.
  - En cas d'échec : boîte « Photo non enregistrée », message « Essaie avec une autre image. ».
- Sous lui, quand il y a une photo, un bouton **« Retirer »** (icône `trash-2`). Il demande confirmation :
  - Titre : « Retirer la photo ? » (sans message)
  - Boutons : « Retirer », « Annuler ».

**Pseudo**
- Libellé « Pseudo », champ en creux, texte d'exemple « Ton pseudo ». **20 caractères au plus.**
- Enregistré **0,6 s après la dernière frappe**, et tout de suite en quittant le champ, en appuyant sur « OK » du clavier ou en quittant la page.
- Une fois enregistré, « ✓ Enregistré » s'affiche à droite du libellé, jusqu'à la frappe suivante.
- Les espaces au début et à la fin sont retirés. Un champ vide = pas de pseudo : le Profil affiche de nouveau « Pseudo » en gris.

### Section « Archives »

Une carte avec deux liens en relief. Les listes peuvent être longues : chacune a sa propre page.

- **« Entrainements archivés »** (icône `dumbbell`) et **« Exercices archivés »** (icône `biceps-flexed`). À droite, le nombre d'éléments archivés (orange, gris à 0), puis un chevron. Le nombre est recompté au retour sur la page.

**Pages « Entrainements archivés » / « Exercices archivés »** (en-tête avec retour et ce titre)
- Une carte par élément, par ordre alphabétique français : nom, et en dessous « 12 séances · dernière le 18 nov. 2026 » (tentatives comprises pour un exercice ; « Jamais réalisé » s'il n'a pas de séance). En bas de la carte, deux boutons côte à côte : **« Restaurer »** (icône `archive-restore`) et **« Supprimer »** (icône `trash-2`, texte rouge-orangé). Les cartes ne s'ouvrent pas.
- **Restaurer** remet l'élément dans ses listes **tout de suite, sans confirmation** (rien n'est effacé, on peut l'archiver de nouveau). Sa carte s'efface et les suivantes remontent.
- Exercice dont le nom est déjà pris par un exercice actif (un « Dips » neuf créé après l'archivage de l'ancien) : pas de restauration, boîte « « Dips » existe déjà » / « Renomme d'abord l'exercice actif du même nom. ».
- Échec : « Restauration impossible » / « Réessaie. ».
- **Supprimer** efface l'élément **pour de bon**, avec ses séances, après confirmation : « Supprimer « Nom » ? » / « Ses 12 séances seront aussi effacées. Action irréversible. » (sans la 1re phrase s'il n'a pas de séance), boutons « Annuler » et « Supprimer » (destructif). Sa carte s'efface.
  - **Entrainement** : ses séances, ses blocs et ses objectifs partent avec lui. Les exercices qu'il utilisait restent.
  - **Exercice** : seulement s'il ne fait partie d'**aucun entrainement**, archivés compris (un entrainement ne se modifie pas : il perdrait un bloc). Sinon, boîte « Impossible de supprimer « Nom » » / « Supprime d'abord cet entrainement : « Push day ». » (« ces entrainements », jusqu'à 4 noms, puis « et N autres »). Un entrainement déjà réalisé s'archive depuis sa page, puis se supprime ici. Supprimé, il emporte ses séries et ses tentatives (une tentative qui contenait aussi un autre exercice garde la série de celui-ci).
  - Tout ou rien : en cas d'échec, « Suppression impossible » / « Rien n'a été supprimé. ».
- Plus de 8 éléments : champ « Rechercher... » au-dessus de la liste (sans majuscules ni accents). Aucun résultat : « Aucun résultat pour « … ». ».
- Liste vide : « Aucun entrainement archivé. » / « Aucun exercice archivé. ».

### Section « Données »

Une carte avec trois boutons en relief (icône + texte).

- **« Sauvegarder mes données »** (icône `download`).
  - Ouvre le **sélecteur de dossier d'Android** (Téléchargements, Drive…). Annuler ne fait rien.
  - Écrit dans ce dossier un fichier **`callisthenie-sauvegarde-AAAA-MM-JJ.json`** qui contient **tout** : entrainements, exercices (archivés compris), séances, tentatives, élastiques, réglages, pseudo et photo de profil. Si le nom existe déjà, Android ajoute « (1) ».
  - Réussite : boîte « Sauvegarde créée », message « « nom du fichier » ».
  - Échec : « Sauvegarde impossible », « Essaie avec un autre dossier. ».
- **« Charger une sauvegarde »** (icône `upload`).
  - Ouvre le **sélecteur de fichier d'Android** (tous types : selon l'appli qui l'a rangé, un .json n'est pas toujours reconnu). Annuler ne fait rien.
  - Le fichier est **entièrement vérifié et préparé** avant toute question. S'il ne convient pas, boîte « Sauvegarde non chargée » avec l'un de ces messages, et rien ne change :
    - « Ce fichier n'est pas une sauvegarde de l'appli. »
    - « Cette sauvegarde est abîmée ou incomplète. »
    - « Mets l'appli à jour pour charger cette sauvegarde. » (sauvegarde d'une version plus récente)
    - « Fichier trop gros pour être une sauvegarde. » (plus de 50 Mo)
    - « Ce fichier n'a pas pu être lu. »
  - Sinon, confirmation :
    - Titre : « Charger cette sauvegarde ? »
    - Message : « Sauvegarde du 19 déc. 2026 : 4 entrainements, 23 exercices, 112 séances, 3 tentatives. » (tentatives seulement s'il y en a), puis « Elle remplacera toutes tes données actuelles. »
    - Boutons : « Remplacer mes données », « Annuler ».
  - Les données sont **remplacées** (pas fusionnées), d'un seul coup : en cas d'erreur, elles restent comme avant (« Tes données n'ont pas changé. »).
  - Ensuite, l'appli **revient d'elle-même à l'Accueil**, tous les écrans relisant les nouvelles données (comme un redémarrage), et affiche la boîte « Sauvegarde chargée » (sans message), bouton « OK ».
  - Une sauvegarde faite par une **version plus ancienne** de l'appli se charge normalement : elle est mise à niveau par les mêmes migrations qu'une vieille base.
- Sous les deux boutons, une petite ligne grise : « Dernière sauvegarde : aujourd'hui », « … : hier », « … : il y a 12 jours » (jours du calendrier), ou « Aucune sauvegarde pour l'instant ».
  - Mise à jour à chaque sauvegarde réussie. Après un chargement, c'est la date de la sauvegarde chargée (les données sont alors celles de ce fichier). La réinitialisation l'efface.
  - Cette date est propre au téléphone : elle n'est pas mise dans le fichier, et ignorée si un fichier en contient une.
- Séparateur, puis **« Réinitialiser l'appli »** (icône `trash-2`, texte rouge-orangé).
  - Confirmation : titre « Réinitialiser l'appli ? », message « Toutes tes données seront effacées définitivement. », boutons « Tout effacer », « Annuler ».
  - Efface toutes les données, la photo et les anciennes copies de la base (voir ci-dessous), puis l'appli **revient d'elle-même à l'Accueil**, comme au premier lancement, et affiche la boîte « Appli réinitialisée » (sans message), bouton « OK ».
- Pendant une opération, les trois boutons sont grisés et le bouton concerné l'indique : « Sauvegarde en cours… », « Vérification en cours… », « Effacement… ».

**Fin des copies automatiques.** Jusqu'à la 1.3.0, l'appli copiait la base avant chaque migration (« callisthenie-sauvegarde-v7.db »…). Ce n'est plus le cas : chaque migration reste annulée entièrement si elle échoue, et la sauvegarde se fait depuis cette section. Les anciennes copies restent sur le téléphone jusqu'à une réinitialisation.

**À venir** dans d'autres sections : gestion des élastiques (point ouvert 4).

---

## Sons (pour information)

Les sons ne sont pas des éléments visuels, mais ils accompagnent certains états de l'interface :

| Moment | Son |
|---|---|
| Décompte avant un chrono (séance et Chrono seul) | Bip court à chacune des 5 dernières secondes, puis bip différent à 0 |
| Chrono d'un exercice temps qui atteint l'objectif (séance) | Bip « objectif atteint » |
| Fin d'un repos (séance) | Bip « fin de repos » |

Les 6 bips du décompte sont dans **une seule piste** (`assets/sounds/countdown.wav`), espacés d'exactement 1 s et lancée une seule fois : le rythme reste régulier. Un décompte plus court (ex. 3 s) démarre plus loin dans la piste. Si on coupe puis remet le son, ou si on quitte puis rouvre l'appli, les bips reprennent au prochain.

Les sons se superposent à la musique d'une autre appli sans la couper. Chaque écran qui en joue a un bouton son on/off. Leur volume se règle dans Paramètres › Général (§12), où l'on peut aussi activer une **vibration** à chacun de ces moments (même son coupé).

---

## Points ouverts

1. ~~Élastiques en négatif~~ : **validé**, implémenté.
2. ~~Point du graphique~~ : **validé**, la meilleure série de chaque séance selon la règle Charge max.
3. ~~Tentative sur un exercice chargé jamais réalisé~~ : **résolu**, la charge se saisit à la fin de la série (phase Révision), comme en séance.
4. **Liste des élastiques** : création sur place depuis le menu de choix (fait). Renommer et archiver viendront avec la page Paramètres.
5. ~~Exercice dont toutes les performances sont supprimées~~ : **validé**, il redevient « jamais réalisé ».
6. ~~Unicité du nom et suppression d'un exercice~~ : **implémentées**. Un nom ne peut servir qu'à un exercice non archivé. Un exercice jamais utilisé est supprimé, sinon archivé (§9).
7. **Recherche sans résultat** dans l'onglet Exercices : faut-il proposer la création directe, comme dans la modale ?
8. **Langue des onglets** : « Workouts » est en anglais, à côté d'« Exercices », « Chrono » et « Profil » en français, et le titre de l'écran est « Mes entrainements ».
9. **Page Paramètres** (§12) : les sections Général (volume des sons), Séances (décompte), Profil (photo, pseudo) et Données (sauvegarde, chargement, réinitialisation) sont faites, sans maquette. Restent la gestion des élastiques (point 4) et la maquette de la page.
10. ~~Réactiver un exercice archivé~~ : **implémenté**, avec l'archivage des entrainements (Paramètres › Archives, §12).

---

## Maquettes

| Fichier | Écran |
|---|---|
| `Systeme.dc.html` | Système visuel (couleurs, typo, surfaces, contrôles) |
| `Main.dc.html` | 1. Accueil |
| `Creation.dc.html` | 2. Création (et Duplication) |
| `Detail.dc.html` | 3. Détail d'un entrainement |
| `Seance-exercice.dc.html` | 5.1 Exercice en répétitions |
| `Seance-decompte.dc.html` | 5.1 Exercice en temps : décompte |
| `Seance-chrono.dc.html` | 5.1 Exercice en temps : chrono |
| `Seance-repos.dc.html` | 5.2 Révision / repos |
| `Seance-recap.dc.html` | 5.3 Récap |
| `Chrono.dc.html` | 6. Chrono seul : tous les états, interactif |
| `Chrono-en-cours.dc.html` | 6. Chrono seul : état en cours |
| `Modale-exercice.dc.html` | 7. Modale de sélection d'exercice |
| `Onglets.dc.html` | Comparaison des barres d'onglets |
| `Exercices-liste.dc.html`, `Exercices-vide.dc.html` | 8. Onglet Exercices |
| `Exercice-reps.dc.html`, `Exercice-leste.dc.html`, `Exercice-elastique.dc.html`, `Exercice-un-point.dc.html`, `Exercice-jamais.dc.html` | 9. Page d'un exercice |
| `Edition-libre.dc.html`, `Edition-premiere-charge.dc.html`, `Edition-confirmation.dc.html`, `Edition-verrouille.dc.html` | 10. Modifier / créer un exercice |
| `Profil.dc.html`, `Profil-vide.dc.html` | 11. Profil |

Les boîtes de dialogue de l'appli (confirmation de la séance, suppression…) ne sont pas maquettées à part. Elles suivent le modèle de `Edition-confirmation.dc.html`.
