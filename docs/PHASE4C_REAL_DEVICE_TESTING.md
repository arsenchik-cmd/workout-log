# Phase 4C — Real-device and integration testing

Status: development only. Production (gym-v73, `main` = `a8ef147`) unchanged; no production Firebase setting changed,
no rules deployed, no merge.

## 1. What was and was not tested — read this first

| Kind | Meaning | This phase |
|---|---|---|
| **Automated** | Scripts in `tests/` run in this environment: desktop Chromium (headless), the official Firestore emulator, a stand-in Firebase SDK | Run; results in section 8 |
| **Simulated** | Chromium with a phone-sized viewport, fake camera, Web Locks removed, offline switch, reduced motion | Run; results in section 8. **Not evidence for real phones** |
| **Real Firebase** | A separate Firebase test project with fictional accounts | **NOT PERFORMED.** Needs the owner to create the project (section 2). Harness ready (`tests/real-firebase.js`) |
| **Physical device** | iPhone Safari / Home Screen app, Android Chrome / installed app | **NOT PERFORMED.** No device available here. Checklist: `docs/PHASE4C_DEVICE_CHECKLIST.md` |

No physical-device or real-Firebase check is claimed as passed anywhere in this phase.

| Checkpoint | Commit |
|---|---|
| `checkpoint/phase4c-start` | `3280124` (gym-v96, Phase 4B.2 approved for development) |
| `checkpoint/phase4c-legacy` | legacy recovery review (gym-v97) |
| `checkpoint/phase4c-weblocks` | Web Locks fallback fix and tests |
| `checkpoint/phase4c-harness` | real-Firebase harness, staging build script |
| `checkpoint/phase4c` | checklist, documentation (= `develop`) |

## 2. Isolated Firebase test environment — owner setup (exact steps)

Why the owner: creating a Firebase project needs the owner's Google account; the developer has no console access by design.
Everything below is in a **new, separate** project. Do not change anything in the production project `hyperionx`.

1. https://console.firebase.google.com → **Add project** → name `hyperionx-test` (Firebase may add a suffix; note the
   final project ID) → Google Analytics **off** → Create.
2. **Build → Authentication → Get started → Sign-in method**: enable **Email/Password** (not the email-link option) and
   **Google** (choose a support email) → Save.
3. **Authentication → Settings**:
   - **Authorized domains**: add `hyperionx-staging.github.io`; remove `localhost`.
   - **User actions**: turn on **Email enumeration protection** (if shown as off).
   - **Password policy**: enforcement **Require**, minimum length **8** (the test project tests enforcement; production
     should start with Notify, see `docs/PHASE4B2_SECURITY_HARDENING.md` 2.3).
4. **Build → Firestore Database → Create database** → **Production mode** → location: the same as production → Enable.
5. **Firestore → Rules**: replace the text with the repository's `firestore.rules` (branch `develop`) → **Publish**.
   This is the test project only.
6. **Project settings (gear) → General → Your apps → Web (</>)** → nickname `hyperionx-test-web`, no Hosting →
   Register → copy the `firebaseConfig` values into a file `test-config.json`:
   `{"apiKey":"…","authDomain":"<id>.firebaseapp.com","projectId":"<id>","storageBucket":"…","messagingSenderId":"…","appId":"…"}`.
   These values are not secret, but they are for the test project only.
7. https://console.cloud.google.com → select the test project → **APIs & Services → Credentials** → the browser key
   ("auto created by Firebase") → **API restrictions: Restrict key** → only **Identity Toolkit API**, **Token Service
   API**, **Cloud Firestore API** → **Application restrictions: Websites** → `https://hyperionx-staging.github.io/*`
   and `https://<id>.firebaseapp.com/*` → Save (takes up to 5 minutes).
