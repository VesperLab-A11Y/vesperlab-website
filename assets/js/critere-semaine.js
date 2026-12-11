// critere-semaine.js — met à jour le « critère de la semaine » côté navigateur.
// Le build écrit déjà la carte de la semaine en cours (visible sans JS), sur le
// Blog et sur l'accueil, plus une carte d'historique par semaine passée. Ici, on
// recalcule la semaine à Toronto : si elle a changé depuis le dernier build, on
// remplace la carte de la semaine et on AJOUTE à l'historique les semaines qui se
// sont écoulées depuis. Le critère change donc chaque lundi sans republier le site,
// et les anciens restent sur le Blog, chacun avec le lien vers SON critère.
// Le calcul et le rendu sont partagés avec le build (critere-calcul.js), pour
// qu'ils ne divergent jamais.
import { currentCriterion, weekNumber, archiveWeeks, renderCritereBlog, renderCritereHome, renderCritereArchive } from './critere-calcul.js';

(async function () {
  var slots = Array.prototype.slice.call(document.querySelectorAll('[data-critere-slot]'));
  var cfgEl = document.getElementById('critere-config');
  if (!slots.length || !cfgEl) return;

  var now = new Date();
  var week = String(weekNumber(now));
  var stale = slots.filter(function (s) { return s.getAttribute('data-week') !== week; });
  if (!stale.length) return; // déjà à jour

  try {
    var cfg = JSON.parse(cfgEl.textContent);
    var data = await (await fetch(cfg.dataUrl)).json();
    cfg.tagLabels = data.tagLabels[cfg.lang];
    // Contenu remplacé seulement si le chargement a réussi : sinon on garde la
    // version du build, légèrement en retard mais jamais cassée.
    stale.forEach(function (slot) {
      var w = currentCriterion(data, now, 0);
      var isHome = slot.getAttribute('data-critere-slot') === 'home';
      slot.innerHTML = isHome ? renderCritereHome(w, cfg) : renderCritereBlog(w, cfg);
      slot.setAttribute('data-week', week);
      if (!isHome) slot.setAttribute('data-search', (w.id + ' ' + w.criterion.name[cfg.lang]).toLowerCase());
    });

    // Historique du Blog : les semaines écoulées depuis le build s'ajoutent juste
    // sous la carte de la semaine (la plus récente en premier). Les semaines déjà
    // présentes (écrites par le build) ne sont pas dupliquées.
    var big = document.getElementById('critere-semaine');
    if (big && big.parentNode) {
      var have = {};
      Array.prototype.forEach.call(document.querySelectorAll('[data-critere-archive]'), function (li) { have[li.getAttribute('data-week')] = true; });
      var anchor = big;
      archiveWeeks(data, now).forEach(function (aw) {
        if (have[String(aw.week)]) return;
        var li = document.createElement('li');
        li.className = 'blog-entry blog-entry--critere blog-entry--archive mp-card';
        li.setAttribute('data-size', 'small');
        li.setAttribute('data-type', 'critere');
        li.setAttribute('data-group', 'compass');
        li.setAttribute('data-critere-archive', '');
        li.setAttribute('data-week', String(aw.week));
        li.setAttribute('data-search', (aw.id + ' ' + aw.criterion.name[cfg.lang]).toLowerCase());
        li.innerHTML = renderCritereArchive(aw, cfg);
        anchor.parentNode.insertBefore(li, anchor.nextSibling);
        anchor = li;
      });
      // Le mur et le filtre relisent les cartes : on les prévient.
      document.dispatchEvent(new Event('blog:filtre'));
    }
  } catch (e) { /* on garde la version du build */ }
})();
