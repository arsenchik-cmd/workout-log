# HYPERIONX — Phase 3A: premium UI/UX design proposal

Status: **proposal, waiting for design approval.** Nothing in this phase changes the working application.
Baseline: `checkpoint/phase2.1-end` (`aff6ef6`). Phase start checkpoint: `checkpoint/phase3a-start` (`b4c846f` =
`aff6ef6` + two documentation-only commits). Work branch: `phase3-design`.

## 1. Deliverables

| Deliverable | Where |
|---|---|
| Visual previews (8 mobile screens, 390×844, Hebrew / English / Russian, dark / light) | Design canvas “HYPERIONX redesign proposal” (private Claude artifact): https://claude.ai/artifact/Vpibs4Cm2kLXdSQk17xV5W |
| Comparison with the current interface | Same canvas, second row: the current app’s screens (gym-v74 on `develop`, fictional data) under each proposal, with notes |
| Design system and component specifications | Canvas board “Design system” and section 3 below |
| Screen-by-screen proposal | Canvas board “Proposal and plan” and section 4 below |
| Implementation plan | Section 5 below |
| Regression results | Section 6 below |

The previews are not part of the repository and are not deployed. All names and figures in them are fictional
(“Noa”, Push A, 72.5 kg …). Every phone preview has Tweaks for language (en / he / ru) and theme (dark / light);
steppers, filters, switches and “Done set” work in the preview.

## 2. Constraints kept

- Brand name, logo (`icons/mark.png`) and core colours unchanged. No branding change is proposed.
- No change to application logic, features, data structures, storage keys, Firebase, authentication, coaching
  algorithms or workout calculations. No application file was modified in this phase.
- Original visual design. Leading fitness apps were used only as a quality bar (clarity, thumb reach, focus during
  a set); no layout, icon or asset was copied. Icons and the body figure in the previews are drawn for this proposal.

## 3. Design system

### Colour tokens (contrast measured, WCAG 2.x)

| Token | Dark | Light | Use | Contrast on background · card |
|---|---|---|---|---|
| `--bg` | #0A0A0C | #F4F4F6 | Screen (Obsidian / Chalk White) | — |
| `--s1` | #151518 | #FFFFFF | Card, tab bar | — |
| `--s2` | #1F1F24 | #EBEBEF | Controls inside cards (Carbon Steel) | — |
| `--ink` | #F4F4F6 | #0A0A0C | Text | dark 18.0 · 16.6; light 18.0 · 19.8 |
| `--mu` | #A1A1AA | #55555D | Secondary text (Slate Ash adjusted for AA) | dark 7.7 · 7.1; light 6.7 · 7.4 |
| `--or` | #FF6B1A | #FF6B1A | Primary fill (Hyper Orange); text on it is Obsidian | Obsidian on orange 6.9 |
| `--oi` | #FF7A2E | #B8410A | Orange used as text; active tab | dark 7.6 · 7.0; light 5.0 · 5.5 |
| `--bl` | #1EA7FF | #0B6FB0 | Ready; data lines (Pulse Blue) | dark 7.6 · 7.0; light 4.9 · 5.4 |
| `--am` | #FFB020 | #A85A00 | Recovering | dark 10.8 · 10.0; light 4.6 · 5.1 |
| `--rd` | #FF4D5E | #D61F35 | Fatigued, active muscles, errors | dark 6.1 · 5.6; light 4.7 · 5.1 |

Rules: Hyper Orange marks the single primary action and “you are here”. In light mode it is only a fill
(orange text on light is 2.6:1). No other accent hues (the purple in today’s coach and the lime in today’s recovery
map go).

### Type

Archivo and Heebo, both already loaded by the app. Today the app uses Archivo only expanded (width 125, weight 800) for display text and Heebo for everything else; the previews use regular-width Archivo for Latin text and Heebo for Hebrew. Which to keep for Latin body text is a detail to settle in 3B step 1. Scale: display 44/800, title-1 30/800, title-2 24/800,
headline 17/700, body 15/400, caption 13/500. Tabular figures for numbers. Sentence case instead of uppercase tracked
labels. Inputs 16 px (prevents zoom on iPhone Safari). Minimum text 13 px.