8. A **fictional Google account** created only for testing (not a personal account) for the Google sign-in rows.
9. Send **only** the public web configuration (`test-config.json`) to the developer. **Never send** passwords (of the
   Google account or of test accounts), private keys, service-account JSON files or any other credential; the developer
   does not need them and will not accept them. Then approve: (a) building staging for the test project
   (`HX_TEST_FB=test-config.json tools/build-staging.sh <commit> <dir>`; the build refuses the production project and key and
   puts "TEST FIREBASE" in the staging label and the test auth domain in the CSP), (b) running
   `HX_TEST_CONFIG=test-config.json node tests/real-firebase.js --app https://hyperionx-staging.github.io`.
   Staging returns to "Firebase disabled" afterwards on request.
10. When testing is over: delete the test project (Project settings → General → Delete project) or keep it for later phases.

## 3. Integration verification (real Firebase) — prepared, not performed

`tests/real-firebase.js` (refuses the production project and key; creates fictional accounts with random addresses
`hx-test-<random>-<n>@example.com` and random passwords that are never printed; deletes the accounts at the end):

| Area | Checks | Run here |
|---|---|---|
| Authentication | Email/password sign-up and sign-in; token refresh | Needs the project |
| Enumeration | Same error for wrong password and unknown email; password reset for an unknown email does not say so; `createAuthUri` does not reveal accounts | Needs the project |
| Password policy | 7 characters refused at sign-up (Require mode) | Needs the project |
| API key | Refused from another website (referrer) and for a non-Firebase API (API restriction) | Needs the project |
| Firestore rules | Owner write/read/query; another account cannot read, query or write; signed out refused; no delete; unknown shape refused; photos: owner write/read/delete, others refused | **13/13 on the emulator** (validates the script); deployed test rules need the project |
| App (browser, staging for the test project) | Sign-up in the app and first sync; second device receives a workout; second account on the same device gets nothing of the first; real Firebase SDK under the CSP with no violation | Needs the project |
| Manual only | Google sign-in popup (Safari, Chrome, installed apps), receiving the reset email, photo sync between real devices | Checklist section 5–6 |

Network note for the developer environment: the Google APIs (`*.googleapis.com`) are reachable from here, so the
harness can run here once the project exists; `<id>.firebaseapp.com` (Google popup) is not, which is one more reason
the popup is a manual check.

## 4. Legacy ownership recovery review (gym-v97)

QA requirement: an email match and content hashes must not be treated as conclusive proof of ownership.

**Finding L1 (fixed):** gym-v94–v96 offered hidden legacy data to a signed-in account when the email matched and at
least one record hash matched that account's cloud. Two cases pass that check without proving ownership:
1. **Previously mixed account** — a gym-v73 device signed in as bob uploaded alice's on-screen workouts into bob's
   account (F6). Bob's cloud then holds alice's records with exactly the hashes the device synced, and the device's
   sync record names bob. gym-v96 offered alice's never-uploaded workout to bob (test `legacyNotProof` fails on gym-v96:
   "previously mixed account: hidden legacy data offered to bob on email + hash").
2. **Identical records** — the same backup restored in two accounts gives identical records (same ids, same content);
   an email that was reused or mistyped then also matches.

**Change:** the offer is removed (`acctLegacyCheck`, `acctLegAsk`, `acctLegAdd`, the Settings button and their
strings). Hidden legacy data stays isolated: never shown, uploaded, merged or offered. Nothing is deleted and no
storage format changes (the hidden copy `gym.acct.~<id>.*` is the same as in gym-v94). The signed-out note now says the
owner cannot be established with certainty. Genuine guest data is unchanged.

**Recovery is an owner decision** (not implemented, needs approval in a later phase): for example a support procedure
that exports a hidden copy as a backup file for a person who can show it is theirs, reviewed by the owner.

Tests: `legacyNotProof` (both cases: not offered, nothing uploaded or shown, hidden copy complete and unmarked) and
`acctLegacy` (evidence case now expects isolation).

## 5. Web Locks fallback and simultaneous account switching

Simulation: `SYNOLOCKS=1` makes every page a browser without Web Locks (as Safari before 15.4) by removing
`navigator.locks` before the app loads; the test asserts the mode. All switching and multi-tab tests were run in this
mode as well as normally.

