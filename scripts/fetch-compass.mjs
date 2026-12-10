// ============================================================================
// fetch-compass.mjs — copie dans le dépôt les données du « critère de la
// semaine » depuis Vesper Compass. Lancé à la main (comme fetch-fonts.mjs) :
//   node scripts/fetch-compass.mjs
// Le site n'appelle jamais GitHub à l'exécution (zéro ressource tierce) :
// tout est copié ici, au build.
//
// Écrit :
//   assets/data/compass-critere.json  — critères (sans le 4.1.1), libellés des
//                                       publics, et l'ordre de rotation
//   src/compass-rotation.json         — ordre mélangé, créé UNE SEULE fois
//                                       puis jamais régénéré (garantit
//                                       l'absence de doublon). Si le fichier
//                                       existe déjà, il est réutilisé tel quel.
// ============================================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://raw.githubusercontent.com/VesperLab-A11Y/Vesper-Compass/main';
const OBSOLETE = new Set(['4.1.1']); // obsolète en WCAG 2.2 : jamais tiré

async function get(path) {
  const res = await fetch(`${BASE}/${path}`);
  if (!res.ok) throw new Error(`${path} : HTTP ${res.status}`);
  return res.json();
}

const [all, fr, en] = await Promise.all([get('assets/wcag22-public.json'), get('i18n/fr.json'), get('i18n/en.json')]);

// On ne garde que ce dont la carte a besoin.
const criteria = {};
for (const c of all) {
  if (OBSOLETE.has(c.id)) continue;
  criteria[c.id] = {
    name: { fr: c.name_fr, en: c.name },
    level: c.level,
    description: c.description,
    plain: c.plain,
    tags: c.disability_tags || [],
  };
}
const ids = Object.keys(criteria);

// Rotation : mélange (Fisher-Yates) fait une seule fois, puis versionné.
const rotationPath = join(ROOT, 'src/compass-rotation.json');
let rotation;
if (existsSync(rotationPath)) {
  rotation = JSON.parse(readFileSync(rotationPath, 'utf8'));
  const missing = ids.filter((id) => !rotation.includes(id));
  const unknown = rotation.filter((id) => !criteria[id]);
  if (missing.length || unknown.length) {
    console.warn(`⚠ Rotation existante conservée, mais elle ne correspond plus aux données (manquants : ${missing.join(', ') || 'aucun'} ; inconnus : ${unknown.join(', ') || 'aucun'}). À traiter à la main : ne pas régénérer l'ordre.`);
  }
} else {
  rotation = [...ids];
  for (let i = rotation.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [rotation[i], rotation[j]] = [rotation[j], rotation[i]];
  }
  writeFileSync(rotationPath, JSON.stringify(rotation, null, 2) + '\n', 'utf8');
  console.log(`✓ src/compass-rotation.json créé (${rotation.length} critères). Ne pas le régénérer.`);
}

mkdirSync(join(ROOT, 'assets/data'), { recursive: true });
const out = { tagLabels: { fr: fr.disabilityTags, en: en.disabilityTags }, rotation, criteria };
writeFileSync(join(ROOT, 'assets/data/compass-critere.json'), JSON.stringify(out) + '\n', 'utf8');
console.log(`✓ assets/data/compass-critere.json écrit (${ids.length} critères).`);
