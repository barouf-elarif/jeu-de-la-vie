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
| Échap ou bouton « Annuler » | Annuler le motif choisi |
| « Aléatoire » | Remplir la grille au hasard |
| « Effacer » | Vider la grille |
| « Bords reliés » | La grille fait le tour (le bord droit touche le gauche, le haut touche le bas) |
| Liste « Taille » | Grille carrée de 20 × 20 à 100 × 100 (30 × 30 par défaut sur téléphone, 60 × 60 sur ordinateur) |
| Curseur « Vitesse » | De 1 à 30 générations par seconde |
| Menu « Thème » | Automatique, clair, sombre, violet, vert ou orange |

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
