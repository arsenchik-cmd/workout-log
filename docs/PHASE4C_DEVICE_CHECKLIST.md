# HYPERIONX — manual test checklist for physical devices (Phase 4C, revision 2)

**Every test in this file is NOT PERFORMED until a result is recorded in `docs/PHASE4C_DEVICE_RESULTS.md`.** A test
passes only on the device and in the mode where it was actually done. This file holds the instructions; results go
only in the results file.

**The whole checklist is mandatory before any production release** (QA, Phase 4C): D1–D9, all three languages and
both themes (L1–L11), offline/persistence/backup/timers/updates (O1–O9), camera spotter, real video playback and the
B5 3D exercise review (M1–M8), account isolation (A1–A8) and real Firebase (F1–F9), on iPhone and Android in every
mode listed for each test. A test that cannot be done on the available devices is recorded as Blocked with the reason,
never as passed.

**Accounts:** email tests use the owner's plus addresses (`<name>+hxa@gmail.com`, `+hxb`), which reach a real inbox.
Google sign-in uses a **dedicated non-admin Google test account**: a separate Google account created only for testing
and **not** added as a member of the Firebase test project. The project owner's account is used only if no such
account can be made, and that is recorded with the result. Passwords stay with the tester.

Revision 2 (QA review of gym-v98): storage-full tests now separate saved from unsaved data and require a verified backup
before the app is closed; the version-upgrade test uses a clean browser state on the isolated staging origin and checks
the on-screen version label; every test has an ID, numbered steps and an expected result.

## 0. Setup

### 0.1 Where
- **Isolated test origin:** https://hyperionx-staging.github.io/ only. Never the production site
  (arsenchik-cmd.github.io), never your own real data.
- **Version label:** the orange label at the top of the screen, `STAGING · gym-vNN · <commit>`. It is part of the page
  that is actually running, so it shows the version on the screen, not the newest version on the server. Every test
  starts by writing down the label. (Tapping the label opens the staging storage test tools; "Back to the app" returns.)
- Tests A1–A8 and F1–F9 need the staging build for the Firebase **test** project: the label ends with `TEST FIREBASE`.
  All other tests use the normal staging build (cloud sync off).

### 0.2 Devices and modes
| Code | Device and mode |
|---|---|
| **iS** | iPhone, Safari tab |
| **iP** | iPhone, installed to the Home Screen (Safari → Share → Add to Home Screen; always open from the icon) |
| **aC** | Android, Chrome tab |
| **aP** | Android, installed app (Chrome menu → Install app or Add to Home screen; always open from the icon) |

Note: an iPhone Home Screen app has its own storage, separate from Safari. Android installed apps share storage with
Chrome for the same site.

### 0.3 Clean test state (used by tests marked "clean")
- **iS:** Settings → Apps → Safari (older iOS: Settings → Safari) → Advanced → Website Data → find
  `hyperionx-staging.github.io` → swipe left → Delete. Close every staging tab.
- **iP:** press and hold the staging Home Screen icon → Remove App → Delete App; then do the iS step.
- **aC:** Chrome → ⋮ → Settings → Site settings → All sites → `hyperionx-staging.github.io` → Delete data / Reset
  permissions. Close every staging tab.
- **aP:** uninstall the staging app (press and hold the icon → Uninstall); then do the aC step.
- A separate clean browser profile instead (e.g. a second Chrome profile, or a browser never used for staging) is also
  acceptable; write down which one in the result.

### 0.4 Test data
Fictional only. Use distinctive values so they can be recognised in a backup file: for example **41 kg × 4** for a set
that is saved before a test and **77.5 kg × 7** for a set entered during it.

### 0.5 Recording
For each test report: test ID, mode (iS/iP/aC/aP), device model, OS and browser version, the version label, Pass / Fail
/ Blocked, and what you saw (a screenshot helps). The developer records it in `docs/PHASE4C_DEVICE_RESULTS.md`. A test
that was not done stays "not performed"; a test that could not be done is "Blocked" with the reason.

## 1. D1–D9 (mandatory before any production release)

### D1 — Update from gym-v73 during a workout (clean, isolated origin)
Modes: iS, iP, aC, aP. Coordinated with the developer, who puts gym-v73 on staging first (staging is unavailable for
other testing meanwhile) and deploys the new version when you say so.
1. Clean test state (0.3). Open https://hyperionx-staging.github.io/ (for iP/aP install it now and open from the icon).
2. **Expected:** label shows `STAGING · gym-v73 · a8ef147`. If not, stop: record Blocked.
3. Start a workout; complete 2 sets of Squat at 41 kg × 4; start the rest timer. Tell the developer.
4. Developer deploys the new version (label will show `gym-v98` or later) and confirms it is live.
5. Keep the app open and in the foreground for 2 minutes. Do not reload.
   **Expected:** no reload by itself; label still `gym-v73`; workout, both sets and the running timer unchanged.
