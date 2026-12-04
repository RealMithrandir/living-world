// node --test tools/check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, load } from './check.mjs';

const ok = { name: 'Testville', place: 'Region, Country', country: 'IE', lat: 52.1, lon: -9.7, status: 'live', url: 'https://example.org', repo: 'https://example.org/code', maintainers: [{ github: 'someone' }], added: '2026-12-04' };
const bad = (change) => problems('testville', { ...ok, ...change });

test('a complete record passes', () => assert.deepEqual(problems('testville', ok), []));
test('every city in the repository passes', () => assert.deepEqual(load().errors, []));
test('the template is skipped and would not pass as it stands', () => assert.ok(!load().cities.some((c) => c.id.startsWith('_'))));
test('a live city needs a site', () => assert.equal(bad({ url: undefined }).length, 1));
test('a wanted city needs no code or people', () => assert.deepEqual(problems('x', { name: 'X', place: 'Y, Z', country: 'FR', lat: 48.85, lon: 2.35, status: 'wanted', added: '2026-12-04' }), []));
test('a wanted city cannot carry a site', () => assert.ok(bad({ status: 'wanted' }).length > 0));
test('only https addresses', () => { for (const url of ['http://example.org', 'javascript:alert(1)', 'https://user:pw@example.org', 'https://localhost']) assert.equal(bad({ url }).length, 1, url); });
test('markup is refused in text', () => assert.equal(bad({ summary: 'a <b>bold</b> claim' }).length, 1));
test('unknown fields are refused', () => assert.equal(bad({ extra: 1 }).length, 1));
test('coordinates are checked', () => { assert.equal(bad({ lat: 123 }).length, 1); assert.equal(bad({ lon: '2.3' }).length, 1); assert.ok(bad({ lat: 0, lon: 0 }).length > 0); });
test('a handle is a handle', () => { assert.equal(bad({ maintainers: [{ github: '@someone' }] }).length, 1); assert.equal(bad({ maintainers: [{}] }).length, 1); assert.ok(bad({ maintainers: [] }).length > 0); });
test('file names are ids', () => { assert.equal(problems('New York', ok).length, 1); assert.deepEqual(problems('new-york', ok), []); });
test('images are a file here or an https address', () => { assert.deepEqual(bad({ image: 'https://example.org/a.jpg' }), []); assert.equal(bad({ image: '../secret.png' }).length, 1); assert.equal(bad({ image: 'images/not-there.jpg' }).length, 1); });
