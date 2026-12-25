# Phase 4B.2 — Security hardening

Status: development only (`develop` and staging). Nothing in production was changed: no Firebase console setting, no
rules deployment, no merge into `main`. Sources: the official documentation pages listed in each section, downloaded
on 2026-12-24 (Firebase and Google Cloud documentation), the app's code, and the Firebase JS SDK files bundled in
`js/vendor/`. Production settings could not be inspected (no console access, by design); every production item below
is a checklist for the owner, not a verified fact.

| Substep | Commit / checkpoint |
|---|---|
| Start | `checkpoint/phase4b2-start` → `24045fb` (gym-v93) |
| Legacy account privacy | `checkpoint/phase4b2-legacy` (gym-v94), `docs/PHASE4B1_FIREBASE_SECURITY.md` section 11 |
| 1. API keys and domains (audit) | `checkpoint/phase4b2-apikey` |
| 2. Authentication | `checkpoint/phase4b2-auth` |
| 3. Content Security Policy | `checkpoint/phase4b2-csp` |
| 4. App Check (evaluation) | `checkpoint/phase4b2-appcheck` |
| 7–8. Rollout, progress, blockers | `checkpoint/phase4b2` |

## 1. Firebase API key restrictions and required domains

Source: https://firebase.google.com/docs/projects/api-keys

### 1.1 What the documentation says
- Firebase API keys "identify your Firebase project and app"; "None of the Firebase-related APIs use an API key as
  authorization for calling the API." Data security comes from Security Rules and App Check, "not by keeping your
  Firebase API key secret". Keys restricted to Firebase services "do not need to be treated as secrets".
- "it's critical that you apply appropriate API restrictions to prevent unauthorized use of your project's quota".
- Since May 2024, Firebase-provisioned keys get API restrictions automatically (existing unrestricted keys were
  restricted then to the Firebase-related APIs plus the project's enabled APIs; keys that were already restricted or
  not created by Firebase were not changed).
- "For API keys in use by production apps, be cautious about changing its restrictions or limits. You should test the
  new settings in a testing app and with a test API key before changing restrictions or limits for your production API key."
- Removing a required API from the allowlist causes `API_KEY_SERVICE_BLOCKED` / 403 errors.
- Use separate, restricted keys for any non-Firebase Google API; staging must use its own Firebase project and keys.

### 1.2 What this app needs (from the code and the bundled SDK)
| API (allowlist name) | Host | Used by |
|---|---|---|
| Identity Toolkit API | `identitytoolkit.googleapis.com` | Email/password sign-in, sign-up, password reset, Google sign-in |
| Token Service API | `securetoken.googleapis.com` | ID token refresh |
| Google Cloud Firestore API | `firestore.googleapis.com` | Sync (REST, `syFetch`) |
Not used by the app: Cloud Storage (rules deny all), Installations, Cloud Messaging, Analytics, Remote Config, Realtime
Database, Dynamic Links. App Check API only if App Check is adopted later (section 4).

### 1.3 Recommended production settings (owner checklist; not applied)
1. **API restrictions** on the web key: exactly Identity Toolkit API, Token Service API, Google Cloud Firestore API
   (+ Firebase App Check API later). Remove anything else only after testing with a test key in a test project.
2. **Application restrictions (HTTP referrers)** on the web key: `https://arsenchik-cmd.github.io/*` and the auth
   domain pages used by the sign-in popup, `https://hyperionx.firebaseapp.com/*` (and `https://hyperionx.web.app/*`
   if used). No `localhost`; development uses a separate test project. Test in a test project first: a missing
   referrer breaks sign-in and sync for everyone.
3. **Authorized domains** (Authentication → Settings): keep only `arsenchik-cmd.github.io` and the project's own
   `hyperionx.firebaseapp.com` / `hyperionx.web.app`; remove `localhost` from the production project.
4. Staging (`hyperionx-staging.github.io`) keeps Firebase switched off; if it ever needs sync it gets its own Firebase
   project, never the production key.
5. Read-only verification commands for the owner (no changes):
   `gcloud services api-keys list --project=hyperionx` and
   `gcloud services api-keys describe KEY_ID --project=hyperionx` (shows `restrictions.apiTargets` and
   `restrictions.browserKeyRestrictions.allowedReferrers`).

Finding K1 (open, owner): the production key's current restrictions and the authorized domains are unknown here.

