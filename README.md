# Jeu de la vie

Le Jeu de la vie de John Conway (1970), en page web (HTML, CSS et JavaScript), avec le même style que mes autres sites.

## Liens

- Jouer en ligne : https://barouf-elarif.github.io/jeu-de-la-vie/
- Le Jeu de la vie sur Wikipédia : https://fr.wikipedia.org/wiki/Jeu_de_la_vie

## Les règles

La grille est faite de cellules vivantes ou mortes. À chaque génération, on compte les 8 voisines de chaque cellule :

- une cellule vivante avec 2 ou 3 voisines vivantes **survit** ;
- une cellule vivante avec moins de 2 voisines **meurt** (isolement) ;
- une cellule vivante avec plus de 3 voisines **meurt** (surpopulation) ;
- une cellule morte avec exactement 3 voisines **naît**.

## Lancer le jeu

Ouvrir `index.html` dans un navigateur. Rien à installer. La page marche aussi sur téléphone et tablette.

## Commandes

| Action | Effet |
|---|---|
| Clic ou toucher une cellule (on peut glisser) | La faire naître, ou l'effacer si elle est vivante |
| Clic droit (ou glisser) | Effacer des cellules |
| Bouton d'un motif, puis clic sur la grille | Poser ce motif |
| Espace / bouton « Lancer » | Lancer ou mettre en pause |
| Flèche droite / bouton « Étape » | Avancer d'une génération |
| Flèche gauche / bouton « Retour » | Revenir en arrière (génération, trait, motif, effacement…) |
| D / E ou boutons « Dessiner » / « Effacer » | Dessiner ou effacer en passant le curseur, sans cliquer (pratique au pavé tactile) |
| Échap ou bouton « Annuler » | Annuler le motif choisi |
| « Aléatoire » | Remplir la grille au hasard |
| « Effacer » | Vider la grille |
| « Deux équipes » | Cellules bleues et oranges ; 1 / 2 ou les boutons choisissent l'équipe du pinceau |
| « Bords reliés » | La grille fait le tour (le bord droit touche le gauche, le haut touche le bas) |
| Zoom − / + (ou + / −, ou pincer le pavé tactile) | Agrandir la grille ; flèches à l'écran, Maj + flèches ou glisser à deux doigts pour se déplacer, 0 pour revoir toute la grille |
| ↻ Tourner (ou R) | Faire pivoter le motif choisi avant de le poser (un aperçu suit le curseur) |
| Liste « Taille » | Grille carrée de 20 × 20 à 100 × 100 (30 × 30 par défaut sur téléphone, 60 × 60 sur ordinateur) |
| Curseur « Vitesse » | De 1 à 30 générations par seconde |
| Menu « Thème » | Automatique, clair, sombre, violet, vert ou orange |

## Spécificités

- **Deux équipes** : les cellules sont bleues ou oranges. Une cellule qui survit garde sa couleur ; une cellule qui naît a exactement 3 voisines, donc une couleur y est majoritaire : elle prend cette couleur. Les règles de vie et de mort ne changent pas.
- **Retour en arrière** : avant chaque changement, la grille est mémorisée (jusqu'à 200 fois).
- **Courbe de la population** : un graphique sous la grille montre la population (ou celle de chaque équipe) sur les 200 dernières générations. Survoler la courbe affiche les valeurs.
- **Détection de fin** : quand la grille ne bouge plus, se répète ou se vide, le jeu se met en pause et le dit (par exemple « La grille se répète toutes les 2 générations »).
- **Jeux** :
  - *Bataille à deux joueurs* : chacun place ses cellules en secret sur sa moitié de la grille (10, 20 ou 30 cellules), puis on lance ; après 100 générations, l'équipe qui a le plus de cellules gagne.
  - *Défis* : Voyageur, Explosion, Nature morte, Longue vie et Conquête, avec un nombre limité de cellules ; les défis réussis sont cochés.
- **Plus de motifs** : Pulsar, Pentadécathlon, R-pentomino, Gland et Diehard, et chaque motif peut être tourné.
- **Zoom** et **image** : zoomer sur les grandes grilles, et télécharger une image PNG de la grille.
- **Sauvegardes** : garder ses dessins dans le navigateur, ou les télécharger dans un fichier `.json` pour les rouvrir ailleurs.

## Organisation du code

- `vie.js` : les règles seules (grille, comptage des voisines, génération suivante, motifs). Il ne touche pas à la page, donc on peut le tester tout seul.
- `app.js` : le dessin de la grille, la souris, les boutons et la boucle de simulation.
- `theme.js` : le menu des thèmes.
- `style.css` : l'apparence.
- `tests/` : les tests des règles.

Le calcul d'une génération crée toujours une **nouvelle grille** : si on modifiait la grille pendant qu'on la parcourt, les cellules déjà changées fausseraient le compte des voisines des suivantes.

## Lancer les tests

Ouvrir `tests/index.html` dans un navigateur, ou dans le terminal (Linux) :

```bash
gjs tests/vie.test.js
```
