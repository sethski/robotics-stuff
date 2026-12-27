# RoboArena validation

**Goal** — Let a learner build a robot and test its control program against a repeatable simulated course. A successful run applies to the stated simulation assumptions. It cannot certify the physical robot.

Reviewed against `master` at `3d44779`. Final application logic at `926e553`. The workbench includes all eight implementation branches, with separate code review for requirements and project standards.

## Results

| Area | Check | Result |
| --- | --- | --- |
| Build and engine | TypeScript, Oxlint, Vitest, browser integration | 230 automated checks across 38 Vitest files, plus 7 production Playwright tests. |
| First run | Twin Bend, generated sketch, default wiring, normal sensors | Finished at 18.64 s, 932 ticks, zero collisions and zero off-track events. |
| Controlled failure | Set either IR channel to stuck low | The respective channel reads zero. Both starters fail reproducibly. Clearing the fault restores a pass. |
| Replay | Export a failed custom course, reset, import and run again | The browser downloaded byte-identical CSV traces. The active custom course, program and fault travel together. |
| Offline | Activate the worker, reload offline at 390 × 844, open Build, Code and Race by touch | Passed. Separately ran the standalone HTML with external networking off, verified the sketch and downloaded the full trace. Direct file navigation was blocked by the managed test browser. Playwright supplied just the HTML as a local response, with no additional requests. |
| Uno | Compile the exact exported Line_Follower.ino with the official AVR core | 2,486 of 32,256 flash bytes and 198 of 2,048 global RAM bytes. No sketch warnings. The core emitted four unused-parameter warnings with all warnings enabled. |
| Dependencies | Clean install, production build, npm audit | No known vulnerabilities reported in the final dependency tree. |

### Standards

- **Storage recovery.** An old wheel-on-wheel mount was once legal. Strict validation now rejects it. The original bytes are preserved, and the project menu offers a recovery download. A failed backup leaves the previous save untouched.
- **Project identity.** New, starter and imported projects start with fresh robot history. Undo cannot bring another project's hardware into the new sketch. A forced partial-write test then exposed a split across browser storage keys. The robot, program, saved course and fault now commit together. Reload after quota failure restores the last complete project.
- **Persistence warnings.** A warning used to vanish after 5.5 seconds. Unsaved status survives transient errors until a successful save or restore.
- **Display recovery.** A lost WebGL context used to leave the screen blank until the next pointer input. A forced restore now re-bakes lighting and repaints without input. On-demand rendering stops when the viewport is idle.
- **Legacy starter.** The old stock layout collided at 2.62 s. A migration recognizes the exact stock mount and pin pattern, with no edited sketch, preserves IDs and updates placement. The regression finishes at 18.64 s. Custom pin assignments stay intact.

### Spec

- **Motor identity.** Replacing a motor or reversing array order used to reverse steering. Physical positions now determine left and right.
- **Pin modes.** Setting a driven pin to input now releases its motor command. Non-PWM outputs follow the Uno binary fallback.
- **Scoring.** Rejoining the line used to freeze credit. The reproduced straight-course recovery finishes at 3.92 s with one off-track event.
- **Ultrasound.** Echo duration is separate from the analog input and requires the assigned trigger pulse. See [electronics](references/electronics.md) for timing limits.
- **Geometry.** Imported dimensions that could leave sensors outside the fixed deck are rejected before hydration.
- **Sketch verification.** A floating-point remainder previously passed verification even though the C++ compiler rejected it. Both remainder forms now require integer operands.

## Performance and limits

| Measurement | Evidence |
| --- | --- |
| First-load JavaScript | 356,033 gzip bytes summed across the HTML entry scripts, preloads and worker registration. The production build fails at 500,000 bytes. Fonts, CSS and deferred offline cache downloads are separate. |
| Geometry | 10,272 high-detail part triangles and 26 part draws. The optional six wires and driver markers add 4,080 triangles and one draw. The 14,352-triangle robot fits the 15,000 budget. These counts exclude lighting passes, floor, interface and selection effects. |
| Orbit and idle | Sustained low frame rates reduce moving resolution to 80%, then 60%. Release restores full resolution. The browser test checks for no extra indexed draws across 12 idle frames. |
| Slow playback | At 4×, one 350 ms visible frame formerly advanced by only 400 simulated ms. It now advances by 1,400 ms. The clock discards hidden time and caps work at 100 ticks per frame. The starter trace stayed byte-identical after this change. |
| Constrained network | Three fresh Chromium contexts on the pre-storage-fix build `a71ed0b`, 390 × 844, gzip, 1.6 Mbps down, 750 kbps up, 150 ms latency, SwiftShader. The robot status appeared after 5.50, 2.70 and 3.12 s. After waiting for the 26th indexed draw and tapping Assembly, the board row was visible after 7.12, 8.27 and 4.88 s from navigation. These are workflow timings, including software rendering and automation. The sub-five-second goal is unproven. |

The test host ran Node 24.22.3 and Chromium 156 on Linux. It is not a physical budget tablet. Sustained 30 fps on low-end hardware, per-part cold builds under 30 ms, real-world sensor and drive calibration, and usability with novice students still need field measurements. Browser-specific storage policies and other browser engines were not certified. The online account and cloud-save items in PRD §12 remain separate from this local release.

## Reproduce

Run the [README checks](../README.md). Use the [simulation notes](references/simulation.md) for parameters and the [hardware tables](references/hardware.md) for modeled differences.

To check the starter independently, download the Arduino sketch, put it in a folder with the same base name, and run these commands with Arduino CLI installed. The reference compile used CLI 1.6.1, Arduino AVR Boards 1.8.8 and avr-g++ 7.3.0. No firmware was uploaded.

```sh
arduino-cli core install arduino:avr@1.8.8
arduino-cli compile --fqbn arduino:avr:uno --clean --warnings all Line_Follower
```

Starter sketch SHA-256 is `35e6a9df5d9f8cb24eef7ee27cfdb5f71dadbd2e2b2db2f7a72895ff1c077cdc`. The Chromium starter trace SHA-256 is `f704e4f7a369ab205ac7aeb33e2a138ebf624d1e8ee713b804c9a2acca43da73`. Floating-point behavior can vary across implementations.

## Reference coverage

The design, hardware, electronics, simulation and test-bench notes link to 63 distinct public sources. All 63 URLs returned HTTP 200 during the release check. Reference drawings and photos inform procedural construction. They are not shipped in the app.
