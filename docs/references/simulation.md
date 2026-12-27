# Interpreting a RoboArena race

A repeatable race answers a programming question. Can the sketch steer this design around this course under the same conditions? Physical speed, stopping distance and sensor reliability still need measurements on the actual robot.

## Drive model

The [differential-drive equations in *Introduction to Robotics and Perception*, §5.2, equation 5.13](https://www.roboticsbook.org/S52_diffdrive_actions.html) assume wheels roll without slipping. [WPILib’s kinematics guide](https://docs.wpilib.org/en/stable/docs/software/kinematics-and-odometry/differential-drive-kinematics.html) defines track width as the separation between the two sides of the drive.

In [RoboArena’s integrator](../../src/engine/simulation.ts), the mounted wheel centers are 13 cm apart on the starter. For wheel travel `L` and `R` and spacing `b`, the axle midpoint travels `(L + R) / 2` along an arc. Heading changes by `(L - R) / b` radians. The sign follows the screen coordinates, where positive Y points down and positive rotation is clockwise. A faster left wheel turns the robot right.

The integrator uses the arc chord at the midpoint heading, then accounts for the offset from axle to chassis center. This is equivalent to the constant-curvature integration in [ROS differential-drive odometry, lines 153–166](https://docs.ros.org/en/noetic/api/diff_drive_controller/html/odometry_8cpp_source.html). The left motor is the one mounted farther toward the robot’s local positive Y side. Equal lateral positions retain design order.

[WPILib’s simulation loop](https://docs.wpilib.org/en/stable/docs/software/wpilib-tools/robot-simulation/drivesim-tutorial/updating-drivetrain-model.html) illustrates the same 20 ms update interval. Each tick passes inputs to the sketch, runs up to one loop iteration, advances the drive and refreshes sensor readings. Simulated time advances in whole ticks regardless of playback speed.

**Model limits.** [Arduino PWM](https://docs.arduino.cc/language-reference/en/functions/analog-io/analogWrite/) sets duty cycle. RoboArena maps 0–255 linearly to 0–0.7 m/s, forward only, with instant speed changes. Its model omits inertia, wheel slip, battery voltage, motor mismatch and starting friction. [WPILib’s drivetrain model](https://docs.wpilib.org/en/stable/docs/software/wpilib-tools/robot-simulation/drivesim-tutorial/drivetrain-model.html) describes the additional parameters a dynamic model needs.

## Sensors

| Input | Hardware reference | RoboArena behavior |
| --- | --- | --- |
| Analog line pair | [Pololu’s QTR application note](https://www.pololu.com/docs/0J13/all) shows how weaker reflections increase the A-type output voltage. [Uno R3 analog inputs](https://docs.arduino.cc/language-reference/en/functions/analog-io/analogRead/) provide 10-bit samples. | The two eyes sit 20 mm apart. Each samples its mounted position. The reading falls linearly from 1023 on the centerline to zero 27.5 mm away. This idealized gradient ignores height, ambient light and material. |
| HC-SR04 | The [ElecFreaks data sheet, pp. 1–2](https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf) specifies a trigger high for at least 10 µs, a 2–400 cm range and a 15° measuring angle. It recommends more than 60 ms between measurements. | A single ray from the mounted transducer hits the nearest wall or boundary in its direction. The result is rounded to whole centimeters and capped at 400 cm. The simulation omits the minimum range, beam width and missed reflections. |
| Echo pulse | [Arduino pulseIn](https://docs.arduino.cc/language-reference/en/functions/advanced-io/pulseIn/) waits for a pulse and returns its width in microseconds or zero on timeout. | Set TRIG to OUTPUT, drive it HIGH then LOW and read ECHO with `pulseIn(echo, HIGH)` in the same tick as the falling edge. One trigger supplies one reading of `58 × distanceCm` µs. The [runtime](../../src/engine/runtimeBoard.ts) checks the edges, skips sub-millisecond delays and returns immediately. |

At 400 cm, the nominal pulse lasts 23.2 ms, longer than a simulation tick. A sketch that works in the simulator may spend much of its real control loop waiting for ultrasound.

The [starter sketch](../../src/engine/simulationHardware.ts) slows the wheel on the darker side. If both eyes see white, their difference is zero and the robot drives straight. Tight hairpins can require a slower approach or a recovery strategy that remembers the last turn.

## Course rules and benchmarks

[Box2D’s simulation guide](https://box2d.org/documentation/md_simulation.html) explains why checking only the end of each step can miss collisions. [RoboArena’s course model](../../src/engine/simulationCourse.ts) sweeps a 9 cm radius circle along each motion chord, adding clearance for the arc’s maximum deviation. Contact ends the race at the last safe pose. The circle approximates the robot’s footprint, so corner clearance can differ on a physical build.

[Cyberbotics’ Webots Square Path benchmark](https://github.com/cyberbotics/webots/blob/master/projects/samples/robotbenchmark/square_path/plugins/robot_windows/square_path/square_path.html#L38-L61) evaluates each segment using path adherence, elapsed time and endpoint proximity. RoboArena defines its own rules for a 25 cm grid.

- Progress follows segments in order. A brief departure can regain credit on the same straight. Crossing a later branch cannot skip a bend.
- A center more than 8.75 cm from the nearest line starts one off-track event. Continuous loss for 800 ms ends the run, including when stopped.
- A finish requires a forward crossing of the final stripe within 8.75 cm of its center after the preceding segments. A run times out at 90 simulated seconds.

Run `npm test -- tests/engine/simulation.test.ts` to reproduce the [regression cases](../../tests/engine/simulation.test.ts). At full power a seven-cell straight covers 1.75 m in 125 ticks, or 2.50 s. The detour test rejoins its straight and finishes in 3.92 s with one off-track event. The mounted starter completed Twin Bend in 18.64 simulated seconds with zero collisions and zero departures.

## Compare a physical build

1. Use a suitable motor driver and check wheel polarity with the wheels lifted. In a clear test area, repeat a measured straight and matched left and right turns. Record supply voltage, PWM, distance, elapsed time and final heading. Compare each direction separately to expose unequal motors.
2. Sweep each eye across the actual tape and floor at its mounted height. Record each channel’s minimum and maximum under the room lighting. [Pololu’s calibration guidance](https://www.pololu.com/docs/0J19/3) explains why these ranges can differ between eyes.
3. Aim the sonar at a flat target at several measured distances. Allow the hardware timing above. Record missed echoes separately from distance errors.
4. To investigate speed errors, compare a slow PWM ramp with a step command at safe drive levels. Log measured speed over time and report the root mean square error against the simulated speed in m/s. [WPILib’s test routines](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/system-identification/creating-routine.html) and [diagnostics](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/system-identification/viewing-diagnostics.html) explain how to distinguish sustained speed bias from acceleration and measurement noise.
