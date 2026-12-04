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
writeFileSync(join(out, 'cities.json'), JSON.stringify({ version: 2, updated: new Date().toISOString(), cities }, null, 1) + '\n');

const e = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const who = (j) => (j.maintainers ?? []).map((m) => {
  const label = e(m.name ?? m.github), to = m.url ?? (m.github ? `https://github.com/${m.github}` : null);
  return to ? `<a href="${e(to)}" rel="noopener">${label}</a>` : label;
}).join(', ');
const project = (j) => `<div class="project">
<h4>${j.url ? `<a href="${e(j.url)}" rel="noopener">${e(j.title)}</a>` : e(j.title)}${j.kind === 'related' ? ' <span class="tag">related</span>' : ''}${j.status === 'building' ? ' <span class="tag">being built</span>' : ''}</h4>
${j.summary ? `<p>${e(j.summary)}</p>` : ''}
<p class="meta">${[j.repo ? `<a href="${e(j.repo)}" rel="noopener">code</a>` : '', who(j) ? `by ${who(j)}` : ''].filter(Boolean).join(' · ')}</p>
</div>`;
// living projects first, then live before building
const order = (a, b) => (a.kind === 'living' ? 0 : 1) - (b.kind === 'living' ? 0 : 1) || (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1);
const card = (c) => `<li>
<h3>${e(c.name)} <span class="where">${e(c.place)}</span></h3>
${[...c.projects].sort(order).map(project).join('\n')}
</li>`;
const section = (status, title, note) => {
  const l = cities.filter((c) => c.status === status);
  if (!l.length) return '';
  const body = status === 'wanted' ? `<p class="wanted">${l.map((c) => `<span>${e(c.name)}</span>`).join(' ')}</p>` : `<ul>${l.map(card).join('\n')}</ul>`;
  return `<section><h2>${title} <span>${l.length}</span></h2><p class="note">${note}</p>${body}</section>`;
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
h3 .where{font:14px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;margin-left:8px}
.project{margin-top:12px}
h4{font-size:16px;font-weight:600;margin:0}
.tag{font-size:11px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--dim);border:1px solid var(--line);border-radius:3px;padding:1px 6px;margin-left:6px;vertical-align:1px}
p{margin:4px 0 0}
.where,.meta{color:var(--dim);font-size:14px}
.wanted{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.wanted span{border:1px solid var(--line);border-radius:999px;padding:3px 12px;font-size:14px}
a{color:inherit;text-decoration-color:var(--warm);text-underline-offset:3px}
a:hover{color:var(--warm)}
footer{margin-top:48px;border-top:1px solid var(--line);padding-top:18px;color:var(--dim);font-size:14px}
</style>
<main>
<h1>Living World</h1>
<p class="lead">Live miniatures of real places, built by different people, most of them from the same open code. A globe is on the way. Until then, here is the list.</p>
${section('live', 'Live', 'Something here is open to visit now.')}
${section('building', 'Being built', 'There is code, and no public site yet.')}
${section('wanted', 'Wanted', 'Someone asked for it. Nobody has started, so it is yours to take.')}
<footer>
<p><a href="${REPO}#add-a-city">Add a city or ask for one</a> · <a href="cities.json">cities.json</a> · <a href="${REPO}">about this list</a></p>
<p>Every project is independent and run by the people named beside it. Those marked related were made separately and are listed because they show the same place in a similar spirit.</p>
</footer>
</main>
</html>
`);
console.log(`dist/ written: ${cities.length} places`);
