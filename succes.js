// Succès 🏆 : des thèmes du Laboratoire à débloquer en réussissant des défis.
// Ce fichier regarde la page (génération, population, motifs posés) sans toucher
// au code de la simulation. Les succès obtenus sont gardés dans le navigateur.
(function () {
  "use strict";

  var CLE = "succes";

  // Le dernier succès (Arc-en-ciel) se gagne en obtenant tous les autres.
  var SUCCES = [
    { theme: "microscope", nom: "Microscope", emoji: "🔬", defi: "Atteindre la génération 100" },
    { theme: "volcan", nom: "Volcan", emoji: "🌋", defi: "Dépasser 500 cellules vivantes en même temps" },
    { theme: "banquise", nom: "Banquise", emoji: "❄️", defi: "Lancer la grille jusqu'à ce que toutes les cellules meurent" },
    { theme: "pixel", nom: "Pixel rétro", emoji: "👾", defi: "Poser 6 motifs différents" },
    { theme: "galaxie", nom: "Galaxie", emoji: "🌌", defi: "Faire tourner le Canon à planeurs pendant 300 générations" },
    { theme: "arcenciel", nom: "Arc-en-ciel", emoji: "🌈", defi: "Obtenir tous les autres succès" }
  ];
  var MOTIFS_A_POSER = 6;
  var DUREE_CANON = 300;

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
    if (compteur) compteur.textContent = obtenus.length + " / " + SUCCES.length;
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
    // Tous les autres obtenus : le trophée final
    var autres = SUCCES.filter(function (x) { return x.theme !== "arcenciel"; });
    if (!aObtenu("arcenciel") && autres.every(function (x) { return aObtenu(x.theme); })) {
      obtenus.push("arcenciel");
      ecrire(CLE, obtenus);
      setTimeout(function () { montrerBulle(SUCCES[SUCCES.length - 1]); }, 2500);
    }
    majLabo();
  }

  // --- Surveillance de la simulation ------------------------------------------------

  var avant = { generation: 0, population: 0 };
  var canonDepuis = null; // génération où le Canon à planeurs a été posé

  function verifier() {
    var generation = Number(texteGeneration.textContent) || 0;
    var population = Number(textePopulation.textContent) || 0;

    if (generation >= 100) debloquer("microscope");
    if (population > 500) debloquer("volcan");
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
    if (/canon/i.test(nom)) canonDepuis = Number(texteGeneration.textContent) || 0;
  }, true);

  majLabo();
  verifier();
})();
