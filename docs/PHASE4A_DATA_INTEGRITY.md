# HYPERIONX — Phase 4A: data integrity and backup safety

| Item | Value |
|---|---|
| Start checkpoint | branch `checkpoint/phase4a-start` → `e707242` (gym-v89, approved Phase 3B) |
| Version | `gym-v90` (`develop` and staging only) |
| Scope | Backup file import (paste or "Open file"): validation, size limits, reconciliation of copies of the same workout, repeat imports, conflicts |
| Out of scope (unchanged) | Backup export format, storage keys, data structures, Firebase, sign-in and cloud sync, security rules |
| Data used in testing | Fictional only (generated in the tests); staging only |

## 1. Audit of the existing logic (before Phase 4A)

### 1.1 Export (`bkData`, unchanged)
- One JSON file: `{app:'gym-log', v:2, made, hist, routines, bw, settings, program, lang, meas, cardio, stretch}`.
- The first release wrote `{app:'gym-log', v:1, hist, routines}`. There is no other format.
- While saving to the device is failing (Phase 2.1), the export also contains the **open workout's completed sets**
  under the open workout's id (`curRec()`). This is the only source of a *partial* copy of a workout.

### 1.2 Workout identification
- A workout's id is `uid()` (time in base 36 + 5 random characters), made when the workout starts. It never changes.
- Finishing saves the workout under the same id. `put()` replaces by id, so finishing after a restored partial copy
  replaces the copy (Phase 2.1 test `recoveryImport`).
- Saved workouts cannot be edited in the app, so two different copies of one id can only come from a partial backup
  made during the workout and a later full one.

### 1.3 Import (`importB`, replaced)
| Finding | Effect |
|---|---|
| A workout whose id already existed was always skipped | A partial copy on the device was never completed by a full backup; the completed sets stayed missing (Phase 2.1 limitation, release blocker 3) |
| Invalid workouts were silently dropped and the rest imported | A damaged file changed data partially |
| `bw`, `meas`, `cardio`, `stretch`, `settings` not checked for type | A file with `bw:"x"` was accepted and its settings restored (test `bkInvalidFiles` on the old code: "bw not a list changed stored data") |
| Pasted text had no size limit; a chosen file had a 20 MB limit | Very large input was parsed on the main thread (S4) |
| A file from a newer app version was treated as a normal backup | Unknown future fields could be lost silently |
| The same workout under another id with the same start time was added | Duplicate workout |
| The program in the backup always replaced this device's program | An older backup overwrote a newer program |
| Pressing Restore twice quickly started two imports at once | Overlapping writes (harmless today because writes are by id, but not guaranteed) |

Body weight, routines, measurements, cardio and stretching were already added by id only and never overwritten; that
is kept.

## 2. Changes (`js/app.js`, one block before "persistent storage", and `importB`)

### 2.1 Check the whole file first (`bkCheck`)
Nothing is written unless every check passes:
- Not empty, at most **10 MB** of text (`BK_MAX`); a file chosen with "Open file" is refused by size before it is read.
- Valid JSON object with `app:'gym-log'` and a `hist` list.
- `v` is missing (treated as v1), 1 or 2. A higher `v` is refused with "made by a newer version of the app".
- Optional lists must be lists, within limits: workouts 20,000; body weight 20,000; routines 2,000; measurements,
  cardio and stretching 5,000 each. `settings` and `program`, when present, must be objects.
- **Every** workout must have an id, a valid start time and an exercise list whose items have a set list. One damaged
  workout rejects the file ("The backup is damaged (N invalid workouts). Nothing was changed.").

### 2.2 Reconciliation of workouts (`bkPlan`, `bkCovers`)
"A covers B" means: same start time and every completed set of B appears in A, in order, under the same exercise.

| Backup copy vs this device | Result |
|---|---|
| New id, no workout with the same start | Added |
| Same id, identical | Already here (counted, nothing written) |
| Same id, backup has every completed set of this device's copy and more (partial here, full in backup) | **Replaced by the fuller copy**, including its notes |
| Same id, this device's copy has more (full here, partial in backup) | Kept as on this device |
| Same id, same sets, backup's notes continue this device's notes | Backup notes taken |
| Same id, same sets, different notes | Kept as on this device |
| Same id, neither copy contains the other (edited differently) | **Conflict: kept as on this device, reported**, never duplicated |
| Another id, same start, same sets | Same workout: not added |
| Another id, same start, different sets | Ambiguous: not added, reported as a conflict |
| Two copies of one id inside the same file | The fuller one is used; if neither contains the other, the first is used and reported |

