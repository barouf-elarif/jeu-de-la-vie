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
  var rotationMotif = 0;  // nombre de quarts de tour appliqués au motif choisi

  // Deux équipes : chaque cellule vivante vaut 1 (bleus) ou 2 (oranges).
  // Avec une seule équipe, on dessine toujours avec 1.
  var deuxEquipes = false;
  var equipePinceau = 1; // équipe utilisée pour dessiner quand il y a deux équipes
  function equipeActive() {
    if (partie) return partie.equipe; // pendant une partie, on pose les cellules de son équipe
    return deuxEquipes ? equipePinceau : 1;
  }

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
    // Un thème peut colorer les cellules selon leur place sur la grille :
    // « arc » = arc-en-ciel en diagonale, « soleil » = jaune au centre, rouge au bord
    couleurs.mode = style.getPropertyValue("--vivantes-mode").trim();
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
    var ratio = (window.devicePixelRatio || 1) * Math.max(1, zoomSite || 1);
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

  // Couleur d'une cellule selon sa place, pour les thèmes qui donnent --vivantes-mode :
  // arc, soleil, lignes, colonnes, centre ou rayures
  function couleurSelonPlace(l, c) {
    if (couleurs.mode === "arc") {
      // Du rouge en haut à gauche au violet en bas à droite
      return "hsl(" + Math.round((l + c) / (2 * taille) * 290) + ", 85%, 52%)";
    }
    if (couleurs.mode === "soleil") {
      // Jaune pâle au centre, puis orange, puis rouge vers les bords
      var x = c + 0.5 - taille / 2, y = l + 0.5 - taille / 2;
      var f = Math.min(1, Math.sqrt(x * x + y * y) / (taille * 0.72));
      return "hsl(" + Math.round(52 - 42 * f * f) + ", 95%, " + Math.round(55 - 6 * f) + "%)";
    }
    // Modes génériques : on prend les couleurs de --vivantes dans l'ordre
    var liste = couleurs.vivantes, nb = liste.length;
    var i = 0;
    if (couleurs.mode === "lignes") i = Math.floor(l / taille * nb);            // du haut vers le bas
    else if (couleurs.mode === "colonnes") i = Math.floor(c / taille * nb);     // de gauche à droite
    else if (couleurs.mode === "centre") {                                      // du centre vers les bords
      var dx = c + 0.5 - taille / 2, dy = l + 0.5 - taille / 2;
      i = Math.floor(Math.min(0.999, Math.sqrt(dx * dx + dy * dy) / (taille * 0.71)) * nb);
    }
    else if (couleurs.mode === "rayures") i = Math.floor((l + c) / 3) % nb;    // rayures en diagonale
    else return couleurs.vivante;
    return liste[Math.min(nb - 1, i)];
  }

  // --- Zoom et déplacement -------------------------------------------------------

  // La « vue » est le carré de cellules affiché : il commence à la ligne l0 et à la
  // colonne c0, et fait n cellules de côté. Sans zoom, n = taille (toute la grille).
  // En dessous de ×1, on voit aussi l'espace autour de la grille (et ce qui s'y cache…)
  var ZOOMS = [0.25, 0.35, 0.5, 0.7, 1, 1.5, 2, 3, 4, 6, 8];
  var NIVEAU_NORMAL = ZOOMS.indexOf(1);
  var niveauZoom = NIVEAU_NORMAL;
  var vue = { l0: 0, c0: 0, n: taille };

  function borner(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function bornerVue() {
    vue.n = Math.max(Math.min(6, taille), Math.round(taille / ZOOMS[niveauZoom]));
    if (vue.n >= taille) {
      // Dézoomé : la grille reste au centre, entourée d'espace
      vue.l0 = vue.c0 = -Math.floor((vue.n - taille) / 2);
    } else {
      vue.l0 = borner(vue.l0, 0, taille - vue.n);
      vue.c0 = borner(vue.c0, 0, taille - vue.n);
    }
  }

  // Change le zoom en gardant la cellule (centreL, centreC) au même endroit de l'écran
  function zoomer(sens, centreL, centreC) {
    var nouveau = borner(niveauZoom + sens, 0, ZOOMS.length - 1);
    if (nouveau === niveauZoom) return;
    if (centreL === undefined) {
      centreL = vue.l0 + vue.n / 2;
      centreC = vue.c0 + vue.n / 2;
    }
    var fracL = (centreL - vue.l0) / vue.n;
    var fracC = (centreC - vue.c0) / vue.n;
    niveauZoom = nouveau;
    bornerVue();
    vue.l0 = Math.round(centreL - fracL * vue.n);
    vue.c0 = Math.round(centreC - fracC * vue.n);
    bornerVue();
    majZoom();
    dessiner();
  }

  function deplacer(dl, dc) {
    var pas = Math.max(1, Math.round(vue.n / 4));
    vue.l0 += dl * pas;
    vue.c0 += dc * pas;
    bornerVue();
    dessiner();
  }

  function reinitialiserVue() {
    niveauZoom = NIVEAU_NORMAL;
    vue.l0 = 0;
    vue.c0 = 0;
    bornerVue();
    majZoom();
  }

  function majZoom() {
    document.getElementById("zoom-niveau").textContent = "×" + String(ZOOMS[niveauZoom]).replace(".", ",");
    document.getElementById("zoom-moins").disabled = niveauZoom === 0;
    document.getElementById("zoom-plus").disabled = niveauZoom === ZOOMS.length - 1;
    document.getElementById("deplacer").hidden = ZOOMS[niveauZoom] <= 1;
    canvas.classList.toggle("zoome", ZOOMS[niveauZoom] > 1);
  }

  // Dessine une partie de la grille (n × n cellules à partir de (l0, c0)) sur un
  // canvas carré de « cotePx » pixels. Sert pour l'écran et pour l'image téléchargée.
  function peindreGrille(cx, cotePx, l0, c0, n) {
    var cote = cotePx / n; // côté d'une cellule, en pixels
    // On vide d'abord : avec un fond semi-transparent (Futuriste), l'ancien dessin transparaîtrait
    cx.clearRect(0, 0, cotePx, cotePx);
    // Position et taille de la grille sur le dessin (plus petite que lui quand on dézoome)
    var gx = -c0 * cote, gy = -l0 * cote, gt = taille * cote;
    if (n > taille) peindreEspace(cx, cotePx, l0, c0, cote);
    cx.fillStyle = couleurs.morte;
    cx.fillRect(gx, gy, gt, gt);

    if (teintes.length !== taille) teintes = [];
    var nb = couleurs.vivantes.length;
    var cachee = partie && partie.cacher; // bataille : l'équipe adverse est cachée pendant le placement
    for (var l = Math.max(0, l0); l < Math.min(taille, l0 + n); l++) {
      for (var c = Math.max(0, c0); c < Math.min(taille, c0 + n); c++) {
        var t = teinteDe(l, c);
        if (t < 0 || grille[l][c] === cachee) continue;
        if (deuxEquipes) {
          // Deux équipes : la couleur dit l'équipe, quel que soit le thème
          cx.fillStyle = grille[l][c] === 2 ? couleurs.equipe2 : couleurs.equipe1;
        } else {
          cx.fillStyle = couleurs.mode ? couleurSelonPlace(l, c) : couleurs.vivantes[t % nb];
        }
        cx.fillRect((c - c0) * cote, (l - l0) * cote, cote, cote);
      }
    }

    // Les lignes de la grille, sauf si les cellules sont trop petites :
    // elles cacheraient alors les cellules.
    var ratio = cx === ctx ? (window.devicePixelRatio || 1) : 1;
    if (cote / ratio >= 5) {
      cx.strokeStyle = couleurs.lignes;
      cx.lineWidth = 1;
      cx.beginPath();
      var debutL = Math.max(0, l0), finL = Math.min(taille, l0 + n);
      var debutC = Math.max(0, c0), finC = Math.min(taille, c0 + n);
      for (var i = debutC; i <= finC; i++) {
        var x = Math.round((i - c0) * cote) + 0.5;
        cx.moveTo(x, (debutL - l0) * cote);
        cx.lineTo(x, (finL - l0) * cote);
      }
      for (var j = debutL; j <= finL; j++) {
        var y = Math.round((j - l0) * cote) + 0.5;
        cx.moveTo((debutC - c0) * cote, y);
        cx.lineTo((finC - c0) * cote, y);
      }
      cx.stroke();
    }
    // Dézoomé : un liseré autour de la grille pour bien la voir dans l'espace
    if (n > taille) {
      cx.strokeStyle = couleurs.vivante;
      cx.lineWidth = 2;
      cx.strokeRect(gx - 1, gy - 1, gt + 2, gt + 2);
    }
  }

  // --- L'espace autour de la grille, et l'OVNI caché ------------------------------------

  // Les étoiles sont placées une fois pour toutes (en cellules, autour de la grille),
  // pour qu'elles restent au même endroit quand on zoome.
  var etoiles = [], etoilesTaille = 0;
  function preparerEtoiles() {
    if (etoilesTaille === taille) return;
    etoilesTaille = taille;
    etoiles = [];
    var graine = 7;
    function hasard() { graine = (graine * 16807) % 2147483647; return graine / 2147483647; }
    for (var i = 0; i < 220; i++) {
      etoiles.push({ l: -1.5 * taille + hasard() * 4 * taille, c: -1.5 * taille + hasard() * 4 * taille, eclat: hasard() });
    }
  }

  // L'OVNI : un dessin de 7 × 5 « pixels » (chaque pixel fait k cellules), tout en
  // haut à gauche, assez loin pour n'apparaître qu'au dézoom maximal (×0,25).
  var OVNI = [
    "..ccc..",
    ".ccccc.",
    "ggggggg",
    "gjgjgjg",
    ".ggggg."
  ];
  var COULEURS_OVNI = { c: "#8fe9ff", g: "#b8c2d6", j: "#ffd84d" };
  function placeOvni() {
    var k = Math.max(1, Math.round(taille / 25));
    return { l: Math.round(-1.35 * taille), c: Math.round(-1.35 * taille), k: k, h: 5 * k, w: 7 * k };
  }

  function peindreEspace(cx, cotePx, l0, c0, cote) {
    cx.fillStyle = "#070b1a";
    cx.fillRect(0, 0, cotePx, cotePx);
    preparerEtoiles();
    etoiles.forEach(function (e) {
      var x = (e.c - c0) * cote, y = (e.l - l0) * cote;
      if (x < 0 || y < 0 || x > cotePx || y > cotePx) return;
      cx.fillStyle = "rgba(255, 255, 255, " + (0.35 + e.eclat * 0.6) + ")";
      var r = e.eclat > 0.85 ? 2 : 1;
      cx.fillRect(x, y, r * (cotePx / 400), r * (cotePx / 400));
    });
    var o = placeOvni();
    // Un halo doux sous l'OVNI, pour qu'on le remarque une fois qu'il est à l'écran
    var cxo = (o.c + o.w / 2 - c0) * cote, cyo = (o.l + o.h / 2 - l0) * cote;
    var halo = cx.createRadialGradient(cxo, cyo, 0, cxo, cyo, o.w * cote);
    halo.addColorStop(0, "rgba(143, 233, 255, 0.35)");
    halo.addColorStop(1, "rgba(143, 233, 255, 0)");
    cx.fillStyle = halo;
    cx.fillRect(cxo - o.w * cote, cyo - o.w * cote, 2 * o.w * cote, 2 * o.w * cote);
    OVNI.forEach(function (ligne, i) {
      for (var j = 0; j < ligne.length; j++) {
        var couleur = COULEURS_OVNI[ligne[j]];
        if (!couleur) continue;
        cx.fillStyle = couleur;
        cx.fillRect((o.c + j * o.k - c0) * cote, (o.l + i * o.k - l0) * cote, o.k * cote + 0.5, o.k * cote + 0.5);
      }
    });
  }

  // Le curseur est-il sur l'OVNI ? (avec un peu de marge, pour viser facilement)
  function surOvni(evenement) {
    if (vue.n <= taille) return false;
    var rect = canvas.getBoundingClientRect();
    var l = vue.l0 + (evenement.clientY - rect.top) / rect.height * vue.n;
    var c = vue.c0 + (evenement.clientX - rect.left) / rect.width * vue.n;
    var o = placeOvni(), marge = o.k;
    return l >= o.l - marge && l <= o.l + o.h + marge && c >= o.c - marge && c <= o.c + o.w + marge;
  }

  // Trouver l'OVNI débloque le thème secret « Extraterrestre »
  function lireSecrets() {
    try { return JSON.parse(localStorage.getItem("jdlv-secrets") || "[]"); } catch (e) { return []; }
  }
  function majSecret() {
    var trouve = lireSecrets().indexOf("extraterrestre") > -1;
    var b = document.getElementById("theme-secret");
    if (!b) return;
    b.disabled = !trouve;
    b.textContent = trouve ? "👽 Extraterrestre" : "🔒 ???";
    b.title = trouve ? "Thème trouvé en dézoomant très loin de la grille" : "À trouver";
    document.getElementById("secret-indice").textContent = trouve
      ? "Bravo, tu as trouvé l'OVNI caché dans l'espace !"
      : "Quelque chose se cache très loin de la grille… Dézoome au maximum pour le trouver.";
  }
  function trouverOvni() {
    var secrets = lireSecrets();
    var nouveau = secrets.indexOf("extraterrestre") < 0;
    if (nouveau) {
      secrets.push("extraterrestre");
      try { localStorage.setItem("jdlv-secrets", JSON.stringify(secrets)); } catch (e) {}
      majSecret();
    }
    var ancienne = document.querySelector(".secret-bulle");
    if (ancienne) ancienne.remove();
    var bulle = document.createElement("div");
    bulle.className = "secret-bulle";
    bulle.setAttribute("role", "status");
    var texte = document.createElement("span");
    bulle.appendChild(texte);
    var bouton = document.createElement("button");
    bouton.type = "button";
    bulle.appendChild(bouton);

    var precedent = null;
    try { precedent = localStorage.getItem("theme"); } catch (e) {}
    if (precedent === "extraterrestre") {
      texte.textContent = "🛸 Coucou, c'est encore l'OVNI ! Tu as déjà son thème 👽 Extraterrestre.";
      bouton.hidden = true;
    } else if (nouveau) {
      // Découverte : on met le thème tout de suite, pour qu'on voie bien ce qu'on a gagné
      document.getElementById("theme-secret").click();
      texte.textContent = "🛸 Tu as trouvé l'OVNI ! Le thème secret 👽 Extraterrestre est débloqué (Laboratoire 🧪 › Secret).";
      bouton.textContent = "Revenir à mon thème";
      bouton.addEventListener("click", function () {
        var choix = document.querySelector('[data-theme-choice="' + (precedent || "auto") + '"]') ||
                    document.querySelector('[data-theme-choice="auto"]');
        choix.click();
        bulle.remove();
      });
    } else {
      texte.textContent = "🛸 Tu as déjà trouvé l'OVNI : son thème 👽 Extraterrestre est dans le Laboratoire 🧪.";
      bouton.textContent = "Le mettre";
      bouton.addEventListener("click", function () {
        document.getElementById("theme-secret").click();
        bulle.remove();
      });
    }
    document.body.appendChild(bulle);
    setTimeout(function () { bulle.remove(); }, 12000);
  }

  function dessiner() {
    bornerVue();
    peindreGrille(ctx, canvas.width, vue.l0, vue.c0, vue.n);
    var cote = canvas.width / vue.n;

    // Partie en cours : on grise ce qui est hors de la zone du joueur
    if (partie && partie.zone && partie.phase === "placement") {
      ctx.fillStyle = "rgba(120, 120, 120, 0.4)";
      var haut = Math.max(0, -vue.l0) * cote, hauteur = Math.min(taille, vue.l0 + vue.n) * cote - Math.max(0, vue.l0) * cote;
      // colonnes à griser : de 0 au début de la zone, et de la fin de la zone au bord de la grille
      [[0, partie.zone.c0], [partie.zone.c1 + 1, taille]].forEach(function (bande) {
        var debut = Math.max(bande[0], vue.c0), fin = Math.min(bande[1], vue.c0 + vue.n);
        if (fin > debut) ctx.fillRect((debut - vue.c0) * cote, haut, (fin - debut) * cote, hauteur);
      });
    }

    // Aperçu du motif choisi sous le curseur, en transparence
    if (motifChoisi && derniereCellule) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = deuxEquipes ? (equipeActive() === 2 ? couleurs.equipe2 : couleurs.equipe1) : couleurs.vivante;
      Vie.cellulesMotif(motifChoisi, rotationMotif).forEach(function (p) {
        var l = (derniereCellule.l + p[0]) % taille - vue.l0;
        var c = (derniereCellule.c + p[1]) % taille - vue.c0;
        if (l >= 0 && l < vue.n && c >= 0 && c < vue.n) ctx.fillRect(c * cote, l * cote, cote, cote);
      });
      ctx.globalAlpha = 1;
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
    boutonRetour.disabled = historique.length === 0 || (partie !== null && partie.phase !== "placement");
    dessinerCourbe();
    majBandeau();
  }

  // --- Souris et doigt ------------------------------------------------------

  function celluleSous(evenement) {
    var rect = canvas.getBoundingClientRect();
    var c = vue.c0 + Math.floor((evenement.clientX - rect.left) / rect.width * vue.n);
    var l = vue.l0 + Math.floor((evenement.clientY - rect.top) / rect.height * vue.n);
    if (l < Math.max(0, vue.l0) || l >= Math.min(taille, vue.l0 + vue.n) ||
        c < Math.max(0, vue.c0) || c >= Math.min(taille, vue.c0 + vue.n)) return null;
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
      if (!autoriser(cellule.l, cellule.c, valeur)) return;
      if (!traitEnCours) {
        memoriser();
        traitEnCours = true;
      }
      grille[cellule.l][cellule.c] = valeur;
      grilleModifiee();
      dessiner();
    }
  }

  function poserMotif(cellule) {
    var equipe = equipeActive();
    var cases = Vie.cellulesMotif(motifChoisi, rotationMotif).map(function (p) {
      return { l: (cellule.l + p[0]) % taille, c: (cellule.c + p[1]) % taille };
    });
    // Pendant une partie, chaque case du motif doit respecter les règles de placement
    if (partie) {
      var nouvelles = cases.filter(function (k) { return grille[k.l][k.c] === 0; }).length;
      for (var i = 0; i < cases.length; i++) {
        if (!autoriser(cases[i].l, cases[i].c, equipe, true)) return;
      }
      if (Vie.population(grille, partie.equipe) + nouvelles > partie.budget) {
        infoPartie("Ce motif ajouterait " + nouvelles + " cellules : il ne reste que " +
          (partie.budget - Vie.population(grille, partie.equipe)) + " cellules à placer.");
        return;
      }
    }
    memoriser();
    Vie.placerMotif(grille, motifChoisi, cellule.l, cellule.c, equipe, rotationMotif);
    choisirMotif(null);
    grilleModifiee();
    dessiner();
  }

  canvas.addEventListener("pointerdown", function (e) {
    if (surOvni(e)) {
      e.preventDefault();
      trouverOvni();
      return;
    }
    var cellule = celluleSous(e);
    if (!cellule) return;
    e.preventDefault();
    if (motifChoisi && e.button === 0) {
      poserMotif(cellule);
      return;
    }
    if (e.button === 2 || e.shiftKey) peinture = 0;
    else if (pinceau !== null) peinture = valeurPinceau();
    else peinture = grille[cellule.l][cellule.c] ? 0 : equipeActive();
    // Le trait continue même si le doigt sort de la grille
    try { canvas.setPointerCapture(e.pointerId); } catch (erreur) {}
    finTrait();
    peindre(cellule, peinture);
  });

  canvas.addEventListener("pointermove", function (e) {
    canvas.classList.toggle("sur-ovni", surOvni(e));
    var cellule = celluleSous(e);
    var change = !cellule !== !derniereCellule || (cellule && (cellule.l !== derniereCellule.l || cellule.c !== derniereCellule.c));
    derniereCellule = cellule;
    if (peinture !== null) peindre(cellule, peinture);
    else if (pinceau !== null) peindre(cellule, valeurPinceau());
    else if (motifChoisi && change) dessiner(); // l'aperçu du motif suit le curseur
  });
  canvas.addEventListener("pointerleave", function () {
    derniereCellule = null;
    if (peinture === null) finTrait();
    if (motifChoisi) dessiner();
  });

  function arreterPeinture() { peinture = null; finTrait(); }
  canvas.addEventListener("pointerup", arreterPeinture);
  canvas.addEventListener("pointercancel", arreterPeinture);
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // Pavé tactile : pincer (ou Ctrl + molette) zoome autour du curseur ;
  // une fois zoomé, glisser à deux doigts (molette) déplace la vue.
  var cumulZoom = 0;
  canvas.addEventListener("wheel", function (e) {
    if (e.ctrlKey) {
      e.preventDefault();
      cumulZoom += e.deltaY;
      if (Math.abs(cumulZoom) >= 40) {
        var rect = canvas.getBoundingClientRect();
        var centreL = vue.l0 + (e.clientY - rect.top) / rect.height * vue.n;
        var centreC = vue.c0 + (e.clientX - rect.left) / rect.width * vue.n;
        zoomer(cumulZoom < 0 ? 1 : -1, centreL, centreC);
        cumulZoom = 0;
      }
    } else if (ZOOMS[niveauZoom] > 1) {
      e.preventDefault();
      var taillePx = canvas.getBoundingClientRect().width / vue.n;
      vue.l0 += Math.round(e.deltaY / taillePx);
      vue.c0 += Math.round(e.deltaX / taillePx);
      bornerVue();
      dessiner();
    }
  }, { passive: false });

  document.getElementById("zoom-plus").addEventListener("click", function () { zoomer(1); });
  document.getElementById("zoom-moins").addEventListener("click", function () { zoomer(-1); });
  document.querySelectorAll("[data-deplacer]").forEach(function (b) {
    var sens = { haut: [-1, 0], bas: [1, 0], gauche: [0, -1], droite: [0, 1] }[b.dataset.deplacer];
    b.addEventListener("click", function () { deplacer(sens[0], sens[1]); });
  });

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
    if (partie && partie.phase !== "placement") return; // pas de retour en pleine partie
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
    verifierPartie();
    dessiner();
  }

  function boucle() {
    minuterie = null;
    if (!enCours) return;
    etape();
    // etape() a pu mettre en pause (fin détectée, fin de partie) : dans ce cas on ne relance pas,
    // sinon une boucle « fantôme » continuerait sans qu'aucun bouton ne puisse l'arrêter
    if (enCours) minuterie = setTimeout(boucle, 1000 / Number(curseurVitesse.value));
  }

  function basculer() {
    arreterConstruction(); // on fige le yin-yang s'il était en train de se dessiner
    if (!enCours && !partiePeutAvancer()) return;
    // Grille vide : rien ne peut naître, on explique au lieu de lancer pour rien
    if (!enCours && Vie.population(grille) === 0) {
      afficherMessage("Grille vide", "Dessine des cellules, pose un motif ou clique sur « Aléatoire », puis relance.");
      return;
    }
    enCours = !enCours;
    boutonLecture.textContent = enCours ? "⏸ Pause" : "▶ Lancer";
    boutonLecture.classList.toggle("en-cours", enCours);
    clearTimeout(minuterie); // jamais deux boucles en même temps
    minuterie = null;
    if (enCours) {
      messageFin.hidden = true;
      boucle();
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

  // --- Jeux : bataille à deux joueurs et défis ------------------------------------

  // Une partie impose des règles de placement, puis se joue toute seule.
  // partie = {
  //   type: "bataille" ou "defi",
  //   phase: "placement" (on pose ses cellules), "combat" (ça tourne) ou "fin",
  //   equipe: l'équipe qui place en ce moment (1 = bleus, 2 = oranges),
  //   budget: nombre maximum de cellules à placer,
  //   zone: { c0, c1 } colonnes autorisées, ou null pour toute la grille,
  //   cacher: équipe cachée pendant le placement (bataille), ou null,
  //   depart: copie de la grille au lancement, pour « Recommencer »
  // }
  var partie = null;
  var GENERATIONS_BATAILLE = 100;

  var bandeau = document.getElementById("partie");
  var bandeauTitre = document.getElementById("partie-titre");
  var bandeauTexte = document.getElementById("partie-texte");
  var bandeauInfo = document.getElementById("partie-info");
  var bandeauBoutons = document.getElementById("partie-boutons");
  var messagePartie = ""; // dernier avertissement (« hors de ta zone »…)

  var DEFIS = [
    {
      id: "voyageur", titre: "Voyageur", taille: 40, budget: 5, zone: { c0: 0, c1: 9 },
      but: "Avec 5 cellules au plus, posées dans le quart gauche, fais arriver une cellule dans le quart droit. Indice : un motif bien tourné voyage.",
      verifier: function (e) {
        var arrivee = e.grille.some(function (rangee) {
          return rangee.slice(30).some(function (v) { return v !== 0; });
        });
        if (arrivee) return { gagne: true, texte: "Une cellule a atteint le quart droit à la génération " + e.generation + "." };
        if (e.fin) return { gagne: false, texte: "La grille s'est arrêtée à la génération " + e.generation + " sans atteindre le quart droit." };
        return null;
      }
    },
    {
      id: "explosion", titre: "Explosion", taille: 60, budget: 10,
      but: "Avec 10 cellules au plus, atteins 100 cellules vivantes en même temps.",
      verifier: function (e) {
        if (e.population >= 100) return { gagne: true, texte: e.population + " cellules à la génération " + e.generation + " !" };
        if (e.fin) return { gagne: false, texte: "La grille s'est figée avec au plus " + e.record + " cellules." };
        return null;
      }
    },
    {
      id: "nature-morte", titre: "Nature morte", taille: 20, budget: 8, exact: true,
      but: "Avec exactement 8 cellules, crée une forme qui ne bouge jamais.",
      verifier: function (e) {
        if (e.generation < 1) return null;
        return e.identiqueAuDepart
          ? { gagne: true, texte: "Ta forme ne bouge pas d'une case : c'est une nature morte." }
          : { gagne: false, texte: "Ta forme a changé dès la première génération." };
      }
    },
    {
      id: "longue-vie", titre: "Longue vie", taille: 60, budget: 7,
      but: "Avec 7 cellules au plus, garde la grille en mouvement jusqu'à la génération 200 : elle ne doit ni se vider, ni se figer, ni se répéter.",
      verifier: function (e) {
        if (e.fin) return { gagne: false, texte: "La grille s'est arrêtée à la génération " + e.generation + "." };
        if (e.generation >= 200) return { gagne: true, texte: "Toujours en mouvement à la génération 200." };
        return null;
      }
    },
    {
      id: "conquete", titre: "Conquête", taille: 40, budget: 15, equipes: true, zone: { c0: 0, c1: 19 },
      but: "Les oranges occupent déjà la droite. Place 15 bleus au plus sur la moitié gauche : à la génération 100, il doit y avoir plus de bleus que d'oranges.",
      preparer: function (g) {
        // Des oranges au hasard sur les 12 colonnes de droite
        for (var l = 0; l < g.length; l++) {
          for (var c = g.length - 12; c < g.length; c++) if (Math.random() < 0.2) g[l][c] = 2;
        }
      },
      verifier: function (e) {
        if (e.p1 === 0) return { gagne: false, texte: "Il n'y a plus aucun bleu à la génération " + e.generation + "." };
        if (e.generation >= 100) {
          return e.p1 > e.p2
            ? { gagne: true, texte: e.p1 + " bleus contre " + e.p2 + " oranges." }
            : { gagne: false, texte: e.p1 + " bleus contre " + e.p2 + " oranges : les oranges tiennent toujours." };
        }
        return null;
      }
    }
  ];

  function lireDefisReussis() {
    try { return JSON.parse(localStorage.getItem("defis-reussis") || "[]"); } catch (e) { return []; }
  }

  // Les commandes qui changeraient les règles en pleine partie sont désactivées
  var controlesVerrouilles = ["taille", "tore", "deux-equipes", "aleatoire", "construire-yinyang", "telecharger", "ouvrir"];
  function verrouiller(oui) {
    controlesVerrouilles.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.disabled = oui;
    });
    document.querySelectorAll("#liste-sauvegardes .chip-btn:not(.supprimer)").forEach(function (b) { b.disabled = oui; });
    document.querySelectorAll("[data-equipe]").forEach(function (b) { b.disabled = oui; });
  }

  // Avertissement affiché dans le bandeau de la partie
  function infoPartie(texte) {
    messagePartie = texte;
    majBandeau();
  }

  // Règles de placement : la cellule (l, c) peut-elle recevoir « valeur » ?
  // « sansBudget » : pour un motif, le nombre de cellules est vérifié d'un coup, pas case par case.
  function autoriser(l, c, valeur, sansBudget) {
    if (!partie) return true;
    function refus(texte) { infoPartie(texte); return false; }
    if (partie.phase !== "placement") return refus("La partie est lancée : on ne touche plus à la grille.");
    if (partie.zone && (c < partie.zone.c0 || c > partie.zone.c1)) {
      return refus("Place tes cellules dans ta zone : la partie de la grille qui n'est pas grisée.");
    }
    var actuelle = grille[l][c];
    if (actuelle !== 0 && actuelle !== partie.equipe) return refus("Cette cellule appartient à l'autre équipe.");
    if (valeur !== 0 && actuelle === 0 && !sansBudget && Vie.population(grille, partie.equipe) >= partie.budget) {
      return refus("Tu as déjà placé tes " + partie.budget + " cellules. Efface-en une pour la mettre ailleurs.");
    }
    messagePartie = "";
    return true;
  }

  function quitterPlein() {
    if (enCours) basculer();
    arreterConstruction();
    choisirMotif(null);
    choisirPinceau(null);
  }

  // Prépare la grille et les réglages d'une nouvelle partie
  function installerPartie(config, grilleDepart) {
    quitterPlein();
    partie = config;
    taille = config.taille;
    choixTaille.value = taille;
    caseTore.checked = config.tore;
    grille = grilleDepart || Vie.grilleVide(taille, taille);
    generation = 0;
    courbe = [];
    historique = [];
    messagePartie = "";
    finTrait();
    grilleModifiee();
    reinitialiserVue();
    verrouiller(true);
    changerEquipes(!!config.equipes); // redessine
    document.getElementById("jeu").scrollIntoView({ behavior: "smooth" });
  }

  function commencerBataille() {
    var budget = Number(document.getElementById("budget-bataille").value);
    installerPartie({
      type: "bataille", phase: "placement", taille: 40, tore: true, equipes: true,
      budget: budget, equipe: 1, zone: { c0: 0, c1: 19 }, cacher: null
    });
  }

  function commencerDefi(defi, grilleDepart) {
    var g = grilleDepart;
    if (!g) {
      g = Vie.grilleVide(defi.taille, defi.taille);
      if (defi.preparer) defi.preparer(g);
    }
    installerPartie({
      type: "defi", defi: defi, phase: "placement", taille: defi.taille, tore: false,
      equipes: !!defi.equipes, budget: defi.budget, equipe: 1,
      zone: defi.zone || null,
      cacher: null, record: 0, initiale: copieGrille(g)
    }, g);
  }

  function copieGrille(g) { return g.map(function (r) { return r.slice(); }); }

  function quitterPartie() {
    quitterPlein();
    partie = null;
    verrouiller(false);
    historique = [];
    grilleModifiee();
    dessiner();
  }

  // Passe au combat : on garde la grille de départ pour pouvoir recommencer
  function lancerCombat() {
    partie.phase = "combat";
    partie.cacher = null;
    partie.depart = copieGrille(grille);
    partie.empreinteDepart = Vie.empreinte(grille);
    partie.record = Vie.population(grille);
    historique = [];
    messagePartie = "";
    grilleModifiee();
    dessiner();
  }

  // Appelée avant Lancer ou Étape : vérifie qu'on a le droit d'avancer
  function partiePeutAvancer() {
    if (!partie || partie.phase === "combat") return true;
    if (partie.phase === "fin") {
      infoPartie("La partie est terminée : choisis une action dans ce bandeau.");
      return false;
    }
    if (partie.type === "bataille") {
      infoPartie("Termine d'abord le placement avec le bouton de ce bandeau.");
      return false;
    }
    var n = Vie.population(grille, partie.equipe);
    if (n === 0) {
      infoPartie("Place d'abord tes cellules sur la grille.");
      return false;
    }
    if (partie.defi.exact && n !== partie.budget) {
      infoPartie("Il faut exactement " + partie.budget + " cellules : tu en as " + n + ".");
      return false;
    }
    lancerCombat();
    return true;
  }

  // Après chaque génération : la partie est-elle gagnée, perdue ou finie ?
  function verifierPartie() {
    if (!partie || partie.phase !== "combat") return;
    var p1 = Vie.population(grille, 1);
    var p2 = Vie.population(grille, 2);
    partie.record = Math.max(partie.record, p1 + p2);
    if (partie.type === "bataille") {
      if (generation >= GENERATIONS_BATAILLE || finSignalee || p1 === 0 || p2 === 0) {
        partie.phase = "fin";
        partie.resultat = { p1: p1, p2: p2, generation: generation };
      }
    } else {
      var r = partie.defi.verifier({
        generation: generation, population: p1 + p2, p1: p1, p2: p2, fin: finSignalee, grille: grille,
        record: partie.record,
        identiqueAuDepart: Vie.empreinte(grille) === partie.empreinteDepart
      });
      if (r) {
        partie.phase = "fin";
        partie.resultat = r;
        if (r.gagne) {
          var reussis = lireDefisReussis();
          if (reussis.indexOf(partie.defi.id) < 0) reussis.push(partie.defi.id);
          try { localStorage.setItem("defis-reussis", JSON.stringify(reussis)); } catch (e) {}
          afficherDefis();
        }
      }
    }
    if (partie.phase === "fin" && enCours) basculer();
  }

  function bouton(texte, action, principal) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "bouton" + (principal ? " principal" : "");
    b.textContent = texte;
    b.addEventListener("click", action);
    bandeauBoutons.appendChild(b);
  }

  // Met à jour le bandeau de la partie (appelée à chaque dessin)
  var etatBandeau = "";
  function majBandeau() {
    bandeau.hidden = !partie;
    if (!partie) { etatBandeau = ""; return; }
    // Les boutons d'équipe montrent le joueur qui place
    if (partie.equipe !== equipePinceau) choisirEquipe(partie.equipe);
    var p1 = Vie.population(grille, 1);
    var p2 = Vie.population(grille, 2);
    var titre, texte, info = "", cle = partie.type + partie.phase + partie.equipe;

    if (partie.type === "bataille") {
      if (partie.phase === "placement") {
        var nom = partie.equipe === 1 ? "bleu" : "orange";
        titre = "⚔️ Bataille · Joueur " + nom;
        texte = partie.equipe === 1
          ? "Place jusqu'à " + partie.budget + " cellules sur la moitié gauche. Joueur orange : ne regarde pas l'écran !"
          : "Place jusqu'à " + partie.budget + " cellules sur la moitié droite. Les cellules bleues sont cachées.";
        info = "Cellules placées : " + Vie.population(grille, partie.equipe) + " / " + partie.budget;
      } else if (partie.phase === "combat") {
        titre = "⚔️ Bataille en cours";
        texte = "Après " + GENERATIONS_BATAILLE + " générations, l'équipe qui a le plus de cellules gagne.";
        info = "Génération " + generation + " / " + GENERATIONS_BATAILLE + " · Bleus " + p1 + " · Oranges " + p2;
      } else {
        var r = partie.resultat;
        titre = r.p1 === r.p2 ? "🤝 Égalité !" : "🏆 Victoire des " + (r.p1 > r.p2 ? "bleus" : "oranges") + " !";
        texte = r.p1 + " bleus contre " + r.p2 + " oranges à la génération " + r.generation + ".";
      }
    } else {
      var d = partie.defi;
      if (partie.phase === "fin") {
        titre = partie.resultat.gagne ? "🏆 Défi réussi : " + d.titre : "❌ Défi raté : " + d.titre;
        texte = partie.resultat.texte;
      } else {
        titre = "🎯 Défi : " + d.titre;
        texte = d.but;
        info = partie.phase === "placement"
          ? "Cellules placées : " + Vie.population(grille, partie.equipe) + " / " + partie.budget +
            (d.exact ? " (exactement)" : "") + " · Clique sur ▶ Lancer quand tu es prêt."
          : "Génération " + generation + " · " + (d.equipes ? "Bleus " + p1 + " · Oranges " + p2 : "Cellules " + (p1 + p2));
      }
    }
    bandeauTitre.textContent = titre;
    bandeauTexte.textContent = texte;
    bandeauInfo.textContent = messagePartie || info;
    bandeauInfo.classList.toggle("alerte", !!messagePartie);
    bandeau.classList.toggle("gagne", partie.phase === "fin" && (partie.type === "bataille" || partie.resultat.gagne));
    bandeau.classList.toggle("perdu", partie.phase === "fin" && partie.type === "defi" && !partie.resultat.gagne);

    // Les boutons ne changent qu'avec la phase (sinon on recréerait des boutons sous le curseur)
    if (cle === etatBandeau) return;
    etatBandeau = cle;
    bandeauBoutons.innerHTML = "";
    if (partie.type === "bataille") {
      if (partie.phase === "placement" && partie.equipe === 1) {
        bouton("J'ai fini : au joueur orange ➜", function () {
          if (Vie.population(grille, 1) === 0) { infoPartie("Place au moins une cellule bleue."); return; }
          partie.equipe = 2;
          partie.zone = { c0: 20, c1: 39 };
          partie.cacher = 1;
          historique = []; // l'orange ne doit pas pouvoir revenir sur les placements bleus
          messagePartie = "";
          dessiner();
        }, true);
      } else if (partie.phase === "placement") {
        bouton("⚔️ Lancer la bataille", function () {
          if (Vie.population(grille, 2) === 0) { infoPartie("Place au moins une cellule orange."); return; }
          lancerCombat();
          basculer();
        }, true);
      } else if (partie.phase === "fin") {
        bouton("Revoir la bataille", function () {
          var depart = partie.depart;
          commencerBatailleDepuis(depart);
        }, true);
        bouton("Nouvelle bataille", commencerBataille);
      }
    } else {
      if (partie.phase !== "placement") {
        bouton("↺ Recommencer avec mon départ", function () {
          var config = partie;
          commencerDefi(config.defi, copieGrille(config.depart));
        }, partie.phase === "fin");
        bouton("Recommencer de zéro", function () {
          var config = partie;
          commencerDefi(config.defi, copieGrille(config.initiale));
        });
      }
    }
    bouton(partie.type === "bataille" ? "Quitter la bataille" : "Quitter le défi", quitterPartie);
  }

  // Rejoue une bataille avec les mêmes placements
  function commencerBatailleDepuis(depart) {
    installerPartie({
      type: "bataille", phase: "placement", taille: 40, tore: true, equipes: true,
      budget: partie.budget, equipe: 2, zone: { c0: 20, c1: 39 }, cacher: null
    }, copieGrille(depart));
    lancerCombat();
    basculer();
  }

  // Liste des défis dans la carte « Jeux »
  var listeDefis = document.getElementById("liste-defis");
  function afficherDefis() {
    var reussis = lireDefisReussis();
    listeDefis.innerHTML = "";
    DEFIS.forEach(function (defi) {
      var li = document.createElement("li");
      var texte = document.createElement("div");
      var titre = document.createElement("strong");
      titre.textContent = defi.titre;
      texte.appendChild(titre);
      if (reussis.indexOf(defi.id) > -1) {
        var ok = document.createElement("span");
        ok.className = "reussi";
        ok.textContent = "✓ réussi";
        texte.appendChild(ok);
      }
      var but = document.createElement("p");
      but.textContent = defi.but;
      texte.appendChild(but);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "bouton";
      b.textContent = "Essayer";
      b.addEventListener("click", function () { commencerDefi(defi); });
      li.appendChild(texte);
      li.appendChild(b);
      listeDefis.appendChild(li);
    });
  }

  document.getElementById("commencer-bataille").addEventListener("click", commencerBataille);

  // --- Télécharger une image -----------------------------------------------------

  document.getElementById("telecharger-image").addEventListener("click", function () {
    var cote = Math.max(4, Math.min(20, Math.floor(1200 / taille))); // taille d'une cellule en pixels
    var image = document.createElement("canvas");
    image.width = image.height = cote * taille;
    peindreGrille(image.getContext("2d"), image.width, 0, 0, taille);
    image.toBlob(function (blob) {
      var lien = document.createElement("a");
      lien.href = URL.createObjectURL(blob);
      lien.download = "jeu-de-la-vie-generation-" + generation + ".png";
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      setTimeout(function () { URL.revokeObjectURL(lien.href); }, 1000);
      informer("Image téléchargée : " + lien.download);
    }, "image/png");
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
    if (nom !== motifChoisi) rotationMotif = 0;
    motifChoisi = nom;
    motifActif.hidden = !nom;
    motifNom.textContent = nom || "";
    canvas.classList.toggle("pose-motif", !!nom);
    listeMotifs.querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("actif", b.textContent === nom);
    });
    dessiner(); // affiche ou retire l'aperçu
  }

  function tournerMotif() {
    if (!motifChoisi) return;
    rotationMotif = (rotationMotif + 1) % 4;
    dessiner();
  }
  document.getElementById("tourner-motif").addEventListener("click", tournerMotif);

  boutonLecture.addEventListener("click", basculer);
  document.getElementById("etape").addEventListener("click", avancerDUneEtape);

  // Étape à la main (bouton ou flèche droite) : pendant une partie, il faut en avoir le droit
  function avancerDUneEtape() {
    if (enCours) return;
    if (!partiePeutAvancer()) return;
    etape();
  }
  boutonRetour.addEventListener("click", retour);
  document.getElementById("aleatoire").addEventListener("click", function () {
    arreterConstruction();
    remplacer(Vie.grilleAleatoire(taille, taille, 0.25, deuxEquipes));
  });
  document.getElementById("effacer").addEventListener("click", function () {
    arreterConstruction();
    if (partie) {
      // Pendant le placement, « Effacer » ne retire que ses propres cellules
      if (partie.phase !== "placement") { infoPartie("La partie est lancée : on ne touche plus à la grille."); return; }
      memoriser();
      for (var l = 0; l < taille; l++) {
        for (var c = 0; c < taille; c++) if (grille[l][c] === partie.equipe) grille[l][c] = 0;
      }
      grilleModifiee();
      dessiner();
      return;
    }
    remplacer(Vie.grilleVide(taille, taille));
  });

  // --- Thème Yin et yang : construire le symbole sur la grille ---------------

  // true si la cellule (l, c) est noire dans un yin-yang centré de rayon R.
  // Moitié droite noire, petit demi-disque du haut blanc et du bas noir,
  // un point noir en haut, un point blanc en bas, et le cercle du contour.
  // Côté du yin-yang où tombe la cellule (l, c) : 0 = hors du cercle,
  // 1 = côté noir, 2 = côté blanc (sans le contour).
  function coteDuYinYang(l, c, R) {
    var x = c + 0.5 - taille / 2;
    var y = l + 0.5 - taille / 2;
    if (Math.sqrt(x * x + y * y) > R) return 0;
    var dHaut = Math.sqrt(x * x + (y + R / 2) * (y + R / 2));
    var dBas = Math.sqrt(x * x + (y - R / 2) * (y - R / 2));
    if (dHaut < R / 6) return 1;  // point noir dans la partie blanche
    if (dBas < R / 6) return 2;   // point blanc dans la partie noire
    if (dHaut < R / 2) return 2;  // tête blanche
    if (dBas < R / 2) return 1;   // tête noire
    return x > 0 ? 1 : 2;
  }

  function noireDansYinYang(l, c, R) {
    var x = c + 0.5 - taille / 2;
    var y = l + 0.5 - taille / 2;
    var d = Math.sqrt(x * x + y * y);
    if (d > R) return false;
    if (d > R - 1) return true; // contour, pour voir la moitié blanche
    return coteDuYinYang(l, c, R) === 1;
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
        // Deux équipes : tout le disque, côté noir en bleus et côté blanc en oranges.
        // Sinon : seulement le côté noir (et le contour), en noir sur la grille blanche.
        var equipe = deuxEquipes ? coteDuYinYang(l, c, R) : (noireDansYinYang(l, c, R) ? 1 : 0);
        if (equipe) {
          var angle = Math.atan2(c + 0.5 - taille / 2, -(l + 0.5 - taille / 2)); // 0 en haut, sens des aiguilles
          cellules.push({ l: l, c: c, e: equipe, a: angle < 0 ? angle + 2 * Math.PI : angle });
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
        grille[p.l][p.c] = p.e;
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
    if (partie) {
      informer("Quitte d'abord la bataille ou le défi pour charger un dessin.");
      return false;
    }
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
    } else if (e.shiftKey && e.key.indexOf("Arrow") === 0) {
      // Maj + flèches : déplacer la vue quand on a zoomé
      e.preventDefault();
      var sens = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (sens) deplacer(sens[0], sens[1]);
    } else if (e.key === "ArrowRight") {
      avancerDUneEtape();
    } else if (e.key === "ArrowLeft") {
      retour();
    } else if ((e.key === "+" || e.key === "=") && !e.ctrlKey && !e.metaKey) {
      zoomer(1);
    } else if (e.key === "-" && !e.ctrlKey && !e.metaKey) {
      zoomer(-1);
    } else if (e.key === "0" && !e.ctrlKey && !e.metaKey) {
      reinitialiserVue();
      dessiner();
    } else if ((e.key === "r" || e.key === "R") && motifChoisi && !e.ctrlKey && !e.metaKey && !e.altKey) {
      tournerMotif();
    } else if ((e.key === "1" || e.key === "2") && deuxEquipes && !partie && !e.ctrlKey && !e.metaKey && !e.altKey) {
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

  // Le gros bouton « Lancer la simulation » du haut : descend jusqu'à la grille ET lance
  document.getElementById("lancer-haut").addEventListener("click", function (e) {
    e.preventDefault();
    document.getElementById("jeu").scrollIntoView({ behavior: "smooth" });
    if (!enCours) basculer();
  });

  // --- Zoom du site entier (boutons − / + en haut de la page) ---------------------
  // On change la propriété CSS « zoom » de la page ; le choix est retenu.
  var ZOOMS_SITE = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
  var zoomSite = 1;
  try { zoomSite = Number(localStorage.getItem("zoom-site")) || 1; } catch (e) {}
  if (ZOOMS_SITE.indexOf(zoomSite) < 0) zoomSite = 1;

  function appliquerZoomSite() {
    document.documentElement.style.zoom = zoomSite === 1 ? "" : String(zoomSite);
    document.documentElement.style.setProperty("--zoom-site", String(zoomSite));
    document.getElementById("site-niveau").textContent = Math.round(zoomSite * 100) + " %";
    document.getElementById("site-moins").disabled = zoomSite === ZOOMS_SITE[0];
    document.getElementById("site-plus").disabled = zoomSite === ZOOMS_SITE[ZOOMS_SITE.length - 1];
    try { localStorage.setItem("zoom-site", String(zoomSite)); } catch (e) {}
    redimensionner();
    dessinerCourbe();
  }
  function changerZoomSite(sens) {
    var i = ZOOMS_SITE.indexOf(zoomSite) + sens;
    if (i < 0 || i >= ZOOMS_SITE.length) return;
    zoomSite = ZOOMS_SITE[i];
    appliquerZoomSite();
  }
  document.getElementById("site-moins").addEventListener("click", function () { changerZoomSite(-1); });
  document.getElementById("site-plus").addEventListener("click", function () { changerZoomSite(1); });
  document.getElementById("site-niveau").addEventListener("click", function () { zoomSite = 1; appliquerZoomSite(); });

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
  afficherDefis();
  majSecret();
  majZoom();
  appliquerZoomSite(); // redessine aussi la grille
})();
