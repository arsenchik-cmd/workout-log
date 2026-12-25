# HYPERIONX — Phase 4C actual results (physical devices and real Firebase)

This file records only tests that were **actually performed** by the owner/tester on a physical device or against the
Firebase **test** project, as reported to the developer. Instructions and expected results:
`docs/PHASE4C_DEVICE_CHECKLIST.md` (revision 2).

**Any test ID and mode not listed in section 3 is NOT PERFORMED.** Nothing here is inferred from simulations; automated
and simulated results are in `docs/PHASE4C_REAL_DEVICE_TESTING.md` section 8.

## 1. Devices
| Device | Model | OS version | Browser and version | Small phone? | Notes |
|---|---|---|---|---|---|
| iPhone 1 | iPhone 17 Pro | iOS 27.2.1 (reported; which phone to be confirmed) | Safari (version follows iOS) | No (6.3-inch class) | Owner's device |
| iPhone 2 | iPhone 15 Pro Max | to be confirmed | Safari | No (large) | Owner's device; second device for sync/restore tests |
| Android | Samsung Galaxy S21 | To be confirmed | Chrome | No (6.2-inch class) | Owner's Android phone, used from F8 on |

## 2. Firebase test project
Set up by the owner in the console on 2026-12-24 (owner's local time), guided step by step; each step confirmed from the
owner's photos of the screen. Only the public web configuration was received; no passwords, private keys or
service-account credentials were requested or received.

| Item | Status |
|---|---|
| Project `hyperionx-test` (separate Google account from production; Spark, no-cost plan; Analytics off) | Done |
| Sign-in providers: Email/Password (email link off) and Google | Done |
| Authorized domains: `hyperionx-test.firebaseapp.com`, `hyperionx-test.web.app`, `hyperionx-staging.github.io`; `localhost` removed | Done (a typo `syaging` was spotted in a photo and corrected) |
| Email enumeration protection on | Done (on by default) |
| Password policy: Require enforcement, minimum 8, no other requirements | Done (saved; confirmed after a page reload) |
| Firestore: Standard edition, `(default)`, location `nam5`, production mode | Done |
| Rules: `firestore.rules` from `develop` published in the TEST project (version "Today 9:56 PM") | Done |
| Web app `hyperionx-staging` registered (no Hosting); public web configuration received | Done |
| Browser key restricted: websites `https://hyperionx-staging.github.io/*`, `https://hyperionx-test.firebaseapp.com/*`; APIs Identity Toolkit, Token Service, Cloud Firestore | Done (console shows "HTTP referrers, 3 APIs") |
| Key restriction spot check by the developer (no account created): staging referrer reaches sign-in (wrong-password answer); no referrer, another site and an unlisted API are refused | Pass |
| Staging built for the test project | Deployed with the owner's approval (staging commit `41ad9cd`; `version.json` firebase `test:hyperionx-test`; label `STAGING · gym-v98 · 8777ddc · TEST FIREBASE`); no file references the production project |
| Google account for Google sign-in tests | QA asks for a dedicated non-admin Google test account (not a member of the project); requested from the owner. The project owner's account (owner's earlier choice) only as a fallback, recorded if used. Passwords stay with the owner |
| `tests/real-firebase.js` against the test project | Run twice, 27/27 each (section 2a) |

Incident: while opening the Cloud console the browser first showed the **production** project `hyperionx` (another
account), on its API key's edit page. The owner was told to stop and leave without saving; the owner confirmed that
nothing was changed or saved there. No production setting was changed by the developer.

## 2a. Automated integration test against the test project (developer, 2026-12-25 UTC)
`HX_TEST_CONFIG=<test config> node tests/real-firebase.js --app https://hyperionx-staging.github.io`; project ID checked
as `hyperionx-test` before the run (the script also refuses `hyperionx` and the production key). Fictional accounts
`hx-test-<random>-<n>@example.com` with random passwords; fictional workout records.

