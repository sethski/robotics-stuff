# Hardware references for the starter robot

RoboArena uses a custom chassis and procedurally drawn components. All measurements below are in millimetres. The linked drawings and photos were consulted for dimensions and appearance. The app ships no vendor photos, CAD files, textures or models.

## Arduino Uno R3

The reference is the through-hole A000066. The [Arduino product page](https://store.arduino.cc/products/arduino-uno-rev3) gives rounded dimensions of 68.6 × 53.4 and a mass of 25 g. The [datasheet, §5.4](https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf) shows the stepped edge and four Ø3.2 mounting holes. Measurements below use the [Rev3e EAGLE board drawing](https://content.arduino.cc/assets/UNO-TH_Rev3e-reference.zip), checked against the [official front photo](https://store.arduino.cc/cdn/shop/files/A000066_03.front_934x700.jpg?v=1727098250) and [pinout](https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf).

Read the board from above, with the USB-B port on the left. Coordinates start at the lower-left corner of the PCB. The starter rotates the board 180° on the chassis.

| Feature | Drawing | Rendering and wiring |
| --- | --- | --- |
| Outline | 68.58 × 53.34, including a 2.54 step at the right edge | The board occupies 27 × 21 grid pitches. Its ends have clipped corners. USB and barrel sockets project beyond the PCB. |
| Fasteners | (15.24, 50.8), (13.97, 2.54), (66.04, 35.56), (66.04, 7.62) | Four screws cover the mounts. Standoffs lift the PCB 6 above the deck. |
| Digital headers | 10 and 8 sockets at y = 50.8, leftmost centres at x = 18.796 and 45.72 | The D8–D7 gap is 4.064. Other sockets within each strip are 2.54 apart. The overlay lands D13 at x = 28.956 and D2 at x = 58.42. |
| Power and analog headers | 8 and 6 sockets at y = 2.54, beginning at x = 27.94 and 50.8 | A0 through A5 occupy the six rightmost sockets. Signal paths and printed labels use the same layout as the socket meshes. |
| ICs and connectors | ATmega328P at (46.355, 16.383), ATmega16U2 at (19.939, 34.671), USB-B at y = 38.1, power jack at y = 8.382 | The long DIP sits beside the analog row. The USB bridge, two ICSP blocks, reset switch, capacitors and indicator pads follow the component drawing. |

The printed traces are illustrative. Package bevels, reset button colour, screw heads and surface components are stylised. Visible physical sockets include pins reserved by the simulator. The available pin pool and saved assignments are unchanged.

## Sensors

| Reference | Observed hardware | Model choice |
| --- | --- | --- |
| [HC-SR04 datasheet](https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf), [Adafruit 3942](https://www.adafruit.com/product/3942), [photo](https://cdn-shop.adafruit.com/970x728/3942-00.jpg) | The sheet specifies 45 × 20 × 15. Adafruit measures 45.5 × 20 × 15.5 excluding the header. Two silver cans have dark mesh fronts. Four solder joints run along the lower edge. | The 45 × 20 board faces forward on a custom bracket. Each grille is recessed inside a rolled lip. The can front sits 13.75 ahead of the back of the PCB. The four pin labels read Vcc, Trig, Echo, Gnd. |
| [Pololu QTR-MD-02A](https://www.pololu.com/product/4242), [photo](https://a.pololu-files.com/picture/0J9329.600x480.jpg?fdf66f2114000bcc6c19db486c8de935) | Two analog IR emitter and phototransistor pairs, 8 pitch on a 13 × 20 board. Optimal sensing distance is 5. | Separate emitter and receiver windows sit 5 above the floor on the starter. RoboArena uses a wider custom 40 × 12 carrier at 20 sensor pitch for its existing line-following geometry. The red indicators mark channels. |

## Drivetrain, power and frame

| Reference | Observed hardware | Model choice |
| --- | --- | --- |
| [SparkFun ROB-13259](https://www.sparkfun.com/wheel-65mm-rubber-tire-pair.html), [photo](https://www.sparkfun.com/media/catalog/product/1/3/13259-Wheel_-_65mm__Rubber_Tire__Pair_-01.jpg) | 65 diameter, black rubber tread and a five-spoke yellow hub. | The wheel uses a 32.5 radius, five spokes and alternating tread blocks. The 26 width and exposed metal axle nut are design choices. |
| [Adafruit TT gearmotor 3777](https://www.adafruit.com/product/3777), [photo](https://cdn-shop.adafruit.com/970x728/3777-00.jpg) | A 70 × 22 × 18 body with a yellow gearbox, metal motor can and pale transverse shafts. The vendor specifies 3–6 V, 1:48 gearing and an external motor driver. | The gearbox has a pale output shaft and vented end cap. Its body is shortened to about 25 to fit the existing 10 × 8 grid footprint. The two matching motors face opposite directions so their output shafts reach the wheels. The signal overlay terminates PWM at virtual driver markers. |
| [Adafruit 3858 dual AA holder](https://www.adafruit.com/product/3858), [photo](https://cdn-shop.adafruit.com/970x728/3858-00.jpg) | 58 × 32 × 15 holder with two opposing cell slots and 165 leads. | The holder uses those body dimensions. Two cells, a retaining strap and short red and black leads ending at a plug make the pack visible from above. The leads move with the pack. |
| [Adafruit 3244 differential-drive chassis](https://www.adafruit.com/product/3244), [photo](https://cdn-shop.adafruit.com/970x728/3244-02.jpg) | Three stacked plates, two driven wheels, metal spacers and a caster. The plates are 100 long and the assembled width is 109. | RoboArena uses one rectangular 160 × 100 deck with a lower skirt, vent markings, a front ball caster and two outboard drive wheels. Its 61 × 37 grid has a 2.54 pitch. |

The simulated assembly is a visual and programming aid. A physical build would need its own clearance checks, power conversion and motor drivers. In particular, two ordinary AA cells alone cannot supply the Uno's recommended 7–12 V barrel input.

## Verification

The high-detail starter has 10,272 triangles and 26 material draws across nine components. This count excludes lighting, shadows, the optional signal overlay and the editor grid. The placement tests check the deck components' bounding boxes at both detail levels. The signal tests verify D2, D13 and A0 in board-local coordinates, including a reassignment across the digital-header gap.
