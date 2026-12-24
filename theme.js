// Menu des thèmes : le choix est retenu dans le navigateur.
// « Automatique » suit le mode clair ou sombre de l'appareil.
(function () {
  "use strict";
  var THEMES = ["light", "dark", "violet", "vert", "orange", "abysses", "craie", "futuriste", "noel", "couchant", "plage", "yinyang", "microscope", "volcan", "banquise", "pixel", "galaxie", "arcenciel", "extraterrestre", "sablier", "soleil", "jardin", "parchemin", "arcade", "or"];
  var menu = document.querySelector(".theme-menu");
  var boutons = document.querySelectorAll("[data-theme-choice]");

  function appliquer(choix) {
    if (THEMES.indexOf(choix) > -1) {
      document.documentElement.dataset.theme = choix;
    } else {
      delete document.documentElement.dataset.theme;
      choix = "auto";
    }
    boutons.forEach(function (b) {
      b.classList.toggle("active", b.dataset.themeChoice === choix);
    });
    try { localStorage.setItem("theme", choix); } catch (e) {}
    // Prévient la grille que les couleurs ont changé
    document.dispatchEvent(new Event("themechange"));
  }

  boutons.forEach(function (b) {
    b.addEventListener("click", function () {
      appliquer(b.dataset.themeChoice);
      menu.open = false;
      ouvrirLabo(false);
    });
  });

  // Laboratoire : le flacon 🧪 en bas à droite ouvre et ferme le panneau
  var laboBtn = document.querySelector(".labo-btn");
  var laboPanneau = document.querySelector(".labo-panel");
  function ouvrirLabo(ouvert) {
    if (!laboPanneau) return;
    laboPanneau.hidden = !ouvert;
    laboBtn.setAttribute("aria-expanded", String(ouvert));
  }
  if (laboBtn) {
    laboBtn.addEventListener("click", function (e) { e.stopPropagation(); ouvrirLabo(laboPanneau.hidden); });
    document.querySelector(".labo-close").addEventListener("click", function () { ouvrirLabo(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") ouvrirLabo(false); });
    document.addEventListener("click", function (e) {
      if (!laboPanneau.hidden && !laboPanneau.contains(e.target) && e.target !== laboBtn) ouvrirLabo(false);
    });
  }

  // Ferme le menu quand on clique ailleurs
  document.addEventListener("click", function (e) {
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });

  // En mode automatique, suit le changement clair/sombre de l'appareil
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
    document.dispatchEvent(new Event("themechange"));
  });

  var enregistre = null;
  try { enregistre = localStorage.getItem("theme"); } catch (e) {}
  appliquer(enregistre || "auto");
})();
