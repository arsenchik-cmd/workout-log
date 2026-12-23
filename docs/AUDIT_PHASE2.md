# HYPERIONX — Phase 2 report: bug fixes and system stability (including Phase 2.1)

Date: 2026-12-23 · Branch: `develop` · Production (`main`) untouched at `a8ef147` (`gym-v73`)

| Item | Identifier |
|---|---|
| Production baseline checkpoint | branch `checkpoint/v73-baseline` → `a8ef147` (verified on GitHub) |
| Phase 2 start checkpoint (approved Phase 1 state) | branch `checkpoint/phase2-start` → `98261ad` (verified on GitHub) |
| Phase 2 fixes commit | `6fbaad0` |
| Phase 2 end checkpoint | branch `checkpoint/phase2-end` → `c9cd306` (fixes + these reports) |
| Phase 2.1 start checkpoint | branch `checkpoint/phase2.1-start` → `3cbd105` (verified on GitHub) |
| Phase 2.1 code commit | `3e41347` |
| Phase 2.1 end checkpoint | branch `checkpoint/phase2.1-end` → see `DEVELOPMENT_PROGRESS.md` (the commit that adds this text) |
| New service-worker version | `gym-v74` (only on `develop`; not deployed; Phase 2.1 keeps v74 because v74 was never released) |

No Git history was rewritten. No Firebase setting, authentication, security rule, data structure or storage key
was changed. All tests use isolated browser profiles with generated data. No real user record was read or written.

## 1. Baseline before changes

`node tests/baseline.js` on `checkpoint/phase2-start` (application code identical to production): **11/11 passed**
(boot, dataPreserved, workout, nutrition, units, backup, bodyMap, demo3d, spotter, xss, staticChecks).

## 2. Confirmed issues, reproduction, and fixes

### B1 — Silent storage failures (High), confirmed, and worse than the Phase 1 description

**Reproduction.** Simulated full storage: a wrapper makes `localStorage.setItem` throw `QuotaExceededError` once the
total passes a limit, as a full phone does. Simulated blocked storage: reading `window.localStorage` throws `SecurityError`.

| Scenario | Expected | Actual before (gym-v73) |
|---|---|---|
| Finish a workout when storage is full | Workout saved, or a clear "not saved" message and nothing lost | Showed **"Well done, workout complete"**. History was not saved, but the shorter write clearing the in-progress workout succeeded, so after a reload **the workout was gone entirely** |
| Add a set or mark a set during a workout when storage is full | Warning | Nothing shown; the change is lost on reload |
| Storage blocked by the browser | Warning that nothing will be kept | App works normally and silently keeps nothing |

**Fix (`js/app.js`, `js/i18n.js`, `js/i18n-ru.js`, `css/app.css`).**
- `ls.set` now returns success or failure and counts failures instead of discarding them. A failed `setItem` leaves the previously saved value untouched, so existing records cannot be corrupted.
- On any failed write, a persistent red warning bar appears (`role="alert"`). It has its own text for full and for blocked storage, plus two buttons:
  - **Download backup**: the existing backup-file function. It now also works outside the settings sheet.
  - **Try again**: rewrites the main data. If that succeeds, the bar disappears and the app confirms the save.
- Finishing a workout now saves to history **first**. If that save fails:
  - the in-progress workout is kept in storage, so nothing is lost on reload;
  - a "Workout not saved yet" sheet replaces "Well done", with a backup download;
  - the backup file contains the unfinished workout.
- While saving is failing, short confirmation messages (toasts) show "Not saved: storage is full or blocked" instead of a success message.
- At start-up the app checks whether it can save. To do this it rewrites one existing key with its own value, so no new key is added.
- All text is in Hebrew, English and Russian.

**After.**
- Finishing on full storage now shows "Workout not saved yet" plus the warning bar.
- After a reload, the workout is still in progress and history is unchanged.
- The backup file contains the workout.
- After space is freed, "Try again" clears the warning and finishing saves the workout.

### B2 — Service-worker version management (Medium), confirmed

**Reproduction.** Releases relied on remembering to edit `VERSION` in `sw.js`. Nothing checked it. Also, the install
step fetched files with the normal HTTP cache, so a new version could store an up-to-10-minute-old copy of a file
(GitHub Pages serves `max-age=600`).

**Fix.**
- `tests/check-sw-version.js` (new) compares the working tree with production (`origin/main`, falling back to `checkpoint/v73-baseline`). It fails when:
  - application files changed but `VERSION` was not raised;
  - `VERSION` changed without an application change;
  - a file in the offline list is missing.
