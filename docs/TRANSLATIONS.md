# Translating Mate4Mobile

The interface ships in twelve languages: English, German, French, Spanish, Italian, Dutch, Portuguese, Polish, Swedish, Danish, Norwegian and Finnish.

## How the text is stored

English is the source language and stays in the markup and scripts, so a missing translation always falls back to readable English rather than a key name. Every other language is one JSON file in [`public/locales/`](../public/locales/).

| File | Language |
| --- | --- |
| `de.json` | German |
| `fr.json` | French |
| `es.json` | Spanish |
| `it.json` | Italian |
| `nl.json` | Dutch |
| `pt.json` | European Portuguese |
| `pl.json` | Polish |
| `sv.json` | Swedish |
| `da.json` | Danish |
| `nb.json` | Norwegian Bokmål |
| `fi.json` | Finnish |

`en.json` is the reference catalogue: it lists every key with its English text and is never downloaded by a browser.

## Two kinds of key

- **Named keys** such as `nav.vehicle` or `settings.language` translate headings, buttons, explanations and full sentences.
- **`phrase:` keys** translate data labels that stay English in the code, for example `"phrase:Recorded cost": "Erfasste Kosten"`. The key is the exact English text that appears in the app. This keeps statistic and detail-row labels translatable without a rename in every call site.

## Rules

- Keep every key. A catalogue must have exactly the same keys as `en.json`; a missing or extra key fails the test suite.
- Keep placeholders (`{language}`, `{version}`, `{kwh}`, `{time}`, `{ago}`, `{n}`) exactly as written, including braces and spelling.
- Keep HTML such as `<br>` where the English has it.
- Do not translate Mate4Mobile, TeslaMate, Tesla, kW, kWh, mph, km/h or PWA.
- Keep button and menu labels short. Longer explanation text can run to two or three lines.
- Use one register consistently per language: `du` (de), `vous` (fr), `tú` (es), `tu` (it), `je` (nl), `você` (pt), `ty` (pl), `du` (sv, da, nb), `sinä` (fi).

Numbers, dates and currency amounts use the active language automatically, so German shows `1.234,50 €` and French shows `1 234,50 €`. You do not add separators to code; translate the words around them.

## Adding or correcting a translation

1. Copy `en.json` to `<code>.json` and translate every value.
2. Run the checks:

   ```bash
   npm test
   ```

   The interface test compares key sets, rejects empty values, verifies placeholders and checks that high-traffic keys are not copied from English.
3. Preview the result with `npm run preview`, or open the app and choose the language in **Preferences**.

Corrections from native speakers are especially welcome; automated checks prove the structure, not the wording.

## Adding a language

1. Add an entry to [`public/languages.js`](../public/languages.js): code, native name, locale and the currency its users most often record costs in.
2. Add `<code>.json` beside the other catalogues.
3. Add the code to `LANGUAGES` and, if it needs one, to the test list in [`tests/i18n.test.js`](../tests/i18n.test.js).
4. Update the language list in `README.md` and `docs/CHANGELOG.md`.

The language picker, browser detection, service-worker caching and the currency suggestion all follow from that entry; no other code changes are required.
