// critere-semaine.js — met à jour le « critère de la semaine » côté navigateur.
// Le build écrit déjà la carte de la semaine en cours (visible sans JS), sur le
// Blog et sur l'accueil. Ici, on recalcule la semaine à Toronto : si elle a
// changé depuis le dernier build, on remplace le contenu à partir des données
// locales. Le critère change donc chaque lundi sans republier le site. Le calcul
// et le rendu sont partagés avec le build (critere-calcul.js), pour qu'ils ne
// divergent jamais.
import { currentCriterion, weekNumber, renderCritereBlog, renderCritereHome } from './critere-calcul.js';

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
      // data-offset : 0 = cette semaine, -1 = la semaine dernière (historique du blog)
      var w = currentCriterion(data, now, parseInt(slot.getAttribute('data-offset'), 10) || 0);
      var isHome = slot.getAttribute('data-critere-slot') === 'home';
      slot.innerHTML = isHome ? renderCritereHome(w, cfg) : renderCritereBlog(w, cfg);
      slot.setAttribute('data-week', week);
      if (!isHome) slot.setAttribute('data-search', (w.id + ' ' + w.criterion.name[cfg.lang]).toLowerCase());
    });
  } catch (e) { /* on garde la version du build */ }
})();
