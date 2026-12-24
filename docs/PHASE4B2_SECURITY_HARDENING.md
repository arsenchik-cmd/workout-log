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
(section filled in the authentication substep)

## 3. Content Security Policy
(section filled in the CSP substep)

## 4. App Check compatibility
(section filled in the App Check substep)

## 5. Stale-client rollout strategy
(section filled in the final substep)

## 6. Production release blockers
(section filled in the final substep)
