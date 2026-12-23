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
| 1 | Waiting for instructions | Not started | — | — |
| 2–10 | — | Not started | — | — |

## Completed tasks

- Setup: baseline checkpoint branch, `develop` branch, this file. No application code changed.

## Test results

Baseline (last run on production code `a8ef147`, local Chromium via Playwright):
- Quick actions / settings / backup crawl (he, en, ru; 360–1440 px): pass
- Navigation, back button, Escape, achievements, random workout: pass
- Weekly summary (he, en, ru; light and dark): pass
- Profile, search, nutrition, post-workout meal, sync markers: pass
- Body map (recovery / week, tap, flip, he/en/ru): pass
- 3D demo arm audit (61 exercises): no elbow reversal or upper-arm spin; 5 exercises flagged only for arms behind the torso (squat, pull-up, chin-up, overhead press, incline press), reviewed visually as correct for the movement

## Current issues and limitations

- The automated test scripts live outside the repository (session scratch folder), so they are not versioned and
  would be lost with the environment. Recommended early fix: move them into `tests/` with a README.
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

Discard unapproved development work:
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
