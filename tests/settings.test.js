'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {SettingsStore, SettingsError, configPath, cleanChange, readStored} = require('../src/settings');

const tempDir = () => fsp.mkdtemp(path.join(os.tmpdir(), 'm4m-settings-'));

test('config path follows CONFIG_PATH and defaults below the app', () => {
  assert.equal(configPath({CONFIG_PATH: '/srv/m4m/config.json'}), path.resolve('/srv/m4m/config.json'));
  assert.ok(configPath({}).endsWith(path.join('data', 'config.json')));
});

test('appearance follows the selected car until explicitly overridden, including after reset', async () => {
  const file = path.join(await tempDir(), 'config.json');
  const store = new SettingsStore({file}).loadSync();
  const car = {model:'Y', exterior_color:'StealthGrey', vin:'7SAY00000VA000001'};
  const detected = {model:'my-refresh', paint:'PN01'};
  const manual = {model:'m3-refresh', paint:'PBSB'};
  assert.deepEqual(store.public(car).appearance, detected);
  assert.deepEqual((await store.update({language:'de'}, car)).appearance, detected);
  assert.equal(JSON.parse(await fsp.readFile(file)).appearance, null);
  await store.update({appearance:manual}, car);
  const restarted = new SettingsStore({file}).loadSync();
  assert.deepEqual(restarted.public(car).appearance, manual);
  assert.deepEqual(restarted.public(car).defaults.appearance, detected);
  assert.deepEqual((await restarted.update({appearance:null}, car)).appearance, detected);
  assert.deepEqual(new SettingsStore({file}).loadSync().public({model:'X'}).appearance,
    {model:'mx-modern', paint:'PX02'});
});

test('a missing file falls back to deployment defaults', async () => {
  const dir = await tempDir();
  const store = new SettingsStore({file: path.join(dir, 'config.json'), env: {CURRENCY: 'EUR'}}).loadSync();
  assert.equal(store.currencyDefault(), 'EUR');
  assert.equal(store.currency, 'EUR');
  assert.equal(store.language, null);
  assert.equal(store.units, null);
  assert.deepEqual(store.appearance, {model: 'm3-refresh', paint: 'PBSB'});
  assert.equal(store.public().currencySource, 'deployment');
});

test('preferences persist to disk and survive a restart', async () => {
  const dir = await tempDir();
  const file = path.join(dir, 'config.json');
  const store = new SettingsStore({file, env: {CURRENCY: 'GBP'}}).loadSync();
  const saved = await store.update({appearance: {model: 'my-refresh', paint: 'PPSW'}, language: 'de', currency: 'EUR', units: 'mi'});
  assert.deepEqual(saved.appearance, {model: 'my-refresh', paint: 'PPSW'});
  assert.equal(saved.currency, 'EUR');
  assert.equal(saved.currencySource, 'config');
  const raw = JSON.parse(await fsp.readFile(file, 'utf8'));
  assert.equal(raw.version, 1);
  const restarted = new SettingsStore({file, env: {CURRENCY: 'GBP'}}).loadSync();
  assert.equal(restarted.language, 'de');
  assert.equal(restarted.currency, 'EUR');
  assert.equal(restarted.units, 'mi');
  assert.deepEqual(restarted.appearance, {model: 'my-refresh', paint: 'PPSW'});
  const leftovers = (await fsp.readdir(dir)).filter(name => name.endsWith('.tmp'));
  assert.deepEqual(leftovers, []);
});

test('a partial update leaves other preferences alone', async () => {
  const dir = await tempDir();
  const file = path.join(dir, 'config.json');
  const store = new SettingsStore({file, env: {CURRENCY: 'GBP'}}).loadSync();
  await store.update({language: 'fr', units: 'km', appearance: {model: 'm3-refresh', paint: 'PBSB'}});
  const saved = await store.update({language: 'it'});
  assert.equal(saved.language, 'it');
  assert.equal(saved.units, 'km');
  assert.deepEqual(saved.appearance, {model: 'm3-refresh', paint: 'PBSB'});
});

test('invalid preferences are rejected without touching the file', async () => {
  const dir = await tempDir();
  const file = path.join(dir, 'config.json');
  const store = new SettingsStore({file, env: {CURRENCY: 'GBP'}}).loadSync();
  for (const bad of [{language: 'xx'}, {currency: 'ZZZ'}, {units: 'miles'}, {appearance: 'red'}, {nope: 1}, null]) {
    await assert.rejects(() => store.update(bad), SettingsError);
  }
  await assert.rejects(() => fsp.readFile(file, 'utf8'), {code: 'ENOENT'});
});

test('hand-edited bad values are ignored instead of breaking startup', () => {
  const stored = readStored({appearance: {model: 'not-a-model'}, language: 'klingon', currency: 'NOPE', units: 'furlongs'});
  assert.equal(stored.language, null);
  assert.equal(stored.currency, null);
  assert.equal(stored.units, null);
  assert.equal(stored.appearance.model, 'm3-refresh');
});

test('an unwritable location reports a save problem rather than crashing', async () => {
  const dir = await tempDir();
  const blocker = path.join(dir, 'blocker');
  await fsp.writeFile(blocker, 'not a directory');
  const store = new SettingsStore({file: path.join(blocker, 'config.json'), env: {CURRENCY: 'GBP'}}).loadSync();
  await assert.rejects(() => store.update({language: 'de'}), error => {
    assert.ok(error instanceof SettingsError);
    assert.equal(error.status, 503);
    return true;
  });
});

test('cleanChange keeps known keys only after validation', () => {
  assert.deepEqual(cleanChange({units: 'MI'}), {units: 'mi'});
  assert.deepEqual(cleanChange({currency: 'eur', language: 'DE'}), {currency: 'EUR', language: 'de'});
  assert.throws(() => cleanChange([]), SettingsError);
});

test('battery chemistry defaults to automatic and validates explicit values', async () => {
  const dir = await tempDir();
  const file = path.join(dir, 'config.json');
  const store = new SettingsStore({file, env: {CURRENCY: 'GBP'}}).loadSync();
  assert.equal(store.batteryChemistry, 'auto');
  const saved = await store.update({batteryChemistry: 'LFP'});
  assert.equal(saved.batteryChemistry, 'lfp');
  assert.equal(new SettingsStore({file, env: {}}).loadSync().batteryChemistry, 'lfp');
  await assert.rejects(() => store.update({batteryChemistry: 'hydrogen'}), SettingsError);
  assert.equal(store.batteryChemistry, 'lfp');
});
