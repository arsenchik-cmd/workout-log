# ZEUSREP onboarding: design preview (not implemented)

Design only. No app code, staging, Firebase or production change. The app still has no onboarding; gym-v99 on staging is unchanged.

**Preview:** a private Claude design canvas, "ZEUSREP onboarding — design preview" (link given to the owner).
- Page "Interactive previews": 6 clickable phone prototypes (390×844): Hebrew, English and Russian × dark and light.
- Page "All screens": every screen side by side for Hebrew dark, English light and Russian dark.
- Tweaks on each frame: language, theme, Reduce motion, Screen (jump to any step).

## Flow
| # | Screen | Content |
|---|---|---|
| 1 | Intro | Anatomical figure. An orange lightning bolt strikes the chest, then the muscles light up in sequence with energy branches; then the official wordmark and EVERY REP. THUNDER. About 3.6 s, then it moves on by itself. "Skip intro" is always visible. |
| 2 | Welcome | Official emblem (gold Greek-key ring), wordmark, slogan, one line of copy. Buttons: Get started / Continue as guest / I already have an account. |
| 3 | About you | Name; age, height and weight as large −/+ steppers (cm, kg). |
| 4 | Goals | Five cards; pick up to 2. |
| 5 | Experience | Beginner / Intermediate / Advanced, each with a range. |
| 6 | Where you train | Gym / Home / Both, plus equipment chips. |
| 7 | Schedule | Weekday chips (2–6 days) and session length (30/45/60/75 min). |
| 8 | Your plan | The split comes from the number of days: 2–3 Full Body, 4 Upper/Lower, 5–6 Push/Pull/Legs. Reps come from the main goal and the level from experience; the week strip shows sessions and rest days. "Start training" flashes orange, then opens Home. |
| 9 | Home | A simplified stand-in for today's Home (unchanged by this design), with "Guest mode" when applicable. |
| — | Sign in | For existing users: Google / email (mock). Leads straight to Home, skipping onboarding. |

## Rules shown
- **Guest mode** is preserved: it goes straight to Home, and data stays on the phone.
- **Existing users bypass onboarding**: through "I already have an account". People with data already on the device would never see it.
- **"Skip"** on any step jumps to the plan with default answers.
- **Reduced motion** (system setting or tweak): no intro animation and no auto-advance; the intro shows its final frame with a "Continue" button.
- **Controls**: tap targets are 44–60 px, with real buttons and inputs; the Hebrew screens are right-to-left, with mirrored arrows.
- **Look**: black #0A0A0C, orange #FF6B1A, subtle gold #C9A35C (dark) and #7E6127 (light text). Font: Rubik (Latin, Hebrew, Cyrillic).
- **Logo**: the emblem and wordmark are cut from the official logo image. The light-mode wordmark has EUS recoloured to near-black, so it reads on light backgrounds.

## Open points for the design review
- The figure is a stylised SVG illustration, not a medical anatomy model.
- The logo assets are raster cuts from a JPEG; a vector master would be sharper.
- Answers are not stored. Saving them, the plan generator and where onboarding fits with the existing Program screen are implementation decisions for a later, approved phase.
- The Google sign-in button in the mock is affected by DEF-2 on iPhone Safari once implemented.

## Unchanged
DEF-1 and DEF-2 stay open (docs/PHASE4C_DEVICE_RESULTS.md). The Phase 4C records and the resume point (F3 on Galaxy S21) are kept.

---

# Revision 2 (design only)

I updated the same private canvas: version label "Revision 2 (examples)". Version history still holds revision 1. There is no app, staging, Firebase or production change.

## What changed, by review point
| # | Request | Design answer |
|---|---|---|
| 1 | Male and female figures | The intro shows a male and a female figure side by side with the same treatment. One orange bolt forks into both chests, then both light up together. |
| 2 | Choose a figure or not | A new "Choose your figure" step offers Male, Female or No preference, and the step can be skipped. The note says the figure is used for the body map. |
| 3 | Official logo throughout | The emblem and wordmark appear on the intro, welcome, every question screen (bolt next to the step label), plan card, Home header and sign-in. |
| 4 | kg/lb, cm/ft·in | Height has a cm / ft·in switch and weight a kg / lb switch. Switching converts a value already typed; an empty field stays empty. |
| 5 | Direct input + large controls | Each measurement has a typed number field between 50 px −/+ buttons. An out-of-range number is flagged "Check this number". |
| 6 | Environments | Gym, Home, Outdoors and Mixed, plus optional equipment chips ("Bodyweight only" included). |
| 7 | Skip one question | "Skip" on each question clears that answer and moves to the next question; it never jumps to the end. The plan screen has no Skip. |
| 8 | Never invent measurements / no fake personalization | Measurement fields start empty and are never estimated. −/+ on an empty field starts from a visible value only when the person taps it. Each plan value carries a YOURS or STANDARD tag. The header reads BUILT FROM YOUR ANSWERS, PARTLY FROM YOUR ANSWERS, or STARTER PLAN · NOT PERSONALIZED. "Skip setup" opens Home with "Free workout · No plan yet", not a made-up plan. |
| 9 | No account needed | "Get started — No account needed". The whole setup works on the phone. Home shows "On this phone" and an optional "Save to an account" card. |
| 10 | Reuse existing plan logic | The plan uses the app's Program builder table (SPLITS and splitKey in js/app.js, copied read-only into the preview), with the app's own goal names (Strength / Muscle / General fitness) and level names. Standard values match the builder's defaults for a new user: goal Muscle, Beginner, 3 days, 60 min. There is no new algorithm. |
| 11 | Cinematic identity, invitation to train | Fades between screens, staggered week-strip reveal, a pulsing "Start training" button on the plan and Home, and an orange flash into Home. |

## Example states on the "All screens" page
- **Hebrew dark:** every question answered. The plan shows Upper/lower, all values YOURS.
- **English light:** every question skipped. Shows the STARTER PLAN · NOT PERSONALIZED state.
- **Russian dark:** some questions skipped. Shows PARTLY FROM YOUR ANSWERS, with mixed YOURS and STANDARD tags.

The interactive frames start with no answers. A tweak, "Example answers" (none / partial / full), switches between these states.

## Open points for implementation (need approval later)
- The app's Program builder does not use environment or equipment today. Using them means extending that builder, not adding a second one. Until then the plan card makes no equipment claim.
- The app stores height in cm only. Weight already supports kg/lb through `st.unit`. Displaying ft·in would be new, with storage kept in cm.
- The figure choice versus the profile's `sex` field (used today for the body map and the calorie estimate) is a data decision for the implementation phase. The design keeps them separate and does not ask for sex.
- The figures are stylised SVG illustrations, not medical anatomy. The female figure is new in this revision.
- Motion is visible only in the live canvas. The PDF export shows still frames.
