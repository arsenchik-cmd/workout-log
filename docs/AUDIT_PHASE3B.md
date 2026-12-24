# HYPERIONX — Phase 3B audit: shared foundations

Scope approved for this part of Phase 3B (user instruction, Phase 3B message section 3):
1. Shared design tokens
2. Reusable base components
3. Mobile navigation and action dock

Not in scope, not started: the active workout redesign and the remaining screens. They wait for approval.

Nothing was deployed. `main` is still `a8ef147` (gym-v73, production). Work happened on `develop` only.

## 1. Starting point

| | |
|---|---|
| Approved checkpoint | `checkpoint/phase3a-review` = `08df094` (Phase 3A, documentation only) |
| Starting commit | `08df094`. `checkpoint/phase3b-start` = `08df094` was created. `develop` was fast-forwarded from `b4c846f` to `08df094`, with no history rewritten |
| Application code at start | Identical to `aff6ef6` (end of Phase 2.1): `git diff --stat aff6ef6 08df094` lists documentation files only |
| Regression suite at start | 28/28 PASS |
| Layout baseline at start | 108 screenshots (6 screens × he/en/ru × dark/light × 360/390/1280 px), 48 with problems. All 12 phone Home shots fail "start control visible" (Home's start button sits below the fold on phones), and the 1280 px header tabs are 40 px tall (180 tab-size counts). No clipping, sideways scroll or hidden content |

## 2. Steps, commits and checkpoints

| Step | Commit | Checkpoint branch | sw.js VERSION |
|---|---|---|---|
| Start | `08df094` | `checkpoint/phase3b-start` | gym-v74 |
| 1. Design tokens | `af968b1` | `checkpoint/phase3b-step1` | gym-v75 |
| 2. Base components | `8a83061` | `checkpoint/phase3b-step2` | gym-v76 |
| 3. Navigation and action dock | `fcfd989` | `checkpoint/phase3b-step3` | gym-v77 |
| Documentation | the commit that adds this file | — | gym-v77 |

Git tags cannot be pushed from this environment (HTTP 403), so the checkpoints are branches.

### Step 1: shared design tokens
- `css/app.css`: a block of `--hx-*` custom properties at the end of the file, holding the values approved in Phase 3A. It covers colours for both themes through `light-dark()`, type sizes, spacing, radii, touch-target sizes, motion, safe areas, the dynamic viewport height (`100dvh` where supported) and z-order.
- New names only. No existing variable or rule changed, so screens are unchanged (pixel check below).
- Recovery status colours: green = recovered (`--hx-ok`), amber = recovering (`--hx-warn`), red = fatigued (`--hx-bad`), neutral grey = not enough data (`--hx-none`).
- Contrast was measured. All status colours pass 4.5:1 as text on the page background and on cards in both themes. On the light secondary surface (`--hx-s2`), amber and grey measure about 4.4:1, so the rule is that status text goes on the page background or cards only.

### Step 2: reusable base components
- `css/app.css`: `.hx-*` classes. They are used only by new markup, so existing screens are unchanged.

  | Classes | Component |
  |---|---|
  | `.hx-btn` (`--primary`, `--secondary`, `--ghost`, `--danger`, `--done`, `--block`, `--icon`) | Buttons |
  | `.hx-chip`, `.hx-chips` | Chips (scrolling row) |
  | `.hx-seg` | Segmented switch |
  | `.hx-card` (`--hero`, `--accent`) | Cards |
  | `.hx-row` with `.hx-chev` | List row with a chevron that turns for Hebrew |
  | `.hx-stepper`, `.hx-field` | Weight and repetition stepper |
  | `.hx-status` | Status label: dot plus a word, never colour alone |
  | `.hx-num` | Keeps numbers, weights, repetitions and times left-to-right inside Hebrew text |

  Every control also gets one visible focus ring.
- The stepper keeps a real number field, so typing a value still works. In a narrow column (under about 215 px, such as two steppers side by side on a 360 px phone) the number moves above the − and + buttons, so the buttons stay 48 px and the number stays readable. The − button stays on the left and + on the right in Hebrew too, because numbers are not mirrored.
- All components use logical CSS properties (start and end, not left and right), so Hebrew mirrors without extra rules.
- `tests/components.html`: a gallery of every component with real Hebrew, English and Russian labels, including a long Russian label. It is not part of the app: not linked from it and not cached by the service worker.
- `tests/components.js`: opens the gallery in 3 languages × 2 themes × 3 widths and measures every component for clipped text, controls smaller than 44 × 44 px, and text contrast against the actual background.
- Problems found and fixed during the step, before the commit:
  - chips shrank and clipped their text in a scrolling row;
  - the stepper number field was too narrow at 360 px;
  - the app's global input style gave the stepper field its own grey box in dark mode;
  - the chevron pointed the wrong way in Hebrew.

### Step 3: mobile navigation and action dock
- **Bottom tab bar** (phones, under 760 px): same five buttons, same ids (`#t-now` … `#t-stats`) and the same click handling. Only the styling changed:
  - sentence-case labels at 11 px, instead of upper case at 10.5 px;
  - 24 px icons;
  - 56 px tall targets;
  - the active tab uses the orange accent ink (`--hx-acc-ink`);
  - padding for the safe areas (home indicator, rounded corners).
- **Russian tab labels**: "Тренировка Программа Упражнения" fit their buttons at 11 px on a 360 px phone, but the gaps between neighbouring labels shrank to 3–5 px, so they read as one line. Below 400 px wide, Russian labels are now 10 px, which gives gaps of at least 6 px. Tab bars in phone system apps use the same size.
- **Desktop header tabs** (760 px and wider): raised from 40 to 44 px, sentence case.
- **Action dock**: an element `#dock` after `<main>` in `index.html`.
  - On Home, when no workout is open, it shows the start action fixed above the tab bar, so it is always visible on the first screen.
  - It reuses the `data-act` attributes of Home's existing start button, so the same handler runs. The label is the existing `T.hGo` text in each language.
  - It is hidden when a workout is open, on every other tab and on screens 760 px or wider.
  - The page gets extra bottom padding equal to the dock's measured height, and toasts and the rest timer move above the dock, so content is never hidden under it.
  - On phones, the duplicate start button at the end of the dashboard card is hidden while the dock is shown. Desktop keeps it.
  - Onboarding, backup warnings, cloud status, quick actions and routines are unchanged.
  - Menus, sheets, the gym mode screen, the large timer and the save-failure warning all sit above the dock (z-index 30–90 against the dock's 23).
- **`js/app.js`**: 8 added lines and one changed line: `dockSync()` and `dockH()`, plus a call at the end of `render()`. No other logic changed. No storage key, data structure, Firebase or authentication code was touched.
- **`tests/layout.js`**: a new `tabGap` check (neighbouring tab labels less than 6 px apart). It flags the 11 px Russian labels at 360 px and passes with the fix.
- **`tests/dock.js`** (new) checks, in he/en/ru:
  - the dock is shown above the tab bar on Home;
  - its button starts a workout through the app's own handler;
  - it hides during the workout and on Stats, and returns after the workout is gone;
  - no page errors occur;
  - there is no dock at 1280 px.

## 3. Russian font decision

Approved option: "Add a compatible, properly licensed Cyrillic font for Russian if needed." Result: **not needed, nothing added.**

- Body text uses the system font first (`--sys`):
  - Apple devices: San Francisco;
  - Windows: Segoe UI;
  - Android: Heebo for Hebrew, then Roboto (Heebo is based on Roboto).

  All of these include Cyrillic, so Russian text is drawn in the same family as English on real phones.
- Archivo, the display font, is used only for countdown digits, so it never draws Russian letters.
- Adding a separate Cyrillic web font would mix two families on one screen and add an offline download for no visible gain.
- Only Linux desktops lack these fonts and fall back to DejaVu or Noto. That is why the Linux-rendered screenshots in this audit show a slightly different Russian typeface than a phone would.

## 4. Test results (actual runs on `fcfd989`)

| Check | Result |
|---|---|
| `node tests/baseline.js` (all 28 existing regression tests) | **28/28 PASS** after each step (1, 2 and 3) |
| `node tests/check-sw-version.js` | OK after each step |
| `node tests/layout.js <dir> --strict-start` | Before: 48 of 108 shots with problems. Step 1 and 2: unchanged (48, 180 tab-size counts, start not visible). **Step 3: 108 shots, 0 problems** (start action visible on every phone Home shot, no clipped tabs or tab gaps, no sideways scroll, no content hidden under the bars or dock, desktop tabs ≥ 44 px, no page errors) |
| `node tests/components.js <dir>` | **18 pages (he/en/ru × dark/light × 360/390/1280), 0 problems** |
| `node tests/dock.js` | **16/16 PASS** |
| Pixel comparison, before vs step 1 and step 1 vs step 2 | 215 of 216 screenshots identical. One differs by 78 px around a placeholder "8" in a Russian light 1280 px workout screenshot. That spot also differs between two runs of the same code, so it is anti-aliasing noise |
| Screenshot review | Phone Home, end of Home, workout, stats, profile, library and the desktop header, reviewed in all three languages and both themes |

Test environment limits, stated honestly:
- All runs used desktop Chromium (Playwright) with phone-sized windows. This does **not** prove behaviour on real iPhone Safari or Android Chrome.
- Safe-area padding could not be exercised: Chromium reports zero insets.
- The `100dvh` behaviour with the browser bar showing and hiding needs a real phone.

## 5. Modified files

| File | Step | Change |
|---|---|---|
| `css/app.css` | 1, 2, 3 | Appended token block, `.hx-*` components, tab bar and dock styles. No existing rule edited |
| `index.html` | 3 | One line: `<div class="hx-dock" id="dock" hidden></div>` after `<main>` |
| `js/app.js` | 3 | `dockSync()`, `dockH()` and one call at the end of `render()` |
| `sw.js` | 1, 2, 3 | VERSION gym-v74 → gym-v75 → gym-v76 → gym-v77 |
| `tests/baseline.js` | 1 | `swUpgrade` reads the new version from `sw.js` instead of hard-coding gym-v74 (test tooling only) |
| `tests/layout.js` | 1, 3 | New layout matrix check; `tabGap` added in step 3 |
| `tests/components.html`, `tests/components.js` | 2 | New component gallery and its check |
| `tests/dock.js` | 3 | New action-dock check |
| `tests/README.md`, `DEVELOPMENT_PROGRESS.md`, `docs/AUDIT_PHASE3B.md` | docs | Documentation |

## 6. Remaining issues

- The `.hx-*` components are not yet used by any app screen. They take effect as each screen is redesigned, after approval.
- The dock is used on Home only. Its use in the active workout (Finish or Done-set) is part of the workout redesign and is not done.
- The real-device checks for safe areas, dynamic viewport height and the dock above the iPhone home indicator are not done.
- Existing screens still use the older type styles and upper-case labels in places, for example the "TODAY'S SESSION" caption. These change in the screen redesigns.
- Service worker: the Google Fonts cache (`VERSION-fonts`) is deleted on every version update, because `activate` keeps only the current `VERSION` cache and `gym-mp-*`. Fonts download again after each update. This is minor and was already the case; it is not fixed here.
- Text on the light secondary surface: amber and grey status text measure about 4.4:1 there, so status text is placed only on the page background or cards.

## 7. Production release blockers carried forward (unchanged)

- Real-device checks D1–D9 on iPhone (Safari and Home Screen app) and Android (Chrome and installed app), listed in `docs/AUDIT_PHASE2.md` section 9: **not done**.
- Partial-versus-full workout backup reconciliation: decide and test before release.
- S1–S4 from the Phase 1 audit, including Firestore security rules not being in the repo.
- B4 and B5 from the Phase 1 audit.
- Run `node tests/check-sw-version.js` before any release.
- Phase 3B adds real-device checks of the tab bar and the action dock: safe areas, dynamic viewport height, and that the start button stays above the iPhone home indicator.
- Step 4 adds real-device checks of the active workout: Done set and the spotter button above the home indicator, the steppers with real touch and the numeric keypad, and the rest timer bar on a real narrow phone.

## 8. Rollback

Each step can be undone on `develop` by resetting to the previous checkpoint:

| Back to | Checkpoint |
|---|---|
| Before step 8 (QA fixes, final polish) | `checkpoint/phase3b-step8-start` (= gym-v87 + docs, `926470b`) |
| Before step 7 (Stats, Profile, Coach) | `checkpoint/phase3b-step7-start` (= gym-v86 + docs, `5dd3cad`) |
| Before step 6b (Recovery map) | `checkpoint/phase3b-step6a` (= gym-v85, `28d94ce`) |
| Before step 6 (Exercises and Recovery) | `checkpoint/phase3b-step6-start` (= gym-v84, `07cdab3`) |
| Before QA-5 follow-up | `checkpoint/phase3b-qa5b-start` (= gym-v83, `ba7621b`) |
| Before QA-4/QA-5 fixes | `checkpoint/phase3b-qa45-start` (= gym-v82, `74834d5`) |
| Before step 5b (Program) | `checkpoint/phase3b-step5a` (= gym-v81, `786260d`) |
| Before step 5 (Home and Program) | `checkpoint/phase3b-step5-start` (= gym-v80, `76328bd`) |
| Before QA-2/QA-3 fixes | `checkpoint/phase3b-qa23-start` (= gym-v79, `df9a5d2`) |
| Before step 4 (active workout) | `checkpoint/phase3b-step4-start` (= gym-v78, `36a1f90`) |
| Before step 3 | `checkpoint/phase3b-step2` |
| Before step 2 | `checkpoint/phase3b-step1` |
| Before Phase 3B | `checkpoint/phase3b-start` |

```
git checkout develop
git reset --hard checkpoint/phase3b-step2
git push --force-with-lease origin develop
```

Production is not affected (`main` unchanged). User data is not touched by a code rollback: no storage key or data structure changed.

## 9. QA correction 1: readiness status contradicted muscle recovery (gym-v78)

Reported by the independent ChatGPT QA review of staging gym-v77 (`cb220d2`): after one bench press set of 50 kg × 10, Home showed readiness 92%, "Full recovery" and a high-intensity recommendation, while chest was 58% and front delts and triceps were 64%.

**Reproduced** in the same scenario, in all three languages: 92 | "Optimal recovery" / "התאוששות מלאה" / "Полное восстановление" | "Ready for a high-output session". The recovery figure listed Chest 58%, Front delts 64%, Triceps 64%, and 100% for the other 11 muscles.

**Cause.** `dash()` in `js/app.js` shows overall readiness as the average of all 14 muscle scores and picks the status and tip from that average alone: 85 or more is "full recovery". One set fatigues 3 muscles, but the 11 untouched muscles keep the average at 92, so the card claimed full recovery while the same card said "11/14 muscles ready".

**Correction (smallest change, one condition).** The status and tip now say "full recovery" only when the average is 85 or more **and** every muscle is ready (90% or more). That is the same 90% threshold the "x/14 muscles ready" line and the recovery figure already use. Below 60% the result is still "still recovering". Everything else in between is "partial recovery", with the existing tip "Good for a normal session, pick fresh muscles".

Not changed:
- the recovery model (`fatigue()`, `recovery()`, recovery windows);
- the shown number (still the 14-muscle average, 92 in this scenario);
- per-muscle scores;
- the texts and the coaching logic.

The coach card repeats the same overall number ("Your body is 92% ready") and makes no full-recovery claim. It is left unchanged, because the coaching algorithm is out of scope in this phase.

| | Before (gym-v77) | After (gym-v78) |
|---|---|---|
| Number | 92 | 92 (unchanged) |
| Status | Optimal recovery | Partial recovery |
| Tip | Ready for a high-output session | Good for a normal session, pick fresh muscles |
| Muscles ready | 11/14 | 11/14 (unchanged) |

**Regression test.** `readinessConsistent` in `tests/baseline.js` covers he, en and ru, in three scenarios each:

| Scenario | Expected result |
|---|---|
| One set just now (the QA case) | Partial recovery |
| One set 5 days ago | Full recovery, so the fully recovered case still works |
| Full-body session just now | Still recovering |

In every scenario, the test checks that:
- the shown number equals the average of the 14 values in the recovery figure;
- the status and tip never claim full recovery while any muscle is below 90%.

It reads the values the user sees. It failed on `cb220d2` ("says 'התאוששות מלאה' while 3 muscles still recovering (lowest 58%)") and passes after the fix.

**Results on the fix commit:**

| Check | Result |
|---|---|
| `tests/baseline.js` | 29/29 PASS: the 28 existing tests and `readinessConsistent` |
| `tests/check-sw-version.js` | OK |
| `tests/dock.js` | 16/16 |
| `tests/components.js` | 18 pages, 0 problems |
| `tests/layout.js --strict-start` | 108 shots, 0 problems |

**Files:**

| File | Change |
|---|---|
| `js/app.js` | One condition in `dash()`, plus a comment |
| `sw.js` | gym-v78 |
| `tests/baseline.js` | New test `readinessConsistent` |
| `tests/README.md`, `DEVELOPMENT_PROGRESS.md`, this file | Documentation |

**Remaining note.** The big number is still an average, so after a single-muscle workout it can stay high (92) next to "Partial recovery". The status, tip and "11/14 muscles ready" now agree with each other. Changing how the number itself is calculated would change the recovery algorithm, which was explicitly not requested. It can be proposed separately if wanted.

## 10. Step 4: active workout redesign (gym-v79)

Approved after the QA review of gym-v78. Scope: the active workout screen only. No other screen changed: 180 of 216 layout screenshots are pixel-identical to gym-v78, and all 36 that differ are the workout screen.

### What changed

**Current-set card** (top of the workout screen; `cwCard()` in `js/app.js`). It always shows the next set in the order sets are actually performed (the same `seq()`/`nextSet()` that gym mode uses, so supersets go round-robin). It contains:
- "Set 3 of 4" (or "Warm-up 1 of 2"), with the superset tag when there is one;
- the exercise name and its muscles;
- the existing Demo button;
- target and last time (from the existing progression suggestion and last workout);
- large weight and reps steppers (48 px − and +, with the number in a real field, so typing still works);
- chips for the sets already done (tapping a chip opens that set in the table for editing);
- after a set: the existing effort rating (Easy / Good / Hard) for the set just done.

**Steppers.** Weight moves by the exercise's increment, the same rule as gym mode: 2.5 kg for barbells and machines, 2 kg for dumbbells, 5 lb in pounds. Reps move by 1, and neither can go below 0. Values are written to the same set fields (stored in kg, as before). The card field and the matching field in the set table stay in sync in both directions.

**Done set** (64 px). On phones it sits in the dock above the tab bar, next to a 64 px camera-spotter button for that exercise. On wide screens it is inside the card. It calls the set table's own `done` handler, so these all behave exactly as before:
- validation ("Enter how many reps you did", out-of-range values);
- filling empty fields from the suggestion;
- the rest timer, including the per-exercise rest from the exercise menu;
- supersets (no rest inside a round);
- autosave and the save-failure warning.

**Dock states during a workout:**
- Done set N and the spotter, while sets remain;
- Finish workout, when every set is done;
- Add exercise, when the workout is empty.

**Next up.** The next exercises that still have sets to do, with sets × reps. Tapping one scrolls to it.

**All exercises.** The complete existing exercise list follows, unchanged. Every exercise, set table, warm-up, superset link, exercise menu (rest, notes, swap), body-weight fill, spotter, demo, add/remove set, add exercise, cancel and finish is still there.

**Header.** On phones the header is compact (sentence-case labels, smaller tiles), so the current set and its controls fit on the first screen down to 360 × 740 px. The gym-mode button is kept, now as a secondary button.

**Rest timer bar** (fixed bug that already existed in gym-v78). In Russian at 419 px or narrower, "Отдых 1:30 −15 +30 Пропустить" did not fit, and the time overlapped the −15 button. Confirmed on `36a1f90`. Now the time can shrink, the word "Отдых" is dropped on narrow screens in Russian (the running clock makes it clear), and the buttons are tighter.

### Kept exactly
- Data structures and storage keys: `gym.cur` sets keep `w`, `r`, `done`, `wu`, `f`; supersets keep `sg`.
- The rest timer logic, workout recovery after reload or interruption, the save-failure handling, and the finish flow.
- Exercise history and automatic progression (`suggest`, `prevMap`).
- Gym mode, the 3D demos, the camera spotter, warm-up generation and the body-weight option.

One behaviour change: when the card is on screen, marking a set done no longer scrolls the page down to the rating row in the table. The rating is shown in the card instead.

### Files
| File | Change |
|---|---|
| `js/app.js` | `cwCard()`, 4 actions (`cwStep`, `cwDone`, `cwEdit`, `cwGo`), `viewWorkout()` renders the card before the list, `dockSync()` workout states, the `set` input handler mirrors card and table fields, `done` skips the scroll when the card is shown |
| `js/i18n.js`, `js/i18n-ru.js` | 5 new keys per language: `wcDone`, `wcProg`, `wcNext`, `wcAll`, `wcW` (new prefix, because `cwDone`, `cwNext` and `cwW` already exist) |
| `css/app.css` | "Phase 3B · step 4" block, plus the rest timer fix |
| `sw.js` | gym-v79 |
| `tests/baseline.js` | New test `workoutCard` |
| `tests/dock.js` | During a workout the dock now holds Done set / Finish / Add exercise instead of hiding |

### Tests (actual runs)
| Check | Result |
|---|---|
| `tests/baseline.js` | **30/30 PASS**: the 29 existing tests and `workoutCard` |
| `tests/check-sw-version.js` | OK |
| `tests/dock.js` | 16/16 |
| `tests/components.js` | 18 pages, 0 problems |
| `tests/layout.js --strict-start` | 108 shots, 0 problems |
| Pixel comparison against gym-v78 | 180 identical; 36 differ, all of them the workout screen |

`workoutCard` covers he, en and ru (Russian at 360 × 740):
- **Card position:** the card shows the first set not done; chips show done sets; the dock label is correct; Next up is listed.
- **Steppers:** weight +2.5 kg from the suggestion; reps never below 0; the table mirrors the card.
- **Typed values:** typing in the card or the table updates both and the stored set.
- **Validation:** a set with 0 reps is refused.
- **Done set:** saves the set, starts the rest timer, and the card moves to the next set.
- **Rest timer bar:** no items overlap. This check fails without the timer fix.
- **Empty set with history:** completed from the suggestion.
- **Empty set without history:** asks for reps.
- **Editing an earlier set:** its chip opens it in the table, and the edit is stored.
- **Reload:** the workout and the card position survive.
- **Last set:** the card shows "All sets done" and Finish in the dock saves the workout.

It also covers, separately:
- supersets: round-robin order, and the rest starts only at the end of a round;
- pounds: steps of 5 lb, stored in kg;
- at 1280 px: no dock, the card's own Done set button works, and gym mode opens.

### Known issues and notes
- **Two places for the same set.** On phones the current set appears in both the card and its exercise table below; they stay in sync. The table is kept on purpose, for editing any set and for every existing feature.
- **No suggestion without history.** For an exercise with no history and no suggestion, the card fields are empty and Done set asks for reps. That is the existing rule.
- **Rest timer on short screens.** During the rest timer, the timer bar covers part of the card on short screens. The page can be scrolled, because the existing extra bottom padding for the timer still applies.
- **Testing limits.** Desktop Chromium only. Safe areas, the dynamic viewport and touch behaviour still need checks on a real phone.

### Recorded for the Home redesign (not changed)
**Home "repeat last workout" suggestion versus muscle recovery.**
- `sessInfo()` builds Home's "Today's session" from the program day if there is one, otherwise from the weekly muscle plan, otherwise by repeating the last workout (`hist[0]`).
- Only the weekly-plan branch checks recovery: it warns when a planned muscle is below 60%.
- The repeat-last-workout branch never checks recovery.

So right after the QA bench session, Home suggests "Repeat last workout: Push" while chest is 58% and the readiness card says "Partial recovery · Good for a normal session, pick fresh muscles". Changing which session Home suggests is a recommendation-logic change, so it is left for review during the Home redesign.

## 11. QA corrections 2 and 3 (gym-v80)

Independent QA of gym-v79 (`dd69ed3`) passed the main flow but found two problems. Both are fixed here with small, isolated changes. Workout logic and the saved data are unchanged: 216 of 216 layout screenshots are pixel-identical to gym-v79, because both fixes only act while editing or right after Done set.

### QA-2: stale chip and volume after editing a completed set
**Cause.** Typing in a set field saved the value but never redrew the screen, to keep focus and the caret. The chip for that set, the header's Sets and Volume, and the PR badge are only built during a full render, so they showed old values until a refresh.

**Fix.** A new `wkLive(i,j)` runs on every keystroke from the existing `set` input handler. It updates only the text of four places:
- that set's chip;
- `#wsets` and `#wvol` (the header tiles now have these ids);
- the PR badge in that row.

There is no re-render, so the field being typed in keeps focus and the caret.

**Test `qaEditSync`** (he/en/ru). The scenario: a done set of 52.5 × 9 (473 kg) is opened from its chip and the weight is retyped key by key. It checks:
- focus stays on the field after every key;
- the chip shows 55 × 9 and Volume shows 495;
- a digit inserted in the middle of the number lands where the caret is;
- the PR badge appears above the best set and goes again when the value is corrected;
- editing reps in the table updates the chip and Volume (550);
- the same values are shown after a refresh.

### QA-3: rest timer covering the workout controls on short phones
**Cause.** The rest timer bar is fixed above the Done set dock. On short screens it covered the card's weight and reps steppers right after Done set (for example Hebrew at 360 × 640, and English and Russian).

**Fix:**
- **Lower timer bar.** On phones up to 760 px tall the bar is shorter: 52 px instead of 64, and a 26 px clock.
- **New `cwReveal()`.** It runs right after Done set while the card is shown. If the timer, the dock or the sticky header hides the steppers, the page scrolls just enough to bring them back into view. It uses the timer's resting position, not its slide-in animation. It never pushes the steppers under the header.
- **Superset hand-off.** When a superset moves to the next exercise, the page no longer jumps to that exercise's table while the card is shown, because the card already shows that set.

The timer logic (durations, −15, +30, skip, per-exercise rest) is unchanged.

**Test `qaRestTimerClear`.** It runs he/en/ru at 320 × 568, 360 × 640, 360 × 740, 390 × 664 and 390 × 844. After Done set it checks that:
- the timer is on;
- the steppers are below the header and fully above the timer;
- the timer is above the Done set dock.

Both new tests fail on gym-v79 and pass on gym-v80.

### Files
| File | Change |
|---|---|
| `js/app.js` | `wkLive()`, `cwReveal()`, ids on the header Sets/Volume values, the `set` input handler calls `wkLive`, `done` calls `cwReveal`, superset hand-off skips the table scroll while the card is shown |
| `css/app.css` | Lower rest timer bar on short phones |
| `sw.js` | gym-v80 |
| `tests/baseline.js` | `qaEditSync`, `qaRestTimerClear` |

### Tests
| Check | Result |
|---|---|
| `tests/baseline.js` | **32/32 PASS** (30 existing + 2 new) |
| `tests/check-sw-version.js` | OK |
| `tests/dock.js` | 16/16 |
| `tests/components.js` | 0 problems |
| `tests/layout.js --strict-start` | 108 shots, 0 problems |
| Pixel comparison with gym-v79 | 216 of 216 identical |

### Notes
- After Done set on a short phone the page may scroll a little, so the top of the card (set label and name) can sit under the header. The steppers and Done set stay visible, and the rest of the card is one swipe away.
- Desktop Chromium only; the real-device checks in section 7 still apply.

## 12. Step 5: Home and Program (gym-v81 Home, gym-v82 Program)

Step 5 of the approved order (PHASE3A_DESIGN.md section 5) is "Home and Program". It was done as one step in two commits, so each screen can be reviewed and rolled back on its own:
- `786260d`: Home (gym-v81), checkpoint `checkpoint/phase3b-step5a`;
- `37b8e3e`: Program (gym-v82), checkpoint `checkpoint/phase3b-step5b`.

The start point is `checkpoint/phase3b-step5-start` = `76328bd` (gym-v80).

### 12.1 Home
**Layout, top to bottom on phones:**
- greeting with the date ("Good evening, Noa", from the profile name, which is optional);
- notices, each on one line: cloud save, first steps (progress and the next step), weekly report, photo reminder;
- today card: session, exercises/sets/minutes, the first 3 exercises, the readiness ring with its status;
- three key numbers: weeks in a row, workouts this week, volume vs last week;
- recovery summary: 3 muscle groups (today's first, then the least recovered), "Open map", the readiness tip, the last workout;
- the coach line;
- Start in the dock (the card's own button on wide screens).

Below that, unchanged: the body map (recovery / this week), history, quick actions (random, cardio, stretching, empty workout), the repeat button, my routines and ready routines.

**Replaced on Home (visual only; no calculation changed):**
- the session output bars (volume forecast, sets, duration) and the 8-workout trend line; sets and minutes are now in the today card's meta line;
- the weekly-load and consistency tiles, replaced by the three key numbers from the design;
- the first-steps checklist card, now one line that opens the next step; ✕ hides it for good, using the same key `gym.gsx`.

The old `gsCard()` is left in the code unused, for step 8 (cleanup).

**Recommendation fix: "repeat last workout" versus recovery.** Recorded in section 10 and now addressed.
- **Program day:** never replaced. If one of its main muscles is below 60%, Home shows a recovery note.
- **Weekly plan:** never replaced. It keeps the warning it already had.
- **Neither (the old "repeat last workout" case):**
  - if the last workout's least recovered main muscle is at 90% or more, the suggestion is unchanged;
  - if it is below 90%, Home suggests the freshest of the user's routines and the ready routines (scored by their least recovered main muscle), when one is at least 60% and fresher than the last workout. It says why (for example "Chest is still recovering (58%), so today's suggestion trains fresh muscles") and offers "Repeat last workout (Push) instead" in the same card. The existing Repeat button below also stays;
  - if nothing fresher exists, repeating stays the suggestion, with a recovery warning when a muscle is below 60%.
- **Coach:** the coach code is unchanged. Its brief reads the same today's-session function, so its "Today: …" line now names the same session as the Home card. Its algorithm and its other outputs are untouched.

Note: the app ships a default weekly plan (`PLAN0`) for some weekdays, so on those days the weekly-plan branch applies instead.

### 12.2 Program
**Layout:**
- header: split and days per week, level and goal;
- week card:
  - week N, with the lighter week ahead ("Lighter week: week 4", or "Deload week" during one);
  - the current 4-week block as segments (lighter week in blue, the existing info colour);
  - the coach chips;
  - "Build with coach" and "Rebuild";
- 7-day strip: training days marked, today highlighted, done-this-week check. Tapping a day opens that day's card and scrolls to it;
- A/B switch: the current week is marked with a dot;
- day cards: day, session, exercises/sets/minutes, done-this-week check, Start on today's card. Tapping a card still opens the exercise list with swap and the existing Start button.

**A/B is view only.** Swaps and Start always act on the current week (as before). While the other week is shown, the screen is a read-only preview with a note, and swap and Start are hidden.

**Unchanged:**
- generator, coach program, rebuild, delete, A/B weeks, deload, swap, which day cards are open (`gym.pgopen`);
- the saved program format (`gym.program`);
- the no-program screen.

**Approximations:**
- minutes per day are estimated as sets × 2.6, the same estimate Home already used when there is no workout history;
- "done this week" means a workout was logged on that weekday this week;
- the week strip starts on Sunday, like the rest of the app's weeks.

### 12.3 Files
| File | Change |
|---|---|
| `js/app.js` | `dash()` new markup; `viewStart()` order; `gsLine()`; `sessScore()`; `sessInfo()` recovery-aware no-plan branch and program note; `viewPlan()` new markup; `pgVw` view state; actions `hxMap`, `pgVw`, `pgJump` |
| `js/i18n.js`, `js/i18n-ru.js` | New keys `hxToday`, `hxFresh`, `hxFreshWhy`, `hxRepAlt`, `hxEx`, `hxSets`, `hxMin`, `hxMore`, `hxStreak`, `hxWeek`, `hxVol`, `hxRec`, `hxMap`, `hxStart`, `pgLightAt`, `pgDoneWk`, `pgThisWk`, `pgPreview` |
| `css/app.css` | "Phase 3B · step 5 · Home" and "· Program" blocks |
| `sw.js` | gym-v81, then gym-v82 |
| `tests/baseline.js` | New `homeRecoverySuggestion`, `homeLayout`, `programScreen`; `newUserRecovery` reads the readiness number as `.dash .rdn` (it moved into the today card) |
| `tests/layout.js` | New screen `plan` (Program with a saved program, week 3); the matrix is now 126 screenshots |

### 12.4 Tests (gym-v82)
| Check | Result |
|---|---|
| `tests/baseline.js` | **35/35 PASS** (32 existing + 3 new) |
| `tests/check-sw-version.js` | OK |
| `tests/dock.js` | 16/16 |
| `tests/components.js` | 18 pages, 0 problems |
| `tests/layout.js --strict-start` (he/en/ru × dark/light × 360/390/1280, 7 screens) | 126 shots, 0 problems |
| Pixel comparison with gym-v80 | Only Home changed; the workout, Program without a program, exercises, profile and stats screenshots are identical |

**`homeRecoverySuggestion`** (he/en/ru) covers four cases:
- push session 1 h ago, no plan: a fresh-muscles suggestion with the reason; readiness is not "full"; the coach line agrees; "repeat last workout" starts that workout; Start starts the fresh session;
- the same session 5 days ago: "repeat last workout" as before;
- a weekly plan for today: the plan is kept with its warning, and Start starts it;
- a program day today: the program day is kept with a recovery note.

**`homeLayout`** (he/en/ru × 360/390):
- the greeting includes the name;
- 3 key numbers, and every notice is one line;
- 3 recovery rows;
- the today card is on the first screen;
- "Open map" reaches the map;
- the first-steps line hides for good;
- a new user sees "–" and no recovery rows.

**`programScreen`** (he/en/ru):
- header, week card and segments, a 7-day strip with 3 training days and today marked;
- Start only on today's card;
- week B is a read-only preview, keeps focus and does not change the saved program;
- the strip opens and shows a day;
- swap still changes the program;
- Start starts today's session of the current week.

### 12.5 Known issues
- Home is longer below the fold than the mockup, because the existing body map, history, quick actions and routines stay. Nothing was removed.
- The coach line on Home is the existing coach card, restyled only by position. The coach screen itself is step 7.
- Russian labels make the today card and day cards taller at 360 px (two-line meta), but nothing is clipped.
- Desktop Chromium only; the real-device checks in section 7 still apply.

## 13. QA-4 and QA-5 (gym-v83)

Corrections after the independent QA review of gym-v82 (`74834d5`). Commit `0945701`, checkpoint `checkpoint/phase3b-qa45` (start: `checkpoint/phase3b-qa45-start` = `74834d5`).

### QA-4: raw JavaScript in the program builder
- **Symptom:** in Program → Rebuild (the builder), the heading above the program preview showed the source of an arrow function with A/B placeholders. QA reported it in Hebrew at the Intermediate level; it showed in every language at every level.
- **Cause:** step 5 added the A/B preview note under the existing text key `pgPreview`. A later duplicate key in the same language object replaces the earlier one, so the builder heading `${T.pgPreview}` printed the function. The tests compared program screens but never opened the builder.
- **Fix:** the note has its own key, `pgPrevNote`, in he/en/ru.
- **Older duplicates:** a scan found three duplicate text keys from before step 5: `pgToday`, `pgDel` and `pgDeleted`.
  - `pgDel` and `pgDeleted` had identical copies, so the extra copies were removed.
  - `pgToday` had an unused first value ("Today's workout from your program") that the later "Today" always replaced, so the first value was removed.
  - What the app shows for these three keys is unchanged.
- **Test `noRawCode`:**
  - the language files must contain no duplicate keys;
  - every text key must be the same kind (text or function) in all three languages;
  - in he/en/ru, every tab, the builder at all three levels with deload on and off, the A/B preview, settings and the coach must show no `=>`, `${`, `function`, `undefined`, `NaN` or `[object`.
  - Run against gym-v82, it fails with the exact text QA saw.

### QA-5: unrelated workout shown as completion of the planned session
- **Symptom:** a new program marked today's Upper body as done because a different workout was logged earlier that day.
- **Cause:** "done this week" was any workout logged on that weekday. Workouts carry no link to the program day they came from.
- **Fix (no data change):**
  - a planned day is "done" only when a workout logged on that weekday this week contains at least half of that day's planned exercises (current A/B week), each with at least one done set;
  - any other workout that day shows "Workout logged today" ("Other workout logged" for earlier days) with a hollow marker, both on the strip and on the day card;
  - a day with no workout shows nothing.
- **Coach wording:** after any workout today, the coach's line said "Today's workout is done". It now says "Workout logged today" (he: נרשם אימון היום, ru: Сегодня тренировка записана). Only that heading changed; the body text and the coach's logic are the same.
- **Test `programDayStatus`** (he/en/ru):
  - a new program and a legs workout earlier today: not done; "Workout logged today" and the logged marker; the coach line agrees; history unchanged;
  - 3 of 4 planned exercises: done;
  - 1 of 4: logged, not done;
  - nothing logged: neither marker.
  - Run against gym-v82, it fails on the first case.

### Files
- `js/app.js`: builder note key, `dayState()` replaces `doneOn()` in `viewPlan()`.
- `js/i18n.js`, `js/i18n-ru.js`: `pgPrevNote`, `pgLogged`, `pgLoggedT`, coach heading; duplicates removed.
- `css/app.css`: logged marker and label.
- `sw.js`: gym-v83.
- `tests/baseline.js`: the two new tests.

### Tests (gym-v83)
- `tests/baseline.js`: **37/37 PASS** (35 existing + 2 new).
- `tests/check-sw-version.js`: OK.
- `tests/dock.js`: 16/16.
- `tests/components.js`: 18 pages, 0 problems.
- `tests/layout.js --strict-start`: 126 shots, 0 problems.

### Limitation
- Matching is by exercise names. A planned day whose exercises were mostly swapped mid-workout shows as "Workout logged today", not "done".
- The rule may also count a workout started from somewhere else but containing the same exercises.

## 14. QA-5 follow-up (gym-v84)

QA reviewed gym-v83. QA-4 is approved. The 50% exercise rule from section 13 could still show a partial session as done. Fix commit `8986448`, checkpoint `checkpoint/phase3b-qa5b` (start: `checkpoint/phase3b-qa5b-start` = `ba7621b`).

- **Rule:** a planned day is done only when one workout logged on that weekday this week contains every planned exercise of the current A/B week, each with at least its planned number of completed sets (halved in a deload week, exactly as Start sets them up).
  - This is the only full confirmation the stored data allows, because workouts carry no link to a program day.
  - Anything less shows the neutral "Workout logged" (today: "Workout logged today"), including a partial session, a different workout, or a planned session with one set skipped.
- **Text:** the earlier-day label "Other workout logged" became the neutral "Workout logged" (he: נרשם אימון, ru: Тренировка записана). The coach heading from section 13 stays "Workout logged today".
- **Unchanged:** history, data structures, A/B programs, recovery calculations, the Start flow.
- **Test `programDayStatus`** (he/en/ru) now covers:
  - full completion (all planned sets): done;
  - one set short: logged;
  - the QA case of 3 of 22 planned sets: logged, not done, and the strip's label does not say done;
  - 1 of 4 exercises: logged;
  - an unrelated workout: logged, coach agrees, history unchanged;
  - nothing logged: no marker.
  - Against gym-v83, both the one-set-short case and the 3-of-22 case fail (shown as done).
- **Tests (gym-v84):** baseline **37/37 PASS**; check-sw OK; dock 16/16; components 0 problems; layout 126 shots, 0 problems.
- **Limitations:**
  - a session where planned exercises were swapped for alternatives, or sets were left unticked, shows "Workout logged", not done;
  - extra sets or extra exercises do not stop it from counting as done.

## 15. Step 6: Exercises and Recovery map (gym-v85 Exercises, gym-v86 Recovery map)

Step 6 of the approved order (PHASE3A_DESIGN.md section 5), done in two commits:
- `28d94ce`: Exercises (gym-v85), checkpoint `checkpoint/phase3b-step6a`;
- `c2c1c98`: Recovery map (gym-v86), checkpoint `checkpoint/phase3b-step6b`.

The start point is `checkpoint/phase3b-step6-start` = `07cdab3` (gym-v84).

### 15.1 Exercises (design: one search field, one scrolling chip row, equipment in a sheet, list on the first screen)
**Layout:**
- search field;
- the "describe it" words in one scrolling row;
- muscle groups as one chip row with counts (it replaces the figure tiles);
- a compact group header: name, count, recovery word and % (only with workout history), Start group and Filters on one row. The "with the 5 recommended exercises" note is now the button's screen-reader description;
- level and equipment filters in a sheet, with active filters shown as removable chips and "Clear filters";
- rows: figure, name, "Recommended" tag, level, equipment, main muscles, and Add. The tip moved into details.

**Details sheet (new).** Opened by tapping an exercise in the list or in search results:
- main and helper muscles, level, equipment, rest;
- how-to (the full tip);
- the lifter's history: workouts, last time, best estimated 1-rep max, and "Progress in Stats", which opens the existing Stats progress for that exercise;
- current recovery of its main muscles, with the estimate note;
- Add (shows "In workout" once added) and Demo.

**Unchanged:**
- the exercise database, groups, exercise-to-muscle links;
- search (including describe-words and autocomplete), 3D/video demos, the add flow, Start group;
- the weekly plan section;
- stored data. Filters are view state only and are not saved.

**Equipment.** It comes from the existing `EQ()` classification (barbell, dumbbells, machine or cable, bodyweight). Machine and cable are one category because `EQ()` does not separate them.

### 15.2 Recovery map (design: same body map in red/amber, counts, front/back, tap for % and ready time)
**Unchanged:** the body paths, figure rendering, tap, front/back flip (`gym.mapSide`), This week mode and `recovery()`.

**Colour scale** (approved in Phase 3B: green, amber, red, grey for no data, always with a word). The colour now follows the state instead of blending between colours:
- below 50% fatigued, red (`--hi`, the same red as active muscles);
- 50–89% recovering, amber (`--warn`);
- 90% and above ready, green (`--ok`; muted on the figure so the body is not a lime block);
- no data, grey.

`recCol()` is also used by the Home recovery bars and the library chip, so those follow the same three states.

**Counts and note.** Counts per state appear above the figure. The estimate note there now says "An estimate … Not a medical measurement: listen to your body too" (all three languages). The same note appears in exercise details.

**Selecting a muscle:**
- tapping a muscle shows its name, state word, %, ready time, and a link to that muscle group's exercises in the library;
- the muscle list is buttons, so it works with a keyboard and screen readers. It shows the up to 4 least recovered muscles, and "All muscles (14)" expands it to all 14. Each row has name, state word, %, bar and ready time;
- choosing a muscle from the list highlights it on the figure, marks the row, and flips to the back when the muscle is only on the back.

**Most rested today:** three rows (figure, group, state word and %) instead of three cards. In Russian the word "Восстанавливаются" did not fit a third of the width.

**Empty history:** no numbers, the legend with the no-data state, and "The recovery map fills in after your first workout".

### 15.3 Files
| File | Change |
|---|---|
| `js/app.js` | `viewLib()` new markup; `openLibFilt()`, `openExInfo()`, `libFiltOk()`, `eqF`; actions `eqF`, `libClr`, `libFilt`, `exInfo`, `xdProg`; `addLib` refreshes open details; search result rows open details; `recSt()`, `recWord()`, `recFill()`, `musGrp()`, `recCol()` by state; `mapCard()` recovery branch; `musShow()`; actions `musTap`, `musPick`, `rmAll` |
| `js/i18n.js`, `js/i18n-ru.js` | New `lb*`, `eqN`, `xd*`, `rm*` keys; `recP` wording (estimate, not medical) |
| `css/app.css` | "Phase 3B · step 6 · Exercises" and "· Recovery map" blocks |
| `sw.js` | gym-v85, then gym-v86 |
| `tests/baseline.js` | New `libraryScreen`, `recoveryMap` |

### 15.4 Tests
- `libraryScreen` (he/en/ru × 360/390):
  - search plus one row of group chips (right to left in Hebrew), and an exercise on the first screen;
  - the group chip has a state word and %;
  - barbell + intermediate filters: every row matches, the sheet count matches the list, the badge and chips appear, and Clear restores the full list;
  - details are complete: muscles, how-to, 3 history figures, recovery, estimate note, demo, no raw code;
  - "Progress in Stats" opens that exercise;
  - Add from a row; details then show it as in the workout;
  - Demo opens from details, and search results open details;
  - nothing stored changes except the workout;
  - a new user sees no recovery chip, and details say "not logged yet".
- `recoveryMap` (he/en/ru):
  - empty history: no numbers or colours, 4-item legend, note;
  - fatigued, recovering and ready muscles in one history: each of 14 rows has the word and colour of its %, the counts equal the list, and the figure uses all three colours;
  - keyboard selection updates the panel and highlights the figure;
  - a back-only muscle flips the figure;
  - figure tap still works, and the exercises link opens that group;
  - This week mode still works;
  - stored data is unchanged.

**Results (gym-v86):**
| Check | Result |
|---|---|
| `tests/baseline.js` | **39/39 PASS** (37 existing + 2 new) |
| `tests/check-sw-version.js` | OK |
| `tests/dock.js` | 16/16 |
| `tests/components.js` | 18 pages, 0 problems |
| `tests/layout.js --strict-start` | 126 shots, 0 problems |
| Pixel comparison with gym-v84 (same matrix) | 186 identical. Differences: Exercises (36 of 36), Home end (18 of 18, the map) and Home first screen (12 of 18, the recovery bars' state colours). Workout, Program, Profile and Stats are identical. |

### 15.5 Known issues
- The recovery map is on Home, so Home screenshots change below the fold (map, list, rested rows), and the Home recovery bars use the state colours.
- Equipment has four classes because the data has no finer split. Machine and cable are one class.
- A muscle that appears only on the back is selected by flipping the figure. Combined regions (for example abs and obliques) highlight together.
- Desktop Chromium only; the real-device checks in section 7 still apply.

## 16. Step 7: Stats, Profile, Coach (gym-v87)

Scope from `docs/PHASE3A_DESIGN.md` section 5 item 7 and the section 4 rows for these screens:

| Screen | Approved change | Kept exactly as before |
|---|---|---|
| Stats | Period switch, one large estimated-max trend per lift, three totals, recent records | All numbers and formulas |
| Profile | Profile header, body-weight and nutrition tiles, one settings list, sync and backup status | kg storage, backup format, sign-in, sync |
| Coach | One "today's call" with reasons, short insight cards, quick questions | Coaching algorithm and its output |

Commit `ee996a7` (gym-v87), checkpoint `checkpoint/phase3b-step7`. Start point `checkpoint/phase3b-step7-start` = `5dd3cad`.

### 16.1 Stats
- The page tabs are one row that scrolls sideways (44 px targets); the page itself no longer overflows.
- The overview starts with the new block: period switch (4 weeks, 12 weeks, 1 year; view state only, not stored), lift chips for
  the three exercises logged most often with weight in the period, the estimated 1RM of the latest session of that lift with its
  change over the period, and a trend chart (`series()` points, same Epley formula), then workouts, volume (`vol()`, `volF()`)
  and new records for the period, and up to five recent records.
- A record is a set in the period that beats every earlier set of that exercise. With earlier history this is the weekly
  report's rule; the first ever session of an exercise is not a record.
- The weekly summary card, all-time numbers, consistency calendar, muscle sets and every sub-page are unchanged below.

### 16.2 Profile
- After the header: a body-weight tile (latest weigh-in, change since the weigh-in about 3 weeks earlier, small trend line;
  opens the body-weight section in Stats) and an eaten-today tile (today's kcal of target and protein, the same numbers as the
  nutrition ring; opens the nutrition section). Without a profile the second tile opens profile setup.
- One settings list on the page: weight unit, language, appearance, default rest (the existing handlers and stored keys),
  workout reminders (existing sheet) and all settings (the existing sheet: timer, progression, bar, backup).
- `setUnit`, `setTheme` and `setLang` now reopen the settings sheet only when it is open, so using them on the page keeps the
  page and keeps focus. Stored weights stay in kg.
- Sync and backup status: signed in shows "Saved to your account" with the live sync status and Sync now; otherwise "Saved on
  this device only" with the last backup date, Sign in (existing sign-in in settings) and Backup (the existing backup file,
  same format).
- The nutrition goal and food diary follow under a "Nutrition" heading, unchanged. History, achievements, measurements and photos
  links stay at the end; the settings link moved into the settings list.

### 16.3 Coach
- Today's call: the heading and text are `coBrief()` output, unchanged, with its existing buttons. Under it, three facts read from
  data the call already uses: average estimated recovery, this week's workouts of the goal, and the last workout. They are shown
  only with history and do not change the call.
- Purple and blue surfaces replaced by neutral cards with one accent (scoped to the coach sheet; the Home coach card and the
  post-workout note are unchanged). Today's weights, insights and the questions are the existing content.
- No new buttons: insight cards keep the one action that existed (stretching); the approved mock-up's example actions ("Apply to
  today", "Plan my week") have no existing function and were not added. The quick questions are the existing questions with
  their answers.

### 16.4 Files
- `js/app.js`: `prsWin()`, `stProgress()` and the overview call; `meTiles()`, `meSet()`, the order in `viewMe()`, `meLinks()`
  without the settings row; `coWhy()` and the brief markup in `openCoach()`; `stPer`/`stLift` actions; `setUnit`/`setTheme`/
  `setLang` sheet condition; `syPaint()` also updates the Profile status line.
- `js/i18n.js`, `js/i18n-ru.js`: 29 keys per language (`st*`, `me*`, `coCall`, `coWhyL`, `coR_*`).
- `css/app.css`: three blocks appended ("Phase 3B · step 7 · Stats / Profile / Coach sheet").
- `sw.js`: gym-v87. `tests/baseline.js`: `statsScreen`, `profileScreen`, `coachSheet`.

### 16.5 Tests
- `node tests/baseline.js`: **42/42 PASS** (39 existing + 3 new). The three new tests fail on `5dd3cad`.
  - `statsScreen`: he/en/ru at 360 px: no page overflow, tab row scrolls; default 12 weeks; estimated max, workouts, volume and
    record count checked against an independent calculation from the stored workouts, for 12 and 4 weeks; keyboard switch keeps
    focus; lift switch; existing sections and the strength picker; no stored change; empty history.
  - `profileScreen`: he/en/ru at 360 px: tiles show stored values and open their sections; six settings rows, named controls,
    no overflow; unit, theme, rest and language work on the page without opening a sheet, stored kg and data unchanged; all
    settings, unit inside the sheet, reminders; backup file downloads; no-profile state.
  - `coachSheet`: he/en/ru: today's call equals the coaching text for the logged-today case and for a new user; facts; no button
    without an action; no purple surface; no raw code; all questions present and open; the call's action runs without errors.
- `check-sw-version` OK; dock 16/16; components 18 pages, 0 problems; layout 126 shots, 0 problems.
- Pixel comparison with `5dd3cad` (252 shots): only Stats and Profile differ (72); Home, Workout, Program, Plan and Exercises
  are identical.

### 16.6 Known issues and limitations
- Profile puts settings and sync above the food diary as approved; someone who logs food daily scrolls further (the eaten-today
  tile jumps there in one tap).
- The trend uses the period's sessions; with one session in the period it shows the value without a chart.
- Insight cards have an action only where one existed; no new coach actions were invented.
- Desktop Chromium only; the real-device checks in section 7 still apply.

### 16.7 Recorded for step 8 (final polish), not fixed here
- From step 6 QA: duplicate or trailing separators in some exercise search results. Cause found: in `libRes()` a matched
  concept key with no label in `T.xcon` still adds " · ", so "curl" results read "Arms · ". Also seen: the search "row"
  lists "Chest press machine" as "pull". Both are left for step 8.

## 17. Step 8: QA fixes and final polish (gym-v88)

Scope: `docs/PHASE3A_DESIGN.md` section 5 item 8 ("Remove unused CSS overrides (T5), full regression, before/after
screenshots, report") plus the five items from the QA of gym-v87. Commit `793a060` (gym-v88), checkpoint
`checkpoint/phase3b-step8`; start point `checkpoint/phase3b-step8-start` = `926470b`.

### 17.1 QA-1: new records in Stats vs the weekly summary
- Cause: Stats (step 7) counted a set that beat every earlier set of the exercise, including earlier sets in the same week. The
  weekly summary counts an exercise whose best estimated 1RM in the week beats its best before the week, and never counts an
  exercise with no history before the week. Four workouts in a fresh week therefore gave Stats 1 (or more) and the summary 0.
- Fix: Stats' records are now taken from the weekly summary itself (`weekRep`) for every week that overlaps the period, kept
  when the record set is inside the period, counted once per exercise (latest record shown). The weekly summary is
  unchanged. A week's record is always in the count of a period that contains it.
- Under Recent records, one line states the rule ("in some week of the period, an exercise beat its best estimated 1RM from
  before that week; same rule as the weekly summary; each exercise counts once").
- Test `qaRecordRules` (he/en/ru, 4-week period): fresh week with four rising workouts (0/0), earlier history before the
  period (1/1), earlier history inside the period (1/1), a record in an earlier week only (week 0, period 1), the same exercise
  in two weeks (1/1); the weekly card, the weekly sheet and the Stats totals and list are read from the screen.

### 17.2 QA-2: coach "sets a week" vs Stats
- Both count sets the same way (`muscleLoad`: a main muscle one set, a helper half a set). Stats shows the last 7 days; the
  coach shows a weekly average of the last 14 days, and divided by 2 even when the history was younger than 14 days. With all
  workouts in the first week this halved the number (6 in Stats, 3 in the coach).
- Fix (`coSets`): the weekly average is taken over the history it covers, at least 7 and at most the window (14 or 28 days).
  With 14 days or more of history nothing changes. The insight text now says "(weekly average of the last 14 days)".
- Effect on coaching: the "few sets" / "a lot of sets" insights, the coach FAQ figure and the program interview's defaults use
  the corrected average for users with less than 14 days of history. The rules and thresholds are unchanged.
- Test `qaCoachSets` (he/en/ru): first week, 3 workouts × 2 chest sets: Stats 6, coach about 6 and the period named; longer
  history: the 14-day average (3) is kept.

### 17.3 QA-3 and QA-4: exercise search
- QA-3 cause: a result label joins the matched describe-words, but only 12 of the 26 have a label; a match on one without a
  label ("curl") added " · " with nothing after it. Fix: only labelled words are listed.
- QA-4 cause: the "pull" rule tested the English name for the text "chin", which is inside "machine"; every machine was tagged
  "pull" (and "hang"). Fix: whole-word match for these two rules.
- Test `qaSearchResults` (he/en/ru, 6–7 queries each, including Hebrew and Russian words): no empty, leading or doubled
  separators in the label or muscle line; the chest machines are never tagged "pull" and are not listed for "row", "חתירה"
  or "тяга".

### 17.4 T5: unused CSS
- 30 class names that appear in no script, page or test (and are not built at run time) were removed from `css/app.css`:
  79 selectors, 66 whole rules, 5.4 KB. Classes built at run time (`k-…`, `rs…`, `l…`, `z…`, `bm-…`) and the component
  library (`hx-*`) were kept.
- Check: the layout matrix (126 shots, 252 images) was taken with the stylesheet before and after the removal: 252/252
  pixel-identical.

### 17.5 Final polish and accessibility
- Accessibility sweep at 360 px in he/en/ru over Home, Program, Exercises (list, search, details), Profile, settings, Stats
  (overview, strength, weekly sheet), Coach and the active workout: every visible control has a name, every field a label, no
  duplicate ids, document language and direction match. One finding: exercise names in search results were 23 px tall; they now
  have a 44 px tap area without moving the layout. Kept as test `a11yScreens`.
- Visual result: only Stats differs from gym-v87 (29 of 252 layout images: the record line and counts).
- One accent (gym-v89, commit 8b): the purple left on coach surfaces outside the coach sheet (coach card on Home, builder card
  on Program, the program interview's progress, options, tip and summary, the post-workout note, the coach avatar) now uses
  the neutral surfaces and the single orange accent. CSS only, appended; no markup or logic change.

### 17.6 Tests
- `node tests/baseline.js`: **46/46 PASS** (42 existing + `qaRecordRules`, `qaCoachSets`, `qaSearchResults`,
  `a11yScreens`); all four new tests fail on gym-v87 with the reported problems.
- `check-sw-version` OK; dock 16/16; components 18 pages, 0 problems; layout 126 shots, 0 problems.
- Pixel comparison with gym-v87: 223/252 identical; the 29 others are Stats.

### 17.7 Known limitations
- Searching the word "chin" still lists machines: general fuzzy search matches a word inside another ("chin" in "machine").
  Changing the fuzzy matcher affects every search, including Hebrew prefixes, and was left as is.
- Period records follow the weekly summary, so an exercise first logged inside the period counts from its second week on.
- The accessibility sweep is automated (names, labels, ids, target sizes); it is not a screen-reader test on a phone.
- Desktop Chromium only; the real-device checks in section 18 remain.

## 18. Consolidated production release blockers (all open)

| # | Blocker | Source |
|---|---|---|
| 1 | Real-device checks D1–D9 on iPhone (Safari and Home Screen app) and Android (Chrome and installed app): update during a workout, full storage, backup download and restore, private mode, offline, rest timer, new user, RTL/EN/RU on a small phone | `docs/AUDIT_PHASE2.md` section 9 |
| 2 | Real-device checks of the Phase 3B UI: tab bar and dock safe areas and dynamic viewport height; active workout (Done set and spotter above the home indicator, steppers with touch and keypad, rest bar on a narrow phone, the QA-3 short-phone check); Exercises, Recovery map, Stats, Profile and Coach touch targets | sections 7, 10, 12, 15, 16 |
| 3 | Partial-versus-full workout backup reconciliation: decide and test — **fixed on `develop` in Phase 4A (gym-v90), pending QA** | Phase 2.1; `docs/PHASE4A_DATA_INTEGRITY.md` |
| 4 | S1: Firestore security rules are not in the repository; per-user isolation cannot be reviewed or tested — **Phase 4B.1: least-privilege `firestore.rules` proposed and tested on the emulator (45/45); production rules not yet provided or reviewed; open until the owner reviews and deploys** | `docs/AUDIT_PHASE1.md`; `docs/PHASE4B1_FIREBASE_SECURITY.md` |
| 5 | S2: restrict the public Firebase web API key to the app's domain | `docs/AUDIT_PHASE1.md` |
| 6 | S3: no Content-Security-Policy | `docs/AUDIT_PHASE1.md` |
| 7 | S4: backup restore has no size limit — **fixed on `develop` in Phase 4A (10 MB and record limits), pending QA** | `docs/AUDIT_PHASE1.md`; `docs/PHASE4A_DATA_INTEGRITY.md` |
| 8 | B4: camera spotter never tested on a real phone camera | `docs/AUDIT_PHASE1.md` |
| 9 | B5: 3D demo arm positions in 5 exercises not checked against motion capture | `docs/AUDIT_PHASE1.md` |
| 10 | Signed-in sync status on Profile not tested (Firebase is off on staging) — **Phase 4B.1: tested with the real app on the emulator (he/en/ru); real Firebase sign-in and the real project still untested** | section 16; `docs/PHASE4B1_FIREBASE_SECURITY.md` |
| 12 | F6: on a shared device, signing in with a second account uploads the first account's local data into it — **fixed on `develop` (gym-v92), hardened in gym-v93 (storage-full lock, crash recovery, tabs, photos, legacy data), pending QA; open gym-v73 apps keep the old behaviour until reopened, release steps in section 10.6** | Phase 4B.1; `docs/PHASE4B1_FIREBASE_SECURITY.md` section 9 |
| 11 | Before any release: `node tests/check-sw-version.js`, the full test suite, and approval to merge `develop` into `main` | process |

