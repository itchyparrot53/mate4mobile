'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { getCurrencyCode } = require('../public/money');
const { resolve: resolveAppearance } = require('../public/appearance');
const { appearanceForCar } = require('./vehicle-appearance');
const { codes: LANGUAGE_CODES } = require('../public/languages');

const UNITS = ['km', 'mi'];
const CHEMISTRY = ['auto', 'lfp', 'nmc'];
const KEYS = ['appearance', 'language', 'currency', 'units', 'batteryChemistry'];

class SettingsError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'SettingsError';
    this.status = status;
  }
}

function configPath(env = process.env) {
  return path.resolve(env.CONFIG_PATH || path.join(__dirname, '..', 'data', 'config.json'));
}

function cleanAppearance(value) {
  if (value == null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) throw new SettingsError('appearance must be an object');
  return resolveAppearance(value);
}
function cleanLanguage(value) {
  if (value == null || value === '') return null;
  const code = String(value).trim().toLowerCase();
  if (!LANGUAGE_CODES.includes(code)) throw new SettingsError(`Unsupported language: ${value}`);
  return code;
}
function cleanCurrency(value) {
  if (value == null || value === '') return null;
  try {
    return getCurrencyCode(value);
  } catch {
    throw new SettingsError(`Unsupported currency: ${value}`);
  }
}
function cleanUnits(value) {
  if (value == null || value === '') return null;
  const units = String(value).trim().toLowerCase();
  if (!UNITS.includes(units)) throw new SettingsError(`Unsupported distance unit: ${value}`);
  return units;
}
const CLEANERS = { appearance: cleanAppearance, language: cleanLanguage, currency: cleanCurrency, units: cleanUnits, batteryChemistry: cleanChemistry };

function cleanChemistry(value) {
  if (value == null || value === '') return null;
  const chemistry = String(value).trim().toLowerCase();
  if (!CHEMISTRY.includes(chemistry)) throw new SettingsError(`Unsupported battery chemistry: ${value}`);
  return chemistry;
}

function cleanChange(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new SettingsError('settings must be an object');
  for (const key of Object.keys(input)) {
    if (!KEYS.includes(key)) throw new SettingsError(`Unknown setting: ${key}`);
  }
  const change = {};
  for (const key of KEYS) {
    if (Object.prototype.hasOwnProperty.call(input, key)) change[key] = CLEANERS[key](input[key]);
  }
  return change;
}

// Read leniently (a hand-edited file must never stop the server), write strictly.
function readStored(value) {
  const stored = { appearance: null, language: null, currency: null, units: null, batteryChemistry: null };
  if (!value || typeof value !== 'object') return stored;
  try { stored.appearance = cleanAppearance(value.appearance); } catch { /* keep default */ }
  try { stored.language = cleanLanguage(value.language); } catch { /* keep default */ }
  try { stored.currency = cleanCurrency(value.currency); } catch { /* keep default */ }
  try { stored.units = cleanUnits(value.units); } catch { /* keep default */ }
  try { stored.batteryChemistry = cleanChemistry(value.batteryChemistry); } catch { /* keep default */ }
  return stored;
}

class SettingsStore {
  constructor({ file, env = process.env } = {}) {
    this.file = file || configPath(env);
    this.env = env;
    this.stored = readStored(null);
    this.defaultAppearance = resolveAppearance(null);
  }

  loadSync() {
    try {
      this.stored = readStored(JSON.parse(fs.readFileSync(this.file, 'utf8')));
      this.loaded = true;
    } catch (err) {
      this.loaded = false;
      if (err.code !== 'ENOENT') console.warn(`[settings] ignoring unreadable ${this.file}: ${err.message}`);
    }
    return this;
  }

  currencyDefault() {
    try { return getCurrencyCode(this.env.CURRENCY); } catch { return 'GBP'; }
  }

  get currency() { return this.stored.currency || this.currencyDefault(); }
  get language() { return this.stored.language || null; }
  get units() { return this.stored.units || null; }
  get batteryChemistry() { return this.stored.batteryChemistry || 'auto'; }
  get appearance() { return this.stored.appearance || this.defaultAppearance; }

  // The API returns what is stored, plus the deployment defaults the UI shows.
  public(car) {
    const detectedAppearance = appearanceForCar(car);
    return {
      appearance: this.stored.appearance || detectedAppearance,
      language: this.language,
      currency: this.currency,
      currencySource: this.stored.currency ? 'config' : 'deployment',
      units: this.units,
      batteryChemistry: this.batteryChemistry,
      defaults: { appearance: detectedAppearance, currency: this.currencyDefault(), language: null, units: null, batteryChemistry: 'auto' }
    };
  }

  async update(input, car) {
    const change = cleanChange(input);
    const next = { ...this.stored };
    for (const key of KEYS) {
      if (!Object.prototype.hasOwnProperty.call(change, key)) continue;
      next[key] = change[key];
    }
    await this.write(next);
    this.stored = next;
    this.loaded = true;
    return this.public(car);
  }

  async write(next) {
    const dir = path.dirname(this.file);
    const temp = `${this.file}.${process.pid}.tmp`;
    const body = `${JSON.stringify({ version: 1, ...next }, null, 2)}\n`;
    try {
      await fsp.mkdir(dir, { recursive: true });
      await fsp.writeFile(temp, body, { mode: 0o600 });
      await fsp.rename(temp, this.file);
    } catch (err) {
      try { await fsp.unlink(temp); } catch { /* nothing to clean up */ }
      console.error(`[settings] could not write ${this.file}: ${err.code || err.message}`);
      throw new SettingsError('Settings could not be saved on this server. It may be read-only or missing its data volume.', 503);
    }
  }
}

module.exports = { SettingsStore, SettingsError, configPath, cleanChange, readStored, KEYS, UNITS };
