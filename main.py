"""Interface graphique (Tkinter) du Jeu de la vie.

Lancer avec :  python3 main.py
"""

import tkinter as tk

import vie

LIGNES = 60
COLONNES = 90
TAILLE = 10  # taille d'une cellule en pixels
COULEUR_VIVANTE = "#2ecc71"
COULEUR_MORTE = "#1e1e1e"
COULEUR_GRILLE = "#2a2a2a"


class Application:
    def __init__(self, fenetre):
        self.fenetre = fenetre
        fenetre.title("Jeu de la vie")
        fenetre.resizable(False, False)

        self.grille = vie.grille_vide(LIGNES, COLONNES)
        self.generation = 0
        self.en_cours = False
        self.tore = tk.BooleanVar(value=True)
        self.vitesse = tk.IntVar(value=10)  # générations par seconde
        self.motif = tk.StringVar(value="Planeur")

        self._construire_barre()
        self.canvas = tk.Canvas(
            fenetre,
            width=COLONNES * TAILLE,
            height=LIGNES * TAILLE,
            bg=COULEUR_MORTE,
            highlightthickness=0,
        )
        self.canvas.pack()
        self.statut = tk.Label(fenetre, anchor="w")
        self.statut.pack(fill="x", padx=6, pady=4)

        # Une case de dessin par cellule, créée une seule fois puis recolorée.
        self.cases = [
            [
                self.canvas.create_rectangle(
                    c * TAILLE, l * TAILLE, (c + 1) * TAILLE, (l + 1) * TAILLE,
                    fill=COULEUR_MORTE, outline=COULEUR_GRILLE,
                )
                for c in range(COLONNES)
            ]
            for l in range(LIGNES)
        ]

        # Clic gauche (et glisser) : dessiner. Clic droit : effacer. Ctrl+clic : poser le motif.
        self.canvas.bind("<Button-1>", lambda e: self._peindre(e, True))
        self.canvas.bind("<B1-Motion>", lambda e: self._peindre(e, True))
        self.canvas.bind("<Button-3>", lambda e: self._peindre(e, False))
        self.canvas.bind("<B3-Motion>", lambda e: self._peindre(e, False))
        self.canvas.bind("<Control-Button-1>", self._poser_motif)
        fenetre.bind("<space>", lambda e: self.basculer())
        fenetre.bind("<Right>", lambda e: self.etape())

        self.dessiner()

    def _construire_barre(self):
        barre = tk.Frame(self.fenetre)
        barre.pack(fill="x", padx=6, pady=4)

        self.bouton_lecture = tk.Button(barre, text="▶ Lancer", width=9, command=self.basculer)
        self.bouton_lecture.pack(side="left")
        tk.Button(barre, text="Étape", command=self.etape).pack(side="left", padx=2)
        tk.Button(barre, text="Aléatoire", command=self.aleatoire).pack(side="left", padx=2)
        tk.Button(barre, text="Effacer", command=self.effacer).pack(side="left", padx=2)

        tk.Label(barre, text="  Motif :").pack(side="left")
        tk.OptionMenu(barre, self.motif, *vie.MOTIFS).pack(side="left")

        tk.Checkbutton(barre, text="Bords reliés", variable=self.tore).pack(side="left", padx=6)

        tk.Label(barre, text="Vitesse :").pack(side="left")
        tk.Scale(
            barre, from_=1, to=30, orient="horizontal", variable=self.vitesse,
            showvalue=False, length=120,
        ).pack(side="left")

    # --- Affichage -------------------------------------------------------

    def dessiner(self):
        for l in range(LIGNES):
            for c in range(COLONNES):
                couleur = COULEUR_VIVANTE if self.grille[l][c] else COULEUR_MORTE
                self.canvas.itemconfigure(self.cases[l][c], fill=couleur)
        self.statut.config(
            text=f"Génération : {self.generation}    Population : {vie.population(self.grille)}"
            "    |  Espace : lancer/pause   → : étape   Clic : dessiner   Clic droit : effacer"
            "   Ctrl+clic : poser le motif"
        )

    def _cellule_sous(self, evenement):
        l, c = evenement.y // TAILLE, evenement.x // TAILLE
        if 0 <= l < LIGNES and 0 <= c < COLONNES:
            return l, c
        return None

    def _peindre(self, evenement, vivante):
        position = self._cellule_sous(evenement)
        if position:
            l, c = position
            self.grille[l][c] = vivante
            couleur = COULEUR_VIVANTE if vivante else COULEUR_MORTE
            self.canvas.itemconfigure(self.cases[l][c], fill=couleur)

    def _poser_motif(self, evenement):
        position = self._cellule_sous(evenement)
        if position:
            vie.placer_motif(self.grille, self.motif.get(), *position)
            self.dessiner()
        return "break"  # empêche le clic simple de se déclencher aussi

    # --- Commandes -------------------------------------------------------

    def etape(self):
        self.grille = vie.generation_suivante(self.grille, self.tore.get())
        self.generation += 1
        self.dessiner()

    def basculer(self):
        self.en_cours = not self.en_cours
        self.bouton_lecture.config(text="⏸ Pause" if self.en_cours else "▶ Lancer")
        if self.en_cours:
            self._boucle()

    def _boucle(self):
        if not self.en_cours:
            return
        self.etape()
        self.fenetre.after(1000 // self.vitesse.get(), self._boucle)

    def aleatoire(self):
        self.grille = vie.grille_aleatoire(LIGNES, COLONNES)
        self.generation = 0
        self.dessiner()

    def effacer(self):
        self.grille = vie.grille_vide(LIGNES, COLONNES)
        self.generation = 0
        self.dessiner()


if __name__ == "__main__":
    racine = tk.Tk()
    Application(racine)
    racine.mainloop()
