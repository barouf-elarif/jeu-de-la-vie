// Succès 🏆 : des thèmes du Laboratoire à débloquer en réussissant des défis.
// Ce fichier regarde la page (génération, population, motifs posés) sans toucher
// au code de la simulation. Les succès obtenus sont gardés dans le navigateur.
(function () {
  "use strict";

  var CLE = "succes";

  // Niveau 1 : Arc-en-ciel se gagne en obtenant les 5 autres du niveau 1.
  // Niveau 2 (plus durs) : Couronne d'or se gagne en obtenant tous les autres succès.
  var SUCCES = [
    { theme: "microscope", nom: "Microscope", emoji: "🔬", defi: "Atteindre la génération 100" },
    { theme: "volcan", nom: "Volcan", emoji: "🌋", defi: "Dépasser 500 cellules vivantes en même temps" },
    { theme: "banquise", nom: "Banquise", emoji: "❄️", defi: "Lancer la grille jusqu'à ce que toutes les cellules meurent" },
    { theme: "pixel", nom: "Pixel rétro", emoji: "👾", defi: "Poser 6 motifs différents" },
    { theme: "galaxie", nom: "Galaxie", emoji: "🌌", defi: "Faire tourner le Canon à planeurs pendant 300 générations" },
    { theme: "arcenciel", nom: "Arc-en-ciel", emoji: "🌈", defi: "Obtenir les 5 premiers succès" },
    { theme: "sablier", nom: "Sablier", emoji: "⏳", defi: "Atteindre la génération 1000", niveau: 2 },
    { theme: "soleil", nom: "Soleil", emoji: "☀️", defi: "Dépasser 2000 cellules vivantes en même temps", niveau: 2 },
    { theme: "jardin", nom: "Jardin", emoji: "🌱", defi: "Partir de 10 cellules ou moins et tenir jusqu'à la génération 500", niveau: 2 },
    { theme: "parchemin", nom: "Parchemin", emoji: "📜", defi: "Poser tous les motifs au moins une fois", niveau: 2 },
    { theme: "arcade", nom: "Arcade", emoji: "🕹️", defi: "Réussir tous les défis de la partie Jeux", niveau: 2 },
    { theme: "or", nom: "Couronne d'or", emoji: "👑", defi: "Obtenir tous les autres succès", niveau: 2 }
  ];
  var FINAUX = { arcenciel: 1, or: 2 }; // thème final de chaque niveau
  function niveauDe(s) { return s.niveau || 1; }
  var MOTIFS_A_POSER = 6;
  var DUREE_CANON = 300;
  var NB_MOTIFS = (window.Vie && Vie.MOTIFS) ? Object.keys(Vie.MOTIFS).length : 11;
  var NB_DEFIS = 5; // défis de la partie Jeux (app.js)

  var texteGeneration = document.getElementById("generation");
  var textePopulation = document.getElementById("population");
  if (!texteGeneration || !textePopulation) return;

  // --- Mémoire -------------------------------------------------------------------

  function lire(cle, defaut) {
    try { return JSON.parse(localStorage.getItem(cle)) || defaut; } catch (e) { return defaut; }
  }
  function ecrire(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) {}
  }

  var obtenus = lire(CLE, []);
  var motifsPoses = lire("succes-motifs", []);

  function aObtenu(theme) { return obtenus.indexOf(theme) > -1; }

  // --- Affichage dans le Laboratoire -----------------------------------------------

  var boutons = document.querySelectorAll(".succes-grille [data-theme-choice]");
  var compteur = document.querySelector(".succes-compte");
  var compteurDur = document.querySelector(".succes-compte-dur");

  function majLabo() {
    boutons.forEach(function (b) {
      var s = SUCCES.filter(function (x) { return x.theme === b.dataset.themeChoice; })[0];
      if (!s) return;
      var libre = aObtenu(s.theme);
      b.disabled = !libre;
      b.classList.toggle("verrouille", !libre);
      b.title = libre ? "Succès : " + s.defi : "À débloquer : " + s.defi;
      b.innerHTML = "";
      b.appendChild(document.createTextNode((libre ? s.emoji : "🔒") + " " + s.nom));
      if (!libre) {
        var aide = document.createElement("small");
        aide.textContent = s.defi;
        b.appendChild(aide);
      }
    });
    function compte(n) {
      var liste = SUCCES.filter(function (x) { return niveauDe(x) === n; });
      return liste.filter(function (x) { return aObtenu(x.theme); }).length + " / " + liste.length;
    }
    if (compteur) compteur.textContent = compte(1);
    if (compteurDur) compteurDur.textContent = compte(2);
  }

  var bulle = null;
  var minuterieBulle = null;
  function montrerBulle(s) {
    if (bulle) bulle.remove();
    clearTimeout(minuterieBulle);
    bulle = document.createElement("div");
    bulle.className = "succes-bulle";
    bulle.setAttribute("role", "status");
    bulle.textContent = "🔓 Succès ! Thème " + s.emoji + " " + s.nom + " débloqué";
    var detail = document.createElement("small");
    detail.textContent = s.defi + " · à choisir dans le Laboratoire 🧪";
    bulle.appendChild(detail);
    document.body.appendChild(bulle);
    minuterieBulle = setTimeout(function () { bulle.remove(); bulle = null; }, 5000);
  }

  function debloquer(theme) {
    if (aObtenu(theme)) return;
    obtenus.push(theme);
    ecrire(CLE, obtenus);
    montrerBulle(SUCCES.filter(function (x) { return x.theme === theme; })[0]);
    verifierFinaux();
    majLabo();
  }

  // Trophées finaux : Arc-en-ciel quand le niveau 1 est complet,
  // Couronne d'or quand tous les autres succès sont obtenus.
  function verifierFinaux() {
    var delai = 2500;
    Object.keys(FINAUX).forEach(function (finale) {
      if (aObtenu(finale)) return;
      var requis = SUCCES.filter(function (x) {
        if (x.theme === finale) return false;
        return finale === "or" ? true : niveauDe(x) === FINAUX[finale] && !FINAUX[x.theme];
      });
      if (requis.every(function (x) { return aObtenu(x.theme); })) {
        obtenus.push(finale);
        ecrire(CLE, obtenus);
        var s = SUCCES.filter(function (x) { return x.theme === finale; })[0];
        setTimeout(function () { montrerBulle(s); majLabo(); }, delai);
        delai += 2500;
      }
    });
  }

  // --- Surveillance de la simulation ------------------------------------------------

  var avant = { generation: 0, population: 0 };
  var canonDepuis = null; // génération où le Canon à planeurs a été posé
  var depart = null;      // nombre de cellules au moment où la grille a été lancée

  function verifier() {
    var generation = Number(texteGeneration.textContent) || 0;
    var population = Number(textePopulation.textContent) || 0;

    if (generation >= 100) debloquer("microscope");
    if (population > 500) debloquer("volcan");
    if (generation >= 1000) debloquer("sablier");
    if (population > 2000) debloquer("soleil");

    // Jardin : on note le nombre de cellules quand la grille part de la génération 0
    if (generation === 0) depart = null;
    else if (avant.generation === 0 && generation === 1) depart = avant.population;
    if (depart !== null && depart > 0 && depart <= 10 && generation >= 500 && population > 0) debloquer("jardin");

    // Arcade : tous les défis de la partie Jeux réussis (retenus par app.js)
    if (lire("defis-reussis", []).length >= NB_DEFIS) debloquer("arcade");
    // La grille s'est vidée toute seule en avançant (pas avec le bouton Effacer)
    if (population === 0 && avant.population > 0 && generation > avant.generation) debloquer("banquise");

    // Canon : il faut qu'il tourne sans retour en arrière ni nouvelle grille
    if (canonDepuis !== null) {
      if (generation < canonDepuis || population === 0) canonDepuis = null;
      else if (generation - canonDepuis >= DUREE_CANON) debloquer("galaxie");
    }

    avant = { generation: generation, population: population };
  }

  var observateur = new MutationObserver(verifier);
  [texteGeneration, textePopulation].forEach(function (el) {
    observateur.observe(el, { childList: true, characterData: true, subtree: true });
  });

  // Motif posé : on lit son nom juste avant que la page le pose sur la grille
  var motifActif = document.getElementById("motif-actif");
  var motifNom = document.getElementById("motif-nom");
  var canvas = document.getElementById("grille");
  document.addEventListener("pointerdown", function (e) {
    if (e.target !== canvas || !motifActif || motifActif.hidden || e.button !== 0) return;
    var nom = motifNom.textContent.trim();
    if (!nom) return;
    if (motifsPoses.indexOf(nom) < 0) {
      motifsPoses.push(nom);
      ecrire("succes-motifs", motifsPoses);
    }
    if (motifsPoses.length >= MOTIFS_A_POSER) debloquer("pixel");
    if (motifsPoses.length >= NB_MOTIFS) debloquer("parchemin");
    if (/canon/i.test(nom)) canonDepuis = Number(texteGeneration.textContent) || 0;
  }, true);

  majLabo();
  verifierFinaux();
  verifier();
})();
