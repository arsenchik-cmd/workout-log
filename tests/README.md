# Tests

`baseline.js` holds the Phase 1 baseline suite and the Phase 2 regression tests. It serves this checkout on a random local port, runs the app in
headless Chromium (Playwright) and checks existing features. Firebase, Google Fonts and YouTube requests are
blocked, so a test run never reads or writes production data.

```
node tests/baseline.js                 # all tests (~3 minutes)
node tests/check-sw-version.js         # release check: app files changed => sw.js VERSION raised
node tests/baseline.js workout backup  # selected tests
JSON_OUT=result.json node tests/baseline.js
```

Requirement: `require('playwright')` must resolve, with its Chromium installed.

Phase 3B layout and design checks (separate scripts, not part of the 28-test suite):

```
node tests/layout.js <out-dir> [--only home,workout] [--widths 360,390] [--langs he,ru] [--themes dark] [--strict-start]
node tests/components.js <out-dir>     # base-component gallery (tests/components.html)
node tests/dock.js                     # Home action dock
```

| Script | Checks |
|---|---|
| layout.js | 6 screens × he/en/ru × dark/light × 360/390/1280 px, screenshots of the top and the end: sideways scroll, clipped tab labels, tab labels closer than 6 px, tabs under 44 px, dock overlap or clipping, Home start action not visible on the first phone screen (counted with `--strict-start`), content hidden under the bottom bars, page errors |
| components.js | Every `.hx-*` component in 3 languages × 2 themes × 3 widths: clipped text, controls under 44 × 44 px, measured text contrast |
| csp.js | Phase 4B.2: the Content Security Policy in `index.html` (exact sources, inline-script hash, no unsafe script sources, no inline handlers) and, with the policy enforced, no violation across tabs, menu pages and Settings in he/en/ru, the 3D demo, the video iframe, the camera spotter with MediaPipe, photos, backup download, offline reload and the Firebase SDK files (only the MediaPipe usage log is blocked, on purpose) |
| dock.js | Dock on Home above the tab bar, starts a workout with the app's own handler; during a workout it holds Done set / Finish / Add exercise; hidden on other tabs; absent at 1280 px |