| Area | Checks | Result |
|---|---|---|
| Sign-up, sign-in, token refresh | 3 | Pass |
| Email enumeration protection (same error for unknown email and wrong password; neutral reset; createAuthUri) | 3 | Pass |
| Password policy, Require mode (7 characters refused by the server) | 1 | Pass |
| API key: other website refused; non-Firebase API refused | 2 | Pass |
| Security rules as published: owner read/write/query; other account cannot read, query or write; signed out refused; no delete of records (tombstones only); unknown record shape refused; photos owner-only | 13 | Pass |
| App in a browser (desktop Chromium at phone size, not a phone): sign-up through the app and first sync; a second device receives the workout; a second account on the same device does not get the first account's data; real Firebase SDK under the CSP; no CSP violation | 5 | Pass |
| **Total** | **27** | **27/27, both runs** |

Rules verification: the published rules were seen in the console (owner's photo, version "Today 9:56 PM", text equal
to `firestore.rules` on `develop`), and their behaviour was checked by the 13 rule checks above. The developer has no
admin access to the project, so the deployed rules text was not read directly.

Live staging checks on this build: `live4a` 15/15; `verify-live` 78/84; the 6 differences are the label
(" · TEST FIREBASE" suffix) and "Firebase config disabled" in 3 languages, which that script expects only for the
Firebase-disabled build. Expected, not defects.
**Update (QA follow-up):** that check is now `tests/staging-live.js` in the repository and takes its expectations
from the build's `version.json`. For the TEST FIREBASE build it expects the " · TEST FIREBASE" label, the test
project's config (not production), a CSP frame-src with only the test auth domain, no Firebase request while signed
out, and no request naming the production project or key. Live: **90/90** (the previous 84 plus 6 stricter checks).
Controls: the disabled build 87/87 locally; disabled expectations against the live TEST FIREBASE site fail (9 checks);
a production key in the config fails; a production Firebase mode is refused.

Limitations and findings:
- **RF2 (fixed in the test, not the app):** the first run did not delete the two accounts the test makes through the
  app. `tests/real-firebase.js` now deletes them (second run: "2 account(s) made through the app deleted").
  **Two fictional accounts from the first run remain** in the test project (`hx-test-…-ui@example.com`,
  `hx-test-…-ui2@example.com`; their random passwords were not kept). The owner may delete them in Authentication →
  Users; harmless meanwhile.
- Fictional test records stay in the test project's Firestore under the deleted accounts (by design; no real data).
- Google sign-in, password-reset email delivery and real phones are not covered by this script; they are manual tests
  (checklist F and D sections).
- Desktop Chromium only; this is not a physical-device result.

