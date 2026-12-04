// Build what gets published: dist/cities.json (the list, for anything that wants to read it) and the globe that shows it.
//   node tools/build.mjs
import { mkdirSync, writeFileSync, readFileSync, rmSync, cpSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { load, ROOT } from './check.mjs';

const { cities, errors } = load();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const out = join(ROOT, 'dist'), REPO = 'https://github.com/RealMithrandir/living-world', ADD = REPO + '#add-a-city';
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(join(ROOT, 'site'), out, { recursive: true });
if (existsSync(join(ROOT, 'images'))) cpSync(join(ROOT, 'images'), join(out, 'images'), { recursive: true, filter: (f) => !f.endsWith('.gitkeep') });

// Field names and meanings in cities.json only change with a new "version".
writeFileSync(join(out, 'cities.json'), JSON.stringify({ version: 2, updated: new Date().toISOString(), cities }, null, 1) + '\n');

const e = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// a file's address carries a few characters of its contents, so a changed file is never served from an old cache
const v = (f) => `${f}?${createHash('sha256').update(readFileSync(join(out, f))).digest('hex').slice(0, 8)}`;
const look = (c) => (c.status === 'wanted' ? 'wanted' : c.status === 'building' ? 'building' : c.projects.some((j) => j.kind === 'living') ? 'living' : 'related');
const n = (s) => cities.filter((c) => c.status === s).length;

const row = (c) => `<li><a href="#${e(c.id)}" data-id="${e(c.id)}" class="l-${look(c)}"><i class="d"></i><span class="n">${e(c.name)} <span class="c">${e(c.country)}</span></span>${c.tz ? `<span class="t" data-tz="${e(c.tz)}"></span>` : ''}</a></li>`;
const group = (status, title) => { const l = cities.filter((c) => c.status === status); return l.length ? `<h2>${title} <span>${l.length}</span></h2><ul>${l.map(row).join('')}</ul>` : ''; };

// the same list in words, for readers without scripts
const who = (j) => (j.maintainers ?? []).map((m) => { const label = e(m.name ?? m.github), to = m.url ?? (m.github ? `https://github.com/${m.github}` : null); return to ? `<a href="${e(to)}">${label}</a>` : label; }).join(', ');
const plainProject = (j) => `<p>${j.url ? `<a href="${e(j.url)}">${e(j.title)}</a>` : e(j.title)}${j.kind === 'related' ? ' (related)' : ''}${j.status === 'building' ? ' (being built)' : ''}${j.summary ? `: ${e(j.summary)}` : ''}${j.repo ? ` <a href="${e(j.repo)}">Code</a>` : ''}${who(j) ? ` by ${who(j)}` : ''}</p>`;
const plain = (status, title) => { const l = cities.filter((c) => c.status === status); return l.length ? `<h2>${title}</h2>${l.map((c) => `<h3>${e(c.name)} <small>${e(c.place)}</small></h3>${c.projects.map(plainProject).join('')}`).join('')}` : ''; };

const data = JSON.stringify({ add: ADD, cities }).replace(/</g, '\\u003c');
const desc = 'A globe of live miniatures of real places, built by different people from open data. The daylight on it is where the sun is now.';

writeFileSync(join(out, 'index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Living World</title>
<meta name="description" content="${desc}">
<meta property="og:title" content="Living World">
<meta property="og:description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="https://world.pja.fyi/">
${existsSync(join(out, 'img/social.jpg')) ? '<meta property="og:image" content="https://world.pja.fyi/img/social.jpg">\n<meta name="twitter:card" content="summary_large_image">' : ''}
<meta name="theme-color" content="#04060a">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='13' fill='%230b1626'/%3E%3Cpath d='M16 3a13 13 0 0 1 0 26a18 18 0 0 0 0-26' fill='%232b5fa8'/%3E%3Ccircle cx='12' cy='13' r='2.2' fill='%23e9c98c'/%3E%3C/svg%3E">
<link rel="preload" href="${v('fonts/newsreader-latin-500-normal.woff2').split('?')[0]}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${v('style.css')}">
<canvas id="globe" aria-hidden="true" data-day2="${v('img/earth-day-2k.jpg')}" data-night2="${v('img/earth-night-2k.jpg')}" data-day4="${v('img/earth-day-4k.jpg')}" data-night4="${v('img/earth-night-4k.jpg')}"></canvas>
<div id="pins"></div>
<header class="mast">
<h1>Living World</h1>
<p class="lede">Live miniatures of real places, built by different people from open data.</p>
<p class="now" id="now"></p>
</header>
<nav id="places" aria-label="Places">
${group('live', 'Live')}
${group('building', 'Being built')}
${group('wanted', 'Wanted')}
<ul class="key"><li><i class="d" style="background:var(--acc)"></i>living city</li><li><i class="d" style="background:var(--cool)"></i>related project</li><li><i class="d" style="background:none;border:1.5px solid var(--acc)"></i>being built</li><li><i class="d" style="background:none;border:1.5px solid #dfe8f5b3"></i>wanted</li></ul>
</nav>
<aside id="card" aria-label="Place" aria-live="polite" hidden></aside>
<div id="cap" hidden></div>
<footer class="foot">
<button id="b-list" type="button">${cities.length} places</button>
<button id="b-amb" type="button" title="A slow tour of the live places (M)">Ambient</button>
<a class="more" href="${ADD}" rel="noopener">Add a place</a>
<a class="more" href="cities.json">Data</a>
<a class="more" href="${REPO}" rel="noopener">About</a>
</footer>
<p class="credit">Earth imagery: NASA Blue Marble and Black Marble</p>
<noscript><div class="plain">${plain('live', 'Live')}${plain('building', 'Being built')}${cities.some((c) => c.status === 'wanted') ? `<h2>Wanted</h2><p>${cities.filter((c) => c.status === 'wanted').map((c) => e(c.name)).join(', ')}</p>` : ''}<p><a href="${ADD}">Add a place or ask for one</a></p></div></noscript>
<script type="application/json" id="data">${data}</script>
<script type="module" src="${v('globe.js')}"></script>
</html>
`);
console.log(`dist/ written: ${cities.length} places (${n('live')} live, ${n('building')} being built, ${n('wanted')} wanted)`);
