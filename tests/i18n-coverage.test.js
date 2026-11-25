'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const appearance = fs.readFileSync(path.join(root, 'public/appearance.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const english = JSON.parse(fs.readFileSync(path.join(root, 'public/locales/en.json'), 'utf8'));
const unescape = s => s.replace(/\\'/g, "'");

test('every t() key used by the UI exists in the English catalogue', () => {
  const missing = new Set();
  for (const m of app.matchAll(/\bt\(\s*'([\w.]+)'/g)) if (!(m[1] in english)) missing.add(m[1]);
  for (const m of appearance.matchAll(/\bt\(\s*'([\w.]+)'/g)) if (!(m[1] in english)) missing.add(m[1]);
  for (const m of html.matchAll(/data-i18n(?:-html)?="([\w.]+)"/g)) if (!(m[1] in english)) missing.add(m[1]);
  for (const m of html.matchAll(/data-i18n-attr="[^:"]+:([\w.]+)"/g)) if (!(m[1] in english)) missing.add(m[1]);
  assert.deepEqual([...missing].sort(), [], 'keys used but not catalogued');
});

test('every label routed through the phrase layer is catalogued', () => {
  const phrases = new Set();
  for (const m of app.matchAll(/\bp\(\s*'((?:[^'\\]|\\.)*)'/g)) phrases.add(unescape(m[1]));
  for (const m of app.matchAll(/metric\(\s*'((?:[^'\\]|\\.)*)'/g)) phrases.add(unescape(m[1]));
  for (const m of app.matchAll(/metric\(\s*[^,()]*\?\s*'((?:[^'\\]|\\.)*)'\s*:\s*'((?:[^'\\]|\\.)*)'/g)) {
    phrases.add(unescape(m[1])); phrases.add(unescape(m[2]));
  }
  for (const call of app.matchAll(/rows\((\[[\s\S]*?\]\))/g)) {
    for (const pair of call[1].matchAll(/\[\s*'((?:[^'\\]|\\.)*)'\s*,/g)) phrases.add(unescape(pair[1]));
  }
  for (const m of app.matchAll(/empty\(\s*'[^']*'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'/g)) {
    phrases.add(unescape(m[1])); phrases.add(unescape(m[2]));
  }
  for (const m of app.matchAll(/disclosure\(\s*'((?:[^'\\]|\\.)*)'/g)) phrases.add(unescape(m[1]));
  const missing = [...phrases].filter(phrase => !(`phrase:${phrase}` in english)).sort();
  assert.deepEqual(missing, [], 'labels shown without a translation entry');
});

test('catalogued phrases are strings and their English value matches the key', () => {
  for (const [key, value] of Object.entries(english)) {
    if (!key.startsWith('phrase:')) continue;
    assert.equal(value, key.slice('phrase:'.length), `${key} changed its English source`);
  }
});
