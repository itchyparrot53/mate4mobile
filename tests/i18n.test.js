'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'public', 'locales');
const read = file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
const english = read('en.json');
const placeholders = text => (String(text).match(/\{\w+\}/g) || []).sort();

test('every supported language has a catalogue', () => {
  const {codes} = require('../public/languages');
  for (const code of codes) {
    if (code === 'en') continue;
    assert.ok(fs.existsSync(path.join(dir, `${code}.json`)), `missing ${code}.json`);
  }
});

test('catalogues have exactly the English keys, translated and non-empty', () => {
  const files = fs.readdirSync(dir).filter(name => name.endsWith('.json') && name !== 'en.json');
  for (const file of files) {
    const catalog = read(file);
    const keys = Object.keys(catalog);
    assert.deepEqual(keys.sort(), Object.keys(english).sort(), `${file} key set differs`);
    for (const [key, value] of Object.entries(catalog)) {
      assert.equal(typeof value, 'string', `${file}:${key} must be a string`);
      assert.ok(value.trim().length > 0, `${file}:${key} is empty`);
      assert.deepEqual(placeholders(value), placeholders(english[key]), `${file}:${key} placeholder mismatch`);
      if (english[key].includes('<br>')) assert.ok(value.includes('<br>'), `${file}:${key} dropped <br>`);
      if (english[key].includes('Mate4Mobile')) assert.ok(value.includes('Mate4Mobile'), `${file}:${key} changed the brand name`);
    }
  }
});

test('catalogues do not silently copy English for common words', () => {
  // A few high-traffic keys must actually be translated; this catches a
  // catalogue that was committed as a copy of en.json.
  const files = fs.readdirSync(dir).filter(name => name.endsWith('.json') && name !== 'en.json');
  for (const file of files) {
    const catalog = read(file);
    const same = ['nav.vehicle', 'settings.language', 'now.today'].filter(key => catalog[key] === english[key]);
    assert.deepEqual(same, [], `${file} looks untranslated: ${same.join(', ')}`);
  }
});
