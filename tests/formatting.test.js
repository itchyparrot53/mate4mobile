'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {formatMoney, formatTariff} = require('../public/money');

const withLocale = (locale, run) => {
  const previous = globalThis.MateI18n;
  try {
    globalThis.MateI18n = {locale};
    return run();
  } finally {
    if (previous === undefined) delete globalThis.MateI18n;
    else globalThis.MateI18n = previous;
  }
};

test('English formatting is unchanged when no language is active', () => {
  assert.equal(formatMoney(1234.5, 'GBP'), '£1,234.50');
});

test('currency formatting follows the interface language', () => {
  assert.equal(withLocale('de-DE', () => formatMoney(1234.5, 'EUR')), '1.234,50\u00a0€');
  assert.equal(withLocale('fr-FR', () => formatMoney(1234.5, 'EUR')).replace(/\u202f|\u00a0/g, ' '), '1 234,50 €');
});

test('tariff formatting follows the interface language', () => {
  const tariff = {rate: 0.25, billing: 'per_kwh', fee: null};
  assert.equal(withLocale('en-GB', () => formatTariff(tariff, 'GBP')), '25p/kWh');
  assert.equal(withLocale('de-DE', () => formatTariff(tariff, 'EUR')), '0,25\u00a0€/kWh');
});