The open workout's recovery copy restores as in Phase 2.1; the open workout itself is not changed, and finishing
replaces the copy under the same id.

### 2.3 Other safeguards
- A program in the backup replaces this device's program only if it is not older (`created`).
- One import at a time (`bkBusy`).
- The file input is cleared after each pick, so the same file can be chosen again.
- One result line in he/en/ru: added, updated to the more complete copy, already on this device, kept because it
  differs, settings restored, or nothing to restore (`bkRes`). New messages `bkBig`, `bkNewer`, `bkDmg`.

### 2.4 Compatibility
- **No data-format migration.** The export is unchanged (v2); v1 and v2 files import; storage keys and stored records
  are unchanged. Workouts are written exactly as before (`cleanW`).
- Every backup the app has ever written passes the new checks (the shape is checked against the first release
  `a47e174` and the production baseline `a8ef147`; test `oldBackup` restores a real gym-v73 backup).
- Behaviour change, by design: a file with any damaged workout is now refused as a whole instead of being partly
  imported. Files written by the app are not affected.

## 3. Tests (fictional data)
| Test | Checks |
|---|---|
| `bkPartialFull` | Partial here + full backup → 7 sets, no duplicate, "updated" message; full here + partial backup → unchanged; both copies in one file → fuller one; note typed further → full copy with its note; partial with a set done out of order |
| `bkRepeatImport` | he/en/ru: the same file imported 3 times changes nothing after the first time; message "3 workouts are already on this device" |
| `bkInvalidFiles` | he/en: 13 bad inputs (empty, not JSON, truncated, other app, array, `hist` not a list, `bw` not a list, settings a string, workout without id, bad start, bad exercise list, newer format, null): no stored key changes, the right message |
| `bkConflicts` | he/en/ru: edited differently → kept and reported; same workout under a new id → not added; same start with other sets → not added; different note → kept; extended note → taken; a mixed file still adds the new workout |
| `bkOversize` | Pasted text over 10 MB, 20,001 workouts, a file over 10 MB chosen with "Open file": refused, nothing changed; a normal file through "Open file" still imports |
| `bkSafeRestore` | Open workout's recovery copy restores once, open workout untouched, repeat is a no-op; an older program does not replace a newer one, a newer one does; a v1 backup restores |

All six fail on `e707242`. In `bkRepeatImport` and `bkConflicts` the first failure is the missing result message;
the old import was already idempotent by id. Its same-start duplicate and partial-copy problems are covered by
`bkConflicts` and `bkPartialFull`.

## 4. Known limitations
- Conflicts are kept as on this device and reported by count; the app does not show which workouts differ or offer a
  choice. There is no undo for an import (the backup file itself is unchanged and can be kept).
- A conflict copy from the backup is not stored anywhere; it remains only in the backup file.
- Body weight, routines, measurements, cardio and stretching are still added by id only; a different value under an
  existing id is kept as on this device without being counted as a conflict.
- Settings in the backup still replace this device's settings field by field (unchanged behaviour).
- The 10 MB limit fits roughly 8,000 typical workouts (6 exercises × 4 sets is about 1.2 KB); a larger history could not be restored in one file.
- Cloud sync (`syPull`, Firestore listeners) has its own merge rules and was not changed or tested (Firebase is off on
  staging).
- All results are from desktop Chromium; file picking on iPhone and Android is part of the real-device checks (D1–D9).

## 5. Release blockers after Phase 4A
- Closed on `develop` (pending QA): blocker 3 (partial vs full reconciliation) and blocker 7 (S4, restore size limit).
- Still open: real-device checks D1–D9 (including backup download and restore on phones), Phase 3B real-device UI
  checks, S1 Firestore rules not in the repository, S2 API key restriction, S3 no Content-Security-Policy, B4 camera
  spotter on a real camera, B5 3D demo arm positions, signed-in sync status untested, and the release process (release
  check, full suite, approval to merge into `main`).

## 6. Rollback
- `git reset --hard checkpoint/phase4a-start` (= `e707242`, gym-v89) on `develop`, or `git revert` the Phase 4A commits.
- Rebuild staging from that commit. Production needs nothing.
