"""Logique du Jeu de la vie de John Conway.

La grille est une liste de listes de booléens : True = cellule vivante.
Ce module ne dépend d'aucune interface graphique, ce qui permet de le tester.
"""

import random


def grille_vide(lignes, colonnes):
    """Renvoie une grille de la taille demandée où toutes les cellules sont mortes."""
    return [[False] * colonnes for _ in range(lignes)]


def grille_aleatoire(lignes, colonnes, densite=0.25):
    """Renvoie une grille où chaque cellule est vivante avec la probabilité `densite`."""
    return [[random.random() < densite for _ in range(colonnes)] for _ in range(lignes)]


def compter_voisines(grille, ligne, colonne, tore=True):
    """Compte les voisines vivantes (sur 8) de la cellule (ligne, colonne).

    Si `tore` est vrai, la grille fait le tour : le bord droit touche le bord
    gauche et le haut touche le bas. Sinon, tout ce qui sort de la grille est mort.
    """
    lignes = len(grille)
    colonnes = len(grille[0])
    total = 0
    for dl in (-1, 0, 1):
        for dc in (-1, 0, 1):
            if dl == 0 and dc == 0:
                continue  # la cellule elle-même n'est pas sa propre voisine
            l, c = ligne + dl, colonne + dc
            if tore:
                l %= lignes
                c %= colonnes
            elif not (0 <= l < lignes and 0 <= c < colonnes):
                continue
            if grille[l][c]:
                total += 1
    return total


def generation_suivante(grille, tore=True):
    """Calcule et renvoie une NOUVELLE grille selon les règles de Conway.

    On ne modifie jamais `grille` pendant le calcul : sinon les cellules déjà
    mises à jour fausseraient le compte des voisines des suivantes.
    """
    nouvelle = grille_vide(len(grille), len(grille[0]))
    for l, rangee in enumerate(grille):
        for c, vivante in enumerate(rangee):
            n = compter_voisines(grille, l, c, tore)
            if vivante:
                nouvelle[l][c] = n in (2, 3)  # survie, sinon isolement ou surpopulation
            else:
                nouvelle[l][c] = n == 3  # naissance
    return nouvelle


def population(grille):
    """Nombre de cellules vivantes."""
    return sum(sum(rangee) for rangee in grille)


# Motifs connus, donnés comme listes de (ligne, colonne) relatives.
MOTIFS = {
    "Planeur": [(0, 1), (1, 2), (2, 0), (2, 1), (2, 2)],
    "Clignotant": [(0, 0), (0, 1), (0, 2)],
    "Bloc": [(0, 0), (0, 1), (1, 0), (1, 1)],
    "Crapaud": [(0, 1), (0, 2), (0, 3), (1, 0), (1, 1), (1, 2)],
    "Vaisseau léger": [(0, 1), (0, 4), (1, 0), (2, 0), (2, 4), (3, 0), (3, 1), (3, 2), (3, 3)],
    "Canon à planeurs": [
        (4, 0), (4, 1), (5, 0), (5, 1),
        (4, 10), (5, 10), (6, 10), (3, 11), (7, 11), (2, 12), (8, 12), (2, 13), (8, 13),
        (5, 14), (3, 15), (7, 15), (4, 16), (5, 16), (6, 16), (5, 17),
        (2, 20), (3, 20), (4, 20), (2, 21), (3, 21), (4, 21), (1, 22), (5, 22),
        (0, 24), (1, 24), (5, 24), (6, 24),
        (2, 34), (3, 34), (2, 35), (3, 35),
    ],
}


def placer_motif(grille, nom, ligne, colonne):
    """Place le motif `nom` dans la grille, son coin haut-gauche en (ligne, colonne)."""
    lignes = len(grille)
    colonnes = len(grille[0])
    for dl, dc in MOTIFS[nom]:
        grille[(ligne + dl) % lignes][(colonne + dc) % colonnes] = True