**Finding W1 (fixed):** without Web Locks, two tabs that sign out at the same moment both wrote their switch journal
entry and each reloaded on the other's storage event, abandoning the entry that remained; the next start rolled it back.
Result: no data lost and the state stayed consistent (Firebase sign-out runs only after the switch), but **the sign-out
the user asked for silently did not happen** and the signed-in account's data stayed on screen. Reproduced by
`acctTabsSimultaneous` with `SYNOLOCKS=1` ("after simultaneous sign-out: kept , keys gym.acct.txn"); with Web Locks it
passes.
**Fix:** a tab whose own journal entry is the one in storage ignores storage events about the journal and finishes its
switch; the other tab sees a different id and reloads as before (`acctMine` in `js/app.js`).

**New test `acctTabsSwitchRace`:** two tabs sign in with two different accounts at the same moment. Whatever order
wins: exactly one owner, no half-done switch, neither account's data in the other's cloud or kept copy, no tab showing
the other account's data. Repeated 5 times with and 5 times without Web Locks before the fix (both winners occurred), and
again after it (section 8).

Limits: the simulation removes the API from Chromium; it does not reproduce Safari's own storage-event timing. The
physical check is checklist section 5 on an iPhone with iOS 15.3 or earlier, if available.

## 6. Physical devices: D1–D9 and the full checklist

`docs/PHASE4C_DEVICE_CHECKLIST.md`: D1–D9 for iPhone Safari, iPhone Home Screen app, Android Chrome and Android
installed app; all three languages and both themes on every screen; offline, workout persistence, backup recovery,
locked-screen timers, service-worker updates, two tabs; camera spotter, real video playback, 3D demos and the B5 arm
review; account isolation on a shared device; real Firebase sign-in, Google sign-in, password reset. Every row is
**not performed**.

## 6a. Checklist revision 2 (QA review of gym-v98)
- Storage-full tests (D2, D3, D9, A4) separate saved data (finished before storage was full) from unsaved data (finished
  while full), use the app's exact messages, and require the backup file to be found and checked for both workouts
  **before** the app is closed, reloaded or left.
- Storage is filled with a staging-only page, `hx-test-fill.html` (`tools/staging/`, copied by `tools/build-staging.sh`;
  not part of the app or production). It adds filler entries (`__hxfill.*`) until the browser refuses more and removes
  them again; it never reads or changes app data. The staging label links to it (needed for the iPhone Home Screen app,
  which has no address bar and its own storage). Checked in Chromium (desktop, not a phone): label link, fill, the
  app's warning and "Workout not saved yet", backup content, freeing in a second tab and "Try again", the same-tab route.
- Version upgrade (D1, O8, O9): clean test state or a clean browser profile on the isolated staging origin, and the
  on-screen version label (`STAGING · gym-vNN · commit`, part of the page actually running) checked at each step; the
  sign-out text is no longer used as the version check. gym-v73 for D1 is built from `a8ef147` with the same script.
- Every test has an ID, numbered steps and an expected result; results are recorded only in
  `docs/PHASE4C_DEVICE_RESULTS.md`.

Observations from preparing revision 2 (not changed in this phase; for the owner):
- **N1:** the backup file is still named `tork-backup-<date>.json` (a name from before the rename to HYPERIONX).
- **N2:** freeing storage from another page in the same tab reloads the app, which drops anything held only in memory;
  this is why the backup must be verified first. An iPhone Home Screen app user cannot free this storage from outside the
  app at all (it is the site's own storage limit, not the phone's free space); the app's own way out is the backup and
  deleting data in the app. Product decision, not a test change.
- **N3:** a small edit (marking a set done) can still be saved into a full storage; the reliable unsaved case is
  finishing a workout. The checklist asks testers to record what the app says rather than assume.

## 7. 3D demonstrations and B5

The five exercises flagged in Phase 1 (Squat, Pull-ups, Chin-ups, Overhead press, Incline bench press) were rendered at
four moments of the movement from the side and the front (headless Chromium, software WebGL), as contact sheets for a
coach review: `B5_side_view.png`, `B5_front_view.png` (in the Phase 4C report). Developer observations, **not** a coach's
judgement: squat hands hold the bar behind the neck (back squat); pull-ups and chin-ups lean back with the legs forward
and the feet near the floor at the bottom of the movement; overhead press bar path passes in front of the face; incline
press arms reach above the shoulders. **B5 stays open** until reviewed by a coach or against reference video
(checklist section 4). No animation was changed (no redesign in this phase).

