# Arduino Uno R3 wiring and simulation

**Never connect a motor directly to an Uno pin or the Uno 5 V rail.** The [Uno R3 pinout](https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf) specifies 20 mA per I/O pin. Use a motor driver and an external motor supply. RoboArena's motor power labels are virtual. The wiring diagram maps control signals and does not validate a power circuit.

## Match the sketch to Wiring

1. In Build, check the assigned pins for both motor channels and both line sensors. Each signal needs a separate pin. The app allows shared 5 V and ground connections without checking total current.
2. In Code, use the number for digital labels (`D3` becomes `3`). Keep analog labels such as `A0`. After rewiring, compare the sketch constants with the pin assignments.
3. In Race, compare the two IR readings and motor commands. If the left sensor sees a darker surface, the starter slows the left wheel. Before driving a real robot, check each wheel direction with the wheels off the ground and calibrate the sensors over both surfaces.

| Signal | Uno R3 hardware | RoboArena behavior |
| --- | --- | --- |
| Digital I/O | D0–D13. D0 and D1 share the serial RX and TX lines. A0–A5 also work as digital pins 14–19. | Wiring reserves D0 and D1. The interpreter accepts pin numbers 0–19. Use `pinMode(pin, OUTPUT)` before driving a signal with `digitalWrite`. |
| Motor speed | PWM is available on D3, D5, D6, D9, D10 and D11. `analogWrite` sets the pin to output. Other pins switch LOW below 128 and HIGH at 128 or above. | The builder offers only PWM pins for motors. The interpreter uses the same fallback on other pins. It clamps PWM to 0–255 and models forward speed, without timer waveforms, braking or reverse. |
| Line sensors | The six analog inputs use a 10-bit converter. `analogRead(A0)` and `analogRead(0)` both sample channel 0. | Two independent samples range from 0 away from the line to 1023 at its center. A digital read of a connected analog channel uses 512 as a fixed threshold. |
| Input mode | Pins start as inputs. `digitalWrite(pin, HIGH)` on an input enables a weak pull-up. An unconnected input can float. | An undriven input reads LOW, or HIGH with the pull-up enabled. Switching to `INPUT` releases a previous motor command. |

Hardware references include the [Uno R3 specifications](https://store.arduino.cc/products/arduino-uno-rev3), [digital pin guide](https://docs.arduino.cc/learn/microcontrollers/digital-pins/) and Arduino AVR core 1.8.6 [pin map](https://raw.githubusercontent.com/arduino/ArduinoCore-avr/1.8.6/variants/standard/pins_arduino.h), [analog I/O](https://raw.githubusercontent.com/arduino/ArduinoCore-avr/1.8.6/cores/arduino/wiring_analog.c) and [digital I/O](https://raw.githubusercontent.com/arduino/ArduinoCore-avr/1.8.6/cores/arduino/wiring_digital.c).

**Keep motor commands in variables.** On the real AVR core, `digitalRead` on a PWM pin turns off PWM. RoboArena reads the stored output without cancelling it. Neither reading tells you how fast the shaft is turning.

## Choosing real components

- **Motor driver.** Check motor voltage, stall current, supply capacity and the driver's thermal limits. For the example [Pololu DRV8833 carrier](https://www.pololu.com/product/2130), use one channel per motor. For fixed forward control, apply PWM to xIN1 and hold xIN2 LOW as shown in [TI's DRV8833 datasheet, Table 2](https://www.ti.com/lit/ds/symlink/drv8833.pdf). Connect the motor across that channel's xOUT1 and xOUT2. Connect the motor supply to the carrier's VIN and GND, with Uno GND tied to driver GND. Check the specific carrier's instructions if using a different board.
- **Reflectance sensors.** The model follows the polarity of [Pololu QTR A-type sensors, section 3](https://www.pololu.com/docs/0J13/all). A darker, less reflective surface gives a higher analog voltage. RC-type sensors require timed discharge measurements. On a real analog pair, mounting height, surface reflectivity and ambient light affect the readings.

## Check the optional HC-SR04

Use a 5 V HC-SR04 with the 5 V Uno R3 and a common ground. Replace the example pins below with the assigned trigger and echo pins. This standalone test leaves both motors idle and prints distance in centimeters.

```cpp
const int TRIG = 7;
const int ECHO = 8;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long us = pulseIn(ECHO, HIGH, 30000);
  if (us == 0) Serial.println("No echo");
  else Serial.println(us / 58.0);
  delay(70);
}
```

The [HC-SR04 module datasheet hosted by SparkFun](https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf) specifies a trigger HIGH of at least 10 µs, a 2–400 cm range and a 15° measuring angle. It recommends more than 60 ms between measurements. Divide the HIGH echo duration in microseconds by 58 for approximate centimeters.

RoboArena casts one ray toward walls and the track boundary. It rounds to whole centimeters and caps the distance at 400 cm even when no nearer surface is present. It does not model the near blind zone, cone angle or missed reflections. A HIGH-to-LOW trigger on an output enables one HIGH echo reading on the assigned input during that same tick. A missing trigger, wrong pin or timeout yields zero. The runtime checks the edge sequence without measuring trigger width.

## Timing and export limits

The race advances in 20 ms ticks. `setup()` runs once, then at most one pass through `loop()` runs per tick. `delay()` pauses sketch execution while the robot continues moving with the last outputs. Delays resume on tick boundaries. `delayMicroseconds()` discards fractional milliseconds. The simulated `pulseIn` returns immediately, while the [AVR implementation](https://raw.githubusercontent.com/arduino/ArduinoCore-avr/1.8.6/cores/arduino/wiring_pulse.c) waits for the pulse or timeout. The [hardware clock and delays](https://raw.githubusercontent.com/arduino/ArduinoCore-avr/1.8.6/cores/arduino/wiring.c) run independently of race ticks.

The interpreter accepts a limited Arduino sketch subset. It does not reproduce AVR integer overflow, serial transmission timing or electrical faults. Compile the exported sketch for **Arduino Uno** in the Arduino IDE before uploading, and check supply ratings and the driver's wiring with power disconnected.
