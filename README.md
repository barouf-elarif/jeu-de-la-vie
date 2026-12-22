# Jeu de la vie

Le Jeu de la vie de John Conway (1970), en Python avec une interface Tkinter.

## Les règles

La grille est faite de cellules vivantes ou mortes. À chaque génération, on compte les 8 voisines de chaque cellule :

- une cellule vivante avec 2 ou 3 voisines vivantes **survit** ;
- une cellule vivante avec moins de 2 voisines **meurt** (isolement) ;
- une cellule vivante avec plus de 3 voisines **meurt** (surpopulation) ;
- une cellule morte avec exactement 3 voisines **naît**.

## Lancer le programme

Il faut Python 3 avec Tkinter (sur Fedora : `sudo dnf install python3-tkinter`).

```bash
python3 main.py
```

## Commandes

| Action | Effet |
|---|---|
| Clic gauche (ou glisser) | Faire naître des cellules |
| Clic droit (ou glisser) | Tuer des cellules |
| Ctrl + clic | Poser le motif choisi dans la liste |
| Espace / bouton « Lancer » | Lancer ou mettre en pause |
| Flèche droite / bouton « Étape » | Avancer d'une génération |
| « Aléatoire » | Remplir la grille au hasard |
| « Effacer » | Vider la grille |
| « Bords reliés » | La grille fait le tour (le bord droit touche le gauche, le haut touche le bas) |
| Curseur « Vitesse » | De 1 à 30 générations par seconde |

## Organisation du code

- `vie.py` : la logique seule (grille, comptage des voisines, génération suivante, motifs). Pas d'interface, donc facile à tester.
- `main.py` : la fenêtre, les boutons et l'affichage.
- `tests/test_vie.py` : les tests des règles (bloc stable, clignotant, planeur…).

Le calcul d'une génération crée toujours une **nouvelle grille** : si on modifiait la grille pendant qu'on la parcourt, les cellules déjà changées fausseraient le compte des voisines des suivantes.

## Lancer les tests

```bash
python3 -m unittest
```
