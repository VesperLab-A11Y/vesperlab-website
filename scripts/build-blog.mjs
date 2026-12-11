// ============================================================================
// build-blog.mjs — génère le blog à partir d'articles Markdown
// ----------------------------------------------------------------------------
// Node natif, aucune dépendance. Lancé après build-site.mjs (npm run build).
//
// Entrées :
//   blog/_posts/AAAA-MM-JJ-slug.md        — articles FR
//   blog/_posts/en/AAAA-MM-JJ-slug.md     — articles EN (mêmes slugs conseillés)
//   src/partials/layout.html + partials + i18n + src/site.json
//
// En-tête d'article (front matter) entre deux lignes « --- » :
//   title:        Titre de l'article
//   description:  Résumé court (meta + liste + flux)
//   updated:      AAAA-MM-JJ         (optionnel)
//   category:     Catégorie affichée en badge sur la galerie (optionnel)
//   tags:         Mots-clefs séparés par des virgules (optionnel)
//   image:        Chemin d'une image de galerie, PAS forcément une
//                 illustration de l'article (optionnel)
//   cta_texte:    Texte du bouton d'appel à l'action en fin d'article
//                 (optionnel, sinon texte par défaut — voir LABEL ci-dessous)
//   cta_lien:     Lien du bouton d'appel à l'action (optionnel, idem)
//   resources:    Liste multi-lignes « Titre | URL | Description » sous
//                 forme de puces indentées de 2 espaces (optionnel — voir
//                 parseResourceLine/parsePost dans lib/blog-content.mjs)
//
// La plupart des champs du front matter sont lus de façon générique (simples
// paires clé: valeur, voir parsePost), sauf `resources` qui a un traitement
// spécial multi-lignes : ajouter un futur champ multi-lignes demanderait le
// même genre de code dédié dans parsePost.
//
// Le Markdown du corps supporte, en plus des bases (titres, paragraphes,
// gras/italique, liens, images, listes, code) : un sommaire (TOC) généré
// automatiquement à partir des `##`, un encadré « Zoom sur… » (accepte
// plusieurs paragraphes et une liste) via `> [!INFO]` en tête de citation, et
// des figures avec légende pour une image seule dans son paragraphe
// (`![alt](src "légende")`). Voir mdToHtml dans lib/blog-content.mjs.
//
// Sorties, à la racine du dépôt :
//   blog/<slug>/index.html            + en/blog/<slug>/index.html
//   blog/index.html (galerie)         + en/blog/index.html
//   blog/feed.xml (RSS, FR)
//
// Le rendu Markdown couvre ce dont un article a besoin. Pour du CommonMark
// complet : `npm i -D marked` puis remplacer mdToHtml() par un appel à marked
// — le reste du script ne change pas.
// ============================================================================

import { readdirSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read, render, i18nVars, OG_LOCALE, renderTranslationBanner } from './lib/template.mjs';
import { currentCriterion, weekNumber, archiveWeeks, renderCritereBlog, renderCritereArchive, renderCritereHome } from '../assets/js/critere-calcul.js';
import { postType, hasPage, inFeed, splitPinned, pickLatest, renderCard, renderHomeCard } from './lib/blog-cards.mjs';
import { esc, mdToHtml, parsePost, renderToc, renderResources, renderCta, renderBackLink, renderArticle } from './lib/blog-content.mjs';