## 3. Results log (one row per test, per mode, as performed)
| Date | Test ID | Mode | Device | Version label seen | Result | What the tester saw | Recorded by |
|---|---|---|---|---|---|---|---|
| 2026-12-25 | F1 | iS | iPhone 17 Pro, iOS 27.2.1 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` (owner's screenshot during F2, same session) | **Pass** | Fictional address `hxa-test1@example.com`. 7-character password refused; 8+ character password created the account and signed in (owner's report; exact refusal text not reported) | Developer, from the owner's report |
| 2026-12-25 | F2 | iS | iPhone 17 Pro, iOS 27.2.1 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` | **Incomplete** (first attempt) | Owner added a Squat set 41 × 4 to a workout, signed out and signed in again; screenshot after sign-in shows the workout still open with set 1 · 41 × 4 done and a rest timer at 0:46. Not yet reported: whether the workout disappeared while signed out, and the sign-out confirmation text. The workout was not finished first (step 1). To be repeated | Developer, from the owner's report and screenshot |
| 2026-12-25 | F2 | iS | iPhone 17 Pro, iOS 27.2.1 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` | **Pass** (repeated) | Signed out with a workout open: message "Signed out. hxa-test1@example.com's data is kept on this device and comes back when you sign in."; while signed out no account data shown (Start workout, "No data yet"). Signed in: the open workout (Squat 41 × 4) came back; finished it (1 set, 164 kg). Signed out and in again: History shows "1 workout", Thursday December 24, 1 set, 164 kg, Squat 41×4. Owner's screenshots. Settings sync status screenshot not provided | Developer, from the owner's report and screenshots |
| 2026-12-25 | F7 | iS | iPhone 17 Pro, iOS 27.2.1 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` | **Pass** | Wrong password for `hxa-test1@example.com`: "Wrong email or password." Unknown address `nobody-test9@example.com`: "Wrong email or password." Same message both times (owner's screenshots). A first try with a trailing comma in the address correctly showed "Enter a valid email." without contacting Firebase | Developer, from the owner's screenshots |
| 2026-12-25 | F8 | iS → aC (Android OS version to be confirmed) | iPhone 17 Pro → Galaxy S21 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` (Android photo) | **Pass** | Workout finished on the iPhone; on the Android phone signed in as the same account, History shows "אימון אחד" (1 workout): Thursday December 24, 5 min, 1 set, 164 kg, Squat 41×4 (owner's photo of the Android screen). Time to appear not measured | Developer, from the owner's photo |
| 2026-12-25 | F9 | aC → iS | Galaxy S21 (Chrome) → iPhone 17 Pro (Safari; the tab shows "Private") | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` | **Pass** | S21 in airplane mode with Wi-Fi off: finished the open workout "כתפיים + בטן" (Overhead press 10×5 ×2, 2 sets, 100 kg, 13 min); it showed as complete and in History while offline. Airplane mode off, about 30 s; the iPhone's History shows "2 אימונים": the offline workout once, above the Squat workout. No duplicate (owner's photos and screenshot) | Developer, from the owner's photos |
| 2026-12-25 | F5 | iS (normal tab) | iPhone 17 Pro, iOS 27.2.1 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` | **Pass** | Account created with the owner's real Gmail address (address not recorded here); signed out; Forgot password with the address and no password: "אם קיים חשבון עם האימייל הזה, שלחנו אליו קישור לאיפוס הסיסמה." Email "Reset your password for HYPERIONX Test" from noreply@hyperionx-test.firebaseapp.com arrived within a minute (23:45) **in the Spam folder**; the link set a new password; the new password signed in (owner's report and photos) | Developer, from the owner's report and photos |
| 2026-12-25 | F6 | iS (normal tab) | iPhone 17 Pro, iOS 27.2.1 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` | **Pass** | Forgot password for a plus address of the owner's Gmail that has no account: the same message as F5 ("אם קיים חשבון עם האימייל הזה, שלחנו אליו קישור לאיפוס הסיסמה."); after 2 minutes no email in the inbox or Spam (owner's report). A first try with an unrelated address showed the same message (no account exists for it in the test project, so nothing was sent) | Developer, from the owner's report and screenshot |
| 2026-12-25 | F3 | iS (normal tab) | iPhone 17 Pro, iOS 27.2.1 | `STAGING · gym-v98 · 8777ddc · TEST FIREBASE` | **Fail** | Signed out; "המשך עם Google" with the dedicated non-admin Google test account. A page on `hyperionx-test.firebaseapp.com` shows: "Unable to process request due to missing initial state. This may happen if browser sessionStorage is inaccessible or accidentally cleared. Some specific scenarios are - 1) Using IDP-Initiated SAML SSO. 2) Using signInWithRedirect in a storage-partitioned browser environment." Not signed in (owner's screenshot). See DEF-2 | Developer, from the owner's screenshot |

## 4. Summary
(F8 counted under iS and F9 under aC; both span two devices.)
| | iS | iP | aC | aP |
|---|---|---|---|---|
| Performed | 7 | 0 | 1 | 0 |
| Passed | 6 | 0 | 1 | 0 |
| Failed | 1 | 0 | 0 | 0 |
| Blocked | 0 | 0 | 0 | 0 |

## 5. Observations from device tests (not defects in saving or sync; for the owner's review, not changed)
| ID | Seen in | Observation |
|---|---|---|
| N4 | F2, iPhone 17 Pro | A workout with only Squat is named "Shoulders": the name comes from today's planned day ("Shoulders + Abs"), not from the exercises done |
| N5 | F2, iPhone 17 Pro; F8, Android | History says "1 sets" in English and "1 סטים" in Hebrew (plural used for one) |
| N6 | F1–F2, iPhone 17 Pro | The staging label covers part of the HYPERIONX wordmark (staging overlay only; not in the app or production) |
| N7 | F7, iPhone 17 Pro | Signed out, Settings lists every address whose data is kept on the device ("Kept on this device for: …"); here it also lists a non-test account from an earlier sign-in on the staging site (address not recorded here). Anyone holding the device can read the list. Behaviour of the Phase 4C account isolation; privacy point for the owner's review |
| N8 | F9, Galaxy S21 | The owner entered 33 kg × 7 in a set row of Lateral raise and ticked it, but the finished workout holds only Overhead press 10×5 ×2; most likely the orange "Done set 2" dock button was pressed (it logs the current exercise's next set with its values). Not reproduced; to check in a later test before calling it a defect |
| N9 | F9, iPhone 17 Pro | The iPhone Safari tab used for F1–F9 is a Private tab ("Private" in the address bar). Results stand, but storage in Private mode does not persist after the tab closes; D5 covers this explicitly |
| N10 | F5, Gmail | The password-reset email from the default sender (noreply@<project>.firebaseapp.com) landed in Gmail's Spam folder. For production, a custom sender domain (Firebase Authentication → Templates → custom domain) should be considered before launch; owner decision |

## 6. Verified defects (found on devices; not fixed; a fix needs the owner's approval before deployment)
| ID | Seen in | Defect | Evidence | Proposed fix |
|---|---|---|---|---|
| DEF-1 | F5, iPhone 17 Pro (Hebrew) | The password field says "סיסמה (6 תווים לפחות)" and the empty-form message says 6+, but a new account needs 8+ characters. Same in English ("Password (6+ characters)", "Enter email and a password (6+ characters).") and Russian ("Пароль (от 6 символов)", "…(от 6 символов).") | Owner's screenshot; `js/i18n.js` / `js/i18n-ru.js` keys `syPassPh`, `syFill`; `js/app.js` `syUp` requires 8 (Phase 4B.2), sign-in still accepts 6 for existing accounts | Text only: placeholder "Password" / "סיסמה" / "Пароль"; `syFill` without a number; keep the 8+ message at sign-up and 6 at sign-in (existing accounts). Version bump and tests; deploy to staging only with approval |
| DEF-2 | F3, iPhone 17 Pro Safari | **Google sign-in fails on iPhone Safari** with "missing initial state". The app uses `signInWithPopup` with the auth domain `<project>.firebaseapp.com`, a different site from the app (`hyperionx-staging.github.io`); Safari partitions storage between sites, so the Firebase sign-in helper page cannot read the state it needs. Firebase documents this for browsers that block third-party storage. Production has the same setup (auth domain `hyperionx.firebaseapp.com`, app on `arsenchik-cmd.github.io`), so it is expected to fail there too on iPhone; not checked against production | Owner's screenshot; `js/app.js` `syGoogle` (`signInWithPopup`); `js/fb-config.js` `authDomain` | Needs a design decision; options from Firebase's documentation: (a) self-host the sign-in helper on the app's own domain and use it as the auth domain (static files, possible on GitHub Pages; needs the OAuth client's redirect URI updated in the console); (b) sign in with Google Identity Services and pass the credential to Firebase; (c) Firebase Hosting with the auth domain on the same site. Each needs approval and console changes in the test project first; no production change |

## 7. Paused (2026-12-25, owner's request)
Device testing paused by the owner. Resume point:
- **Next:** F3 on Galaxy S21 Chrome (aC): sign out, "המשך עם Google" with the dedicated non-admin test account, record signed in or the error; it scopes DEF-2 (iPhone Safari failed).
- Then F4 (Google sign-in from the installed apps, iP and aP), then A1–A8, D1–D9, L1–L11, O1–O9, M1–M8 (camera, video, 3D, B5 review). D1, O8 and O9 need staging switched to gym-v73 and back: explicit approval first.
- Done so far: F1, F2, F5, F6, F7, F8, F9 passed; F3 failed on iPhone Safari (DEF-2). Open defects: DEF-1 (password hint says 6+), DEF-2 (Google sign-in on iPhone Safari). Observations N4–N10.
- Test state: iPhone normal Safari tab signed out; iPhone Private tab has `hxa-test1@example.com`; S21 Chrome signed in as `hxa-test1@example.com`. Staging unchanged: gym-v98 · 8777ddc · TEST FIREBASE.

### DEF-1 and DEF-2: detail (updated 2026-12-25, staging gym-v99)
Both are still open and unfixed in gym-v99: the rebrand changed only visible branding, so neither defect was touched.

**DEF-1: password hint says 6+, new accounts need 8+**
- Severity: low (text only; the server and the app enforce 8+ correctly at sign-up, and existing 6–7 character passwords still sign in, by design).
- Seen: F5, iPhone 17 Pro Safari, Hebrew. The same text is in English and Russian (`syPassPh`, `syFill` in `js/i18n.js` and `js/i18n-ru.js`).
- Reproduce: Settings → signed out → look at the password field placeholder; or press Sign in with both fields empty.
- Expected: no misleading minimum; sign-up states 8+.
- Proposed fix: text only (placeholder "Password"; `syFill` without a number). Needs approval; version bump; staging only.

**DEF-2: Google sign-in fails on iPhone Safari ("missing initial state"), intermittent**
- Severity: high for iPhone users who rely on Google sign-in (email and password sign-in works and is the fallback).
- Seen: F3, iPhone 17 Pro, iOS 27.2.1, Safari normal tab, gym-v98 staging, dedicated non-admin Google test account. Error page on `hyperionx-test.firebaseapp.com`: "Unable to process request due to missing initial state…" (owner's screenshot).
- Intermittent: the failure is reported as intermittent, not on every attempt. Only one failing attempt is recorded so far, with no recorded success on the iPhone, so the failure rate is unknown. That pattern is typical of this cause: Safari's storage partitioning and tracking prevention depend on recent interaction with the auth domain, whether the popup or a redirect is used, Private mode, and the "Prevent cross-site tracking" setting. One attempt can therefore succeed and the next fail.
- Cause (from the error text and Firebase's documentation, not yet proven on device): the app calls `signInWithPopup` with the auth domain `<project>.firebaseapp.com`, which is a different site from the app's origin. When the browser partitions or blocks third-party storage, the helper page cannot read its session state.
- Scope: production uses the same pattern (`hyperionx.firebaseapp.com` with the app on `arsenchik-cmd.github.io`), so it is expected to be affected. Not tested against production, by rule.
- Not yet tested: Galaxy S21 Chrome (the next test, F3 aC); the installed apps (F4: iP, aP); iPhone 15 Pro Max; and repeat attempts to measure how often it fails.
- Measurement plan for the resumed tests: 5 attempts per mode, recording each as success or the exact error, plus Safari's "Prevent cross-site tracking" state and normal versus Private tab.
- Fix options (each needs approval and test-project console changes first; no production change):
  1. Serve the auth helper on the app's own origin and set it as the auth domain.
  2. Use Google Identity Services, then `signInWithCredential`.
  3. Use Firebase Hosting with the auth domain on the same site.

## 8. Staging changed during the pause (2026-12-25)
- Staging moved from gym-v98 · 8777ddc to **ZEUSREP gym-v99 · f3a0433 · TEST FIREBASE**, with QA approval: rebrand step 1, visible branding only (docs/REBRAND_ZEUSREP_STEP1.md). It is still connected only to `hyperionx-test`.
- F1–F9 above were performed on gym-v98. The app logic they cover is unchanged in gym-v99 (only names, slogan and icons changed). The resumed tests run on gym-v99, and the label on each test records the version.
- Test-user data: the Firestore data in `hyperionx-test` was not touched by the deployment. Data on the phones stays in place, because the service-worker update keeps local storage. The integration run deleted only the 2 fictional accounts it created itself.
- The resume point in section 7 is unchanged: F3 on Galaxy S21 Chrome.
