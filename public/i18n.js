(function (root) {
  'use strict';
  // English is the source language and lives in the markup and scripts. Every
  // other language is a JSON catalogue fetched on demand, so a deployment only
  // downloads the one it uses.
  const state = {lang: 'en', locale: 'en-GB', catalog: null, loading: null, listeners: []};
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function format(text, params) {
    if (!params) return text;
    return String(text).replace(/\{(\w+)\}/g, (match, name) => (has(params, name) ? String(params[name]) : match));
  }
  function lookup(key) {
    return state.catalog && has(state.catalog, key) ? state.catalog[key] : null;
  }
  // t('nav.vehicle', 'Vehicle') - the English text is the fallback, never a key.
  function t(key, english, params) {
    const value = lookup(key);
    return format(value == null ? english : value, params);
  }
  // tn('charging.sessions', '{n} session|{n} sessions', 3) picks a plural form.
  // Catalogues may add .one/.few/.many/.other variants; English uses one|other.
  function tn(key, english, count, params) {
    const [one, other] = String(english).split('|');
    let category = 'other';
    try { category = new Intl.PluralRules(state.locale).select(Number(count)); } catch { /* older engines use "other" */ }
    const value = lookup(`${key}.${category}`) ?? lookup(`${key}.other`) ?? lookup(`${key}.one`);
    if (value != null) return format(value, {...params, n: count});
    return format(category === 'one' ? one : other, {...params, n: count});
  }
  // p('Recorded cost') translates a data label that stays English in the code.
  // Catalogues carry these as "phrase:<English text>" entries.
  function p(english) {
    const value = lookup(`phrase:${english}`);
    return value == null ? english : value;
  }
  function apply(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-i18n]').forEach(el => {
      const value = lookup(el.dataset.i18n);
      if (value != null) el.textContent = value;
    });
    scope.querySelectorAll('[data-i18n-attr]').forEach(el => {
      const pairs = el.dataset.i18nAttr.split(',');
      for (const pair of pairs) {
        const [attribute, key] = pair.split(':');
        const value = lookup(key);
        if (attribute && value != null) el.setAttribute(attribute, value);
      }
    });
    scope.querySelectorAll('[data-i18n-html]').forEach(el => {
      const value = lookup(el.dataset.i18nHtml);
      if (value != null) el.innerHTML = value;
    });
    document.documentElement.lang = state.locale;
  }
  async function setLanguage(code, {persist = true} = {}) {
    const languages = root.MateLanguages;
    const resolved = languages ? languages.resolve(code) : null;
    const next = resolved || 'en';
    state.lang = next;
    state.locale = languages ? languages.localeOf(next) : 'en-GB';
    if (next === 'en') {
      state.catalog = null;
      state.catalogFor = null;
      apply();
      notify();
      return true;
    }
    if (state.catalogFor === next) return true;
    if (state.loading) await state.loading;
    state.loading = (async () => {
      try {
        const response = await fetch(`/locales/${next}.json`, {credentials: 'same-origin', cache: 'no-store'});
        if (!response.ok) throw new Error(`locale ${next} unavailable`);
        state.catalog = await response.json();
        state.catalogFor = next;
        apply();
        notify();
        return true;
      } catch (error) {
        state.catalog = null;
        state.catalogFor = null;
        console.warn('[i18n]', error.message);
        apply();
        notify();
        return false;
      } finally {
        state.loading = null;
      }
    })();
    await state.loading;
    return state.catalogFor === next;
  }
  function notify() {
    for (const listener of state.listeners) {
      try { listener(state.lang); } catch (error) { console.warn('[i18n] listener failed:', error.message); }
    }
  }
  root.MateI18n = {
    t, tn, p, apply, setLanguage, notify,
    get lang() { return state.lang; },
    get locale() { return state.locale; },
    onChange(listener) { state.listeners.push(listener); return listener; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
