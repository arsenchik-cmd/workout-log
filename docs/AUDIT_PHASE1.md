# HYPERIONX — Phase 1 audit report

Date: 2026-12-23 · Audited code: production `main` at `a8ef147` (service-worker version `gym-v73`)
Scope: read-only audit, backup, baseline tests. No application code or design was changed.

## 1. Summary

HYPERIONX is a static, offline-capable PWA (no build step, no server code) of about 1.9 MB of first-party
JavaScript and CSS. It runs entirely in the browser, stores data in `localStorage` and IndexedDB, and can sync
to Firebase (Google or email sign-in). All 11 baseline tests pass. No critical defect was found. The main risks are
silent save failures when browser storage is full, security rules that live outside the repository, the size of a
single 2,400-line application file, and a 270 MB Git history.

## 2. Architecture and technologies

| Layer | Implementation |
|---|---|
| Hosting | GitHub Pages, static files from `main`; every push to `main` deploys |
| Shell | `index.html` (RTL by default), Google Fonts (Archivo, Heebo), inline theme script |
| Application | Plain JavaScript, no framework, no bundler. `js/app.js` (2,416 lines, 268 functions) holds state, views (string templates rendered with `innerHTML`), event handling (`data-act` → `ACT` table, `data-in` → `IN` table) and sync |
| Data tables | `js/data.js` (exercises, muscles, demos), `js/food.js` (food table), `js/body.js` (SVG muscle paths), `js/anim.js` (2D demo poses) |
| Text | `js/i18n.js` (Hebrew, English), `js/i18n-ru.js` (Russian); same key set in all three (checked) |
| 3D demos | `js/anim3d.js` on three.js r147 (`js/three.min.js`, `js/three-extras.js`), model `models/body.glb`; loaded only when a demo opens |
| Camera spotter | MediaPipe Tasks Vision 1.5.0, vendored in `js/vendor/mp/` (about 20 MB); loaded only when the spotter opens |
| Cloud sync | Firebase Auth compat SDK (vendored, loaded on demand) + Firestore REST API (`users/{uid}/…`), with deletion tombstones |
| Offline | `sw.js`: precaches the app shell, network-first for app files, cache-first for fonts and the spotter engine |
| Embedded mode | When opened as a Claude artifact, data uses the artifact database instead of Firebase |

Load profile (local, 390 px phone viewport): 13 requests, about 1 MB uncompressed, first view in about 0.26 s,
about 10 MB JS heap, about 820 DOM nodes on the home screen.

## 3. Features (existing, to be preserved)

- **Workout:** start today's planned workout, ready workout, empty workout, repeat from history, routines; sets with weight and reps, set feel (easy/good/hard), add/delete sets, reorder and remove exercises with undo, supersets, per-exercise rest time, rest timer with sound, vibration and notification, big timer, gym mode, warm-up calculator, plate calculator, body-weight fill, exercise notes, finish summary with records and achievements, save as routine
- **Program:** weekly plan by muscle group, program builder, deload weeks, collapsible days, calendar, calendar export
- **Exercises:** library by muscle, search that tolerates typos and descriptions, 2D and 3D demos, YouTube video per exercise, exercise progress charts
- **Stats:** consistency (12 weeks), sets per muscle, progress and records, estimated 1RM, achievements with share image, weekly summary, 1RM calculator
- **Body:** body weight log and chart, measurements, progress photos (IndexedDB), recovery and weekly muscle maps
- **Nutrition:** profile, daily calorie and macro targets by goal and training, food table and custom foods, meal log, day calendar, suggested menu, post-workout meal
- **Coach and recovery:** tips, today's weights, insights, automatic progression, stretching routines with a timer, cardio log
- **Camera spotter (beta):** rep counting, rep speed, speed-loss warning, readiness, saves reps into the set
- **Settings:** Hebrew, English, Russian; kg or lbs; light, dark or auto; timer options; reminders; progression range; bar weight
- **Data:** Google or email sign-in with cloud sync, backup copy, paste and file, persistent storage request
- **PWA:** installable, works offline, install hint

## 4. Dependencies

| Dependency | Version | Where | Loaded | Licence |
|---|---|---|---|---|
| three.js (+ GLTFLoader, RoomEnvironment) | r147 | `js/three*.js` | On demand | MIT |
| Firebase JS SDK compat (app, auth) | vendored | `js/vendor/firebase-*` | On demand | Apache-2.0 |
| MediaPipe Tasks Vision + pose model | 1.5.0 / lite | `js/vendor/mp/` | On demand | Apache-2.0 |
| Muscle SVG paths | — | `js/body.js` | Always | MIT (header credits react-native-body-highlighter) |
| Google Fonts | — | fonts.googleapis.com | Always | OFL |
| Firestore REST, Firebase Auth | service | googleapis.com | When signed in | — |

There is no package manager, so there are no automatic security updates. three.js r147 and the Firebase compat
SDK are older releases. None is known to affect this app, but updates are manual.

## 5. Data storage

