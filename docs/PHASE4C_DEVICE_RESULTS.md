# HYPERIONX — Phase 4C actual results (physical devices and real Firebase)

This file records only tests that were **actually performed** by the owner/tester on a physical device or against the
Firebase **test** project, as reported to the developer. Instructions and expected results:
`docs/PHASE4C_DEVICE_CHECKLIST.md` (revision 2).

**Any test ID and mode not listed in section 3 is NOT PERFORMED.** Nothing here is inferred from simulations; automated
and simulated results are in `docs/PHASE4C_REAL_DEVICE_TESTING.md` section 8.

## 1. Devices
| Device | Model | OS version | Browser and version | Small phone? | Notes |
|---|---|---|---|---|---|
| iPhone | — | — | — | — | not yet reported |
| Android | — | — | — | — | not yet reported |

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
| Staging built for the test project | Local build only (label `STAGING · gym-v98 · 8777ddc · TEST FIREBASE`); not deployed |
| Google account for Google sign-in tests | The account that owns the test project (owner's choice); its password stays with the owner |
| `tests/real-firebase.js` against the test project | Not run |

Incident: while opening the Cloud console the browser first showed the **production** project `hyperionx` (another
account), on its API key's edit page. The owner was told to stop and leave without saving; the owner confirmed that
nothing was changed or saved there. No production setting was changed by the developer.

## 3. Results log (one row per test, per mode, as performed)
| Date | Test ID | Mode | Device | Version label seen | Result | What the tester saw | Recorded by |
|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | No test performed yet | — |

## 4. Summary
| | iS | iP | aC | aP |
|---|---|---|---|---|
| Performed | 0 | 0 | 0 | 0 |
| Passed | 0 | 0 | 0 | 0 |
| Failed | 0 | 0 | 0 | 0 |
| Blocked | 0 | 0 | 0 | 0 |
