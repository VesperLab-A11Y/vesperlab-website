// blog-search.js — bouton loupe (page /blog/) qui ouvre une barre de
// recherche en toggle (même technique qu'apropos.js/entries.js :
// grid-template-rows 0fr → 1fr + attribut hidden). Contrairement aux
// panneaux "+ " des cartes, ce toggle déplace le focus dans le champ à
// l'ouverture : le but est de taper tout de suite, pas de lire un contenu.
// Recherche déclenchée uniquement à la validation (submit du <form>, donc
// Entrée ou clic sur le bouton "enter") — pas de filtrage à chaque frappe.
// Filtre pur JS sur les cartes déjà rendues (data-search, voir
// build-blog.mjs) : site statique, pas de backend de recherche.
//
// Filtres par type (Tout / Articles / Actus / Notes et trouvailles / Critère
// de la semaine) : boutons aria-pressed dans .blog-filters, masqués sans JS
// (attribut hidden retiré ici). Chaque carte porte data-group. Le filtre et la
// recherche se combinent : une carte reste visible si elle passe les deux.
// Le nombre de résultats est annoncé dans #blog-search-status (role=status),
// avec les phrases fournies en data-msg-* par le build (FR/EN).
(function () {
  'use strict';

  // Relues à chaque usage : critere-semaine.js peut ajouter des cartes d'historique après le chargement.
  function getCards() { return Array.prototype.slice.call(document.querySelectorAll('.blog-gallery > .blog-entry')); }
  var status = document.getElementById('blog-search-status');
  var filters = document.querySelector('.blog-filters');
  var group = 'all'; // filtre actif
  var query = '';    // recherche validée (sans accents, en minuscules)

  function stripAccents(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  // Applique filtre + recherche aux cartes, puis annonce le nombre de résultats.
  // On n'annonce rien tant que ni filtre ni recherche ne sont actifs.
  function apply() {
    var shown = 0;
    getCards().forEach(function (card) {
      var okGroup = group === 'all' || card.getAttribute('data-group') === group;
      var okQuery = !query || stripAccents(card.dataset.search || '').indexOf(query) !== -1;
      card.hidden = !(okGroup && okQuery);
      if (!card.hidden) shown++;
    });
    // Les cartes visibles ont changé : le mur (blog-mur.js) se replace.
    document.dispatchEvent(new Event('blog:filtre'));
    if (!status) return;
    if (group === 'all' && !query) { status.textContent = ''; return; }
    var msg = shown === 0 ? status.getAttribute('data-msg-none')
      : shown === 1 ? status.getAttribute('data-msg-one')
      : (status.getAttribute('data-msg-many') || '').replace('{n}', shown);
    status.textContent = msg || '';
  }

  if (filters) {
    filters.hidden = false;
    filters.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      group = btn.getAttribute('data-filter');
      Array.prototype.forEach.call(filters.querySelectorAll('button[data-filter]'), function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      apply();
    });
  }

  var toggle = document.querySelector('.blog-search-toggle');
  if (!toggle) return;

  var panel = document.getElementById(toggle.getAttribute('aria-controls'));
  var wrap = panel && panel.closest('.blog-search-panel-wrap');
  var input = panel && panel.querySelector('input[type="search"]');
  if (!panel || !wrap || !input) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CLOSE_MS = 300; // doit correspondre à la transition de .blog-search-panel-wrap
  var hideTimer = null;

  var openLabel = toggle.getAttribute('data-label-open');
  var closeLabel = toggle.getAttribute('data-label-close');

  function runSearch() {
    query = stripAccents(input.value.trim().toLowerCase());
    apply();
  }

  function open() {
    toggle.setAttribute('aria-expanded', 'true');
    if (closeLabel) toggle.setAttribute('aria-label', closeLabel);
    if (hideTimer) { window.clearTimeout(hideTimer); hideTimer = null; }
    panel.hidden = false;
    void wrap.offsetHeight; // reflow : repartir de 0fr même si démasqué à l'instant
    requestAnimationFrame(function () {
      wrap.classList.add('is-open');
      input.focus();
    });
  }

  function close() {
    toggle.setAttribute('aria-expanded', 'false');
    if (openLabel) toggle.setAttribute('aria-label', openLabel);
    wrap.classList.remove('is-open');
    input.value = '';
    query = '';
    apply();
    if (reduceMotion) {
      panel.hidden = true;
    } else {
      hideTimer = window.setTimeout(function () {
        panel.hidden = true;
        hideTimer = null;
      }, CLOSE_MS);
    }
  }

  toggle.addEventListener('click', function () {
    if (toggle.getAttribute('aria-expanded') === 'true') close();
    else open();
  });

  panel.addEventListener('submit', function (e) {
    e.preventDefault();
    runSearch();
  });

  panel.addEventListener('keydown', function (e) {
    // La soumission native (Entrée -> submit) suffit dans un navigateur
    // normal, mais on déclenche aussi explicitement sur Entrée : plus fiable
    // que de compter sur la soumission implicite (certains contextes —
    // claviers virtuels, webviews, outils d'automatisation — ne la
    // déclenchent pas de façon homogène). Double appel à runSearch() sans
    // conséquence (idempotent), mais on annule quand même l'event pour ne
    // pas déclencher les deux chemins en même temps.
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
      return;
    }
    if (e.key === 'Escape') {
      close();
      toggle.focus();
    }
  });
})();
