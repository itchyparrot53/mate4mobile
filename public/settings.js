(function (root) {
  'use strict';
  // Preferences that belong to the installation, not to one browser. The server
  // stores them in config.json so a phone, tablet and desktop agree.
  const state = { settings: null, languages: [], loaded: false, error: null };

  function apply(payload) {
    if (!payload || !payload.settings) return state.settings;
    state.settings = payload.settings;
    if (Array.isArray(payload.languages)) state.languages = payload.languages;
    state.loaded = true;
    state.error = null;
    return state.settings;
  }

  async function load() {
    try {
      const response = await fetch('/api/settings', {
        credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error(`Settings unavailable (${response.status})`);
      return apply(await response.json());
    } catch (err) {
      state.error = err.message;
      return null;
    }
  }

  async function save(change) {
    const response = await fetch('/api/settings', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
      signal: AbortSignal.timeout(12000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Settings were not saved (${response.status})`);
    return apply(payload);
  }

  root.MateSettings = {load, save, state, get current() { return state.settings; }};
})(typeof globalThis !== 'undefined' ? globalThis : this);
