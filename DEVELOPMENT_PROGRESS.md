# HYPERIONX — Development progress

Upgrade programme: 10 controlled phases. Each phase runs on the `develop` branch, is tested,
documented here, and stops for approval. Nothing is merged to `main` (production) without explicit approval.

## Environments

| | Branch | Where it runs | Deploys automatically? |
|---|---|---|---|
| Production | `main` | https://arsenchik-cmd.github.io/workout-log/ (GitHub Pages) | Yes, on every push to `main` |
| Development | `develop` (and `phase-N/*` branches if needed) | Local test server only | No |

A push to `main` is a production deploy. Phase work is pushed only to `develop`.

## Baseline (before Phase 1)

- Checkpoint: branch `checkpoint/v73-baseline` → commit `a8ef147` (production `main` at the start). A local tag `checkpoint-v73-baseline` also exists; pushing tags is refused by this environment, so checkpoints are kept as branches.
- Service-worker cache version in production: `gym-v73`
- User data lives in the browser (`localStorage`, keys `gym.*`) and, when signed in with Google, in Firebase.
  Data is stored in kg regardless of the display unit. No phase may rename or drop these keys without a migration.

## Phase status

| Phase | Scope | Status | Checkpoint | Approved |
|---|---|---|---|---|
| 1 | Code audit and backup | Complete, waiting for approval | `checkpoint/v73-baseline` | Pending |
| 2–10 | — | Not started | — | — |

## Completed tasks

- Setup: baseline checkpoint branch, `develop` branch, this file. No application code changed.
- Phase 1: audit of architecture, features, dependencies and storage (`docs/AUDIT_PHASE1.md`).
- Phase 1: verified backup: remote checkpoint branch = production commit; live files match by SHA-256; offline `git bundle` verified, restored and `fsck`-clean.
- Phase 1: baseline test suite added to the repo (`tests/baseline.js`, `tests/README.md`), 11/11 passing, each test confirmed to catch a deliberate fault.

## Test results

Phase 1 baseline suite, `node tests/baseline.js`, run on `develop` (application code identical to `a8ef147`):

| Test | Result |
|---|---|
| boot (he/en/ru × light/dark × 360/390/1280) | PASS |
| dataPreserved | PASS |
| workout | PASS |
| nutrition | PASS |
| units | PASS |
| backup | PASS |
| bodyMap | PASS |
| demo3d | PASS |
| spotter | PASS |
| xss | PASS |
| staticChecks | PASS |

Earlier ad-hoc checks (before Phase 1, on production code `a8ef147`):
- Quick actions / settings / backup crawl (he, en, ru; 360–1440 px): pass
- Navigation, back button, Escape, achievements, random workout: pass
- Weekly summary (he, en, ru; light and dark): pass
- Profile, search, nutrition, post-workout meal, sync markers: pass
- Body map (recovery / week, tap, flip, he/en/ru): pass
- 3D demo arm audit (61 exercises): no elbow reversal or upper-arm spin; 5 exercises flagged only for arms behind the torso (squat, pull-up, chin-up, overhead press, incline press), reviewed visually as correct for the movement

## Current issues and limitations

From the Phase 1 audit (full list in `docs/AUDIT_PHASE1.md`):
- B1 (High): failed browser-storage writes are silent, so data can stop saving with no warning.
- S1 (Medium): Firestore security rules are not in the repo and cannot be reviewed or tested from here.
- B2 (Medium): releases depend on a manual `sw.js` version bump.
- T3: Git history is about 270 MB, mostly old test screenshots.
- T4: README out of date; asset credits inconsistent between README and source files.


- Camera Spotter is beta. It was tested only with recorded video fed as a fake camera, not on a real phone camera.
- 3D exercise demos are procedural poses on one rigged model; there is no motion-captured animation library.
- `docs/HYPERIONX-guide.xlsx`: internal links do not always work in the iPhone quick preview (they do in Excel and Google Sheets).
- No automated unit tests; checks are browser-level scripts.

## Version history

| Version | Date | Summary |
|---|---|---|
| gym-v73 | 2026-12-23 | Body map: large figure, front/back flip, tap a muscle (production baseline) |
| gym-v72 | 2026-12-23 | One post-workout meal card per day |
| gym-v71 | 2026-12-23 | 3D demo arm fixes |
| gym-v70 | 2026-12-23 | Body-weight button |

## Rollback instructions

Production (`main`) back to the baseline, keeping history:
```
git checkout main
git revert --no-edit checkpoint/v73-baseline..HEAD   # one revert commit per change since the baseline
git push origin main                                # GitHub Pages redeploys in ~1–2 minutes
```
Then bump `VERSION` in `sw.js` so installed apps drop the cached files.

Discard unapproved development work (Phase 1 only added documents and tests):
```
git checkout develop
git reset --hard checkpoint/v73-baseline   # or the phase checkpoint branch
git push --force-with-lease origin develop
```
User data is not touched by a code rollback (it lives in the browser and Firebase).

## Modified files log

| Phase | File | Change |
|---|---|---|
| Setup | DEVELOPMENT_PROGRESS.md | Created |
| 1 | DEVELOPMENT_PROGRESS.md | Phase 1 status, tests, issues |
| 1 | docs/AUDIT_PHASE1.md | Created (audit report) |
| 1 | tests/baseline.js | Created (baseline suite) |
| 1 | tests/README.md | Created |
| 1 | Application files | None changed |
