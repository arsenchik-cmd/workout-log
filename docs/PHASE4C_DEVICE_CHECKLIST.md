# HYPERIONX — manual test checklist for physical devices (Phase 4C)

**Status of every row below: NOT PERFORMED.** No physical device was available to the developer; nothing in this file
has been run on a phone. Fill in the Result columns yourself (Pass / Fail + a note, date, device and OS version).
A row passes only if it was done on that device in that mode.

## 0. Before you start
- **Where:** the staging site https://hyperionx-staging.github.io/ (orange "STAGING · gym-vNN · commit" label at the top).
  Never the production site, never your own real data. Sections 6–7 need the staging build for the Firebase **test**
  project (label ends with "TEST FIREBASE"); everything else works with the normal staging build (sync off).
- **Test accounts:** fictional accounts in the test project only (section 6). Never a real person's account.
- **Devices and modes (4 columns everywhere):**
  - **iS** = iPhone, Safari tab
  - **iP** = iPhone, installed to the Home Screen (Safari → Share → Add to Home Screen, open from the icon)
  - **aC** = Android, Chrome tab
  - **aP** = Android, installed app (Chrome menu → Install app / Add to Home screen, open from the icon)
- Record per device: model, OS version, browser version, screen size (small phone if possible: iPhone SE / mini, a 360 px Android).
- Fresh start for a row that says so: Safari/Chrome settings → clear the site's data (iPhone: Settings → Safari →
  Advanced → Website Data → hyperionx-staging.github.io → Delete; Android: Chrome → Site settings → All sites → … → Clear).

| Device | Model | OS | Browser | Tester | Date |
|---|---|---|---|---|---|
| iPhone | | | | | |
| Android | | | | | |

## 1. D1–D9 (mandatory before any production release; from `docs/AUDIT_PHASE2.md` section 9)

| # | Steps | Expected | iS | iP | aC | aP |
|---|---|---|---|---|---|---|
| D1 | Ask the developer to put **gym-v73** on staging. Install / open it, start a workout, complete 2 sets, start the rest timer. Ask for the new version to be deployed. Keep the app open 2 min, then fully close it (swipe away) and reopen online | No reload while open; workout, sets and timer kept; after reopening the new version (Settings → Sign out text says "kept but hidden"; press Cancel) and the workout is still there | | | | |
| D2 | Fresh start. Fill storage (add many large progress photos, or ask for the storage-fill test page). Log a set, finish the workout | Warning bar appears; finishing says "Workout not saved yet"; after closing and reopening nothing is lost | | | | |
| D3 | From the warning bar (or Settings → Backup) tap "Download backup" | A file is saved that you can find (iPhone: Files → Downloads; Android: Downloads) and it contains the open workout | | | | |
| D4 | On the other device: Settings → Restore → choose that file | Restored, no duplicate workouts; restoring the same file again adds nothing | | | | |
| D5 | Safari Private tab / Chrome Incognito: open staging | Blocked-storage warning if storage is refused; backup still downloads | | | | |
| D6 | Installed app: open once online, close. Airplane mode on. Open the app, log a set, finish. Airplane mode off | App opens offline with fonts/icons; set and workout kept; nothing lost after reconnecting | | | | |
| D7 | In a workout open an exercise menu: note its rest; Done set → countdown equals it; change the rest → next countdown uses it. Start a 90 s rest and **lock the screen** for 2 min, unlock | Countdown matches; after unlocking the timer shows the right remaining/elapsed time (not frozen at the lock moment) | | | | |
| D8 | Fresh start (new user) | Readiness shows "No data yet"; no errors | | | | |
| D9 | Small phone: switch language Hebrew → English → Russian; trigger the warning bar (D2) in each | Text fits, nothing cut off, Hebrew right-to-left | | | | |

## 2. Languages and themes (every screen)
For each language (he / en / ru) **and** each theme (Settings → theme: light / dark / system): Home, Workout (active),
Program, Exercises (list, details, filters), Recovery map (front/back), Stats, Profile, Coach, menu pages, Settings,
sign-in form.

| Check | iS | iP | aC | aP |
|---|---|---|---|---|
| he light / he dark: right-to-left, no cut or overlapping text, numbers readable | | | | |
| en light / en dark | | | | |
| ru light / ru dark (longest texts) | | | | |
| Theme "system" follows the phone's dark mode switch without reload problems | | | | |
| Tab bar and action dock: above the iPhone home indicator / Android gesture bar, no overlap with content (safe areas, rotating the phone, opening and closing the keyboard) | | | | |
| Active workout: Done set and spotter buttons reachable; weight/reps steppers work by touch and with the keypad; rest bar fits on the narrowest phone | | | | |
| Touch targets on Exercises, Recovery map, Stats, Profile, Coach: easy to hit, no accidental taps | | | | |
| Fonts: Hebrew/Latin headings in the app font (not a fallback), Cyrillic readable | | | | |

