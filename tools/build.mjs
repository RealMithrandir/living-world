// Build what gets published: dist/cities.json (the list, for anything that wants to read it) and the globe that shows it.
//   node tools/build.mjs
import { mkdirSync, writeFileSync, readFileSync, rmSync, cpSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { load, ROOT } from './check.mjs';

const { cities, errors } = load();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const out = join(ROOT, 'dist'), SITE = 'https://world.pja.fyi', REPO = 'https://github.com/RealMithrandir/living-world', ADD = REPO + '#add-a-city';
// what the page is, in one sentence: the subhead, the description for search and link previews, and the picture's caption
// where a new city begins: the code to fork, its guide to building another place, and where to ask
const ENGINE = 'https://github.com/RealMithrandir/living-boston', GUIDE = ENGINE + '/blob/main/docs/NEW_CITY.md', TALK = ENGINE + '/discussions';
const WHAT = 'Live miniatures of real places, built by different people from open data.';
// who keeps the globe, and the one email signup on the page: a plain form, posted in a new tab so the globe stays
const BY = { name: 'Philip Anderson', url: 'https://pja.fyi' };
const NEWS = { action: 'https://buttondown.com/api/emails/embed-subscribe/pja', tag: 'living-world', label: "My newsletter: new places on the globe and what I'm building next.", note: 'Every few weeks. Unsubscribe any time.', credit: ['Powered by Buttondown', 'https://buttondown.com/refer/pja'] };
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

// Each place is written once. Under its name are its region and projects in words: hidden while the globe runs, which shows
// them on a card, and shown by the no-script styles below. So the page read as plain text holds one list, not two.
const who = (j) => (j.maintainers ?? []).map((m) => { const label = e(m.name ?? m.github), to = m.url ?? (m.github ? `https://github.com/${m.github}` : null); return to ? `<a href="${e(to)}">${label}</a>` : label; }).join(', ');
const stop = (s) => (/[.!?]$/.test(s) ? s : s + '.');
const words = (j) => `<p>${j.url ? `<a href="${e(j.url)}">${e(j.title)}</a>` : e(j.title)}${j.kind === 'related' ? ', a related project' : ''}${j.status === 'building' ? ', being built' : ''}.${j.summary ? ` ${e(stop(j.summary))}` : ''}${who(j) ? ` By ${who(j)}.` : ''}${j.repo ? ` <a href="${e(j.repo)}">Code</a>.` : ''}</p>`;
const row = (c) => `<li><a href="#${e(c.id)}" data-id="${e(c.id)}" class="l-${look(c)}"><i class="d"></i><span class="n">${e(c.name)} <span class="c">${e(c.country)}</span></span>${c.tz ? `<span class="t" data-tz="${e(c.tz)}"></span>` : ''}</a><div class="about"><p>${e(c.place)}</p>${c.projects.map(words).join('')}${c.status === 'wanted' ? '<p>Nobody has started this one. <a href="#start">Start this city</a></p>' : ''}</div></li>`;
const group = (status, title) => { const l = cities.filter((c) => c.status === status); return l.length ? `<h2>${title} <span>${l.length}</span></h2><ul>${l.map(row).join('')}</ul>` : ''; };

const data = JSON.stringify({ cities }).replace(/</g, '\\u003c');
const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Living World', description: WHAT, url: SITE + '/', author: { '@type': 'Person', name: BY.name, url: BY.url } }).replace(/</g, '\\u003c');
const shot = existsSync(join(out, 'img/social.jpg'));
// the same family as Living Boston's icon: its dark square, its sea blue and its gold
const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2317202a'/%3E%3Ccircle cx='16' cy='16' r='9.5' fill='none' stroke='%235d93a6' stroke-width='2'/%3E%3Ccircle cx='12.5' cy='12.5' r='3' fill='%23e9c98c'/%3E%3C/svg%3E";

writeFileSync(join(out, 'index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Living World</title>
<meta name="description" content="${e(WHAT)}">
<link rel="canonical" href="${SITE}/">
<meta name="author" content="${e(BY.name)}">
<meta property="og:site_name" content="Living World">
<meta property="og:title" content="Living World">
<meta property="og:description" content="${e(WHAT)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}/">
${shot ? `<meta property="og:image" content="${SITE}/img/social.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A globe at night with points of light on the places people have built">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/img/social.jpg">
<meta name="twitter:image:alt" content="A globe at night with points of light on the places people have built">` : '<meta name="twitter:card" content="summary">'}
<meta name="twitter:title" content="Living World">
<meta name="twitter:description" content="${e(WHAT)}">
<script type="application/ld+json">${ld}</script>
<meta name="theme-color" content="#04060a">
<link rel="icon" href="${icon}">
<link rel="preload" href="${v('fonts/newsreader-latin-500-normal.woff2').split('?')[0]}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${v('style.css')}">
<noscript><link rel="stylesheet" href="${v('plain.css')}"></noscript>
<header class="mast">
<h1>Living World</h1>
<p class="lede">${e(WHAT)}</p>
<p class="now" id="now"></p>
<p class="cta"><a class="go" href="#start">Start a city</a> <a class="alt" href="${ADD}" rel="noopener">List a city</a></p>
</header>
<section id="start" aria-labelledby="start-h" hidden>
<a class="x" href="#" aria-label="Close">×</a>
<p class="kick">Build your own</p>
<h2 id="start-h" tabindex="-1">Start a city</h2>
<p>Most places here run on Living Boston's code with their own data. Three steps:</p>
<ol class="steps" role="list">
<li><h3>Fork Living Boston</h3><p>It is the open code these cities are built from.</p><p class="acts"><a class="go" href="${ENGINE}" rel="noopener">Fork Living Boston</a></p></li>
<li><h3>Swap in your city's data</h3><p>A city is just a folder of data. The <a href="${GUIDE}" rel="noopener">notes on building other cities</a> take you from coordinates to your own streets.</p></li>
<li><h3>List it on the globe</h3><p><a href="${ADD}" rel="noopener">Add your city to the list</a> and it appears here. You can list it while it is still being built.</p></li>
</ol>
<p class="ask">Questions? Ask in the <a href="${TALK}" rel="noopener">Living Boston discussions</a>.</p>
</section>
<canvas id="globe" aria-hidden="true" data-day2="${v('img/earth-day-2k.jpg')}" data-night2="${v('img/earth-night-2k.jpg')}" data-day4="${v('img/earth-day-4k.jpg')}" data-night4="${v('img/earth-night-4k.jpg')}"></canvas>
<div id="pins"></div>
<nav id="places" aria-label="Places">
${group('live', 'Live')}
${group('building', 'Being built')}
${group('wanted', 'Wanted')}
<ul class="key"><li><i class="d" style="background:var(--acc)"></i>living city</li><li><i class="d" style="background:var(--cool)"></i>related project</li><li><i class="d" style="background:none;border:1.5px solid var(--acc)"></i>being built</li><li><i class="d" style="background:none;border:1.5px solid #dfe8f5b3"></i>wanted</li></ul>
<div class="who">
<p>Living World is by <a href="${e(BY.url)}" rel="author">${e(BY.name)}</a>. Each place is by the people named on it.</p>
<form action="${e(NEWS.action)}" method="post" target="_blank">
<label for="bd-email">${e(NEWS.label)}</label>
<div><input type="email" name="email" id="bd-email" autocomplete="email" required>
<input type="hidden" name="tag" value="${e(NEWS.tag)}">
<input type="submit" value="Subscribe"></div>
</form>
<p class="small">${e(NEWS.note)} <a href="${e(NEWS.credit[1])}" rel="noopener">${e(NEWS.credit[0])}</a></p>
</div>
</nav>
<aside id="card" aria-label="Place" aria-live="polite" hidden></aside>
<div id="cap" hidden></div>
<footer class="foot">
<button id="b-list" type="button">${cities.length} places</button>
<button id="b-amb" type="button" title="A slow tour of the live places (M)">Ambient</button>
<a class="more" href="cities.json">Data</a>
<a class="more" href="${REPO}" rel="noopener">About</a>
<a class="by" href="${e(BY.url)}" rel="author">by ${e(BY.name)}</a>
</footer>
<p class="credit">Earth imagery: NASA Blue Marble and Black Marble</p>
<script type="application/json" id="data">${data}</script>
<script type="module" src="${v('globe.js')}"></script>
</html>
`);
console.log(`dist/ written: ${cities.length} places (${n('live')} live, ${n('building')} being built, ${n('wanted')} wanted)`);
