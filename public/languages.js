(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MateLanguages = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Each language carries the currency its users most often record costs in.
  // The pairing is only a default: the active currency is stored separately and
  // can be changed without changing the language.
  const LANGUAGES = [
    {code: 'en', name: 'English', locale: 'en-GB', currency: 'GBP'},
    {code: 'de', name: 'Deutsch', locale: 'de-DE', currency: 'EUR'},
    {code: 'fr', name: 'Français', locale: 'fr-FR', currency: 'EUR'},
    {code: 'es', name: 'Español', locale: 'es-ES', currency: 'EUR'},
    {code: 'it', name: 'Italiano', locale: 'it-IT', currency: 'EUR'},
    {code: 'nl', name: 'Nederlands', locale: 'nl-NL', currency: 'EUR'},
    {code: 'pt', name: 'Português', locale: 'pt-PT', currency: 'EUR'},
    {code: 'pl', name: 'Polski', locale: 'pl-PL', currency: 'PLN'},
    {code: 'sv', name: 'Svenska', locale: 'sv-SE', currency: 'SEK'},
    {code: 'da', name: 'Dansk', locale: 'da-DK', currency: 'DKK'},
    {code: 'nb', name: 'Norsk bokmål', locale: 'nb-NO', currency: 'NOK'},
    {code: 'fi', name: 'Suomi', locale: 'fi-FI', currency: 'EUR'}
  ];
  const codes = LANGUAGES.map(language => language.code);
  const byCode = code => LANGUAGES.find(language => language.code === code) || null;

  function resolve(value) {
    const code = String(value || '').trim().toLowerCase().split(/[-_]/)[0];
    return codes.includes(code) ? code : null;
  }
  function localeOf(code) {
    return (byCode(resolve(code)) || byCode('en')).locale;
  }
  function defaultCurrencyFor(code) {
    return (byCode(resolve(code)) || byCode('en')).currency;
  }
  // Match a browser language tag (e.g. "de-AT") to a supported language.
  function fromBrowser(list) {
    const tags = Array.isArray(list) ? list : String(list || '').split(',');
    for (const tag of tags) {
      const code = resolve(String(tag).trim().split(';')[0]);
      if (code) return code;
    }
    return null;
  }

  return {LANGUAGES, codes, byCode, resolve, localeOf, defaultCurrencyFor, fromBrowser};
});