**Finding:** neither Archivo nor Heebo contains Cyrillic (Google Fonts subsets: Archivo latin, latin-ext, vietnamese;
Heebo hebrew, latin, latin-ext). Russian text therefore uses the device’s system font today. Option for approval: add
a Cyrillic face for Russian only.

### Space, shape, touch

4-point grid; screen margin 20; card padding 14–18; gap 12. Radii: chip 999, control 12–14, card 20, hero 24.
Touch targets: ≥ 44 px everywhere, ≥ 48 px for controls used during a set, 64 px “Done set”. The one primary action
sits in a dock at the bottom (thumb zone). Motion 150–200 ms, respects reduced motion.

### Components

Primary button (58–64 px), secondary button (44–50 px), chip, segmented switch, hero card, info card, list row
(56–64 px), weight/reps stepper (48 px −/+ buttons; step = the exercise increment; tap number for keypad),
done-set chip, rest ring, bottom tab bar (5 tabs, icon + label), action dock, one original line-icon set
(24 px grid, 1.8 stroke).

### Recovery colour scale

Below 50 % fatigued = red (unchanged, active muscles stay red); 50–89 % recovering = amber; 90 %+ ready =
Pulse Blue instead of the current green. Always paired with a number or word. **Needs approval.**

### Languages and direction

Logical CSS properties only, so Hebrew mirrors without a separate stylesheet. Mirror arrows, chevrons and progress;
never numbers, weights, times, chart time axes or the logo. Numbers sit in their own LTR span. Russian (≈30 % longer)
is the length test for every label; Russian uses a decimal comma.

## 4. Screen-by-screen proposal

| Screen | Current problem | Proposed | Kept exactly as now |
|---|---|---|---|
| All | On phones the five tabs are already a bottom bar with icons (they sit in the header only on wide screens); uppercase labels; emoji icons; several accent colours | Keep the bottom tab bar, restyled with the new tokens; one icon set; one accent; one primary action per screen in a dock above the tab bar | Tab ids and order (now, pg, lib, me, stats), menu and settings entries |
| Home | Install, cloud and first-steps banners plus a checklist come first; Start is below the fold | Greeting, today card with readiness, three key numbers, recovery summary, coach line, Start in the dock; banners collapse to one line | Readiness, streaks, quick start, “No data yet” |
| Active workout | Gym-mode header dominates; sets are a table of small inputs | One focus card for the current set; 48 px steppers; done-set chips; rest ring; next up; 64 px “Done set” | Set logging, rest timer and menu rest, autosave, save-failure warning, finish flow |
| Program | Long text cards; week as a list | Week progress with the lighter week, 7-day strip, A/B switch, day cards, Start on today | Program generator, A/B weeks, deload |
| Exercises | Search + 11 chips + muscle tiles before the list | One search field, one scrolling chip row, equipment in a sheet, list on first screen | All exercises, search, 3D demos, history |
| Recovery | Large lime body, no numbers | Same body map in red/amber/blue, counts, front/back, tap for % and ready time | Recovery calculation, body paths, tap and flip |
| Stats | Tab row overflows; no trend line | Period switch, one large estimated-max trend per lift, three totals, recent records | All numbers and formulas |
| Profile | Nutrition dominates; settings in a separate sheet | Profile header, body-weight and nutrition tiles, one settings list, sync and backup status | kg storage, backup format, sign-in, sync |
| Coach | Purple/blue sheet with long text | One “today’s call” with reasons; short insight cards with one action each; quick questions | Coaching algorithm and its output |

The recovery figure in the preview is a simplified drawing to show the colours; Phase 3B keeps the app’s existing
body map paths.