6. Close the app completely (iPhone: swipe it away from the app switcher; Android: swipe away from recent apps; for a tab,
   close the tab). Wait **10 minutes** (the server lets browsers keep files up to 10 minutes). Reopen online.
   **Expected:** label shows the new version (`gym-v98 · …` or later); the workout is still open with both 41 kg × 4 sets.
7. If the label still shows gym-v73: close and reopen once more and write down how many reopens were needed.
   **Pass:** the new label appears within 2 reopens after the 10 minutes, and no set or workout was lost at any step.
   **Fail:** any set or the workout lost, the app reloads by itself during step 5, or the label never changes.

### D2 — Full storage: saved versus unsaved data, verified backup before closing
Modes: iS, iP, aC, aP. Normal staging build.
**Saved data** = a workout finished before storage was full (it must never change). **Unsaved data** = the workout
finished while storage is full (the app keeps it open and says it is not saved). Small edits may still fit into a full
storage; do not assume which, record what the app says.
1. Clean test state. Open the app. Finish one complete workout with Squat **41 kg × 4**. Check it is listed in the
   history. **This is the saved data.**
2. Start a new workout; complete 1 set of Squat 60 kg × 5.
3. Fill storage:
   - iS / aC: open a **second tab** with https://hyperionx-staging.github.io/hx-test-fill.html → **1. Fill storage
     completely** → `FULL` → switch back to the app tab (do not reload it).
   - aP: same, in a Chrome tab (Chrome and the installed app share storage); then switch back to the installed app.
   - iP (no tabs): tap the orange STAGING label → **1. Fill storage completely** → `FULL` → **Back to the app**.
4. Complete a set of **77.5 kg × 7**, then tap Finish (confirm if asked).
   **Expected:** the red bar **"Your data is not being saved"** with **Download backup** and **Try again** is shown, and
   finishing shows **"Workout not saved yet"**. It must never say the workout was saved. Write down the exact messages.
5. Tap **Download backup** and do **D3** now. **Do not close the app, reload it or leave it before D3 has passed.**
6. Free storage and retry:
   - iS / aC / aP: in the second tab (Chrome tab for aP) tap **2. Free storage** → `FREED` → back to the app (no reload)
     → in the red bar tap **Try again**.
     **Expected:** the bar disappears and the held workout is finished and saved.
   - iP: tap the label → **2. Free storage** → `FREED` → **Back to the app**. This reloads the app, like closing it:
     **Expected:** saved data unchanged; the 77.5 kg workout is either still open (then tap Finish → saved normally) or,
     if the app had not managed to keep it, it is recovered with Settings → **Restore from file** → the D3 file.
7. Close the app completely and reopen.
   **Expected:** the history has **both** workouts (41 kg × 4 and 77.5 kg × 7), each once; no workout still open.
   **Pass:** every expected result in steps 3–7. **Fail:** the saved workout changed or disappeared; the app said saved
   while full; the backup lacked the 77.5 kg workout; any data lost at step 7.
   (Developer note, Chromium only, not a phone: steps 1–7 behave as expected for the second-tab route and the iP route.)

### D3 — The backup file is real and complete (verify before closing)
Modes: iS, iP, aC, aP (run inside D2 step 5).
1. Find the file: iPhone → Files → Downloads (or the location Safari shows); Android → Files / Downloads.
2. Open it as text (iPhone: tap it in Files, the preview shows the text; Android: open with a text viewer, or share it to
   a notes app).
3. **Expected:** the file exists, is named `tork-backup-<date>.json` (an internal name from before the rename; not
   changed in this phase), and its text contains `41` (saved workout) **and** `77.5` with `7` (the unsaved workout).
   **Pass:** both found. **Fail:** no file, empty file, or either workout missing. If it fails, do not close the app:
   free storage (D2 step 6) first and finish there, then download a new backup.

### D4 — The backup restores on another device without duplicates
Modes: restore on the other phone (iS/iP/aC/aP of the other device), clean.
1. Clean test state on the other device. Open the app. Send the D3 file to that device (AirDrop, email to yourself,
   cloud drive) and save it there.
2. Settings → **Restore from file** → choose the file. **Expected:** both workouts (41 kg × 4 and 77.5 kg × 7) appear.
3. Restore the same file again. **Expected:** nothing is added (still exactly two workouts).
   **Pass:** steps 2 and 3 as expected.

