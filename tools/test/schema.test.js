import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateAppero } from '../lib/schema.js';
import { loadCategories } from '../lib/categories.js';
import { SCHEMA_PATH, ROOT } from '../lib/paths.js';
import { starterAppero } from './helpers.js';

const schema = JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));

test('schema category enums stay in sync with kit/categories.json', () => {
  const c = loadCategories();
  assert.deepEqual(schema.properties.category.enum, c.topLevel);
  assert.deepEqual(schema.properties.secondaryCategory.enum, c.topLevel);
  assert.deepEqual(schema.properties.gameGenre.enum, c.gameGenres);
});

test('the example in the developer guide validates', () => {
  const guide = readFileSync(`${ROOT}/docs/kit/APPERO.md`, 'utf8');
  const block = guide.match(/## 6\. `appero\.json`\s+```json\n([\s\S]*?)```/)[1];
  assert.deepEqual(validateAppero(JSON.parse(block)), []);
});

test('starter appero.json validates; typical mistakes do not', () => {
  const ok = JSON.parse(starterAppero());
  assert.deepEqual(validateAppero(ok), []);
  const bad = (patch) => validateAppero({ ...ok, ...patch }).length > 0;
  assert.ok(bad({ url: 'http://x.example/' }));
  assert.ok(bad({ category: 'social' })); // the id is social-networking
  assert.ok(bad({ gameGenre: 'puzzle' })); // genre needs category games
  assert.ok(bad({ subtitle: { it: 'solo italiano' } }));
  assert.ok(bad({ description: { it: '../x.md', en: 'ok.md' } }));
  assert.ok(bad({ description: { it: '/abs.md', en: 'ok.md' } }));
  assert.ok(bad({ languages: [] }));
  assert.ok(bad({ extra: true }));
  assert.ok(!bad({ category: 'games', gameGenre: 'puzzle' }));
  const { privacyPolicy, ...noPrivacy } = ok;
  assert.ok(validateAppero(noPrivacy).length > 0);
});
