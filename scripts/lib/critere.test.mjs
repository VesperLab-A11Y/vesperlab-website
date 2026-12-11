import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weekNumber, weekIndex, weekRange, formatRange, currentCriterion, renderCritereBlog, renderCritereArchive, archiveWeeks, compassUrl } from '../../assets/js/critere-calcul.js';

let failures = 0;
function test(name, fn) {
  try { fn(); console.log('✓ ' + name); }
  catch (e) { console.error('✗ ' + name + '\n  ' + e.message); failures += 1; }
}

const data = JSON.parse(readFileSync(new URL('../../assets/data/compass-critere.json', import.meta.url), 'utf8'));
const rotation = JSON.parse(readFileSync(new URL('../../src/compass-rotation.json', import.meta.url), 'utf8'));

test('le critère change le lundi à minuit, heure de Toronto (hiver : UTC-5)', () => {
  assert.equal(weekNumber(new Date('2026-12-14T04:59:59Z')), 0); // dimanche 23 h 59 à Toronto
  assert.equal(weekNumber(new Date('2026-12-14T05:00:00Z')), 1); // lundi 0 h 00 à Toronto
  assert.equal(weekNumber(new Date('2026-12-07T05:00:00Z')), 0);
});

test('changement de semaine en été (UTC-4)', () => {
  assert.equal(weekNumber(new Date('2027-06-14T03:59:59Z')), weekNumber(new Date('2027-06-13T12:00:00Z')));
  assert.equal(weekNumber(new Date('2027-06-14T04:00:00Z')), weekNumber(new Date('2027-06-13T12:00:00Z')) + 1);
});

test('modulo : 86 semaines de suite sans doublon, puis le cycle recommence', () => {
  const seen = new Set();
  for (let i = 0; i < 86; i += 1) seen.add(weekIndex(new Date(Date.UTC(2026, 11, 7, 17) + i * 7 * 86400000), 86));
  assert.equal(seen.size, 86);
  const first = weekIndex(new Date('2026-12-08T12:00:00Z'), 86);
  const again = weekIndex(new Date(Date.UTC(2026, 11, 8, 12) + 86 * 7 * 86400000), 86);
  assert.equal(first, again);
});

test('avant la date d\'ancrage, l\'index reste dans la plage', () => {
  const i = weekIndex(new Date('2026-11-01T12:00:00Z'), 86);
  assert.ok(i >= 0 && i < 86);
});

test('la rotation couvre exactement les critères, sans 4.1.1 ni doublon', () => {
  assert.equal(rotation.length, 86);
  assert.equal(new Set(rotation).size, 86);
  assert.ok(!rotation.includes('4.1.1'));
  assert.deepEqual([...rotation].sort(), Object.keys(data.criteria).sort());
  assert.deepEqual(data.rotation, rotation);
});

test('plage de la semaine : lundi au dimanche', () => {
  assert.deepEqual(weekRange(new Date('2026-12-09T12:00:00Z')), { monday: '2026-12-07', sunday: '2026-12-13' });
  assert.equal(formatRange({ monday: '2026-12-07', sunday: '2026-12-13' }, 'fr'), 'du 7 au 13 déc.');
  assert.match(formatRange({ monday: '2026-12-28', sunday: '2027-01-03' }, 'fr'), /^du 28 déc\. au 3 janv\./);
  assert.equal(formatRange({ monday: '2026-12-07', sunday: '2026-12-13' }, 'en'), 'Dec 7 to 13');
});

test('semaine dernière : critère précédent dans la rotation, dates de la semaine -1', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  const cur = currentCriterion(data, now), prev = currentCriterion(data, now, -1);
  assert.equal(prev.id, rotation[rotation.length - 1]); // semaine -1 = dernier de la rotation
  assert.notEqual(prev.id, cur.id);
  assert.deepEqual(prev.range, { monday: '2026-11-30', sunday: '2026-12-06' });
});

test('compassUrl : une seule fabrique d\'adresse, selon la langue', () => {
  assert.equal(compassUrl('2.4.11', 'fr'), 'https://compass.vesperlab.dev/?sc=2.4.11');
  assert.equal(compassUrl('2.4.11', 'en'), 'https://compass.vesperlab.dev/?sc=2.4.11&lang=en');
});

test('la carte du blog contient numéro, niveau, publics et liens', () => {
  const w = currentCriterion(data, new Date('2026-12-09T12:00:00Z'));
  const L = { kicker: 'Critère de la semaine', source: 'Fiche tirée de Vesper Compass', level: 'Niveau', wcag: 'Ce que disent les WCAG', plain: 'En clair', concerns: 'Concerne', open: 'Ouvrir', tools: 'Outils' };
  const html = renderCritereBlog(w, { lang: 'fr', labels: L, toolsHref: '/le-lab/outils/', tagLabels: data.tagLabels.fr });
  assert.match(html, new RegExp(`<span class="critere-num">${w.id.replace(/\./g, '\\.')}</span>`));
  assert.match(html, /Niveau (A|AA|AAA)/);
  assert.match(html, /<ul><li class="entry-badge">/);
  assert.match(html, /href="https:\/\/compass\.vesperlab\.dev\/\?sc=/);
  assert.match(html, /<span aria-hidden="true">↗<\/span>/);
  assert.ok(!/Fiche tirée/.test(html), 'plus de mention « tirée de Compass »');
});

test('historique : une carte par semaine écoulée depuis l\'ancrage, rien avant, chacune vers SON critère', () => {
  assert.equal(archiveWeeks(data, new Date('2026-12-09T12:00:00Z')).length, 0); // semaine 0 : pas encore d'historique
  const now = new Date('2027-01-06T12:00:00Z'); // semaine 4 (lundi 4 janv.)
  const h = archiveWeeks(data, now);
  assert.equal(h.length, 4);
  assert.deepEqual(h.map((w) => w.week), [3, 2, 1, 0]); // la plus récente d'abord
  assert.deepEqual(h.map((w) => w.id), [3, 2, 1, 0].map((i) => rotation[i]));
  const L = { kicker: 'Critère de la semaine', level: 'Niveau', open: 'Ouvrir la fiche dans Compass' };
  const html = renderCritereArchive(h[3], { lang: 'fr', labels: L });
  assert.match(html, new RegExp('href="https://compass\\.vesperlab\\.dev/\\?sc=' + rotation[0].replace(/\./g, '\\.') + '"'));
  assert.match(html, /du 7 au 13 déc\./);
});

test('la copie de la rotation de Compass est identique à celle du site', () => {
  const compassCopy = new URL('../../../vesper-compass-sonar-public/assets/compass-rotation.json', import.meta.url);
  let copy; try { copy = JSON.parse(readFileSync(compassCopy, 'utf8')); } catch { return; } // dépôt Compass absent : on ne peut pas comparer
  assert.deepEqual(copy, rotation);
});

process.exit(failures ? 1 : 0);
