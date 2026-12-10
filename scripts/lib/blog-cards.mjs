// ============================================================================
// blog-cards.mjs — types de publications du blog « mur » et rendu des cartes.
// Fonctions pures (aucune I/O) : testables sans lancer le build.
// Spec : docs/superpowers/specs/2026-12-10-blog-actus-accueil-dernierement.md
// ============================================================================
import { esc } from './blog-content.mjs';

// Types reconnus dans le front matter (champ `type:`). Sans champ, c'est un
// article : les articles existants ne changent donc pas.
export const TYPES = ['article', 'actu', 'trouvaille', 'en-cours', 'a-paraitre'];

// Un type inconnu retombe sur « article » plutôt que de casser le build.
export function postType(meta) {
  return TYPES.includes(meta.type) ? meta.type : 'article';
}

// Seuls les articles ont une page à eux. Les autres types se lisent en entier
// sur leur carte (décision de Pauline, 2026-12-10).
export const hasPage = (type) => type === 'article';

// Dans le RSS : articles, actus et trouvailles (pas les notes ni « à paraître »).
export const inFeed = (type) => type === 'article' || type === 'actu' || type === 'trouvaille';

// Groupe du filtre de la galerie auquel appartient chaque type.
export function filterGroup(type) {
  if (type === 'article') return 'articles';
  if (type === 'actu') return 'actus';
  return 'notes'; // trouvaille, en-cours, a-paraitre
}

// Taille d'une carte sur le mur (colonne de 1/3 ou de 2/3, voir assets/js/blog-mur.js) :
// les formats courts vont dans la petite colonne, les articles et le critère dans la grande.
export const cardSize = (type) => (type === 'article' ? 'big' : 'small');

// L'actu épinglée : la plus récente des actus marquées `epingle: oui`.
// `posts` est déjà trié du plus récent au plus ancien.
export function splitPinned(posts) {
  const pinned = posts.find((p) => postType(p.meta) === 'actu' && p.meta.epingle === 'oui') || null;
  return { pinned, rest: pinned ? posts.filter((p) => p !== pinned) : posts };
}

// « Dernièrement » (accueil) : la dernière actu, la dernière trouvaille et le
// dernier article. S'il manque un type, on prend l'article suivant le plus
// récent (jamais deux fois le même). Renvoie [{ kind, post }].
export function pickLatest(posts) {
  const first = (type) => posts.find((p) => postType(p.meta) === type) || null;
  const picks = [
    { kind: 'actu', post: first('actu') },
    { kind: 'trouvaille', post: first('trouvaille') },
    { kind: 'article', post: first('article') },
  ];
  const used = new Set(picks.map((p) => p.post).filter(Boolean));
  const spare = posts.filter((p) => postType(p.meta) === 'article' && !used.has(p));
  return picks
    .map((p) => (p.post ? p : { kind: 'article', post: spare.shift() || null, fallback: true }))
    .filter((p) => p.post);
}

const URL_RE = /^https?:\/\//;

