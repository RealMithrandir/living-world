// Read and validate every place in cities/.   node tools/check.mjs
// Each place is one file, cities/<id>.json, holding the projects made for it. A place with no projects is one somebody asked for.
// The rules are here and nowhere else; README.md describes them in words.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** living: a live 3D miniature of the place in the manner of Living Boston. related: other work on the same place's open data. */
export const KINDS = ['living', 'related'];
export const STATUSES = ['building', 'live'];
const PLACE_KEYS = ['name', 'place', 'country', 'lat', 'lon', 'tz', 'added', 'projects'];
const PROJECT_KEYS = ['title', 'kind', 'status', 'url', 'repo', 'maintainers', 'summary', 'image', 'added'];
/** name: what is shown. github: the handle, linked when there is no url. url: the person's own page, where the name links. */
const PERSON_KEYS = ['name', 'github', 'url'];
const IMAGE_MAX = 500 * 1024, PROJECTS_MAX = 12;
/** The code every living project starts from. A project still being built may name it until it has a repository of its own. */
export const ENGINE = 'https://github.com/realmithrandir/living-boston';

const text = (v, max) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= max && !/[<>\u0000-\u001f]/.test(v);
const web = (v) => {
  if (typeof v !== 'string' || v.length > 300) return false;
  try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.'); } catch { return false; }
};
const day = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
const zone = (v) => { if (typeof v !== 'string' || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/.test(v)) return false; try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; } };

function people(list, at, p) {
  if (!Array.isArray(list) || list.length > 8) return void p.push(`${at}"maintainers" must be a list of up to 8 people`);
  list.forEach((m, i) => {
    const who = `${at}maintainer ${i + 1}`;
    if (!plain(m)) return void p.push(`${who} must be an object`);
    for (const k of Object.keys(m)) if (!PERSON_KEYS.includes(k)) p.push(`${who}: unknown field "${k}"`);
    if (m.name === undefined && m.github === undefined) p.push(`${who} needs a "name" or a "github" handle`);
    if (m.name !== undefined && !text(m.name, 60)) p.push(`${who}: "name" must be plain text up to 60 characters`);
    if (m.github !== undefined && (typeof m.github !== 'string' || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(m.github))) p.push(`${who}: "github" is the handle alone, without @ or a link`);
    if (m.url !== undefined && !web(m.url)) p.push(`${who}: "url" must be an https address: your own page, where your name will link`);
    if (m.github === 'your-handle' || /^your name\b/i.test(m.name ?? '') || /^https:\/\/your\.site\b/.test(m.url ?? '')) p.push(`${who} still holds the template's words: put your own, or take the line out`);
  });
}

function project(j, n, p) {
  const at = `project ${n}: `;
  if (!plain(j)) return void p.push(`${at}must be an object`);
  for (const k of Object.keys(j)) if (!PROJECT_KEYS.includes(k)) p.push(`${at}unknown field "${k}"`);
  if (!text(j.title, 60)) p.push(`${at}"title" is required: what the project is called, up to 60 characters`);
  if (!KINDS.includes(j.kind)) p.push(`${at}"kind" must be one of: ${KINDS.join(', ')}`);
  if (!STATUSES.includes(j.status)) p.push(`${at}"status" must be one of: ${STATUSES.join(', ')}`);
  if (j.url !== undefined && !web(j.url)) p.push(`${at}"url" must be an https address`);
  if (j.repo !== undefined && !web(j.repo)) p.push(`${at}"repo" must be an https address`);
  if (j.status === 'live' && j.url === undefined) p.push(`${at}a live project needs "url", the public site`);
  if (j.status === 'building' && j.repo === undefined) p.push(`${at}a project that is being built needs "repo", where its code is`);
  if (j.maintainers !== undefined) people(j.maintainers, at, p);
  if (j.kind === 'living' && !(Array.isArray(j.maintainers) && j.maintainers.length)) p.push(`${at}a living project needs at least one maintainer`);
  if (j.summary !== undefined && !text(j.summary, 200)) p.push(`${at}"summary" must be plain text up to 200 characters`);
  if (j.image !== undefined) {
    if (typeof j.image === 'string' && /^images\/[a-z0-9-]+\.(jpg|png|webp)$/.test(j.image)) {
      const f = join(ROOT, j.image);
      if (!existsSync(f)) p.push(`${at}"image" points at ${j.image}, which is not in the repository`);
      else if (statSync(f).size > IMAGE_MAX) p.push(`${at}${j.image} is over 500 KB; a 1280 pixel wide JPEG is plenty`);
    } else if (!web(j.image)) p.push(`${at}"image" must be an https address or a file here, like "images/new-york.jpg"`);
  }
  if (!day(j.added)) p.push(`${at}"added" is required: the date the project joined the list, as YYYY-MM-DD`);
}

