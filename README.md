# יומן אימונים · Workout log

A gym workout tracker in Hebrew and English that installs on a phone as an app (PWA) and works offline.

- Log sets (weight × reps) with a rest timer, record badges and a finish summary
- Exercise library by muscle group, with an anatomical muscle map and a tip for each exercise
- Weekly plan, history, stats (consistency, sets per muscle, progress charts), plate calculator
- Data stays on the device; use Settings → Backup to move it to another phone

Install: open the site on your phone, then Android/Chrome → "Install app", iPhone/Safari → Share → "Add to Home Screen".

Muscle shapes come from [react-body-highlighter](https://github.com/giavinh79/react-body-highlighter) (MIT License, © 2020 GV79).
When you change app files, bump `VERSION` in `sw.js` so installed phones pick up the update.

## Third-party

- [three.js](https://threejs.org) r147 (`js/three.min.js`, plus GLTFLoader and RoomEnvironment in `js/three-extras.js`), MIT License, © 2010-2022 three.js authors. Used for the 3D exercise demos.
- `models/body.glb`: a human body generated from [MakeHuman](http://www.makehumancommunity.org) data (base mesh, body-shape targets and skeleton weights, as packaged in the `ara3d-data` npm package), released under CC0 1.0 by Data Collection AB, Joel Palmius and Jonas Hauquier. Built here as an athletic adult male with a Mixamo-style skeleton.
