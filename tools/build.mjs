// Build what gets published: dist/cities.json (the list, for anything that wants to read it) and a plain page that shows it.
//   node tools/build.mjs
import { mkdirSync, writeFileSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { load, ROOT } from './check.mjs';

const { cities, errors } = load();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const out = join(ROOT, 'dist');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
if (existsSync(join(ROOT, 'images'))) cpSync(join(ROOT, 'images'), join(out, 'images'), { recursive: true, filter: (f) => !f.endsWith('.gitkeep') });

// Field names and meanings in cities.json only change with a new "version".
writeFileSync(join(out, 'cities.json'), JSON.stringify({ version: 1, updated: new Date().toISOString(), cities }, null, 1) + '\n');

const e = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const who = (c) => (c.maintainers ?? []).map((m) => {
  const label = e(m.name ?? m.github), to = m.url ?? (m.github ? `https://github.com/${m.github}` : null);
  return to ? `<a href="${e(to)}" rel="noopener">${label}</a>` : label;
}).join(', ');
const card = (c) => `<li>
<h3>${c.url ? `<a href="${e(c.url)}" rel="noopener">${e(c.name)}</a>` : e(c.name)}</h3>
<p class="where">${e(c.place)}</p>
${c.summary ? `<p>${e(c.summary)}</p>` : ''}
<p class="meta">${[c.repo ? `<a href="${e(c.repo)}" rel="noopener">code</a>` : '', who(c) ? `by ${who(c)}` : ''].filter(Boolean).join(' · ')}</p>
</li>`;
const section = (status, title, note) => {
  const l = cities.filter((c) => c.status === status);
  return l.length ? `<section><h2>${title} <span>${l.length}</span></h2><p class="note">${note}</p><ul>${l.map(card).join('\n')}</ul></section>` : '';
};
const REPO = 'https://github.com/RealMithrandir/living-world';

writeFileSync(join(out, 'index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Living World</title>
<meta name="description" content="Live miniatures of real places, built by different people from the same open code.">
<style>
:root{color-scheme:dark;--bg:#0b0f14;--ink:#e8e6e1;--dim:#9aa3ad;--line:#1e2731;--warm:#f2b866}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:56px 22px 72px}
h1{font:500 40px/1.1 Georgia,"Times New Roman",serif;margin:0 0 10px}
.lead{color:var(--dim);margin:0 0 40px;max-width:56ch}
h2{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--warm);margin:36px 0 2px}
h2 span{color:var(--dim);font-weight:400;margin-left:6px}
.note{color:var(--dim);font-size:14px;margin:0 0 6px}
ul{list-style:none;margin:0;padding:0}
li{border-top:1px solid var(--line);padding:16px 0}
h3{font:500 22px/1.2 Georgia,"Times New Roman",serif;margin:0}
p{margin:6px 0 0}
.where,.meta{color:var(--dim);font-size:14px}
a{color:inherit;text-decoration-color:var(--warm);text-underline-offset:3px}
a:hover{color:var(--warm)}
footer{margin-top:48px;border-top:1px solid var(--line);padding-top:18px;color:var(--dim);font-size:14px}
</style>
<main>
<h1>Living World</h1>
<p class="lead">Live miniatures of real places, built by different people from the same open code. A globe is on the way. Until then, here is the list.</p>
${section('live', 'Live', 'Open to visit now.')}
${section('building', 'Being built', 'There is code, and no public site yet.')}
${section('wanted', 'Wanted', 'Someone asked for it. Nobody has started.')}
<footer>
<p><a href="${REPO}#add-a-city">Add a city or ask for one</a> · <a href="cities.json">cities.json</a> · <a href="${REPO}">about this list</a></p>
<p>Each city is an independent project, run by the people named beside it.</p>
</footer>
</main>
</html>
`);
console.log(`dist/ written: ${cities.length} cities`);
