"""Tests de la logique. Lancer avec :  python3 -m unittest"""

import unittest

import vie


def grille_depuis(texte):
    """Construit une grille à partir d'un dessin : '#' = vivante, '.' = morte."""
    return [[car == "#" for car in ligne] for ligne in texte.strip().split()]


class TestRegles(unittest.TestCase):
    def test_bloc_reste_stable(self):
        g = grille_depuis("""
            ....
            .##.
            .##.
            ....
        """)
        self.assertEqual(vie.generation_suivante(g, tore=False), g)

    def test_clignotant_oscille(self):
        horizontal = grille_depuis("""
            .....
            .....
            .###.
            .....
            .....
        """)
        vertical = grille_depuis("""
            .....
            ..#..
            ..#..
            ..#..
            .....
        """)
        self.assertEqual(vie.generation_suivante(horizontal, tore=False), vertical)
        self.assertEqual(vie.generation_suivante(vertical, tore=False), horizontal)

    def test_cellule_isolee_meurt(self):
        g = grille_depuis("""
            ...
            .#.
            ...
        """)
        self.assertEqual(vie.population(vie.generation_suivante(g, tore=False)), 0)

    def test_naissance_avec_trois_voisines(self):
        g = grille_depuis("""
            #.#
            ...
            .#.
        """)
        self.assertTrue(vie.generation_suivante(g, tore=False)[1][1])

    def test_planeur_se_deplace(self):
        g = vie.grille_vide(10, 10)
        vie.placer_motif(g, "Planeur", 0, 0)
        for _ in range(4):
            g = vie.generation_suivante(g)
        attendu = vie.grille_vide(10, 10)
        vie.placer_motif(attendu, "Planeur", 1, 1)  # décalé d'une case en diagonale
        self.assertEqual(g, attendu)


class TestVoisines(unittest.TestCase):
    def test_coin_sans_tore(self):
        g = [[True] * 3 for _ in range(3)]
        self.assertEqual(vie.compter_voisines(g, 0, 0, tore=False), 3)

    def test_coin_avec_tore(self):
        g = [[True] * 3 for _ in range(3)]
        self.assertEqual(vie.compter_voisines(g, 0, 0, tore=True), 8)

    def test_grille_originale_non_modifiee(self):
        g = grille_depuis("""
            .....
            .###.
            .....
        """)
        copie = [rangee[:] for rangee in g]
        vie.generation_suivante(g)
        self.assertEqual(g, copie)


if __name__ == "__main__":
    unittest.main()
