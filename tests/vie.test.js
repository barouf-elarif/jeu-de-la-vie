// Tests des règles (vie.js).
// Dans un navigateur : ouvrir tests/index.html.
// Dans le terminal (Linux, avec gjs) :  gjs tests/vie.test.js

/* global Vie */
var TESTS = (function () {
  // Construit une grille à partir d'un dessin :
  // "#" = vivante équipe 1 (bleus), "o" = vivante équipe 2 (oranges), "." = morte
  function grilleDepuis(texte) {
    return texte.trim().split(/\s+/).map(function (ligne) {
      return ligne.split("").map(function (car) { return car === "#" ? 1 : car === "o" ? 2 : 0; });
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
      return Vie.generationSuivante(g, false)[1][1] === 1;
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
      return grande.length === 5 && grande[0].length === 5 && grande[2][2] === 1 &&
             Vie.population(grande) === 1 && egales(petite, g);
    },
    "équipes : une naissance rejoint l'équipe majoritaire": function () {
      var g = grilleDepuis("o.o ... .#.");
      var h = grilleDepuis("#.# ... .o.");
      return Vie.generationSuivante(g, false)[1][1] === 2 &&
             Vie.generationSuivante(h, false)[1][1] === 1;
    },
    "équipes : une cellule qui survit garde son équipe": function () {
      var g = grilleDepuis(".... .oo. .##. ....");
      return egales(Vie.generationSuivante(g, false), g);
    },
    "équipes : population par équipe": function () {
      var g = grilleDepuis("#o# o.. ...");
      return Vie.population(g) === 4 && Vie.population(g, 1) === 2 && Vie.population(g, 2) === 2;
    },
    "équipes : changer de taille garde les couleurs": function () {
      var g = grilleDepuis("... .o. ...");
      return Vie.changerTaille(g, 5, 5)[2][2] === 2;
    },
    "empreinte : même grille, même empreinte": function () {
      var a = grilleDepuis("#.. .o. ...");
      var b = grilleDepuis("#.. .o. ...");
      var c = grilleDepuis("#.. .#. ...");
      return Vie.empreinte(a) === Vie.empreinte(b) && Vie.empreinte(a) !== Vie.empreinte(c);
    },
    "sauvegarde : exporter puis importer redonne la même grille": function () {
      var g = grilleDepuis("#... .o.. ..#. ...o");
      var texte = JSON.stringify(Vie.exporter(g));
      return egales(Vie.importer(JSON.parse(texte)), g);
    },
    "sauvegarde : un fichier invalide est refusé": function () {
      return Vie.importer(null) === null &&
             Vie.importer({ jeu: "autre", taille: 3, cellules: [] }) === null &&
             Vie.importer({ jeu: "jeu-de-la-vie", taille: 3, cellules: [[5, 0, 1]] }) === null &&
             Vie.importer({ jeu: "jeu-de-la-vie", taille: 3, cellules: [[0, 0, 7]] }) === null;
    },
    "motifs : le pulsar revient au bout de 3 générations": function () {
      var g = Vie.grilleVide(17, 17);
      Vie.placerMotif(g, "Pulsar", 2, 2);
      var depart = Vie.empreinte(g);
      for (var i = 0; i < 3; i++) g = Vie.generationSuivante(g, false);
      return Vie.population(g) === 48 && Vie.empreinte(g) === depart;
    },
    "motifs : le pentadécathlon revient au bout de 15 générations": function () {
      var g = Vie.grilleVide(20, 20);
      Vie.placerMotif(g, "Pentadécathlon", 8, 5);
      var depart = Vie.empreinte(g);
      for (var i = 0; i < 15; i++) g = Vie.generationSuivante(g, false);
      return Vie.empreinte(g) === depart;
    },
    "motifs : le diehard disparaît après 130 générations": function () {
      var g = Vie.grilleVide(60, 60);
      Vie.placerMotif(g, "Diehard", 28, 26);
      for (var i = 0; i < 129; i++) g = Vie.generationSuivante(g, false);
      var encore = Vie.population(g) > 0;
      g = Vie.generationSuivante(g, false);
      return encore && Vie.population(g) === 0;
    },
    "rotation : 4 quarts de tour redonnent le motif": function () {
      return egales(Vie.cellulesMotif("Gland", 4), Vie.cellulesMotif("Gland", 0));
    },
    "rotation : un clignotant tourné est vertical": function () {
      return egales(Vie.cellulesMotif("Clignotant", 1), [[0, 0], [1, 0], [2, 0]]);
    },
    "rotation : un planeur tourné reste un planeur": function () {
      var g = Vie.grilleVide(12, 12);
      Vie.placerMotif(g, "Planeur", 4, 4, 1, 1);
      for (var i = 0; i < 4; i++) g = Vie.generationSuivante(g, true);
      return Vie.population(g) === 5;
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