## 2. Authentication security

Sources: https://firebase.google.com/docs/auth/web/password-auth ,
https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection ,
https://firebase.google.com/docs/auth/web/google-signin ,
https://firebase.google.com/docs/auth/web/redirect-best-practices

### 2.1 What the documentation says
- **Email enumeration protection**: "If you created your project on or after September 15, 2023, email enumeration
  protection is enabled by default"; otherwise it is not, and Google recommends enabling it on all projects. When on:
  invalid sign-in returns `INVALID_LOGIN_CREDENTIALS` (no "user not found"), `fetchSignInMethodsForEmail` returns no
  list, and error responses are removed from password-reset (`sendOobCode` `PASSWORD_RESET`) flows: "a verification email
  is sent only if the email address exists". **Not covered**: "Invalid sign-up cases continue to return EMAIL_EXISTS
  errors"; recommended mitigations are App Check, reCAPTCHA on sign-up, or Google sign-in.
- **Password policy** (Authentication → Settings → Password policy): lowercase / uppercase / numeric / non-alphanumeric
  requirements, minimum length 6–30 (**default 6**), maximum 4096; modes **Require** and **Notify**. "New users are
  always required to choose a password that complies with your policy"; with active users, use Notify rather than
  forcing upgrade at sign-in, which would block users whose passwords do not comply.
- **Google sign-in**: the app uses `signInWithPopup`, which the redirect best-practices page lists as an option that keeps
  working in browsers that block third-party storage (Chrome 115+, Firefox 109+, Safari 16.1+), where redirect sign-in
  needs extra setup.

### 2.2 Review of the app (`js/app.js`, `SY_ACT` and `syAuthErr`)
| Check | Before | Result |
|---|---|---|
| Sign-in errors | `wrong-password`, `invalid-credential`, `user-not-found` all show one message ("wrong email or password") | Already generic; kept |
| Password reset | `user-not-found` showed the sign-in error, i.e. revealed that no account exists (only if the project has protection off); success said "We sent you a password reset email" | **Fixed (A1)**: every outcome except a malformed email or a network error shows the same text: "If an account exists for this email, we sent a link to reset the password." |
| Sign-up with an existing email | "An account with this email already exists" | Inherent to sign-up (documented by Google as not protected); kept, mitigations listed in 2.3 |
| New password length | 6 (the Firebase default) | **Client check raised to 8 for new accounts (A2)**, with a matching message; sign-in still accepts existing 6–7 character passwords. A client check is not enforcement: the policy must be set in the console (2.3) |
| Google sign-in | Popup | Kept |
| Token storage | Firebase SDK default (IndexedDB, local persistence) | Kept; covered by the CSP (section 3) against script injection |

Test: `authMessages` (tests/sync.js): password reset for an unknown and a known email give the same text; sign-in with
an unknown email and with a wrong password give the same text; a 7-character password is refused for a new account
before any request; sign-up with an existing email still says so; an existing 6-character password still signs in.
On gym-v94 it fails: "reset answers differ: Wrong email or password. / We sent you a password reset email."

### 2.3 Recommended production settings (owner checklist; not applied)
1. Confirm email enumeration protection is **on** (project creation date decides the default; check the console or
   `GET https://identitytoolkit.googleapis.com/admin/v2/projects/hyperionx/config` → `emailPrivacyConfig`).
2. Password policy: minimum length 8, mode **Notify** first (existing users keep signing in), later **Require**.
3. Sign-up abuse (EMAIL_EXISTS remains): App Check (section 4) and/or keep Google sign-in as the main path.
4. Keep only the providers in use (Email/Password, Google).

## 3. Content Security Policy

GitHub Pages cannot send response headers, so the policy is a `<meta http-equiv="Content-Security-Policy">` in
`index.html`, placed before every script and stylesheet. gym-v96.