const site = JSON.parse(read('src/site.json'));
const ui = { fr: JSON.parse(read('i18n/ui.fr.json')), en: JSON.parse(read('i18n/ui.en.json')) };
const layout = read('src/partials/layout.html');
const blogPage = site.pages.find((p) => p.key === 'blog');
const backIcon = read('assets/icons/back-arrow.svg').trim();
const DATE_FMT = { fr: 'fr-CA', en: 'en-CA' };
const compassData = JSON.parse(read('assets/data/compass-critere.json'));
const LABEL = {
  fr: {
    published: 'Publié le', updated: 'Mis à jour le', empty: 'Aucun article pour le moment.',
    toc: 'Sommaire', callout: 'Zoom sur…', resources: 'Ressources',
    back: 'Tous les articles', ctaText: 'Une question, une remarque ? Contactez-moi.', ctaHref: '/contact/',
    // Cartes du mur (voir lib/blog-cards.mjs)
    actu: 'Actu', pinned: 'Épinglé', note: 'Post-it · En cours', updated2: 'Mis à jour le',
    trouvaille: 'Trouvaille', external: 'site externe', aParaitre: 'À paraître',
    latestActu: 'Dernière actu', latestTrouvaille: 'Dernière trouvaille', latestArticle: 'Dernier article', article: 'Article', articleKicker: 'Article de blog',
    filtersLabel: 'Filtrer le mur',
    filters: { all: 'Tout', articles: 'Articles', actus: 'Actus', notes: 'Notes et trouvailles', compass: 'Critère de la semaine' },
    msgOne: '1 résultat.', msgMany: '{n} résultats.', msgNone: 'Aucun résultat.',
    critere: { kicker: 'Critère de la semaine', level: 'Niveau', wcag: 'Ce que disent les WCAG', plain: 'En clair', concerns: 'Concerne', open: 'Ouvrir la fiche dans Compass', tools: 'Découvrir les outils Vesper', homeTitle: 'Le critère de la semaine', via: 'via', more: 'En savoir plus', moreSr: 'sur le critère' },
    toolsHref: '/le-lab/outils/',
  },
  en: {
    published: 'Published', updated: 'Updated', empty: 'No articles yet.',
    toc: 'Table of contents', callout: 'A closer look', resources: 'Resources',
    back: 'All articles', ctaText: 'Questions or comments? Get in touch.', ctaHref: '/en/contact/',
    actu: 'News', pinned: 'Pinned', note: 'Sticky note · In progress', updated2: 'Updated',
    trouvaille: 'Bookmark', external: 'external site', aParaitre: 'Coming soon',
    latestActu: 'Latest news', latestTrouvaille: 'Latest bookmark', latestArticle: 'Latest article', article: 'Article', articleKicker: 'Blog article',
    filtersLabel: 'Filter the wall',
    filters: { all: 'All', articles: 'Articles', actus: 'News', notes: 'Notes and bookmarks', compass: 'Criterion of the week' },
    msgOne: '1 result.', msgMany: '{n} results.', msgNone: 'No results.',
    critere: { kicker: 'Criterion of the week', level: 'Level', wcag: 'What the WCAG say', plain: 'In plain words', concerns: 'Affects', open: 'Open the page in Compass', tools: 'Discover the Vesper tools', homeTitle: 'Criterion of the week', via: 'via', more: 'Learn more', moreSr: 'about criterion' },
    toolsHref: '/en/the-lab/tools/',
  },
};


function readPosts(dir) {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir))
    .filter((f) => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(f))
    .map((f) => {
      const { meta, body } = parsePost(read(join(dir, f)));
      const date = f.slice(0, 10);
      const slug = f.slice(11, -3);
      return { date, slug, meta, body };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1)); // plus récent d'abord
}

// --- Assemblage -----------------------------------------------------------
function navVars(lang, activePath) {
  const pathByKey = Object.fromEntries(site.pages.map((p) => [p.key, p[lang].path]));
  const v = { ...i18nVars(ui[lang]), lang, ogLocale: OG_LOCALE[lang], home: pathByKey.accueil };
  // Toutes les pages (pas seulement navKeys) : le header a besoin du sous-menu LAB.
  for (const p of site.pages) {
    v['nav.' + p.key] = pathByKey[p.key] || '#';
    v['aria.' + p.key] = pathByKey[p.key] === activePath ? ' aria-current="page"' : '';
  }
  return v;
}

let count = 0;
const feedItems = [];

// Articles FR sans équivalent EN (blog/_posts/en/AAAA-MM-JJ-<slug>.md absent) :
// repli sur le contenu FR + bandeau (voir renderTranslationBanner), plutôt
// que de ne pas générer la page EN du tout. Slugs déjà traduits calculés une
// fois, avant la boucle fr/en, pour marquer les articles FR concernés.
const frPostsAll = readPosts('blog/_posts');
const enSlugs = new Set(readPosts('blog/_posts/en').map((p) => p.slug));