// Texte à plat pour le filtre de recherche client (data-search).
function searchText(p) {
  const tags = (p.meta.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  return [p.meta.title, p.meta.description, p.meta.category, p.meta.rubrique, p.meta.source, tags.join(' ')]
    .filter(Boolean).join(' ').toLowerCase();
}

// Carte d'une publication.
// ctx = { labels, blogRoot, human(date) }
//   labels : textes d'interface de la langue (voir LABEL dans build-blog.mjs)
export function renderCard(post, ctx) {
  const type = postType(post.meta);
  const L = ctx.labels;
  const m = post.meta;
  const title = esc(m.title || post.slug);
  const desc = m.description ? `<p class="blog-entry-desc">${esc(m.description)}</p>\n` : '';
  const time = `<time datetime="${post.date}">${esc(ctx.human(post.date))}</time>`;
  const size = cardSize(type);
  const open = (mod, extra = '') =>
    `<li class="blog-entry blog-entry--${mod} mp-card" data-size="${size}" id="${esc(post.slug)}" data-type="${type}" data-group="${filterGroup(type)}" data-search="${esc(searchText(post))}"${extra}>\n    <div class="blog-entry-body">\n`;
  const close = `    </div>\n  </li>`;

  if (type === 'actu') {
    const stamp = m.tampon ? `<span class="actu-stamp">${esc(m.tampon)}</span>` : '';
    const kicker = `${L.actu}${m.rubrique ? ' · ' + esc(m.rubrique) : ''}`;
    return open('actu') +
      `      <div class="actu-head"><p class="blog-kicker">${kicker}</p>${stamp}</div>\n` +
      `      <h2>${title}</h2>\n      ${desc}` +
      `      <p class="post-meta">${m.epingle === 'oui' ? L.pinned + ' · ' : ''}${time}</p>\n` + close;
  }

  if (type === 'en-cours') {
    const maj = m.maj ? `      <p class="post-meta">${L.updated} <time datetime="${esc(m.maj)}">${esc(ctx.human(m.maj))}</time></p>\n` : '';
    return open('note') +
      `      <p class="blog-kicker">${L.note}</p>\n      <h2>${title}</h2>\n      ${desc}${maj}` + close;
  }

  if (type === 'trouvaille') {
    if (!URL_RE.test(m.lien || '')) throw new Error(`Trouvaille « ${post.slug} » : le champ lien doit être une URL http(s).`);
    return open('trouvaille') +
      `      <p class="blog-kicker">${L.trouvaille}</p>\n` +
      `      <h2><a href="${esc(m.lien)}">${title} <span aria-hidden="true">↗</span><span class="visually-hidden"> (${L.external})</span></a></h2>\n` +
      `      ${desc}` + (m.source ? `      <p class="post-meta post-meta--source">${esc(m.source)}</p>\n` : '') + close;
  }

  if (type === 'a-paraitre') {
    return open('a-paraitre') +
      `      <p class="blog-kicker">${L.aParaitre}</p>\n      <h2>${title}</h2>\n      ${desc}` + close;
  }

  // Article : même carte qu'avant, avec data-type pour le filtre.
  const tags = (m.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  const image = m.image ? `    <div class="blog-entry-image"><img src="${esc(m.image)}" alt="" loading="lazy"></div>\n` : '';
  return `<li class="blog-entry mp-card" data-size="${size}" data-type="article" data-group="articles" data-search="${esc(searchText(post))}">\n` +
    image + `    <div class="blog-entry-body">\n` +
    (post.fallback ? `      <span class="entry-badge">Not translated yet</span>\n` : '') +
    // Surtitre « Article de blog » comme les autres cartes (la catégorie n'est
    // plus affichée, mais reste dans data-search).
    `      <p class="blog-kicker">${L.articleKicker}</p>\n` +
    `      <h2><a href="${ctx.blogRoot}${post.slug}/">${title}</a></h2>\n` +
    (m.description ? `      <p class="blog-entry-desc">${esc(m.description)}</p>\n` : '') +
    (tags.length ? `      <ul class="blog-tags">\n` + tags.map((t) => `        <li class="blog-tag">${esc(t)}</li>`).join('\n') + `\n      </ul>\n` : '') +
    // Date en pied de carte, comme sur les actus et les post-its.
    `      <p class="post-meta">${time}</p>\n` +
    close;
}

// Carte de l'accueil (« Dernièrement »). Même habillage que sur le Blog (classes
// blog-entry--actu, --trouvaille), avec un surtitre propre : « Dernière actu »…
// kind : 'actu' | 'trouvaille' | 'article' ; fallback : article de remplacement.
// Une actu n'a pas de page : son titre mène à sa carte sur le mur du blog.
// ctx = { labels, blogRoot, human(date) }
export function renderHomeCard({ kind, post, fallback }, ctx) {
  const L = ctx.labels;
  const m = post.meta;
  const title = esc(m.title || post.slug);
  const kicker = kind === 'actu' ? L.latestActu : kind === 'trouvaille' ? L.latestTrouvaille : fallback ? L.article : L.latestArticle;
  const mod = kind === 'article' ? 'article' : kind;
  const time = `<time datetime="${post.date}">${esc(ctx.human(post.date))}</time>`;
  let link;
  if (kind === 'trouvaille') {
    if (!URL_RE.test(m.lien || '')) throw new Error(`Trouvaille « ${post.slug} » : le champ lien doit être une URL http(s).`);
    link = `<a href="${esc(m.lien)}">${title} <span aria-hidden="true">↗</span><span class="visually-hidden"> (${L.external})</span></a>`;
  } else if (kind === 'actu') {
    link = `<a href="${ctx.blogRoot}#${esc(post.slug)}">${title}</a>`;
  } else {
    link = `<a href="${ctx.blogRoot}${post.slug}/">${title}</a>`;
  }
  return `<li class="dern-card dern-card--${mod}${kind === 'actu' ? ' blog-entry--actu' : ''}${kind === 'trouvaille' ? ' blog-entry--trouvaille' : ''}">\n` +
    `  <p class="blog-kicker">${kicker}</p>\n  <h4>${link}</h4>\n` +
    (m.description ? `  <p class="dern-desc">${esc(m.description)}</p>\n` : '') +
    (kind === 'trouvaille' ? (m.source ? `  <p class="post-meta post-meta--source">${esc(m.source)}</p>\n` : '') : `  <p class="post-meta">${time}</p>\n`) +
    `</li>`;
}
