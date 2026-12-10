// blog-mur.js — place les cartes du blog en colonnes sans trous (type « mur »).
// Les cartes restent dans une seule liste, dans l'ordre chronologique (donc même
// ordre de lecture et de tabulation qu'avant) ; seul leur placement visuel change.
// Chaque carte porte data-size : « small » (formats courts, 1 colonne sur 3) ou
// « big » (articles et critère, 2 colonnes sur 3).
//
// Principe : grille de 3 colonnes égales, lignes très fines (8px). Pour chaque
// carte visible, dans l'ordre, on mesure sa hauteur, on cherche l'emplacement le
// plus haut disponible (une colonne pour une petite carte, deux colonnes voisines
// pour une grande) et on réserve le nombre de lignes voulu. Les petites cartes
// peuvent donc aussi se ranger à côté d'une grande quand la petite colonne est
// déjà longue : le mur reste équilibré même s'il y a beaucoup plus de formats
// courts que d'articles. (Premier essai, abandonné : petites cartes toujours à
// gauche, grandes toujours à droite, avec inversion tous les 8 cartes ; avec peu
// d'articles, la colonne de gauche devenait interminable.)
// En dessous de 840px, ou sans JS : une colonne / alignement par lignes (CSS seul).
(function () {
  'use strict';

  var gallery = document.querySelector('.blog-gallery');
  if (!gallery) return;

  var ROW = 8; // doit correspondre à grid-auto-rows de .blog-gallery.is-mur
  var wide = window.matchMedia('(min-width: 840px)');
  var frame = 0;

  function allCards() {
    return Array.prototype.slice.call(gallery.querySelectorAll(':scope > .blog-entry'));
  }

  // Retire tout placement : retour au flux normal (petit écran).
  function reset() {
    gallery.classList.remove('is-mur');
    allCards().forEach(function (c) { c.style.gridColumn = ''; c.style.gridRow = ''; });
  }

  // Hauteur (en lignes) déjà occupée sous les colonnes [col, col + span[.
  function floor(cursor, col, span) {
    var h = 0;
    for (var i = col; i < col + span; i++) h = Math.max(h, cursor[i]);
    return h;
  }

  function layout() {
    frame = 0;
    if (!wide.matches) { reset(); return; }
    gallery.classList.add('is-mur');
    var gap = parseFloat(getComputedStyle(gallery).columnGap) || 16;
    var cursor = [0, 0, 0]; // prochaine ligne libre de chacune des 3 colonnes
    allCards().filter(function (c) { return !c.hidden; }).forEach(function (card) {
      var span = card.getAttribute('data-size') === 'small' ? 1 : 2;
      // Emplacement le plus haut ; à égalité, le plus à gauche.
      var best = 0;
      for (var c = 1; c + span <= 3; c++) {
        if (floor(cursor, c, span) < floor(cursor, best, span)) best = c;
      }
      var row = floor(cursor, best, span);
      var rows = Math.ceil((card.offsetHeight + gap) / ROW);
      card.style.gridColumn = (best + 1) + ' / span ' + span;
      card.style.gridRow = (row + 1) + ' / span ' + rows;
      for (var i = best; i < best + span; i++) cursor[i] = row + rows;
    });
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(layout);
  }

  // Une carte change de hauteur (police chargée, image, critère remplacé) ou la
  // fenêtre change de taille : on replace.
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(schedule);
    allCards().forEach(function (c) { ro.observe(c); });
  }
  wide.addEventListener('change', schedule);
  document.addEventListener('blog:filtre', schedule); // filtre ou recherche (blog-search.js)
  window.addEventListener('load', schedule);
  schedule();
})();
