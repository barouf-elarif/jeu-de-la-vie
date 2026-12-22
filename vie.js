// Logique du Jeu de la vie de John Conway.
// La grille est un tableau de tableaux de booléens : true = cellule vivante.
// Ce fichier ne touche pas à la page, ce qui permet de le tester tout seul.
var Vie = (function () {
  "use strict";

  // Une grille de la taille demandée où toutes les cellules sont mortes
  function grilleVide(lignes, colonnes) {
    var grille = [];
    for (var l = 0; l < lignes; l++) {
      grille.push(new Array(colonnes).fill(false));
    }
    return grille;
  }

  // Chaque cellule est vivante avec la probabilité « densite »
  function grilleAleatoire(lignes, colonnes, densite) {
    if (densite === undefined) densite = 0.25;
    var grille = grilleVide(lignes, colonnes);
    for (var l = 0; l < lignes; l++) {
      for (var c = 0; c < colonnes; c++) {
        grille[l][c] = Math.random() < densite;
      }
    }
    return grille;
  }

  // Compte les voisines vivantes (sur 8) de la cellule (ligne, colonne).
  // Si « tore » est vrai, la grille fait le tour : le bord droit touche le bord
  // gauche et le haut touche le bas. Sinon, ce qui sort de la grille est mort.
  function compterVoisines(grille, ligne, colonne, tore) {
    var lignes = grille.length;
    var colonnes = grille[0].length;
    var total = 0;
    for (var dl = -1; dl <= 1; dl++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (dl === 0 && dc === 0) continue; // la cellule n'est pas sa propre voisine
        var l = ligne + dl;
        var c = colonne + dc;
        if (tore) {
          l = (l + lignes) % lignes;
          c = (c + colonnes) % colonnes;
        } else if (l < 0 || l >= lignes || c < 0 || c >= colonnes) {
          continue;
        }
        if (grille[l][c]) total++;
      }
    }
    return total;
  }

  // Calcule et renvoie une NOUVELLE grille selon les règles de Conway.
  // On ne modifie jamais « grille » pendant le calcul : sinon les cellules déjà
  // mises à jour fausseraient le compte des voisines des suivantes.
  function generationSuivante(grille, tore) {
    var nouvelle = grilleVide(grille.length, grille[0].length);
    for (var l = 0; l < grille.length; l++) {
      for (var c = 0; c < grille[l].length; c++) {
        var n = compterVoisines(grille, l, c, tore);
        if (grille[l][c]) {
          nouvelle[l][c] = n === 2 || n === 3; // survie, sinon isolement ou surpopulation
        } else {
          nouvelle[l][c] = n === 3; // naissance
        }
      }
    }
    return nouvelle;
  }

  // Nombre de cellules vivantes
  function population(grille) {
    var total = 0;
    for (var l = 0; l < grille.length; l++) {
      for (var c = 0; c < grille[l].length; c++) {
        if (grille[l][c]) total++;
      }
    }
    return total;
  }

  // Motifs connus, donnés comme listes de [ligne, colonne] relatives
  var MOTIFS = {
    "Planeur": [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
    "Clignotant": [[0, 0], [0, 1], [0, 2]],
    "Bloc": [[0, 0], [0, 1], [1, 0], [1, 1]],
    "Crapaud": [[0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2]],
    "Vaisseau léger": [[0, 1], [0, 4], [1, 0], [2, 0], [2, 4], [3, 0], [3, 1], [3, 2], [3, 3]],
    "Canon à planeurs": [
      [4, 0], [4, 1], [5, 0], [5, 1],
      [4, 10], [5, 10], [6, 10], [3, 11], [7, 11], [2, 12], [8, 12], [2, 13], [8, 13],
      [5, 14], [3, 15], [7, 15], [4, 16], [5, 16], [6, 16], [5, 17],
      [2, 20], [3, 20], [4, 20], [2, 21], [3, 21], [4, 21], [1, 22], [5, 22],
      [0, 24], [1, 24], [5, 24], [6, 24],
      [2, 34], [3, 34], [2, 35], [3, 35]
    ]
  };

  // Place le motif « nom » avec son coin haut-gauche en (ligne, colonne)
  function placerMotif(grille, nom, ligne, colonne) {
    var lignes = grille.length;
    var colonnes = grille[0].length;
    MOTIFS[nom].forEach(function (p) {
      grille[(ligne + p[0]) % lignes][(colonne + p[1]) % colonnes] = true;
    });
  }

  // Renvoie une grille de la nouvelle taille en gardant le dessin au centre.
  // Si la grille rétrécit, ce qui dépasse sur les bords est perdu.
  function changerTaille(grille, lignes, colonnes) {
    var nouvelle = grilleVide(lignes, colonnes);
    var decalageL = Math.floor((lignes - grille.length) / 2);
    var decalageC = Math.floor((colonnes - grille[0].length) / 2);
    for (var l = 0; l < grille.length; l++) {
      for (var c = 0; c < grille[l].length; c++) {
        var nl = l + decalageL;
        var nc = c + decalageC;
        if (grille[l][c] && nl >= 0 && nl < lignes && nc >= 0 && nc < colonnes) {
          nouvelle[nl][nc] = true;
        }
      }
    }
    return nouvelle;
  }

  return {
    grilleVide: grilleVide,
    changerTaille: changerTaille,
    grilleAleatoire: grilleAleatoire,
    compterVoisines: compterVoisines,
    generationSuivante: generationSuivante,
    population: population,
    MOTIFS: MOTIFS,
    placerMotif: placerMotif
  };
})();
