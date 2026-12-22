// Tests des règles (vie.js).
// Dans un navigateur : ouvrir tests/index.html.
// Dans le terminal (Linux, avec gjs) :  gjs tests/vie.test.js

/* global Vie */
var TESTS = (function () {
  // Construit une grille à partir d'un dessin : "#" = vivante, "." = morte
  function grilleDepuis(texte) {
    return texte.trim().split(/\s+/).map(function (ligne) {
      return ligne.split("").map(function (car) { return car === "#"; });
    });
  }

  function egales(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  return {
    "un bloc reste stable": function () {
      var g = grilleDepuis("....  .##.  .##.  ....");
      return egales(Vie.generationSuivante(g, false), g);
    },
    "le clignotant oscille": function () {
      var horizontal = grilleDepuis("..... ..... .###. ..... .....");
      var vertical = grilleDepuis("..... ..#.. ..#.. ..#.. .....");
      return egales(Vie.generationSuivante(horizontal, false), vertical) &&
             egales(Vie.generationSuivante(vertical, false), horizontal);
    },
    "une cellule isolée meurt": function () {
      var g = grilleDepuis("... .#. ...");
      return Vie.population(Vie.generationSuivante(g, false)) === 0;
    },
    "naissance avec trois voisines": function () {
      var g = grilleDepuis("#.# ... .#.");
      return Vie.generationSuivante(g, false)[1][1] === true;
    },
    "le planeur se déplace en diagonale": function () {
      var g = Vie.grilleVide(10, 10);
      Vie.placerMotif(g, "Planeur", 0, 0);
      for (var i = 0; i < 4; i++) g = Vie.generationSuivante(g, true);
      var attendu = Vie.grilleVide(10, 10);
      Vie.placerMotif(attendu, "Planeur", 1, 1);
      return egales(g, attendu);
    },
    "le canon fabrique un planeur toutes les 30 générations": function () {
      var g = Vie.grilleVide(60, 90);
      Vie.placerMotif(g, "Canon à planeurs", 5, 5);
      var depart = Vie.population(g);
      for (var i = 0; i < 30; i++) g = Vie.generationSuivante(g, false);
      return Vie.population(g) === depart + 5;
    },
    "coin sans bords reliés : 3 voisines": function () {
      var g = grilleDepuis("### ### ###");
      return Vie.compterVoisines(g, 0, 0, false) === 3;
    },
    "coin avec bords reliés : 8 voisines": function () {
      var g = grilleDepuis("### ### ###");
      return Vie.compterVoisines(g, 0, 0, true) === 8;
    },
    "changer de taille garde le dessin au centre": function () {
      var g = grilleDepuis("... .#. ...");
      var grande = Vie.changerTaille(g, 5, 5);
      var petite = Vie.changerTaille(grande, 3, 3);
      return grande.length === 5 && grande[0].length === 5 && grande[2][2] === true &&
             Vie.population(grande) === 1 && egales(petite, g);
    },
    "la grille d'origine n'est pas modifiée": function () {
      var g = grilleDepuis("..... .###. .....");
      var copie = JSON.stringify(g);
      Vie.generationSuivante(g, true);
      return JSON.stringify(g) === copie;
    }
  };
})();

function lancerTests(afficher) {
  var echecs = 0;
  Object.keys(TESTS).forEach(function (nom) {
    var ok = false;
    try { ok = TESTS[nom](); } catch (e) { ok = false; }
    if (!ok) echecs++;
    afficher((ok ? "✔ " : "✘ ") + nom);
  });
  afficher(echecs === 0 ? "\nTous les tests passent." : "\n" + echecs + " test(s) en échec.");
  return echecs;
}

// Lancement dans le terminal avec gjs : on charge vie.js puis on lance les tests
if (typeof document === "undefined" && typeof imports !== "undefined") {
  var GLib = imports.gi.GLib;
  var dossier = GLib.path_get_dirname(GLib.path_get_dirname(imports.system.programPath));
  var source = new TextDecoder().decode(GLib.file_get_contents(GLib.build_filenamev([dossier, "vie.js"]))[1]);
  (0, eval)(source + "\nglobalThis.Vie = Vie;");
  imports.system.exit(lancerTests(print) === 0 ? 0 : 1);
}