- The same check runs as test `swVersion`.
- `sw.js`: the install step requests the offline files with `cache:'reload'`, bypassing the HTTP cache. `VERSION` is now `gym-v74`.

**Compatibility with gym-v73, checked by test `swUpgrade`:**
- The real production code (`checkpoint/v73-baseline`) is installed in the browser and a workout is in progress with the rest timer running.
- The server then switches to the new code and the update is triggered. Results:
  - **no page reload**;
  - workout and timer kept;
  - the camera-spotter engine cache (`gym-mp-1.5.0`) kept;
  - old cache `gym-v73` removed and `gym-v74` active.
- The user can keep logging sets. After reopening, the new version runs and continues the same workout.
- The existing update behaviour (activate immediately, never force a reload) was already safe and is unchanged.

**Before → after.** Setting `VERSION` back to `gym-v73` makes the check fail with the list of changed files.
With `gym-v74` it passes.

### B3 — Offline fallback (Low), confirmed

**Reproduction.** With the service worker installed and the network off:

| Request | Expected | Before | After |
|---|---|---|---|
| `fetch('js/not-cached.js')` | Network error | HTTP 200, `text/html`, the app page | Network error |
| `fetch('icons/not-cached.png')` | Network error | HTTP 200, `text/html` | Network error |
| `<script src="js/not-cached.js">` | `onerror` | `SyntaxError: Unexpected token '<'` | `onerror` (clean failure) |
| Reload the app offline | App opens | Opens | Opens |
| Open an unknown page offline | App page | App page | App page |

**Fix (`sw.js`).** When the network fails and the file is not cached, the app page is returned only for page
navigations (`request.mode === 'navigate'`); other requests get a normal network error.

### Rest duration mismatch, confirmed

**Reproduction.** A workout started from a program carries the program's rest on each exercise (for example 2:00).
The default rest is 1:30.

| Step | Expected | Before | After |
|---|---|---|---|
| Exercise menu "Rest time for this exercise" | 2:00 | 1:30 | 2:00 |
| Countdown after a set | 2:00 | 2:00 | 2:00 |
| Choose 1:00 in the menu, finish the next set | 1:00 | 2:00 (choice ignored) | 1:00 |

There was also a hidden case. A program rest not in the menu's list (for example 1:15) selected nothing, so the menu showed 0:30.

**Fix (`js/app.js`).**
- The menu shows the rest the countdown uses; a program value not in the list is added as an option.
- Choosing a value updates the current workout's exercise and also keeps the existing per-exercise default for future workouts.
- The timer itself was already correct.

### New users shown 100% recovery, confirmed

**Reproduction.** New user, no workouts, he/en:
- The home screen showed "READINESS **100** · OPTIMAL RECOVERY · 14/14 muscles ready · READY FOR A HIGH-OUTPUT SESSION".
- The body map said "Every muscle is rested. A great day for a heavy session" and showed "Most rested" group cards at 100%.
- The library showed a "100% ready" chip.

**Fix (`js/app.js`, texts).** When there is no logged workout and no completed set in progress, those screens show
"–" / "No data yet" / "Your recovery map fills in after your first workout" instead of a score. Muscles are drawn in
the neutral colour. The recovery algorithm is unchanged. Once one set is logged, scores appear as before.
Users with history are unaffected (checked by test).

## 3. Modified files

| File | Change | Reason |
|---|---|---|
| `js/app.js` (+49 / −13 lines) | `ls.set` failure tracking; `lsWarn` / `lsRetry`; safe order in `finishNow`; toast guard; start-up storage check; `bkFile` works outside settings; exercise-menu rest; `recNo` no-data state in readiness card, body map, library chip | B1, rest, recovery |
| `js/i18n.js`, `js/i18n-ru.js` | 13 new text keys per language (`ls*`, `hRdNone`, `hRdNoneTip`, `recNone`); no existing text changed | B1, recovery |
| `css/app.css` | `.lswarn` warning-bar style (appended block) | B1 |
| `sw.js` | `VERSION` gym-v74; install with `cache:'reload'`; navigation-only fallback | B2, B3 |
| `tests/baseline.js` | 10 new tests; switchable server root; storage-limit simulator | Regression tests |
| `tests/check-sw-version.js` | New release check | B2 |
| `tests/README.md`, `docs/AUDIT_PHASE2.md`, `DEVELOPMENT_PROGRESS.md` | Documentation | — |

## 4. New automated tests

