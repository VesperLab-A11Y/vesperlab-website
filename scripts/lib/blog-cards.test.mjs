import assert from 'node:assert/strict';
import { postType, hasPage, inFeed, filterGroup, splitPinned, pickLatest, renderCard, cardSize } from './blog-cards.mjs';
import { parsePost } from './blog-content.mjs';

let failures = 0;
function test(name, fn) {
  try { fn(); console.log('✓ ' + name); }
  catch (e) { console.error('✗ ' + name + '\n  ' + e.message); failures += 1; }
}

const P = (date, slug, meta) => ({ date, slug, meta, body: '' });
const labels = {
  articleKicker: 'Article de blog',
  actu: 'Actu', pinned: 'Épinglé', note: 'Post-it · En cours', updated: 'Mis à jour le',
  trouvaille: 'Trouvaille', external: 'site externe', aParaitre: 'À paraître',
};
const ctx = {
  labels, blogRoot: '/blog/', human: (d) => d,
};

test('postType : défaut article, type inconnu = article', () => {
  assert.equal(postType({}), 'article');
  assert.equal(postType({ type: 'actu' }), 'actu');
  assert.equal(postType({ type: 'zzz' }), 'article');
});

test('parsePost lit type et champs propres', () => {
  const { meta } = parsePost('---\ntitle: T\ntype: trouvaille\nlien: https://x.test/a?b=1\nsource: x.test\n---\n');
  assert.equal(meta.type, 'trouvaille');
  assert.equal(meta.lien, 'https://x.test/a?b=1');
});

test('pages, RSS et groupes de filtre par type', () => {
  assert.ok(hasPage('article') && !hasPage('actu') && !hasPage('trouvaille'));
  assert.ok(inFeed('actu') && inFeed('trouvaille') && inFeed('article'));
  assert.ok(!inFeed('en-cours') && !inFeed('a-paraitre'));
  assert.equal(filterGroup('en-cours'), 'notes');
  assert.equal(filterGroup('trouvaille'), 'notes');
  assert.equal(filterGroup('actu'), 'actus');
});

test('splitPinned : prend la plus récente actu épinglée', () => {
  const a = P('2026-12-09', 'a', { type: 'actu', epingle: 'oui' });
  const b = P('2026-12-01', 'b', { type: 'actu', epingle: 'oui' });
  const c = P('2026-11-01', 'c', {});
  const { pinned, rest } = splitPinned([a, b, c]);
  assert.equal(pinned, a);
  assert.deepEqual(rest, [b, c]);
  assert.equal(splitPinned([c]).pinned, null);
});

test('pickLatest : dernière actu, trouvaille et article', () => {
  const posts = [
    P('2026-12-09', 'actu2', { type: 'actu' }), P('2026-12-08', 'art2', {}),
    P('2026-12-07', 'tr1', { type: 'trouvaille' }), P('2026-12-01', 'actu1', { type: 'actu' }), P('2026-11-01', 'art1', {}),
  ];
  assert.deepEqual(pickLatest(posts).map((p) => p.post.slug), ['actu2', 'tr1', 'art2']);
});

test('pickLatest : un type manquant est remplacé par l\'article suivant', () => {
  const posts = [P('2026-12-08', 'art3', {}), P('2026-12-07', 'art2', {}), P('2026-11-01', 'art1', {})];
  assert.deepEqual(pickLatest(posts).map((p) => p.post.slug), ['art2', 'art1', 'art3']);
  assert.equal(new Set(pickLatest(posts).map((p) => p.post.slug)).size, 3);
});

test('pickLatest : jamais de doublon quand il y a peu d\'articles', () => {
  const res = pickLatest([P('2026-12-08', 'seul', {})]);
  assert.deepEqual(res.map((p) => p.post.slug), ['seul']);
});

test('renderCard actu : tampon, rubrique, épinglé, pas de lien', () => {
  const html = renderCard(P('2026-12-09', 'compass', { type: 'actu', title: 'Compass est en ligne', rubrique: 'Nouvel outil', tampon: 'Nouveau', epingle: 'oui', description: 'Court.' }), ctx);
  assert.match(html, /blog-entry--actu/);
  assert.match(html, /Actu · Nouvel outil/);
  assert.match(html, /<span class="actu-stamp">Nouveau<\/span>/);
  assert.match(html, /Épinglé · <time/);
  assert.ok(!/<a /.test(html), 'une actu ne mène nulle part');
  assert.match(html, /data-group="actus"/);
});

test('renderCard trouvaille : lien externe, flèche masquée, source', () => {
  const html = renderCard(P('2026-12-09', 't', { type: 'trouvaille', title: 'Ressource', lien: 'https://x.test', source: 'x.test', description: 'Utile.' }), ctx);
  assert.match(html, /<a href="https:\/\/x\.test">Ressource <span aria-hidden="true">↗<\/span>/);
  assert.match(html, /\(site externe\)/);
  assert.match(html, /x\.test<\/p>/);
});

test('renderCard trouvaille : refuse un lien non http(s)', () => {
  assert.throws(() => renderCard(P('2026-12-09', 't', { type: 'trouvaille', title: 'X', lien: 'javascript:alert(1)' }), ctx));
  assert.throws(() => renderCard(P('2026-12-09', 't', { type: 'trouvaille', title: 'X' }), ctx));
});

test('taille : formats courts = petite colonne, article = grande', () => {
  assert.equal(cardSize('article'), 'big');
  for (const t of ['actu', 'trouvaille', 'en-cours', 'a-paraitre']) assert.equal(cardSize(t), 'small');
  assert.match(renderCard(P('2026-12-09', 'n', { type: 'en-cours', title: 'X' }), ctx), /data-size="small"/);
});

test('renderCard en-cours et à paraître', () => {
  const note = renderCard(P('2026-12-09', 'n', { type: 'en-cours', title: 'CPACC', maj: '2026-12-10' }), ctx);
  assert.match(note, /Post-it · En cours/);
  assert.match(note, /Mis à jour le <time datetime="2026-12-10">/);
  assert.ok(!/<a /.test(note));
  const soon = renderCard(P('2026-12-09', 's', { type: 'a-paraitre', title: 'Chauve-souris' }), ctx);
  assert.ok(!/Me prévenir|mailto|feed\.xml/.test(soon), 'plus de « me prévenir à la sortie »');
});

test('renderCard article : lien vers la page, grande colonne', () => {
  const html = renderCard(P('2026-10-09', 'reinventer', { title: 'Réinventer', category: 'Réflexions', tags: 'pdf, html' }), ctx);
  assert.match(html, /^<li class="blog-entry mp-card" data-size="big" data-type="article"/);
  assert.match(html, /<a href="\/blog\/reinventer\/">Réinventer<\/a>/);
  assert.match(html, /blog-tag">pdf</);
  assert.match(html, /<p class="blog-kicker">Article de blog<\/p>/);
  assert.ok(!/entry-badge--category/.test(html), 'plus de pastille de catégorie');
});

process.exit(failures ? 1 : 0);