| Test | Checks |
|---|---|
| boot | All 5 tabs, menu and settings in he/en/ru, light/dark, 360/390/1280 px: no script errors, no sideways scroll |
| dataPreserved | Loading the app and visiting every tab, then reloading, leaves saved workouts, routines, weigh-ins, measurements and profile unchanged |
| workout | Repeat a past workout, complete all sets, finish: history grows by one, nothing left in progress |
| nutrition | Profile → calorie target, food search, log an amount, suggested menu |
| units | Switching to lbs shows lbs and does not change stored data |
| backup | Copy a backup, restore it into an empty app, same number of workouts |
| bodyMap | Tap a muscle shows its status; flip to back is remembered after reload |
| demo3d | An exercise demo renders the 3D model |
| spotter | Camera spotter opens on a workout exercise (fake camera) and closes |
| xss | Names and notes containing markup are shown as text and never run |
| staticChecks | Every file in the offline list exists; he/en/ru have the same text keys |
| swVersion (P2) | App files changed since production come with a higher `sw.js` VERSION |
| storageFull (P2) | Full storage at finish: no "well done", workout kept, backup holds it, retry saves it |
| storageFullDuringWorkout (P2) | Warning appears during a workout (Russian) |
| storageBlocked (P2) | Blocked storage: app opens and warns (desktop) |
| restTimer (P2) | Exercise menu rest equals countdown; changing it applies |
| newUserRecovery (P2) | No 100% readiness without workouts (he/en/ru); scores kept with history |
| interrupted (P2) | Reload or leave mid-workout keeps done sets |
| offlineFallback (P2) | Offline: uncached files fail cleanly; app and navigation still work |
| swUpgrade (P2) | Production gym-v73 updates to the new version mid-workout without reload or data loss |
| oldBackup (P2) | A backup made by gym-v73 restores fully |
| readinessConsistent (P3B) | QA case (one 50 kg × 10 bench set): Home readiness status and tip never claim full recovery while a muscle is below 90%; number equals the muscle average; full and low cases unchanged (he/en/ru) |
| workoutCard (P3B) | Active workout card in he/en/ru: shows the next set, steppers (2.5 kg / 5 lb, reps ≥ 0) and typing write the same set as the table, 0 reps refused, Done set saves and starts the rest, rest-timer bar fits, earlier sets editable, reload keeps position, Finish from the dock; supersets round-robin; desktop card button; gym mode opens |
| qaEditSync (P3B QA-2) | Editing a done set from its chip, key by key, in he/en/ru: focus and caret kept, chip, header volume/sets and PR badge update at once, same after refresh |
| qaRestTimerClear (P3B QA-3) | After Done set, the rest timer does not cover the card's steppers or the Done set dock, and the steppers are not under the header: he/en/ru at 320×568, 360×640, 360×740, 390×664, 390×844 |
| homeRecoverySuggestion (P3B step 5) | Home in he/en/ru: right after a push session with no plan, it suggests fresh muscles with the reason, keeps "repeat last workout" working, and the coach line agrees; recovered: repeat as before; weekly plan and program day are kept with a recovery note |
| homeLayout (P3B step 5) | Home at 360/390 in he/en/ru: greeting with name, 3 key numbers, one-line notices, 3 recovery rows, today card on the first screen, Open map, first-steps line hides; new user sees no invented numbers |
| programScreen (P3B step 5) | Program in he/en/ru: week card and segments, 7-day strip, Start only on today, week B read-only preview that keeps focus and storage unchanged, strip opens a day, swap works, Start starts this week's session |
| noRawCode (P3B QA-4) | No duplicate text keys, same kind of text value in he/en/ru, and no raw code (`=>`, `${`, `function`, `undefined`, `NaN`, `[object`) on any tab, the program builder (all levels, deload on/off), the A/B preview, settings or coach, in all three languages |
| programDayStatus (P3B QA-4/5) | Program in he/en/ru: an unrelated workout today shows "Workout logged today", not done, and the coach line agrees; done only when every planned exercise has all its planned sets completed (one set short, 3 of 22 sets and 1 of 4 exercises show "Workout logged"); nothing logged shows no marker; history unchanged |
| libraryScreen (P3B step 6) | Exercises in he/en/ru at 360/390: search and one group chip row, list on the first screen, level and equipment filters (sheet, chips, clear), Add from the row, details (muscles, how-to, history, Stats link, recovery, demo), search results open details, no stored change but the workout; new user without recovery |
| recoveryMap (P3B step 6) | Recovery map in he/en/ru: empty history shows no numbers; every muscle's word and colour match its % (below 50 / 50-89 / 90+), counts add up, estimate note; keyboard and figure selection, flip to the back, link to exercises; week mode; no stored change |
| statsScreen (P3B step 7) | Stats overview in he/en/ru at 360: no overflow, tab row scrolls; period switch, estimated max, workouts, volume and records match an independent calculation; focus kept; lift switch; existing sections; no stored change; empty history |
| profileScreen (P3B step 7) | Profile in he/en/ru at 360: tiles match stored values and open their sections; settings list works on the page without a sheet, kg and data unchanged; all settings, reminders, backup file; no-profile state |
| coachSheet (P3B step 7) | Coach in he/en/ru: today's call is the coaching output, facts list, every button has an action, no purple surface, no raw code, questions open; new user |
| qaRecordRules (P3B step 8) | Stats 4-week records and the weekly summary (card and sheet) agree in five cases, including four workouts in a fresh week (0/0); record rule note shown |
| qaCoachSets (P3B step 8) | Coach weekly sets equal Stats' 7-day sets in a first week (6, not 3) and keep the 14-day average with longer history; period named |
| qaSearchResults (P3B step 8) | Exercise search in he/en/ru: no empty or doubled separators; chest machines not tagged "pull" or listed for row/חתירה/тяга |
| a11yScreens (P3B step 8) | Every main screen and sheet at 360 px in he/en/ru: named controls, labelled fields, no duplicate ids, no target under 24 px, lang/dir |
| bkPartialFull (P4A) | A full backup completes a partial copy of the same workout (no duplicate); a partial backup never replaces a full copy; both copies in one file; notes typed further |
| bkRepeatImport (P4A) | he/en/ru: importing the same file three times changes nothing after the first; correct message |
| bkInvalidFiles (P4A) | 13 empty, broken, damaged, wrong-type or newer-format files: no stored key changes, correct message |
| bkConflicts (P4A) | he/en/ru: differently edited copies, same workout under a new id, same start with other sets, different notes: kept as on this device, never duplicated; new workouts in the same file still added |
| bkOversize (P4A) | Pasted text over 10 MB, 20,001 workouts, a file over 10 MB from Open file: refused, nothing changed; a normal file still imports |
| bkSafeRestore (P4A) | Open workout's recovery copy restores once without touching the open workout; an older program does not replace a newer one; v1 backup restores |
| recoveryExportFull (P2.1) | Storage full, workout not finished: the warning's backup holds the open workout |
| recoveryExportBlocked (P2.1) | Storage blocked: same; Try again does not claim success |
| recoveryImport (P2.1) | Restoring that backup twice, where the finished version exists, or then finishing: no duplicate, no overwrite |
| clearFails (P2.1) | History saves but clearing the open workout fails: no duplicate, not shown as open after reopening |
| noDuplicates (P2.1) | Repeated failed finishes and retries create exactly one record |
| retryHonest (P2.1) | Partial recovery keeps the warning; success only when workout and settings are saved |
| retryOtherData (P2.1) | A failed food-log save keeps the warning until it is really saved |