| Test | Covers | Old code | New code |
|---|---|---|---|
| swVersion | B2 release check | PASS (nothing changed) | PASS |
| storageFull | B1 finish on full storage, backup content, toast, records untouched, retry | **FAIL** ("Well done…") | PASS |
| storageFullDuringWorkout | B1 warning during a workout (Russian) | **FAIL** | PASS |
| storageBlocked | B1 blocked storage, desktop size | **FAIL** | PASS |
| restTimer | Rest menu = countdown; change applies | **FAIL** | PASS |
| newUserRecovery | No 100% without history (he/en/ru); scores kept with history | **FAIL** | PASS |
| interrupted | Reload / leave mid-workout keeps done sets | PASS | PASS |
| offlineFallback | B3, offline reload, offline navigation | **FAIL** (200 text/html) | PASS |
| swUpgrade | gym-v73 → gym-v74 during a workout | **FAIL** (no newer version on old code) | PASS |
| oldBackup | Backup made by gym-v73 restores fully into the new version | PASS | PASS |

## 5. Test results (actual)

| Run | Result |
|---|---|
| Before changes, original suite | 11/11 PASS |
| New tests on old code | 3/10 PASS (the 7 failures are the confirmed bugs) |
| After changes, full suite (original 11 + new 10) | **21/21 PASS** (run twice, the second after the final style tweak) |
| Release check `node tests/check-sw-version.js` | OK (and FAIL when VERSION is set back to gym-v73) |

What the full suite covers:
- Hebrew, English and Russian; light and dark; 360, 390 and 1280 px (`boot`). The new warning was also checked visually in Hebrew on a phone and in English on desktop.
- Data preservation for workouts, routines, body weight, measurements and profile (`dataPreserved`).
- Nutrition logging (`nutrition`).
- Backup round trip, and import of a gym-v73 backup.
- Offline operation, refresh and interrupted workouts.

## 6. Remaining issues and limitations

- **Tested only in Chromium.** iOS Safari behaves differently: storage limits, private mode, service-worker updates and file downloads. The B1 warning and the backup download were **not** tested on a real iPhone or Android device.
- Storage failures were simulated by overriding `setItem`. Real quota behaviour, for example when the browser evicts data, was not tested.
- B1 cannot save what does not fit. While storage stays full, changes made during a workout survive only as long as the app stays open. The user is warned and can download a backup. Since Phase 2.1 that backup includes the open workout without finishing it (see section 8).
- Progress photos (IndexedDB) and cloud sync errors are outside B1. Cloud mode keeps its existing "saved on this device only" message.
- The Claude-artifact copy of the app was not changed or tested in this phase.
- `swUpgrade` and `offlineFallback` cannot block outside requests (Playwright routing disables service workers), so those two tests may request Google Fonts. They never load Firebase.
- The release check needs to be run (or the suite run) before a release. There is no CI to enforce it automatically.
- Still open from Phase 1: S1 (Firestore rules not in the repo), S2–S4, B4 (spotter not tested on a real camera), B5, and T1–T6.

## 8. Phase 2.1 — final data-recovery verification

### Issues addressed

| # | Requirement | Finding on Phase 2 code (`3cbd105`) | Change |
|---|---|---|---|
| 1 | Export an open workout while storage is full or blocked, without finishing | **Not possible**: the backup did not contain the open workout (tests `recoveryExportFull`, `recoveryExportBlocked` failed) | While saving is failing, the backup adds the open workout as a normal workout record: same id, done sets only, exactly what "Finish workout" would save |
| 2 | Restore safely: no overwrite, no duplicates | Restore already skipped ids it has; the open workout was simply missing from the file | No change to restore. Because the exported record has the workout's own id, restoring it twice, restoring it where the finished version exists, or finishing the workout afterwards never duplicates or overwrites (`recoveryImport`) |
| 3 | History saves but clearing the open workout fails | **Defect**: after reopening, the finished workout appeared still in progress | At start-up, an open workout whose logged sets are identical to the history record with the same id is closed. One with more logged sets is kept (`clearFails`) |
| 4 | Repeated save attempts never duplicate | Saving uses the workout id, so no duplicates were possible; now tested end to end (`noDuplicates`) | — |
| 5 | Retry must not report false success | **Defect**: "Try again" rewrote only workouts, routines, body weight, the open workout and settings, so it said "Saved" while, for example, a failed food-log save was still unsaved (`retryOtherData` failed). After a failed finish, retry also left the workout open | Every failed write is remembered per key with its latest value. "Try again" rewrites all of them and reports success only when none is left. Then it completes the unsaved finish ("Well done" appears only once history is saved). A later successful write of the same key also clears it |
| 6 | Backup compatibility | — | **No backup-format change**: same `app`, same `v:2`, same fields. The added record has the same shape as every finished workout. Old backups restore as before (`oldBackup`, `backup`). No storage key added or renamed |

