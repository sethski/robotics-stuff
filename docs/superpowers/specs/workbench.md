# RoboArena on-device workbench

The release boundary is the learner workflow in [PRD §6](../../../PRD.md). A student can reproduce a successful run, change a pin or sketch, create a fault and see the resulting behavior. The on-device product has no backend credentials or required account. The later hosted-account and shared-project roadmap remains open.

## Open-source search and decisions

This extends the [original search log](2026-07-26-roboarena-visual-fidelity-and-app-shell-design.md). Library choices reflect the initial JavaScript budget and how well the library supports the behavior under test.

| Capability | Options investigated | Choice and reason |
| --- | --- | --- |
| Model assembly and camera | Three.js, React Three Fiber, drei, URDFLoader, OpenCascade.js | Reuse Three and Fiber. Use drei OrbitControls, Detailed, Grid, Environment and ContactShadows. Imported models conflict with the asset constraint. Simple profiles and merged geometry avoid a CAD kernel, runtime CSG and its worker pipeline. |
| Wiring, labels, controls | Three TubeGeometry, BufferGeometryUtils, CanvasTexture, Lucide, SVG | Reuse these primitives. Bake mapped wires into one mesh. Share the measured socket layout with the Uno builder. Original inline drawings identify parts at thumbnail size. |
| Adaptation and fallback | drei PerformanceMonitor and AdaptiveDpr, Fiber frame callbacks, Three SVGRenderer | Idle intervals in demand rendering distort average FPS. Measure sustained gestures only and reduce moving resolution in stages. Restore full resolution on release. Load the vector renderer on WebGL 2 failure. |
| Editing, placement and undo | dnd-kit, Radix Dialog, use-undo, use-local-storage-state, Zod | Browser dialogs handle focus and Escape. Pointer capture plus Three raycasting supports depth and compatible snap targets. A bounded history of immutable designs supports compound edits. Graph validation additionally checks occupancy, referenced hosts and competing pin assignments. One storage write commits the whole active workspace. |
| Sketch editing | Monaco, CodeMirror 6 | Use the lighter PRD §9.3 alternative. Defer CodeMirror, C++ syntax, completions and diagnostics until Code opens. Avoid an editor worker on initial load. |
| Controller execution | JSCPP 2.0.9, avr8js, ArduinoCore-avr | JSCPP still needs a board, a resumable clock and resource limits. avr8js requires a firmware toolchain. Use a small allow-listed parser and bounded forward instruction stream for the supported subset. No dynamic JavaScript evaluation. The [electrical notes](../../references/electronics.md) identify differences from AVR. |
| Drive and sensors | Rapier 2D, Matter.js, Three vectors and ray/box tests | The two-wheel model needs exact planar arcs, optical sampling and ordered course credit. A general contact solver would still need those rules. Reuse Three math for a fixed-step kinematic model with swept collision checks. |
| Track and telemetry | react-konva, react-grid-layout, uPlot, Recharts, react-range | A small keyboard-accessible SVG grid reuses the simulator centerline. Two short polylines show the sensor window. Native range input supports tick-by-tick history. Keep full resolution for the CSV. |
| Portable files | Papa Parse, json2csv, SVG.js, ELK | The parts list is a bounded fixed schema. Quote fields, guard spreadsheet formulas and escape XML. Use a fixed printable SVG layout and platform Blob downloads. |
| Offline use and checks | vite-plugin-pwa, Workbox, vite-plugin-singlefile, Playwright, Vitest | Precache all workspaces for the hosted edition. Build an independent single HTML file for local distribution. Pin the Workbox build-time glob implementation to its patched version. Verify generated caches in a browser with networking disabled. |

## Milestone loop

Run the cheapest failing example before changing a behavior, add a regression, rerun the relevant public interface, then test integration from a clean browser. Review the result against both the requirements and the project rules. When a pass hides a defect, refine the check. The [validation report](../../validation.md) records the concrete failure signals.

### Product choices

- **Experience First** led to a ready-to-run starter, an optional empty project, named failure reasons and direct access to the affected workspace.
- **Model the Domain** led to mapping channels to physical motor locations, using installed sensor positions and computing results from virtual pin state.
- **Prove It Works** led to matching exported and imported run traces, deliberately stuck sensors and compiling the exact browser-exported starter using the Uno toolchain.
- **Explain the Number** led to measuring the critical JS transfer separately from the complete offline cache and separating simulated seconds from wall-clock performance.
