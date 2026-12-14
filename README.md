# Vesper Lab

## English

Website of **Vesper Lab**, a digital accessibility studio in Montréal. Bilingual
(French and English), multi-page: home, the Lab (with its tools and case
studies), a blog laid out as a wall of cards, contact, and the studio's own
accessibility statement and diagnostic.

Plain HTML, CSS and JavaScript, no framework and no dependencies. Self-hosted
Noto fonts, **no third-party resources**: the build checks it.

### Accessibility

Targets WCAG 2.2 AA, AAA on body text. Semantic HTML, dark theme by default with
light and system options in the footer, visible focus, `prefers-reduced-motion` respected, a skip link
on every page. `npm run check` tests every page of the site (language, headings,
alt text, links, anchors, third-party requests, hreflang pairs).

### The blog

Every entry is a Markdown file with a short header, in `blog/_posts/` (French)
and `blog/_posts/en/` (English). The `type` decides the card:

| Type | Card |
|---|---|
| `article` | A full article with its own page |
| `actu` | An announcement (stamp and heading, no page of its own) |
| `trouvaille` | A link to something found elsewhere |
| `en-cours` | A note on what is in progress |
| `a-paraitre` | A teaser for what is coming |

One card of the wall is the **criterion of the week**: one WCAG 2.2 success
criterion per week, chosen on Monday (America/Toronto) from a fixed order, with
a link to [Vesper Compass](https://compass.vesperlab.dev/). The order comes
from Compass (`node scripts/fetch-compass.mjs`) and is checked by the tests.

### Build

No dependency to install, Node only. The pages and the blog are generated, then
committed with their sources.

```bash
npm run build   # pages, sitemap, blog, RSS feed
npm run check   # structure and accessibility checks, then the blog tests
```

Run `npm run build` right before publishing: the criterion of the week is
written into the home page and the blog at build time.

To look at the site locally:

```bash
python3 -m http.server 8000
# then http://localhost:8000/
```

The local server does not apply `_redirects`: test redirections after deploying.

### Deployment

Served by Cloudflare (Workers static assets), custom domain
<https://vesperlab.dev/>.

```bash
npx wrangler deploy
```

`_headers` sets the security headers and a long cache on `/assets/`.
`_redirects` redirects the old About pages to the Lab page (301).

### Structure

| Path | Role |
|---|---|
| `src/site.json` | Inventory of the pages: paths, titles and descriptions, French and English |
| `src/pages/`, `src/pages/en/` | Content of each page, French and English |
| `src/partials/` | Page template, header and footer |
| `i18n/` | Interface text, French and English |
| `blog/_posts/` | Blog entries in Markdown (French), `en/` for English |
| `scripts/` | `build-site.mjs`, `build-blog.mjs`, `check.mjs`, `fetch-compass.mjs`, `fetch-fonts.mjs`, `build-images.sh`, `publish-auditor.mjs` |
| `scripts/lib/` | Blog code and its tests |
| `styles/tokens.css`, `style.css` | Design tokens and styles |
| `assets/` | Logo, favicons, images, self-hosted fonts, scripts of the blog and the criterion of the week |
| `_headers`, `_redirects`, `robots.txt`, `sitemap.xml` | Static hosting config |
| `wrangler.jsonc` | Cloudflare deploy config |
| `declaration-accessibilite/`, `diagnostic-accessibilite/` (`en/accessibility-statement/`, `en/accessibility-diagnosis/`) | The studio's accessibility statement and diagnostic, exported from Vesper Auditor and put online with `scripts/publish-auditor.mjs` |

Files and folders such as `index.html`, `blog/` and `le-lab/` at the root are generated.
Edit the sources in `src/`, `blog/_posts/` and `i18n/`, then run the build.

### License

Code under the [MIT license](LICENSE). The logo and the "Vesper Lab" name are not
covered by it.

### Contact

Found an accessibility barrier or a bug? Open an issue or write to
contact@vesperlab.dev.

## Français

Site de **Vesper Lab**, atelier d'accessibilité numérique à Montréal. Bilingue
(français et anglais), en plusieurs pages : accueil, le Lab (avec ses outils et
ses réalisations), un blog présenté en mur de cartes, contact, et la
déclaration d'accessibilité et le diagnostic de l'atelier.

HTML, CSS et JavaScript simples, sans framework ni dépendance. Polices Noto
auto-hébergées, **aucune ressource tierce** : le build le vérifie.

### Accessibilité

Cible WCAG 2.2 AA, AAA sur le texte courant. HTML sémantique, thème sombre par
défaut avec les options claire et système dans le pied de page, focus visible, `prefers-reduced-motion` respecté,
lien d'évitement sur chaque page. `npm run check` teste toutes les pages du site
(langue, titres, textes alternatifs, liens, ancres, requêtes tierces, paires
hreflang).

### Le blog

Chaque entrée est un fichier Markdown avec un court en-tête, dans
`blog/_posts/` (français) et `blog/_posts/en/` (anglais). Le `type` décide de la
carte :

| Type | Carte |
|---|---|
| `article` | Un article complet, avec sa propre page |
| `actu` | Une annonce (tampon et titre, sans page propre) |
| `trouvaille` | Un lien vers quelque chose trouvé ailleurs |
| `en-cours` | Une note sur ce qui est en cours |
| `a-paraitre` | Un aperçu de ce qui vient |

Une carte du mur est le **critère de la semaine** : un critère de succès WCAG 2.2
par semaine, choisi le lundi (America/Toronto) dans un ordre fixe, avec un lien
vers [Vesper Compass](https://compass.vesperlab.dev/). L'ordre vient de Compass
(`node scripts/fetch-compass.mjs`) et les tests le vérifient.

### Build

Aucune dépendance à installer, Node seulement. Les pages et le blog sont
générés, puis commités avec leurs sources.

```bash
npm run build   # pages, sitemap, blog, flux RSS
npm run check   # contrôles de structure et d'accessibilité, puis tests du blog
```

Lancer `npm run build` juste avant de publier : le critère de la semaine est
écrit dans l'accueil et le blog au moment du build.

Pour voir le site en local :

```bash
python3 -m http.server 8000
# puis http://localhost:8000/
```

Le serveur local n'applique pas `_redirects` : les redirections se testent après
le déploiement.

### Déploiement

Servi par Cloudflare (Workers static assets), domaine <https://vesperlab.dev/>.

```bash
npx wrangler deploy
```

`_headers` pose les en-têtes de sécurité et un cache long sur `/assets/`.
`_redirects` redirige les anciennes pages À propos vers la page Le Lab (301).

### Structure

| Chemin | Rôle |
|---|---|
| `src/site.json` | Inventaire des pages : chemins, titres et descriptions, en français et en anglais |
| `src/pages/`, `src/pages/en/` | Contenu de chaque page, en français et en anglais |
| `src/partials/` | Gabarit de page, en-tête et pied de page |
| `i18n/` | Texte d'interface, en français et en anglais |
| `blog/_posts/` | Entrées du blog en Markdown (français), `en/` pour l'anglais |
| `scripts/` | `build-site.mjs`, `build-blog.mjs`, `check.mjs`, `fetch-compass.mjs`, `fetch-fonts.mjs`, `build-images.sh`, `publish-auditor.mjs` |
| `scripts/lib/` | Code du blog et ses tests |
| `styles/tokens.css`, `style.css` | Jetons de design et styles |
| `assets/` | Logo, favicons, images, polices auto-hébergées, scripts du blog et du critère de la semaine |
| `_headers`, `_redirects`, `robots.txt`, `sitemap.xml` | Config d'hébergement statique |
| `wrangler.jsonc` | Config de déploiement Cloudflare |
| `declaration-accessibilite/`, `diagnostic-accessibilite/` (`en/accessibility-statement/`, `en/accessibility-diagnosis/`) | La déclaration d'accessibilité et le diagnostic de l'atelier, exportés depuis Vesper Auditor et mis en ligne avec `scripts/publish-auditor.mjs` |

Les fichiers et dossiers comme `index.html`, `blog/` et `le-lab/` à la racine sont générés.
Modifier les sources dans `src/`, `blog/_posts/` et `i18n/`, puis relancer le
build.

### Licence

Code sous [licence MIT](LICENSE). Le logo et le nom « Vesper Lab » n'y sont pas
compris.

### Contact

Une barrière d'accessibilité ou un bug ? Ouvrez une issue ou écrivez à
contact@vesperlab.dev.