| Data | Where | Key |
|---|---|---|
| Workouts, routines, body weight | localStorage (+ Firestore or artifact db when signed in) | `gym.hist`, `gym.routines`, `gym.bw` |
| Workout in progress | localStorage | `gym.cur` |
| Settings, program, profile, theme, language | localStorage | `gym.settings`, `gym.program`, `gym.profile`, `gym.theme`, `gym.lang` |
| Food log, custom foods, measurements, cardio, stretching | localStorage | `gym.food`, `gym.myfood`, `gym.meas`, `gym.cardio`, `gym.stretch`, … |
| Progress photos | IndexedDB `hx-photos` (+ cloud when signed in) | — |
| Spotter speed history | localStorage | `gym.vbt` |
| Sync state | localStorage | `gym.sync` |

29 `gym.*` keys in total. Weights are always stored in kg. The baseline `dataPreserved` test confirms that
loading the app and visiting every screen does not rewrite saved data.

## 6. Verified backup and recovery checkpoint

- Remote branch `checkpoint/v73-baseline` = `a8ef147` = current `main` (checked with `git ls-remote`).
- Production matches the checkpoint: SHA-256 of 7 key files served by GitHub Pages equals the same files at `a8ef147`.
- Offline copy: `git bundle` of all branches (246 MB), `git bundle verify` passed, cloned back, `git fsck` clean, checked-out commit `a8ef147`.
- Pushing Git tags is refused by this environment (HTTP 403), so checkpoints are branches. A local tag also exists.

## 7. Findings

Severity: High = can lose data or expose it; Medium = real defect or risk with limited impact; Low = quality or maintenance.

### Security

| # | Severity | Finding | Recommendation |
|---|---|---|---|
| S1 | Medium | Firestore security rules are not in the repository, so per-user isolation cannot be reviewed or tested from code. An unauthenticated list of `users` is refused (403), but cross-user access by a signed-in user was not tested | Add `firestore.rules` to the repo and test it with the Firebase emulator (needs your Firebase project access) |
| S2 | Low | The Firebase web API key is public (normal for Firebase), but no restriction was confirmed | Restrict the key to the app's domain in Google Cloud Console |
| S3 | Low | No Content-Security-Policy. Rendering is template strings into `innerHTML`; user text goes through `esc()` (143 uses). The XSS test with markup in workout, exercise, note, routine and profile names passed | Add a CSP meta tag; keep `esc()` on every interpolated value |
| S4 | Low | Restoring a backup accepts a pasted JSON file. Records are validated and cleaned, and the XSS test covers rendering, but the size is not limited | Cap the backup size and record counts |
| S5 | Info | YouTube links are reduced to a strict 11-character video ID before embedding (`youtube-nocookie.com`); safe | — |

### Bugs and data risks

| # | Severity | Finding | Recommendation |
|---|---|---|---|
| B1 | High | `ls.set` silently ignores write errors. If browser storage is full or blocked (quota, some private modes), workouts and food entries stop saving with no message | Detect a failed write, warn the user and offer a backup |
| B2 | Medium | Updates rely on remembering to bump `VERSION` in `sw.js`. A missed bump leaves installed phones on cached files | Add a check (test or script) that fails when app files change without a version bump |
| B3 | Low | Offline, a missing file falls back to `index.html` even for scripts, which would show as a script error instead of a clear offline message | Fall back to HTML only for navigation requests |
| B4 | Low | Camera spotter tested only with recorded video as a fake camera, never on a real phone camera | Field test on iPhone and Android |
| B5 | Low | 3D demos: 5 exercises have the arms well behind the torso at some point (squat, pull-ups, chin-ups, overhead press, incline press). Reviewed as plausible, but not checked against motion capture | Review with a coach or reference video |

### Technical debt

| # | Finding |
|---|---|
| T1 | `js/app.js` is one 296 KB, 2,416-line file with very long lines and shared mutable state. Its helpers are block-scoped, so they cannot be tested in isolation |
| T2 | No unit tests, no linter, no CI. Until this phase, the only tests were ad-hoc scripts outside the repository |
| T3 | Git history is about 270 MB, mostly test screenshots committed by mistake earlier (`undefined/`, `ui/`) plus the 13 MB spotter engine. Clones are slow. Fixing it requires a history rewrite (needs approval) |
| T4 | `README.md` is out of date: old name "TORK", "Hebrew and English", "data stays on the device". The 3D model's origin is described differently in `README.md` (MakeHuman, CC0) and in `js/anim3d.js` (Mixamo X Bot). The muscle-path credit differs between `README.md` (react-body-highlighter) and `js/body.js` (react-native-body-highlighter) |
| T5 | `icons/mark.png` is 97 KB for a small header logo; `css/app.css` is 201 KB with layered overrides from many releases |
| T6 | Vendored libraries (three.js r147, Firebase compat) are behind current releases and are updated by hand |

## 8. Baseline tests

`tests/baseline.js`, 11 tests, all passing (details in `tests/README.md`). Each test was confirmed to fail on a
deliberately introduced fault: no escaping → `xss` failed; saves disabled → `workout` failed; restore disabled →
`backup` failed; a setting not saved → `bodyMap` failed.

Not covered yet: cloud sync against a real Firebase project, the Claude-artifact database mode, push
notifications and reminders, real cameras, iOS Safari (tests run on Chromium only).

## 9. Rollback

Phase 1 changed no application files; production is untouched. To discard Phase 1 work:
```
git checkout develop && git reset --hard checkpoint/v73-baseline && git push --force-with-lease origin develop
```
Full rollback procedures are in `DEVELOPMENT_PROGRESS.md`.
