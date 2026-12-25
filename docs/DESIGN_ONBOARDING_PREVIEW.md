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
