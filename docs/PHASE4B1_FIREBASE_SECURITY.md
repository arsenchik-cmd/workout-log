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
- ~~If keeping data aside fails because storage is full while the session ends elsewhere, the data stays on screen
  signed out.~~ Fixed in gym-v93 (section 10.1: locked in place).
- ~~An interrupted switch can leave a stranded copy that blocks further switches.~~ Fixed in gym-v93 (section 10.2: journal).
- Real Firebase sign-in, real devices and multiple real browser profiles were not tested (emulator and stand-in SDK).

## 10. Final account isolation hardening, gym-v93

| Item | Value |
|---|---|
| Start checkpoint | branch `checkpoint/phase4b1h-start` → `e96eacf` (gym-v92) |
| Version | `gym-v93` (`develop` and staging only) |
| Storage migration | None. New keys only (`gym.acct.txn`, the journal; present only during a switch); no existing key changes format; IndexedDB unchanged |

### 10.1 Storage full when an account session ends: fail closed
- Before (gym-v92): when the data could not be put aside, signing out was refused (the user stayed signed in), and when
  the session ended elsewhere the data **stayed on screen signed out**.
- Now: the data stays where it is but is **locked**. The sync record loses only its uid (a shorter value, so it can be
  written on a full device; if even that fails, the sync record alone is removed: it holds bookkeeping, no workout
  data, and the next sign-in rebuilds it from the account and merges by id). At every start the app sees an account's
  data without that account signed in and tries to put it aside again; if that still fails it stays locked.
- Locked means: every account key reads as empty, so nothing of the account is in memory; no account key can be
  written; one screen replaces every view: "The data on this device is locked · it belongs to <email> · sign in with
  that account to open it · nothing was deleted". Device settings (theme) still work.
- The owner signing in unlocks it in place. Any other account signing in gets its own data only if the locked data can
  now be put aside; otherwise it is signed out again (`acErr`) and the lock stays.
- Voluntary sign-out with full storage now signs out and locks (the person handing over the device is no longer stuck
  signed in). Sign-out is still refused, with the existing message, while changes are waiting for storage (Phase 2.1)
  so they can be saved or backed up first; if the session ends elsewhere in that state, the app locks at once and those
  unsaved in-memory changes are lost (they never reached storage).

### 10.2 Interrupted switch: journal and recovery
- Every switch writes `gym.acct.txn` `{id, f, t, p, at, lang}` before anything moves. Phases: `w` waiting for other
  tabs (nothing moved), `c` copying the current owner aside (the workspace is untouched until the copy's meta record is
  written, which commits it), `o` opening the next owner (workspace cleared; each kept key is moved in and only then
  removed from the kept copy). Phase codes are one letter, so journal rewrites never need more space.
- At start, a journal means a switch is unfinished: the app starts locked ("Finishing an account change…"), takes the
  switch lock (Web Locks; other tabs wait), and finishes a committed switch or undoes an uncommitted one, then reloads.
  If it cannot finish (storage full half-way), it stays locked with "Try again"; nothing is shown or deleted.
- `acctCrashRecovery` records every storage step of a real sign-out (alice signed in, with an open workout, while data
  without an account is kept on the device), then starts a fresh device at **every** step (a crash or reload there) and
  checks: no journal left, not locked, alice's workout and open workout exist exactly once, the kept data without an
  account exactly once, never both owners in the workspace, the workspace's owner matches its data, nothing of alice
  shown signed out, no stranded partial copy. gym-v93: 0 problems at every crash point. gym-v92: 26 problems in 38 crash
  points (stranded and duplicated copies).

### 10.3 Several tabs
- A switch is announced in the journal and starts after 350 ms, inside a Web Lock (`hx-acct`) where the browser has
  one, so only one tab switches at a time. Other tabs reload on the notice (`storage` event).
- If a tab misses or receives the notice late, its own writes are checked: every write of an account key first checks
  that the owner is still the one the page loaded and that no switch is in progress; otherwise the write is refused and
  the tab reloads. A sync reply arriving in such a tab is discarded the same way.
- Tests: `acctTabsDelayedWrite` (a tab made deaf to the notice, with a download in flight, writes after the other tab
  signed out: refused, reloaded, nothing reaches the data without an account; alice's data whole; on gym-v92 the write
  landed in the data without an account), `acctTabsSimultaneous` (both tabs sign out at the same moment, offline, with
  an upload pending: one switch, nothing doubled or mixed, the upload goes to alice on return), `acctTwoTabs`.
- Limitation: a change made in another tab during the 350 ms before a sign-out may be refused (that tab reloads; the
  change is not saved). Browsers without Web Locks fall back to the journal check alone.

