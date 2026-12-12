# Configuration reference


Compose reads a private `.env` in the repository root. Native Node users load the same settings through systemd or `node --env-file=.env src/server.js`. Do not commit the file. Keep generated values unchanged across app upgrades unless deliberately rotating them.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PGHOST` | libpq default | PostgreSQL host reachable from the app process/container. |
| `PGPORT` | `5432` | PostgreSQL port, never a new public database listener. |
| `PGDATABASE` | none supplied | Existing TeslaMate database. |
| `PGUSER` | none supplied | Restricted viewer role, not the logger’s owner. |
| `PGPASSWORD` | none supplied | Viewer password. |
| `PGSSLMODE` | driver default | Optional node-postgres TLS setting for remote databases; configure trusted certificates through your deployment. Do not disable verification to suppress an error. |
| `APP_PASS` | required | Shared private-dashboard passphrase. |
| `APP_SECRET` | required, 32+ characters | Persistent signing key; rotating it invalidates all current sessions. |
| `CAR_ID` | first car by ID | Optional positive TeslaMate car ID. One car is selected per instance. |
| `TZ` | `Europe/London` | IANA timezone for calendar-day grouping. |
| `CURRENCY` | `GBP` | Default display currency for costs and tariffs, e.g. GBP, EUR or USD. Validated at startup; no currency conversion. A currency chosen in Preferences overrides it. |
| `CONFIG_PATH` | `./data/config.json` | Where Preferences are stored. Compose sets `/data/config.json` on a named volume. |
| `HOST` | `127.0.0.1` | Native listener. Compose overrides to `0.0.0.0` **inside** its container. |
| `PORT` | `8099` | Native/internal HTTP port. |
| `BIND_ADDRESS` | `127.0.0.1` | Compose host bind address. Keep private; host proxy recommended. |
| `HTTP_PORT` | `8099` | Compose host port. |
| `TESLAMATE_NETWORK` | required by Compose | Existing Docker network containing PostgreSQL. |
| `COOKIE_SECURE` | `1` in Compose | Forces Secure cookies behind container proxies. `0` is for HTTP localhost development only. |
| `TRUSTED_PROXY_IPS` | loopback only | Comma-separated exact trusted proxy IPs for forwarded protocol/IP. No wildcard or subnet expansion. |
| `SESSION_COOKIE` | `tm_session` | Optional distinct cookie name for multiple instances on one host. |

Use a dedicated hostname for each private instance. Session cookies and service workers are scoped to `/`. The `tm_` preference/cookie names are retained for compatibility with early personal deployments.

Temperature and tyre-pressure units follow TeslaMate. Vehicle appearance, language, display currency and distance units are installation preferences: they are stored on the server so a phone, tablet and desktop show the same dashboard. See [Preferences stored on the server](#preferences-stored-on-the-server).


## Preferences stored on the server

The app writes one small JSON file containing the choices made in Preferences:

```json
{
  "version": 1,
  "appearance": { "model": "m3-refresh", "paint": "PBSB" },
  "language": "de",
  "currency": "EUR",
  "units": "km"
}
```

| Field | Effect | Clear it by |
| --- | --- | --- |
| `appearance.model` | Tesla model and generation artwork shown on the dashboard. | Choose a model, or use Reset appearance to follow the selected TeslaMate car. |
| `appearance.paint` | Paint colour shown in the artwork. | Choosing a colour again. |
| `language` | Interface language (`en`, `de`, `fr`, `es`, `it`, `nl`, `pt`, `pl`, `sv`, `da`, `nb`, `fi`). Unset means the browser language, then English. See [TRANSLATIONS.md](TRANSLATIONS.md). | Deleting the field. |
| `currency` | Display currency. Unset means `CURRENCY`. | Deleting the field. |
| `units` | `km` or `mi`. Unset means the TeslaMate car setting. | Deleting the field. |
| `batteryChemistry` | `auto`, `lfp` or `nmc`. `auto` makes no claim about the pack; LFP shows charge-to-100% advice. | Deleting the field. |

**Where it lives.** Compose sets `CONFIG_PATH=/data/config.json` and mounts the named volume `mate4mobile-data` at `/data`. Native installs default to `data/config.json` beside `src/`. The directory is created on the first save and the file is replaced atomically, so a crash cannot leave a half-written file.

**Precedence.** Stored values win over `CURRENCY` and the TeslaMate unit setting. A language choice suggests its usual currency (German suggests EUR, Polish PLN, Swedish SEK and so on) but never converts recorded costs: changing currency only changes formatting, exactly as `CURRENCY` does.

**When it cannot be written.** A read-only container without the volume, or a native install without permission on the data directory, still runs: Preferences apply for the current visit and a message says the server could not store them. Nothing else in the app depends on the file.

For native systemd installs, `ProtectSystem=strict` makes the whole filesystem read-only for the service. The supplied unit therefore lists `ReadWritePaths=/opt/mate4mobile/data`; if you use your own unit, add the equivalent line or Preferences will report that they could not be saved.

**Backup and reset.** Include the volume or `data/config.json` in your backup if you want to keep preferences. Delete the file, or remove individual fields, to return to deployment defaults; the app recreates it on the next save. To back up a Compose install:

```bash
docker run --rm -v mate4mobile-data:/data -v "$PWD":/backup alpine tar czf /backup/mate4mobile-preferences.tgz -C /data .
```

**Not in this file.** Passwords, database credentials and signing keys stay in `.env`. The app never writes TeslaMate data, and this file is the only thing it creates.


## Currency

Set one ISO 4217 currency code in the repository-root `.env`:

```dotenv
CURRENCY=EUR
```

| Code | Currency |
| --- | --- |
| `GBP` | British pound (default) |
| `EUR` | Euro |
| `USD` | US dollar |
| `CAD` | Canadian dollar |
| `AUD` | Australian dollar |
| `NZD` | New Zealand dollar |
| `CHF` | Swiss franc |
| `JPY` | Japanese yen |
| `CNY` | Chinese yuan |
| `HKD` | Hong Kong dollar |
| `SGD` | Singapore dollar |
| `INR` | Indian rupee |
| `SEK` / `NOK` / `DKK` | Swedish / Norwegian / Danish krone or krona |
| `PLN` | Polish zloty |
| `ZAR` | South African rand |
| `BRL` | Brazilian real |
| `AED` | UAE dirham |

Other currency codes supported by the Node runtime’s `Intl` currency data work too. Codes are normalized to uppercase. Invalid codes stop startup with a clear `CURRENCY` error instead of breaking the charging screen.

On a new installation, use `bash scripts/setup.sh --currency EUR` along with your normal setup options. For an existing Docker installation, edit `.env`, check the configuration and recreate only the companion:

```bash
docker compose -p mate4mobile run --rm --no-deps app node scripts/doctor.cjs
docker compose -p mate4mobile up -d --no-deps --force-recreate --wait app
```

A plain container restart does not reload `.env`. For native systemd installations, edit the environment file and restart `mate4mobile`. Refresh the dashboard afterwards; Preferences shows the currency in use and can override it without touching `.env`.

The setting applies to activity, charging totals, spend charts, location breakdowns, session details and energy summaries. Dollar currencies use distinct labels where needed (for example US$ and CA$). Totals respect the currency’s decimal places; tariffs retain fractional cents, with GBP rates shown in pence.

**This is formatting, not exchange-rate conversion.** Use the currency already represented by your TeslaMate costs and tariffs. Changing `GBP` to `EUR` labels a stored `10` as €10.00; it does not convert £10 into euros. Mixed-currency journey history is not converted or detected.
