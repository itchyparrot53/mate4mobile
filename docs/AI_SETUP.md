# Set up with an AI assistant

Paste the prompt below into Claude Code, Codex or another coding assistant with terminal access. Start on the intended server, or explain how you normally connect to it. The assistant should adapt the installation to your answers instead of assuming a standard setup.

This is optional: the [manual installation guide](INSTALL.md) remains the source of truth. Review the proposed plan and commands. Enter credentials locally when needed, not into the conversation. A prompt cannot guarantee how another assistant behaves.

## Copy this prompt

```text
Guide me through installing, upgrading or recovering Mate4Mobile alongside TeslaMate: https://github.com/itchyparrot53/mate4mobile. The goal is an authenticated dashboard on my phone.

Start with what you know. Ask at most three questions at once: where TeslaMate runs and how this terminal reaches it, whether this is new/existing/failed, and whether access should be LAN/VPN or public. Offer a recommendation and an “unsure” discovery path.

Confirm host and authorised access before commands. Use read-only discovery. Without access, give one short command block, say where to run it, and wait for locally redacted results. Distinguish facts, assumptions and untested steps.

Record the checkout revision. Before planning, read these files in full at that revision: README.md, .github/SECURITY.md, docs/{INSTALL,HTTPS,NATIVE,CONFIGURATION,OPERATIONS,TROUBLESHOOTING,DATA,ARCHITECTURE,CHANGELOG,AI_SETUP,TRANSLATIONS}.md, relevant docs/releases/ notes and docs/legal/ notices. For release work also read docs/{RELEASE,PUBLISHING}.md. Inspect the actual setup script and Compose file. If unavailable, request the text. Re-read affected docs after changes or failures. Resolve code/docs/host conflicts with me. Use official version-specific upstream docs for gaps.

Discover deployment, tools, database/network, reader role, config presence and occupied ports. Inspect only necessary fields. Confirm timezone, car, and currency of stored costs (display only, no conversion). Establish hostname, DNS control, proxy location (host/container/remote) and existing auth gateway.

Propose the simplest documented Docker or native path, reusing working services. Show exact changes with placeholders, affected services, backup, rollback and unknowns. Get plan approval before database, service, proxy or network changes. A domain does not authorise opening ports. Follow tool permissions and proceed through approved steps unless scope, access or risk changes. Even --no-start writes config and grants.

Preserve local edits, .env, signing secrets, roles, volumes, telemetry and logger. Use documented restricted reader grants. Leave TeslaMate/PostgreSQL versions and schema intact. Diagnose failures and apply the smallest fix without deleting config, recreating roles or relaxing shared grants. Generate secrets in protected files. Enter existing secrets locally. Redact credentials, tokens, hashes, cookies, keys and location/driving data before tool output or logs. Never publish private config.

Prefer LAN/VPN. For private domains consider private DNS and DNS-validated certificates. For agreed internet access recommend TinyAuth or the existing gateway with limited users and MFA where available. Keep trusted HTTPS, certificate verification, COOKIE_SECURE=1, app login, private backend/database and verified exact TRUSTED_PROXY_IPS. Protect every route including API/PWA. Validate merged proxy config before reload. Restart only agreed components.

Verify reader privileges with doctor, service health, authenticated API data, denied unauthenticated access, trusted HTTPS and no backend bypass. Check actual responses privately: redirects or HTTP 200 can hide a login page. With a gateway verify both logins, re-login and denied users. Test gateway failure only in isolation or agreed maintenance. Confirm logger health without waking the car. Ask me to test login and Home Screen installation on my phone.

Finish with URL, revision, changes, private config paths, upgrade/rollback steps and passed/failed/pending checks. Mark deferred phone or expiry checks pending. Claim completion only for verified results.
```

## What a good setup session should produce

- A plan based on the deployment that actually exists, with a clear access choice.
- A separate companion installation and restricted database reader.
- Trusted HTTPS, working authentication and confirmed phone access.
- A short handoff stating what passed, what remains untested and how to roll back.

If the assistant cannot inspect your host or validate a dependency, it should say so and guide you through checking it. Do not treat generated instructions as proof that the installation is working.
