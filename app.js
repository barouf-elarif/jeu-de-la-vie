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
  var caseEquipes = document.getElementById("deux-equipes");
  var choixEquipe = document.getElementById("choix-equipe");
  var boutonsEquipe = document.querySelectorAll("[data-equipe]");
  var statsEquipes = document.querySelectorAll(".stat-equipe");
  var texteEquipe1 = document.getElementById("population-1");
  var texteEquipe2 = document.getElementById("population-2");
  var boutonRetour = document.getElementById("retour");
  var messageFin = document.getElementById("message-fin");

  var taille = lireTailleEnregistree();
  var grille = Vie.grilleVide(taille, taille);
  var generation = 0;
  var enCours = false;
  var minuterie = null;
  var motifChoisi = null; // nom du motif à poser au prochain clic, ou null

  // Deux équipes : chaque cellule vivante vaut 1 (bleus) ou 2 (oranges).
  // Avec une seule équipe, on dessine toujours avec 1.
  var deuxEquipes = false;
  var equipePinceau = 1; // équipe utilisée pour dessiner quand il y a deux équipes
  function equipeActive() { return deuxEquipes ? equipePinceau : 1; }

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
    // Un thème peut donner à la grille d'autres couleurs que ses cartes (Yin et yang)
    couleurs.morte = (style.getPropertyValue("--grille-morte") || style.getPropertyValue("--card")).trim();
    couleurs.lignes = (style.getPropertyValue("--grille-lignes") || style.getPropertyValue("--border")).trim();
    // Couleurs des équipes : bleu et orange, choisis pour rester distincts même
    // pour les daltoniens ; une version plus vive sur fond sombre.
    var grilleSombre = estSombre(couleurs.morte);
    couleurs.equipe1 = grilleSombre ? "#338ced" : "#257de0";
    couleurs.equipe2 = grilleSombre ? "#e76624" : "#f47230";
    // La courbe est dessinée sur la carte, qui n'a pas toujours la couleur de la grille
    var carteSombre = estSombre(style.getPropertyValue("--card").trim());
    couleurs.courbe1 = carteSombre ? "#338ced" : "#257de0";
    couleurs.courbe2 = carteSombre ? "#e76624" : "#f47230";
    couleurs.courbeSeule = couleurs.vivante;
    couleurs.texte = style.getPropertyValue("--muted").trim();
    couleurs.axes = style.getPropertyValue("--border").trim();
    couleurs.carte = style.getPropertyValue("--card").trim();
  }

  // Vrai si une couleur CSS est sombre. Le canvas la convertit en « #rrggbb »
  // (ou « rgba(r, g, b, a) ») pour qu'on puisse lire ses composantes.
  function estSombre(couleur) {
    var essai = document.createElement("canvas").getContext("2d");
    essai.fillStyle = "#ffffff";
    essai.fillStyle = couleur || "#ffffff";
    var v = essai.fillStyle, r, g, b;
    if (v.charAt(0) === "#") {
      r = parseInt(v.substr(1, 2), 16); g = parseInt(v.substr(3, 2), 16); b = parseInt(v.substr(5, 2), 16);
    } else {
      var m = v.match(/[\d.]+/g) || [255, 255, 255];
      r = Number(m[0]); g = Number(m[1]); b = Number(m[2]);
    }
    return 0.299 * r + 0.587 * g + 0.114 * b < 128;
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
        if (deuxEquipes) {
          // Deux équipes : la couleur dit l'équipe, quel que soit le thème
          ctx.fillStyle = grille[l][c] === 2 ? couleurs.equipe2 : couleurs.equipe1;
        } else {
          ctx.fillStyle = couleurs.vivantes[t % n];
        }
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

    var p1 = Vie.population(grille, 1);
    var p2 = Vie.population(grille, 2);
    texteGeneration.textContent = generation;
    textePopulation.textContent = p1 + p2;
    texteEquipe1.textContent = p1;
    texteEquipe2.textContent = p2;
    // Le point de la courbe pour la génération affichée suit les dessins à la main
    var dernier = courbe[courbe.length - 1];
    if (dernier && dernier.g === generation) {
      dernier.p1 = p1;
      dernier.p2 = p2;
    } else {
      courbe.push({ g: generation, p1: p1, p2: p2 });
    }
    boutonRetour.disabled = historique.length === 0;
    dessinerCourbe();
  }

  // --- Souris et doigt ------------------------------------------------------

  function celluleSous(evenement) {
    var rect = canvas.getBoundingClientRect();
    var c = Math.floor((evenement.clientX - rect.left) / rect.width * taille);
    var l = Math.floor((evenement.clientY - rect.top) / rect.height * taille);
    if (l < 0 || l >= taille || c < 0 || c >= taille) return null;
    return { l: l, c: c };
  }

  // Valeur posée pendant un trait : 0 = on efface, 1 ou 2 = on fait naître
  // une cellule de cette équipe, null = on ne dessine pas.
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
    finTrait();
    if (valeur !== null) peindre(derniereCellule, valeurPinceau());
  }

  // Ce que pose le pinceau en mode Dessiner ou Effacer
  function valeurPinceau() { return pinceau ? equipeActive() : 0; }
  boutonsPinceau.forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.dataset.pinceau;
      choisirPinceau(v === "dessiner" ? true : v === "effacer" ? false : null);
    });
  });

  // Un « trait » = toutes les cellules changées d'un coup de pinceau.
  // On mémorise la grille une seule fois, au début du trait, pour pouvoir l'annuler avec « Retour ».
  var traitEnCours = false;
  function finTrait() { traitEnCours = false; }

  function peindre(cellule, valeur) {
    if (cellule && grille[cellule.l] && cellule.c < grille[cellule.l].length && grille[cellule.l][cellule.c] !== valeur) {
      if (!traitEnCours) {
        memoriser();
        traitEnCours = true;
      }
      grille[cellule.l][cellule.c] = valeur;
      grilleModifiee();
      dessiner();
    }
  }

  canvas.addEventListener("pointerdown", function (e) {
    var cellule = celluleSous(e);
    if (!cellule) return;
    e.preventDefault();
    if (motifChoisi && e.button === 0) {
      memoriser();
      Vie.placerMotif(grille, motifChoisi, cellule.l, cellule.c, equipeActive());
      choisirMotif(null);
      grilleModifiee();
      dessiner();
      return;
    }
    if (e.button === 2 || e.shiftKey) peinture = 0;
    else if (pinceau !== null) peinture = valeurPinceau();
    else peinture = grille[cellule.l][cellule.c] ? 0 : equipeActive();
    canvas.setPointerCapture(e.pointerId);
    finTrait();
    peindre(cellule, peinture);
  });

  canvas.addEventListener("pointermove", function (e) {
    var cellule = celluleSous(e);
    derniereCellule = cellule;
    if (peinture !== null) peindre(cellule, peinture);
    else if (pinceau !== null) peindre(cellule, valeurPinceau());
  });
  canvas.addEventListener("pointerleave", function () {
    derniereCellule = null;
    if (peinture === null) finTrait();
  });

  function arreterPeinture() { peinture = null; finTrait(); }
  canvas.addEventListener("pointerup", arreterPeinture);
  canvas.addEventListener("pointercancel", arreterPeinture);
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // --- Retour en arrière -------------------------------------------------------

  // Avant chaque changement (étape, trait de pinceau, motif, effacer…), on garde
  // une copie de la grille. « Retour » reprend la dernière copie.
  // Copie compacte : un octet par cellule (Uint8Array), pour économiser la mémoire.
  var historique = [];
  var HISTORIQUE_MAX = 200;

  // Population à chaque génération, pour la courbe : { g, p1, p2 }
  var courbe = [];

  function memoriser() {
    var copie = new Uint8Array(taille * taille);
    for (var l = 0; l < taille; l++) {
      for (var c = 0; c < taille; c++) copie[l * taille + c] = grille[l][c];
    }
    historique.push({
      cellules: copie,
      taille: taille,
      generation: generation,
      courbe: courbe,             // la courbe de ce moment-là…
      longueur: courbe.length     // …et le nombre de points qu'elle avait
    });
    if (historique.length > HISTORIQUE_MAX) historique.shift();
  }

  function retour() {
    if (!historique.length) return;
    if (enCours) basculer();
    arreterConstruction();
    var etat = historique.pop();
    taille = etat.taille;
    choixTaille.value = taille;
    try { localStorage.setItem("taille", taille); } catch (e) {}
    grille = Vie.grilleVide(taille, taille);
    for (var l = 0; l < taille; l++) {
      for (var c = 0; c < taille; c++) grille[l][c] = etat.cellules[l * taille + c];
    }
    generation = etat.generation;
    courbe = etat.courbe;
    courbe.length = etat.longueur; // on oublie les points d'après
    finTrait();
    grilleModifiee();
    dessiner();
  }

  // --- Détection de fin ----------------------------------------------------------

  // On retient l'empreinte des grilles déjà vues et à quelle génération.
  // Si une grille revient, la suite se répétera à l'infini : on prévient et on met en pause.
  var etatsVus = new Map();
  var ETATS_MAX = 500;
  var finSignalee = false; // une fois prévenu, on ne remet pas en pause tant que la grille n'est pas modifiée

  function verifierFin() {
    var cle = Vie.empreinte(grille);
    var message = null;
    if (Vie.population(grille) === 0) {
      message = "Plus aucune cellule vivante : la population s'est éteinte.";
    } else if (etatsVus.has(cle)) {
      var debut = etatsVus.get(cle);
      var periode = generation - debut;
      message = periode === 1
        ? "La grille ne bouge plus depuis la génération " + debut + " : c'est une forme stable."
        : "La grille se répète toutes les " + periode + " générations, depuis la génération " + debut + ".";
    }
    if (!etatsVus.has(cle)) etatsVus.set(cle, generation);
    if (etatsVus.size > ETATS_MAX) etatsVus.delete(etatsVus.keys().next().value);

    if (message && !finSignalee) {
      finSignalee = true;
      afficherMessage("Fin détectée", message);
      if (enCours) basculer();
    }
  }

  // Message au-dessus de la grille (fin détectée, grille vide…)
  function afficherMessage(titre, texte) {
    messageFin.querySelector("strong").textContent = titre;
    messageFin.querySelector("span").textContent = texte;
    messageFin.hidden = false;
  }

  // À appeler quand la grille change autrement que par une génération :
  // les grilles déjà vues ne veulent plus rien dire.
  function grilleModifiee() {
    etatsVus = new Map();
    finSignalee = false;
    messageFin.hidden = true;
  }

  // --- Commandes ------------------------------------------------------------

  function etape() {
    memoriser();
    if (etatsVus.size === 0) etatsVus.set(Vie.empreinte(grille), generation);
    grille = Vie.generationSuivante(grille, caseTore.checked);
    generation++;
    finTrait();
    verifierFin();
    dessiner();
  }

  function boucle() {
    etape();
    minuterie = setTimeout(boucle, 1000 / Number(curseurVitesse.value));
  }

  function basculer() {
    arreterConstruction(); // on fige le yin-yang s'il était en train de se dessiner
    // Grille vide : rien ne peut naître, on explique au lieu de lancer pour rien
    if (!enCours && Vie.population(grille) === 0) {
      afficherMessage("Grille vide", "Dessine des cellules, pose un motif ou clique sur « Aléatoire », puis relance.");
      return;
    }
    enCours = !enCours;
    boutonLecture.textContent = enCours ? "⏸ Pause" : "▶ Lancer";
    boutonLecture.classList.toggle("en-cours", enCours);
    if (enCours) {
      messageFin.hidden = true;
      boucle();
    } else {
      clearTimeout(minuterie);
    }
  }

  function remplacer(nouvelle) {
    memoriser();
    grille = nouvelle;
    generation = 0;
    courbe = []; // nouvelle courbe (l'ancienne reste dans l'historique)
    finTrait();
    grilleModifiee();
    dessiner();
  }

  function changerTaille(nouvelle) {
    arreterConstruction();
    memoriser();
    taille = nouvelle;
    grille = Vie.changerTaille(grille, taille, taille);
    try { localStorage.setItem("taille", taille); } catch (e) {}
    grilleModifiee();
    dessiner();
  }

  // --- Deux équipes ------------------------------------------------------------

  function changerEquipes(actif) {
    deuxEquipes = actif;
    caseEquipes.checked = actif;
    choixEquipe.hidden = !actif;
    statsEquipes.forEach(function (el) { el.hidden = !actif; });
    document.getElementById("stat-population").hidden = actif;
    dessiner();
  }

  function choisirEquipe(n) {
    equipePinceau = n;
    boutonsEquipe.forEach(function (b) {
      var actif = Number(b.dataset.equipe) === n;
      b.classList.toggle("actif", actif);
      b.setAttribute("aria-pressed", String(actif));
    });
  }

  caseEquipes.addEventListener("change", function () { changerEquipes(caseEquipes.checked); });
  boutonsEquipe.forEach(function (b) {
    b.addEventListener("click", function () { choisirEquipe(Number(b.dataset.equipe)); });
  });

  // --- Courbe de la population ------------------------------------------------------

  var courbeCanvas = document.getElementById("courbe");
  var courbeCtx = courbeCanvas.getContext("2d");
  var infobulle = document.getElementById("infobulle");
  var legende = document.getElementById("legende");
  var POINTS_VISIBLES = 200; // on montre les 200 dernières générations
  var survol = null; // index du point sous le curseur, ou null

  // Arrondit vers le haut à une graduation simple : 1, 2, 5, 10, 20, 50…
  function graduationMax(v) {
    if (v <= 5) return 5;
    var puissance = Math.pow(10, Math.floor(Math.log10(v)));
    var pas = [1, 2, 5, 10].find(function (k) { return k * puissance >= v; });
    return pas * puissance;
  }

  // Marges du tracé, en pixels CSS
  var MARGE = { gauche: 40, droite: 10, haut: 10, bas: 22 };

  function pointsVisibles() {
    return courbe.slice(Math.max(0, courbe.length - POINTS_VISIBLES));
  }

  function dessinerCourbe() {
    var ratio = window.devicePixelRatio || 1;
    var largeur = courbeCanvas.clientWidth;
    var hauteur = courbeCanvas.clientHeight;
    if (!largeur || !hauteur) return;
    if (courbeCanvas.width !== Math.round(largeur * ratio)) courbeCanvas.width = Math.round(largeur * ratio);
    if (courbeCanvas.height !== Math.round(hauteur * ratio)) courbeCanvas.height = Math.round(hauteur * ratio);
    var cx = courbeCtx;
    cx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cx.clearRect(0, 0, largeur, hauteur);

    var points = pointsVisibles();
    var series = deuxEquipes
      ? [{ nom: "Bleus", couleur: couleurs.courbe1, valeur: function (p) { return p.p1; } },
         { nom: "Oranges", couleur: couleurs.courbe2, valeur: function (p) { return p.p2; } }]
      : [{ nom: "Population", couleur: couleurs.courbeSeule, valeur: function (p) { return p.p1 + p.p2; } }];

    // Légende (texte dans la couleur du texte, la pastille porte la couleur)
    legende.innerHTML = "";
    series.forEach(function (s) {
      var el = document.createElement("span");
      var pastille = document.createElement("i");
      pastille.style.background = s.couleur;
      el.appendChild(pastille);
      el.appendChild(document.createTextNode(s.nom));
      legende.appendChild(el);
    });

    var max = 0;
    points.forEach(function (p) {
      series.forEach(function (s) { max = Math.max(max, s.valeur(p)); });
    });
    var yMax = graduationMax(max);
    var x0 = MARGE.gauche, x1 = largeur - MARGE.droite;
    var y0 = hauteur - MARGE.bas, y1 = MARGE.haut;
    function px(i) { return points.length > 1 ? x0 + (x1 - x0) * i / (points.length - 1) : (x0 + x1) / 2; }
    function py(v) { return y0 - (y0 - y1) * v / yMax; }

    // Graduations horizontales discrètes et leurs valeurs
    cx.font = "11px system-ui, sans-serif";
    cx.fillStyle = couleurs.texte;
    cx.strokeStyle = couleurs.axes;
    cx.lineWidth = 1;
    cx.textAlign = "right";
    cx.textBaseline = "middle";
    [0, yMax / 2, yMax].forEach(function (v) {
      var y = Math.round(py(v)) + 0.5;
      cx.beginPath();
      cx.moveTo(x0, y);
      cx.lineTo(x1, y);
      cx.stroke();
      cx.fillText(String(v), x0 - 6, y);
    });

    // Numéros de génération du début et de la fin
    if (points.length) {
      cx.textBaseline = "top";
      cx.textAlign = "left";
      cx.fillText("gén. " + points[0].g, x0, y0 + 6);
      cx.textAlign = "right";
      cx.fillText("gén. " + points[points.length - 1].g, x1, y0 + 6);
    }

    // Les lignes (2 px)
    cx.lineWidth = 2;
    cx.lineJoin = "round";
    cx.lineCap = "round";
    series.forEach(function (s) {
      cx.strokeStyle = s.couleur;
      cx.fillStyle = s.couleur;
      if (points.length === 1) {
        cx.beginPath();
        cx.arc(px(0), py(s.valeur(points[0])), 3, 0, 2 * Math.PI);
        cx.fill();
        return;
      }
      cx.beginPath();
      points.forEach(function (p, i) {
        if (i === 0) cx.moveTo(px(i), py(s.valeur(p)));
        else cx.lineTo(px(i), py(s.valeur(p)));
      });
      cx.stroke();
    });

    // Survol : trait vertical, points entourés de la couleur de la carte, infobulle
    if (survol !== null && survol < points.length) {
      var x = Math.round(px(survol)) + 0.5;
      cx.strokeStyle = couleurs.texte;
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(x, y1);
      cx.lineTo(x, y0);
      cx.stroke();
      series.forEach(function (s) {
        cx.beginPath();
        cx.arc(px(survol), py(s.valeur(points[survol])), 4, 0, 2 * Math.PI);
        cx.fillStyle = s.couleur;
        cx.fill();
        cx.lineWidth = 2;
        cx.strokeStyle = couleurs.carte;
        cx.stroke();
      });
      var p = points[survol];
      infobulle.textContent = "";
      var titre = document.createElement("strong");
      titre.textContent = "Génération " + p.g;
      infobulle.appendChild(titre);
      series.forEach(function (s) {
        var ligne = document.createElement("span");
        var pastille = document.createElement("i");
        pastille.style.background = s.couleur;
        ligne.appendChild(pastille);
        ligne.appendChild(document.createTextNode(s.nom + " : " + s.valeur(p)));
        infobulle.appendChild(ligne);
      });
      infobulle.hidden = false;
      // À droite du trait, ou à gauche s'il n'y a pas la place
      var gauche = px(survol) + 12;
      if (gauche + infobulle.offsetWidth > largeur) gauche = px(survol) - 12 - infobulle.offsetWidth;
      infobulle.style.left = Math.max(0, gauche) + "px";
    } else {
      infobulle.hidden = true;
    }
  }

  // La zone de survol couvre toute la hauteur du graphique, pas seulement la ligne
  function survolerCourbe(e) {
    var points = pointsVisibles();
    if (!points.length) return;
    var rect = courbeCanvas.getBoundingClientRect();
    var x = e.clientX - rect.left;
    var i = points.length > 1
      ? Math.round((x - MARGE.gauche) / (rect.width - MARGE.gauche - MARGE.droite) * (points.length - 1))
      : 0;
    survol = Math.min(points.length - 1, Math.max(0, i));
    dessinerCourbe();
  }
  courbeCanvas.addEventListener("pointermove", survolerCourbe);
  courbeCanvas.addEventListener("pointerdown", survolerCourbe);
  courbeCanvas.addEventListener("pointerleave", function () {
    survol = null;
    dessinerCourbe();
  });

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
  boutonRetour.addEventListener("click", retour);
  document.getElementById("aleatoire").addEventListener("click", function () {
    arreterConstruction();
    remplacer(Vie.grilleAleatoire(taille, taille, 0.25, deuxEquipes));
  });
  document.getElementById("effacer").addEventListener("click", function () {
    arreterConstruction();
    remplacer(Vie.grilleVide(taille, taille));
  });

  // --- Thème Yin et yang : construire le symbole sur la grille ---------------

  // true si la cellule (l, c) est noire dans un yin-yang centré de rayon R.
  // Moitié droite noire, petit demi-disque du haut blanc et du bas noir,
  // un point noir en haut, un point blanc en bas, et le cercle du contour.
  function noireDansYinYang(l, c, R) {
    var x = c + 0.5 - taille / 2;
    var y = l + 0.5 - taille / 2;
    var d = Math.sqrt(x * x + y * y);
    if (d > R) return false;
    if (d > R - 1) return true; // contour, pour voir la moitié blanche
    var dHaut = Math.sqrt(x * x + (y + R / 2) * (y + R / 2));
    var dBas = Math.sqrt(x * x + (y - R / 2) * (y - R / 2));
    if (dHaut < R / 6) return true;  // point noir dans la partie blanche
    if (dBas < R / 6) return false;  // point blanc dans la partie noire
    if (dHaut < R / 2) return false; // tête blanche
    if (dBas < R / 2) return true;   // tête noire
    return x > 0;
  }

  var construction = null; // minuterie de l'animation en cours

  function arreterConstruction() {
    if (construction) cancelAnimationFrame(construction);
    construction = null;
  }

  // Le symbole apparaît en tournant, comme tracé au pinceau, en un peu plus d'une seconde
  function construireYinYang() {
    if (enCours) basculer();
    arreterConstruction();
    choisirMotif(null);
    var R = Math.floor(taille * 0.45);
    var cellules = [];
    for (var l = 0; l < taille; l++) {
      for (var c = 0; c < taille; c++) {
        if (noireDansYinYang(l, c, R)) {
          var angle = Math.atan2(c + 0.5 - taille / 2, -(l + 0.5 - taille / 2)); // 0 en haut, sens des aiguilles
          cellules.push({ l: l, c: c, a: angle < 0 ? angle + 2 * Math.PI : angle });
        }
      }
    }
    cellules.sort(function (p, q) { return p.a - q.a; });
    remplacer(Vie.grilleVide(taille, taille));
    var parImage = Math.max(1, Math.ceil(cellules.length / 70));
    var i = 0;
    (function suite() {
      for (var k = 0; k < parImage && i < cellules.length; k++, i++) {
        var p = cellules[i];
        grille[p.l][p.c] = 1;
        teinteDe(p.l, p.c);
        teintes[p.l][p.c] = 0;
      }
      dessiner();
      construction = i < cellules.length ? requestAnimationFrame(suite) : null;
    })();
  }
  document.getElementById("construire-yinyang").addEventListener("click", construireYinYang);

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

  // --- Sauvegardes ---------------------------------------------------------------

  var CLE_SAUVEGARDES = "sauvegardes";
  var formSauver = document.getElementById("form-sauver");
  var champNom = document.getElementById("nom-sauvegarde");
  var listeSauvegardes = document.getElementById("liste-sauvegardes");
  var aucuneSauvegarde = document.getElementById("aucune-sauvegarde");
  var messageSauvegarde = document.getElementById("message-sauvegarde");
  var champFichier = document.getElementById("ouvrir-fichier");

  function lireSauvegardes() {
    try {
      var liste = JSON.parse(localStorage.getItem(CLE_SAUVEGARDES) || "[]");
      return Array.isArray(liste) ? liste : [];
    } catch (e) {
      return [];
    }
  }

  function ecrireSauvegardes(liste) {
    try {
      localStorage.setItem(CLE_SAUVEGARDES, JSON.stringify(liste));
      return true;
    } catch (e) {
      return false;
    }
  }

  function informer(texte) { messageSauvegarde.textContent = texte; }

  function afficherSauvegardes() {
    var liste = lireSauvegardes();
    listeSauvegardes.innerHTML = "";
    aucuneSauvegarde.hidden = liste.length > 0;
    liste.forEach(function (sauvegarde, i) {
      var li = document.createElement("li");
      var texte = document.createElement("div");
      var nom = document.createElement("strong");
      nom.textContent = sauvegarde.nom;
      var details = document.createElement("span");
      var d = sauvegarde.donnees || {};
      details.textContent = d.taille + " × " + d.taille + " · " + (d.cellules ? d.cellules.length : 0) +
        " cellules · " + new Date(sauvegarde.date).toLocaleDateString("fr-FR");
      texte.appendChild(nom);
      texte.appendChild(details);

      var charger = document.createElement("button");
      charger.type = "button";
      charger.className = "chip-btn";
      charger.textContent = "Charger";
      charger.addEventListener("click", function () {
        if (chargerDonnees(sauvegarde.donnees)) informer("« " + sauvegarde.nom + " » est chargé.");
      });

      var supprimer = document.createElement("button");
      supprimer.type = "button";
      supprimer.className = "chip-btn supprimer";
      supprimer.textContent = "Supprimer";
      supprimer.setAttribute("aria-label", "Supprimer « " + sauvegarde.nom + " »");
      supprimer.addEventListener("click", function () {
        if (!confirm("Supprimer « " + sauvegarde.nom + " » ?")) return;
        var l = lireSauvegardes();
        l.splice(i, 1);
        ecrireSauvegardes(l);
        afficherSauvegardes();
        informer("« " + sauvegarde.nom + " » est supprimé.");
      });

      li.appendChild(texte);
      li.appendChild(charger);
      li.appendChild(supprimer);
      listeSauvegardes.appendChild(li);
    });
  }

  // Charge une sauvegarde (du navigateur ou d'un fichier). Renvoie false si elle est invalide.
  function chargerDonnees(donnees) {
    var nouvelle = Vie.importer(donnees);
    if (!nouvelle || TAILLES.indexOf(nouvelle.length) < 0) {
      informer("Ce fichier n'est pas une sauvegarde valide du Jeu de la vie.");
      return false;
    }
    if (enCours) basculer();
    arreterConstruction();
    choisirMotif(null);
    memoriser();
    taille = nouvelle.length;
    choixTaille.value = taille;
    try { localStorage.setItem("taille", taille); } catch (e) {}
    grille = nouvelle;
    generation = 0;
    courbe = [];
    finTrait();
    grilleModifiee();
    // Un dessin avec des oranges passe en mode deux équipes
    if (Vie.population(grille, 2) > 0 && !deuxEquipes) changerEquipes(true);
    else dessiner();
    document.getElementById("jeu").scrollIntoView({ behavior: "smooth" });
    return true;
  }

  formSauver.addEventListener("submit", function (e) {
    e.preventDefault();
    var liste = lireSauvegardes();
    var nom = champNom.value.trim() || "Dessin " + (liste.length + 1);
    var sauvegarde = { nom: nom, date: Date.now(), donnees: Vie.exporter(grille) };
    // Même nom : on remplace l'ancienne sauvegarde
    var existante = liste.findIndex(function (s) { return s.nom === nom; });
    if (existante > -1) liste[existante] = sauvegarde;
    else liste.push(sauvegarde);
    if (!ecrireSauvegardes(liste)) {
      informer("Impossible d'enregistrer dans ce navigateur. Utilise « Télécharger en fichier ».");
      return;
    }
    champNom.value = "";
    afficherSauvegardes();
    informer(existante > -1 ? "« " + nom + " » est mis à jour." : "« " + nom + " » est sauvegardé.");
  });

  document.getElementById("telecharger").addEventListener("click", function () {
    var texte = JSON.stringify(Vie.exporter(grille));
    var lien = document.createElement("a");
    lien.href = URL.createObjectURL(new Blob([texte], { type: "application/json" }));
    lien.download = "jeu-de-la-vie-" + taille + "x" + taille + ".json";
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    setTimeout(function () { URL.revokeObjectURL(lien.href); }, 1000);
    informer("Fichier téléchargé : " + lien.download);
  });

  document.getElementById("ouvrir").addEventListener("click", function () { champFichier.click(); });
  champFichier.addEventListener("change", function () {
    var fichier = champFichier.files[0];
    if (!fichier) return;
    var lecteur = new FileReader();
    lecteur.onload = function () {
      var donnees = null;
      try { donnees = JSON.parse(lecteur.result); } catch (e) {}
      if (chargerDonnees(donnees)) informer("« " + fichier.name + " » est chargé.");
    };
    lecteur.readAsText(fichier);
    champFichier.value = ""; // pour pouvoir rouvrir le même fichier
  });

  // Raccourcis clavier (sauf dans la liste des tailles et le champ du nom)
  document.addEventListener("keydown", function (e) {
    if (e.target.tagName === "SELECT" || (e.target.tagName === "INPUT" && e.target.type === "text")) return;
    if (e.key === " ") {
      e.preventDefault();
      basculer();
    } else if (e.key === "ArrowRight") {
      etape();
    } else if (e.key === "ArrowLeft") {
      retour();
    } else if ((e.key === "1" || e.key === "2") && deuxEquipes && !e.ctrlKey && !e.metaKey && !e.altKey) {
      choisirEquipe(Number(e.key));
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
  afficherSauvegardes();
  redimensionner();
})();
