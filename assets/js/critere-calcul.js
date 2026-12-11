// critere-calcul.js — calcul de la semaine et rendu HTML du « critère de la
// semaine ». Module sans DOM ni I/O, partagé par deux appelants :
//   - le build (scripts/build-blog.mjs, scripts/build-site.mjs), qui écrit la
//     carte de la semaine en cours directement dans la page ;
//   - le navigateur (critere-semaine.js), qui la remplace si la semaine a
//     changé depuis le dernier build (le critère change chaque lundi sans
//     republier le site).
// Un seul fichier pour que le build et le navigateur ne puissent pas diverger.
// Spec : docs/superpowers/specs/2026-12-10-blog-actus-accueil-dernierement.md §2

// Premier lundi de la rotation. Ne jamais le changer : il fixe quel critère
// tombe quelle semaine (voir src/compass-rotation.json, ordre figé).
export const ANCHOR_MONDAY = '2026-12-07';
export const TIMEZONE = 'America/Toronto';

// Date du jour à Toronto, « AAAA-MM-JJ » (indépendante du fuseau de la machine).
export function torontoDate(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const dayNumber = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};
const isoFromDay = (n) => new Date(n * 86400000).toISOString().slice(0, 10);

// Numéro de semaine depuis le lundi d'ancrage (0 = semaine du 7 déc. 2026).
export function weekNumber(now) {
  return Math.floor((dayNumber(torontoDate(now)) - dayNumber(ANCHOR_MONDAY)) / 7);
}

// Position dans la rotation : modulo, sans doublon sur n semaines de suite.
export function weekIndex(now, n) {
  return ((weekNumber(now) % n) + n) % n;
}

// Lundi et dimanche d'une semaine donnée par son numéro (AAAA-MM-JJ).
export function weekRangeOf(week) {
  const monday = dayNumber(ANCHOR_MONDAY) + week * 7;
  return { monday: isoFromDay(monday), sunday: isoFromDay(monday + 6) };
}

// Lundi et dimanche de la semaine en cours.
export function weekRange(now) {
  return weekRangeOf(weekNumber(now));
}

// Adresse de la fiche d'un critère dans Compass. UN SEUL endroit pour la
// fabriquer (blog, accueil, historique, navigateur) : Compass ouvre la fiche
// seule du critère avec ?sc= (combinable avec &lang=en). Chaque carte, y compris
// celles de l'historique, pointe ainsi vers SON critère.
export function compassUrl(id, lang) {
  return 'https://compass.vesperlab.dev/?sc=' + encodeURIComponent(id) + (lang === 'en' ? '&lang=en' : '');
}

// FR : « du 7 au 13 déc. » ; EN : « Dec 7 to 13 ». Si la semaine chevauche deux
// mois, les deux dates portent leur mois (« du 28 déc. au 3 janv. »).
export function formatRange(range, lang) {
  const loc = lang === 'en' ? 'en-CA' : 'fr-CA';
  const fmt = (iso, opts) => new Date(iso + 'T12:00:00Z').toLocaleDateString(loc, { timeZone: 'UTC', ...opts });
  const sameMonth = range.monday.slice(0, 7) === range.sunday.slice(0, 7);
  const full = { day: 'numeric', month: 'short' };
  if (lang === 'en') return `${fmt(range.monday, full)} to ${sameMonth ? fmt(range.sunday, { day: 'numeric' }) : fmt(range.sunday, full)}`;
  return `du ${sameMonth ? fmt(range.monday, { day: 'numeric' }) : fmt(range.monday, full)} au ${fmt(range.sunday, full)}`;
}

// Critère de la semaine : { id, criterion, range } à partir des données.
// data = contenu de assets/data/compass-critere.json.
// offset : 0 = cette semaine, -1 = la semaine dernière (historique du blog).
export function currentCriterion(data, now, offset = 0) {
  const week = weekNumber(now) + offset;
  const n = data.rotation.length;
  const id = data.rotation[((week % n) + n) % n];
  return { id, criterion: data.criteria[id], range: weekRangeOf(week), week };
}