## 8. Results

### 8.1 Automated and simulated (this environment, gym-v98 `develop`)
| Suite | Kind | Result |
|---|---|---|
| `firestore-rules.js` (proposed rules, emulator) | Automated | 45/45 |
| `real-firebase.js --emulator` (harness rule checks) | Automated | 13/13, 8 skipped (need the real project) |
| `csp.js` | Automated / simulated | 18/18 |
| `sync.js` (account isolation, sync, legacy, auth messages, switch race) | Automated, stand-in Firebase SDK + emulator | 28/28; crash replay 42 points, 0 problems |
| `sync.js` switching and multi-tab tests with `SYNOLOCKS=1` | Simulated browser without Web Locks | 10/10; crash replay 0 problems; `acctTabsSimultaneous` + `acctTabsSwitchRace` repeated 4× in each mode: all pass (both race winners seen) |
| `stale-client.js` (gym-v73 → new, service worker) | Automated with the real gym-v73 files | 10/10 |
| `baseline.js` (all screens he/en/ru, light/dark, 360/390/1280 px, offline fallback, service-worker upgrade, backup and restore, storage full/blocked, rest timer, 3D demo, spotter with fake camera) | Simulated | 52/52 (see 8.4) |
| `timer-suspend.js` (new): rest timer with time moving while the app's timers are stopped (locked screen), app killed and reopened, end passed while locked | Simulated | 5/5 (control run: an on-time end chimes, so the "no late chime" check is not vacuous) |
| `dock.js` | Simulated | 16/16 |
| `components.js` | Simulated | 18 pages, 0 problems |
| `layout.js --strict-start` | Simulated | 126 screenshots, 0 problems |
| Live staging checks | Automated against the deployed staging | see the report |

### 8.4 A date-dependent test defect found and fixed
`baseline.js statsScreen` failed on 2026-12-25 ("he: workouts 35 != 36") on gym-v98 **and on gym-v96**: the seeded workout
84 days back fell exactly on the default 12-week boundary, and the app computes its window a few milliseconds after the
test's expected values, so it (correctly) left out a workout the test counted. It only shows on dates where the boundary
day is a seeded weekday. Fix in the test only: seeded workouts are placed one hour inside their day. The app is unchanged.

### 8.2 Real Firebase
Not performed (section 2 not done yet).

### 8.3 Physical devices
Not performed. No row of `docs/PHASE4C_DEVICE_CHECKLIST.md` has a result.

## 9. Findings

| ID | Finding | Status |
|---|---|---|
| L1 | Email + hash treated as proof; a previously mixed account was offered another person's hidden data | Fixed (gym-v97): offer removed, data isolated |
| W1 | Without Web Locks, simultaneous sign-out in two tabs silently did not happen | Fixed (gym-v97) |
| H1 | The staging build script lived outside the repository | Moved to `tools/build-staging.sh`, with a guarded test-project option |
| V1 | Real video playback could not be checked here (the environment's network blocks YouTube); the CSP allows the frame (Phase 4B.2) | Manual check |
| B5 | Arm positions not reviewed by a coach | Open; sheets prepared |
| RF | Real Firebase not tested | Open; owner setup in section 2 |
| PD | Physical devices not tested | Open; checklist |

## 10. Rollback
- `develop`: `git reset --hard checkpoint/phase4c-start` (gym-v96), or a substep checkpoint.
- Legacy offer: gym-v97 only removes it; rolling back to gym-v96 brings back L1.
- W1 fix: revert the `acctMine` change; the fallback race returns (no data loss).
- Devices: gym-v97 keeps every storage format of gym-v94–v96; rolling back to gym-v94+ is safe for data.
- Test project: delete it in the Firebase console; staging back to "Firebase disabled" with the default build.
