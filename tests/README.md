# Tests

`baseline.js` is the Phase 1 baseline suite. It serves this checkout on a random local port, runs the app in
headless Chromium (Playwright) and checks existing features. Firebase, Google Fonts and YouTube requests are
blocked, so a test run never reads or writes production data.

```
node tests/baseline.js                 # all tests (~1.5 minutes)
node tests/baseline.js workout backup  # selected tests
JSON_OUT=result.json node tests/baseline.js
```

Requirement: `require('playwright')` must resolve, with its Chromium installed.

| Test | Checks |
|---|---|
| boot | All 5 tabs, menu and settings in he/en/ru, light/dark, 360/390/1280 px: no script errors, no sideways scroll |
| dataPreserved | Loading the app and visiting every tab, then reloading, leaves saved workouts, routines, weigh-ins, measurements and profile unchanged |
| workout | Repeat a past workout, complete all sets, finish: history grows by one, nothing left in progress |
| nutrition | Profile → calorie target, food search, log an amount, suggested menu |
| units | Switching to lbs shows lbs and does not change stored data |
| backup | Copy a backup, restore it into an empty app, same number of workouts |
| bodyMap | Tap a muscle shows its status; flip to back is remembered after reload |
| demo3d | An exercise demo renders the 3D model |
| spotter | Camera spotter opens on a workout exercise (fake camera) and closes |
| xss | Names and notes containing markup are shown as text and never run |
| staticChecks | Every file in the offline list exists; he/en/ru have the same text keys |

The suite was checked against deliberate faults (no escaping, saves disabled, restore disabled, a setting not
saved): each made the matching test fail.