A backward-compatible format extension was **not** needed and was **not** implemented. An optional top-level `cur`
field would also carry an open workout's *planned but not yet done* sets. That would need your approval, and those
sets are targets, not logged data.

### Modified files (Phase 2.1)

| File | Change | Reason |
|---|---|---|
| `js/app.js` (+25 / −11 lines) | Per-key pending writes (`lsPend`), `lsBad()`, `lsProbe`, exact `lsRetry` that completes an unsaved finish, `lsDone`; `curRec()` shared by finish and backup; `bkData` adds the open workout while saving fails; start-up closing of an identical leftover open workout | Requirements 1, 3, 5 |
| `tests/baseline.js` (+101 / −3 lines) | 7 new tests; per-key write-failure switch in the simulator; `storageFull` now expects "Try again" to complete the finish | Requirement 7 |

### Test results (actual)

| Run | Result |
|---|---|
| 7 new tests on Phase 2 code (`3cbd105`) | **0/7 pass**. Each fails on its scenario, except `retryHonest`: there the false-success check passed and the test failed at "finish not completed". `retryOtherData` is the test that exposes the old false success |
| Full suite on Phase 2.1 code | **28/28 PASS** (21 existing + 7 new) |
| Release check | OK |

New tests: `recoveryExportFull`, `recoveryExportBlocked`, `recoveryImport`, `clearFails`, `noDuplicates`,
`retryHonest`, `retryOtherData`.

### Remaining limitations (Phase 2.1)

- The recovery backup holds the open workout's **logged** sets only, not its planned-but-undone sets (no format change).
- If the user restores the recovery file on the same device and then logs nothing more, the restored record and the open workout are identical. On the next start the open copy is closed; only its undone planned sets disappear.
- A recovery record restored on a device that later receives a fuller backup of the same workout keeps the partial version, because restore never overwrites an existing id (by design).
- "Try again" rewrites the latest value of each failed key. Writes made outside `ls.set` (cloud-sync bookkeeping in `gym.sync`, the install hint) are not tracked.
- All storage failures are simulated in Chromium (see section 9).

## 9. Mandatory pre-release verification on real devices

Simulated tests in desktop Chromium do **not** prove that this works on phones. Before Phase 2 / 2.1 is released to
production, these checks must be done by hand on real devices, and the results recorded in `DEVELOPMENT_PROGRESS.md`:

| # | Check | iPhone, Safari and installed to Home Screen (current iOS) | Android, Chrome and installed app |
|---|---|---|---|
| D1 | Update from installed gym-v73 to the new version during a workout: no reload, workout and timer kept, new version after reopening | Required | Required |
| D2 | Full storage (fill with a large test file or many progress photos on a test install): warning bar appears; finishing shows "Workout not saved yet"; nothing lost after reopening | Required | Required |
| D3 | "Download backup" from the warning bar actually saves a file the user can find (iOS Files / Android Downloads) and it contains the open workout | Required (iOS download handling differs) | Required |
| D4 | That file restores on another device with no duplicates | Required | Required |
| D5 | Private browsing / blocked storage: blocked warning appears and backup still downloads | Required (Safari private mode) | Required (Incognito) |
| D6 | Offline: open the installed app in airplane mode; log a set; reconnect | Required | Required |
| D7 | Rest timer: program rest shown in the exercise menu equals the countdown; changing it applies; with the screen locked | Required | Required |
| D8 | New user (fresh install): readiness shows "No data yet" | Required | Required |
| D9 | Hebrew (RTL), English and Russian layouts of the warning bar on a small phone | Required | Required |

Use test data on a test install. Never use a real user's phone data for D2 or D5.

## 10. Rollback

Production is unaffected; nothing was merged or deployed.

Discard only Phase 2.1 (back to the reviewed Phase 2 state):
```
git checkout develop
git reset --hard checkpoint/phase2.1-start
git push --force-with-lease origin develop
```
Discard all Phase 2 work and return `develop` to the approved Phase 1 state:
```
git checkout develop
git reset --hard checkpoint/phase2-start
git push --force-with-lease origin develop
```
To keep the history instead: `git revert --no-edit checkpoint/phase2-start..develop` then push `develop`.
User data is not affected by a code rollback. If Phase 2 is ever deployed and then rolled back, raise `VERSION`
again (for example `gym-v75`) so installed apps drop the cached Phase 2 files.