### 3.1 The policy
| Directive | Value | Why |
|---|---|---|
| `default-src` | `'self'` | Everything not listed: the app's own files only |
| `script-src` | `'self'`, the SHA-256 hash of the one inline script (theme before first paint), `'wasm-unsafe-eval'`, `https://apis.google.com` | App and vendor files; MediaPipe compiles WebAssembly; the Firebase sign-in popup helper (`apis.google.com/js/api.js`, referenced by the bundled auth SDK). **No `'unsafe-inline'`, no `'unsafe-eval'`** |
| `style-src` | `'self' 'unsafe-inline' https://fonts.googleapis.com` | The app's markup uses `style=""` attributes; Google Fonts stylesheet |
| `font-src` | `'self' https://fonts.gstatic.com` | Google Fonts files |
| `img-src` | `'self' data: blob:` | Icons as data URIs; progress photos and 3D textures as blob URLs |
| `media-src` | `'self' blob:` | Camera preview |
| `connect-src` | `'self'`, `https://firestore.googleapis.com`, `https://identitytoolkit.googleapis.com`, `https://securetoken.googleapis.com` | Sync and sign-in; nothing else |
| `frame-src` | `https://www.youtube-nocookie.com`, `https://hyperionx.firebaseapp.com` | User-added exercise videos; the Firebase auth domain's iframe used by the popup flow |
| `worker-src`, `manifest-src` | `'self'` | Service worker, manifest |
| `object-src` | `'none'` | No plugins |
| `base-uri`, `form-action` | `'self'` | No base-tag or form-target injection |

Code change: the only inline event handler (`onsubmit="return false"` on the sign-in form) is replaced by a listener.

### 3.2 Findings
- **C1 (fixed):** no CSP before; any injected markup could have loaded scripts from anywhere. The app already escapes
  user text (`esc`, Phase 2 `xss` test); the CSP is a second layer.
- **C2 (privacy, fixed by the CSP):** the bundled MediaPipe library posts usage logs to `https://odml.pa.googleapis.com/v1/log`
  when the camera spotter loads (seen in `js/vendor/mp/vision_bundle.mjs` and as a blocked request in the CSP test). In
  production (gym-v73, no CSP) this request is made today. The policy blocks it; the spotter works without it.
- **C3 (limitation):** `style-src 'unsafe-inline'` is needed for `style=""` attributes; removing it means rewriting markup
  (a design-level change, not done). Style injection without script cannot run code; user text is escaped.
- **C4 (limitation):** a meta policy cannot set `frame-ancestors` (clickjacking) or reporting; that needs response headers,
  which GitHub Pages does not offer. Moving hosting (or a proxy) would be needed; documented as a release note, not a blocker.
- **C5 (maintenance):** the inline script's hash must change whenever that script changes (`tests/csp.js` fails otherwise);
  `frame-src` contains the production auth domain (the test checks it against `js/fb-config.js`).