// Historique : une entrée par semaine déjà écoulée depuis le lundi d'ancrage
// (semaine 0 .. semaine en cours - 1), de la plus récente à la plus ancienne.
// Rien avant l'ancrage : ces semaines-là n'ont jamais eu de « critère de la semaine ».
export function archiveWeeks(data, now) {
  const cur = weekNumber(now);
  const out = [];
  for (let w = cur - 1; w >= 0; w -= 1) out.push(currentCriterion(data, now, w - cur));
  return out;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Carte du Blog (grande, 4 colonnes). Renvoie le contenu intérieur du <li>.
// cfg = { lang, labels, toolsHref, tagLabels }, w = currentCriterion(...)
export function renderCritereBlog(w, cfg) {
  const { lang, labels: L } = cfg;
  const c = w.criterion;
  const tags = c.tags.map((t) => `<li class="entry-badge">${esc(tagLabel(cfg, t))}</li>`).join('');
  return `    <div class="blog-entry-body critere">\n` +
    `      <p class="blog-kicker">${esc(L.kicker)} · ${esc(formatRange(w.range, lang))}</p>\n` +
    `      <div class="critere-title"><span class="critere-num">${esc(w.id)}</span><h2>${esc(c.name[lang])}</h2><span class="entry-badge">${esc(L.level)} ${esc(c.level)}</span></div>\n` +
    `      <div class="critere-cols">\n` +
    `        <div><h3>${esc(L.wcag)}</h3><p>${esc(c.description[lang])}</p></div>\n` +
    `        <div><h3>${esc(L.plain)}</h3><p>${esc(c.plain[lang])}</p></div>\n` +
    `      </div>\n` +
    `      <div class="critere-tags"><h3>${esc(L.concerns)}</h3><ul>${tags}</ul></div>\n` +
    `      <div class="critere-foot"><a class="button" href="${esc(compassUrl(w.id, lang))}">${esc(L.open)} <span aria-hidden="true">↗</span></a> <a href="${esc(cfg.toolsHref)}">${esc(L.tools)}</a></div>\n` +
    `    </div>`;
}

// Première phrase de l'explication « En clair » : l'extrait des cartes d'historique.
function firstSentence(text) {
  const m = /^(.+?[.!?])(\s|$)/.exec(text);
  return m ? m[1] : text;
}

// Carte d'historique (compacte, 1 colonne) : un critère d'une semaine passée.
// Renvoie le contenu intérieur du <li>. w = un élément de archiveWeeks().
export function renderCritereArchive(w, cfg) {
  const { lang, labels: L } = cfg;
  const c = w.criterion;
  return `    <div class="blog-entry-body critere critere--archive">\n` +
    `      <p class="blog-kicker">${esc(L.kicker)} · ${esc(formatRange(w.range, lang))}</p>\n` +
    `      <div class="critere-title"><span class="critere-num">${esc(w.id)}</span><h2>${esc(c.name[lang])}</h2><span class="entry-badge">${esc(L.level)} ${esc(c.level)}</span></div>\n` +
    `      <p class="critere-extrait">${esc(firstSentence(c.plain[lang]))}</p>\n` +
    `      <div class="critere-foot"><a href="${esc(compassUrl(w.id, lang))}">${esc(L.open)} <span aria-hidden="true">↗</span><span class="visually-hidden"> (${esc(w.id)})</span></a></div>\n` +
    `    </div>`;
}

// Bloc « Le critère de la semaine » de l'accueil (compact). Renvoie tout le
// contenu du conteneur [data-critere-slot="home"], en-tête de ligne compris,
// puisque les dates de la semaine y figurent aussi.
// cfg.blogHref : la carte du Blog (le bouton ne quitte pas le site).
export function renderCritereHome(w, cfg) {
  const { lang, labels: L } = cfg;
  const c = w.criterion;
  const tags = c.tags.map((t) => `<li class="entry-badge">${esc(tagLabel(cfg, t))}</li>`).join('');
  return `<div class="dern-head"><h3>${esc(L.homeTitle)}</h3><p class="dern-meta">${esc(formatRange(w.range, lang))} · ${esc(L.via)} <a href="${esc(compassUrl(w.id, lang))}">Vesper Compass <span aria-hidden="true">↗</span></a></p></div>\n` +
    `<div class="dern-critere-card">\n` +
    `  <div class="dern-critere-id"><span class="critere-num">${esc(w.id)}</span><h4>${esc(c.name[lang])}</h4><span class="entry-badge">${esc(L.level)} ${esc(c.level)}</span></div>\n` +
    `  <div class="dern-critere-body">\n` +
    `    <p><strong>${esc(L.plain)} :</strong> ${esc(c.plain[lang])}</p>\n` +
    `    <div class="dern-critere-foot"><ul aria-label="${esc(L.concerns)}">${tags}</ul><a class="button button-ghost" href="${esc(cfg.blogHref)}">${esc(L.more)}<span class="visually-hidden"> ${esc(L.moreSr)} ${esc(w.id)}</span></a></div>\n` +
    `  </div>\n</div>`;
}

// Libellé d'un public (« motor » -> « Handicap moteur »), dans la langue de cfg
// (cfg.tagLabels = libellés de cette langue seulement).
function tagLabel(cfg, tag) {
  return (cfg.tagLabels && cfg.tagLabels[tag]) || tag;
}