These run in desktop Chromium with simulated storage failures. They do not replace the real-device checks in
`docs/AUDIT_PHASE2.md` section 9.

The service-worker tests cannot block outside requests (Playwright routing disables service workers), so they may
request Google Fonts. They never load Firebase. `swUpgrade` and `oldBackup` extract `checkpoint/v73-baseline` to a
temporary folder.

The suite was checked against deliberate faults (no escaping, saves disabled, restore disabled, a setting not
saved): each made the matching test fail.

## Firestore rules and cloud sync (Phase 4B.1)

These need the official Cloud Firestore emulator (Java 21; v1.19.8 is the last version that runs on Java 21). It is not in
the repository. Download it from Google and check it:
```
curl -o cloud-firestore-emulator-v1.19.8.jar https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar
sha256sum cloud-firestore-emulator-v1.19.8.jar   # 9d43599ed6151199e8d604dc87fac51218e49e5f3a48519b1ae560bbe5e3382d
export FS_EMU_JAR=$PWD/cloud-firestore-emulator-v1.19.8.jar
node tests/firestore-rules.js   # 45 checks of firestore.rules
node tests/sync.js              # 9 end-to-end sync tests of the app
```
The emulator runs project `demo-hyperionx` (a demo project never reaches a real one) with fictional accounts `alice` and
`bob`. `FS_RULES=<file>` runs the rule checks against another rules file. The sync tests replace the Firebase Auth SDK
with a stand-in that issues emulator-only tokens, so real sign-in is not covered.

| Test (tests/sync.js) | Checks |
|---|---|
| firstSyncAndSecondDevice | First sign-in uploads local workouts; a second device receives identical data; Profile shows Synced |
| accountIsolation | Another account gets none of the first account's data; its token cannot query the first account |
| partialThenFull | A partial copy uploaded first never replaces the full one on sign-in; the cloud and the first device are completed |
| offlinePartialDoesNotOverwrite | Started on A, finished on B; A finishes offline with fewer sets and reconnects: no data loss, no duplicate |
| staleCopyRepaired | A less complete copy written by another client is not taken and the cloud is repaired |
| conflictKept | Differently edited copies: each kept, the cloud not overwritten |
| noDuplicates | Three rounds of syncing on two devices: no duplicate workouts locally or in the cloud |
| profileStatusAndErrors | he/en/ru: Synced, Sync failed (local data kept), automatic retry, Synced again |
| signOutStatus | Sign-out keeps the account's data on the device but hidden; Profile shows the device-only status; signing in again brings it back (follow-up behaviour) |
| acctSharedDevice | F6: bob signs in on alice's device: sees, uploads and syncs none of her data (workouts, profile, body weight); alice's cloud unchanged; alice gets everything back |
| acctGuestConsent | Data without an account: Cancel (nothing uploaded, signed out), Keep separate (nothing uploaded, shows again after sign-out), Add when the account also has data kept here |
| acctPendingOffline | Finished offline, signed out offline with the pending-upload warning, another account signs in: nothing reaches it; the workout uploads when its account returns |
| acctActiveWorkout | An unfinished workout is noted at sign-out, hidden from the next account, and continues when its account returns |
| acctSwitchMidSync | Sign-out while a download is in flight: the reply never reaches the next owner's data |
| acctSimultaneousWrites | Two devices of one account, one of another, and a stale client write at the same moment: converge, full workout kept, accounts isolated |
| acctTwoTabs | Signing out in one tab reloads the other, which cannot write the account's data back |
| acctUpgrade | From earlier versions: a signed-in device keeps its data with that account; a signed-out device with data asks first |
| acctStorageFull | Storage too full to put the data aside at sign-out: signed out, data locked in place (nothing shown, nothing deleted); bob signing in is signed out again and gets nothing; alice gets her data back (gym-v93; before: stayed signed in) |
| acctSessionEndFull | The session ends while the app runs with storage full: locked at once and after reloads; bob blocked; once space is freed the next start puts alice's data aside |
| acctCrashRecovery | Records every storage step of a sign-out (with an open workout and kept data without an account) and starts a fresh device at each step: no journal left, nothing lost, doubled, mixed, shown or stranded |
| acctTabsDelayedWrite | A tab that misses the switch notice writes (and has a download in flight) after another tab signed out: refused, reloaded, nothing reaches the data without an account |
| acctTabsSimultaneous | Two tabs sign out at the same moment, offline, with an upload pending: one switch, nothing doubled or mixed, the upload reaches alice on return |
| acctPhotos | IndexedDB photos: uploaded to the owner only, not in the backup, not visible or uploaded for bob, image kept when bob deletes a shared id, back for alice |
| acctLegacy | Legacy data synced before (owner uncertain): hidden at the update with a notice; bob gets nothing; the same email without cloud evidence gets nothing; with evidence it is offered (Keep hidden / Add from Settings) and the hidden copy is kept; reopened gym-v93 guest copy hidden; storage full locks; genuine guest data stays visible; unreadable sync record; expired and mismatched old sessions |

