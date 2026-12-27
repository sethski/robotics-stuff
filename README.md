# RoboArena

Build a two-wheel robot, edit its Arduino sketch and see why it finishes or misses a line-following course. The entire experiment runs in your browser. The first visit opens a working nine-part robot.

## Run it

With Node.js 24 and npm installed, run these commands from the project directory.

```sh
npm ci
npm run dev
```

For a classroom with limited connectivity, run `npm run build:portable` once and copy the resulting **RoboArena.html** to each computer. Open it in a modern desktop browser. If a managed browser blocks local HTML, use the production web build. For that build, run `npm run build`, host `dist/` at the root of an HTTPS origin, or use `npm run preview` locally. Let the service worker finish its first installation before going offline.

## First experiment

1. Open **Build**. Drag to orbit, scroll or pinch to zoom. Toggle **Signals** to inspect the Uno sockets. Select the Arduino and choose **Edit sketch**.
2. Choose **Verify**, then **Run sketch**. At 4× playback, Twin Bend should still finish in **18.64 simulated seconds**, with zero collisions and zero off-track events. Use the time slider to examine steering around a bend.
3. Change **No faults** to **Left IR stuck** and run again. The left reading stays at zero and the starter fails. Compare the two PWM commands at the first 20 ms tick. Clear the fault and try changing `SPEED` from 180 to 120.
4. Open **Edit track**. Try a new straight track and put a wall in the middle. The grid accepts mouse, touch, arrow keys and Enter. Save the track, run the test and inspect the collision.
5. Pause or finish to download **Trace CSV**. The file records every 20 ms tick. The on-screen graph shows the most recent four seconds. The serial log stays at the latest output during history review.

Use **Build** to add, place or remove parts, then inspect a component to rotate it, move it by a grid cell or reassign its pins. Undo/redo applies to robot edits in the current project. The generated starter follows the pin map. After you edit the sketch, you own its pin constants. **Reset to starter** regenerates them for the current wiring.

## Keep your work

- The project name opens the project menu. Browser storage holds one current design, one sketch and one custom course. Switching projects replaces the active project. Export before switching. If saving fails, keep the tab open and export a copy.
- **Export → Robot and sketch + race settings** saves the design, exact program, active scenario and sensor fault as JSON. Import that file to repeat an experiment. Inactive custom tracks, previous telemetry and undo history stay out of this file. A custom track in an import replaces the saved custom track after confirmation.
- **Export** also produces the sketch as an Arduino `.ino`, a printable wiring SVG and a parts CSV. A browser may isolate storage between local files, web origins and private tabs. There is no account requirement or cloud sync.
- Version 1 robot files are accepted. Only the original unchanged stock layout with default wiring is realigned automatically. Custom placements stay intact. Use **Load starter robot** for the reference layout. Before overwriting a rejected local save, the app backs up its original text at `roboarena.design.v1.recovery`. Use **Download recovery copy** in the project menu to retrieve it. If the backup fails the old save stays intact.

## What a successful simulation means

The controller runs against a differential-drive model and virtual Uno pins. The interpreter supports `setup`, `loop`, numeric variables, expressions, conditionals, common digital and analog I/O, delays, `millis`, `pulseIn` and basic Serial output. Verification checks the supported subset. Unsupported C++ features include arbitrary libraries, user-defined functions, arrays and custom loops. The interpreter caps input at 16,384 characters and 4,096 tokens and bounds work per tick.

Power is logical. Purple rings indicate virtual motor drivers. The coloured paths illustrate signals. **Never power motors from Uno I/O pins.** Confirm motor, driver, supply, common ground, current limits, pin assignments and mechanical clearances for the actual parts. The starter compiles with the official Uno toolchain. Hardware timing, traction, voltage, optical calibration and physical fit remain separate checks.

- [Hardware dimensions, vendor photos and approximations](docs/references/hardware.md)
- [Electrical limits, sketch example and Arduino references](docs/references/electronics.md)
- [Motion, sensors, scoring and lab calibration](docs/references/simulation.md)
- [Dashboard and interaction references](DESIGN.md)
- [Validation results and remaining work](docs/validation.md)
- [Test-bench vocabulary and development brief](docs/references/test-bench.md)
- [Requirements](PRD.md) and [engineering choices](docs/superpowers/specs/workbench.md)

## Check a change

```sh
npx playwright install chromium
npm run check
npm run build:portable
npm audit
```

If Chromium is already installed, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable instead of downloading another browser. `npm run check` runs Oxlint, Vitest and Playwright. The latter starts a fresh production preview on port 4192, including TypeScript and the gzip budget check. Use `npm test` for simulation and unit checks alone.