### 10.4 Photos (IndexedDB)
- Images of all owners share the `hx-photos` store, keyed by random ids; each owner's photo list decides what it sees,
  uploads (`syPhotos` walks only the list) and exports. Backups contain no photos and no photo ids (unchanged).
- New: deleting a photo removes the image only if no kept owner's list on the device still names it (ids can be shared
  only after gym-v73 mixed two accounts).
- `acctPhotos`: alice's photo uploaded to her account only; the backup made after she signs out holds no photo id and
  no workout of hers; bob sees no image, his account has no photo record; the image survives; bob deleting a photo whose
  id alice's kept list also names keeps the image (on gym-v92 it was deleted); alice sees her photo again on return.
- Limitation: images stay readable in the browser's storage (not encrypted), like all kept data.

### 10.5 Legacy data with uncertain ownership
| Upgrade case | Result |
|---|---|
| Signed in on an old version, session still valid | The data stays with that account (it already synced into it) |
| Signed in on an old version, session gone (signed out elsewhere, token revoked) | Put aside under that account at the first start; the next account gets nothing |
| Sync record names alice, the browser's session is bob's | Alice's data put aside under alice; bob gets none |
| Signed out on an old version after syncing (sync record without uid, with an email or sync history) | Uncertain: data without an account. Signing in with a **different** email: "This device has data that was synced before with another account. Add it to … only if it is yours", **Keep separate** first. The same email: the normal question. Never linked without a choice |
| Unreadable sync record | Data without an account; asked before linking |
Test: `acctLegacy` (all five).

