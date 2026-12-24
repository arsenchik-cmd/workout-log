# HYPERIONX — Phase 4B.1: Firebase security and cloud sync integrity

| Item | Value |
|---|---|
| Start checkpoint | branch `checkpoint/phase4b1-start` → `c0e572c` (gym-v90, approved Phase 4A) |
| Version | `gym-v91` (`develop` and staging only; staging has Firebase switched off) |
| Production | Not changed: no rules, credentials, permissions, `main` or deployment were touched |
| Production rules | **Not available to this session.** No read access to the Firebase project exists here (no console, CLI or API credentials). Requested from the owner, see section 6 |
| Test environment | Official Cloud Firestore emulator v1.19.8 (Google, `storage.googleapis.com/firebase-preview-drop`, SHA-256 checked), project `demo-hyperionx`, fictional accounts `alice` and `bob`, fictional data |

**Production security is not verified.** Everything below was tested on the emulator with the proposed rules. The rules
deployed in the real project are unknown until the owner provides them, and must be reviewed and tested before any claim
about production.

## 1. Audit

### 1.1 Authentication (`js/app.js`, `syLoadSdk`, `SY_ACT`)
- Firebase Auth compat SDK, vendored in `js/vendor/` (`@firebase/app-compat` 0.5.24, `@firebase/auth-compat` 0.6.18),
  loaded only when the user opens sign-in or is signed in. Not loaded inside Claude or on staging (`HX_FB=null`).