### D5 — Private browsing / blocked storage
Modes: iS (Safari Private tab), aC (Chrome Incognito). Not applicable to iP/aP.
1. Open staging in a private tab. Start a workout, complete one set of 77.5 kg × 7.
2. **Expected:** if the browser refuses storage, the bar **"This browser is blocking storage"** is shown; if it
   allows it, the app works normally (write down which).
3. Settings → **Download backup file** (or the bar's **Download backup**). **Expected:** a file is saved and contains `77.5`.
   **Pass:** no silent failure: either it works normally, or the warning is shown and the backup is complete.

### D6 — Offline
Modes: iP, aP (installed apps); also iS, aC.
1. Open the app online once and wait 10 seconds; close it completely.
2. Turn on airplane mode. Open the app.
   **Expected:** it opens with the normal look (fonts, icons, label), all five tabs open.
3. Start a workout, complete one set of 77.5 kg × 7, finish. **Expected:** normal finish, the workout is in the history.
4. Close the app, turn airplane mode off, reopen. **Expected:** the workout is still there, no error.

### D7 — Rest timer, including a locked screen
Modes: iS, iP, aC, aP.
1. In a workout, open an exercise's menu and note its rest time. Complete a set.
   **Expected:** the countdown starts at exactly that rest time.
2. Change the rest in the menu to another value; complete the next set. **Expected:** the countdown uses the new value.
3. Start a 90-second rest, lock the screen immediately, wait 60 seconds, unlock.
   **Expected:** the timer shows about 30 seconds left (not 90, not frozen at the moment of locking).
4. Start a 30-second rest, lock the screen, wait 60 seconds, unlock.
   **Expected:** the timer has ended; no late chime starts on unlocking; the workout is unchanged.

### D8 — New user
Modes: iS, iP, aC, aP. Clean.
1. Open the app (installed modes: install first). **Expected:** readiness shows "No data yet" (not 100 % or a number),
   the body map shows no percentages, no error message.

### D9 — Languages on a small phone, warning bar
Modes: the smallest available phone, all four modes if possible.
1. Settings → language Hebrew, then English, then Russian. In each, fill storage (D2 step 3), complete a set and tap
   Finish so the red bar shows; then free storage and tap Try again (D2 step 6).
   **Expected:** in each language the warning bar text is complete (not cut off, not overlapping buttons), Hebrew reads
   right to left, the Download backup button is fully visible and works.

## 2. Languages and themes (L)
For each test open, in order: Home, active workout, Program, Exercises (list, details, filters), Recovery map (front and
back), Stats, Profile, Coach, every menu page, Settings, sign-in form.
**Expected for L1–L6:** no text cut off or overlapping, nothing outside the screen, no sideways scrolling, numbers
readable, the right direction (Hebrew right to left), colours readable (dark text never on dark background).

| ID | Language and theme (Settings → language, Settings → theme) | Expected |
|---|---|---|
| L1 | Hebrew, light | As above |
| L2 | Hebrew, dark | As above |
| L3 | English, light | As above |
| L4 | English, dark | As above |
| L5 | Russian, light | As above (Russian has the longest texts) |
| L6 | Russian, dark | As above |
| L7 | Theme "system"; switch the phone's dark mode on and off with the app open | The app follows within a few seconds, no reload, no lost input |
| L8 | Rotate the phone; open and close the keyboard (weight field); scroll to the bottom of each tab | Tab bar and action dock stay above the iPhone home indicator / Android gesture bar and never cover content or the keyboard field |
| L9 | Active workout: Done set, spotter button, weight/reps steppers (tap and keypad), rest bar | All reachable with one thumb; steppers change by the right step; keypad entry kept; rest bar fits on the narrowest phone |
| L10 | Tap each chip, button and list row on Exercises, Recovery map, Stats, Profile, Coach | Every target reacts on the first tap; no wrong item activated |
| L11 | Headings and body text in each language | Hebrew and Latin headings in the app's font (not a plain fallback font); Cyrillic readable |

## 3. Offline, persistence, backup, timers, updates (O)
| ID | Steps | Expected |
|---|---|---|
| O1 | Mid-workout (2 sets done), close the app completely; reopen | Same workout open, both sets, timer state correct |
| O2 | Mid-workout, restart the phone; reopen | Same as O1 |
| O3 | Clean, install, open once online, close; airplane mode; open and visit all five tabs | Every tab opens with normal look; no "offline" error page |
| O4 | Settings → Download backup file; then Settings → Restore from file with that file on the same device | No duplicates, nothing lost |
| O5 | Settings → Restore from file → choose a photo or another non-backup file | Clear "not a valid backup" message; data unchanged |
| O6 | Start a 120 s rest; switch to another app for 5 minutes; return | Timer ended; no late chime; workout unchanged |
| O7 | Let a rest end with the app open (sound on, phone not silent) | Chime and/or vibration at the end (write down which the device gave) |
| O8 | During D1 (installed mode): instead of keeping the app in the foreground in step 5, put it in the background during the deploy | Same expected results as D1; label changes only after a full close and reopen |
| O9 | Two staging tabs open (iS or aC); developer deploys a new version | The old tab keeps working until reloaded; a reloaded tab shows the new label; no data lost |

## 4. Camera spotter, video, 3D (M)
| ID | Steps | Expected |
|---|---|---|
| M1 | Workout with Squat → spotter button → allow the camera; phone 2 m away at hip height, whole body in view, good light; 5 slow reps | Reps counted 5 (±1); closing turns the camera off (camera indicator disappears) |
| M2 | Same, but deny the camera permission | A clear message; the app stays usable; no freeze |
| M3 | M1 in a dim room (one lamp) and with the phone on the floor tilted up | Reps counted within ±1; if not, record the condition (this is the spotter's Beta limit, not a crash) |
| M4 | Exercise details → Real video → "Find a video on YouTube" → copy any public exercise video link → paste → save; close and reopen the exercise | The video plays inside the app with sound; full screen works |
| M5 | Paste `hello` as the video link | "That does not look like a YouTube link"; nothing saved |
| M6 | Demo of Squat, Pull-ups, Chin-ups, Overhead press, Incline bench press, Bench press, Deadlift: drag to rotate, pause, slow motion | Model visible, smooth movement, rotate/pause/slow work, no frozen or blank demo |
| M7 | **B5 review:** a coach (or a comparison with a reference video) looks at Squat, Pull-ups, Chin-ups, Overhead press, Incline bench press in the app and on the sheets `B5_side_view.png` / `B5_front_view.png` | For each exercise: "acceptable" or "wrong at phase …" with the reason |
| M8 | iPhone: Settings → Accessibility → Motion → Reduce Motion on (Android: Settings → Accessibility → Remove animations); open a demo | Demo starts paused; play works |

## 5. Account isolation on a shared device (A) — TEST FIREBASE build, fictional test accounts A and B
| ID | Steps | Expected |
|---|---|---|
| A1 | Sign in as A, finish a workout 41 kg × 4, wait for "synced"; Settings → Sign out (read the text, confirm) | Text says the data is kept but hidden; A's workout disappears from the screen |
| A2 | Sign in as B on the same device | None of A's workouts visible; on another device signed in as B, A's workout is not there |
| A3 | Sign out B; sign in A again | A's workout back; nothing of B shown |
| A4 | Fill storage (D2 step 3); sign out and sign in the other account | A "storage full" locked screen instead of any account's data; after freeing storage it opens the right account |
| A5 | Two tabs (iS or aC); sign out in one | The other tab reloads by itself and shows no account data |
| A6 | Two tabs; sign in A in one and B in the other within one second | One account owns the device; no tab shows the other account's data (reload both to check) |
| A7 | An iPhone with iOS 15.3 or earlier, if available: A5 and A6 | Same as A5 / A6 |
| A8 | As A, add a progress photo; open A on the other device; then sign in B | The photo appears for A on the other device; never for B |

## 6. Real Firebase (F) — TEST FIREBASE build, fictional test accounts only
| ID | Steps | Expected |
|---|---|---|
| F1 | Create an account with a 7-character password, then with an 8+ character password | The 7-character one is refused with the password-requirements message; the 8+ one is created and synced |
| F2 | Sign out; sign in again | Signed in, data back |
| F3 | Sign in with Google (the fictional Google test account) in iS and aC | Popup opens, returns signed in, no blocked-popup or error |
| F4 | Google sign-in from the installed apps (iP, aP) | Signed in; if the popup cannot open in standalone mode, record exactly what happens (Fail) |
| F5 | Password reset for the test account | Email arrives; the link sets a new password; the new password signs in |
| F6 | Password reset for an address with no account | The same message as F5; no email arrives |
| F7 | Wrong password; then an unknown email | The same "wrong email or password" message both times |
| F8 | Finish a workout on device 1; open the app on device 2 (same account) | The workout appears within a minute |
| F9 | Device 1 offline: finish a workout; go online | Synced to device 2; no duplicate |