### 10.6 Release and rollback strategy for stale gym-v73 clients
**What a release does and does not reach** (measured by `tests/stale-client.js` with the real gym-v73 files from `main`):
- gym-v73's service worker fetches app files network-first and activates new versions at once, but an **open tab keeps
  running the old code** until it is reloaded or closed; there is no update prompt in gym-v73. A tab opened after the
  release runs the new code, so **two versions run side by side** in one browser, and the old tab ignores the new code's
  switch notice (it would keep writing the previous owner's data and, signed in, keep its old sync behaviour).
- An installed app that stays offline keeps the old version until its first online start.
- GitHub Pages serves app files with `cache-control: max-age=600`: for up to 10 minutes after a release, a reload can
  still get old files from the browser's HTTP cache.
- The server cannot tell gym-v73 apart: it writes the same documents, so the proposed rules accept it.
Updating the service worker is therefore **not** evidence that every client is safe.

**Plan (each step needs the owner's approval; none is done in this phase):**
1. Deploy the proposed rules first. They are compatible with gym-v73 and immediately stop cross-account reads and writes on
   the server (this is what protects other accounts' cloud data; it does not stop a stale gym-v73 app from uploading its
   own on-screen data into whatever account signs in on it).
2. Release gym-v93 to production.
3. Wait at least 10 minutes (HTTP cache), then on **every** device that has used the app: close it completely (swipe it
   away / close all tabs), open it online, and confirm the new version. The app shows no version number, so the check
   is behaviour: Settings → Sign out shows "On this device it is kept but hidden until you sign in again" (gym-v92 and
   later; gym-v73 says "stays in the cloud and on this phone"); press Cancel. Do this before anyone signs in with a
   second account on a shared device. (A visible version label would be a small new feature; not added.)
4. Until a device is confirmed, do not sign in with a different account on it.
5. Optional, stronger (needs a separate approval, because it changes the cloud document format and deliberately breaks
   sync for old apps): add a client version field to every document written by gym-v93+ and require it in the rules after
   a grace period. Old apps then cannot upload at all (their data stays on the device, their sync shows an error) until
   updated. It is the only server-side way to stop a stale gym-v73 app that is never reopened.
6. Accounts already affected: gym-v93 cannot undo data a gym-v73 device uploaded into the wrong account. The owner can
   review each account's data after the release (a manual step).

**Rollback:**
- Rules and app are independent; the rules can stay deployed if the app is rolled back.
- **Do not roll the app back below gym-v93 on shared devices.** Older versions ignore `gym.owner`, the kept data and the
  lock: gym-v73/v91 would bring back F6, and a device locked because of full storage would show the locked account's data
  to anyone. Kept data stays hidden but intact under older versions and reappears after upgrading again.
- Preferred: fix forward. If a rollback is unavoidable, roll back to gym-v93 (`develop` commit of this phase) or later,
  and tell users to sign in with their own account before using the device.
- `develop` rollback of this phase: `git reset --hard checkpoint/phase4b1h-start` (gym-v92) or `git revert` of this phase's
  commit; on devices, gym-v92 ignores the journal (`gym.acct.txn`), which only exists during a switch.

### 10.7 Remaining limitations
- Not tested on real devices, real Firebase sign-in or real browser profiles (emulator, stand-in sign-in, Chromium).
- Kept and locked data is hidden, not encrypted.
- A locked device stays locked until the owner signs in or storage is freed; another account cannot use the device's
  data area meanwhile (fail closed by design). There is still no "remove this account's data from this device" action.
- Unsaved changes held in memory because storage failed are lost if the session ends elsewhere (privacy first).
- A change made in another tab within 350 ms of a sign-out may be refused.
- Stale gym-v73 apps remain unsafe until reopened; only the optional version gate (step 5) can stop them server-side.
- ~~Legacy data that an old version left on screen after signing out stays visible as data without an account.~~
  Fixed in gym-v94 (section 11).

## 11. Legacy account privacy checkpoint (Phase 4B.2 start), gym-v94

| Item | Value |
|---|---|
| Start checkpoint | branch `checkpoint/phase4b2-start` → `24045fb` (gym-v93, approved for development) |
| Version | `gym-v94` (`develop` and staging only) |
| Storage migration | None. The existing kept-copy mechanism is reused under a new owner name (`gym.acct.~<id>.*`); no key changes format; nothing is deleted |

### 11.1 What counts as legacy data
Data with no owner (`gym.owner` absent) whose sync record has no uid but shows that it was synced with an account
before: an email, or a non-empty sync history (`snap`). gym-v91 and earlier left it on screen after signing out.
Genuine guest data (never synced: no sync record, or one without an email and without sync history) is unchanged:
visible, and linked to an account only by the explicit choice of section 9.

### 11.2 Behaviour
- At the first start of gym-v94 the legacy data is moved, all or nothing through the switch journal, into its own hidden
  kept copy. The workspace opens as an empty guest workspace (or the guest data kept aside, if any). A one-time notice
  says it is kept hidden and nothing was deleted; signed-out Settings say so too, without naming any account.
- It is never shown, uploaded, merged or offered to an account on its own.
- Storage too full to move it: the app starts locked (section 10.1, without naming an account) and retries at every start.
- Data kept aside as "data without an account" by gym-v93 (Keep separate) that is legacy is hidden the moment it reopens.

### 11.3 Establishing ownership (never on the email alone)
> **Superseded in Phase 4C (gym-v97):** QA ruled that an email match plus content hashes is not conclusive proof of
> ownership. A previously mixed account (F6) and identical records both pass this check, so the offer described below
> was removed; hidden legacy data now stays isolated with no in-app recovery. See `docs/PHASE4C_REAL_DEVICE_TESTING.md`
> section 4. The text below is kept as the record of gym-v94–v96.

For every record a device synced, its sync record holds a hash of exactly the uploaded content (`snap[key][id]`,
the same function in gym-v73 and gym-v94). After a signed-in account's first sync, the app reads that account's own
cloud documents and establishes ownership of a hidden legacy copy only if **both**:
1. the email of the account the device last synced with equals the signed-in account's email (necessary, not sufficient), and
2. at least one record of the legacy sync record exists in the signed-in account's cloud with exactly that content hash
   (only a device that synced with this account could hold it; record ids are random).
Then, if the legacy copy has records the account's cloud does not hold exactly (changes never uploaded), the user is
asked "Data from an earlier version … N items were never uploaded. Add to your account?" (Add / Keep hidden; later from
Settings). Add joins lists by id (the account's copy wins unless the legacy workout holds every completed set of it and
more), fills only missing single values, and uploads. **The hidden copy is never removed** (no irreversible step); it is
marked as added for that account. If everything in it is already in the account, nothing is offered.

Residual risk, documented: a gym-v73 device could have uploaded another person's data into this account (F6) before the
update; matching then proves only that this device synced with this account, which is the relevant fact for offering
this device's data back to it, and the user still confirms.

### 11.4 Tests (`acctLegacy`, rewritten)
Hidden at the update (notice, Settings note, nothing visible); bob gets nothing and is not asked; the same email with no
evidence in the account's cloud: nothing offered or uploaded; with evidence: offered with the right count, Keep hidden
uploads nothing, Add from Settings uploads the never-uploaded workout and keeps the hidden copy marked; gym-v93 guest copy
that is legacy hidden when reopened; storage full: locked, then hidden once space is free; genuine guest data visible and
linked only by choice; unreadable sync record; expired old session; mismatched session. On gym-v93 it fails ("legacy data
not hidden").

### 11.5 Limitations
- Legacy data with no matching evidence (never synced records only, or the account's cloud changed every record since)
  stays hidden with no way to open it in the app; nothing is deleted. Recovering it would need a deliberate owner
  decision (for example a support export), which is out of scope.
- A single-person device that signed out on gym-v73 and kept using the app opens empty after the update until that
  person signs in; their post-sign-out workouts are offered only if the evidence check passes.
