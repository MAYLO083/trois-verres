# Trois Verres — la roulette de soirée

Web app à installer sur l'écran d'accueil de l'iPhone pour animer la « roulette des verres » entre amis.
Le maître du jeu reste sobre, prépare les verres et tient l'app. On joue à deux, ou de 3 à 10 en duels tournants.

## Le principe

- Trois verres : **1 alcool + 2 eau** ou **2 alcools + 1 eau**, tiré au hasard à chaque tour.
- Alcool : **+5 points**. Eau : **+1 point**. Le premier à **15 points** perd (réglable).
- Avant de boire, une **carte** est tirée : neutre, bonus, malus ou chaos. Elle ne vaut que pour ce tour.

## Déroulé d'un tour dans l'app

1. **Carte** : touche le paquet, la carte se retourne. Lis-la à voix haute.
2. **Verres** : l'app annonce combien de verres d'alcool et d'eau préparer.
   Maintiens le cadre « ? ? ? » appuyé pour voir la disposition secrète (gauche, milieu, droite) :
   les joueurs autour ne la voient pas, et toi tu ne peux pas favoriser quelqu'un.
3. **Résultat** : touche le verre bu par chaque joueur. Les points de la carte sont calculés tout seuls.
   Les petits **−** et **+** à côté des points servent aux pénalités des cartes « règle du tour ».
4. **Valider** : les scores s'animent, et on passe au tour suivant.

Pratique en soirée :

- **Annuler** (flèche en haut à droite) : revient au tour précédent pour corriger une erreur.
- La partie est **sauvegardée en continu** : si l'app se ferme, tu reprends où tu en étais.
- L'écran **reste allumé** pendant la partie (si l'iPhone le permet).
- **Joueurs récents** : touche un prénom pour le remettre, avec son nombre de défaites.
- **Revanche** en un tap ; le perdant choisit en premier.
- Fonctionne **hors-ligne** une fois ouverte une première fois.

## Deux modes de jeu

- **Duel** : deux joueurs, rouge contre noir, à chaque tour. C'est le mode d'origine.
- **À plusieurs** : de 3 à 10 joueurs, avec les mêmes règles et les mêmes cartes.
  À chaque tour, deux joueurs s'affrontent avec les trois verres. L'app choisit le duel
  pour que chacun joue autant que les autres, sans répéter deux fois de suite le même duel.
  Avant de tirer la carte, touche un nom pour changer de joueur, ou « Au hasard » pour un autre duel.
  Tout le monde garde ses points jusqu'à la fin : le premier à atteindre le score limite perd.
  Le tableau du haut montre tous les scores ; le duel en cours est entouré d'or.

Le mode se choisit sur l'écran d'accueil, au-dessus des prénoms.

## Mettre l'app en ligne avec GitHub Pages

> GitHub Pages est gratuit pour les dépôts **publics**.

### Option 1 : depuis le site GitHub (sans ligne de commande)

1. Sur github.com, crée un nouveau dépôt, par exemple `trois-verres`, en **Public**.
2. Clique sur **Add file → Upload files** et glisse **tout le contenu** de ce dossier
   (`index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest` et le dossier `icons`).
3. Valide avec **Commit changes**.
4. Va dans **Settings → Pages**. Dans **Source**, choisis **Deploy from a branch**,
   puis la branche **main** et le dossier **/ (root)**. Enregistre.
5. Après une minute, l'adresse s'affiche : `https://ton-pseudo.github.io/trois-verres/`.

### Option 2 : en ligne de commande

```powershell
git init
git add .
git commit -m "Trois Verres : premier prototype"
gh repo create trois-verres --public --source . --push
```

Puis active Pages comme à l'étape 4 ci-dessus.

## L'installer sur l'iPhone

1. Ouvre l'adresse GitHub Pages dans **Safari**.
2. Touche **Partager** (le carré avec la flèche), puis **Sur l'écran d'accueil**.
3. Garde le nom « 3 Verres » et valide.

L'app s'ouvre alors en plein écran, sans barre Safari, avec son icône de roulette.

## Modifier le jeu

- **Mises à jour** : modifie les fichiers sur GitHub ; l'app installée prend la nouvelle version
  à la prochaine ouverture avec du réseau. Si tu ajoutes un fichier, ajoute-le aussi à la liste
  `ASSETS` dans `sw.js` et change `VERSION` (par exemple `trois-verres-v2`).
- **Ajouter ou changer des cartes** : tout est dans la liste `CARDS` au début de `app.js`.
  Chaque carte a un `id`, une catégorie `cat` (`neutre`, `bonus`, `malus`, `chaos`), un symbole `g`,
  un `name` et un `text`. Pour changer les points, ajoute `pts: (boisson, estLaCible, base) => points`.
  Les mots `{cible}`, `{premier}` et `{second}` sont remplacés par les prénoms.
- **Couleurs** : les variables en haut de `style.css` (`--felt`, `--gold`, `--red`…).

## Tester sur ordinateur

```powershell
python -m http.server 8765
```

Puis ouvre `http://localhost:8765` et passe le navigateur en mode mobile.

## Données

Les scores, réglages et joueurs récents restent **sur le téléphone** (stockage local du navigateur).
Rien n'est envoyé nulle part. Supprimer l'app de l'écran d'accueil efface ces données.

---

Petites doses, de l'eau à volonté, et personne ne prend le volant.