## 5. Implementation plan (Phase 3B, only after approval)

1. Tokens added to `css/app.css` next to the current ones; no visible change (tests and screenshots identical).
2. Base components, used by new markup only.
3. Navigation: restyle the existing bottom tab bar and add the action dock, same ids and handlers; RTL checked.
4. Active workout (highest value and risk) with extra tests for set logging, rest timer and the save-failure bar.
5. Home and Program.
6. Exercises and Recovery (recovery colours only if approved).
7. Stats, Profile, Coach.
8. Remove unused CSS overrides (T5), full regression, before/after screenshots, report, stop for approval.

Gate after every step: 28/28 regression tests plus screenshots in he/en/ru × light/dark × 360/390/1280 px. One commit
and one checkpoint branch per step on `develop`; `sw.js` VERSION bumped for each step that changes app files. No merge
to `main` without approval.

## 6. Regression testing

`node tests/baseline.js` on `phase3-design` at `b4c846f` (application code identical to `aff6ef6`): **28/28 PASS**.
Repeated after the documentation changes of this phase (no application files changed): see
`DEVELOPMENT_PROGRESS.md`.

## 7. Release blockers carried forward

- Real-device checks D1–D9 (`docs/AUDIT_PHASE2.md` section 9): not done.
- **New: partial-versus-full workout backup reconciliation.** The recovery backup made while storage fails holds
  logged sets only; how it reconciles with a later full backup of the same workout must be decided and tested
  before production release.
- S1 Firestore rules not in the repo; S2 API-key restriction unconfirmed; S3 no Content-Security-Policy; S4 backup
  size not capped.
- B4 spotter not tested on a real phone camera; B5 3D demo arm positions for 5 exercises not checked against reference.
- `tests/check-sw-version.js` must be run before any release (no CI).

## 8. Decisions requested

1. Approve the design direction, or name screens to change.
2. Recovery “ready” colour: Pulse Blue instead of green.
3. Russian: add a Cyrillic font for Russian only, or keep the system font.
4. The implementation order in section 5.

## 9. Limitations of this proposal

- Previews are static prototypes with sample data, not the app. They were checked on a desktop browser render only;
  they say nothing about real-device behaviour.
- All 48 proposed screens (8 × he/en/ru × dark/light) were exported and reviewed on contact sheets (section 10).
- Light-mode amber (#A85A00, chosen for text contrast) looks brown as a large fill on the recovery figure; a separate,
  lighter fill shade can be chosen in 3B step 1.
- Russian labels are about 30 % longer: on Home the content runs under the action dock (it scrolls on a phone), the
  Program title wraps to two lines, and “recovering” is shortened to “восстанавл.”.
- Previews and the app both load fonts from Google Fonts; offline, both fall back to system fonts.

## 10. High-resolution export for review

Exported before approval of Phase 3B (not part of the repository; delivered as a zip, 108 PNG files):

- `after/<lang>-<theme>/1-home … 8-coach.png`: the 8 proposed screens in he/en/ru × dark/light, 1170 × 2532 px (3×).
- `before/<lang>-<theme>/…`: the current app (gym-v74 on the development branch), same screens, data, languages and themes, 3×.
- `sheets/compare-<lang>-<theme>.png` (6): before and after rows; `sheets/proposal-<lang>.png` (3): dark and light rows.
- `boards/System.png`, `boards/Plan.png`, `boards/Compare.png` at 2×.

The proposed screens were rendered locally from the canvas files in plain Chromium, not in the canvas viewer. The
current-app screens were captured from the local development build with remote sign-in services blocked.

Correction found during the export: on phones the current app already shows its five tabs as a bottom bar with icons.
The proposal, the canvas and this document were corrected; the earlier decision “move the tabs to a bottom bar” was
withdrawn. Two preview faults were also fixed: Profile showed “Appearance: Dark” in light mode, and the Hebrew chart
labels were on the wrong sides of the time axis.