for (const lang of ['fr', 'en']) {
  const postsDir = lang === 'fr' ? 'blog/_posts' : 'blog/_posts/en';
  let posts = readPosts(postsDir);
  if (lang === 'en') {
    const fallbacks = frPostsAll.filter((p) => !enSlugs.has(p.slug)).map((p) => ({ ...p, fallback: true }));
    posts = posts.concat(fallbacks).sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  const blogRoot = blogPage[lang].path; // /blog/ ou /en/blog/
  const L = LABEL[lang];

  // Pages d'articles (les autres types n'ont pas de page : voir lib/blog-cards.mjs)
  for (const post of posts) {
    const type = postType(post.meta);
    if (!hasPage(type)) {
      // Pas de page, mais présent dans le flux RSS (FR) : actu -> la carte sur
      // le mur, trouvaille -> le lien externe.
      if (lang === 'fr' && inFeed(type)) {
        const link = type === 'trouvaille' ? post.meta.lien : `https://vesperlab.dev${blogRoot}#${post.slug}`;
        feedItems.push(
          `  <item>\n    <title>${esc(post.meta.title || post.slug)}</title>\n` +
          `    <link>${esc(link)}</link>\n` +
          `    <guid isPermaLink="false">vesperlab-${post.slug}</guid>\n` +
          `    <pubDate>${new Date(post.date + 'T12:00:00Z').toUTCString()}</pubDate>\n` +
          (post.meta.description ? `    <description>${esc(post.meta.description)}</description>\n` : '') +
          `  </item>`
        );
      }
      continue;
    }
    const url = blogRoot + post.slug + '/';
    const human = new Date(post.date + 'T12:00:00Z').toLocaleDateString(DATE_FMT[lang], { year: 'numeric', month: 'long', day: 'numeric' });
    const { html: bodyHtml, headings } = mdToHtml(post.body, { calloutLabel: L.callout });
    const toc = renderToc(headings, L.toc);
    const resources = renderResources(post.meta.resources, L.resources);
    const back = renderBackLink(blogRoot, L.back, backIcon);
    const cta = renderCta(post.meta, L.ctaText, L.ctaHref);
    const title = esc(post.meta.title || post.slug);
    const postMeta =
      `<p class="post-meta"><time datetime="${post.date}">${L.published} ${human}</time>` +
      (post.meta.updated ? ` · <time datetime="${post.meta.updated}">${L.updated} ${post.meta.updated}</time>` : '') +
      `</p>`;
    const article = renderArticle({ back, title, postMeta, toc, bodyHtml, resources, cta });
    // Repli FR (voir la constitution de "posts" plus haut) : bandeau au-dessus
    // de l'article, contenu FR inchangé en dessous — même patron que
    // build-site.mjs pour Tools/Réalisations.
    const main = post.fallback ? renderTranslationBanner(blogPage.fr.path + post.slug + '/') + article : article;

    const other = lang === 'fr' ? 'en' : 'fr';
    const vars = {
      ...navVars(lang, blogRoot),
      pageKey: 'blog',
      title: `${post.meta.title || post.slug} — Vesper Lab`,
      description: post.meta.description || '',
      path: url,
      pathFr: (lang === 'fr' ? blogRoot : site.pages.find((p) => p.key === 'blog').fr.path) + post.slug + '/',
      pathEn: (lang === 'en' ? blogRoot : site.pages.find((p) => p.key === 'blog').en.path) + post.slug + '/',
      langToggleHref: (blogPage[other].path) + post.slug + '/',
      langToggleLang: other,
      main,
    };
    const outPath = url.replace(/^\/|\/$/g, '') + '/index.html';
    mkdirSync(join(ROOT, outPath.replace(/\/index\.html$/, '')), { recursive: true });
    writeFileSync(join(ROOT, outPath), render(layout, vars), 'utf8');
    console.log('✓ ' + outPath);
    count++;

    if (lang === 'fr') {
      feedItems.push(
        `  <item>\n    <title>${esc(post.meta.title || post.slug)}</title>\n` +
        `    <link>https://vesperlab.dev${url}</link>\n` +
        `    <guid>https://vesperlab.dev${url}</guid>\n` +
        `    <pubDate>${new Date(post.date + 'T12:00:00Z').toUTCString()}</pubDate>\n` +
        (post.meta.description ? `    <description>${esc(post.meta.description)}</description>\n` : '') +
        `  </item>`
      );
    }
  }

  // Page liste : galerie destructurée (voir style.css, ".blog-gallery"). Les
  // variantes de taille des cartes sont gérées en CSS pur (nth-child), pas de
  // champ à remplir dans le front matter pour ça.
  // Ordre du mur : actu épinglée, puis (plus tard) critère de la semaine, puis
  // tout le reste par date décroissante. Le placement en colonnes (1/3 et 2/3)
  // est fait par assets/js/blog-mur.js, d'après data-size.
  const cardCtx = {
    labels: { ...L, updated: L.updated2 },
    blogRoot,
    human: (d) => new Date(d + 'T12:00:00Z').toLocaleDateString(DATE_FMT[lang], { year: 'numeric', month: 'long', day: 'numeric' }),
  };
  const { pinned, rest } = splitPinned(posts);
  const cardHtml = (p) => '  ' + renderCard(p, cardCtx);
  // Critère de la semaine : carte du jour du build, plus celle de la semaine
  // dernière (historique, pour remplir le mur). Le navigateur les met à jour si
  // la semaine a changé depuis le build, voir assets/js/critere-semaine.js.
  const critereCfg = { lang, labels: L.critere, toolsHref: L.toolsHref, tagLabels: compassData.tagLabels[lang] };
  const nowBuild = new Date();
  const critereLi = (offset) => {
    const cw = currentCriterion(compassData, nowBuild, offset);
    return {
      date: cw.range.monday,
      html: `  <li class="blog-entry blog-entry--critere mp-card" data-size="big"${offset === 0 ? ' id="critere-semaine"' : ''} data-type="critere" data-group="compass" data-critere-slot="blog" data-offset="${offset}" data-week="${weekNumber(nowBuild)}" data-search="${esc((cw.id + ' ' + cw.criterion.name[lang]).toLowerCase())}">\n` +
        renderCritereBlog(cw, critereCfg) + `\n  </li>`,
    };
  };
  const critereConfig = `<script type="application/json" id="critere-config">${JSON.stringify({ lang, labels: L.critere, toolsHref: L.toolsHref, blogHref: blogRoot + '#critere-semaine', dataUrl: '/assets/data/compass-critere.json' }).replace(/</g, '\\u003c')}</script>`;
  // Ordre : actu épinglée, critère de cette semaine, puis tout par date
  // décroissante ; chaque critère d'une semaine passée (historique, conservé)
  // s'intercale à la date de son lundi. Rien avant le lundi d'ancrage.
  const restCards = rest.map((p) => ({ date: p.date, html: cardHtml(p) }));
  for (const w of archiveWeeks(compassData, nowBuild)) {
    const card = {
      date: w.range.monday,
      html: `  <li class="blog-entry blog-entry--critere blog-entry--archive mp-card" data-size="small" data-type="critere" data-group="compass" data-critere-archive data-week="${w.week}" data-search="${esc((w.id + ' ' + w.criterion.name[lang]).toLowerCase())}">\n` +
        renderCritereArchive(w, critereCfg) + `\n  </li>`,
    };
    const at = restCards.findIndex((c) => c.date < card.date);
    restCards.splice(at === -1 ? restCards.length : at, 0, card);
  }
  const cards = [pinned ? cardHtml(pinned) : null, critereLi(0).html, ...restCards.map((c) => c.html)].filter(Boolean);
  const gallery = `<ul class="blog-gallery">\n` + cards.join('\n') + `\n</ul>\n${critereConfig}` + (posts.length ? '' : `\n<p>${L.empty}</p>`);

  // Filtres + zone d'annonce du nombre de résultats (voir assets/js/blog-search.js).
  // Masqués sans JS (hidden) : tout reste affiché.
  const filterBar =
    `<div class="blog-filters" role="group" aria-label="${esc(L.filtersLabel)}" hidden>\n` +
    Object.entries(L.filters).map(([k, label]) =>
      `  <button type="button" class="blog-filter" data-filter="${k === 'all' ? 'all' : k}" aria-pressed="${k === 'all' ? 'true' : 'false'}">${esc(label)}</button>`
    ).join('\n') +
    `\n</div>\n<p class="visually-hidden" id="blog-search-status" role="status" aria-live="polite" data-msg-one="${esc(L.msgOne)}" data-msg-many="${esc(L.msgMany)}" data-msg-none="${esc(L.msgNone)}"></p>`;

  // L'accroche/intro vit dans src/pages/blog.html (FR) — pas dans
  // build-site.mjs, qui ne construit jamais /blog/ puisque ce script écrase
  // sa sortie : voir le commentaire en tête de src/pages/blog.html.
  // EN : sous-titre traduit à la main (voir src/pages/blog.html pour le FR),
  // pas de widget de recherche pour l'instant (blog-search.js est en dur en
  // français, hors scope de cette passe) — juste le hero + un bandeau de
  // politique de traduction, propre à la version anglaise. Ce bandeau est
  // général (pose le contexte avant même de cliquer un article) et distinct
  // du bandeau par article de renderTranslationBanner (qui, lui, s'affiche
  // seulement sur les articles réellement pas traduits, avant leur contenu).
  const heroHtml = lang === 'fr'
    ? read('src/pages/blog.html').replace(/<!--[\s\S]*?-->/g, '').trim()
    : `<section class="hero">\n  <h1>Blog</h1>\n  <p class="lead-body">Findings gathered during audits, experiments with my own tools, and the detours accessibility takes once it steps outside the spec. No fixed schedule: I publish when I have something to say.</p>\n  <div class="button-row blog-actions">\n    <a class="button button-ghost" href="/blog/feed.xml">Subscribe to the RSS feed</a>\n  <div class="blog-search">\n    <button type="button" class="blog-search-toggle" aria-expanded="false" aria-controls="blog-search-panel" aria-label="Search the blog" data-label-open="Search the blog" data-label-close="Close search">\n      <svg class="blog-search-toggle-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15.7955 15.8111L21 21M18 10.5C18 14.6421 14.6421 18 10.5 18C6.35786 18 3 14.6421 3 10.5C3 6.35786 6.35786 3 10.5 3C14.6421 3 18 6.35786 18 10.5Z"/></svg>\n    </button>\n    <div class="blog-search-panel-wrap">\n      <div class="blog-search-panel-inner">\n        <form class="blog-search-panel" id="blog-search-panel" role="search" hidden>\n          <label for="blog-search-input" class="visually-hidden">Search the blog</label>\n          <input type="search" id="blog-search-input" name="q" placeholder="Search the blog…" autocomplete="off">\n          <button type="submit" class="blog-search-submit" aria-label="Run search">\n            <svg class="blog-search-submit-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 7V8.2C20 9.88016 20 10.7202 19.673 11.362C19.3854 11.9265 18.9265 12.3854 18.362 12.673C17.7202 13 16.8802 13 15.2 13H4M4 13L8 9M4 13L8 17"/></svg>\n          </button>\n        </form>\n      </div>\n    </div>\n  </div>\n  </div>\n  </div>\n</section>\n<div class="translation-notice">\n  <p>I translate these articles by hand, one at a time, so some are still French-only. If you land on one that isn't translated yet, you'll see a banner on that page offering a one-click translation.</p>\n</div>`;

  const other = lang === 'fr' ? 'en' : 'fr';
  const listVars = {
    ...navVars(lang, blogRoot),
    pageKey: 'blog',
    title: blogPage[lang].title,
    description: blogPage[lang].description,
    path: blogRoot,
    pathFr: blogPage.fr.path,
    pathEn: blogPage.en.path,
    langToggleHref: blogPage[other].path,
    langToggleLang: other,
    main: `${heroHtml}\n${filterBar}\n${gallery}`,
  };
  // Accueil : bloc « Dernièrement ». build-site.mjs écrit l'accueil AVANT ce
  // script (qui seul lit les articles) : l'accueil contient donc des paires de
  // marqueurs <!--dernierement:xxx-->…<!--/dernierement:xxx--> que l'on remplit
  // ici, en post-traitement de index.html / en/index.html. Remplacement entre
  // marqueurs (et pas des marqueurs seuls) pour que relancer ce script seul
  // reste possible.
  const homeFile = join(ROOT, lang === 'fr' ? 'index.html' : 'en/index.html');
  if (existsSync(homeFile)) {
    const fill = (html, key, inner) => html.replace(
      new RegExp(`(<!--dernierement:${key}-->)[\\s\\S]*?(<!--/dernierement:${key}-->)`), (_, a, b) => `${a}\n${inner}\n${b}`);
    let home = readFileSync(homeFile, 'utf8');
    const picks = pickLatest(posts);
    home = fill(home, 'blog', picks.map((p) => renderHomeCard(p, cardCtx)).join('\n'));
    const hw = currentCriterion(compassData, nowBuild);
    const homeCfg = { lang, labels: L.critere, toolsHref: L.toolsHref, blogHref: blogRoot + '#critere-semaine', tagLabels: compassData.tagLabels[lang] };
    home = fill(home, 'critere', renderCritereHome(hw, homeCfg));
    home = fill(home, 'config', critereConfig); // hors de l'emplacement : le navigateur remplace son contenu
    home = home.replace(/data-critere-slot="home" data-week="[^"]*"/, `data-critere-slot="home" data-week="${weekNumber(nowBuild)}"`);
    writeFileSync(homeFile, home, 'utf8');
  }

  const listOut = blogRoot.replace(/^\/|\/$/g, '') + '/index.html';
  mkdirSync(join(ROOT, listOut.replace(/\/index\.html$/, '')), { recursive: true });
  writeFileSync(join(ROOT, listOut), render(layout, listVars), 'utf8');
  console.log('✓ ' + listOut + ' (liste, ' + posts.length + ' article(s))');
  count++;
}

// Flux RSS (FR)
const feed =
  `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n<channel>\n` +
  `  <title>Vesper Lab — Blog</title>\n  <link>https://vesperlab.dev/blog/</link>\n` +
  `  <description>Articles sur l'accessibilité numérique.</description>\n  <language>fr-CA</language>\n` +
  feedItems.join('\n') + `\n</channel>\n</rss>\n`;
writeFileSync(join(ROOT, 'blog/feed.xml'), feed, 'utf8');

console.log('\n' + count + ' fichier(s) blog. blog/feed.xml écrit.');