- **C6 (not testable here):** the real Google sign-in popup and the real Firebase endpoints under this policy need a test
  Firebase project (the bundled SDK's origins were read from its code; the stand-in SDK is same-origin). Owner step before release.

### 3.3 Tests
`tests/csp.js` (18 checks): 10 static checks of the policy text and the markup (no inline handlers, no `javascript:`
URLs, hashes match, exact `connect-src`/`frame-src`, no wildcards, no unsafe script sources) and 8 browser checks with
the policy enforced and every violation recorded: tabs, every menu page and Settings in he/en/ru; the 3D demo renders;
the video iframe is allowed; the camera spotter gets the fake camera and the MediaPipe engine loads (WebAssembly)
with only the usage log blocked; progress photos (blob) and the backup download; offline reload through the service
worker; the Firebase SDK files load; no page errors. All existing suites run with the policy in place.

## 4. App Check compatibility (evaluation only; nothing enabled)

Sources: https://firebase.google.com/docs/app-check , https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider ,
https://firebase.google.com/docs/app-check/web/custom-resource , https://firebase.google.com/docs/app-check/web/debug-provider ,
https://firebase.google.com/docs/app-check/enable-enforcement

### 4.1 What the documentation says
- Web providers: reCAPTCHA Enterprise (score-based keys, invisible; "Never add localhost as a domain" to the production
  key), reCAPTCHA v3, or a custom provider.
- The client gets a token with `getToken()` (compat: `firebase.appCheck().getToken(false)`); the SDK caches and refreshes
  it. For requests the app makes itself, the documented pattern is the `X-Firebase-AppCheck` header; tokens must not be
  put in URLs.
- Session tokens have a configurable TTL of 30 minutes to 7 days.
- Enforcement is switched on per product in the console (Cloud Firestore and Authentication are among them); it can take
  up to 15 minutes; then "all unverified requests to that product will be rejected". Monitor the metrics first.
- Local development and CI use the debug provider (`self.FIREBASE_APPCHECK_DEBUG_TOKEN`); debug tokens must stay private
  and never ship.

### 4.2 Fit with this app (REST sync)
| Point | Assessment |
|---|---|
| SDK | The app uses the compat SDK (`firebase-app-compat`, `firebase-auth-compat`); App Check needs `firebase-app-check-compat` of the same version vendored next to them (about one more file; offline cache list and CSP updated) |
| Sync requests | `syFetch` is one function: adding `X-Firebase-AppCheck: <token>` to every Firestore REST request is a small change. **Whether Firestore enforces App Check on direct REST calls carrying this header is not stated in the pages read**; it must be verified in a test Firebase project (the emulator does not enforce App Check) before any reliance |
| Authentication | If Auth enforcement were enabled, the auth SDK attaches tokens itself once App Check is initialised |
| CSP | reCAPTCHA Enterprise needs additions (its script and frame hosts, and `firebaseappcheck.googleapis.com` in `connect-src`); the API key allowlist needs the Firebase App Check API |
| Offline | Token fetch fails offline; sync is offline anyway. The app must never block local use on App Check; on token failure it should send without the header while enforcement is off |
| Privacy | reCAPTCHA evaluates the device and browser; this needs a privacy notice decision by the owner |
| Old clients | Once enforced, every client without App Check (gym-v73 to gym-v96) loses cloud access. This is the strongest available server-side cut-off for stale clients (attested, unlike a self-reported version field), and also its main risk |

### 4.3 Recommendation
A later, separately approved step: (1) test project + debug provider in CI; (2) vendor the compat App Check file, send the
header from `syFetch`, CSP and key allowlist updated; (3) release with enforcement **off** and watch the verified /
unverified metrics; (4) enforce Firestore only after the stale-client steps of section 5 show old versions are gone.
Production enforcement was **not** enabled and no App Check code was added in this phase.

## 5. Stale-client rollout strategy

Builds on `docs/PHASE4B1_FIREBASE_SECURITY.md` section 10.6 (what a release does and does not reach, measured by
`tests/stale-client.js`); this section adds the order of steps with the Phase 4B.2 changes and the limits.

### 5.1 Order of a release (each step needs the owner's approval; none is done in this phase)
| Step | What | Why first / risk |
|---|---|---|
| 0 | Test Firebase project: deploy the proposed rules there; set API key restrictions, authorized domains, password policy (Notify) and enumeration protection on a test key; run real sign-in (email and Google popup) and sync under the CSP | Nothing about the real endpoints under these settings can be tested from here (C6) |
| 1 | Production: confirm enumeration protection; password policy in **Notify** mode | No effect on old clients |
| 2 | Production: deploy `firestore.rules` | Compatible with gym-v73; stops cross-account reads and writes on the server |
| 3 | Production: API key restrictions (APIs, then HTTP referrers) | A missing referrer or API breaks every version at once; reversible in the console |
| 4 | Release the new version (merge into `main` after QA) | Old tabs keep running until reopened (10.6) |
| 5 | Per device: close fully, wait 10 minutes (HTTP cache), reopen online, check the sign-out text (10.6 step 3) | Only way to know a device updated; no version label in the app |
| 6 | Optional, separate approval: App Check, monitored with enforcement off, then enforced | Cuts off every unattested client (section 4) |

### 5.2 Limits of client-version checks
- A version field written by the client (10.6 step 5) is **cooperative only**: it stops old honest apps that do not know
  the field; anyone calling the REST API with their own token can write any value. It is a migration tool, not a
  security control; per-user isolation comes from the rules.
- It changes the cloud document format and breaks old apps' sync by design: needs a separate approval and a grace period.
- A stale app that is **never reopened** is not reached by any client-side change; only a server-side check reaches it
  (a version field in the rules, App Check enforcement, or revoking sessions).
- The app's version is not shown to the user; a visible label would be a small new feature (not added).
- After a release, an open old tab runs old code; the switch notice and lock of gym-v92+ do not exist in gym-v73.

### 5.3 Browsers without Web Locks
- gym-v92+ uses Web Locks (`hx-acct`) to serialise account switches between tabs. Supported in current Chrome, Edge,
  Firefox and Safari 15.4+; older browsers (e.g. iOS 15.3 and earlier) lack it.
- Without it, the app falls back to the switch journal (`gym.acct.txn`) plus the 350 ms notice: the tab that writes the
  journal first wins and others see the switch, but two tabs starting a switch within the same few milliseconds could
  both proceed. The journal makes every move all-or-nothing and recoverable at the next start (crash replay, 42 points),
  so the expected worst case is one tab reloading into the other's state, not data loss; this is **not tested** on such
  a browser (Chromium always has Web Locks; the fallback path is exercised only by code review).
- Recommendation: on such browsers, use one tab; documented, not enforced.

### 5.4 Rollback
| What | How |
|---|---|
| CSP breaks something in production | Remove the `<meta http-equiv="Content-Security-Policy">` line from `index.html` and bump `sw.js` (no data involved) |
| Auth messages | Revert commit of step 2; no data involved |
| Legacy hiding (gym-v94) | Not below gym-v94 on devices that had legacy data: older versions do not know `gym.acct.~*` and show an empty guest workspace (data stays stored, reappears after upgrading). Fix forward preferred |
| API key / domains / password policy / enumeration | Console changes, reversible there; record the old values before changing |
| Rules | Independent of the app; previous rules re-deployable |
| `develop` | `git reset --hard checkpoint/phase4b2-start` (gym-v93) or revert the substep commits (each is its own checkpoint) |

## 6. Production release blockers (consolidated)

Production is still gym-v73 (`main` = `a8ef147`). Everything since is on `develop` only.

| # | Blocker | Owner action / status | Source |
|---|---|---|---|
| 1 | Independent QA approval of Phase 4B.2 (gym-v96) — **approved for development**; Phase 4C (gym-v98) pending | Phase 4C QA pending | `docs/PHASE4C_REAL_DEVICE_TESTING.md` |
| 2 | Production Firestore rules not reviewed or deployed (`firestore.rules` proposed, 45/45 on the emulator) | Owner: provide current rules; deploy after test project | 4B.1 |
| 3 | Test Firebase project: real sign-in (email, Google popup) and sync with the rules, CSP and key restrictions (C6) | Owner: setup steps and harness ready (Phase 4C section 2–3); **not performed** | 3.2, 5.1; Phase 4C |
| 4 | API key restrictions and authorized domains unverified (K1) | Owner: section 1.3 | 1 |
| 5 | Email enumeration protection and password policy unverified | Owner: section 2.3 | 2 |
| 6 | Stale gym-v73 clients: release steps and per-device check (5.1) | Owner, at release | 5; 4B.1 10.6 |
| 7 | Real-device checks D1–D9 (iPhone Safari and Home Screen app; Android Chrome and installed app) | Owner | `docs/AUDIT_PHASE2.md` |
| 8 | Real-device checks of the Phase 3B UI (safe areas, dock, keypad, short phones) | Owner | `docs/AUDIT_PHASE3B.md` |
| 9 | Camera spotter on a real phone camera (B4), also under the CSP | Owner | `docs/AUDIT_PHASE1.md` |
| 10 | Real-device account isolation: shared device, two accounts, storage full, legacy data (simulated only) | Owner | 4B.1; 4B.2 legacy |
| 11 | Accounts already affected by F6 under gym-v73: manual review | Owner | 4B.1 10.6 step 6 |
| 13 | Hidden legacy data (owner uncertain) has no in-app recovery since gym-v97; decide whether a support procedure is wanted | Owner decision (not a technical blocker for release) | Phase 4C section 4 |
| 12 | Before release: `node tests/check-sw-version.js`, full suite, approval to merge `develop` into `main` | Process | — |

Not blockers (documented decisions or limitations): `style-src 'unsafe-inline'` (C3); no `frame-ancestors` on GitHub Pages
(C4); B5 3D arm positions; App Check (section 4, later step); sign-up still reveals existing emails (2.1, inherent);
Web Locks fallback untested (5.3); legacy data without evidence stays hidden (4B.1 11.5).
Physical-device checks (rows 7–10) are listed in full in `docs/PHASE4C_DEVICE_CHECKLIST.md`; none performed.
Resolved on `develop`: L1 legacy offer on email + hash (gym-v97), W1 Web Locks fallback sign-out race (gym-v98), S3 (CSP, gym-v96), S4 (backup size, gym-v90), F6 (gym-v92/93), legacy ownership (gym-v94),
reset-message enumeration (gym-v95), MediaPipe usage log (C2, gym-v96).
