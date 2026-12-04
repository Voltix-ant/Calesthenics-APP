# Inventaire des écrans — appli de suivi de callisthénie

## À propos de ce document

Ce document liste **tous les écrans** de l'application et, pour chacun, **les éléments qu'on y trouve** : textes, données affichées, champs, boutons, états successifs et navigation. Il couvre les écrans existants et ceux ajoutés pour les exercices lestés / assistés par élastique et le suivi par exercice (§8 à §10).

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
└── Onglet « Chrono »    → Chrono seul
```

La **modale de sélection d'exercice** s'ouvre depuis les écrans de création et de duplication.

---

## Éléments communs

### Barre d'onglets

Visible sur les trois écrans d'onglet (Accueil, Exercices, Chrono), masquée sur tous les autres écrans.

- **Onglet « Workouts »** : icône `dumbbell`, libellé « Workouts ».
- **Onglet « Exercices »** : icône `biceps-flexed`, libellé « Exercices ».
- **Onglet « Chrono »** : icône `timer`, libellé « Chrono ».
- L'icône est **au-dessus du libellé**. Côte à côte, il ne reste qu'environ 4 dp de marge autour de « Workouts » à 390 dp, et le libellé déborde dès que la taille de police d'Android est augmentée.
- L'onglet actif est distingué de l'inactif.
- L'appui sur un onglet n'a aucun retour visuel. L'effet d'onde d'Android a été retiré exprès.

### En-tête natif (barre de titre)

Présent sur les écrans Création, Détail, Duplication et Page d'un exercice. Il contient :
- un **bouton retour** vers l'écran précédent ;
- un **titre**, propre à chaque écran (indiqué dans les sections ci-dessous). La page d'un exercice n'a pas de titre dans l'en-tête, mais un bouton crayon à droite.

Absent sur l'Accueil, les Exercices, le Chrono et la Séance, qui affichent leur propre titre ou leur propre barre du haut.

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
  - Valeurs par défaut quand on ajoute un exercice : 1 série, objectif 10 reps ou 30 sec selon le type, 60 sec de repos entre séries.
  - **Exercice chargé** : sous chaque ligne de série, alignée sur le champ de l'objectif, une ligne de charge :
    - lesté : champ numérique décimal (« 22,5 ») + « kg ajoutés » ;
    - élastique : menu de choix d'élastique (voir « Choix d'un élastique »).
  - « + Ajouter une série » recopie l'objectif **et la charge** de la dernière série. Charge par défaut d'un nouvel exercice : 0 kg / sans élastique.
- **Bloc repos**
  - Titre : numéro + « Repos » (ex. « 3. Repos »).
  - **Boutons ↑, ↓ et ✕** (mêmes actions que pour un bloc exercice).
  - **Ligne « Durée »** : champ numérique + unité « sec ». Vaut 90 par défaut.
  - Les blocs exercice et repos doivent pouvoir se distinguer l'un de l'autre.

**Actions**
- **Bouton « + Exercice »** → ouvre la **modale de sélection d'exercice** (§7). L'exercice choisi est ajouté en fin de liste.
- **Bouton « + Repos »** → ajoute un bloc repos en fin de liste.
- **Bouton « Enregistrer l'entrainement »** → enregistre l'entrainement et revient à l'écran précédent. Il ne fait rien si le nom est vide ou s'il n'y a aucun bloc, et n'affiche aucun message dans ce cas.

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
    - **Contenu déplié** : une ligne par exercice, dans l'ordre de l'entrainement, avec le nom de l'exercice et les valeurs de chaque série séparées par des tirets, suivies de l'unité (ex. « Pompes — 12 - 11 - 9 reps »). Pour un exercice chargé, les charges réalisées en dessous, même écriture que l'aperçu des blocs.
    - Plusieurs entrées peuvent être dépliées en même temps.
- **Bouton « Dupliquer »** → ouvre l'écran **Duplication**.
- **Bouton « Supprimer »** → ouvre une confirmation :
  - Titre « Supprimer cet entrainement ? », message « Cette action est irréversible. »
  - Boutons « Supprimer » (destructif) et « Annuler » (lien).
  - Après suppression, retour à l'Accueil.

**État de chargement** : texte « Chargement... » le temps de lire les données.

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
- **Bouton ✕ (abandonner)** :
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
2. **Décompte** : un grand chiffre qui descend de 5 à 1, une seconde par chiffre. Ce temps laisse le pratiquant se mettre en position. Un bip court sonne à chaque chiffre, puis un bip différent à 0. Aucun bouton.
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
   - **Libellé « Décompte »** + **champ numérique** (5 par défaut) + unité « sec ». La valeur 0 est acceptée et lance directement le chrono.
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
- **Liste des exercices** de la bibliothèque dont le nom contient le texte recherché (20 au maximum, triés par nom). Sans recherche, ce sont les 20 premiers.
  - Chaque ligne : **nom de l'exercice** + **type** (« Répétitions » ou « Temps »).
  - Appui → ajoute l'exercice à l'entrainement et ferme la modale.
- **Section de création**, visible dès qu'un texte est saisi :
  - Texte « Aucun résultat ? Créer "texte saisi" ».
  - **Choix du type**, deux options exclusives : « Répétitions » (sélectionnée par défaut) et « Temps ». L'option choisie est mise en évidence.
  - **Bouton « Créer et ajouter »** → crée l'exercice dans la bibliothèque, l'ajoute à l'entrainement, ferme la modale.
  - **Type de charge** : sélecteur « Poids du corps » | « Lesté » | « Élastique », « Poids du corps » par défaut (mêmes champs que la feuille « Nouvel exercice », §10).
  - Si le nom est déjà pris (sans tenir compte des majuscules) : « Un exercice porte déjà ce nom. », rien n'est créé.
  - Les lignes de résultat affichent aussi la pastille « Lesté » ou « Élastique ».

### Choix d'un élastique

Champ en creux qui affiche l'élastique choisi (« Vert −15 kg », « Sans élastique ») avec un chevron. Un appui ouvre une feuille du bas :
- Titre « Choisir un élastique ».
- Option « Sans élastique » (0 kg), puis les élastiques non archivés, du plus aidant au moins aidant (nom + « −15 kg »). L'option choisie est en relief avec une coche. Un appui choisit et ferme.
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
  - Il filtre la liste au fil de la frappe, sur le nom, sans tenir compte des majuscules.
  - Le clavier ne s'ouvre pas automatiquement, contrairement à la modale de sélection.
- **Liste des exercices**, par ordre alphabétique. Elle défile, avec un léger fondu en bas qui signale la suite.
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
- **Titre** : « Évolution ».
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
- **Les points issus d'une tentative** sont creux, ceux issus d'un workout sont pleins. La différence passe par la forme, pas par la couleur.
- **Axe des dates** : première date, date du milieu, dernière date (ex. « 2 oct. », « 30 oct. », « 18 nov. »). Les points sont espacés régulièrement, un par séance.
- **Appui sur le graphique** : sélectionne le point le plus proche (point grossi, trait vertical en pointillés) et affiche au-dessus du graphique « 18 nov. 2026 — 3 reps · +32 kg · Tentative ». Un second appui sur le même point le désélectionne.
- **Un seul point** : le point est affiché seul, avec sa valeur au-dessus (ex. « 65 sec ») et sa date. En dessous : « Un seul point pour l'instant : la courbe apparaîtra dès la prochaine séance. »
- **Jamais réalisé** : à la place du graphique, une icône, le titre « Pas encore réalisé » et le texte « Fais une tentative ou ajoute-le à un workout : ta progression s'affichera ici. »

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
- **Message (élastique)** : « Cet exercice a déjà été réalisé. Ce choix est définitif : tu ne pourras plus revenir à « Poids du corps » ni passer à « Lesté ». Tes N séances passées compteront comme faites sans élastique. »
- **Boutons** :
  - « Passer en lesté » ou « Passer sur élastique » (bouton feu) : enregistre, ferme la boîte et la feuille ;
  - « Annuler » (lien) : referme la boîte, la feuille reste ouverte avec les choix en cours.

La confirmation n'apparaît qu'à l'enregistrement, pas au moment où l'on touche l'option. On peut ainsi hésiter sans être interrompu.

**Variantes dessinées** : `Edition-libre` (jamais réalisé), `Edition-premiere-charge` (déjà réalisé, au poids du corps), `Edition-confirmation`, `Edition-verrouille` (déjà réalisé avec charge : nom seul).

---

## Sons (pour information)

Les sons ne sont pas des éléments visuels, mais ils accompagnent certains états de l'interface :

| Moment | Son |
|---|---|
| Décompte avant un chrono (séance et Chrono seul) | Bip court à chacune des 5 dernières secondes, puis bip différent à 0 |
| Chrono d'un exercice temps qui atteint l'objectif (séance) | Bip « objectif atteint » |
| Fin d'un repos (séance) | Bip « fin de repos » |

Les sons se superposent à la musique d'une autre appli sans la couper. Chaque écran qui en joue a un bouton son on/off.

---

## Points ouverts

1. ~~Élastiques en négatif~~ : **validé**, implémenté.
2. ~~Point du graphique~~ : **validé**, la meilleure série de chaque séance selon la règle Charge max.
3. ~~Tentative sur un exercice chargé jamais réalisé~~ : **résolu**, la charge se saisit à la fin de la série (phase Révision), comme en séance.
4. **Liste des élastiques** : création sur place depuis le menu de choix (fait). Renommer et archiver viendront avec la page Paramètres.
5. ~~Exercice dont toutes les performances sont supprimées~~ : **validé**, il redevient « jamais réalisé ».
6. **Unicité du nom** et **suppression d'un exercice** : ni l'une ni l'autre n'est spécifiée. La suppression mériterait sa propre confirmation, et une règle pour les workouts qui l'utilisent.
7. **Recherche sans résultat** dans l'onglet Exercices : faut-il proposer la création directe, comme dans la modale ?
8. **Langue des onglets** : « Workouts » est en anglais, à côté d'« Exercices » et « Chrono » en français, et le titre de l'écran est « Mes entrainements ».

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

Les boîtes de dialogue de l'appli (confirmation de la séance, suppression…) ne sont pas maquettées à part. Elles suivent le modèle de `Edition-confirmation.dc.html`.