- Sign-in: Google (popup), email and password (sign-up, sign-in, password reset email). Password minimum 6 characters
  in the form (Firebase's default policy).
- The ID token is sent as `Authorization: Bearer` on every Firestore REST request (`syFetch`); the SDK refreshes it.
- Locally stored: `gym.sync` holds uid, email, display name, sync bookkeeping. No tokens or passwords are stored by the app
  (the SDK keeps its own session in IndexedDB).
- Config `js/fb-config.js`: public web config of project `hyperionx` (API key, auth domain, project id, storage bucket,
  sender id, app id). Public by design; protection depends on the rules and on the key restrictions (Phase 4B.2).

### 1.2 Firestore data paths (REST, `firestore.googleapis.com/v1`)
| Path | Written by | Fields | Operations the app uses |
|---|---|---|---|
| `users/{uid}/d/{kind~id}` | `syPush` | `k` kind (`w r b m c s p kv`), `j` record JSON, `x` deleted, `u` client time (ms), `s` server time | commit (update with server-time transform), `runQuery` on `d` ordered by `s` (incremental) |
| `users/{uid}/p/{photoId}` | `syPhotos` | `th`, `full` (base64 JPEG) | commit (update), GET by id, delete |

Lists: `gym.hist` (w), `gym.routines` (r), `gym.bw` (b), `gym.meas` (m), `gym.cardio` (c), `gym.stretch` (s),
`gym.photos` (p). Single values (`kv~<key>`): `gym.settings`, `gym.program`, `gym.lang`, `gym.cur`, `gym.profile`,
`gym.food`, `gym.myfood`. The write shape is identical in production gym-v73 (`a8ef147`) and unchanged since sync was
introduced (`4e67012`). No other collection, no Cloud Storage, no Functions.

The `wcol`/`rcol` listeners (`data/users/...`) use the Claude artifact runtime (`window.claude.use('db')`), not Firebase;
they are inactive outside Claude and out of scope.

### 1.3 Security rules
- Not in the repository (S1), and not readable from this session. Their per-user isolation could not be reviewed.
- Proposed: `firestore.rules` and `storage.rules` (section 2), tested on the emulator (section 4).

### 1.4 Sync logic: findings
| # | Finding | Severity | Status |
|---|---|---|---|
| F1 | **Sign-in replaces a full workout with a partial cloud copy.** On first sync of a device, a remote copy always replaced the local one for the same id (no local edit flag), so a device holding the finished workout lost its completed sets to a partial copy uploaded earlier (e.g. started on one device, finished on another). Test `partialThenFull`: 7 sets became 2 | Data loss | Fixed |
| F2 | **A stale or less complete copy written by another client is taken.** A device whose full copy was in sync accepted any newer cloud version, even one with fewer completed sets (an older client, a recovery copy). Test `staleCopyRepaired` | Data loss | Fixed: the fuller copy is kept and uploaded again, which repairs the cloud |
| F3 | **A differently edited copy overwrites the device's copy.** Test `conflictKept` | Data loss (silent) | Fixed: each device keeps its copy, the cloud copy is not overwritten (same rule as Phase 4A) |
| F4 | **A failed upload is never retried**, although the status says "Trying again soon". The pending keys were cleared before the upload; after an error or going offline they were only uploaded again after another change to the same data or a reload. Test `profileStatusAndErrors` | Data not saved to the cloud | Fixed: pending data stays pending and is retried after 15 s, doubling to 5 min; a failed first sync is retried too |
| F5 | **Upload before download lets a partial copy overwrite the cloud.** With F4 fixed, a device that finished a partial copy offline uploaded it on reconnecting before seeing the full one (proved by test `offlinePartialDoesNotOverwrite` with the old order: cloud 2 sets instead of 5) | Data loss | Fixed: workouts are uploaded after the download; other data keeps its order |
| F6 | **Shared device: the next account receives the previous account's data.** Signing out keeps all data on the device (by design, nothing is lost). If a different account then signs in on that device, its first sync uploads everything on the device, including the previous account's workouts and profile, into the new account. The rules cannot prevent this; it is the client's decision | Privacy (cross-account, same device) | **Fixed in the follow-up (gym-v92), section 9** |
| F7 | Single values (settings, program, profile, food log) are last-writer-wins by the client's clock `u`; a device with a wrong clock can win or lose an edit | Integrity (minor) | Unchanged, documented |
| F8 | Other lists (routines, body weight, measurements, cardio, stretching, photo list) are last-writer-wins per record | Integrity (minor) | Unchanged, documented |
| F9 | The storage bucket is configured but unused | Hardening | `storage.rules` deny-all proposed |
| F10 | No App Check; any client with a valid account token can call the API | Hardening | Phase 4B.2 |

## 2. Exact proposed changes

### 2.1 `firestore.rules` (new file, not deployed)
- Deny by default. Only `users/{uid}/d/*` and `users/{uid}/p/*` are reachable, and only when `request.auth.uid == uid`.
- `d`: get and list (the incremental query) for the owner; create and update only with exactly the fields
  `k j x u s`; `k` one of the 8 kinds; document id `<k>~…`; single-value ids limited to the 7 synced keys; `j` string,
  `x` bool, list tombstones empty, `u` int, `s` must be the request time (no client-chosen server time); delete denied
  (the app uses tombstones).
- `p`: get, create, update, delete for the owner; list denied (the app reads by id); exactly `th` and `full`, thumbnail
  ≤ 300,000 characters, image ≤ 1,048,576 (Firestore's own document limit).
- Compatible with every write of production gym-v73 and of this version (same shape; checked in code and by test).

### 2.2 `storage.rules` (new file, not deployed): deny all.

### 2.3 `js/app.js` (sync, `syPull`, `syRun`, new `syWk`)
- `syWk(local, remote)`: `remote` / `local` / `same` / `conflict` by completed sets (Phase 4A `bkCovers`).
- `syPull`, workouts only: fuller remote copy taken; fuller local copy kept and queued for upload; conflict kept as on
  this device without overwriting the cloud; same sets → existing rules (notes, local edit wins).
- `syRun`: workouts uploaded after the download; failed uploads stay pending; retry 15 s doubling to 5 min; failed first
  sync retried. Error text unchanged ("Sync failed. Trying again soon." is now true).
- No change to storage keys, the cloud document format, sign-in, backup format or any screen.

### 2.4 Tests (new)
- `tests/fs-emu.js`: starts the emulator jar (`FS_EMU_JAR`) with the rules; unsigned emulator-only tokens.
- `tests/firestore-rules.js`: 45 checks (section 4).
- `tests/sync.js`: 9 end-to-end tests of the real app on two devices for one account and one for another account.

## 3. What is not covered
- The real Firebase Auth service (Google popup, email sign-in, password reset): replaced in `tests/sync.js` by a
  stand-in that returns emulator tokens. Real sign-in must be checked on the real project.
- The deployed production rules and console settings: unknown (section 6).
- Photo sync end to end (rules for photos are tested; the app's photo upload is not, it needs camera images in IndexedDB).
- Real devices, real networks, background tabs, iOS storage eviction.

## 4. Test results (emulator)
| Run | Result |
|---|---|
| `tests/firestore-rules.js` with `firestore.rules` | **45/45** |
| Same checks with an allow-all rule set | 13/45 (the checks detect missing isolation) |
| Same checks with an "any signed-in user" rule set | 17/45 (the checks detect cross-account access) |
| `tests/sync.js` (real app, 2 devices + another account) | **9/9** |
| `tests/sync.js` on the code before Phase 4B.1 (`c0e572c`, same rules) | 5/9: `partialThenFull` (7 sets became 2), `staleCopyRepaired`, `conflictKept`, `profileStatusAndErrors` (failed upload never retried) fail |
| `offlinePartialDoesNotOverwrite` with the retry fix but the old upload order | fails: cloud 2 sets instead of 5 (proves F5) |
| F6 probe (scratch script, not in the suite) | Confirmed: after alice signs out and bob signs in on the same device, bob's account holds alice's workout and profile |

Rule checks: own records (write in the app's shape incl. single-value tombstones, update, get, incremental query);
signed out (read, query, write: denied); another account (get, query, list, overwrite, create, delete, photo read,
photo write, photo delete, collection-group query: denied); a batch with one foreign write is rejected whole; record
shape (extra or missing field, unknown kind, id not matching kind, unknown single-value key, list tombstone with content,
client-chosen server time, wrong type); photos (own upload/read/delete allowed, list denied, oversized thumbnail or image
not stored, an image near the document limit still accepted); every other path denied.

Sync tests: first sign-in uploads and a second device receives identical data; account isolation; started on one device
and finished on another; finished offline with fewer sets and reconnected; stale partial copy from another client
repaired; conflict kept; three rounds of syncing without duplicates; Profile status (Synced / Sync failed / back to
Synced after the automatic retry) in he, en and ru with local data kept; sign-out keeps data and shows the device-only
status.

## 5. F6 options (for the owner's decision; not implemented)
1. On sign-in to account B on a device last synced with account A: do not upload; ask "This device has data from another
   account: keep it separate (sign in with A) / add it to B / start empty on this device (download a backup first)".
2. On sign-out: offer "Remove this account's data from this device" (with backup).
Either needs new screens and texts, so it was not added in this phase.

## 6. Deployment prerequisites (owner)
1. Provide the current production rules: Firebase console → Firestore Database → Rules (copy the text), and Storage →
   Rules if Storage is enabled. Or read the active release through the Firebase Rules API (`projects.releases.get`, then `projects.rulesets.get`) with the owner's credentials.
2. Review the difference against `firestore.rules`; check the console's rules playground for one real account (read own
   data allowed, another uid denied, signed out denied).
3. Deploy the rules to the real project only after approval (`firebase deploy --only firestore:rules,storage` with a
   `firebase.json` pointing at the two files, or paste in the console). Keep the previous rules text for rollback.
4. After deploying: sign in on a test account in production, sync, confirm Profile shows "Synced"; watch the console's
   rules metrics for denied requests for a week.
5. Ship the app change (gym-v91) only together with or after the rules, and only after real-device checks.

## 7. Phase 4B.2 (documented, not started)
- **API key restrictions** (Google Cloud console → Credentials → the browser key): HTTP referrers
  `https://arsenchik-cmd.github.io/*` and `https://hyperionx.firebaseapp.com/*` (auth handler), plus staging only if Firebase
  is ever switched on there; API restrictions to Identity Toolkit API, Token Service API and Cloud Firestore API.
- **Auth settings**: authorized domains (production, `hyperionx.firebaseapp.com`, remove unused ones), email enumeration
  protection, password policy (longer than 6), consider App Check (reCAPTCHA Enterprise) for Firestore.
- **Content-Security-Policy** (S3): the app uses inline event handlers (`onsubmit="return false"` in the sign-in form) and
  inline styles; needs `connect-src` for `firestore.googleapis.com`, `identitytoolkit.googleapis.com`,
  `securetoken.googleapis.com`; `frame-src` for `hyperionx.firebaseapp.com` (Google sign-in) and YouTube; `img-src` for
  `i.ytimg.com`; fonts from `fonts.gstatic.com`; `script-src 'self'` plus `apis.google.com` for the Google popup. GitHub
  Pages cannot send headers, so it must be a `<meta http-equiv>` policy (no `frame-ancestors`, no reporting).

## 8. Rollback
- `develop`: `git reset --hard checkpoint/phase4b1-start` (`c0e572c`, gym-v90) or `git revert` the Phase 4B.1 commit.
- Rebuild staging from that commit. Production needs nothing (nothing was deployed or changed there).
- If the proposed rules are later deployed and cause problems: paste the previous rules text back in the console
  (prerequisite 1 keeps it).

## 9. Follow-up: shared-device account isolation (F6), gym-v92

| Item | Value |
|---|---|
| Start checkpoint | branch `checkpoint/phase4b1f-start` → `e745c5b` (gym-v91) |
| Product decision (owner) | Never automatically transfer one account's local data to another account |
| Version | `gym-v92` (`develop` and staging only) |

### 9.1 Design (no storage migration)
- The app's normal storage keys (the *workspace*) always hold exactly one owner's data: one account (`gym.owner` = uid)
  or data not linked to any account (*guest*, no `gym.owner`).
- Every other owner's data is kept unchanged under `gym.acct.<owner>.<key>` (guest: `gym.acct.-.<key>`) with
  `gym.acct.<owner>.meta` (email, name, time, the keys kept). It is never shown, uploaded or synced until that owner
  signs in again. Nothing is deleted automatically.
- Account data (23 keys): the 14 synced keys, the sync record `gym.sync` (so pending uploads resume), the rest timer,
  cardio session, velocity history, week-seen marker, open program day, last backup date, getting-started flag, last
  cardio type. Device preferences stay: theme, install hint, body-map side, stats tab, sync banner snooze. Photo images
  stay in IndexedDB by id; only the owner's photo list makes them visible (no code deletes unlisted images).
- Every switch stops sync, blocks all storage writes (`acctSwitching`), moves the data and **reloads the page**, so
  nothing of the previous owner stays in memory, timers or pending requests. Moving the current data aside is all or
  nothing: if storage is too full, nothing changes and the user is told.
- No existing key changes its format; devices upgrade without a migration. Old versions (rollback) simply do not see
  kept data (it stays in storage untouched).

### 9.2 Behaviour
| Situation | Result |
|---|---|
| Upgrade, signed in | The data stays with that account (it is already in it); sync continues |
| Upgrade, signed out with data | Treated as data without an account: the next sign-in asks |
| Sign in, the workspace is that account's | Normal sync |
| Sign in, empty workspace | That account's kept data opens if any, else an empty workspace; the cloud fills it |
| Sign in, data without an account on the device | Sheet "Data on this device": **Add to my account** (moves it in; if the account also has data kept here, lists are joined by id with the fuller-workout rule and the account's single values win), **Keep separate** (it stays as guest data and shows again after signing out), **Cancel sign-in**. Closing the sheet keeps everything on hold: no sync, Profile says "Choose what to do with the data on this device" |
| Sign in, another account's data on screen (e.g. it was signed out elsewhere) | That data is put aside without asking; never transferred |
| Sign out | The account's data (with pending uploads and an unfinished workout) is put aside; data without an account (or an empty workspace) opens; the confirmation says how many changes are not uploaded yet and that an unfinished workout is kept |
| Session ends elsewhere (signed out in another tab, token revoked) | Same as sign out |
| Return to the account | Its data opens exactly as left; pending uploads go out on the first sync |
| A download in flight while switching | Its reply is discarded (`syFetch`/`syPull` check the switch), the page reloads |
| Two tabs | A switch in one tab makes the others reload (`storage` event), so they cannot write the previous owner's data back |
| Unsaved local writes (storage failing, Phase 2.1) | Switching is refused until they are saved, so they cannot land in the wrong owner's data |
| Signed out, settings | "Kept on this device for: <emails>. Sign in to open it." |

### 9.3 Simultaneous writes
`acctSimultaneousWrites`: two devices of one account and a device of another account sync at the same moment while a
fourth client writes a new record and a stale partial copy. Result: both devices of the account end with the same four
workouts, the full workout keeps all 7 sets on both devices and in the cloud, the other account holds only its own
record. Firestore applies each commit atomically per document (last write wins per document); the Phase 4B.1 merge makes
the result converge on the fuller copy.

### 9.4 Stale gym-v73 clients during the release
- gym-v73 (production) writes the same document shape, so the proposed rules accept it; the server cannot tell it apart
  and cannot block it without breaking its sync.
- Until a device updates, it keeps the old behaviour: on a shared device it can still upload the previous account's
  local data into a newly signed-in account (F6), and it can upload a partial workout over a full one (F1–F5).
- Mitigation:
  1. Deploy the proposed rules first: they are compatible with gym-v73 and close server-side cross-account access at once.
  2. Release gym-v92; the service-worker version change makes installed apps take the new version on their next start
     (the Phase 2 update flow; not yet verified on real devices, D1).
  3. Devices on gym-v92 repair less complete workout copies written by gym-v73 (`staleCopyRepaired`).
  4. On upgrade, gym-v92 never transfers data: a signed-in device keeps its data with that account; a signed-out device
     with data asks before linking (`acctUpgrade`).
  5. Optional later step (not proposed now): once gym-v73 is no longer in use, a required client-version field in the
     rules could refuse old clients; that needs an app change and a new approval.
- What gym-v92 cannot undo: data a gym-v73 device already uploaded into the wrong account before updating.

### 9.5 Limitations
- Kept data is hidden in the app, not encrypted: anyone with access to the browser's storage on that device (developer
  tools, a backup of the device) can read it. Same as before this change for the workspace.
- There is no way yet to remove one account's kept data from a device (deliberately: no automatic deletion). A
  "Remove this account's data from this device" action would be a new feature.
- Settings and language of a guest workspace with no personal data go with the first account that signs in (not
  personal data; documented).
- If keeping data aside fails because storage is full while the session ends elsewhere, the data stays on screen
  signed out and the user is told (switching is refused rather than losing data).
- An interrupted switch (crash between steps) is recovered at the next start for the account case; a leftover kept
  copy for the same owner blocks a further switch for that owner until resolved (reported as the storage error).
- Real Firebase sign-in, real devices and multiple real browser profiles were not tested (emulator and stand-in SDK).