`tests/stale-client.js [old-ref]` (no emulator) serves the real gym-v73 files from `main`, then this checkout, on one local
origin, and measures what a release reaches: an open old tab keeps the old code, a new tab gets the new code (two
versions side by side), the old tab ignores the switch notice, a reload or the first online start updates, an offline
app stays old, old data stays intact and unassigned. 10 checks; Firebase switched off; it adds and removes a temporary
git worktree.
| acctTexts | he/en/ru: choice sheet title, 44 px buttons inside a 360 px screen; closing the sheet holds sync with the right status and uploads nothing |

The sign-in helper answers the "Data on this device" sheet explicitly (Add, unless a test says otherwise), so the first 9
tests keep their original meaning with the consent step that the follow-up added.
| authMessages | Phase 4B.2: password reset and sign-in answers never reveal whether an account exists; new accounts need 8+ characters; existing 6-character passwords still sign in |
| legacyNotProof | Phase 4C: email + content hash is not proof of ownership: a previously mixed account and identical records get no offer, no upload, and the hidden copy stays complete |
| acctTabsSwitchRace | Phase 4C: two tabs sign in with two different accounts at the same moment: one owner, no half-done switch, no data across accounts (run with and without Web Locks) |

**Without Web Locks (Phase 4C):** `SYNOLOCKS=1 node tests/sync.js acctTwoTabs acctTabsDelayedWrite acctTabsSimultaneous acctTabsSwitchRace acctSwitchMidSync acctSimultaneousWrites acctActiveWorkout acctPhotos acctUpgrade acctCrashRecovery` runs the switching and multi-tab tests as a browser without `navigator.locks` (journal-only fallback). A simulation in Chromium, not Safari.

**Real Firebase (Phase 4C):** `node tests/real-firebase.js --emulator` validates the rule checks on the emulator; `HX_TEST_CONFIG=test-config.json node tests/real-firebase.js [--app <staging for the test project>]` runs everything against a separate Firebase test project (never production; the script refuses the production project and key). See `docs/PHASE4C_REAL_DEVICE_TESTING.md`.

**Live staging check (Phase 4C):** `node tests/staging-live.js <site folder from tools/build-staging.sh> [https://hyperionx-staging.github.io]` checks the live (or locally served) staging site in he/en/ru: label, version.json, service worker, Firebase mode, workout flow, Home and Program, no page errors. Expectations come from the folder's `version.json`: Firebase "disabled" expects no config; "test:<id>" expects the " · TEST FIREBASE" label, the test project's config (never `hyperionx` or the production key) and a CSP frame-src with only that project's auth domain. In both modes there must be no Firebase or Google sign-in request while signed out, and no request naming the production project or key. Results on gym-v98 · 8777ddc: TEST FIREBASE live 90/90; disabled build 87/87; disabled expectations against the TEST FIREBASE site fail (9), a production key in the config fails, a production mode is refused.

**Locked-screen timer simulation (Phase 4C):** `node tests/timer-suspend.js` moves the clock while the app's timers are stopped (as a locked phone does), reloads during a rest, and passes the end while "locked". A desktop simulation, not a phone (checklist D7).
