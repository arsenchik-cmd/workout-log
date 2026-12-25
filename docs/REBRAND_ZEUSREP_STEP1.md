# Rebrand to ZEUSREP: step 1 (gym-v99)

Branch `rebrand/zeusrep`; checkpoint before the change: `checkpoint/rebrand-zeusrep-start` (= `develop` 5feddce).
Deployed to staging only (QA approval), not to production. Phase 4C device testing is paused (see docs/PHASE4C_DEVICE_RESULTS.md section 7).

## What changed (visible branding only)
| Where | Before | After |
|---|---|---|
| Browser title, Home Screen name (`apple-mobile-web-app-title`, manifest `name`/`short_name`) | HYPERIONX | ZEUSREP |
| Header and side-menu wordmark | HYPERION + orange X | ZEUS + orange REP |
| Slogan under the wordmark (header, side menu, before/after share card) | WORKOUT & PERFORMANCE | EVERY REP. THUNDER. |
| App icons and header mark | HYPERIONX mark | ZEUSREP lightning on dark stone, cut from the owner's official logo (any: bolt 66 %; maskable: bolt 50 %, inside the safe zone) |
| Share cards (records, achievements, before/after) | HYPERIONX | ZEUSREP |
| Install prompt, progress-photo reminder, Russian workout reminder, media-session album, share titles | HYPERIONX | ZEUSREP |
| Shared photo file names | hyperionx-….jpg | zeusrep-….jpg |
| search description (`claude:search`, 515 characters) | HYPERIONX | ZEUSREP |

## Not changed (on purpose)
Firebase project IDs and config (`hyperionx`, `hyperionx-test`), the CSP auth domain, storage keys (`gym.*`, `kv~…`),
backup file name and format (`tork-backup-…json`), service-worker cache prefix (`gym-`), internal code identifiers,
the `HX_*` staging variables, the staging repo name, code comments, tests' project names (`demo-hyperionx`), docs history.
Layout, navigation, onboarding and workout screens unchanged. No new domains.

## Tests (local, gym-v99)
| Test | Result |
|---|---|
| tests/baseline.js | 52/52 |
| tests/check-sw-version.js | OK (gym-v99) |
| tests/csp.js | 18/18 |
| tests/dock.js | 16/16 |
| tests/stale-client.js | 10/10 |
| tests/timer-suspend.js | 5/5 |
| tests/firestore-rules.js (official emulator v1.19.8, checksum verified) | 45/45 |
| tests/sync.js | 28/28 |
| tests/sync.js without Web Locks (documented 10-test subset, `SYNOLOCKS=1`) | 10/10 |
| tests/real-firebase.js --emulator | 13/13, 8 skipped (real-project checks) |
| tests/layout.js --only home,workout | 36 shots, 0 problems |
| tests/components.js | 18 pages, 0 problems |
No test expectation was changed: none depended on the visible name.

## Limitations
- Icons are raster cuts from the supplied image (1408×1760 JPEG); a vector or higher-resolution master would give sharper icons.
- The wordmark is set in the app's font (Archivo), not the logo's custom lettering; the bolt-shaped Z appears in the mark beside it.
- Phones that already installed the app keep the old Home Screen name and icon until reinstalled (iOS) or until Chrome refreshes the manifest (Android).
- Not yet checked on physical devices.

## Staging deployment (2026-12-25)
- https://hyperionx-staging.github.io · staging repo commit 526c0db · label `STAGING · gym-v99 · f3a0433 · TEST FIREBASE` · version.json firebase `test:hyperionx-test`; built config projectId/authDomain `hyperionx-test`, no production Firebase reference.

| Check (live site) | Result |
|---|---|
| tests/staging-live.js (local build, then the live site) | all passed / 90/90 live |
| tests/real-firebase.js --app staging (hyperionx-test, fictional accounts) | 27/27; the 2 accounts it made were deleted |
| Branding: he, en, ru × light, dark (title, header, slogan, side menu, manifest, Home Screen title, mark; no "HYPERION" in page text) | 6/6 |
| Backup / storage code | unchanged; the diff from 5feddce touches no storage key or backup code; baseline backup tests 52/52 (local) |

- The staging label covers part of the wordmark (observation N6, staging only). Review screenshots were taken with the label hidden in the screenshot only.
