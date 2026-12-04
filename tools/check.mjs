// Read and validate every city in cities/.   node tools/check.mjs
// Each city is one file, cities/<id>.json. The rules are here and nowhere else; README.md describes them in words.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const STATUSES = ['wanted', 'building', 'live'];
const KEYS = ['name', 'place', 'country', 'lat', 'lon', 'status', 'url', 'repo', 'maintainers', 'summary', 'image', 'added'];
const PERSON_KEYS = ['name', 'github', 'url'];
const IMAGE_MAX = 500 * 1024;

const text = (v, max) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= max && !/[<>\u0000-\u001f]/.test(v);
const web = (v) => {
  if (typeof v !== 'string' || v.length > 300) return false;
  try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.'); } catch { return false; }
};

/** The problems with one city record, as sentences. Empty when it is fine. */
export function problems(id, c) {
  const p = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 40) p.push('the file name must be lowercase letters, digits and hyphens, like "new-york.json"');
  if (!c || typeof c !== 'object' || Array.isArray(c)) return [...p, 'the file must hold one JSON object'];
  for (const k of Object.keys(c)) if (!KEYS.includes(k)) p.push(`unknown field "${k}"`);
  if (!text(c.name, 60)) p.push('"name" is required: the place as people call it, up to 60 characters');
  if (!text(c.place, 80)) p.push('"place" is required: region and country, like "Massachusetts, United States"');
  if (typeof c.country !== 'string' || !/^[A-Z]{2}$/.test(c.country)) p.push('"country" is required: the two-letter ISO code in capitals, like "US" or "IE"');
  if (typeof c.lat !== 'number' || !(c.lat >= -90 && c.lat <= 90)) p.push('"lat" must be a number from -90 to 90');
  if (typeof c.lon !== 'number' || !(c.lon >= -180 && c.lon <= 180)) p.push('"lon" must be a number from -180 to 180');
  if (c.lat === 0 && c.lon === 0) p.push('"lat" and "lon" are still the template values');
  if (!STATUSES.includes(c.status)) p.push(`"status" must be one of: ${STATUSES.join(', ')}`);
  if (c.url !== undefined && !web(c.url)) p.push('"url" must be an https address');
  if (c.repo !== undefined && !web(c.repo)) p.push('"repo" must be an https address');
  if (c.status === 'live' && c.url === undefined) p.push('a live city needs "url", the public site');
  if ((c.status === 'live' || c.status === 'building') && c.repo === undefined) p.push('a city that is being built or is live needs "repo", where its code is');
  if (c.status === 'wanted' && (c.url !== undefined || c.repo !== undefined)) p.push('a wanted city has no "url" or "repo" yet; use "building" once there is code');
  if (c.maintainers !== undefined) {
    if (!Array.isArray(c.maintainers) || c.maintainers.length > 8) p.push('"maintainers" must be a list of up to 8 people');
    else c.maintainers.forEach((m, i) => {
      const at = `maintainer ${i + 1}`;
      if (!m || typeof m !== 'object' || Array.isArray(m)) return p.push(`${at} must be an object`);
      for (const k of Object.keys(m)) if (!PERSON_KEYS.includes(k)) p.push(`${at}: unknown field "${k}"`);
      if (m.name === undefined && m.github === undefined) p.push(`${at} needs a "name" or a "github" handle`);
      if (m.name !== undefined && !text(m.name, 60)) p.push(`${at}: "name" must be plain text up to 60 characters`);
      if (m.github !== undefined && (typeof m.github !== 'string' || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(m.github))) p.push(`${at}: "github" is the handle alone, without @ or a link`);
      if (m.url !== undefined && !web(m.url)) p.push(`${at}: "url" must be an https address`);
    });
  }
  if ((c.status === 'live' || c.status === 'building') && !(Array.isArray(c.maintainers) && c.maintainers.length)) p.push('a city that is being built or is live needs at least one maintainer');
  if (c.summary !== undefined && !text(c.summary, 200)) p.push('"summary" must be plain text up to 200 characters');
  if (c.image !== undefined) {
    if (typeof c.image === 'string' && /^images\/[a-z0-9-]+\.(jpg|png|webp)$/.test(c.image)) {
      const f = join(ROOT, c.image);
      if (!existsSync(f)) p.push(`"image" points at ${c.image}, which is not in the repository`);
      else if (statSync(f).size > IMAGE_MAX) p.push(`${c.image} is over 500 KB; a 1280 pixel wide JPEG is plenty`);
    } else if (!web(c.image)) p.push('"image" must be an https address or a file here, like "images/new-york.jpg"');
  }
  if (typeof c.added !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.added) || Number.isNaN(Date.parse(c.added))) p.push('"added" is required: the date the city joined the list, as YYYY-MM-DD');
  return p;
}

/** Every city, sorted by name, with the problems found. Files starting with "_" are skipped. */
export function load() {
  const cities = [], errors = [], seen = new Map();
  for (const f of readdirSync(join(ROOT, 'cities')).sort()) {
    if (f.startsWith('_') || f.startsWith('.')) continue;
    const at = `cities/${f}`;
    if (!f.endsWith('.json')) { errors.push(`${at}: only .json files belong in cities/`); continue; }
    const id = f.slice(0, -5);
    let c;
    try { c = JSON.parse(readFileSync(join(ROOT, 'cities', f), 'utf8')); } catch (e) { errors.push(`${at}: not valid JSON (${e.message})`); continue; }
    const p = problems(id, c);
    for (const m of p) errors.push(`${at}: ${m}`);
    if (p.length) continue;
    for (const k of ['url', 'repo']) {
      if (c[k] === undefined) continue;
      const key = k + ' ' + c[k].replace(/\/+$/, '').toLowerCase();
      if (seen.has(key)) errors.push(`${at}: the same "${k}" is already listed in ${seen.get(key)}`); else seen.set(key, at);
    }
    cities.push({ id, ...c });
  }
  cities.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return { cities, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { cities, errors } = load();
  if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'}. The fields are described in README.md.`); process.exit(1); }
  const n = (s) => cities.filter((c) => c.status === s).length;
  console.log(`${cities.length} cities are fine: ${n('live')} live, ${n('building')} being built, ${n('wanted')} wanted.`);
}
