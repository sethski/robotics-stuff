# RoboArena interaction and visual design

A learner should see a robot they can run on the first visit. After it moves, the next question is why it moved that way. The interface keeps the robot, its program and its measurements within one project. It uses a small set of familiar physical cues to show where to press, what is selected and which values are measurements.

## Reference study

| System and observed interaction | Decision in RoboArena |
| --- | --- |
| [Webots user interface](https://github.com/cyberbotics/webots/blob/master/docs/guide/the-user-interface.md) pairs a 3D window with a scene tree, editor and console. | Pair the assembly tree with the 3D view. Use Build, Code and Race to give the editor and track room on a small display. |
| [Onshape camera controls](https://cad.onshape.com/help/Content/View/camera_and_render_options.htm) collect orientation and render options beside the model. | Put perspective, orthogonal directions, grid visibility and fit controls directly on the viewport. The compass rotates with the camera. |
| [VS Code work areas](https://code.visualstudio.com/docs/editing/getting-started/userinterface) place file context and auxiliary panels beside the editor. | Keep the sketch central. Show its physical pin assignments and a short function reference alongside it. Diagnostics jump to the offending line. |
| [Wokwi Uno](https://docs.wokwi.com/parts/wokwi-arduino-uno) and [ultrasonic module](https://docs.wokwi.com/parts/wokwi-hc-sr04) explain parts through named pins, operating ranges and code. | Label individual pins and describe the relevant device limit in the inspector. Use the official board drawing for socket positions. |
| [Audacity transport](https://manual.audacityteam.org/man/transport_toolbar.html) groups play and pause controls. [Ableton Live mixer](https://www.ableton.com/en/live-manual/12/mixing/) keeps meters near their channels. | Use a fixed transport below the course, paired motor meters, and recessed time and signal readouts. |
| [WPILib Glass plots](https://docs.wpilib.org/en/stable/docs/software/dashboards/glass/plots.html) allow pausing and examining measurements. [Arduino Serial Plotter](https://github.com/arduino/docs-content/blob/main/content/software/ide-v2/tutorials/ide-v2-serial-plotter/ide-v2-serial-plotter.md) shows multiple numerical variables on one chart. | Match pose, clock, sensor traces and motor outputs at each recorded tick. The history control reviews data without mutating the controller. |
| [Grafana time series](https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/visualizations/time-series/) supports multiple series, line styles and legends. | Show both IR channels on the same fixed 10-bit scale. Pair solid and dashed traces with channel names and numerical values. |
| [WCAG target sizing](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [error suggestions](https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html) | Give touch users a Parts drawer, an Assembly drawer and a tap-to-place alternative to dragging. Explain setup errors, flag failed criteria in text and provide a return path to the affected workspace. |

## Surface language

- The graphite shell frames a pale drafting surface. Shallow top highlights and dark edges make controls feel raised. Inset shadows group related keys and distinguish readouts. Pressed keys move by one pixel.
- Mint marks an available primary action or a successful state. Amber marks experiment faults and historical data. Coral marks a destructive action or failure. Text carries the same meaning if colour is unavailable.
- Use Inter for controls and IBM Plex Mono for code and measurements. Both fonts ship locally. Keep numerals stable as the timer runs.
- Generated components use measured geometry, a shared physical material palette, grounded shadows and socket-aligned signal paths. The library uses original inline drawings. [Component source notes](docs/references/hardware.md) distinguish measured features from classroom simplifications.
- The workbench stops rendering when idle. While orbiting, sustained slow frames can reduce render resolution. The resting image returns to full quality. On devices without WebGL 2 the builder uses a simplified SVG renderer.

The references guide behavior and visual hierarchy. All interface drawings and model geometry live in this codebase.
