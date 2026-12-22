// La page : dessin de la grille, souris, boutons et boucle de simulation.
(function () {
  "use strict";

  var LIGNES = 50;
  var COLONNES = 80;

  var grille = Vie.grilleVide(LIGNES, COLONNES);
  var generation = 0;
  var enCours = false;
  var minuterie = null;
  var motifChoisi = null; // nom du motif à poser au prochain clic, ou null

  var canvas = document.getElementById("grille");
  var ctx = canvas.getContext("2d");
  var boutonLecture = document.getElementById("lecture");
  var caseTore = document.getElementById("tore");
  var curseurVitesse = document.getElementById("vitesse");
  var texteGeneration = document.getElementById("generation");
  var textePopulation = document.getElementById("population");
  var motifActif = document.getElementById("motif-actif");
  var motifNom = document.getElementById("motif-nom");
  var listeMotifs = document.getElementById("liste-motifs");

  // Couleurs lues dans le thème en cours (variables CSS)
  var couleurs = {};
  function lireCouleurs() {
    var style = getComputedStyle(document.documentElement);
    couleurs.vivante = style.getPropertyValue("--accent").trim();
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
    canvas.height = Math.round(largeur * LIGNES / COLONNES * ratio);
    dessiner();
  }

  function dessiner() {
    var taille = canvas.width / COLONNES;
    ctx.fillStyle = couleurs.morte;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = couleurs.vivante;
    for (var l = 0; l < LIGNES; l++) {
      for (var c = 0; c < COLONNES; c++) {
        if (grille[l][c]) ctx.fillRect(c * taille, l * taille, taille, taille);
      }
    }

    ctx.strokeStyle = couleurs.lignes;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x <= COLONNES; x++) {
      var px = Math.round(x * taille) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, canvas.height);
    }
    for (var y = 0; y <= LIGNES; y++) {
      var py = Math.round(y * taille) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(canvas.width, py);
    }
    ctx.stroke();

    texteGeneration.textContent = generation;
    textePopulation.textContent = Vie.population(grille);
  }

  // --- Souris et doigt ------------------------------------------------------

  function celluleSous(evenement) {
    var rect = canvas.getBoundingClientRect();
    var c = Math.floor((evenement.clientX - rect.left) / rect.width * COLONNES);
    var l = Math.floor((evenement.clientY - rect.top) / rect.height * LIGNES);
    if (l < 0 || l >= LIGNES || c < 0 || c >= COLONNES) return null;
    return { l: l, c: c };
  }

  var peinture = null; // true = on dessine, false = on efface, null = rien

  canvas.addEventListener("pointerdown", function (e) {
    var cellule = celluleSous(e);
    if (!cellule) return;
    if (motifChoisi && e.button === 0) {
      Vie.placerMotif(grille, motifChoisi, cellule.l, cellule.c);
      choisirMotif(null);
      dessiner();
      return;
    }
    peinture = e.button !== 2;
    canvas.setPointerCapture(e.pointerId);
    grille[cellule.l][cellule.c] = peinture;
    dessiner();
  });

  canvas.addEventListener("pointermove", function (e) {
    if (peinture === null) return;
    var cellule = celluleSous(e);
    if (cellule && grille[cellule.l][cellule.c] !== peinture) {
      grille[cellule.l][cellule.c] = peinture;
      dessiner();
    }
  });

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
    remplacer(Vie.grilleAleatoire(LIGNES, COLONNES));
  });
  document.getElementById("effacer").addEventListener("click", function () {
    remplacer(Vie.grilleVide(LIGNES, COLONNES));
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

  // Raccourcis clavier (sauf quand on tape dans un champ)
  document.addEventListener("keydown", function (e) {
    if (e.target.tagName === "INPUT" && e.target.type !== "checkbox") return;
    if (e.key === " ") {
      e.preventDefault();
      basculer();
    } else if (e.key === "ArrowRight") {
      etape();
    } else if (e.key === "Escape") {
      choisirMotif(null);
    }
  });

  document.addEventListener("themechange", function () {
    lireCouleurs();
    dessiner();
  });
  window.addEventListener("resize", redimensionner);

  // Au départ : un planeur et un clignotant, pour qu'il y ait quelque chose à voir
  Vie.placerMotif(grille, "Planeur", 2, 2);
  Vie.placerMotif(grille, "Clignotant", 10, 20);
  lireCouleurs();
  redimensionner();
})();
