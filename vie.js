// Logique du Jeu de la vie de John Conway, avec une variante à deux équipes.
// La grille est un tableau de tableaux de nombres :
//   0 = cellule morte, 1 = vivante de l'équipe 1 (bleus), 2 = vivante de l'équipe 2 (oranges).
// Avec une seule équipe, toutes les cellules vivantes valent 1 et on retrouve le jeu classique.
// Ce fichier ne touche pas à la page, ce qui permet de le tester tout seul.
var Vie = (function () {
  "use strict";

  var MORTE = 0;

  // Une grille de la taille demandée où toutes les cellules sont mortes
  function grilleVide(lignes, colonnes) {
    var grille = [];
    for (var l = 0; l < lignes; l++) {
      grille.push(new Array(colonnes).fill(MORTE));
    }
    return grille;
  }

  // Chaque cellule est vivante avec la probabilité « densite ».
  // Avec deux équipes, chaque cellule vivante tire son équipe à pile ou face.
  function grilleAleatoire(lignes, colonnes, densite, deuxEquipes) {
    if (densite === undefined) densite = 0.25;
    var grille = grilleVide(lignes, colonnes);
    for (var l = 0; l < lignes; l++) {
      for (var c = 0; c < colonnes; c++) {
        if (Math.random() < densite) {
          grille[l][c] = deuxEquipes && Math.random() < 0.5 ? 2 : 1;
        }
      }
    }
    return grille;
  }

  // Compte les voisines vivantes (sur 8) de la cellule (ligne, colonne).
  // Si « equipe » est donnée (1 ou 2), ne compte que les voisines de cette équipe.
  // Si « tore » est vrai, la grille fait le tour : le bord droit touche le bord
  // gauche et le haut touche le bas. Sinon, ce qui sort de la grille est mort.
  function compterVoisines(grille, ligne, colonne, tore, equipe) {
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
        var valeur = grille[l][c];
        if (equipe ? valeur === equipe : valeur !== MORTE) total++;
      }
    }
    return total;
  }

  // Calcule et renvoie une NOUVELLE grille selon les règles de Conway.
  // On ne modifie jamais « grille » pendant le calcul : sinon les cellules déjà
  // mises à jour fausseraient le compte des voisines des suivantes.
  //
  // Règle des équipes : une cellule qui survit garde son équipe ; une cellule qui
  // naît a exactement 3 voisines, donc une équipe y est forcément majoritaire
  // (au moins 2 sur 3) : la nouvelle cellule rejoint cette équipe.
  function generationSuivante(grille, tore) {
    var nouvelle = grilleVide(grille.length, grille[0].length);
    for (var l = 0; l < grille.length; l++) {
      for (var c = 0; c < grille[l].length; c++) {
        var n = compterVoisines(grille, l, c, tore);
        if (grille[l][c] !== MORTE) {
          // survie si 2 ou 3 voisines, sinon isolement ou surpopulation
          nouvelle[l][c] = n === 2 || n === 3 ? grille[l][c] : MORTE;
        } else if (n === 3) {
          // naissance : l'équipe majoritaire parmi les 3 voisines
          nouvelle[l][c] = compterVoisines(grille, l, c, tore, 1) >= 2 ? 1 : 2;
        }
      }
    }
    return nouvelle;
  }

  // Nombre de cellules vivantes (d'une seule équipe si « equipe » est donnée)
  function population(grille, equipe) {
    var total = 0;
    for (var l = 0; l < grille.length; l++) {
      for (var c = 0; c < grille[l].length; c++) {
        var valeur = grille[l][c];
        if (equipe ? valeur === equipe : valeur !== MORTE) total++;
      }
    }
    return total;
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
        if (grille[l][c] !== MORTE && nl >= 0 && nl < lignes && nc >= 0 && nc < colonnes) {
          nouvelle[nl][nc] = grille[l][c];
        }
      }
    }
    return nouvelle;
  }

  // Une chaîne qui résume la grille : deux grilles identiques ont la même empreinte.
  // Sert à savoir si la grille ne bouge plus ou se répète.
  function empreinte(grille) {
    return grille.map(function (rangee) { return rangee.join(""); }).join("|");
  }

  // Grille -> objet simple, à enregistrer dans le navigateur ou dans un fichier.
  // On ne garde que les cellules vivantes : [ligne, colonne, équipe].
  function exporter(grille) {
    var cellules = [];
    for (var l = 0; l < grille.length; l++) {
      for (var c = 0; c < grille[l].length; c++) {
        if (grille[l][c] !== MORTE) cellules.push([l, c, grille[l][c]]);
      }
    }
    return { jeu: "jeu-de-la-vie", version: 1, taille: grille.length, cellules: cellules };
  }

  // Objet enregistré -> grille. Renvoie null si l'objet n'est pas une sauvegarde valide.
  function importer(donnees) {
    if (!donnees || donnees.jeu !== "jeu-de-la-vie" || !Array.isArray(donnees.cellules)) return null;
    var taille = donnees.taille;
    if (!Number.isInteger(taille) || taille < 1 || taille > 500) return null;
    var grille = grilleVide(taille, taille);
    for (var i = 0; i < donnees.cellules.length; i++) {
      var cel = donnees.cellules[i];
      if (!Array.isArray(cel)) return null;
      var l = cel[0], c = cel[1], e = cel[2];
      if (!Number.isInteger(l) || !Number.isInteger(c) || l < 0 || c < 0 || l >= taille || c >= taille) return null;
      if (e !== 1 && e !== 2) return null;
      grille[l][c] = e;
    }
    return grille;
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
    ],
    "Pulsar": (function () {
      // 4 groupes de 3 en ligne et 4 en colonne, symétriques : 48 cellules, période 3
      var cellules = [];
      [0, 5, 7, 12].forEach(function (a) {
        [2, 3, 4, 8, 9, 10].forEach(function (b) {
          cellules.push([a, b]); // morceaux horizontaux
          cellules.push([b, a]); // morceaux verticaux
        });
      });
      return cellules;
    })(),
    "Pentadécathlon": [
      [0, 2], [0, 7],
      [1, 0], [1, 1], [1, 3], [1, 4], [1, 5], [1, 6], [1, 8], [1, 9],
      [2, 2], [2, 7]
    ],
    "R-pentomino": [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]],
    "Gland": [[0, 1], [1, 3], [2, 0], [2, 1], [2, 4], [2, 5], [2, 6]],
    "Diehard": [[0, 6], [1, 0], [1, 1], [2, 1], [2, 5], [2, 6], [2, 7]]
  };

  // Les cellules du motif « nom » tournées de « quarts » quarts de tour
  // (sens des aiguilles d'une montre), recalées pour commencer en (0, 0).
  // Tourner d'un quart de tour : (ligne, colonne) devient (colonne, hauteur - 1 - ligne).
  function cellulesMotif(nom, quarts) {
    var cellules = MOTIFS[nom].map(function (p) { return [p[0], p[1]]; });
    for (var q = 0; q < ((quarts || 0) % 4 + 4) % 4; q++) {
      var hauteur = 1 + Math.max.apply(null, cellules.map(function (p) { return p[0]; }));
      cellules = cellules.map(function (p) { return [p[1], hauteur - 1 - p[0]]; });
    }
    return cellules;
  }

  // Place le motif « nom » avec son coin haut-gauche en (ligne, colonne),
  // pour l'équipe donnée (1 par défaut), tourné de « quarts » quarts de tour
  function placerMotif(grille, nom, ligne, colonne, equipe, quarts) {
    var lignes = grille.length;
    var colonnes = grille[0].length;
    cellulesMotif(nom, quarts).forEach(function (p) {
      grille[(ligne + p[0]) % lignes][(colonne + p[1]) % colonnes] = equipe || 1;
    });
  }

  return {
    grilleVide: grilleVide,
    grilleAleatoire: grilleAleatoire,
    compterVoisines: compterVoisines,
    generationSuivante: generationSuivante,
    population: population,
    changerTaille: changerTaille,
    empreinte: empreinte,
    exporter: exporter,
    importer: importer,
    MOTIFS: MOTIFS,
    cellulesMotif: cellulesMotif,
    placerMotif: placerMotif
  };
})();
