// La page : dessin de la grille, souris et doigt, boutons et boucle de simulation.
(function () {
  "use strict";

  // Tailles proposées (la grille est carrée : n × n cellules)
  var TAILLES = [20, 30, 40, 60, 80, 100];
  // Sur un petit écran, on part sur une grille plus petite pour que les cellules
  // restent assez grosses pour être touchées au doigt.
  var PETIT_ECRAN = window.matchMedia("(max-width: 600px)").matches;
  var TAILLE_PAR_DEFAUT = PETIT_ECRAN ? 30 : 60;

  var canvas = document.getElementById("grille");
  var ctx = canvas.getContext("2d");
  var boutonLecture = document.getElementById("lecture");
  var caseTore = document.getElementById("tore");
  var curseurVitesse = document.getElementById("vitesse");
  var choixTaille = document.getElementById("taille");
  var texteGeneration = document.getElementById("generation");
  var textePopulation = document.getElementById("population");
  var motifActif = document.getElementById("motif-actif");
  var motifNom = document.getElementById("motif-nom");
  var listeMotifs = document.getElementById("liste-motifs");

  var taille = lireTailleEnregistree();
  var grille = Vie.grilleVide(taille, taille);
  var generation = 0;
  var enCours = false;
  var minuterie = null;
  var motifChoisi = null; // nom du motif à poser au prochain clic, ou null

  function lireTailleEnregistree() {
    var t = null;
    try { t = Number(localStorage.getItem("taille")); } catch (e) {}
    return TAILLES.indexOf(t) > -1 ? t : TAILLE_PAR_DEFAUT;
  }

  // Couleurs lues dans le thème en cours (variables CSS)
  var couleurs = {};
  function lireCouleurs() {
    var style = getComputedStyle(document.documentElement);
    couleurs.vivante = style.getPropertyValue("--accent").trim();
    // Plusieurs couleurs pour les cellules vivantes (variable --vivantes du thème)
    couleurs.vivantes = style.getPropertyValue("--vivantes").split(",")
      .map(function (x) { return x.trim(); })
      .filter(function (x) { return x; });
    if (!couleurs.vivantes.length) couleurs.vivantes = [couleurs.vivante];
    couleurs.morte = style.getPropertyValue("--card").trim();
    couleurs.lignes = style.getPropertyValue("--border").trim();
  }

  // --- Dessin -----------------------------------------------------------

  // Le canvas prend la largeur de la carte ; on le redimensionne en pixels réels
  // (devicePixelRatio) pour que la grille reste nette sur les écrans haute définition.
  function redimensionner() {
    var largeur = canvas.clientWidth;
    var ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(largeur * ratio);
    canvas.height = canvas.width; // grille carrée
    dessiner();
  }

  // Chaque cellule reçoit une couleur au hasard quand elle naît et la garde
  // tant qu'elle vit : teintes[l][c] = numéro de la couleur, ou -1 si morte.
  var teintes = [];

  function teinteDe(l, c) {
    if (!teintes[l] || teintes[l].length !== taille) {
      teintes[l] = [];
      for (var k = 0; k < taille; k++) teintes[l].push(-1);
    }
    if (!grille[l][c]) {
      teintes[l][c] = -1;
      return -1;
    }
    if (teintes[l][c] < 0) teintes[l][c] = Math.floor(Math.random() * 1000);
    return teintes[l][c];
  }

  function dessiner() {
    var cote = canvas.width / taille; // côté d'une cellule, en pixels réels
    // On vide d'abord : avec un fond semi-transparent (Futuriste), l'ancien dessin transparaîtrait
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = couleurs.morte;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (teintes.length !== taille) teintes = [];
    var n = couleurs.vivantes.length;
    for (var l = 0; l < taille; l++) {
      for (var c = 0; c < taille; c++) {
        var t = teinteDe(l, c);
        if (t < 0) continue;
        ctx.fillStyle = couleurs.vivantes[t % n];
        ctx.fillRect(c * cote, l * cote, cote, cote);
      }
    }

    // Les lignes de la grille, sauf si les cellules sont trop petites :
    // elles cacheraient alors les cellules.
    var ratio = window.devicePixelRatio || 1;
    if (cote / ratio >= 5) {
      ctx.strokeStyle = couleurs.lignes;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var i = 0; i <= taille; i++) {
        var p = Math.round(i * cote) + 0.5;
        ctx.moveTo(p, 0);
        ctx.lineTo(p, canvas.height);
        ctx.moveTo(0, p);
        ctx.lineTo(canvas.width, p);
      }
      ctx.stroke();
    }

    texteGeneration.textContent = generation;
    textePopulation.textContent = Vie.population(grille);
  }

  // --- Souris et doigt ------------------------------------------------------

  function celluleSous(evenement) {
    var rect = canvas.getBoundingClientRect();
    var c = Math.floor((evenement.clientX - rect.left) / rect.width * taille);
    var l = Math.floor((evenement.clientY - rect.top) / rect.height * taille);
    if (l < 0 || l >= taille || c < 0 || c >= taille) return null;
    return { l: l, c: c };
  }

  // true = on fait naître, false = on efface, null = on ne dessine pas.
  // La première cellule touchée décide : vivante, on efface ; morte, on dessine.
  // Un simple toucher inverse donc une cellule, au doigt comme à la souris.
  // Le clic droit (ou Maj + clic, pratique au pavé tactile) efface toujours.
  var peinture = null;

  // Pavé tactile : le mode « Dessiner » (touche D ou bouton) fait naître les
  // cellules sous le curseur, le mode « Effacer » (touche E ou bouton) les efface,
  // sans cliquer ni maintenir de touche (sous Linux, le pavé tactile est bloqué
  // tant qu'une touche est enfoncée). Même touche ou Échap pour revenir au normal.
  var pinceau = null; // true = mode Dessiner, false = mode Effacer, null = normal
  var derniereCellule = null; // cellule sous le curseur, pour peindre dès l'activation
  var boutonsPinceau = document.querySelectorAll("[data-pinceau]");

  function choisirPinceau(valeur) {
    pinceau = valeur;
    var nom = valeur === true ? "dessiner" : valeur === false ? "effacer" : "normal";
    boutonsPinceau.forEach(function (b) {
      var actif = b.dataset.pinceau === nom;
      b.classList.toggle("actif", actif);
      b.setAttribute("aria-pressed", String(actif));
    });
    canvas.classList.toggle("mode-pinceau", valeur !== null);
    if (valeur !== null) peindre(derniereCellule, valeur);
  }
  boutonsPinceau.forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.dataset.pinceau;
      choisirPinceau(v === "dessiner" ? true : v === "effacer" ? false : null);
    });
  });

  function peindre(cellule, valeur) {
    if (cellule && grille[cellule.l] && cellule.c < grille[cellule.l].length && grille[cellule.l][cellule.c] !== valeur) {
      grille[cellule.l][cellule.c] = valeur;
      dessiner();
    }
  }

  canvas.addEventListener("pointerdown", function (e) {
    var cellule = celluleSous(e);
    if (!cellule) return;
    e.preventDefault();
    if (motifChoisi && e.button === 0) {
      Vie.placerMotif(grille, motifChoisi, cellule.l, cellule.c);
      choisirMotif(null);
      dessiner();
      return;
    }
    if (e.button === 2 || e.shiftKey) peinture = false;
    else if (pinceau !== null) peinture = pinceau;
    else peinture = !grille[cellule.l][cellule.c];
    canvas.setPointerCapture(e.pointerId);
    grille[cellule.l][cellule.c] = peinture;
    dessiner();
  });

  canvas.addEventListener("pointermove", function (e) {
    var cellule = celluleSous(e);
    derniereCellule = cellule;
    if (peinture !== null) peindre(cellule, peinture);
    else if (pinceau !== null) peindre(cellule, pinceau);
  });
  canvas.addEventListener("pointerleave", function () { derniereCellule = null; });

  function arreterPeinture() { peinture = null; }
  canvas.addEventListener("pointerup", arreterPeinture);
  canvas.addEventListener("pointercancel", arreterPeinture);
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // --- Commandes ------------------------------------------------------------

  function etape() {
    grille = Vie.generationSuivante(grille, caseTore.checked);
    generation++;
    dessiner();
  }

  function boucle() {
    etape();
    minuterie = setTimeout(boucle, 1000 / Number(curseurVitesse.value));
  }

  function basculer() {
    enCours = !enCours;
    boutonLecture.textContent = enCours ? "⏸ Pause" : "▶ Lancer";
    boutonLecture.classList.toggle("en-cours", enCours);
    if (enCours) {
      boucle();
    } else {
      clearTimeout(minuterie);
    }
  }

  function remplacer(nouvelle) {
    grille = nouvelle;
    generation = 0;
    dessiner();
  }

  function changerTaille(nouvelle) {
    taille = nouvelle;
    grille = Vie.changerTaille(grille, taille, taille);
    try { localStorage.setItem("taille", taille); } catch (e) {}
    dessiner();
  }

  function choisirMotif(nom) {
    motifChoisi = nom;
    motifActif.hidden = !nom;
    motifNom.textContent = nom || "";
    canvas.classList.toggle("pose-motif", !!nom);
    listeMotifs.querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("actif", b.textContent === nom);
    });
  }

  boutonLecture.addEventListener("click", basculer);
  document.getElementById("etape").addEventListener("click", etape);
  document.getElementById("aleatoire").addEventListener("click", function () {
    remplacer(Vie.grilleAleatoire(taille, taille));
  });
  document.getElementById("effacer").addEventListener("click", function () {
    remplacer(Vie.grilleVide(taille, taille));
  });

  // Liste des tailles
  TAILLES.forEach(function (n) {
    var option = document.createElement("option");
    option.value = n;
    option.textContent = n + " × " + n;
    choixTaille.appendChild(option);
  });
  choixTaille.value = taille;
  choixTaille.addEventListener("change", function () {
    changerTaille(Number(choixTaille.value));
  });

  // Un bouton par motif ; un clic dessus le choisit et ramène à la grille
  Object.keys(Vie.MOTIFS).forEach(function (nom) {
    var li = document.createElement("li");
    var bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "chip-btn";
    bouton.textContent = nom;
    bouton.addEventListener("click", function () {
      choisirMotif(motifChoisi === nom ? null : nom);
      if (motifChoisi) document.getElementById("jeu").scrollIntoView({ behavior: "smooth" });
    });
    li.appendChild(bouton);
    listeMotifs.appendChild(li);
  });
  document.getElementById("annuler-motif").addEventListener("click", function () {
    choisirMotif(null);
  });

  // Raccourcis clavier (sauf dans la liste des tailles)
  document.addEventListener("keydown", function (e) {
    if (e.target.tagName === "SELECT") return;
    if (e.key === " ") {
      e.preventDefault();
      basculer();
    } else if (e.key === "ArrowRight") {
      etape();
    } else if (e.key === "Escape") {
      choisirMotif(null);
      choisirPinceau(null);
    } else if ((e.key === "d" || e.key === "D" || e.key === "e" || e.key === "E") && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      var dessin = e.key.toLowerCase() === "d";
      choisirPinceau(pinceau === dessin ? null : dessin);
    }
  });

  document.addEventListener("themechange", function () {
    lireCouleurs();
    dessiner();
  });
  window.addEventListener("resize", redimensionner);

  // Au départ : un planeur et un clignotant, pour qu'il y ait quelque chose à voir
  Vie.placerMotif(grille, "Planeur", 2, 2);
  Vie.placerMotif(grille, "Clignotant", Math.floor(taille / 2), Math.floor(taille / 2) - 1);
  lireCouleurs();
  redimensionner();
})();
