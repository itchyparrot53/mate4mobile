# Changelog


## 0.0.5-beta - Activity reports and lifetime badges

- Review the last seven days or the distance driven since the last completed charge. Tap an efficiency band to see its drives.
- Track four lifetime badges for driving, charging and distance in Activity.
- Open individual sessions from the calendar and trip reports, compare repeated journeys, and inspect charging signals at the same timestamp.
- Explore trip totals, frequent destinations, mileage, tyre pressures, vehicle states and firmware history. Journey details now include driving analysis and GPX export.
- Shortened the guided setup prompt across the README and website.

## 0.0.4-beta — Richer dashboards

- Rebuilt the chart engine: a chart can now draw several series at once, scatter plots, stacked bars, a second value axis and a legend, while single-series charts behave exactly as before.
- Rebuilt **Explore** around six dashboards instead of three tables:
  - **Map** — every recorded route in the window on one map, thinned server-side so a long drive does not download thousands of positions.
  - **Parked** — parked loss per window as a chart, with the idle-watts average and the interval table.
  - **Efficiency** — Wh per mile or km per drive, best and worst, plus a scatter of efficiency against outside temperature where dot size shows distance.
  - **Charging** — charging power against battery level, one line per session, above the session table.
  - **Costs** — monthly energy split between a saved place and elsewhere as stacked bars, with recorded cost on a second axis.
  - **Rhythm** — a year calendar heatmap of distance per day.
- Distances and consumption now convert correctly between miles and kilometres in every new view.
- Added `/api/map`, `/api/monthly`, `/api/calendar`, `/api/curves`, `/api/compare`, `/api/states`, `/api/tpms` and `/api/updates`; the first four are used by the dashboards above, the rest are groundwork for the next views.
- Drive details now carry recorded elevation for the upcoming elevation profile.
- Demo data covers every new endpoint.

## 0.0.3-beta — Explore dashboards and battery chemistry

- Added an **Explore** section alongside the existing views, with three dashboards over a 30, 90 or 365-day window:
  - **Parked** — energy lost between recorded drives and charges, average idle draw in watts, and the longest/worst windows.
  - **Efficiency** — estimated Wh/km for every completed drive, with best, worst, total distance and a per-drive chart.
  - **Charging quality** — energy added and used, charge efficiency, cost per kWh, maximum power, phases, voltage, current and the AC/DC split per session.
- Estimates are derived from recorded battery change and the inferred usable capacity, and state that; values that are not recorded stay blank instead of being invented.
- Added a **Battery chemistry** preference (`Automatic`, `LFP`, `NMC / NCA`) stored in `config.json`. LFP shows different charge advice in the battery-estimate panel. Automatic does not trust `car_settings.lfp_battery`, which reads false on LFP cars here; it makes no claim unless you choose.
- The dashboards only read tables the restricted reader already has. No new grants, no new database writes, and every query is date-bounded so the dense `positions` table is not scanned repeatedly.

## 0.0.2-beta — Preferences anywhere, twelve languages

- Moved Preferences out of one browser and onto the server in `config.json`: vehicle model and paint, language, display currency and distance units now follow you between phone, tablet and desktop. Compose mounts the `mate4mobile-data` volume at `/data`; native installs use `data/config.json`; `CONFIG_PATH` overrides the location.
- Saves are validated and written atomically. A read-only deployment still runs: preferences apply for the visit and the app says they could not be stored. Deleting `config.json` restores the deployment defaults.
- Added twelve interface languages: English, German, French, Spanish, Italian, Dutch, Portuguese, Polish, Swedish, Danish, Norwegian and Finnish. Navigation, Preferences, vehicle states, statistics, detail sheets and relative times are translated; English remains the fallback for anything a catalogue does not cover. Numbers, dates and currency amounts also follow the chosen language (German `1.234,50 €`, French `1 234,50 €`). A first visit follows the browser language; the choice is remembered for the installation. See `docs/TRANSLATIONS.md` for how the catalogues are built and extended.
- Paired each language with the currency its users most often record costs in (German → EUR, Polish → PLN, Swedish → SEK, and so on). The pairing only suggests a default and can be overridden; recorded costs are never converted.
- Documented precedence, backup, reset and the upgrade step for existing Compose files in `CONFIGURATION.md`, `INSTALL.md`, `OPERATIONS.md` and `NATIVE.md`.

## 0.0.1-beta — First public beta

- Published the existing mobile/desktop dashboard as the first versioned public beta: vehicle overview, activity timeline, journey maps/charts and charging history.
- Included configurable vehicle imagery, distance units and display currency.
- Included Docker and native installation guides, restricted-reader provisioning, Caddy/TinyAuth guidance and the approved AI-assisted setup prompt.
- Documented the testing boundary: the maintainer's only real-world deployment is a Proxmox Community Scripts TeslaMate installation with Mate4Mobile running in its LXC container. Other deployments need community feedback.
- Added a beta release workflow that checks the tagged source, builds downloadable source/website/brand archives, and publishes checksums with the prerelease.

The public release series starts at `0.0.1-beta`. The `2.3`/`2.4.x` entries below are earlier development labels, not previous stable public releases. Existing personal deployments do not need to be reinstalled just to adopt the new numbering.

## Earlier development history

## 2.4.2 — Unobtrusive scrolling

- Hid visible scrollbar tracks on the app page, desktop sidebar and detail sheets while preserving native scrolling and keyboard navigation.
- Applied the same treatment to the showcase and brand board, including the embedded app preview.
- Refreshed the README screenshots from the updated interface using synthetic data.

## 2.4.1 — Currency configuration and repository cleanup

- Validated and normalized the environment currency, with consistent formatting across cost totals, tariffs, session fees and charts. Documented GBP, EUR, USD and other supported currencies; Preferences shows the configured code.
- Preserved fractional-cent tariffs and currency-specific decimal places. No exchange-rate conversion is performed.
- Moved backend modules into `src/`, Dockerfile into `deploy/`, legal/provenance files into `docs/legal/`, changelog into `docs/`, and contribution/security guidance into `.github/`.
- Updated package entry points, native service, Docker build, integration tests, site packaging and documentation links for the new layout.
- Simplified the README introduction and removed heading emojis.
- Fixed the installer integration test racing PostgreSQL's temporary bootstrap server. Readiness now requires a successful query against the target database over TCP.
- Added deliberately delayed database initialization to exercise that race on every installer test run.
- Expanded installer validation to use the shipped Compose configuration, including database doctor, container health, authentication and Secure cookies, with isolated project/image names and a random loopback port.
- Tightened failure diagnostics, request timeouts, the excessive-grant assertion and disposable-volume cleanup.

## 2.4.0 — Mate4Mobile identity and public-source preparation

- Established the Mate4Mobile name, original road-M symbol, M4M compact form, palette, wordmarks, brand board and exportable design tokens.
- Branded the PWA, favicons, Apple touch icon, Android maskable icon, login screen, loading state and preferences.
- Aligned the website/demo vehicle catalogue with the live app’s Tesla renders; added ownership attribution, provenance and a separate legal notice.
- Added a public showcase, isolated synthetic app demo and GitHub Pages workflow.
- Added Docker packaging, an additive installer, named-table database grants, a privilege doctor and a disposable PostgreSQL installer test.
- Documented installation, HTTPS, native services, upgrades/rollback, security, data definitions, contribution and publication.

This public preparation follows an existing personal 2.3 deployment. Existing functionality includes the home summary, combined activity timeline, battery history, linked route/telemetry charts, charging energy/spend breakdowns and baseline-aware estimates. Historical personal deployment artifacts are intentionally not part of the public repository.
