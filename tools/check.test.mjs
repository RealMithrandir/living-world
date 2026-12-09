// node --test tools/check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { problems, load, standing, ENGINE } from './check.mjs';

const proj = { title: 'Living Testville', kind: 'living', status: 'live', url: 'https://example.org', repo: 'https://example.org/code', maintainers: [{ github: 'someone' }], added: '2026-12-04' };
const place = { name: 'Testville', place: 'Region, Country', country: 'IE', lat: 52.1, lon: -9.7, added: '2026-12-04' };
const bad = (change) => problems('testville', { ...place, ...change });
const badP = (change) => problems('testville', { ...place, projects: [{ ...proj, ...change }] });

test('a place with one complete project passes', () => assert.deepEqual(badP({}), []));
test('every place in the repository passes', () => assert.deepEqual(load().errors, []));
test('the template is skipped', () => assert.ok(!load().cities.some((c) => c.id.startsWith('_'))));
test('a place with no projects is a wanted one', () => { assert.deepEqual(bad({}), []); assert.equal(standing(place), 'wanted'); });
test('a place is live once any project is', () => {
  assert.equal(standing({ projects: [{ status: 'building' }] }), 'building');
  assert.equal(standing({ projects: [{ status: 'building' }, { status: 'live' }] }), 'live');
});
test('a place can hold several projects', () => assert.deepEqual(problems('testville', { ...place, projects: [proj, { title: 'Another view', kind: 'related', status: 'live', url: 'https://example.net', added: '2026-12-04' }] }), []));
test('a live project needs a site', () => assert.equal(badP({ url: undefined }).length, 1));
test('a project being built needs its code', () => assert.equal(badP({ status: 'building', repo: undefined }).length, 1));
test('a living project needs a maintainer, a related one does not', () => { assert.equal(badP({ maintainers: undefined }).length, 1); assert.deepEqual(badP({ kind: 'related', maintainers: undefined }), []); });
test('only the two kinds', () => assert.equal(badP({ kind: 'fork' }).length, 1));
test('only https addresses', () => { for (const url of ['http://example.org', 'javascript:alert(1)', 'https://user:pw@example.org', 'https://localhost']) assert.equal(badP({ url }).length, 1, url); });
test('markup is refused in text', () => { assert.equal(badP({ summary: 'a <b>bold</b> claim' }).length, 1); assert.equal(bad({ name: '<i>X</i>' }).length, 1); });
test('unknown fields are refused', () => { assert.equal(bad({ extra: 1 }).length, 1); assert.equal(badP({ extra: 1 }).length, 1); });
test('coordinates are checked', () => { assert.equal(bad({ lat: 123 }).length, 1); assert.equal(bad({ lon: '2.3' }).length, 1); assert.ok(bad({ lat: 0, lon: 0 }).length > 0); });
test('a builder can show a name and link it to a page of their own', () => {
  assert.deepEqual(badP({ maintainers: [{ name: 'Ada Example', github: 'someone', url: 'https://example.org/ada' }] }), []);
  assert.deepEqual(badP({ maintainers: [{ name: 'Ada Example' }] }), []);
  assert.equal(badP({ maintainers: [{ name: 'Ada Example', url: 'http://example.org' }] }).length, 1);
  assert.equal(badP({ maintainers: [{ name: 'Ada <b>Example</b>' }] }).length, 1);
  assert.equal(badP({ maintainers: [{ github: 'someone', link: 'https://example.org' }] }).length, 1);
});
test('the template\'s own words are not a builder', () => {
  const t = JSON.parse(readFileSync(new URL('../cities/_template.json', import.meta.url), 'utf8')).projects[0].maintainers;
  assert.ok(badP({ maintainers: t }).length >= 1);
  assert.equal(badP({ maintainers: [{ github: 'your-handle' }] }).length, 1);
});
test('a handle is a handle', () => { assert.equal(badP({ maintainers: [{ github: '@someone' }] }).length, 1); assert.equal(badP({ maintainers: [{}] }).length, 1); });
test('time zones are real ones', () => { assert.deepEqual(bad({ tz: 'Europe/Dublin' }), []); assert.equal(bad({ tz: 'Mars/Olympus' }).length, 1); assert.equal(bad({ tz: 'EST' }).length, 1); });
test('file names are ids', () => { assert.equal(problems('New York', place).length, 1); assert.deepEqual(problems('new-york', place), []); });
test('images are a file here or an https address', () => { assert.deepEqual(badP({ image: 'https://example.org/a.jpg' }), []); assert.equal(badP({ image: '../secret.png' }).length, 1); assert.equal(badP({ image: 'images/not-there.jpg' }).length, 1); });
test('the same site cannot be listed twice', () => assert.equal(new Set(load().cities.flatMap((c) => c.projects.map((j) => j.url)).filter(Boolean)).size, load().cities.flatMap((c) => c.projects).filter((j) => j.url).length));
test('only projects being built may share the engine\'s repository', () => {
  const standIns = load().cities.flatMap((c) => c.projects).filter((j) => j.repo?.toLowerCase() === ENGINE);
  assert.ok(standIns.filter((j) => j.status === 'live').length <= 1);
});