/** The problems with one place record, as sentences. Empty when it is fine. */
export function problems(id, c) {
  const p = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 40) p.push('the file name must be lowercase letters, digits and hyphens, like "new-york.json"');
  if (!plain(c)) return [...p, 'the file must hold one JSON object'];
  for (const k of Object.keys(c)) if (!PLACE_KEYS.includes(k)) p.push(`unknown field "${k}"`);
  if (!text(c.name, 60)) p.push('"name" is required: the place as people call it, up to 60 characters');
  if (!text(c.place, 80)) p.push('"place" is required: region and country, like "Massachusetts, United States"');
  if (typeof c.country !== 'string' || !/^[A-Z]{2}$/.test(c.country)) p.push('"country" is required: the two-letter ISO code in capitals, like "US" or "IE"');
  if (typeof c.lat !== 'number' || !(c.lat >= -90 && c.lat <= 90)) p.push('"lat" must be a number from -90 to 90');
  if (typeof c.lon !== 'number' || !(c.lon >= -180 && c.lon <= 180)) p.push('"lon" must be a number from -180 to 180');
  if (c.lat === 0 && c.lon === 0) p.push('"lat" and "lon" are still the template values');
  if (c.tz !== undefined && !zone(c.tz)) p.push('"tz" must be a time zone name, like "America/New_York" or "Europe/Dublin"');
  if (!day(c.added)) p.push('"added" is required: the date the place joined the list, as YYYY-MM-DD');
  if (c.projects !== undefined) {
    if (!Array.isArray(c.projects) || c.projects.length > PROJECTS_MAX) p.push(`"projects" must be a list of up to ${PROJECTS_MAX} projects`);
    else c.projects.forEach((j, i) => project(j, i + 1, p));
  }
  return p;
}

/** What a place shows as: live once anything there can be visited, building while there is only code, wanted with nothing yet. */
export const standing = (c) => ((c.projects ?? []).some((j) => j.status === 'live') ? 'live' : (c.projects ?? []).length ? 'building' : 'wanted');

/** Every place, sorted by name, with the problems found. Files starting with "_" are skipped. */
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
    for (const j of c.projects ?? []) for (const k of ['url', 'repo']) {
      if (j[k] === undefined) continue;
      const key = k + ' ' + j[k].replace(/\/+$/, '').toLowerCase();
      if (k === 'repo' && j.status === 'building' && key === 'repo ' + ENGINE) continue;
      if (seen.has(key)) errors.push(`${at}: the same "${k}" is already listed in ${seen.get(key)}`); else seen.set(key, at);
    }
    const { projects = [], ...rest } = c;
    cities.push({ id, ...rest, status: standing(c), projects });
  }
  cities.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return { cities, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { cities, errors } = load();
  if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'}. The fields are described in README.md.`); process.exit(1); }
  const n = (s) => cities.filter((c) => c.status === s).length;
  console.log(`${cities.length} places are fine, with ${cities.reduce((a, c) => a + c.projects.length, 0)} projects: ${n('live')} live, ${n('building')} being built, ${n('wanted')} wanted.`);
}