## 3. Offline, persistence, backup, timers, updates
| Check | iS | iP | aC | aP |
|---|---|---|---|---|
| Workout persistence: in the middle of a workout, kill the app (swipe away); reopen | | | | |
| Same, with the phone restarted | | | | |
| Offline first open after install (airplane mode), every tab opens | | | | |
| Backup: download, restore on the same device (no duplicates) and on the other device (D3/D4) | | | | |
| Restore of a damaged file (rename a photo to .json and choose it) | | | | |
| Rest timer with the screen locked 2 min and with the app in the background 5 min (D7) | | | | |
| Rest timer alert/vibration when the time is up (if supported by the device) | | | | |
| Service-worker update: developer deploys a new version; app open in the background → reopen after closing: new version; no lost workout; no endless reload | | | | |
| Two tabs open (Safari / Chrome), update deployed: the old tab keeps working until reloaded, no data lost | | | | |

## 4. Camera spotter, video, 3D demonstrations
| Check | iS | iP | aC | aP |
|---|---|---|---|---|
| Camera spotter (Beta): in a workout tap the spotter on Squat; allow the camera; stand with the whole body in view; do 5 slow reps | Reps counted ±1; camera stops when closed (camera indicator off) | | | |
| Spotter: deny the camera permission | Clear message, no freeze | | | |
| Spotter in dim light and with the phone on the floor / on a shelf | Note how well it works | | | |
| Video: open an exercise → Real video → "Find a video on YouTube", copy any public exercise video link, paste it, save; reopen the exercise | The video plays inside the app window (sound, full screen, picture-in-picture where offered) | | | |
| Video: an invalid link | "That does not look like a YouTube link" | | | |
| 3D demo: Squat, Pull-ups, Chin-ups, Overhead press, Incline bench press, Bench press, Deadlift: drag to rotate, pause, slow motion | Smooth, no frozen frames, no missing model | | | |
| **B5 arm positions**: for Squat, Pull-ups, Chin-ups, Overhead press, Incline bench press compare the side and front views with a coach or a reference video (screenshots for the review: `B5_side_view.png`, `B5_front_view.png` in the Phase 4C report) | Note any position a coach calls wrong | | | |
| Reduced motion (iPhone: Accessibility → Motion → Reduce Motion; Android: Remove animations): demo starts paused | | | | |

## 5. Account isolation on a shared device (test project build only)
Use two fictional test accounts A and B (section 6).

| Check | iS | iP | aC | aP |
|---|---|---|---|---|
| Sign in as A, log a workout, wait for "synced"; sign out (text says kept but hidden) | A's workout disappears from the screen | | | |
| Sign in as B on the same device | B sees none of A's data; A's workout is not in B's account (check on the other device signed in as B) | | | |
| Sign out B, sign in A again | A's workout is back, B's is not shown | | | |
| Storage nearly full, switch accounts | Locked screen "storage full" instead of another account's data; after freeing space it opens correctly | | | |
| Two tabs (Safari/Chrome), sign out in one | The other tab reloads and shows no account data | | | |
| Two tabs, sign in A in one and B in the other at the same moment | One account owns the device; no tab shows the other account's data | | | |
| Older iPhone without Web Locks (iOS 15.3 or earlier), if one is available: the two rows above | Same | | | |
| Progress photos: add a photo as A; on the other device signed in as A the photo appears; as B it never appears | | | | |

## 6. Real Firebase (test project build only)
| Check | iS | iP | aC | aP |
|---|---|---|---|---|
| Create an account with email/password in the app (8+ characters); a 7-character password is refused | | | | |
| Sign out and sign in again | | | | |
| **Google sign-in** (a fictional Google test account; popup) | Popup opens, returns signed in; nothing blocked | | | |
| Installed app (iP/aP): Google sign-in from the installed app | Note whether the popup works in standalone mode | | | |
| Password reset for the test account: the email arrives, the link works, the new password signs in | | | | |
| Password reset for an address that has no account | Same message as for an existing one; no email arrives | | | |
| Wrong password and unknown email | Same "wrong email or password" message | | | |
| Sync: a workout logged on one device appears on the other within a minute after opening | | | | |
| Offline change, then online: synced, no duplicates | | | | |

## 7. Sign-off
| | Name | Date | Result |
|---|---|---|---|
| iPhone tester | | | |
| Android tester | | | |
| Owner decision | | | |
